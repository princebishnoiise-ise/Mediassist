"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, MessageCircle, Send, X, Sparkles } from "lucide-react";
import { CITIES } from "@/lib/cities";
import { useSiteLanguage, type SiteLanguage } from "@/lib/site-language";

type DoctorMode = "VIDEO" | "IN_CLINIC" | "ANY";
type DoctorSearch = { mode?: DoctorMode; specialty?: string; city?: string };
type DoctorSearchStep = "mode" | "specialty" | "city";
type Msg = {
  role: "user" | "assistant";
  content: string;
  recommend?: boolean;
  doctorCity?: string | null;
  choices?: { label: string; value: string }[];
  choiceStep?: DoctorSearchStep;
  action?: { href: string; label: string };
};
const QUICK_REPLIES = ["Fever & headache", "Book a doctor", "Diet for diabetes"];
const DOCTOR_SPECIALTIES = [
  "General Physician",
  "Cardiologist",
  "Endocrinologist",
  "Orthopaedic Surgeon",
  "Dermatologist",
  "Pulmonologist",
  "Paediatrician",
  "Neurologist",
  "Gynaecologist",
  "Diabetologist",
  "ENT Specialist",
  "Psychiatrist",
  "Gastroenterologist",
];
const GREETINGS: Record<string, string> = {
  en: "Hello. I can share general health information in your language. I cannot diagnose or prescribe. How can I help today?",
  hi: "नमस्ते। मैं सामान्य स्वास्थ्य जानकारी साझा कर सकता हूँ। मैं निदान या दवा नहीं लिखता। आज आपको किस जानकारी की आवश्यकता है?",
  kn: "ನಮಸ್ಕಾರ. ನಾನು ಸಾಮಾನ್ಯ ಆರೋಗ್ಯ ಮಾಹಿತಿಯನ್ನು ಹಂಚಿಕೊಳ್ಳಬಹುದು. ನಾನು ರೋಗನಿರ್ಣಯ ಮಾಡುವುದಿಲ್ಲ ಅಥವಾ ಔಷಧ ಸೂಚಿಸುವುದಿಲ್ಲ. ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?",
  ta: "வணக்கம். நான் பொதுவான சுகாதாரத் தகவல்களைப் பகிர முடியும். என்னால் நோயைக் கண்டறியவோ மருந்து பரிந்துரைக்கவோ முடியாது. இன்று நான் எவ்வாறு உதவலாம்?",
  te: "నమస్కారం. నేను సాధారణ ఆరోగ్య సమాచారాన్ని పంచుకోగలను. నేను వ్యాధిని నిర్ధారించలేను లేదా మందులను సూచించలేను. ఈ రోజు మీకు ఎలా సహాయపడగలను?",
};
const FALLBACK_ERRORS: Record<string, string> = {
  en: "The assistant is temporarily unavailable. Please try again or browse Health Articles.",
  hi: "सहायक अभी उपलब्ध नहीं है। कृपया फिर से कोशिश करें या स्वास्थ्य लेख देखें।",
  kn: "ಸಹಾಯಕವು ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಆರೋಗ್ಯ ಲೇಖನಗಳನ್ನು ನೋಡಿ.",
  ta: "உதவியாளர் தற்காலிகமாக கிடைக்கவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது சுகாதாரக் கட்டுரைகளைப் பார்க்கவும்.",
  te: "సహాయకుడు తాత్కాలికంగా అందుబాటులో లేరు. మళ్లీ ప్రయత్నించండి లేదా ఆరోగ్య కథనాలను చూడండి.",
  fa: "دستیار موقتاً در دسترس نیست. لطفاً دوباره تلاش کنید یا مقالات سلامت را ببینید.",
  bn: "সহকারীটি সাময়িকভাবে উপলভ্য নয়। আবার চেষ্টা করুন বা স্বাস্থ্যবিষয়ক নিবন্ধ দেখুন।",
  pa: "ਸਹਾਇਕ ਇਸ ਵੇਲੇ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ ਜਾਂ ਸਿਹਤ ਲੇਖ ਪੜ੍ਹੋ।",
  mr: "सहाय्यक सध्या उपलब्ध नाही. पुन्हा प्रयत्न करा किंवा आरोग्यविषयक लेख वाचा.",
  gu: "સહાયક હાલમાં ઉપલબ્ધ નથી. ફરી પ્રયાસ કરો અથવા આરોગ્ય લેખો જુઓ.",
  mwr: "सहायक अभी उपलब्ध कोनी है। फेर कोशिश करो या स्वास्थ्य लेख देखो।",
};

