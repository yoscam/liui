import {afterEach,describe,expect,it} from "vitest";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createLiuiServer} from "../src/index.js";
import type {LiuiServerHandle} from "../src/index.js";
let app:LiuiServerHandle|undefined;
let baseUrl="";
let dataDir="";
async function start() {
  app=createLiuiServer({dataDir});
  await new Promise<void>(resolve=>app!.server.listen(0,"127.0.0.1",resolve));
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("No TCP address");
  baseUrl=`http://127.0.0.1:${address.port}`;
}
afterEach(async()=>{if(app){await app.close();app=undefined;}if(dataDir){rmSync(dataDir,{recursive:true,force:true});dataDir="";}});
const spec={version:"1.0",id:"test-ui",title:"Test dashboard",root:[{type:"Card",props:{title:"Hello"}}]};
describe("LIUI HTTP API",()=>{
 it("serves health and component catalog",async()=>{dataDir=mkdtempSync(join(tmpdir(),"liui-test-"));await start();expect((await fetch(baseUrl+"/health")).status).toBe(200);const catalog=await (await fetch(baseUrl+"/v1/components")).json() as {components:unknown[]};expect(catalog.components.length).toBe(10);});
 it("validates, stores, lists and retrieves a valid spec",async()=>{
  dataDir=mkdtempSync(join(tmpdir(),"liui-test-"));await start();
  const valid=await fetch(baseUrl+"/v1/specs/validate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});expect(valid.status).toBe(200);
  const saved=await fetch(baseUrl+"/v1/specs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});expect(saved.status).toBe(201);
  const listed=await (await fetch(baseUrl+"/v1/specs")).json() as {specs:Array<{id:string;title?:string}>};expect(listed.specs).toEqual([expect.objectContaining({id:"test-ui",title:"Test dashboard"})]);
  expect((await fetch(baseUrl+"/v1/specs/test-ui")).status).toBe(200);
 });
 it("restores submitted specs after a server restart",async()=>{
  dataDir=mkdtempSync(join(tmpdir(),"liui-test-"));await start();
  const saved=await fetch(baseUrl+"/v1/specs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});expect(saved.status).toBe(201);
  await app!.close();app=undefined;await start();
  const restored=await (await fetch(baseUrl+"/v1/specs/test-ui")).json() as {spec:{title:string}};expect(restored.spec.title).toBe("Test dashboard");
 });
 it("rejects invalid specs and duplicate IDs",async()=>{
  dataDir=mkdtempSync(join(tmpdir(),"liui-test-"));await start();
  const post=()=>fetch(baseUrl+"/v1/specs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});
  expect((await post()).status).toBe(201);expect((await post()).status).toBe(409);
  expect((await fetch(baseUrl+"/v1/specs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({bad:true})})).status).toBe(422);
 });
 it("enforces request body size and loopback-only binding",async()=>{
  dataDir=mkdtempSync(join(tmpdir(),"liui-test-"));app=createLiuiServer({dataDir,maxBodyBytes:20});
  await new Promise<void>(resolve=>app!.server.listen(0,"127.0.0.1",resolve));const address=app.server.address();if(!address||typeof address==="string")throw new Error("No TCP address");baseUrl=`http://127.0.0.1:${address.port}`;
  const response=await fetch(baseUrl+"/v1/specs/validate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});expect(response.status).toBe(413);expect(()=>createLiuiServer({host:"0.0.0.0",persistence:false})).toThrow(/loopback/);
 });
 it("rejects cross-origin browser requests and non-JSON submissions",async()=>{
  dataDir=mkdtempSync(join(tmpdir(),"liui-test-"));await start();
  const post=(headers:Record<string,string>)=>fetch(baseUrl+"/v1/specs/validate",{method:"POST",headers,body:JSON.stringify(spec)});
  expect((await post({})).status).toBe(415);
  expect((await post({"content-type":"application/json",origin:"https://attacker.example"})).status).toBe(403);
  expect((await post({"content-type":"application/json",origin:"http://localhost:5173","sec-fetch-site":"cross-site"})).status).toBe(403);
  expect((await post({"content-type":"application/json",origin:"http://localhost:5173","sec-fetch-site":"same-site"})).status).toBe(200);\n  const invalid={...spec,root:[{type:"Metric",props:{label:42,value:12}}]};\n  const propResponse=await fetch(baseUrl+"/v1/specs/validate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(invalid)});\n  expect(propResponse.status).toBe(422);
 });
 it("rejects oversized persistence stores and invalid timestamps at startup",()=>{
  dataDir=mkdtempSync(join(tmpdir(),"liui-test-"));
  const tooMany=Array.from({length:2001},(_,i)=>({createdAt:new Date().toISOString(),spec:{...spec,id:"stored-"+i}}));
  writeFileSync(join(dataDir,"specs.json"),JSON.stringify(tooMany));
  expect(()=>createLiuiServer({dataDir})).toThrow(/2,000 spec limit/);
  writeFileSync(join(dataDir,"specs.json"),JSON.stringify([{createdAt:"not-a-date",spec}]));
  expect(()=>createLiuiServer({dataDir})).toThrow(/Invalid entry/);
 });
 it("returns 404 for unknown specs and routes",async()=>{dataDir=mkdtempSync(join(tmpdir(),"liui-test-"));await start();expect((await fetch(baseUrl+"/v1/specs/missing")).status).toBe(404);expect((await fetch(baseUrl+"/nope")).status).toBe(404);});
});
