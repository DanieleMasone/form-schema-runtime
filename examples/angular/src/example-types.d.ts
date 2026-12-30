// Resolve shared type imports against this consumer’s own npm installation.
declare module "example-types" {
  export type { CustomValidator, FieldRenderer, FormSchema, FormStateSnapshot } from "form-schema-runtime";
}
