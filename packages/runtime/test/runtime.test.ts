import {describe,expect,it} from "vitest";
import type {UiSpec} from "@liui/schema";
import {ActionRegistry,ComponentRegistry,UiStateStore,validateForRuntime} from "../src/index";
const registry=new ComponentRegistry();
registry.register({type:"Stack",description:"Layout",allowedProps:["gap"],acceptsChildren:true});
registry.register({type:"Metric",description:"Metric",allowedProps:["label","value"],propRules:{label:{type:"string",required:true},value:{type:"number",min:0}},acceptsChildren:false});
const spec={version:"1.0",id:"test",root:[{type:"Stack",props:{gap:8},children:[{type:"Metric",props:{label:"p95",value:12}}]}]};
describe("validateForRuntime",()=>{
 it("accepts registered components and props",()=>expect(validateForRuntime(spec,registry).success).toBe(true));
 it("rejects unknown props and names the allowed props",()=>{
  const result=validateForRuntime({...spec,root:[{type:"Metric",props:{label:"p95",value:12,onClick:"run"}}]},registry);
  expect(result.success).toBe(false);
  if(!result.success)expect(result.errors.join(" ")).toContain('Allowed props: label, value');
 });
 it("names the expected rule when a prop value is invalid",()=>{
  const result=validateForRuntime({...spec,root:[{type:"Metric",props:{label:"p95",value:-1}}]},registry);
  expect(result.success).toBe(false);
  if(!result.success)expect(result.errors.join(" ")).toContain("Expected number, 0–");
 });
 it("enforces node limits",()=>expect(validateForRuntime(spec,registry,{maxNodes:1,maxDepth:20,maxSerializedBytes:256000}).success).toBe(false));
 it("accepts a boolean only when the scalar rule allows it",()=>{
  const scalars=new ComponentRegistry();
  scalars.register({type:"Metric",description:"Metric",allowedProps:["label","value"],propRules:{label:{type:"string",required:true},value:{type:"scalar",required:true,allowBoolean:true}},acceptsChildren:false});
  scalars.register({type:"Input",description:"Input",allowedProps:["value"],propRules:{value:{type:"scalar"}},acceptsChildren:false});
  expect(validateForRuntime({version:"1.0",id:"bool",root:[{type:"Metric",props:{label:"Ready",value:true}}]},scalars).success).toBe(true);
  expect(validateForRuntime({version:"1.0",id:"bool",root:[{type:"Input",props:{value:true}}]},scalars).success).toBe(false);
 });
 it("rejects props with incorrect types or out-of-range values",()=>{
  expect(validateForRuntime({...spec,root:[{type:"Metric",props:{label:42,value:12}}]},registry).success).toBe(false);
  expect(validateForRuntime({...spec,root:[{type:"Metric",props:{label:"p95",value:-1}}]},registry).success).toBe(false);
  expect(validateForRuntime({...spec,root:[{type:"Metric",props:{value:12}}]},registry).success).toBe(false);
 });
});
describe("ActionRegistry",()=>{
 const ui:UiSpec={version:"1.0",id:"actions-test",actions:[{id:"report.run"}],root:[{type:"Button",props:{label:"Run"},action:{id:"report.run"}}]};
 it("dispatches only a host-registered handler for a declared action",async()=>{
  const registry=new ActionRegistry();let called=0;
  registry.register("report.run",context=>{called++;return {specId:context.specId,env:context.state.env};});
  await expect(registry.dispatch(ui,"report.run",{env:"test"})).resolves.toEqual({success:true,result:{specId:"actions-test",env:"test"}});
  expect(called).toBe(1);
 });
 it("rejects undeclared and unregistered actions",async()=>{
  const registry=new ActionRegistry();
  await expect(registry.dispatch(ui,"delete.all")).resolves.toMatchObject({success:false,error:"undeclared"});
  await expect(registry.dispatch(ui,"report.run")).resolves.toMatchObject({success:false,error:"unregistered"});
 });
 it("prevents duplicate registrations and supports unregister",()=>{
  const registry=new ActionRegistry();const remove=registry.register("report.run",()=>null);
  expect(()=>registry.register("report.run",()=>null)).toThrow();
  remove();expect(registry.has("report.run")).toBe(false);
 });
 it("passes an isolated immutable state snapshot to handlers",async()=>{
  const registry=new ActionRegistry();
  registry.register("report.run",context=>{(context.state.filters as {region:string}).region="changed";return null;});
  await expect(registry.dispatch(ui,"report.run",{filters:{region:"eu"}})).resolves.toMatchObject({success:false,error:"handler_failed"});
 });
 it("converts handler exceptions into a controlled dispatch error",async()=>{
  const registry=new ActionRegistry();registry.register("report.run",()=>{throw new Error("secret detail");});
  await expect(registry.dispatch(ui,"report.run")).resolves.toEqual({success:false,error:"handler_failed",message:"The registered action handler failed"});
 });
});
describe("UiStateStore",()=>{
 it("updates values and notifies subscribers",()=>{
  const store=new UiStateStore({region:"eu-west"});let observed="";
  const unsubscribe=store.subscribe(state=>{observed=String(state.region);});
  store.set("region","us-east");expect(store.get("region")).toBe("us-east");expect(observed).toBe("us-east");
  unsubscribe();store.set("region","ap-south");expect(observed).toBe("us-east");
 });
 it("does not retain caller-owned nested object references",()=>{
  const source={filters:{region:"eu"}};const store=new UiStateStore(source);
  source.filters.region="changed";
  expect((store.get("filters") as {region:string}).region).toBe("eu");
 });
 it("rejects invalid state keys",()=>expect(()=>new UiStateStore().set("bad key",1)).toThrow());
});
