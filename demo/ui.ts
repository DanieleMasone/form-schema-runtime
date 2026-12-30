import { createElement as el } from "../src/dom/createElement";

export { el };

export function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function renderList(items: string[], className: string): HTMLUListElement {
  const list = el("ul", { className });

  items.forEach((item) => {
    list.append(el("li", { text: item }));
  });

  return list;
}
