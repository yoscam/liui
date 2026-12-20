import {describe,expect,it} from "vitest";
import {LiuiApiError,LiuiClient} from "../src/index.js";
describe("LiuiClient",()=>{
 it("uses the configured base URL and serializes specs",async()=>{let seen="";const client=new LiuiClient({baseUrl:"http://localhost:9999/",fetch:async(input,init)=>{seen=String(input)+String(init?.body);return new Response(JSON.stringify({valid:true}),{status:200,headers:{"content-type":"application/json"}});}});expect((await client.validate({version:"1.0"})).valid).toBe(true);expect(seen).toContain("http://localhost:9999/v1/specs/validate");expect(seen).toContain('"version":"1.0"');});
 it("exposes structured API errors",async()=>{const client=new LiuiClient({fetch:async()=>new Response(JSON.stringify({error:"not_found",message:"Missing"}),{status:404})});await expect(client.get("missing")).rejects.toBeInstanceOf(LiuiApiError);});
});
