import customization from "../../../scripts/store-evidence/customization.json";
import suites from "../../../scripts/store-evidence/office-suites.json";
import pricing from "../../../scripts/store-evidence/prices.json";

type ByName<T> = Partial<Record<string, T>>;
export type AppPrice = typeof pricing.GridCraft;
export const prices: ByName<AppPrice> = pricing;
export type CustomizationOption = typeof customization.GridCraft & {
  docs?: { label: string; url: string };
};
export const options: ByName<CustomizationOption> = customization;
export const desktopSuites: ByName<typeof suites.excel> = suites;

/**
 * The color of a price, as the grade that shares it. Free is green, a paid app
 * is yellow, and one from $20 a month or $100 once is red. A yearly price
 * counts per month. An app nobody can buy has no color.
 */
export function priceGrade(label: string) {
  if (/^(Free|Included)\b/.test(label)) return "A";
  const [, amount, per] = /^\$([\d,.]+)(\/mo|\/yr| once)$/.exec(label) ?? [];
  if (!amount || !per) return undefined;
  const price = Number(amount.replaceAll(",", "")) / (per === "/yr" ? 12 : 1);
  return price < (per === " once" ? 100 : 20) ? "C" : "D";
}

/** The color of how far an app can be changed. */
export const customizationGrades: ByName<string> = {
  source: "A",
  extensions: "C",
  settings: "D",
};

/** A provider fee does not change how readers get the free client. */
export function isFreeApp(label: string) {
  return label === "Free" || label === "Free app, AI may cost extra";
}

export function editorPrice(name: string) {
  const price = prices[name];
  if (!price) throw new Error("Missing price for " + name);
  return price;
}
