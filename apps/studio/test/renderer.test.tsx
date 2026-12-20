import {describe,expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import type {UiSpec} from "@liui/schema";
import {ActionRegistry} from "@liui/runtime";
import {UiPreview} from "../src/renderer";
describe("UiPreview",()=>{
 it("renders registered nested components",()=>{
  const spec:UiSpec={version:"1.0",id:"render-test",title:"Overview",root:[{type:"Card",props:{title:"Latency"},children:[{type:"Metric",props:{label:"p95",value:84,unit:"ms"}}]}]};
  const html=renderToStaticMarkup(<UiPreview spec={spec}/>);
  expect(html).toContain("Overview");expect(html).toContain("Latency");expect(html).toContain("84");expect(html).toContain("p95");
 });
 it("escapes model-provided text instead of interpreting it as markup",()=>{
  const spec:UiSpec={version:"1.0",id:"escape-test",root:[{type:"Alert",props:{severity:"info",message:"<img src=x onerror=alert(1)>"}}]};
  const html=renderToStaticMarkup(<UiPreview spec={spec}/>);
  expect(html).toContain("&lt;img");expect(html).not.toContain("<img");
 });
 it("keeps declared actions disabled until the host registers a handler",()=>{
  const spec:UiSpec={version:"1.0",id:"button-test",actions:[{id:"run-report"}],root:[{type:"Button",props:{label:"Run"},action:{id:"run-report"}}]};
  expect(renderToStaticMarkup(<UiPreview spec={spec}/>)).toContain("disabled");
  const host=new ActionRegistry();host.register("run-report",()=>({ok:true}));
  expect(renderToStaticMarkup(<UiPreview spec={spec} actions={host}/>)).not.toContain("disabled");
 });
 it("rejects props outside the component allowlist",()=>{
  const spec:UiSpec={version:"1.0",id:"invalid-test",root:[{type:"Button",props:{label:"Run",onClick:"alert(1)"}}]};
  const html=renderToStaticMarkup(<UiPreview spec={spec}/>);
  expect(html).toContain("Runtime validation failed");expect(html).toContain("Unsupported prop");
 });
});
