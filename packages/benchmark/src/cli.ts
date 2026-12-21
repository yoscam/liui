import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createSummary,evaluateRecords,loadTasks,parseHumanRatings,parseInputJsonl,writeReport} from "./evaluate.js";
import type {HumanRating} from "./types.js";
const repoRoot=resolve(fileURLToPath(new URL("../../../",import.meta.url)));
const [command,...args]=process.argv.slice(2);
const option=(name:string)=>{const index=args.indexOf(name);return index>=0?args[index+1]:undefined;};
const readJsonFile=<T>(path:string):T=>JSON.parse(readFileSync(resolve(repoRoot,path),"utf8")) as T;
try{
 if(command==="check"){const tasks=loadTasks();console.log(`Benchmark assets valid: ${tasks.length} tasks; tracks: HTML, React, LIUI.`);}
 else if(command==="run"){
  const input=option("--input");if(!input)throw new Error("Usage: pnpm benchmark:run -- --input <attempts.jsonl> [--out <directory>] [--metadata <metadata.json>] [--ratings <ratings.json>]");
  const inputPath=resolve(repoRoot,input),outputDir=resolve(repoRoot,option("--out")??"benchmark-results");
  const records=parseInputJsonl(readFileSync(inputPath,"utf8")),tasks=loadTasks(),evaluated=evaluateRecords(records,tasks);
  const metadata=option("--metadata")?readJsonFile<Record<string,unknown>>(option("--metadata")!):{};
  const ratings=option("--ratings")?parseHumanRatings(readFileSync(resolve(repoRoot,option("--ratings")!),"utf8"),records,tasks):undefined;
  const summary=createSummary(evaluated,{...metadata,inputFile:input,taskSetVersion:"1.0"},ratings);
  writeReport(summary,outputDir);console.log(`Evaluated ${evaluated.length} attempts. Reports written to ${outputDir}`);
 }else throw new Error("Commands: check | run");
}catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}