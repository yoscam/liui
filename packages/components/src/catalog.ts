import type {ComponentDefinition} from "@liui/runtime";
import {describeRule} from "@liui/runtime";

const nodeShape = [
  "Every node is an object with keys type, props, and optionally id, children and action.",
  "type and props are required. id belongs beside type and props, never inside props.",
  "Component properties belong inside props. Only Stack, Grid and Card accept children.",
].join(" ");

function describeProp(name:string,definition:ComponentDefinition):string {
  const rule=definition.propRules?.[name];
  return rule?`${name} (${describeRule(rule)})`:name;
}

export function formatComponentCatalog(definitions:readonly ComponentDefinition[]):string {
  const lines=[nodeShape,"","Use only these registered components and props:"];
  for(const definition of definitions){
    const props=definition.allowedProps.map(name=>describeProp(name,definition)).join("; ");
    const children=definition.acceptsChildren?"accepts children":"leaf";
    lines.push(`- ${definition.type}: ${props}; ${children}.`);
    if(definition.example)lines.push(`  Example: ${JSON.stringify(definition.example)}`);
  }
  return lines.join("\n");
}
