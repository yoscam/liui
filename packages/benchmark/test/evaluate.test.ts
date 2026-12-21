import {describe,expect,it} from "vitest";
import {createSummary,evaluateAttempt,evaluateRecords,loadTasks,parseInputJsonl,renderMarkdown} from "../src/evaluate.js";
import type {BenchmarkAttempt} from "../src/types.js";

const tasks=loadTasks();
const task=tasks[0]!;
const base:BenchmarkAttempt={taskId:task.id,track:"liui",model:"test-model",provider:"local",promptVersion:"test-v1",attempt:1,output:JSON.stringify(task.referenceOutputs.liui),durationMs:125,usage:{inputTokens:100,outputTokens:50}};

describe("M6 benchmark evaluator",()=>{
  it("loads unique tasks and validates reference outputs for all tracks",()=>expect(tasks.length).toBeGreaterThanOrEqual(3));
  it("accepts a valid LIUI spec and computes feature coverage",()=>{
    const result=evaluateAttempt(base,task);
    expect(result.valid).toBe(true);
    expect(result.featureCoverage).toBe(1);
  });
  it("rejects malformed JSON and invalid runtime specs",()=>{
    expect(evaluateAttempt({...base,output:"{"},task).valid).toBe(false);
    expect(evaluateAttempt({...base,output:JSON.stringify({version:"1.0",id:"bad",root:[{type:"Nope",props:{}}]})},task).valid).toBe(false);
  });
  it("checks structural HTML and React output without claiming visual equivalence",()=>{
    const html=evaluateAttempt({...base,track:"html",output:task.referenceOutputs.html},task);
    const react=evaluateAttempt({...base,track:"react",output:task.referenceOutputs.react},task);
    expect(html.valid).toBe(true);
    expect(react.valid).toBe(true);
  });
  it("parses JSONL and rejects invalid records",()=>{
    expect(parseInputJsonl(JSON.stringify(base))).toHaveLength(1);
    expect(()=>parseInputJsonl("{bad")).toThrow();
  });
  it("groups retries into task runs and exports Markdown",()=>{
    const retries=[base,{...base,attempt:2,output:JSON.stringify(task.referenceOutputs.liui),durationMs:80}];
    const summary=createSummary(evaluateRecords(retries,tasks),{machine:"test"});
    expect(summary.totals.taskRuns).toBe(1);
    expect(summary.totals.firstPassValidRate).toBe(1);
    expect(renderMarkdown(summary)).toContain("Results by track");
  });
  it("does not invent token totals when usage is missing",()=>{
    const summary=createSummary([evaluateAttempt({...base,usage:undefined},task)]);
    expect(summary.totals.inputTokens).toBeNull();
  });
});
