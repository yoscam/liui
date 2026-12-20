import type {ComponentType,UiNode,UiSpec,UiState} from "@liui/schema";
import {validateUiSpec} from "@liui/schema";

export interface ComponentDefinition {type:ComponentType;description:string;allowedProps:readonly string[];acceptsChildren:boolean;}
export class ComponentRegistry {
 private definitions=new Map<ComponentType,ComponentDefinition>();
 register(definition:ComponentDefinition){if(this.definitions.has(definition.type))throw new Error("Component already registered: "+definition.type);this.definitions.set(definition.type,definition);}
 get(type:ComponentType){return this.definitions.get(type);}
 list(){return [...this.definitions.values()];}
}
export interface RuntimeLimits {maxNodes:number;maxDepth:number;maxSerializedBytes:number;}
export const DEFAULT_RUNTIME_LIMITS:RuntimeLimits={maxNodes:500,maxDepth:20,maxSerializedBytes:256000};
export type RuntimeValidation={success:true;spec:UiSpec}|{success:false;errors:string[]};
export function validateForRuntime(input:unknown,registry:ComponentRegistry,limits:RuntimeLimits=DEFAULT_RUNTIME_LIMITS):RuntimeValidation {
 const parsed=validateUiSpec(input);
 if(!parsed.success)return {success:false,errors:parsed.errors.map(e=>e.path+": "+e.message)};
 const errors:string[]=[];
 if(new TextEncoder().encode(JSON.stringify(parsed.data)).byteLength>limits.maxSerializedBytes)errors.push("Specification exceeds maximum serialized size");
 let count=0;
 const visit=(nodes:UiNode[],depth:number)=>{
  if(depth>limits.maxDepth)errors.push("Specification exceeds maximum nesting depth");
  for(const node of nodes){
   count++;
   const def=registry.get(node.type);
   if(!def)errors.push("Component is not registered: "+node.type);
   else {
    for(const key of Object.keys(node.props))if(!def.allowedProps.includes(key))errors.push('Unsupported prop "'+key+'" on '+node.type);
    if(node.children?.length&&!def.acceptsChildren)errors.push(node.type+" does not accept children");
   }
   if(node.children)visit(node.children,depth+1);
  }
 };
 visit(parsed.data.root,1);
 if(count>limits.maxNodes)errors.push("Specification exceeds maximum node count");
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
