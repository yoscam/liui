import {describe,expect,it} from "vitest";
import {validateUiSpec} from "../src/index";
const valid={version:"1.0",id:"sample",root:[{type:"Stack",props:{gap:12},children:[{type:"Metric",props:{label:"Requests",value:1200}}]}]};
describe("validateUiSpec",()=>{
 it("accepts a valid versioned spec",()=>expect(validateUiSpec(valid).success).toBe(true));
 it("rejects unsupported versions",()=>expect(validateUiSpec({...valid,version:"2.0"}).success).toBe(false));
 it("rejects unknown components and top-level keys",()=>{
  expect(validateUiSpec({...valid,root:[{type:"Script",props:{}}]}).success).toBe(false);
  expect(validateUiSpec({...valid,executable:"alert(1)"}).success).toBe(false);
 });
 it("rejects action references not declared by the spec",()=>{
  const result=validateUiSpec({...valid,root:[{type:"Button",props:{label:"Run"},action:{id:"run"}}]});
  expect(result.success).toBe(false);
 });
 it("rejects invalid state keys",()=>{
  const result=validateUiSpec({...valid,root:[{type:"Input",props:{stateKey:"bad key"}}]});
  expect(result.success).toBe(false);
 });
 it("rejects deeply nested input before recursive schema parsing",()=>{\n  const root:any={type:"Stack",props:{}};let current=root;\n  for(let i=0;i<100;i++){current.children=[{type:"Stack",props:{}}];current=current.children[0];}\n  const result=validateUiSpec({...valid,root:[root]});\n  expect(result.success).toBe(false);\n  if(!result.success)expect(result.errors[0]?.message).toMatch(/nesting depth/);\n });\n it("rejects oversized and non-JSON input",()=>{\n  expect(validateUiSpec({...valid,title:"x".repeat(260_000)}).success).toBe(false);\n  const cyclic:any={...valid};cyclic.loop=cyclic;\n  expect(validateUiSpec(cyclic).success).toBe(false);\n });\n it("rejects duplicate action and node IDs",()=>{
  const result=validateUiSpec({...valid,actions:[{id:"run"},{id:"run"}],root:[{id:"same",type:"Button",props:{},action:{id:"run"}},{id:"same",type:"Button",props:{},action:{id:"run"}}]});
  expect(result.success).toBe(false);
 });
});
