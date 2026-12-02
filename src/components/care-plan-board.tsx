"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Trash2 } from "lucide-react";
import { getSiteLocale, useSiteLanguage } from "@/lib/site-language";
import { FamilyProfileSelector } from "@/components/family-profile-selector";

type CareTask = {
  id: string;
  title: string;
  details: string;
  source: string;
  dueAt: string | null;
  status: "PENDING" | "COMPLETED";
};

async function readError(response: Response) {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error || "The request could not be completed.";
}

export function CarePlanBoard() {
  const { language, t } = useSiteLanguage();
  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [source, setSource] = useState<"PATIENT" | "CLINICIAN">("PATIENT");
  const [familyProfileId, setFamilyProfileId] = useState("");
  const [canManageProfile, setCanManageProfile] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selectedProfileIdRef = useRef("");

  async function loadTasks(profileId = familyProfileId) {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const response = await fetch(`/api/care-plan${query}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await readError(response));
    const data = (await response.json()) as { tasks: CareTask[] };
    if (profileId === selectedProfileIdRef.current) setTasks(data.tasks);
  }

  useEffect(() => {
    void loadTasks()
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Could not load tasks."))
      .finally(() => setLoading(false));
  }, []);

  async function changeProfile(profileId: string, canManage: boolean) {
    selectedProfileIdRef.current = profileId;
    setFamilyProfileId(profileId);
    setCanManageProfile(canManage);
    setTasks([]);
    setLoading(true);
    setError("");
    try {
      await loadTasks(profileId);
    } catch (loadError) {
      if (selectedProfileIdRef.current === profileId) {
        setError(t(loadError instanceof Error ? loadError.message : "Could not load this profile's follow-up tasks."));
      }
    } finally {
      if (selectedProfileIdRef.current === profileId) setLoading(false);
    }
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/care-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          details,
          dueAt: dueAt || undefined,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
          source,
          familyProfileId,
        }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setTitle("");
      setDetails("");
      setDueAt("");
      await loadTasks(familyProfileId);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save this task.");
    } finally {
      setBusy(false);
    }
  }

  async function updateTask(task: CareTask, status: CareTask["status"]) {
    setError("");
    try {
      const response = await fetch(`/api/care-plan/${encodeURIComponent(task.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error(await readError(response));
      await loadTasks(familyProfileId);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update this task.");
    }
  }

  async function deleteTask(task: CareTask) {
    setError("");
    try {
      const response = await fetch(`/api/care-plan/${encodeURIComponent(task.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      setTasks((current) => current.filter((item) => item.id !== task.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not delete this task.");
    }
  }

  return (
    <div className="space-y-5">
      <FamilyProfileSelector
        permission="timeline.view"
        value={familyProfileId}
        onChange={(profileId, canManage) => void changeProfile(profileId, !!canManage)}
        label="View follow-ups for"
        disabled={busy || loading}
      />
      {familyProfileId && !canManageProfile && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{t("You have view-only access to this profile's timeline.")}</p>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="space-y-3">
        {loading && <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-card">{t("Loading your care tasks…")}</p>}
        {!loading && tasks.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-card">
            {t("No follow-up tasks yet. Add something your clinician asked you to do, or a reminder for yourself.")}
          </p>
        )}
        {tasks.map((task) => (
          <article key={task.id} className={`flex items-start gap-3 rounded-2xl bg-white p-5 shadow-card ${task.status === "COMPLETED" ? "opacity-70" : ""}`}>
            {canManageProfile && <button
              type="button"
              onClick={() => void updateTask(task, task.status === "COMPLETED" ? "PENDING" : "COMPLETED")}
              aria-label={t(task.status === "COMPLETED" ? "Mark task pending" : "Mark task complete")}
              className="mt-0.5 text-teal-700"
            >
              {task.status === "COMPLETED" ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
            </button>}
            <div className="min-w-0 flex-1">
              <h2 className={`font-semibold text-slate-900 ${task.status === "COMPLETED" ? "line-through" : ""}`}>{task.title}</h2>
              {task.details && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{task.details}</p>}
              <p className="mt-2 text-xs text-slate-500">
                {task.source === "CLINICIAN" ? t("Clinician instruction (entered by you)") : t("Personal reminder")}
                {task.dueAt ? ` · ${t("Due")} ${new Intl.DateTimeFormat(getSiteLocale(language), { dateStyle: "medium", timeStyle: "short" }).format(new Date(task.dueAt))}` : ""}
              </p>
            </div>
            {canManageProfile && <button type="button" onClick={() => void deleteTask(task)} aria-label={t("Delete task")} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700">
              <Trash2 className="h-4 w-4" />
            </button>}
          </article>
        ))}
      </section>

      {canManageProfile && <aside className="h-fit rounded-2xl bg-white p-5 shadow-card">
        <h2 className="text-lg font-bold text-slate-900">{t("Add a follow-up task")}</h2>
        <form onSubmit={addTask} className="mt-4 space-y-3">
          <label className="block text-sm font-medium text-slate-700">
            {t("Task")}
            <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" placeholder={t("e.g. Book my follow-up")} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            {t("Notes (optional)")}
            <textarea maxLength={1000} value={details} onChange={(event) => setDetails(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" rows={3} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            {t("Reminder date (optional)")}
            <input type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={source === "CLINICIAN"} onChange={(event) => setSource(event.target.checked ? "CLINICIAN" : "PATIENT")} className="mt-1" />
            {t("This is based on instructions from my clinician")}
          </label>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <button disabled={busy || !title.trim()} className="w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? t("Saving…") : t("Add task")}
          </button>
        </form>
        <p className="mt-4 text-xs leading-5 text-slate-500">
          {t("This tool only organizes tasks you enter. It does not create, change, or replace medical advice.")}
        </p>
      </aside>}
      </div>
    </div>
  );
}
