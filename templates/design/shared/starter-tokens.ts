import { z } from "zod";

import { STARTER_TOKENS_FILENAME } from "./design-token-types.js";
import starterTokensDocument from "./starter-tokens.dtcg.json";

export { STARTER_TOKENS_FILENAME };

const dimension = z.object({ value: z.number(), unit: z.string().min(1) });
const tokenValue = z.union([
  z.string().min(1),
  z.number(),
  dimension,
  z.array(z.string().min(1)).min(1),
]);

type StarterNode = {
  $type?: string | undefined;
  $description?: string | undefined;
  $value?: z.infer<typeof tokenValue> | undefined;
  [key: string]: unknown;
};

const starterNode: z.ZodType<StarterNode> = z.lazy(() =>
  z
    .object({
      $type: z.string().optional(),
      $description: z.string().optional(),
      $value: tokenValue.optional(),
    })
    .catchall(z.union([z.string(), starterNode])),
);

export class StarterTokensError extends Error {
  readonly errorCode = "starter_tokens_invalid";
  constructor(message: string) {
    super(message);
    this.name = "StarterTokensError";
  }
}

function leaves(
  node: StarterNode,
  path: string[],
  inheritedType: string | undefined,
  out: { path: string[]; type: string | undefined }[],
) {
  const type = node.$type ?? inheritedType;
  if (node.$value !== undefined) {
    if (!type) {
      throw new StarterTokensError(
        `Starter token "${path.join(".")}" has no $type.`,
      );
    }
    out.push({ path, type });
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$") || typeof child === "string") continue;
    leaves(child as StarterNode, [...path, key], type, out);
  }
}

export function parseStarterTokens(document: unknown): {
  document: StarterNode;
  names: string[];
} {
  const parsed = z.record(z.string(), starterNode).safeParse(document);
  if (!parsed.success) {
    throw new StarterTokensError(
      `starter-tokens.dtcg.json is not a valid DTCG document: ${parsed.error.issues[0]?.message ?? "invalid"}`,
    );
  }
  const found: { path: string[]; type: string | undefined }[] = [];
  for (const [key, child] of Object.entries(parsed.data)) {
    if (key.startsWith("$")) continue;
    leaves(child, [key], undefined, found);
  }
  if (found.length === 0) {
    throw new StarterTokensError("starter-tokens.dtcg.json defines no tokens.");
  }
  const names = found.map(({ path }) => path.join("-"));
  if (new Set(names).size !== names.length) {
    throw new StarterTokensError(
      "starter-tokens.dtcg.json defines a token name twice.",
    );
  }
  return { document: parsed.data, names };
}

export function bundledStarterTokens() {
  return parseStarterTokens(starterTokensDocument);
}
