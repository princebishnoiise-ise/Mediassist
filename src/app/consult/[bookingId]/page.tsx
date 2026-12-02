import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { VideoRoom } from "@/components/video-room";
import { isPaymentConfirmed } from "@/lib/payment-mode";
import { getFamilyProfileAccess } from "@/lib/family-access";

export default async function MeetingPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const { bookingId } = await params;
  const appointment = await prisma.appointment.findUnique({
    where: { bookingId },
    include: { doctor: true },
  });
  const isFamilyMember = appointment?.familyProfileId
    ? !!await prisma.familyProfile.findFirst({
        where: { id: appointment.familyProfileId, memberUserId: session.user.id },
        select: { id: true },
      })
    : false;
  const caregiverCanManageAppointment = appointment?.familyProfileId
    ? !!await getFamilyProfileAccess(session.user.id, appointment.familyProfileId, "appointments.manage")
    : false;
  const isPatient = appointment?.familyProfileId
    ? isFamilyMember || (appointment.userId === session.user.id && caregiverCanManageAppointment)
    : appointment?.userId === session.user.id;
  const isDoctor =
    !!appointment &&
    !!session.user.email &&
    appointment.doctor.email.toLowerCase() === session.user.email.toLowerCase();
  if (
    !appointment ||
    appointment.type !== "VIDEO" ||
    !isPaymentConfirmed(appointment.paymentStatus) ||
    (!isPatient && !isDoctor)
  ) {
    notFound();
  }

  return (
    <VideoRoom
      bookingId={appointment.bookingId}
      slotDay={appointment.slotDay}
      slotTime={appointment.slotTime}
      doctor={appointment.doctor}
    />
  );
}
