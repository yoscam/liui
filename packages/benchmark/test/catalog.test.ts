import {describe,expect,it} from "vitest";
import {componentDefinitions,createDefaultRegistry,formatComponentCatalog} from "@liui/components";
import {validateForRuntime} from "@liui/runtime";

describe("component catalog",()=>{
 it("renders every allowed prop and one example from the same definitions the validator uses",()=>{
  const catalog=formatComponentCatalog(componentDefinitions);
  const registry=createDefaultRegistry();
  for(const definition of componentDefinitions){
   expect(definition.example).toBeDefined();
   expect(catalog).toContain(definition.type);
   for(const prop of definition.allowedProps)expect(catalog).toContain(prop);
   const result=validateForRuntime({version:"1.0",id:"example-"+definition.type,root:[definition.example!]},registry);
   expect(result.success,definition.type+" example").toBe(true);
  }
 });
 it("names the allowed Metric props when severity is rejected",()=>{
  const result=validateForRuntime({version:"1.0",id:"metric-severity",root:[{type:"Metric",props:{label:"Open incidents",value:2,severity:"warning"}}]},createDefaultRegistry());
  expect(result.success).toBe(false);
  if(!result.success)expect(result.errors.join(" ")).toContain("Allowed props: label, value, unit, trend");
 });
});