function detectMessageLanguage(text: string) {
  const marathiMarkers = /(?:आहेत|आहे|नाही|मला|माझा|माझी|माझे|माझं|तुम्ही|तुमचा|तुमची|आपण|कुठे|कसे|कशी|कसा|पाहिजे|सांगा|मराठी|महाराष्ट्र)/u;
  const marwariMarkers = /(?:म्हारो|म्हारी|म्हारा|म्हाने|थारो|थारी|थारा|थाने|घणो|घणी|घणा|कोनी|किण|कांई|म्है|थै|मारवाड़ी|marwari|marwadi|mharo|mhari|mhane|tharo|thari|thane|ghano|ghani|koni)/iu;
  if (/[\u0600-\u06FF]/u.test(text)) return "fa";
  if (/[\u0980-\u09FF]/u.test(text)) return "bn";
  if (/[\u0A00-\u0A7F]/u.test(text)) return "pa";
  if (/[\u0A80-\u0AFF]/u.test(text)) return "gu";
  if (/[\u0C80-\u0CFF]/u.test(text)) return "kn";
  if (/[\u0C00-\u0C7F]/u.test(text)) return "te";
  if (/[\u0B80-\u0BFF]/u.test(text)) return "ta";
  if (/[\u0900-\u097F]/u.test(text)) {
    if (marwariMarkers.test(text)) return "mwr";
    return marathiMarkers.test(text) ? "mr" : "hi";
  }
  if (marwariMarkers.test(text)) return "mwr";
  return "en";
}

function isDoctorSearchRequest(text: string, siteLanguage: SiteLanguage) {
  const localizedBookingPrompts: Partial<Record<SiteLanguage, string>> = {
    hi: "डॉक्टर बुक करें",
    kn: "ವೈದ್ಯರನ್ನು ಕಾಯ್ದಿರಿಸಿ",
    ta: "மருத்துவரை முன்பதிவு செய்யுங்கள்",
    te: "వైద్యుడిని బుక్ చేయండి",
  };
  if (text.trim().toLocaleLowerCase() === localizedBookingPrompts[siteLanguage]?.toLocaleLowerCase()) {
    return true;
  }

  return (
    /\b(?:find|search|show|browse|book|schedule|need|want|looking for)\b.{0,50}\b(?:doctors?|physicians?|specialists?|appointments?)\b/i.test(text) ||
    /\b(?:doctors?|physicians?|specialists?)\b.{0,40}\b(?:near me|available|appointment|book|consult)\b/i.test(text) ||
    /(?:डॉक्टर|चिकित्सक).*(?:खोज|ढूंढ|बुक|अपॉइंटमेंट|मिल|दिखा)|(?:खोज|ढूंढ|बुक|अपॉइंटमेंट).*(?:डॉक्टर|चिकित्सक)/u.test(text) ||
    /(?:ವೈದ್ಯ|ಡಾಕ್ಟರ್).*(?:ಹುಡುಕು|ಬೇಕ|ಬುಕ್|ಕಾಯ್ದಿರಿಸ|ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್)|(?:ಹುಡುಕು|ಬೇಕ|ಬುಕ್|ಕಾಯ್ದಿರಿಸ|ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್).*(?:ವೈದ್ಯ|ಡಾಕ್ಟರ್)/u.test(text) ||
    /(?:மருத்துவ|டாக்டர்).*(?:தேடு|முன்பதிவு|பதிவு|புக்|வேண்டும்|பார்க்க)|(?:தேடு|முன்பதிவு|பதிவு|புக்|வேண்டும்).*(?:மருத்துவ|டாக்டர்)/u.test(text) ||
    /(?:వైద్యుడు|వైద్యులు|డాక్టర్).*(?:వెతుకు|బుక్|అపాయింట్‌మెంట్|కావాలి|చూపించు)|(?:వెతుకు|బుక్|అపాయింట్‌మెంట్|కావాలి|చూపించు).*(?:వైద్యుడు|వైద్యులు|డాక్టర్)/u.test(text)
  );
}

