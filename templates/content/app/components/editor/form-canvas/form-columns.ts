import type { DocumentProperty } from "@shared/api";
import type { ContentFormPageColumn } from "@shared/form-page-schemas";

const EPOCH = "1970-01-01T00:00:00.000Z";

export function columnAsProperty(
  column: ContentFormPageColumn,
): DocumentProperty {
  return {
    definition: {
      id: column.id,
      databaseId: null,
      name: column.name,
      type: column.type,
      visibility: "always_show",
      options: {
        options: column.choices.map((choice) => ({
          id: choice.id,
          name: choice.label,
          color: choice.color,
        })),
      },
      position: 0,
      createdAt: EPOCH,
      updatedAt: EPOCH,
    },
    value: null,
    editable: true,
  };
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isUntitledQuestionName(name: string, untitled: string) {
  return new RegExp(`^${escapeRegExp(untitled)}(?: \\d+)?$`).test(name);
}

export function nextUntitledQuestionName(
  names: Iterable<string>,
  untitled: string,
) {
  const taken = new Set([...names].map((name) => name.toLocaleLowerCase()));
  if (!taken.has(untitled.toLocaleLowerCase())) return untitled;
  for (let index = 2; ; index += 1) {
    const candidate = `${untitled} ${index}`;
    if (!taken.has(candidate.toLocaleLowerCase())) return candidate;
  }
}

export function mintQuestionColumnId() {
  return `fq${crypto.randomUUID().replace(/-/g, "").slice(0, 18)}`;
}
