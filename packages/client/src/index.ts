import type {UiSpec} from "@liui/schema";
export interface LiuiClientOptions {baseUrl?:string;fetch?:typeof fetch;}
export interface ApiError {error:string;message?:string;errors?:string[];}
export class LiuiApiError extends Error {
  constructor(public readonly status:number,public readonly body:ApiError){super(body.message??body.error);this.name="LiuiApiError";}
}
export class LiuiClient {
  private readonly baseUrl:string;
  private readonly fetcher:typeof fetch;
  constructor(options:LiuiClientOptions={}) {this.baseUrl=(options.baseUrl??"http://127.0.0.1:4317").replace(/\/$/,"");this.fetcher=options.fetch??fetch;}
  private async call<T>(path:string,init?:RequestInit):Promise<T>{
    const response=await this.fetcher(this.baseUrl+path,{...init,headers:{"content-type":"application/json",...init?.headers}});
    const body=await response.json() as T & ApiError;
    if(!response.ok)throw new LiuiApiError(response.status,body);
    return body;
  }
  health(){return this.call<{ok:boolean;service:string;version:string}>("/health");}
  validate(spec:unknown){return this.call<{valid:boolean;spec?:UiSpec;errors?:string[]}>("/v1/specs/validate",{method:"POST",body:JSON.stringify(spec)});}
  submit(spec:UiSpec){return this.call<{id:string;createdAt:string;spec:UiSpec}>("/v1/specs",{method:"POST",body:JSON.stringify(spec)});}
  get(id:string){return this.call<{id:string;createdAt:string;spec:UiSpec}>(`/v1/specs/${encodeURIComponent(id)}`);}
  components(){return this.call<{components:Array<{type:string;description:string;allowedProps:string[];acceptsChildren:boolean}>}>("/v1/components");}
}