function findDoctorSpecialty(text: string) {
  const value = text.toLocaleLowerCase();
  const exact = DOCTOR_SPECIALTIES.find((specialty) => value.includes(specialty.toLocaleLowerCase()));
  if (exact) return exact;
  if (/\bheart|cardio\b/i.test(value)) return "Cardiologist";
  if (/\bskin|rash|dermatology\b/i.test(value)) return "Dermatologist";
  if (/\bbone|joint|orthop(a)?edic\b/i.test(value)) return "Orthopaedic Surgeon";
  if (/\bdiabetes|diabetic\b/i.test(value)) return "Diabetologist";
  if (/\bchild|children|pediatric\b/i.test(value)) return "Paediatrician";
  if (/\bstomach|digestive|gastro\b/i.test(value)) return "Gastroenterologist";
  if (/\bany|all|other|no preference\b/i.test(value)) return "";
  return undefined;
}

function inferDoctorSearch(text: string): DoctorSearch {
  const lower = text.toLocaleLowerCase();
  const mode: DoctorMode | undefined = /\bvideo|online\b/i.test(lower)
    ? "VIDEO"
    : /\bin.?clinic|in.?person|face.?to.?face\b/i.test(lower)
      ? "IN_CLINIC"
      : undefined;
  const city = CITIES.find((item) => lower.includes(item.toLocaleLowerCase()));
  return {
    mode,
    specialty: findDoctorSpecialty(lower),
    city,
  };
}

