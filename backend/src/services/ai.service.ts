/**
 * Client for the Python AI service (OCR + medical extraction + summary).
 *
 * Design rules:
 *  - The backend NEVER invents medical content. Everything here comes from the
 *    AI service response; this module only validates and normalises it.
 *  - The medical disclaimer is applied here, server-side, so it cannot be lost
 *    even if the AI service response were ever missing it.
 *  - A failure of the AI service must never lose the patient's uploaded file.
 *    Callers mark the record FAILED and can retry; the document is untouched.
 */
import http from 'http';
import axios, { AxiosError } from 'axios';
import { env } from '../config/env';

/** Applied server-side to every AI-generated summary. Single source of truth. */
export const AI_DISCLAIMER =
  'AI-generated information is for informational purposes only and does not ' +
  'constitute medical diagnosis or treatment. Please consult a qualified ' +
  'healthcare professional for interpretation of your results.';

export type ParameterStatus = 'NORMAL' | 'LOW' | 'HIGH' | 'UNKNOWN';

export interface ExtractedParameter {
  key: string;
  testName: string;
  value: number;
  unit: string;
  referenceRange: string;
  referenceLow: number | null;
  referenceHigh: number | null;
  referenceBasis?: string;
  referenceSource?: string;
  reportedRange?: string | null;
  reportedUnit?: string | null;
  status: ParameterStatus;
  confidence: number;
  panel: string;
  sourceLine?: string;
  patientLabel?: string;
  /** Set by the AI service when a scanned value sat next to a likely OCR misread. */
  ocrUncertain?: boolean;
}

export interface AiAnalysis {
  parameters: ExtractedParameter[];
  ocrText: string;
  summary: string;
  summarySource: string;
  disclaimer: string;
  fallbackReason?: string;
  extraction: {
    source: string;
    pages: number;
    characters: number;
    warnings: string[];
    ocrAvailable: boolean;
  };
  stats: {
    parameterCount: number;
    abnormalCount: number;
    normalCount: number;
    unknownCount: number;
  };
  detectedSex: string | null;
  processingMs: number;
}


/** `summarySource` of a record scored by the image model rather than read as a document. */
export const IMAGING_SOURCE = 'imaging_model';

/** Record types that go to an image model. Each has a matching AI service route. */
export const SCAN_TYPES = ['THYROID_ULTRASOUND', 'BRAIN_MRI', 'BREAST_ULTRASOUND', 'CHEST_XRAY'] as const;
export type ScanType = (typeof SCAN_TYPES)[number];
export const isScanType = (type: string): type is ScanType =>
  (SCAN_TYPES as readonly string[]).includes(type);

export interface ScanResult {
  kind: ScanType;
  title: string;
  /** Pattern score from 0 to 1. Not a probability of disease. */
  score: number;
  /** Cut-off for a one-score model; null when the model picks between classes. */
  threshold: number | null;
  flagged: boolean;
  outcome: string;
  classes: { label: string; score: number }[];
  headline: string;
  meaning: string;
  action: string;
  heatmapNote: string;
  model: string;
  modelVersion: string;
  limitations: string[];
}

export interface ScanAnalysis {
  result: ScanResult;
  heatmap: Buffer | null;
  summary: string;
  processingMs: number;
}

/** One health check as the AI service describes it. The website draws its form from this. */
export interface HealthCheckInfo {
  id: string;
  title: string;
  sections: { title: string; questions: { key: string; lab: string | null; profile: string | null }[] }[];
  [detail: string]: unknown;
}

export interface HealthCheckResult {
  id: string;
  title: string;
  /** Pattern score from 0 to 100. Not a chance of being ill. */
  score: number;
  cutoff: number;
  above: boolean;
  headline: string;
  next: string;
  /** Where every score starts: the average person in the study. */
  average: number;
  /** What each answer added to that average or took from it, biggest first. */
  reasons: { key: string; name: string; answer: string; points: number }[];
  note: string;
  /** Answers outside what the model has seen. */
  outside: string[];
  skipped: string[];
  /** Whether to show where to find someone to talk to, and how clearly. */
  support: 'none' | 'offer' | 'urgent';
}

/** The request itself was the problem, such as an impossible answer. The message says what to change. */
export class InvalidRequest extends Error {}

