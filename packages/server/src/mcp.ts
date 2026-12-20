import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {z} from "zod";

const api = process.env.LIUI_API_URL ?? "http://127.0.0.1:4317";
const server = new McpServer({name:"liui",version:"0.1.0"});
async function request(path:string,init?:RequestInit) {
  const response = await fetch(new URL(path,api),{...init,headers:{"content-type":"application/json",...init?.headers}});
  const body = await response.json() as Record<string,unknown>;
  if (!response.ok) throw new Error(String(body.message ?? body.error ?? `LIUI API returned ${response.status}`));
  return body;
}
server.tool("liui_validate_spec","Validate a declarative LIUI JSON specification without storing it.",{spec:z.record(z.unknown())},async({spec})=>{
  try { const result=await request("/v1/specs/validate",{method:"POST",body:JSON.stringify(spec)}); return {content:[{type:"text",text:JSON.stringify(result)}]}; }
  catch(error){return {isError:true,content:[{type:"text",text:error instanceof Error?error.message:"Validation request failed"}]};}
});
server.tool("liui_submit_spec","Validate and store a LIUI specification in the local LIUI server.",{spec:z.record(z.unknown())},async({spec})=>{
  try { const result=await request("/v1/specs",{method:"POST",body:JSON.stringify(spec)}); return {content:[{type:"text",text:JSON.stringify(result)}]}; }
  catch(error){return {isError:true,content:[{type:"text",text:error instanceof Error?error.message:"Submit request failed"}]};}
});
server.tool("liui_get_spec","Retrieve a previously submitted LIUI specification by ID.",{id:z.string().min(1).max(100)},async({id})=>{
  try { const result=await request(`/v1/specs/${encodeURIComponent(id)}`); return {content:[{type:"text",text:JSON.stringify(result)}]}; }
  catch(error){return {isError:true,content:[{type:"text",text:error instanceof Error?error.message:"Get request failed"}]};}
});
server.tool("liui_list_components","List the components and supported properties available to LIUI specifications.",{},async()=>{
  try { const result=await request("/v1/components"); return {content:[{type:"text",text:JSON.stringify(result)}]}; }
  catch(error){return {isError:true,content:[{type:"text",text:error instanceof Error?error.message:"Component lookup failed"}]};}
});
const transport=new StdioServerTransport();
await server.connect(transport);
