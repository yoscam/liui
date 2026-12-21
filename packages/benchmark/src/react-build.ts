// Checks that a React output can be bundled the same way the blinded review kit bundles it.
// This is a build check, not a render or behaviour test: unresolved imports, syntax errors and duplicate default exports fail;
// a component that builds but crashes at runtime still passes.
import {existsSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {buildSync} from "esbuild";

const repo=fileURLToPath(new URL("../../../",import.meta.url));
const studioNodeModules=join(repo,"apps/studio/node_modules");

// Same rule as review-build.mjs: an output without a default export gets one added for its first capitalised component.
export function reactEntry(source:string):string{
 if(/export\s+default/.test(source))return source;
 const match=/(?:^|\n)\s*(?:export\s+)?(?:function\s+([A-Z]\w*)|const\s+([A-Z]\w*)\s*=)/.exec(source);
 if(!match)throw new Error("No component declaration found");
 return source+"\nexport default "+(match[1]??match[2])+";\n";
}

// Returns null when the output builds, otherwise a one-line reason.
export function reactBuildError(source:string):string|null{
 if(!existsSync(join(studioNodeModules,"react")))return "React build check unavailable: run pnpm install (apps/studio dependencies are missing)";
 try{
  buildSync({stdin:{contents:reactEntry(source),loader:"tsx",resolveDir:join(repo,"apps/studio/src"),sourcefile:"entry.tsx"},bundle:true,write:false,outdir:"out",format:"iife",platform:"browser",target:"es2020",jsx:"automatic",nodePaths:[studioNodeModules],logLevel:"silent",define:{"process.env.NODE_ENV":"\"production\""},loader:{".css":"css"}});
  return null;
 }catch(error){
  const first=(error as {errors?:{text:string;location?:{line:number}|null}[]}).errors?.[0];
  return first?first.text+(first.location?" (line "+first.location.line+")":""):(error instanceof Error?error.message:String(error));
 }
}
