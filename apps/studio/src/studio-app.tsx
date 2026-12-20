import{useEffect,useMemo,useState}from"react";
import type{UiSpec}from"@liui/schema";
import{validateForRuntime}from"@liui/runtime";
import{createDefaultRegistry}from"@liui/components";
import{UiPreview}from"./renderer";

type SpecSummary={id:string;title?:string;createdAt:string};
type RemoteSpec={id:string;createdAt:string;spec:UiSpec};
const registry=createDefaultRegistry();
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
export function StudioApp(){
 const[source,setSource]=useState(starter);
 const[specs,setSpecs]=useState<SpecSummary[]>([]);
 const[selectedId,setSelectedId]=useState("");
 const[remoteSpec,setRemoteSpec]=useState<RemoteSpec|null>(null);
 const[apiStatus,setApiStatus]=useState<"connecting"|"online"|"offline">("connecting");
 const[apiError,setApiError]=useState("");
 const[loading,setLoading]=useState(false);
 const result=useMemo(()=>{try{return validateForRuntime(JSON.parse(source),registry);}catch{return{success:false as const,errors:["Invalid JSON syntax"]};}},[source]);

 useEffect(()=>{
  let active=true;
  const refresh=async()=>{
   try{
    const response=await fetch("/api/v1/specs");
    if(!response.ok)throw new Error(`API returned HTTP ${response.status}`);
    const body=await response.json() as {specs:SpecSummary[]};
    if(active){setSpecs(body.specs);setApiStatus("online");setApiError("");}
   }catch(error){if(active){setApiStatus("offline");setApiError(error instanceof Error?error.message:"Unable to reach LIUI API");}}
  };
  void refresh();
  const timer=setInterval(()=>void refresh(),1500);
  return()=>{active=false;clearInterval(timer);};
 },[]);

 const loadSelected=async()=>{
  if(!selectedId)return;
  setLoading(true);setApiError("");
  try{
   const response=await fetch(`/api/v1/specs/${encodeURIComponent(selectedId)}`);
   const body=await response.json() as RemoteSpec&{message?:string};
   if(!response.ok)throw new Error(body.message??`API returned HTTP ${response.status}`);
   setRemoteSpec(body);
  }catch(error){setApiError(error instanceof Error?error.message:"Unable to load specification");}
  finally{setLoading(false);}
 };
 const previewSpec=remoteSpec?.spec??(result.success?result.spec:null);
 return <main className="shell">
  <header><div className="eyebrow">LOCAL INTELLIGENT UI</div><h1>LIUI Studio</h1><p>Edit a constrained UI spec or preview a specification submitted by your agent.</p></header>
  <section className="server-library">
   <div><div className="library-title">Agent submissions</div><div className="library-description">New MCP submissions appear automatically. Refreshes every 1.5 seconds.</div></div>
   <div className="library-controls">
    <span className={apiStatus==="online"?"api-online":apiStatus==="offline"?"api-offline":"api-pending"}>{apiStatus==="online"?"API connected":apiStatus==="offline"?"API unavailable":"Connecting…"}</span>
    <select aria-label="Saved specifications" value={selectedId} onChange={e=>setSelectedId(e.target.value)}>
     <option value="">Choose a submitted spec…</option>
     {specs.map(item=><option key={item.id} value={item.id}>{item.title?item.title+" · ":""}{item.id}</option>)}
    </select>
    <button type="button" className="liui-button" disabled={!selectedId||loading} onClick={()=>void loadSelected()}>{loading?"Loading…":"Preview"}</button>
    {remoteSpec&&<button type="button" className="secondary-button" onClick={()=>setRemoteSpec(null)}>Return to editor preview</button>}
   </div>
   {apiError&&<div className="library-error">{apiError}</div>}
   {remoteSpec&&<div className="library-loaded">Previewing <strong>{remoteSpec.spec.title??remoteSpec.id}</strong> · submitted {new Date(remoteSpec.createdAt).toLocaleString()}</div>}
  </section>
  <section className="workspace">
   <div className="panel editor"><div className="panel-heading"><h2>UI specification</h2><span>JSON · v1.0</span></div><textarea spellCheck={false} value={source} onChange={e=>setSource(e.target.value)}/></div>
   <div className="panel preview-panel"><div className="panel-heading"><h2>{remoteSpec?"Agent preview":"Live preview"}</h2><span className={remoteSpec||result.success?"ok":"error"}>{remoteSpec||result.success?"VALID":"INVALID"}</span></div><div className="preview-content">{previewSpec?<UiPreview key={previewSpec.id} spec={previewSpec}/>:<ul className="errors">{!result.success&&result.errors.map((e,i)=><li key={i}><code>{e.split(":")[0]||"$"}</code> {e}</li>)}</ul>}</div></div>
  </section>
  <footer>M4 persistent submissions · Local-only API · Host-registered actions only</footer>
 </main>;
}
