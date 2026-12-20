import{useMemo,useState}from"react";
import{validateUiSpec}from"@liui/schema";
import{UiPreview}from"./renderer";
const starter=JSON.stringify({
 version:"1.0",id:"starter-dashboard",title:"Performance overview",
 data:{environment:"staging",region:"eu-west"},
 actions:[{id:"benchmark.run",label:"Run benchmark"}],
 root:[
  {type:"Grid",props:{columns:3,gap:12},children:[
   {type:"Card",props:{title:"Throughput"},children:[{type:"Metric",props:{label:"Requests / sec",value:1240,unit:"req/s"}}]},
   {type:"Card",props:{title:"Latency"},children:[{type:"Metric",props:{label:"p95",value:84,unit:"ms"}}]},
   {type:"Card",props:{title:"Error rate"},children:[{type:"Metric",props:{label:"Failed requests",value:0.12,unit:"%"}}]}
  ]},
  {type:"Stack",props:{gap:10},children:[
   {type:"Input",props:{label:"Environment",stateKey:"environment",placeholder:"Environment"}},
   {type:"Select",props:{label:"Region",stateKey:"region",options:["us-east","eu-west","ap-south"]}},
   {type:"Button",props:{label:"Run benchmark"},action:{id:"benchmark.run",label:"Run benchmark"}},
   {type:"Alert",props:{severity:"info",title:"Host-controlled actions",message:"The action is declared in this spec but remains disabled until the host registers an authorized handler."}}
  ]}
 ]},null,2);
export function StudioApp(){const[source,setSource]=useState(starter);const result=useMemo(()=>{try{return validateUiSpec(JSON.parse(source));}catch{return{success:false as const,errors:[{path:"$",message:"Invalid JSON syntax"}]};}},[source]);return <main className="shell"><header><div className="eyebrow">LOCAL INTELLIGENT UI</div><h1>LIUI Studio</h1><p>Edit a constrained UI spec and preview its rendered components.</p></header><section className="workspace"><div className="panel editor"><div className="panel-heading"><h2>UI specification</h2><span>JSON · v1.0</span></div><textarea spellCheck={false} value={source} onChange={e=>setSource(e.target.value)}/></div><div className="panel preview-panel"><div className="panel-heading"><h2>Live preview</h2><span className={result.success?"ok":"error"}>{result.success?"VALID":"INVALID"}</span></div><div className="preview-content">{result.success?<UiPreview spec={result.data}/>:<ul className="errors">{result.errors.map((e,i)=><li key={i}><code>{e.path||"$"}</code> {e.message}</li>)}</ul>}</div></div></section><footer>M2 state and actions · Local-only · Host-registered actions only</footer></main>}
