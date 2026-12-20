import { z } from "zod";
export const UI_SPEC_VERSION = "1.0" as const;
export const ComponentTypeSchema = z.enum(["Stack","Grid","Card","Metric","Chart","Table","Button","Input","Select","Alert"]);
const Primitive = z.union([z.string(),z.number(),z.boolean(),z.null()]);
const JsonValue: z.ZodType<unknown> = z.lazy(()=>z.union([Primitive,z.array(JsonValue),z.record(JsonValue)]));
export const ActionSchema = z.object({id:z.string().min(1).max(100),label:z.string().max(120).optional()}).strict();
export interface UiNode { id?:string; type:z.infer<typeof ComponentTypeSchema>; props:Record<string,unknown>; children?:UiNode[]; action?:{id:string;label?:string}; }
export const NodeSchema: z.ZodType<UiNode> = z.lazy(()=>z.object({id:z.string().min(1).max(100).optional(),type:ComponentTypeSchema,props:z.record(JsonValue).default({}),children:z.array(NodeSchema).max(100).optional(),action:ActionSchema.optional()}).strict());
export const UiSpecSchema=z.object({version:z.literal(UI_SPEC_VERSION),id:z.string().min(1).max(100),title:z.string().max(160).optional(),data:z.record(JsonValue).optional(),actions:z.array(ActionSchema).max(100).optional(),root:z.array(NodeSchema).min(1).max(100)}).strict();
export type ComponentType=z.infer<typeof ComponentTypeSchema>;
export type UiSpec=z.infer<typeof UiSpecSchema>;
export type ValidationResult={success:true;data:UiSpec}|{success:false;errors:Array<{path:string;message:string}>};
export function validateUiSpec(input:unknown):ValidationResult {
 const parsed=UiSpecSchema.safeParse(input);
 if(parsed.success)return {success:true,data:parsed.data};
 return {success:false,errors:parsed.error.issues.map(issue=>({path:issue.path.join("."),message:issue.message}))};
}