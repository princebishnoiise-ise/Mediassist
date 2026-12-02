import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { deliverReminder } from "@/lib/reminder-notifications";
import { addLocalCalendarDays, localDateInTimeZone } from "@/lib/reminder-time";
import { medicationOccurrencesForDates } from "@/lib/medication-occurrences";
import { canAccessFamilyProfile } from "@/lib/family-access";

export const runtime = "nodejs";

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") || "";
  if (!secret || !authorization.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(authorization.slice(7));
  const expected = Buffer.from(secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

type DeliveryCandidate = {
  userId: string;
  dedupeKey: string;
  channel: "EMAIL" | "SMS";
  scheduledFor: Date;
  familyProfileId: string | null;
};

function addChannels(
  candidates: DeliveryCandidate[],
  user: {
    id: string;
    email: string | null;
    emailVerified: Date | null;
    reminderPreference: {
      emailEnabled: boolean;
      smsEnabled: boolean;
      smsPhone: string | null;
      smsPhoneVerifiedAt: Date | null;
    } | null;
  },
  dedupeKey: string,
  scheduledFor: Date,
  familyProfileId: string | null = null,
) {
  const preference = user.reminderPreference;
  if (!preference) return;
  if (preference.emailEnabled && user.email && user.emailVerified) {
    candidates.push({ userId: user.id, dedupeKey, channel: "EMAIL", scheduledFor, familyProfileId });
  }
  if (preference.smsEnabled && preference.smsPhone && preference.smsPhoneVerifiedAt) {
    candidates.push({ userId: user.id, dedupeKey, channel: "SMS", scheduledFor, familyProfileId });
  }
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized scheduled reminder request." }, { status: 401 });
  }
  const now = new Date();
  const deliveryWindow = new Date(now.getTime() - 15 * 60_000);
  const candidates: DeliveryCandidate[] = [];

  try {
    const schedules = await prisma.medicationSchedule.findMany({
      where: { active: true },
      include: {
        familyProfile: true,
        user: {
          select: {
            id: true,
            email: true,
            emailVerified: true,
            reminderPreference: true,
          },
        },
      },
    });
    const authorizedSchedules = schedules.filter((schedule) =>
      !schedule.familyProfileId ||
      (!!schedule.familyProfile && canAccessFamilyProfile(schedule.familyProfile, schedule.user.id, "medications.manage")),
    );
    const occurrences = authorizedSchedules.flatMap((schedule) => {
      const localToday = localDateInTimeZone(now, schedule.timezone);
      return medicationOccurrencesForDates(schedule, [addLocalCalendarDays(localToday, -1), localToday]);
    });
    if (occurrences.length) {
      await Promise.all(occurrences.map((dose) => prisma.medicationDose.upsert({
        where: {
          scheduleId_localDate_localTime: {
            scheduleId: dose.scheduleId,
            localDate: dose.localDate,
            localTime: dose.localTime,
          },
        },
        create: dose,
        update: {},
      })));
    }

    await prisma.medicationDose.updateMany({
      where: {
        status: "PENDING",
        scheduledFor: { lt: new Date(now.getTime() - 12 * 60 * 60_000) },
      },
      data: { status: "MISSED", recordedAt: now },
    });

    const dueDoses = await prisma.medicationDose.findMany({
      where: {
        status: "PENDING",
        scheduledFor: { gte: deliveryWindow, lte: now },
        schedule: { active: true },
      },
      include: {
        schedule: {
          include: {
            familyProfile: true,
            user: {
              select: {
                id: true,
                email: true,
                emailVerified: true,
                reminderPreference: true,
              },
            },
          },
        },
      },
    });
    for (const dose of dueDoses) {
      if (
        !dose.schedule.familyProfileId ||
        (dose.schedule.familyProfile && canAccessFamilyProfile(
          dose.schedule.familyProfile,
          dose.schedule.user.id,
          "medications.manage",
        ))
      ) {
        addChannels(
          candidates,
          dose.schedule.user,
          `medication-dose:${dose.id}`,
          dose.scheduledFor,
          dose.schedule.familyProfileId,
        );
      }
    }

    const dueTasks = await prisma.careTask.findMany({
      where: {
        status: "PENDING",
        dueAt: { gte: deliveryWindow, lte: now },
      },
      include: {
        familyProfile: true,
        user: {
          select: {
            id: true,
            email: true,
            emailVerified: true,
            reminderPreference: true,
          },
        },
      },
    });
    for (const task of dueTasks) {
      if (
        !task.familyProfileId ||
        (task.familyProfile && canAccessFamilyProfile(task.familyProfile, task.user.id, "timeline.manage"))
      ) {
        addChannels(candidates, task.user, `care-task:${task.id}`, task.dueAt || now, task.familyProfileId);
      }
    }

    const appointmentCandidates: DeliveryCandidate[] = [];
    for (const [label, hours] of [["24-hour", 24], ["1-hour", 1]] as const) {
      const reminderTargetStart = new Date(now.getTime() - 15 * 60_000);
      const reminderTargetEnd = now;
      const appointments = await prisma.appointment.findMany({
        where: {
          scheduledAt: {
            gte: new Date(reminderTargetStart.getTime() + hours * 60 * 60_000),
            lte: new Date(reminderTargetEnd.getTime() + hours * 60 * 60_000),
          },
        },
        include: {
          familyProfile: true,
          doctor: { select: { name: true } },
          user: {
            select: {
              id: true,
              email: true,
              emailVerified: true,
              reminderPreference: true,
            },
          },
        },
      });
      for (const appointment of appointments) {
        if (!appointment.scheduledAt) continue;
        if (
          appointment.familyProfileId &&
          (!appointment.familyProfile ||
            !canAccessFamilyProfile(appointment.familyProfile, appointment.user.id, "appointments.manage"))
        ) continue;
        const scheduledFor = new Date(appointment.scheduledAt.getTime() - hours * 60 * 60_000);
        addChannels(
          appointmentCandidates,
          appointment.user,
          `appointment:${appointment.id}:${label}`,
          scheduledFor,
          appointment.familyProfileId,
        );
      }
    }
    candidates.push(...appointmentCandidates);

    if (candidates.length) {
      await Promise.all(candidates.map((candidate) => prisma.reminderDelivery.upsert({
        where: {
          userId_dedupeKey_channel: {
            userId: candidate.userId,
            dedupeKey: candidate.dedupeKey,
            channel: candidate.channel,
          },
        },
        create: candidate,
        update: {},
      })));
    }

    const pending = await prisma.reminderDelivery.findMany({
      where: { status: "PENDING", scheduledFor: { lte: now } },
      include: {
        familyProfile: true,
        user: {
          select: {
            email: true,
            emailVerified: true,
            reminderPreference: {
              select: {
                emailEnabled: true,
                smsEnabled: true,
                smsPhone: true,
                smsPhoneVerifiedAt: true,
              },
            },
          },
        },
      },
      orderBy: { scheduledFor: "asc" },
      take: 100,
    });

    let sent = 0;
    let failed = 0;
    for (const delivery of pending) {
      const claim = await prisma.reminderDelivery.updateMany({
        where: { id: delivery.id, status: "PENDING" },
        data: { status: "SENDING", attempts: { increment: 1 } },
      });
      if (!claim.count) continue;

      const familyPermission = delivery.dedupeKey.startsWith("medication-dose:")
        ? "medications.manage"
        : delivery.dedupeKey.startsWith("care-task:")
          ? "timeline.manage"
          : "appointments.manage";
      if (
        delivery.familyProfileId &&
        (!delivery.familyProfile ||
          !canAccessFamilyProfile(delivery.familyProfile, delivery.userId, familyPermission))
      ) {
        await prisma.reminderDelivery.update({
          where: { id: delivery.id },
          data: { status: "CANCELLED", lastError: "Family access was revoked before delivery." },
        });
        continue;
      }

      if (delivery.channel !== "EMAIL" && delivery.channel !== "SMS") {
        await prisma.reminderDelivery.update({
          where: { id: delivery.id },
          data: { status: "FAILED", lastError: "Unsupported reminder channel." },
        });
        failed += 1;
        continue;
      }
      const currentPreference = delivery.user.reminderPreference;
      const recipient = delivery.channel === "EMAIL"
        ? currentPreference?.emailEnabled && delivery.user.email && delivery.user.emailVerified
          ? delivery.user.email
          : null
        : currentPreference?.smsEnabled && currentPreference.smsPhoneVerifiedAt
          ? currentPreference.smsPhone
          : null;
      if (!recipient) {
        await prisma.reminderDelivery.update({
          where: { id: delivery.id },
          data: { status: "CANCELLED", lastError: "The channel was disabled or its verified destination is unavailable." },
        });
        continue;
      }
      try {
        const result = await deliverReminder(delivery.channel, recipient);
        await prisma.reminderDelivery.update({
          where: { id: delivery.id },
          data: result.sent
            ? { status: "SENT", sentAt: new Date(), lastError: null }
            : { status: "FAILED", lastError: result.error },
        });
        if (result.sent) sent += 1;
        else failed += 1;
      } catch (error) {
        console.error("Reminder delivery failed:", error);
        await prisma.reminderDelivery.update({
          where: { id: delivery.id },
          data: { status: "FAILED", lastError: "Provider request failed; delivery was not retried automatically." },
        });
        failed += 1;
      }
    }
    return NextResponse.json({ ok: true, queued: candidates.length, sent, failed });
  } catch (error) {
    console.error("Scheduled reminder processing failed:", error);
    return NextResponse.json({ error: "Scheduled reminders could not be processed." }, { status: 500 });
  }
}
