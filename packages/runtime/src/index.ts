import type {ComponentType,UiNode,UiSpec,UiState} from "@liui/schema";
import {validateUiSpec} from "@liui/schema";

export type PropValueType="string"|"number"|"boolean"|"array"|"object"|"scalar";
export interface PropRule {type:PropValueType;required?:boolean;min?:number;max?:number;integer?:boolean;enum?:readonly (string|number)[];itemType?:PropValueType;items?:PropRule;allowBoolean?:boolean;}
export interface ComponentDefinition {type:ComponentType;description:string;allowedProps:readonly string[];propRules?:Readonly<Record<string,PropRule>>;acceptsChildren:boolean;example?:UiNode;}
export function describeRule(rule:PropRule):string{
 const kind=rule.type==="scalar"?(rule.allowBoolean?"string, number or boolean":"string or number"):rule.type;
 const parts=[kind];
 if(rule.integer)parts.push("integer");
 if(rule.enum)parts.push(rule.enum.map(value=>JSON.stringify(value)).join(" | "));
 if(rule.min!==undefined||rule.max!==undefined)parts.push((rule.min??"")+"–"+(rule.max??""));
 if(rule.itemType)parts.push("of "+rule.itemType);
 if(rule.required)parts.unshift("required");
 return parts.join(", ");
}
export class ComponentRegistry {
 private definitions=new Map<ComponentType,ComponentDefinition>();
 register(definition:ComponentDefinition){if(this.definitions.has(definition.type))throw new Error("Component already registered: "+definition.type);this.definitions.set(definition.type,definition);}
 get(type:ComponentType){return this.definitions.get(type);}
 list(){return [...this.definitions.values()];}
}
export interface RuntimeLimits {maxNodes:number;maxDepth:number;maxSerializedBytes:number;}
export const DEFAULT_RUNTIME_LIMITS:RuntimeLimits={maxNodes:500,maxDepth:20,maxSerializedBytes:256000};
export type RuntimeValidation={success:true;spec:UiSpec}|{success:false;errors:string[]};
function matchesRule(value:unknown,rule:PropRule):boolean {
 const validType=rule.type==="scalar"?(typeof value==="string"||(typeof value==="number"&&Number.isFinite(value))||(rule.allowBoolean===true&&typeof value==="boolean")):
  rule.type==="array"?Array.isArray(value):
  rule.type==="object"?Boolean(value)&&typeof value==="object"&&!Array.isArray(value):
  rule.type==="number"?typeof value==="number"&&Number.isFinite(value):
  rule.type==="boolean"?typeof value==="boolean":typeof value==="string";
 if(!validType)return false;
 if(rule.enum&&!rule.enum.includes(value as string|number))return false;
 if((rule.type==="string"||rule.type==="array")&&rule.min!==undefined&&(value as string|unknown[]).length<rule.min)return false;
 if((rule.type==="string"||rule.type==="array")&&rule.max!==undefined&&(value as string|unknown[]).length>rule.max)return false;
 if(rule.type==="number"&&rule.integer&&!Number.isInteger(value))return false;
 if(rule.type==="number"&&rule.min!==undefined&&(value as number)<rule.min)return false;
 if(rule.type==="number"&&rule.max!==undefined&&(value as number)>rule.max)return false;
 if(rule.type==="array"&&rule.itemType){
  return (value as unknown[]).every(item=>matchesRule(item,rule.items??{type:rule.itemType!}));
 }
 return true;
}
export function validateForRuntime(input:unknown,registry:ComponentRegistry,limits:RuntimeLimits=DEFAULT_RUNTIME_LIMITS):RuntimeValidation {
 const parsed=validateUiSpec(input);
 if(!parsed.success)return {success:false,errors:parsed.errors.map(e=>e.path+": "+e.message)};
 const errors:string[]=[];
 if(new TextEncoder().encode(JSON.stringify(parsed.data)).byteLength>limits.maxSerializedBytes)errors.push("Specification exceeds maximum serialized size");
 let count=0;
 const visit=(nodes:UiNode[],depth:number)=>{
  if(depth>limits.maxDepth){errors.push("Specification exceeds maximum nesting depth");return;}
  for(const node of nodes){
   count++;
   if(count>limits.maxNodes){if(count===limits.maxNodes+1)errors.push("Specification exceeds maximum node count");return;}
   const def=registry.get(node.type);
   if(!def)errors.push("Component is not registered: "+node.type);
   else {
    for(const key of Object.keys(node.props))if(!def.allowedProps.includes(key))errors.push('Unsupported prop "'+key+'" on '+node.type+'. Allowed props: '+def.allowedProps.join(", "));
    for(const [key,rule] of Object.entries(def.propRules??{})){
     const value=node.props[key];
     if(value===undefined){if(rule.required)errors.push("Missing required prop \""+key+"\" on "+node.type);}
     else if(!matchesRule(value,rule))errors.push('Invalid value for prop "'+key+'" on '+node.type+'. Expected '+describeRule(rule)+'.');
    }
    if(node.children?.length&&!def.acceptsChildren)errors.push(node.type+" does not accept children");
   }
   if(node.children)visit(node.children,depth+1);
  }
 };
 visit(parsed.data.root,1);
 return errors.length?{success:false,errors}:{success:true,spec:parsed.data};
}

