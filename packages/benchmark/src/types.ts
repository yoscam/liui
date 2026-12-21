export type BenchmarkTrack = "html" | "react" | "liui";
export interface BenchmarkTask { id:string; category:string; title:string; prompt:string; expectedBehaviors:string[]; checks:{html:string[];react:string[];liuiComponents:string[];liuiText:string[]}; referenceOutputs:{html:string;react:string;liui:unknown}; }
export interface BenchmarkAttempt { runId:string; taskId:string; track:BenchmarkTrack; model:string; provider:string; promptVersion:string; settings?:Record<string,unknown>; attempt:number; output:string; durationMs:number; usage?:{inputTokens?:number;outputTokens?:number}; timestamp?:string; }
export interface EvaluatedAttempt extends BenchmarkAttempt { valid:boolean; errors:string[]; featureCoverage:number; coveredFeatures:string[]; missingFeatures:string[]; }
export interface HumanRating { runId:string; taskId:string; track:BenchmarkTrack; reviewer?:string; visual:number; interaction:number; notes?:string; }
export interface BenchmarkAggregate {
 taskRuns:number; firstPassValidRate:number|null; eventualValidRate:number|null;
 meanAttemptsToValid:number|null; meanTimeToValidMs:number|null; inputTokens:number|null; outputTokens:number|null;
}
export interface BenchmarkSummary {
 schemaVersion:"1.0"; generatedAt:string; runMetadata:Record<string,unknown>;
 totals:BenchmarkAggregate & {attempts:number};
 byTrack:Record<BenchmarkTrack,BenchmarkAggregate>;
 byTask:Record<string,Partial<Record<BenchmarkTrack,BenchmarkAggregate>>>;
 attempts:EvaluatedAttempt[]; humanRatings?:HumanRating[];
}