export interface AssistantContext {
  recordCount: number;
  analysedCount: number;
  latest: {
    id: string;
    fileName: string;
    date: string | null;
    dateLabel: string | null;
    parameters: {
      key: string;
      testName: string;
      value: number;
      unit: string;
      referenceRange: string;
      status: string;
    }[];
  } | null;
  history: {
    key: string;
    testName: string;
    value: number;
    unit: string;
    referenceRange: string;
    status: string;
    recordId: string;
    fileName: string;
    date: string;
    dateLabel: string;
  }[];
}

export interface AssistantAnswer {
  answer: string;
  kind: string;
  refused: boolean;
  source: string;
  citations: { recordId: string | null; fileName: string | null; date: string | null }[];
  disclaimer: string;
  fallbackReason?: string;
}

export interface AiHealth {
  reachable: boolean;
  status?: string;
  version?: string;
  capabilities?: Record<string, unknown>;
  error?: string;
}

const client = axios.create({
  baseURL: env.AI_SERVICE_URL,
  timeout: env.AI_SERVICE_TIMEOUT_MS,
  maxBodyLength: Infinity,
  maxContentLength: Infinity,
  // A new connection per call: axios leaves a listener behind on a reused one, and
  // Node then warns about a leak.
  httpAgent: new http.Agent({ keepAlive: false }),
});

const NOT_RUNNING =
  'The service that reads files is not running. Start Health Buddy again with START-ALL.bat.';

/** Turn any axios/network failure into a message worth showing a user. */
function describeFailure(error: unknown): string {
  const axiosError = error as AxiosError<any>;
  if (axiosError?.code === 'ECONNREFUSED' || axiosError?.code === 'ERR_BAD_REQUEST' && !axiosError.response) {
    return NOT_RUNNING;
  }
  if (axiosError?.code === 'ECONNABORTED') {
    return 'The AI service took too long to respond. Try again, or upload a smaller document.';
  }
  const detail = axiosError?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (axiosError?.response?.status) {
    return `The AI service returned an error (HTTP ${axiosError.response.status}).`;
  }
  if (axiosError?.message?.includes('ECONNREFUSED')) {
    return NOT_RUNNING;
  }
  return axiosError?.message || 'The AI service could not be reached.';
}

export class AiService {
  /** Is the AI service up, and what can it do right now? */
  static async health(): Promise<AiHealth> {
    try {
      const { data } = await client.get('/health', { timeout: 4000 });
      return {
        reachable: true,
        status: data?.status,
        version: data?.version,
        capabilities: data?.capabilities,
      };
    } catch (error) {
      return { reachable: false, error: describeFailure(error) };
    }
  }

