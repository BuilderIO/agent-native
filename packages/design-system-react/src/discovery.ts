import manifest from "@agent-native/design-system-react/manifest.json" with { type: "json" };

export interface DesignSystemModule {
  path: string;
  exports: string[];
  types: string[];
  purpose: string;
  intents: string[];
  useWhen: string;
  avoidWhen: string;
  related: string[];
  composition?: string;
  accessibility?: string;
  host?: string;
}

const stopWords = new Set(
  "a an and are as at be by for from how i in into is it me my of on or that the this to use when with".split(
    " ",
  ),
);

function words(text: string) {
  return (
    text
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter((word) => !stopWords.has(word))
      .map((word) => (word.length > 4 ? word.replace(/(?<!s)s$/, "") : word)) ??
    []
  );
}

const index = manifest.modules.map((entry) => {
  const name = entry.path.slice(entry.path.lastIndexOf("/") + 1);
  const terms = new Map<string, number>();
  function add(text: string, weight: number) {
    for (const word of words(text))
      terms.set(word, Math.max(weight, terms.get(word) ?? 0));
  }
  add(name, 6);
  for (const symbol of entry.exports) add(symbol, 3);
  const phrases = entry.intents.map((intent) => words(intent).join(" "));
  for (const phrase of phrases) add(phrase, 5);
  add(entry.purpose, 2);
  add(entry.useWhen, 2);
  for (const detail of [entry.composition, entry.host, entry.accessibility])
    if (detail) add(detail, 1);
  return { entry, terms, phrases };
});

const frequencies = new Map<string, number>();
for (const { terms } of index)
  for (const word of terms.keys())
    frequencies.set(word, (frequencies.get(word) ?? 0) + 1);

const recipes = manifest.recipes.map(({ id, task, modules }) => ({
  id,
  task,
  modules,
  terms: [...words(id), ...new Set(words(task))],
}));

function relatedRecipes(path: string, query: Set<string>) {
  return recipes
    .filter((r) => r.modules.includes(path))
    .map(({ id, task, terms }) => ({
      id,
      task,
      score: terms.filter((term) => query.has(term)).length,
    }))
    .sort((a, b) => b.score - a.score)
    .map(({ id, task }) => ({ id, task }));
}

/** Search public UI modules by task, package path or symbol. Returns the five strongest matches by default. */
export function searchDesignSystem(
  query: string,
  limit = 5,
): (DesignSystemModule & { examples: { id: string; task: string }[] })[] {
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw new RangeError("Expected a positive integer limit");
  const raw = query.trim().replace(/^@agent-native\/design-system-react\//, "");
  const tokens = words(raw);
  const unique = new Set(tokens);
  const phrase = " " + tokens.join(" ") + " ";
  return index
    .map(({ entry, terms, phrases }) => {
      let score = 0;
      for (const token of unique) {
        const frequency = frequencies.get(token);
        if (frequency)
          score +=
            (terms.get(token) ?? 0) * Math.log(1 + index.length / frequency);
      }
      if (
        phrases.some((p) => p.includes(" ") && phrase.includes(" " + p + " "))
      )
        score += 18;
      if (
        entry.exports.includes(raw) ||
        entry.types.includes(raw) ||
        entry.path === manifest.name + "/" + raw
      )
        score += 1000;
      return { entry, score };
    })
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => ({
      ...entry,
      examples: relatedRecipes(entry.path, unique),
    }));
}
