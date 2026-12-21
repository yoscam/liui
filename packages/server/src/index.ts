import {createServer, type IncomingMessage, type Server, type ServerResponse} from "node:http";
import {existsSync,mkdirSync,readFileSync,renameSync,statSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {URL} from "node:url";
import {createDefaultRegistry} from "@liui/components";
import {validateForRuntime} from "@liui/runtime";
import type {UiSpec} from "@liui/schema";

const MAX_BODY_BYTES = 256_000;
const MAX_STORED_SPECS = 2_000;
const MAX_STORE_BYTES = 64 * 1024 * 1024;
const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/;
const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:5173","http://127.0.0.1:5173"];
export interface LiuiServerOptions {host?: string; port?: number; maxBodyBytes?: number; dataDir?: string; persistence?: boolean; allowedOrigins?: readonly string[];}
export interface StoredSpec {spec: UiSpec; createdAt: string;}
export interface SpecSummary {id:string;title?:string;createdAt:string;}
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
  const persistence = options.persistence ?? true;
  const dataDir = resolve(options.dataDir ?? ".liui");
  const storeFile = join(dataDir,"specs.json");
  const allowedOrigins = new Set(options.allowedOrigins ?? DEFAULT_ALLOWED_ORIGINS);
  const registry = createDefaultRegistry();
  const specs = new Map<string, StoredSpec>();

  if (persistence) {
    mkdirSync(dataDir,{recursive:true});
    if (existsSync(storeFile)) {
      if (statSync(storeFile).size > MAX_STORE_BYTES) throw new Error("LIUI persistence file exceeds the 64 MB store limit");
      const saved:unknown = JSON.parse(readFileSync(storeFile,"utf8"));
      if (!Array.isArray(saved)) throw new Error("LIUI persistence file must contain an array");
      if (saved.length > MAX_STORED_SPECS) throw new Error("LIUI persistence file exceeds the 2,000 spec limit");
      for (const entry of saved) {
        if (!entry || typeof entry !== "object" || !("createdAt" in entry) || typeof entry.createdAt !== "string" || !Number.isFinite(Date.parse(entry.createdAt)) || !("spec" in entry)) throw new Error("Invalid entry in LIUI persistence file");
        const result = validateForRuntime(entry.spec,registry);
        if (!result.success || specs.has(result.spec.id)) throw new Error("Invalid or duplicate UI spec in LIUI persistence file");
        specs.set(result.spec.id,{spec:result.spec,createdAt:entry.createdAt});
      }
    }
  }
  const persist = () => {
    if (!persistence) return;
    const serialized = JSON.stringify([...specs.values()]);
    if (Buffer.byteLength(serialized,"utf8") > MAX_STORE_BYTES) throw new Error("LIUI persistence file would exceed the 64 MB store limit");
    const temporary = storeFile + ".tmp";
    writeFileSync(temporary,serialized,"utf8");
    renameSync(temporary,storeFile);
  };

  const server = createServer(async (req,res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.method === "GET" && url.pathname === "/health") { send(res,200,{ok:true,service:"liui",version:"1.0",persistence}); return; }
    if (req.method === "GET" && url.pathname === "/v1/components") {
      send(res,200,{components:registry.list().map(({type,description,allowedProps,propRules,acceptsChildren})=>({type,description,allowedProps,propRules,acceptsChildren}))}); return;
    }
    if (req.method === "GET" && url.pathname === "/v1/specs") {
      const items:SpecSummary[]=[...specs.values()].map(({spec,createdAt})=>({id:spec.id,...(spec.title?{title:spec.title}:{}),createdAt})).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      send(res,200,{specs:items}); return;
    }
    if (req.method === "POST" && (url.pathname === "/v1/specs/validate" || url.pathname === "/v1/specs")) {
      const origin = req.headers.origin;
      if (req.headers["sec-fetch-site"] === "cross-site" || (origin !== undefined && !allowedOrigins.has(origin))) {
        send(res,403,{error:"origin_not_allowed",message:"Browser requests must originate from an allowed local Studio origin"}); return;
      }
      const contentType = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
      if (contentType !== "application/json") {
        send(res,415,{error:"unsupported_media_type",message:"Content-Type must be application/json"}); return;
      }
      try {
        const input = await readJson(req,maxBodyBytes);
        const result = validateForRuntime(input,registry);
        if (!result.success) { send(res,422,{valid:false,errors:result.errors}); return; }
        if (url.pathname === "/v1/specs/validate") { send(res,200,{valid:true,spec:result.spec}); return; }
        const existing = specs.get(result.spec.id);
        if (existing) { send(res,409,{error:"spec_exists",message:"A spec with this ID already exists"}); return; }
        if (specs.size >= MAX_STORED_SPECS) { send(res,507,{error:"store_full",message:"The local spec store is full; remove old specs before submitting more"}); return; }
        const stored = {spec:result.spec,createdAt:new Date().toISOString()};
        specs.set(result.spec.id,stored);
        try { persist(); }
        catch(error) { specs.delete(result.spec.id); throw error; }
        send(res,201,{id:result.spec.id,createdAt:stored.createdAt,spec:stored.spec}); return;
      } catch (error) {
        const status = typeof error === "object" && error !== null && "status" in error ? Number(error.status) : 500;
        send(res,status,{error:status===413?"payload_too_large":status===400?"invalid_request":"storage_error",message:error instanceof Error?error.message:"Request could not be processed"}); return;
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