export function ChatWidget() {
  const { language: siteLanguage, t } = useSiteLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [doctorSearch, setDoctorSearch] = useState<DoctorSearch | null>(null);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content: GREETINGS.en,
    },
  ]);
  const scroller = useRef<HTMLDivElement>(null);
  const sendRef = useRef<(text: string) => Promise<void>>(async () => {});

  function getDoctorPrompt(search: DoctorSearch): Msg {
    if (search.mode === undefined) {
      return {
        role: "assistant",
        content: t("How would you like to consult?"),
        choiceStep: "mode",
        choices: [
          { label: t("Video consultation"), value: "VIDEO" },
          { label: t("In-clinic visit"), value: "IN_CLINIC" },
          { label: t("Either is fine"), value: "ANY" },
        ],
      };
    }
    if (search.specialty === undefined) {
      return {
        role: "assistant",
        content: t("What kind of doctor are you looking for?"),
        choiceStep: "specialty",
        choices: [
          { label: t("General Physician"), value: "General Physician" },
          { label: t("Cardiologist"), value: "Cardiologist" },
          { label: t("Other specialties"), value: "" },
        ],
      };
    }
    if (search.city === undefined) {
      return {
        role: "assistant",
        content: t("Which city should I search in?"),
        choiceStep: "city",
        choices: [
          { label: t("Bengaluru"), value: "Bengaluru" },
          { label: t("Mumbai"), value: "Mumbai" },
          { label: t("Other city / no preference"), value: "" },
        ],
      };
    }

    const params = new URLSearchParams();
    if (search.mode === "VIDEO") params.set("video", "1");
    if (search.specialty) params.set("specialty", search.specialty);
    if (search.city) params.set("city", search.city);
    const query = params.toString();
    return {
      role: "assistant",
      content: t("Here are your matching options. Compare doctors, consultation fees, and available slots, then choose a time to book."),
      action: {
        href: query ? `/doctors?${query}` : "/doctors",
        label: t("View doctors & book"),
      },
    };
  }

  function chooseDoctorOption(step: DoctorSearchStep, value: string, label: string, messageIndex: number) {
    if (!doctorSearch) return;
    const nextSearch = { ...doctorSearch, [step]: value } as DoctorSearch;
    const nextPrompt = getDoctorPrompt(nextSearch);
    setDoctorSearch(nextPrompt.action ? null : nextSearch);
    setMessages((current) => [
      ...current.map((message, index) =>
        index === messageIndex ? { ...message, choices: undefined, choiceStep: undefined } : message,
      ),
      { role: "user", content: label },
      nextPrompt,
    ]);
    requestAnimationFrame(() => scroller.current?.scrollTo({ top: 99999, behavior: "smooth" }));
  }

  useEffect(() => {
    setMessages((current) =>
      current.length === 1 && current[0].role === "assistant"
        ? [{ ...current[0], content: GREETINGS[siteLanguage] || GREETINGS.en }]
        : current,
    );
  }, [siteLanguage]);

  sendRef.current = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    const userMsg: Msg = { role: "user", content: text };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");

    if (isDoctorSearchRequest(text, siteLanguage)) {
      const search = inferDoctorSearch(text);
      const prompt = getDoctorPrompt(search);
      setDoctorSearch(prompt.action ? null : search);
      setMessages([...next, prompt]);
      requestAnimationFrame(() => scroller.current?.scrollTo({ top: 99999, behavior: "smooth" }));
      return;
    }

    if (doctorSearch) {
      if (/\b(cancel|stop|never mind)\b/i.test(text)) {
        setDoctorSearch(null);
        setMessages([...next, { role: "assistant", content: t("No problem. Ask me whenever you want help finding a doctor.") }]);
        return;
      }

      let step: DoctorSearchStep = "mode";
      let selectedValue: string | undefined;
      if (doctorSearch.mode !== undefined) {
        step = "specialty";
        selectedValue = findDoctorSpecialty(text);
        if (selectedValue === undefined) {
          const exact = DOCTOR_SPECIALTIES.find((specialty) => specialty.toLocaleLowerCase() === text.toLocaleLowerCase());
          selectedValue = exact;
        }
      }
      if (doctorSearch.mode !== undefined && doctorSearch.specialty !== undefined) {
        step = "city";
        selectedValue = CITIES.find((city) => city.toLocaleLowerCase() === text.toLocaleLowerCase());
        if (!selectedValue && /\b(any|all|other|skip)\b/i.test(text)) selectedValue = "";
      } else if (doctorSearch.mode === undefined) {
        if (/\bvideo|online\b/i.test(text)) selectedValue = "VIDEO";
        else if (/\bin.?clinic|in.?person|face.?to.?face\b/i.test(text)) selectedValue = "IN_CLINIC";
        else if (/\bany|either|no preference\b/i.test(text)) selectedValue = "ANY";
      }

      if (selectedValue === undefined) {
        const prompt = getDoctorPrompt(doctorSearch);
        prompt.content = t("Please choose one of the options shown, or type a matching choice.");
        setMessages([...next, prompt]);
        requestAnimationFrame(() => scroller.current?.scrollTo({ top: 99999, behavior: "smooth" }));
        return;
      }

      const nextSearch = { ...doctorSearch, [step]: selectedValue } as DoctorSearch;
      const prompt = getDoctorPrompt(nextSearch);
      setDoctorSearch(prompt.action ? null : nextSearch);
      setMessages([...next, prompt]);
      requestAnimationFrame(() => scroller.current?.scrollTo({ top: 99999, behavior: "smooth" }));
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg.content,
          history: next.slice(0, -1).map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        recommendDoctor?: boolean;
        doctorCity?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setMessages([
          ...next,
          {
            role: "assistant",
            content: data.error || FALLBACK_ERRORS[detectMessageLanguage(text)] || FALLBACK_ERRORS.en,
          },
        ]);
        return;
      }
      setMessages([
        ...next,
        {
          role: "assistant",
          content: data.reply || FALLBACK_ERRORS[detectMessageLanguage(text)] || FALLBACK_ERRORS.en,
          recommend: data.recommendDoctor === true,
          doctorCity: data.doctorCity,
        },
      ]);
    } catch (error) {
      console.error("Chat request failed:", error);
      setMessages([
        ...next,
        {
          role: "assistant",
          content: FALLBACK_ERRORS[detectMessageLanguage(text)] || FALLBACK_ERRORS.en,
        },
      ]);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => scroller.current?.scrollTo({ top: 99999, behavior: "smooth" }));
    }
  };

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail !== "string" || !detail.trim()) return;
      setOpen(true);
      void sendRef.current(detail);
    };
    window.addEventListener("open-chat-with-symptom", onOpen);
    return () => window.removeEventListener("open-chat-with-symptom", onOpen);
  }, []);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    await sendRef.current(input);
  }

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-4 z-50 flex h-[min(640px,calc(100dvh-8rem))] w-[min(100%-2rem,390px)] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15">
          <div className="flex items-center justify-between bg-gradient-to-r from-blue-950 to-blue-700 px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <span className="relative grid h-10 w-10 place-items-center rounded-2xl bg-white/15">
                <Bot className="h-5 w-5" />
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-blue-900 bg-sky-300" />
              </span>
              <div>
                <p className="text-sm font-bold">{t("MediAssist Assistant")}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-blue-100">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-300 opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-300" />
                  </span>
                  {t("Online · General information")}
                </p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label={t("Close chat")} className="rounded-full p-2 transition hover:bg-white/15">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4 text-sm">
            {messages.map((m, i) => (
              <div key={i} className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 leading-5 shadow-sm ${m.role === "user" ? "ml-auto rounded-br-md bg-blue-700 text-white" : "rounded-bl-md border border-slate-100 bg-white text-slate-700"}`}>
                <p className="whitespace-pre-wrap">{m.content}</p>
                {m.recommend && (
                  <Link
                    href={m.doctorCity ? `/doctors?city=${encodeURIComponent(m.doctorCity)}` : "/doctors"}
                    className="mt-2 inline-block rounded-lg bg-white px-3 py-1 text-xs font-semibold text-blue-800"
                  >
                    {t("Find Doctors")}
                  </Link>
                )}
                {m.choices && m.choiceStep && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {m.choices.map((choice) => (
                      <button
                        key={`${m.choiceStep}-${choice.label}`}
                        type="button"
                        disabled={busy}
                        onClick={() => chooseDoctorOption(m.choiceStep!, choice.value, choice.label, i)}
                        className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 transition hover:border-blue-400 hover:bg-blue-100 disabled:opacity-50"
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                )}
                {m.action && (
                  <Link
                    href={m.action.href}
                    className="mt-3 inline-block rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-800"
                  >
                    {m.action.label}
                  </Link>
                )}
              </div>
            ))}
            {messages.length === 1 && (
              <div className="pt-1">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-blue-600" /> {t("Try asking")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REPLIES.map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      onClick={() => void sendRef.current(t(reply))}
                      disabled={busy}
                      className="rounded-full border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-blue-800 transition hover:bg-blue-50 disabled:opacity-50"
                    >
                      {t(reply)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {busy && (
              <div role="status" aria-label={t("Assistant is typing")} className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md border border-slate-100 bg-white px-4 py-3 shadow-sm">
                <span className="sr-only">{t("MediAssist is typing")}</span>
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600" />
              </div>
            )}
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-slate-100 bg-white p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("Ask a general health question")}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
            <button type="submit" disabled={!input.trim() || busy} className="rounded-xl bg-blue-700 p-2.5 text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50" aria-label={t("Send")}>
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-blue-700 text-white shadow-lg shadow-blue-700/30 transition hover:scale-105 hover:bg-blue-800"
        aria-label={t("Open medical chatbot")}
      >
        <Bot className="h-6 w-6" />
        {!open && <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-300"><span className="absolute inset-0 animate-ping rounded-full bg-sky-300 opacity-60" /></span>}
      </button>
    </>
  );
}
