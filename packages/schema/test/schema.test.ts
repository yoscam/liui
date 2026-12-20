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
});