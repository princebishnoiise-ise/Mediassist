export type ResultRangeStatus =
  | "LOW"
  | "HIGH"
  | "WITHIN_RANGE"
  | "LAB_FLAGGED"
  | "NO_REFERENCE_RANGE"
  | "UNCERTAIN";

export type ExtractionConfidence = "HIGH" | "MEDIUM" | "LOW";

export type ExtractedTestResult = {
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  labFlag: string;
  confidence: ExtractionConfidence;
  extractionNote: string;
};

export type MedicalReportAnalysis = {
  version: 1;
  reportType: string;
  extractedText: string;
  summary: string;
  results: (ExtractedTestResult & {
    rangeStatus: ResultRangeStatus;
    explanation: string;
  })[];
  terms: { term: string; explanation: string }[];
  missingInformation: string[];
  uncertainties: string[];
  urgentInstruction: string;
};

export const reportExtractionSchema = {
  type: "OBJECT",
  properties: {
    reportType: { type: "STRING" },
    extractedText: { type: "STRING" },
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          testName: { type: "STRING" },
          value: { type: "STRING" },
          unit: { type: "STRING" },
          referenceRange: { type: "STRING" },
          labFlag: { type: "STRING" },
          confidence: { type: "STRING", enum: ["HIGH", "MEDIUM", "LOW"] },
          extractionNote: { type: "STRING" },
        },
        required: ["testName", "value", "unit", "referenceRange", "labFlag", "confidence", "extractionNote"],
      },
    },
    missingInformation: { type: "ARRAY", items: { type: "STRING" } },
    uncertainties: { type: "ARRAY", items: { type: "STRING" } },
    urgentInstruction: { type: "STRING" },
  },
  required: ["reportType", "extractedText", "results", "missingInformation", "uncertainties", "urgentInstruction"],
} as const;

export const reportExplanationSchema = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    explanations: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          resultIndex: { type: "INTEGER" },
          explanation: { type: "STRING" },
        },
        required: ["resultIndex", "explanation"],
      },
    },
    terms: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          term: { type: "STRING" },
          explanation: { type: "STRING" },
        },
        required: ["term", "explanation"],
      },
    },
  },
  required: ["summary", "explanations", "terms"],
} as const;

type RawExtraction = {
  reportType: string;
  extractedText: string;
  results: ExtractedTestResult[];
  missingInformation: string[];
  uncertainties: string[];
  urgentInstruction: string;
};

type RawExplanation = {
  summary: string;
  explanations: { resultIndex: number; explanation: string }[];
  terms: { term: string; explanation: string }[];
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown, maximum: number) {
  return typeof value === "string" && value.length <= maximum ? value.trim() : null;
}

function readStringList(value: unknown, maximumItems: number, maximumLength: number) {
  if (!Array.isArray(value) || value.length > maximumItems) return null;
  const items = value.map((item) => readString(item, maximumLength));
  if (items.some((item) => item === null)) return null;
  return items as string[];
}

export function parseExtractionResponse(text: string): RawExtraction {
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) throw new Error("Report extraction did not return an object.");

  const reportType = readString(value.reportType, 120);
  const extractedText = readString(value.extractedText, 20000);
  const missingInformation = readStringList(value.missingInformation, 30, 400);
  const uncertainties = readStringList(value.uncertainties, 30, 400);
  const urgentInstruction = readString(value.urgentInstruction, 800);
  if (
    reportType === null ||
    extractedText === null ||
    missingInformation === null ||
    uncertainties === null ||
    urgentInstruction === null ||
    !Array.isArray(value.results) ||
    value.results.length > 100
  ) {
    throw new Error("Report extraction returned invalid fields.");
  }

  const results = value.results.map((item): ExtractedTestResult => {
    if (!isObject(item)) throw new Error("Report extraction returned an invalid result.");
    const testName = readString(item.testName, 120);
    const resultValue = readString(item.value, 80);
    const unit = readString(item.unit, 40);
    const referenceRange = readString(item.referenceRange, 120);
    const labFlag = readString(item.labFlag, 30);
    const extractionNote = readString(item.extractionNote, 400);
    if (
      !testName ||
      resultValue === null ||
      unit === null ||
      referenceRange === null ||
      labFlag === null ||
      extractionNote === null ||
      (item.confidence !== "HIGH" && item.confidence !== "MEDIUM" && item.confidence !== "LOW")
    ) {
      throw new Error("Report extraction returned an invalid test result.");
    }
    return {
      testName,
      value: resultValue,
      unit,
      referenceRange,
      labFlag,
      confidence: item.confidence,
      extractionNote,
    };
  });

  return { reportType, extractedText, results, missingInformation, uncertainties, urgentInstruction };
}

export function parseExplanationResponse(text: string, resultCount: number): RawExplanation {
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) throw new Error("Report explanation did not return an object.");
  const summary = readString(value.summary, 2000);
  if (summary === null || !Array.isArray(value.explanations) || value.explanations.length !== resultCount) {
    throw new Error("Report explanation returned invalid fields.");
  }

  const explanations = value.explanations.map((item) => {
    if (!isObject(item) || typeof item.resultIndex !== "number" || !Number.isInteger(item.resultIndex)) {
      throw new Error("Report explanation returned an invalid result.");
    }
    if (item.resultIndex < 0 || item.resultIndex >= resultCount) {
      throw new Error("Report explanation referenced an unknown result.");
    }
    const explanation = readString(item.explanation, 1200);
    if (explanation === null) throw new Error("Report explanation returned an invalid explanation.");
    return { resultIndex: item.resultIndex, explanation };
  });
  if (new Set(explanations.map((item) => item.resultIndex)).size !== resultCount) {
    throw new Error("Report explanation did not explain each extracted result exactly once.");
  }

  if (!Array.isArray(value.terms) || value.terms.length > 30) {
    throw new Error("Report explanation returned invalid terminology.");
  }
  const terms = value.terms.map((item) => {
    if (!isObject(item)) throw new Error("Report explanation returned an invalid term.");
    const term = readString(item.term, 120);
    const explanation = readString(item.explanation, 800);
    if (!term || !explanation) throw new Error("Report explanation returned an invalid term.");
    return { term, explanation };
  });

  return { summary, explanations, terms };
}

