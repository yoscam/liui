import {afterEach,describe,expect,it} from "vitest";
import {createLiuiServer} from "../src/index.js";
import type {LiuiServerHandle} from "../src/index.js";
let app:LiuiServerHandle|undefined;
let baseUrl="";
async function start(options:Parameters<typeof createLiuiServer>[0]={}) {
  app=createLiuiServer(options);
  await new Promise<void>(resolve=>app!.server.listen(0,"127.0.0.1",resolve));
  const address=app.server.address();
  if(!address||typeof address==="string")throw new Error("No TCP address");
  baseUrl=`http://127.0.0.1:${address.port}`;
}
afterEach(async()=>{if(app){await app.close();app=undefined;}});
const spec={version:"1.0",id:"test-ui",root:[{type:"Card",props:{title:"Hello"}}]};
describe("LIUI HTTP API",()=>{
 it("serves health and component catalog",async()=>{await start();expect((await fetch(baseUrl+"/health")).status).toBe(200);const catalog=await (await fetch(baseUrl+"/v1/components")).json() as {components:unknown[]};expect(catalog.components.length).toBe(10);});
 it("validates and stores a valid spec, then retrieves it",async()=>{await start();const valid=await fetch(baseUrl+"/v1/specs/validate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});expect(valid.status).toBe(200);const saved=await fetch(baseUrl+"/v1/specs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});expect(saved.status).toBe(201);expect((await fetch(baseUrl+"/v1/specs/test-ui")).status).toBe(200);});
 it("rejects invalid specs and duplicate IDs",async()=>{await start();const post=()=>fetch(baseUrl+"/v1/specs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});expect((await post()).status).toBe(201);expect((await post()).status).toBe(409);expect((await fetch(baseUrl+"/v1/specs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({bad:true})})).status).toBe(422);});
 it("enforces request body size and loopback-only binding",async()=>{await start({maxBodyBytes:20});const response=await fetch(baseUrl+"/v1/specs/validate",{method:"POST",body:JSON.stringify(spec)});expect(response.status).toBe(413);expect(()=>createLiuiServer({host:"0.0.0.0"})).toThrow(/loopback/);});
 it("returns 404 for unknown specs and routes",async()=>{await start();expect((await fetch(baseUrl+"/v1/specs/missing")).status).toBe(404);expect((await fetch(baseUrl+"/nope")).status).toBe(404);});
});