export type ActionContext={readonly specId:string;readonly actionId:string;readonly state:Readonly<UiState>};
function immutableClone<T>(value:T):T {
 const clone=structuredClone(value);
 const freeze=(item:unknown,seen=new WeakSet<object>()):void=>{
  if(!item||typeof item!=="object"||seen.has(item))return;
  seen.add(item);
  for(const child of Object.values(item as Record<string,unknown>))freeze(child,seen);
  Object.freeze(item);
 };
 freeze(clone);
 return clone;
}
export type ActionHandler=(context:ActionContext)=>unknown|Promise<unknown>;
export type ActionDispatchResult={success:true;result:unknown}|{success:false;error:"undeclared"|"unregistered"|"handler_failed";message:string};
/** Host-owned allowlist. A spec can reference an ID but cannot register or replace handlers. */
export class ActionRegistry {
 private handlers=new Map<string,ActionHandler>();
 register(actionId:string,handler:ActionHandler){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(actionId))throw new Error("Invalid action ID");
  if(this.handlers.has(actionId))throw new Error("Action handler already registered: "+actionId);
  this.handlers.set(actionId,handler);
  return ()=>{if(this.handlers.get(actionId)===handler)this.handlers.delete(actionId);};
 }
 has(actionId:string){return this.handlers.has(actionId);}
 async dispatch(spec:UiSpec,actionId:string,state:Readonly<UiState>={}):Promise<ActionDispatchResult>{
  if(!(spec.actions??[]).some(action=>action.id===actionId))return {success:false,error:"undeclared",message:"Action is not declared by this UI specification"};
  const handler=this.handlers.get(actionId);
  if(!handler)return {success:false,error:"unregistered",message:"No host handler is registered for this action"};
  try {
   const result=await handler({specId:spec.id,actionId,state:immutableClone({...state})});
   return {success:true,result};
  } catch {
   return {success:false,error:"handler_failed",message:"The registered action handler failed"};
  }
 }
}
/** Small observable state container. Values are data only; it never evaluates expressions. */
export class UiStateStore {
 private values:UiState;
 private listeners=new Set<(state:Readonly<UiState>)=>void>();
 constructor(initial:UiState={}){this.values=structuredClone(initial);}
 getState():Readonly<UiState>{return immutableClone(this.values);}
 get(key:string):unknown{return immutableClone(this.values[key]);}
 set(key:string,value:unknown){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(key))throw new Error("Invalid state key");
  this.values={...this.values,[key]:structuredClone(value)};
  const snapshot=this.getState();
  for(const listener of this.listeners)listener(snapshot);
 }
 subscribe(listener:(state:Readonly<UiState>)=>void){this.listeners.add(listener);return ()=>this.listeners.delete(listener);}
}
