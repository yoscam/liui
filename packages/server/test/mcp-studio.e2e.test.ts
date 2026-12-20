import {afterEach,describe,expect,it} from "vitest";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {createLiuiServer} from "../src/index.js";
import {createLiuiMcpServer} from "../src/mcp.js";

describe("MCP to Studio end-to-end workflow",()=>{
 let api:ReturnType<typeof createLiuiServer>|undefined;
 let mcp:ReturnType<typeof createLiuiMcpServer>|undefined;
 let client:Client|undefined;
 let dataDir="";
 afterEach(async()=>{
  if(client)await client.close();
  if(mcp)await mcp.close();
  if(api)await api.close();
  if(dataDir)rmSync(dataDir,{recursive:true,force:true});
 });
 it("makes a Cline-style MCP submission available to Studio preview",async()=>{
  dataDir=mkdtempSync(join(tmpdir(),"liui-mcp-e2e-"));
  api=createLiuiServer({dataDir});
  await new Promise<void>(resolve=>api!.server.listen(0,"127.0.0.1",resolve));
  const address=api.server.address();
  if(!address||typeof address==="string")throw new Error("No TCP address");
  const apiUrl=`http://127.0.0.1:${address.port}`;
  mcp=createLiuiMcpServer(apiUrl);
  client=new Client({name:"cline-workflow-test",version:"1.0.0"});
  const [clientTransport,serverTransport]=InMemoryTransport.createLinkedPair();
  await mcp.connect(serverTransport);
  await client.connect(clientTransport);

  const spec={version:"1.0",id:"agent-dashboard",title:"Agent-generated dashboard",root:[{type:"Card",props:{title:"Submitted by MCP"}}]};
  const submitted=await client.callTool({name:"liui_submit_spec",arguments:{spec}});
  expect(submitted.isError).not.toBe(true);
  expect(JSON.stringify(submitted.content)).toContain("agent-dashboard");

  const listed=await client.callTool({name:"liui_list_specs",arguments:{}});
  expect(listed.isError).not.toBe(true);
  expect(JSON.stringify(listed.content)).toContain("Agent-generated dashboard");

  // This is the exact read path used by Studio's /api/v1/specs list and preview requests.
  const studioList=await (await fetch(apiUrl+"/v1/specs")).json() as {specs:Array<{id:string}>};
  expect(studioList.specs[0]?.id).toBe("agent-dashboard");
  const studioPreview=await (await fetch(apiUrl+"/v1/specs/agent-dashboard")).json() as {spec:{title:string;root:Array<{props:Record<string,unknown>}>}};
  expect(studioPreview.spec.title).toBe("Agent-generated dashboard");
  expect(studioPreview.spec.root[0]?.props.title).toBe("Submitted by MCP");
 });
});
