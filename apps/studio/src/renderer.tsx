import {useState} from "react";
import type {ReactNode,CSSProperties} from "react";
import type {UiNode,UiSpec} from "@liui/schema";
import {createDefaultRegistry} from "@liui/components";
import {validateForRuntime} from "@liui/runtime";

const registry=createDefaultRegistry();
type Props={node:UiNode};
const children=(node:UiNode):ReactNode=>node.children?.map((child,index)=><RenderNode key={child.id??index} node={child}/>);
function RenderNode({node}:Props){
 const p=node.props as Record<string,unknown>;
 const [value,setValue]=useState(String(p.value??""));
 const [checked,setChecked]=useState(Boolean(p.checked??false));
 const child=children(node);
 switch(node.type){
  case "Stack": return <div className="liui-stack" style={{gap:Number(p.gap??12),alignItems:String(p.align??"stretch") as CSSProperties["alignItems"],flexDirection:p.direction==="horizontal"?"row":"column"}}>{child}</div>;
  case "Grid": return <div className="liui-grid" style={{gridTemplateColumns:`repeat(${Math.max(1,Math.min(6,Number(p.columns??2)))},minmax(0,1fr))`,gap:Number(p.gap??12)}}>{child}</div>;
  case "Card": return <section className="liui-card">{p.title&&<h3>{String(p.title)}</h3>}{p.description&&<p className="muted">{String(p.description)}</p>}{child}</section>;
  case "Metric": return <div className="liui-metric"><span className="muted">{String(p.label??"")}</span><strong>{String(p.value??"—")}<small>{p.unit? " "+String(p.unit):""}</small></strong>{p.trend&&<span className="muted">{String(p.trend)}</span>}</div>;
  case "Alert": return <div className={`liui-alert ${String(p.severity??"info")}`}>{p.title&&<strong>{String(p.title)}</strong>}<div>{String(p.message??"")}</div></div>;
  case "Button": return <button className="liui-button" type="button" disabled={Boolean(p.disabled)||!node.action} title={node.action? "Action dispatch is not enabled in M1":"No registered action"}>{String(p.label??node.action?.label??"Action")}</button>;
  case "Input": return <label className="liui-field">{String(p.label??"Input")}<input type={p.inputType==="number"?"number":"text"} placeholder={String(p.placeholder??"")} value={value} onChange={e=>setValue(e.target.value)}/></label>;
  case "Select": {const options=Array.isArray(p.options)?p.options:[];return <label className="liui-field">{String(p.label??"Select")}<select value={value} onChange={e=>setValue(e.target.value)}><option value="">Choose…</option>{options.map((option,index)=><option key={index} value={String(option)}>{String(option)}</option>)}</select></label>;}
  case "Table": {const cols=Array.isArray(p.columns)?p.columns:[];const rows=Array.isArray(p.rows)?p.rows:[];return <div className="liui-table-wrap"><table className="liui-table"><thead><tr>{cols.map((col,i)=><th key={i}>{String(col)}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{(Array.isArray(row)?row:Object.values(row as object)).map((cell,j)=><td key={j}>{String(cell??"")}</td>)}</tr>)}</tbody></table></div>;}
  case "Chart": {const data=Array.isArray(p.data)?p.data as Record<string,unknown>[]:[];const series=Array.isArray(p.series)?p.series as {dataKey:string;label?:string}[]:[];const keys=series.length?series:[{dataKey:"value",label:"Value"}];const max=Math.max(1,...data.flatMap(row=>keys.map(s=>Number(row[s.dataKey]??0))));return <div className="liui-chart">{p.title&&<h3>{String(p.title)}</h3>}{data.map((row,i)=><div className="bar-row" key={i}><span>{String(row[String(p.xKey??"label")]??"")}</span><div>{keys.map(s=><div className="bar-track" key={s.dataKey}><div className="bar-fill" style={{width:`${Math.max(0,Math.min(100,Number(row[s.dataKey]??0)/max*100))}%`}}/></div>)}</div></div>)}</div>;}
  default: return <div className="liui-alert error">Unsupported component</div>;
 }
}
export function UiPreview({spec}:{spec:UiSpec}){
 const result=validateForRuntime(spec,registry);
 if(!result.success)return <div className="liui-alert error"><strong>Runtime validation failed</strong><ul>{result.errors.map((error,i)=><li key={i}>{error}</li>)}</ul></div>;
 return <div className="liui-preview">{spec.title&&<h2>{spec.title}</h2>}{spec.root.map((node,index)=><RenderNode key={node.id??index} node={node}/>)}</div>;
}