import {describe,expect,it} from "vitest";
import {ComponentRegistry,validateForRuntime} from "../src/index";
const registry=new ComponentRegistry();
registry.register({type:"Stack",description:"Layout",allowedProps:["gap"],acceptsChildren:true});
registry.register({type:"Metric",description:"Metric",allowedProps:["label","value"],acceptsChildren:false});
const spec={version:"1.0",id:"test",root:[{type:"Stack",props:{gap:8},children:[{type:"Metric",props:{label:"p95",value:12}}]}]};
describe("validateForRuntime",()=>{
 it("accepts registered components and props",()=>expect(validateForRuntime(spec,registry).success).toBe(true));
 it("rejects unknown props",()=>expect(validateForRuntime({...spec,root:[{type:"Metric",props:{onClick:"run"}}]},registry).success).toBe(false));
 it("enforces node limits",()=>expect(validateForRuntime(spec,registry,{maxNodes:1,maxDepth:20,maxSerializedBytes:256000}).success).toBe(false));
});