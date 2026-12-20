import {ComponentRegistry} from "@liui/runtime";
import type {ComponentDefinition} from "@liui/runtime";
export const componentDefinitions:ComponentDefinition[]=[
 {type:"Stack",description:"Vertical or horizontal layout container.",allowedProps:["gap","align","direction"],acceptsChildren:true},
 {type:"Grid",description:"Responsive grid layout.",allowedProps:["columns","gap"],acceptsChildren:true},
 {type:"Card",description:"Surface grouping related content.",allowedProps:["title","description"],acceptsChildren:true},
 {type:"Metric",description:"Prominent value with label.",allowedProps:["label","value","unit","trend"],acceptsChildren:false},
 {type:"Chart",description:"Chart from structured data.",allowedProps:["title","chartType","data","xKey","series"],acceptsChildren:false},
 {type:"Table",description:"Structured tabular data.",allowedProps:["columns","rows","pageSize"],acceptsChildren:false},
 {type:"Button",description:"Invokes a registered action.",allowedProps:["label","variant","disabled"],acceptsChildren:false},
 {type:"Input",description:"Text or numeric input.",allowedProps:["label","value","placeholder","inputType","stateKey"],acceptsChildren:false},
 {type:"Select",description:"Selection from a fixed option list.",allowedProps:["label","value","options","stateKey"],acceptsChildren:false},
 {type:"Alert",description:"Informational, warning, or error message.",allowedProps:["title","message","severity"],acceptsChildren:false}
];
export function createDefaultRegistry(){const registry=new ComponentRegistry();for(const definition of componentDefinitions)registry.register(definition);return registry;}