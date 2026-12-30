import type { NormalizedFormSchema } from "../schema/types.js";

export function normalizeId(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
}

// Reserve conditional fields too, even when two containers are mounted off-document.
const reserved = new Set<string>();

export function createFormIds(schema: NormalizedFormSchema, classPrefix: string) {
  const owned: string[] = [];
  const prefix = `${normalizeId(classPrefix)}-${normalizeId(schema.id)}`;
  const fields = new Map<string, string>();

  function allocate(name: string, suffixes: string[]): string {
    const base = `${prefix}-${name}`;
    let id = base;
    let index = 1;
    while (suffixes.some((suffix) => reserved.has(id + suffix) || document.getElementById(id + suffix))) {
      id = `${base}-${++index}`;
    }
    for (const suffix of suffixes) {
      reserved.add(id + suffix);
      owned.push(id + suffix);
    }
    return id;
  }

  const summary = allocate("error-summary", [""]);
  for (const field of schema.fieldMap.values()) {
    const options = field.options?.map((_, index) => `-${index}`) ?? [];
    fields.set(field.name, allocate(normalizeId(field.name), ["", "-help", "-error", "-legend", "-label", ...options]));
  }
  return {
    summary,
    field: (name: string) => fields.get(name)!,
    release: () => owned.forEach((id) => reserved.delete(id))
  };
}
