import type {ComponentType,UiNode,UiSpec} from "@liui/schema";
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