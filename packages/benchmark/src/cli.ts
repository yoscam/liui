import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {createSummary,evaluateRecords,loadTasks,parseInputJsonl,writeReport} from "./evaluate.js";

const [command,...args]=process.argv.slice(2);
try {
  if(command==="check") {
    const tasks=loadTasks();
    console.log(`Benchmark assets valid: ${tasks.length} tasks; tracks: HTML, React, LIUI.`);
  } else if(command==="run") {
    const inputIndex=args.indexOf("--input");
    const outputIndex=args.indexOf("--out");
    if(inputIndex<0||!args[inputIndex+1])throw new Error("Usage: pnpm --filter @liui/benchmark run -- --input <attempts.jsonl> [--out <directory>]");
    const inputPath=resolve(args[inputIndex+1]!);
    const outputDir=resolve(outputIndex>=0&&args[outputIndex+1]?args[outputIndex+1]:"benchmark-results");
    const records=parseInputJsonl(readFileSync(inputPath,"utf8"));
    const tasks=loadTasks();
    const evaluated=evaluateRecords(records,tasks);
    const summary=createSummary(evaluated,{inputFile:inputPath,taskSetVersion:"1.0"});
    writeReport(summary,outputDir);
    console.log(`Evaluated ${evaluated.length} attempts. Reports written to ${outputDir}`);
  } else {
    throw new Error("Commands: check | run");
  }
} catch(error) {
  console.error(error instanceof Error?error.message:String(error));
  process.exitCode=1;
}
