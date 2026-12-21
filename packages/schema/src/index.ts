import { z } from "zod";

export const UI_SPEC_VERSION = "1.0" as const;
export const ComponentTypeSchema = z.enum(["Stack","Grid","Card","Metric","Chart","Table","Button","Input","Select","Alert"]);
const Primitive = z.union([z.string(),z.number(),z.boolean(),z.null()]);
const JsonValue: z.ZodType<unknown> = z.lazy(()=>z.union([Primitive,z.array(JsonValue),z.record(JsonValue)]));
export const ActionSchema = z.object({id:z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/),label:z.string().max(120).optional()}).strict();
export interface UiNode { id?:string|undefined; type:z.infer<typeof ComponentTypeSchema>; props:Record<string,unknown>; children?:UiNode[]|undefined; action?:{id:string;label?:string|undefined}|undefined; }
export const NodeSchema: z.ZodType<UiNode,z.ZodTypeDef,unknown> = z.lazy(()=>z.object({id:z.string().min(1).max(100).optional(),type:ComponentTypeSchema,props:z.record(JsonValue).default({}),children:z.array(NodeSchema).max(100).optional(),action:ActionSchema.optional()}).strict());
export const UiSpecSchema=z.object({version:z.literal(UI_SPEC_VERSION),id:z.string().min(1).max(100),title:z.string().max(160).optional(),data:z.record(JsonValue).optional(),actions:z.array(ActionSchema).max(100).optional(),root:z.array(NodeSchema).min(1).max(100)}).strict();
export type ComponentType=z.infer<typeof ComponentTypeSchema>;
export type UiSpec=z.infer<typeof UiSpecSchema>;
export type UiAction=z.infer<typeof ActionSchema>;
export type UiState=Record<string,unknown>;
export type ValidationResult={success:true;data:UiSpec}|{success:false;errors:Array<{path:string;message:string}>};

const MAX_SCHEMA_BYTES=256_000;
const MAX_SCHEMA_DEPTH=64;
const MAX_SCHEMA_VALUES=12_000;

/** Bound input size and object depth before invoking recursive Zod schemas. */
function preflight(input:unknown):string|undefined {
 let serialized:string|undefined;
 try { serialized=JSON.stringify(input); }
 catch { return "Specification must be JSON-serializable"; }
 if(typeof serialized!=="string")return "Specification must be a JSON value";
 if(new TextEncoder().encode(serialized).byteLength>MAX_SCHEMA_BYTES)return "Specification exceeds maximum serialized size";
 const pending:Array<{value:unknown;depth:number}>=[{value:input,depth:0}];
 const seen=new WeakSet<object>();
 let values=0;
 while(pending.length){
  const current=pending.pop()!;
  values++;
  if(values>MAX_SCHEMA_VALUES)return "Specification contains too many values";
  if(!current.value||typeof current.value!=="object")continue;
  if(current.depth>MAX_SCHEMA_DEPTH)return "Specification exceeds maximum structural nesting depth";
  if(seen.has(current.value))continue;
  seen.add(current.value);
  for(const value of Object.values(current.value as Record<string,unknown>))pending.push({value,depth:current.depth+1});
 }
 return undefined;
}

export function validateUiSpec(input:unknown):ValidationResult {
 const preflightError=preflight(input);
 if(preflightError)return {success:false,errors:[{path:"$",message:preflightError}]};
 const parsed=UiSpecSchema.safeParse(input);
 if(parsed.success){
  const errors:Array<{path:string;message:string}>=[];
  const declared=new Set((parsed.data.actions??[]).map(action=>action.id));
  if(declared.size!==(parsed.data.actions??[]).length)errors.push({path:"actions",message:"Action IDs must be unique"});
  const seen=new Set<string>();
  const visit=(nodes:UiNode[],path:string)=>{
   nodes.forEach((node,index)=>{
    const nodePath=`${path}[${index}]`;
    if(node.id){if(seen.has(node.id))errors.push({path:`${nodePath}.id`,message:"Node IDs must be unique"});seen.add(node.id);}
    if(node.action&&!declared.has(node.action.id))errors.push({path:`${nodePath}.action.id`,message:`Action "${node.action.id}" is not declared in actions`});
    if((node.type==="Input"||node.type==="Select")&&node.props.stateKey!==undefined&&(typeof node.props.stateKey!=="string"||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(node.props.stateKey)))errors.push({path:`${nodePath}.props.stateKey`,message:"State keys must be 1-100 characters and use letters, numbers, dot, underscore, colon or hyphen"});
    if(node.children)visit(node.children,`${nodePath}.children`);
   });
  };
  visit(parsed.data.root,"root");
  return errors.length?{success:false,errors}:{success:true,data:parsed.data};
 }
 return {success:false,errors:parsed.error.issues.map(issue=>({path:issue.path.join("."),message:issue.message}))};
}
