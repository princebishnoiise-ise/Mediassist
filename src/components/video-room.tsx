"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock3, ShieldCheck, Video } from "lucide-react";
import { LiveKitRoom, RoomAudioRenderer, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";

type VideoRoomProps = {
  bookingId: string;
  slotDay: string;
  slotTime: string;
  doctor: {
    name: string;
    specialty: string;
    hospital: string;
    phone: string;
    email: string;
    experienceYrs: number;
  };
};

type Connection = {
  token: string;
  serverUrl: string;
  role: "patient" | "doctor";
  scheduledAt: string;
};

export function VideoRoom({ bookingId, slotDay, slotTime, doctor }: VideoRoomProps) {
  const router = useRouter();
  const [connection, setConnection] = useState<Connection | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    async function connect() {
      try {
        const response = await fetch(`/api/consult/${encodeURIComponent(bookingId)}/token`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = (await response.json()) as Connection & { error?: string };
        if (!response.ok) {
          setError(data.error || "Could not authorize this consultation.");
          return;
        }
        setConnection(data);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        console.error("Could not request consultation access:", requestError);
        setError("Could not connect to the consultation service. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void connect();
    return () => controller.abort();
  }, [bookingId]);

  const scheduledAt = connection
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(connection.scheduledAt))
    : `${slotDay} · ${slotTime}`;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-sky-800">Video consultation room</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{doctor.name}</h1>
          <p className="text-sm text-slate-600">{doctor.specialty} · {doctor.hospital}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
          <ShieldCheck className="h-4 w-4" /> Private, appointment-authorized room
        </span>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="min-h-[460px] overflow-hidden rounded-2xl bg-slate-950 text-white shadow-card" aria-label="Video consultation">
          {loading && (
            <div className="grid min-h-[460px] place-items-center p-8 text-center">
              <p className="text-sm text-slate-200">Checking appointment access…</p>
            </div>
          )}
          {!loading && error && (
            <div className="grid min-h-[460px] place-items-center p-8 text-center">
              <div>
                <Video className="mx-auto h-10 w-10 text-teal-300" />
                <p className="mt-4 font-semibold">Unable to join this consultation</p>
                <p className="mt-2 max-w-md text-sm text-slate-300">{error}</p>
                <button
                  type="button"
                  onClick={() => router.push("/bookings")}
                  className="mt-5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900"
                >
                  Back to bookings
                </button>
              </div>
            </div>
          )}
          {!loading && !error && connection && (
            <LiveKitRoom
              serverUrl={connection.serverUrl}
              token={connection.token}
              connect
              audio
              video
              onDisconnected={() => router.push("/bookings")}
              onError={(roomError) => {
                console.error("Live video room error:", roomError);
                setError("The video connection failed. Check your camera and microphone permissions, then try again.");
              }}
              data-lk-theme="default"
              style={{ height: "min(72vh, 720px)", minHeight: 460 }}
            >
              <VideoConference />
              <RoomAudioRenderer />
            </LiveKitRoom>
          )}
        </section>

        <aside className="rounded-2xl bg-white p-5 shadow-card">
          <h2 className="font-semibold text-slate-900">Appointment details</h2>
          <div className="mt-3 space-y-3 border-b border-slate-100 pb-4 text-sm text-slate-600">
            <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-teal-700" /> {scheduledAt}</p>
            <p className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-teal-700" /> Booking {bookingId}</p>
            <p>{doctor.experienceYrs} years experience</p>
            {connection && <p className="font-medium text-teal-800">Joined as {connection.role}</p>}
          </div>
          <h2 className="mt-4 font-semibold text-slate-900">Before you begin</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-slate-600">
            <li>Allow camera and microphone access when prompted.</li>
            <li>Use a private space and a stable internet connection.</li>
            <li>This app does not record or store call media.</li>
          </ul>
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            For emergencies, contact local emergency services. This online consultation is not an emergency service.
          </p>
        </aside>
      </div>
    </div>
  );
}
