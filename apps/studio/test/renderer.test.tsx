import {describe,expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import type {UiSpec} from "@liui/schema";
import {UiPreview} from "../src/renderer";

describe("UiPreview",()=>{
  it("renders registered nested components",()=>{
    const spec:UiSpec={version:"1.0",id:"render-test",title:"Overview",root:[
      {type:"Card",props:{title:"Latency"},children:[
        {type:"Metric",props:{label:"p95",value:84,unit:"ms"}}
      ]}
    ]};
    const html=renderToStaticMarkup(<UiPreview spec={spec}/>);
    expect(html).toContain("Overview");
    expect(html).toContain("Latency");
    expect(html).toContain("84");
    expect(html).toContain("p95");
  });

  it("escapes model-provided text instead of interpreting it as markup",()=>{
    const spec:UiSpec={version:"1.0",id:"escape-test",root:[
      {type:"Alert",props:{severity:"info",message:"<img src=x onerror=alert(1)>"}}
    ]};
    const html=renderToStaticMarkup(<UiPreview spec={spec}/>);
    expect(html).toContain("&lt;img");
    expect(html).not.toContain("<img");
  });

  it("does not enable buttons before an action dispatcher exists",()=>{
    const spec:UiSpec={version:"1.0",id:"button-test",root:[
      {type:"Button",props:{label:"Run"},action:{id:"run-report"}}
    ]};
    const html=renderToStaticMarkup(<UiPreview spec={spec}/>);
    expect(html).toContain("disabled");
    expect(html).toContain("Action dispatch is not enabled in M1");
  });

  it("rejects props outside the component allowlist",()=>{
    const spec:UiSpec={version:"1.0",id:"invalid-test",root:[
      {type:"Button",props:{label:"Run",onClick:"alert(1)"}}
    ]};
    const html=renderToStaticMarkup(<UiPreview spec={spec}/>);
    expect(html).toContain("Runtime validation failed");
    expect(html).toContain("Unsupported prop");
  });
});
