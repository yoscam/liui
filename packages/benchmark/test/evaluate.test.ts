import {describe,expect,it} from "vitest";
import {createDefaultRegistry} from "@liui/components";
import {validateForRuntime} from "@liui/runtime";
import {createSummary,evaluateAttempt,evaluateRecords,loadTasks,parseHumanRatings,parseInputJsonl,renderMarkdown} from "../src/evaluate.js";
import {fillRepairPrompt} from "../src/repair.js";
import type {BenchmarkAttempt} from "../src/types.js";
const tasks=loadTasks(),task=tasks[0]!;
const base:BenchmarkAttempt={runId:"replicate-1",taskId:task.id,track:"liui",model:"test-model",provider:"local",promptVersion:"test-v1",attempt:1,output:JSON.stringify(task.referenceOutputs.liui),durationMs:125,usage:{inputTokens:100,outputTokens:50}};
describe("M6 benchmark evaluator",()=>{
 it("loads six tasks and validates reference outputs for all tracks",()=>expect(tasks.length).toBe(6));
 it("accepts valid LIUI and computes component plus content coverage",()=>{const result=evaluateAttempt(base,task);expect(result.valid).toBe(true);expect(result.featureCoverage).toBe(1);});
 it("accepts a boolean Metric value, matching the published catalog",()=>{
  const spec={version:"1.0",id:"metric-bool",root:[{type:"Metric",props:{label:"Ready",value:true}}]};
  expect(validateForRuntime(spec,createDefaultRegistry()).success).toBe(true);
 });
 it("rejects malformed JSON, invalid runtime specs and missing required content",()=>{
  const malformed=evaluateAttempt({...base,output:"{"},task);
  expect(malformed.valid).toBe(false);expect(malformed.errors.join(" ")).toContain("not valid JSON");expect(malformed.errors.join(" ")).toContain("position");
  expect(evaluateAttempt({...base,output:JSON.stringify({version:"1.0",id:"bad",root:[{type:"Nope",props:{}}]})},task).valid).toBe(false);
  const missing=evaluateAttempt({...base,output:base.output.replace(/request volume/gi,"QPS")},task);
  expect(missing.valid).toBe(false);expect(missing.errors.join(" ")).toContain("Missing required features");
 });
 it("requires React outputs to build, not just to contain the right words",()=>{
  const reference=task.referenceOutputs.react;
  expect(evaluateAttempt({...base,track:"react",output:reference},task).valid).toBe(true);
  const twoDefaults=evaluateAttempt({...base,track:"react",output:reference+"\nexport default function Extra(){return null;}"},task);
  expect(twoDefaults.valid).toBe(false);expect(twoDefaults.errors.join(" ")).toContain("does not build");
  const broken=evaluateAttempt({...base,track:"react",output:reference.replace("return <main>","return <main")},task);
  expect(broken.valid).toBe(false);expect(broken.errors.join(" ")).toContain("does not build");
  // Build check only: an undefined identifier is valid JavaScript and is not caught here.
  const unresolved=evaluateAttempt({...base,track:"react",output:'import {missing} from "./does-not-exist";\nconsole.log(missing);\n'+reference},task);
  expect(unresolved.valid).toBe(false);expect(unresolved.errors.join(" ")).toContain("does not build");
 });
 it("checks structural HTML and React without claiming visual equivalence",()=>{
  expect(evaluateAttempt({...base,track:"html",output:task.referenceOutputs.html},task).valid).toBe(true);
  expect(evaluateAttempt({...base,track:"react",output:task.referenceOutputs.react},task).valid).toBe(true);
 });
 it("parses JSONL and requires run IDs",()=>{
  expect(parseInputJsonl(JSON.stringify(base))).toHaveLength(1);
  expect(()=>parseInputJsonl("{bad")).toThrow();
  expect(()=>parseInputJsonl(JSON.stringify({...base,runId:undefined}))).toThrow();
 });
 it("rejects duplicate or non-contiguous retry numbering",()=>{
  expect(()=>parseInputJsonl([base,{...base,attempt:1}].map(item=>JSON.stringify(item)).join("\n"))).toThrow();
  expect(()=>parseInputJsonl(JSON.stringify({...base,attempt:2}))).toThrow();
 });
 it("groups retries by replicate and exports Markdown",()=>{
  const retries=[base,{...base,attempt:2,output:"{",durationMs:80}];
  const summary=createSummary(evaluateRecords(retries,tasks),{machine:"test"});
  expect(summary.totals.taskRuns).toBe(1);
  expect(summary.totals.firstPassValidRate).toBe(1);
  expect(renderMarkdown(summary)).toContain("Results by track");
  expect(renderMarkdown(summary)).toContain("Results by task and track");
  expect(summary.byTask[task.id]?.liui?.taskRuns).toBe(1);
 });
 it("validates human ratings and matches them to recorded runs",()=>{
  const rating={runId:base.runId,taskId:base.taskId,track:base.track,visual:4,interaction:5,notes:"Clear hierarchy"};
  expect(parseHumanRatings(JSON.stringify([rating]),[base],tasks)).toEqual([rating]);
  expect(()=>parseHumanRatings(JSON.stringify([{...rating,visual:6}]),[base],tasks)).toThrow(/1 to 5/);
  expect(()=>parseHumanRatings(JSON.stringify([{...rating,runId:"missing"}]),[base],tasks)).toThrow(/does not match/);
  expect(()=>parseHumanRatings("{}",[base],tasks)).toThrow(/JSON array/);
 });
 it("does not invent token totals when usage is missing",()=>{const withoutUsage={...base};delete withoutUsage.usage;expect(createSummary([evaluateAttempt(withoutUsage,task)]).totals.inputTokens).toBeNull();});
 it("fills the repair template once and keeps the previous artifact verbatim",()=>{
  const previous="keep [TASK_PROMPT] and [VALIDATION_ERRORS] inside the artifact";
  const filled=fillRepairPrompt("Task:\n[TASK_PROMPT]\n\nErrors:\n[VALIDATION_ERRORS]\n\nArtifact:\n[PREVIOUS_OUTPUT]\n",task.prompt,["bad key"],previous);
  expect(filled).toContain(task.prompt);expect(filled).toContain("- bad key");expect(filled).toContain(previous);expect(filled).not.toContain("[PREVIOUS_OUTPUT]");
 });
});