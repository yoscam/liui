export type BenchmarkTrack = "html" | "react" | "liui";
export interface BenchmarkTask {
  id: string;
  category: string;
  title: string;
  prompt: string;
  expectedBehaviors: string[];
  checks: {
    html: string[];
    react: string[];
    liuiComponents: string[];
  };
  referenceOutputs: {
    html: string;
    react: string;
    liui: unknown;
  };
}
export interface BenchmarkAttempt {
  taskId: string;
  track: BenchmarkTrack;
  model: string;
  provider: string;
  promptVersion: string;
  settings?: Record<string, unknown>;
  attempt: number;
  output: string;
  durationMs: number;
  usage?: { inputTokens?: number; outputTokens?: number };
  timestamp?: string;
}
export interface EvaluatedAttempt extends BenchmarkAttempt {
  valid: boolean;
  errors: string[];
  featureCoverage: number;
  coveredFeatures: string[];
  missingFeatures: string[];
}
export interface BenchmarkSummary {
  schemaVersion: "1.0";
  generatedAt: string;
  runMetadata: Record<string, unknown>;
  totals: {
    attempts: number;
    taskRuns: number;
    firstPassValidRate: number | null;
    eventualValidRate: number | null;
    meanAttemptsToValid: number | null;
    meanTimeToValidMs: number | null;
    inputTokens: number | null;
    outputTokens: number | null;
  };
  byTrack: Record<string, {
    taskRuns: number;
    firstPassValidRate: number | null;
    eventualValidRate: number | null;
    meanAttemptsToValid: number | null;
    meanTimeToValidMs: number | null;
    inputTokens: number | null;
    outputTokens: number | null;
  }>;
  attempts: EvaluatedAttempt[];
  humanRatings?: Array<{taskId:string;track:BenchmarkTrack;reviewer?:string;visual:number;interaction:number;notes?:string}>;
}