import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getArticle } from "@/lib/articles";

const ARTICLE_LANGUAGES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  kn: "Kannada",
  ta: "Tamil",
  te: "Telugu",
};

const translationSchema = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    category: { type: "STRING" },
    summary: { type: "STRING" },
    guide: {
      type: "OBJECT",
      properties: {
        symptoms: { type: "ARRAY", items: { type: "STRING" } },
        whenToSeeDoctor: { type: "ARRAY", items: { type: "STRING" } },
        prevention: { type: "ARRAY", items: { type: "STRING" } },
      },
      required: ["symptoms", "whenToSeeDoctor", "prevention"],
    },
    body: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          heading: { type: "STRING" },
          paragraphs: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["heading", "paragraphs"],
      },
    },
  },
  required: ["title", "category", "summary", "guide", "body"],
};

export async function POST(request: Request) {
  let body: { slug?: unknown; language?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (
    typeof body.slug !== "string" ||
    typeof body.language !== "string" ||
    !ARTICLE_LANGUAGES[body.language]
  ) {
    return NextResponse.json({ error: "Choose an article and a supported language." }, { status: 400 });
  }

  const article = getArticle(body.slug);
  if (!article) return NextResponse.json({ error: "Article not found." }, { status: 404 });

  if (body.language === "en") {
    return NextResponse.json({
      title: article.title,
      category: article.category,
      summary: article.summary,
      guide: article.guide,
      body: article.body,
    });
  }

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "Article translation requires a configured Gemini API key." },
      { status: 503 },
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Translate the supplied health education article into ${ARTICLE_LANGUAGES[body.language]}. Preserve every medical fact, qualification, warning, number, and paragraph; do not add advice, omit details, or change meaning. Use natural, accessible language. Return only the translated JSON with the same structure and paragraph counts.\n\n${JSON.stringify({
                title: article.title,
                category: article.category,
                summary: article.summary,
                guide: article.guide,
                body: article.body,
              })}`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: translationSchema,
      },
    });

    const translated = JSON.parse(response.text || "") as {
      title?: unknown;
      category?: unknown;
      summary?: unknown;
      guide?: unknown;
      body?: unknown;
    };
    const validBody =
      Array.isArray(translated.body) &&
      translated.body.length === article.body.length &&
      translated.body.every(
        (section, index) =>
          typeof section?.heading === "string" &&
          Array.isArray(section.paragraphs) &&
          section.paragraphs.length === article.body[index].paragraphs.length &&
          section.paragraphs.every((paragraph: unknown) => typeof paragraph === "string"),
      );
    const guide = translated.guide;
    const validGuide =
      typeof guide === "object" &&
      guide !== null &&
      (["symptoms", "whenToSeeDoctor", "prevention"] as const).every((key) => {
        const items = (guide as Record<string, unknown>)[key];
        return (
          Array.isArray(items) &&
          items.length === article.guide[key].length &&
          items.every((item: unknown) => typeof item === "string")
        );
      });
    if (
      typeof translated.title !== "string" ||
      typeof translated.category !== "string" ||
      typeof translated.summary !== "string" ||
      !validGuide ||
      !validBody
    ) {
      throw new Error("Article translation response did not match the source structure.");
    }

    return NextResponse.json(translated);
  } catch (error) {
    console.error("Article translation failed:", error);
    return NextResponse.json({ error: "Article translation is temporarily unavailable." }, { status: 502 });
  }
}