  /**
   * Send a document through the full pipeline.
   * Throws with a user-presentable message when the service is down or the
   * document cannot be read.
   */
  static async analyzeDocument(
    buffer: Buffer,
    filename: string,
    mimeType: string
  ): Promise<AiAnalysis> {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(buffer)], { type: mimeType || 'application/octet-stream' }),
      filename || 'report'
    );
    form.append('includeText', 'true');

    let data: any;
    try {
      const response = await client.post('/api/analyze', form);
      data = response.data;
    } catch (error) {
      throw new Error(describeFailure(error));
    }

    if (!data || data.success !== true) {
      throw new Error('The AI service returned an unexpected response.');
    }

    const parameters: ExtractedParameter[] = Array.isArray(data.parameters)
      ? data.parameters
      : [];

    // Recompute the counts locally rather than trusting the payload.
    const abnormalCount = parameters.filter(
      (p) => p.status === 'LOW' || p.status === 'HIGH'
    ).length;

    return {
      parameters,
      ocrText: typeof data.ocrText === 'string' ? data.ocrText : '',
      summary: data?.summary?.text || '',
      summarySource: data?.summary?.source || 'unknown',
      // Server-side disclaimer: authoritative, never taken from the AI response.
      disclaimer: AI_DISCLAIMER,
      fallbackReason: data?.summary?.fallbackReason,
      extraction: {
        source: data?.extraction?.source || 'unknown',
        pages: data?.extraction?.pages ?? 0,
        characters: data?.extraction?.characters ?? 0,
        warnings: Array.isArray(data?.extraction?.warnings) ? data.extraction.warnings : [],
        ocrAvailable: Boolean(data?.extraction?.ocrAvailable),
      },
      stats: {
        parameterCount: parameters.length,
        abnormalCount,
        normalCount: parameters.filter((p) => p.status === 'NORMAL').length,
        unknownCount: parameters.filter((p) => p.status === 'UNKNOWN').length,
      },
      detectedSex: data?.detectedSex ?? null,
      processingMs: data?.processingMs ?? 0,
    };
  }

  /** Score one scan image. Throws with a user-presentable message. */
  static async analyzeScan(
    kind: ScanType,
    buffer: Buffer,
    filename: string,
    mimeType: string
  ): Promise<ScanAnalysis> {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), filename || 'scan');

    let data: any;
    try {
      data = (await client.post(`/api/scans/${kind}`, form)).data;
    } catch (error) {
      throw new Error(describeFailure(error));
    }

    const result = data?.result;
    if (
      data?.success !== true ||
      typeof result?.score !== 'number' ||
      typeof result?.outcome !== 'string' ||
      typeof data.summary !== 'string'
    ) {
      throw new Error('The AI service returned an unexpected response.');
    }

    return {
      result: {
        kind,
        title: String(result.title ?? 'Scan'),
        score: result.score,
        threshold: typeof result.threshold === 'number' ? result.threshold : null,
        flagged: result.flagged === true,
        outcome: result.outcome,
        classes: Array.isArray(result.classes)
          ? result.classes.map((c: any) => ({ label: String(c.label), score: Number(c.score) }))
          : [],
        headline: String(result.headline ?? ''),
        meaning: String(result.meaning ?? ''),
        action: String(result.action ?? ''),
        heatmapNote: String(result.heatmapNote ?? ''),
        model: String(result.model ?? 'unknown'),
        modelVersion: String(result.modelVersion ?? ''),
        limitations: Array.isArray(result.limitations) ? result.limitations.map(String) : [],
      },
      heatmap: typeof data.heatmapPng === 'string' ? Buffer.from(data.heatmapPng, 'base64') : null,
      summary: data.summary,
      processingMs: data.processingMs ?? 0,
    };
  }

  /** The health checks with their questions, sample people and measured accuracy. */
  static async listChecks(): Promise<HealthCheckInfo[]> {
    let data: any;
    try {
      data = (await client.get('/api/checks', { timeout: 10000 })).data;
    } catch (error) {
      throw new Error(describeFailure(error));
    }
    if (!Array.isArray(data?.checks)) throw new Error('The AI service returned an unexpected response.');
    return data.checks;
  }

  /** Score one set of answers. Throws InvalidRequest when an answer has to change. */
  static async runCheck(kind: string, answers: Record<string, number | null>): Promise<HealthCheckResult> {
    let data: any;
    try {
      data = (await client.post(`/api/checks/${encodeURIComponent(kind)}`, { answers }, { timeout: 60000 })).data;
    } catch (error) {
      const status = (error as AxiosError).response?.status;
      const message = describeFailure(error);
      throw status === 422 || status === 404 ? new InvalidRequest(message) : new Error(message);
    }

    const r = data?.result;
    if (
      data?.success !== true ||
      typeof r?.score !== 'number' ||
      typeof r?.above !== 'boolean' ||
      typeof r?.headline !== 'string' ||
      !Array.isArray(r?.reasons)
    ) {
      throw new Error('The AI service returned an unexpected response.');
    }
    return r as HealthCheckResult;
  }

  /**
   * Ask the assistant a question about ONE patient's own results.
   *
   * The context is assembled by the caller from that patient's rows and is the
   * only material the AI service sees — it has no database access of its own,
   * so there is no path by which another patient's data could be reached.
   */
  static async ask(question: string, context: AssistantContext): Promise<AssistantAnswer> {
    let data: any;
    try {
      const response = await client.post('/api/assistant', { question, context }, { timeout: 30000 });
      data = response.data;
    } catch (error) {
      throw new Error(describeFailure(error));
    }

    if (!data || data.success !== true || typeof data.answer !== 'string') {
      throw new Error('The AI service returned an unexpected response.');
    }

    return {
      answer: data.answer,
      kind: data.kind || 'UNMATCHED',
      refused: Boolean(data.refused),
      source: data.source === 'openai' ? 'openai' : 'deterministic',
      citations: Array.isArray(data.citations) ? data.citations : [],
      disclaimer: data.disclaimer || AI_DISCLAIMER,
      fallbackReason: data.fallbackReason,
    };
  }
}
