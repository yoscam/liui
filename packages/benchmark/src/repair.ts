// Fills the frozen repair instruction from docs/benchmark-prompts.md.
// The template is passed in so this module does not choose a prompt version.

export function fillRepairPrompt(template:string,taskPrompt:string,errors:string[],previous:string):string{
 if(!errors.length)throw new Error("Repair prompt needs at least one validation error");
 const filled=template.replace("[TASK_PROMPT]",taskPrompt).replace("[VALIDATION_ERRORS]",errors.map(error=>"- "+error).join("\n"));
 const marker="[PREVIOUS_OUTPUT]";
 const at=filled.indexOf(marker);
 if(at<0)throw new Error("Repair prompt template is missing [PREVIOUS_OUTPUT]");
 return filled.slice(0,at)+previous+filled.slice(at+marker.length);
}
