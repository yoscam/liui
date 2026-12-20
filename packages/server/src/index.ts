import {createServer, type IncomingMessage, type Server, type ServerResponse} from "node:http";
import {URL} from "node:url";
import {createDefaultRegistry} from "@liui/components";
import {validateForRuntime} from "@liui/runtime";
import type {UiSpec} from "@liui/schema";

const MAX_BODY_BYTES = 256_000;
const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/;
export interface LiuiServerOptions {host?: string; port?: number; maxBodyBytes?: number;}
export interface StoredSpec {spec: UiSpec; createdAt: string;}
export interface LiuiServerHandle {server: Server; host: string; port: number; close: () => Promise<void>;}

function send(res: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(payload),"cache-control":"no-store","x-content-type-options":"nosniff"});
  res.end(payload);
}
async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.byteLength;
    if (size > limit) throw Object.assign(new Error("Request body exceeds size limit"), {status:413});
    chunks.push(buffer);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Request body must be valid JSON"), {status:400}); }
}
export function createLiuiServer(options: LiuiServerOptions = {}): LiuiServerHandle {
  const host = options.host ?? "127.0.0.1";
  if (host !== "127.0.0.1" && host !== "::1" && host !== "localhost") throw new Error("LIUI server only supports loopback hosts");
  const port = options.port ?? 4317;
  const maxBodyBytes = options.maxBodyBytes ?? MAX_BODY_BYTES;
  const registry = createDefaultRegistry();
  const specs = new Map<string, StoredSpec>();
  const server = createServer(async (req,res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.method === "GET" && url.pathname === "/health") { send(res,200,{ok:true,service:"liui",version:"1.0"}); return; }
    if (req.method === "GET" && url.pathname === "/v1/components") {
      send(res,200,{components:registry.list().map(({type,description,allowedProps,acceptsChildren})=>({type,description,allowedProps,acceptsChildren}))}); return;
    }
    if (req.method === "POST" && (url.pathname === "/v1/specs/validate" || url.pathname === "/v1/specs")) {
      try {
        const input = await readJson(req,maxBodyBytes);
        const result = validateForRuntime(input,registry);
        if (!result.success) { send(res,422,{valid:false,errors:result.errors}); return; }
        if (url.pathname === "/v1/specs/validate") { send(res,200,{valid:true,spec:result.spec}); return; }
        const existing = specs.get(result.spec.id);
        if (existing) { send(res,409,{error:"spec_exists",message:"A spec with this ID already exists"}); return; }
        const stored = {spec:result.spec,createdAt:new Date().toISOString()};
        specs.set(result.spec.id,stored);
        send(res,201,{id:result.spec.id,createdAt:stored.createdAt,spec:stored.spec}); return;
      } catch (error) {
        const status = typeof error === "object" && error !== null && "status" in error ? Number(error.status) : 400;
        send(res,status,{error:status===413?"payload_too_large":"invalid_request",message:error instanceof Error?error.message:"Invalid request"}); return;
      }
    }
    const match = url.pathname.match(/^\/v1\/specs\/([^/]+)$/);
    if (req.method === "GET" && match) {
      let id: string;
      try { id = decodeURIComponent(match[1] ?? ""); } catch { send(res,400,{error:"invalid_id"}); return; }
      if (!ID_PATTERN.test(id)) { send(res,400,{error:"invalid_id"}); return; }
      const stored = specs.get(id);
      if (!stored) { send(res,404,{error:"not_found",message:"UI specification not found"}); return; }
      send(res,200,{id,createdAt:stored.createdAt,spec:stored.spec}); return;
    }
    send(res,404,{error:"not_found",message:"Route not found"});
  });
  return {
    server,host,port,
    close:()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))
  };
}
