import {readFileSync,readdirSync,mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {reactBuildError} from "./react-build.js";
import {createDefaultRegistry} from "@liui/components";
import {validateForRuntime} from "@liui/runtime";
import type {UiNode} from "@liui/schema";
import type {BenchmarkAttempt,BenchmarkTask,BenchmarkTrack,EvaluatedAttempt,BenchmarkSummary,HumanRating,BenchmarkAggregate} from "./types.js";

const registry=createDefaultRegistry();
const tracks:BenchmarkTrack[]=["html","react","liui"];
const isRecord=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==="object"&&!Array.isArray(value);
const mean=(values:number[]):number|null=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
const rate=(values:boolean[]):number|null=>values.length?values.filter(Boolean).length/values.length:null;
const taskTypes=(root:UiNode[]):Set<string>=>{const types=new Set<string>();const visit=(nodes:UiNode[])=>nodes.forEach(node=>{types.add(node.type);if(node.children)visit(node.children);});visit(root);return types;};

export function loadTasks(tasksDir=fileURLToPath(new URL("../tasks/",import.meta.url))):BenchmarkTask[]{
 const tasks=readdirSync(tasksDir).filter(name=>name.endsWith(".json")).sort().map(name=>JSON.parse(readFileSync(join(tasksDir,name),"utf8")) as BenchmarkTask);
 const ids=new Set<string>();
 for(const task of tasks){
  if(!task.id||ids.has(task.id))throw new Error("Task IDs must be present and unique: "+task.id);ids.add(task.id);
  if(!task.prompt||!task.expectedBehaviors?.length||!task.checks||!task.referenceOutputs)throw new Error("Task is missing required fields: "+task.id);
  for(const track of tracks)if(!task.referenceOutputs[track])throw new Error("Missing "+track+" reference output for "+task.id);
  for(const track of ["html","react"] as const){const output=task.referenceOutputs[track].toLowerCase();const checks=task.checks[track];if(!checks.length||checks.some(check=>!output.includes(check.toLowerCase())))throw new Error("Reference "+track+" output fails its checks: "+task.id);}
  const referenceBuildError=reactBuildError(task.referenceOutputs.react);if(referenceBuildError)throw new Error("Reference React output does not build for "+task.id+": "+referenceBuildError);
  const reference=validateForRuntime(task.referenceOutputs.liui,registry);
  if(!reference.success)throw new Error("Reference LIUI spec is invalid for "+task.id+": "+reference.errors.join("; "));
  const used=taskTypes(reference.spec.root);
  for(const component of task.checks.liuiComponents)if(!used.has(component))throw new Error("Reference LIUI output does not use "+component+" in "+task.id);
  const referenceText=JSON.stringify(reference.spec).toLowerCase();
  for(const phrase of task.checks.liuiText)if(!referenceText.includes(phrase.toLowerCase()))throw new Error("Reference LIUI output is missing required text "+phrase+" in "+task.id);
 }
 return tasks;
}

export function parseInputJsonl(content:string):BenchmarkAttempt[]{
 const records=content.split(/\r?\n/).map((line,index)=>({line,index})).filter(item=>item.line.trim()).map(({line,index})=>{
  let value:unknown;try{value=JSON.parse(line);}catch{throw new Error("Invalid JSON on input line "+(index+1));}
  if(!isRecord(value))throw new Error("Input line "+(index+1)+" must be an object");
  const item=value as unknown as BenchmarkAttempt;
  if(!item.runId||!item.taskId||!tracks.includes(item.track)||!item.model||!item.provider||!item.promptVersion)throw new Error("Input line "+(index+1)+" is missing runId, taskId, track, model, provider or promptVersion");
  if(!Number.isInteger(item.attempt)||item.attempt<1)throw new Error("Attempt must be a positive integer on line "+(index+1));
  if(typeof item.output!=="string"||!item.output.trim())throw new Error("Output must be a non-empty string on line "+(index+1));
  if(!Number.isFinite(item.durationMs)||item.durationMs<0)throw new Error("durationMs must be a non-negative number on line "+(index+1));
  if(item.usage)for(const [key,count] of Object.entries(item.usage))if(!["inputTokens","outputTokens"].includes(key)||!Number.isFinite(count)||Number(count)<0)throw new Error("Token usage must contain non-negative finite inputTokens/outputTokens on line "+(index+1));
  return item;
 });
 const groups=new Map<string,number[]>();
 for(const item of records){const key=[item.runId,item.taskId,item.track,item.model,item.provider,item.promptVersion].join("|");const attempts=groups.get(key)??[];if(attempts.includes(item.attempt))throw new Error("Duplicate attempt number "+item.attempt+" for run "+item.runId);attempts.push(item.attempt);groups.set(key,attempts);}
 for(const [key,attempts] of groups){attempts.sort((a,b)=>a-b);if(attempts.some((attempt,index)=>attempt!==index+1))throw new Error("Attempt numbers must be contiguous from 1 for run "+key.split("|")[0]);}
 return records;
}

export function evaluateAttempt(attempt:BenchmarkAttempt,task:BenchmarkTask):EvaluatedAttempt{
 const errors:string[]=[];let coveredFeatures:string[]=[];let missingFeatures:string[]=[];
 if(attempt.track==="liui"){
  let parsed:unknown;try{parsed=JSON.parse(attempt.output);}catch(error){errors.push("Output is not valid JSON"+(error instanceof SyntaxError?": "+error.message:""));}
  if(parsed!==undefined){const result=validateForRuntime(parsed,registry);if(!result.success)errors.push(...result.errors);else{const types=taskTypes(result.spec.root);const text=JSON.stringify(result.spec).toLowerCase();coveredFeatures=[...task.checks.liuiComponents.filter(component=>types.has(component)),...task.checks.liuiText.filter(phrase=>text.includes(phrase.toLowerCase()))];missingFeatures=[...task.checks.liuiComponents.filter(component=>!types.has(component)),...task.checks.liuiText.filter(phrase=>!text.includes(phrase.toLowerCase()))];if(missingFeatures.length)errors.push("Missing required features: "+missingFeatures.join(", "));}}
 }else{
  const output=attempt.output.toLowerCase();const checks=task.checks[attempt.track];
  coveredFeatures=checks.filter(check=>output.includes(check.toLowerCase()));missingFeatures=checks.filter(check=>!output.includes(check.toLowerCase()));
  if(attempt.track==="html"&&!/<[a-z][\s\S]*>/i.test(attempt.output))errors.push("Output does not contain recognizable HTML markup");
  if(attempt.track==="react"&&!/(function\s+[A-Z]|const\s+[A-Z][\w]*\s*=|export\s+default)/.test(attempt.output))errors.push("Output does not contain a recognizable React component declaration");
  else if(attempt.track==="react"){const buildError=reactBuildError(attempt.output);if(buildError)errors.push("React output does not build: "+buildError);}
  if(missingFeatures.length)errors.push("Missing required features: "+missingFeatures.join(", "));
 }
 const total=attempt.track==="liui"?task.checks.liuiComponents.length+task.checks.liuiText.length:task.checks[attempt.track].length;
 const valid=errors.length===0&&missingFeatures.length===0;
 return {...attempt,valid,errors,featureCoverage:total?coveredFeatures.length/total:0,coveredFeatures,missingFeatures};
}

function aggregate(attempts:EvaluatedAttempt[]):BenchmarkAggregate{
 const groups=new Map<string,EvaluatedAttempt[]>();
 for(const attempt of attempts){const key=[attempt.runId,attempt.taskId,attempt.track,attempt.model,attempt.provider,attempt.promptVersion].join("|");groups.set(key,[...(groups.get(key)??[]),attempt]);}
 const runs=[...groups.values()].map(items=>items.sort((a,b)=>a.attempt-b.attempt));
 const first=runs.map(items=>items[0]!.valid),eventual=runs.map(items=>items.some(item=>item.valid));
 const attemptsToValid=runs.flatMap(items=>{const index=items.findIndex(item=>item.valid);return index<0?[]:[index+1];});
 const times=runs.flatMap(items=>{const index=items.findIndex(item=>item.valid);return index<0?[]:[items.slice(0,index+1).reduce((sum,item)=>sum+item.durationMs,0)];});
 const inputTokens=attempts.length>0&&attempts.every(item=>item.usage?.inputTokens!==undefined)?attempts.reduce((sum,item)=>sum+(item.usage?.inputTokens??0),0):null;
 const outputTokens=attempts.length>0&&attempts.every(item=>item.usage?.outputTokens!==undefined)?attempts.reduce((sum,item)=>sum+(item.usage?.outputTokens??0),0):null;
 return {taskRuns:runs.length,firstPassValidRate:rate(first),eventualValidRate:rate(eventual),meanAttemptsToValid:mean(attemptsToValid),meanTimeToValidMs:mean(times),inputTokens,outputTokens};
}
export function parseHumanRatings(content:string,attempts:BenchmarkAttempt[],tasks:BenchmarkTask[]):HumanRating[]{
 let parsed:unknown;try{parsed=JSON.parse(content);}catch{throw new Error("Human ratings file must contain valid JSON");}
 if(!Array.isArray(parsed))throw new Error("Human ratings must be a JSON array");
 const taskIds=new Set(tasks.map(task=>task.id));
 const runGroups=new Map<string,Set<string>>();
 for(const attempt of attempts){const keys=runGroups.get(attempt.runId)??new Set<string>();keys.add(attempt.taskId+"|"+attempt.track);runGroups.set(attempt.runId,keys);}
 const seen=new Set<string>();
 return parsed.map((value,index)=>{
  if(!isRecord(value))throw new Error("Human rating "+(index+1)+" must be an object");
  const rating=value as unknown as HumanRating;
  if(typeof rating.runId!=="string"||!rating.runId.trim()||typeof rating.taskId!=="string"||!rating.taskId.trim()||!tracks.includes(rating.track))throw new Error("Human rating "+(index+1)+" requires runId, taskId and a valid track");
  if(!taskIds.has(rating.taskId))throw new Error("Human rating "+(index+1)+" references unknown task: "+rating.taskId);
  if(!Number.isInteger(rating.visual)||rating.visual<1||rating.visual>5||!Number.isInteger(rating.interaction)||rating.interaction<1||rating.interaction>5)throw new Error("Human rating "+(index+1)+" scores must be integers from 1 to 5");
  if(rating.reviewer!==undefined&&typeof rating.reviewer!=="string")throw new Error("Human rating "+(index+1)+" reviewer must be a string");
  if(rating.notes!==undefined&&typeof rating.notes!=="string")throw new Error("Human rating "+(index+1)+" notes must be a string");
  if(!runGroups.get(rating.runId)?.has(rating.taskId+"|"+rating.track))throw new Error("Human rating "+(index+1)+" does not match a recorded run/task/track");
  const key=rating.runId+"|"+(rating.reviewer??"");
  if(seen.has(key))throw new Error("Duplicate human rating for run "+rating.runId+" and reviewer "+(rating.reviewer??"(unspecified)"));
  seen.add(key);return rating;
 });
}
export function createSummary(attempts:EvaluatedAttempt[],runMetadata:Record<string,unknown>={},humanRatings?:HumanRating[]):BenchmarkSummary{
 const byTrack:BenchmarkSummary["byTrack"]={html:aggregate(attempts.filter(item=>item.track==="html")),react:aggregate(attempts.filter(item=>item.track==="react")),liui:aggregate(attempts.filter(item=>item.track==="liui"))};
 const byTask:BenchmarkSummary["byTask"]={};
 for(const taskId of new Set(attempts.map(item=>item.taskId))){byTask[taskId]={};for(const track of tracks){const matching=attempts.filter(item=>item.taskId===taskId&&item.track===track);if(matching.length)byTask[taskId]![track]=aggregate(matching);}}
 return {schemaVersion:"1.0",generatedAt:new Date().toISOString(),runMetadata,totals:{attempts:attempts.length,...aggregate(attempts)},byTrack,byTask,attempts,...(humanRatings?{humanRatings}:{})};
}
export function renderMarkdown(summary:BenchmarkSummary):string{
 const pct=(value:number|null)=>value===null?"n/a":(value*100).toFixed(1)+"%";const ms=(value:number|null)=>value===null?"n/a":value.toFixed(0)+" ms";
 const lines=["# LIUI benchmark report","","Generated: "+summary.generatedAt,"","## Run metadata","","```json",JSON.stringify(summary.runMetadata,null,2),"```","","## Results by track","","| Track | Task runs | First-pass valid | Eventual valid | Mean attempts to valid | Mean time to valid | Input tokens | Output tokens |","|---|---:|---:|---:|---:|---:|---:|---:|"];
 for(const [track,result] of Object.entries(summary.byTrack))lines.push(`| ${track} | ${result.taskRuns} | ${pct(result.firstPassValidRate)} | ${pct(result.eventualValidRate)} | ${result.meanAttemptsToValid?.toFixed(2)??"n/a"} | ${ms(result.meanTimeToValidMs)} | ${result.inputTokens??"n/a"} | ${result.outputTokens??"n/a"} |`);
 lines.push("","## Results by task and track","","| Task | Track | Task runs | First-pass valid | Eventual valid | Mean attempts to valid | Mean time to valid |","|---|---|---:|---:|---:|---:|---:|");
 for(const [taskId,taskResults] of Object.entries(summary.byTask))for(const [track,result] of Object.entries(taskResults))lines.push(`| ${taskId} | ${track} | ${result.taskRuns} | ${pct(result.firstPassValidRate)} | ${pct(result.eventualValidRate)} | ${result.meanAttemptsToValid?.toFixed(2)??"n/a"} | ${ms(result.meanTimeToValidMs)} |`);
 lines.push("","## Attempt details","","| Run | Task | Track | Model | Attempt | Valid | Feature coverage | Duration | Errors |","|---|---|---|---|---:|---|---:|---:|---|");
 for(const item of summary.attempts)lines.push(`| ${item.runId} | ${item.taskId} | ${item.track} | ${item.model} | ${item.attempt} | ${item.valid?"yes":"no"} | ${(item.featureCoverage*100).toFixed(0)}% | ${item.durationMs} ms | ${item.errors.join("; ").replace(/\|/g,"/")||"—"} |`);
 lines.push("","## Human ratings","","Visual and interaction ratings are stored separately from automated validity.");
 for(const rating of summary.humanRatings??[])lines.push(`- ${rating.runId} / ${rating.taskId} / ${rating.track}: visual ${rating.visual}/5, interaction ${rating.interaction}/5${rating.reviewer?" — "+rating.reviewer:""}${rating.notes?"; "+rating.notes:""}`);
 lines.push("","## Interpretation notes","","- HTML and React checks are deterministic structural/feature checks, not browser rendering or semantic-equivalence proofs.","- React outputs must also bundle with esbuild; a build failure makes the attempt invalid. Building does not prove the component renders or behaves correctly.","- LIUI validity means schema and runtime component-contract validation passed; it does not measure visual quality.","- Token totals are reported only when every attempt in the relevant group supplies provider-reported usage metadata.","- Human visual and interaction ratings are not folded into automated validity.");
 return lines.join("\n")+"\n";
}
export function writeReport(summary:BenchmarkSummary,outputDir:string):void{mkdirSync(outputDir,{recursive:true});writeFileSync(join(outputDir,"results.json"),JSON.stringify(summary,null,2)+"\n","utf8");writeFileSync(join(outputDir,"report.md"),renderMarkdown(summary),"utf8");}
export function evaluateRecords(records:BenchmarkAttempt[],tasks:BenchmarkTask[]):EvaluatedAttempt[]{const taskMap=new Map(tasks.map(task=>[task.id,task]));return records.map(record=>{const task=taskMap.get(record.taskId);if(!task)throw new Error("Unknown benchmark task: "+record.taskId);return evaluateAttempt(record,task);});}