function numericValue(value: string) {
  if (!/^\s*-?(?:\d+(?:\.\d+)?|\.\d+)\s*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function determineRangeStatus(value: string, referenceRange: string, labFlag: string): ResultRangeStatus {
  const measuredValue = numericValue(value);
  const range = referenceRange.trim();
  if (!range) return labFlag.trim() ? "LAB_FLAGGED" : "NO_REFERENCE_RANGE";
  if (measuredValue === null) return labFlag.trim() ? "LAB_FLAGGED" : "UNCERTAIN";

  const comparator = range.match(/^\s*(<=|>=|<|>)\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*([a-zA-Z/%µμ^0-9]*)\s*$/);
  if (comparator) {
    const boundary = Number(comparator[2]);
    if (!Number.isFinite(boundary)) return "UNCERTAIN";
    if (comparator[1] === "<") return measuredValue < boundary ? "WITHIN_RANGE" : "HIGH";
    if (comparator[1] === "<=") return measuredValue <= boundary ? "WITHIN_RANGE" : "HIGH";
    if (comparator[1] === ">") return measuredValue > boundary ? "WITHIN_RANGE" : "LOW";
    return measuredValue >= boundary ? "WITHIN_RANGE" : "LOW";
  }

  const interval = range.match(
    /^\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:-|–|—|to)\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*([a-zA-Z/%µμ^0-9]*)\s*$/i,
  );
  if (!interval) return labFlag.trim() ? "LAB_FLAGGED" : "UNCERTAIN";
  const lower = Number(interval[1]);
  const upper = Number(interval[2]);
  if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower > upper) return "UNCERTAIN";
  if (measuredValue < lower) return "LOW";
  if (measuredValue > upper) return "HIGH";
  return "WITHIN_RANGE";
}

export function buildMedicalReportAnalysis(extraction: RawExtraction, explanation: RawExplanation): MedicalReportAnalysis {
  const explanations = new Map(explanation.explanations.map((item) => [item.resultIndex, item.explanation]));
  return {
    version: 1,
    reportType: extraction.reportType,
    extractedText: extraction.extractedText,
    summary: explanation.summary,
    results: extraction.results.map((result, index) => ({
      ...result,
      rangeStatus: determineRangeStatus(result.value, result.referenceRange, result.labFlag),
      explanation: explanations.get(index) || "",
    })),
    terms: explanation.terms,
    missingInformation: extraction.missingInformation,
    uncertainties: extraction.uncertainties,
    urgentInstruction: extraction.urgentInstruction,
  };
}

export function isMedicalReportAnalysis(value: unknown): value is MedicalReportAnalysis {
  if (!isObject(value) || value.version !== 1) return false;
  if (
    typeof value.reportType !== "string" ||
    value.reportType.length > 120 ||
    typeof value.extractedText !== "string" ||
    value.extractedText.length > 20000 ||
    typeof value.summary !== "string" ||
    value.summary.length > 2000 ||
    typeof value.urgentInstruction !== "string" ||
    value.urgentInstruction.length > 800 ||
    !Array.isArray(value.results) ||
    !Array.isArray(value.terms) ||
    !Array.isArray(value.missingInformation) ||
    !Array.isArray(value.uncertainties) ||
    value.results.length > 100 ||
    value.terms.length > 30 ||
    value.missingInformation.length > 30 ||
    value.uncertainties.length > 30
  ) {
    return false;
  }
  return value.results.every((item) =>
    isObject(item) &&
    typeof item.testName === "string" &&
    item.testName.length <= 120 &&
    typeof item.value === "string" &&
    item.value.length <= 80 &&
    typeof item.unit === "string" &&
    item.unit.length <= 40 &&
    typeof item.referenceRange === "string" &&
    item.referenceRange.length <= 120 &&
    typeof item.labFlag === "string" &&
    item.labFlag.length <= 30 &&
    typeof item.confidence === "string" &&
    ["HIGH", "MEDIUM", "LOW"].includes(item.confidence) &&
    typeof item.extractionNote === "string" &&
    item.extractionNote.length <= 400 &&
    typeof item.explanation === "string" &&
    item.explanation.length <= 1200 &&
    ["LOW", "HIGH", "WITHIN_RANGE", "LAB_FLAGGED", "NO_REFERENCE_RANGE", "UNCERTAIN"].includes(String(item.rangeStatus)),
  ) &&
    value.terms.every((item) =>
      isObject(item) &&
      typeof item.term === "string" &&
      item.term.length <= 120 &&
      typeof item.explanation === "string" &&
      item.explanation.length <= 800,
    ) &&
    value.missingInformation.every((item) => typeof item === "string" && item.length <= 400) &&
    value.uncertainties.every((item) => typeof item === "string" && item.length <= 400);
}
