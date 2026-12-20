import customization from "../../../scripts/store-evidence/customization.json";
import suites from "../../../scripts/store-evidence/office-suites.json";
import pricing from "../../../scripts/store-evidence/prices.json";

type ByName<T> = Partial<Record<string, T>>;
export const prices: ByName<typeof pricing.GridCraft> = pricing;
export const options: ByName<typeof customization.GridCraft> = customization;
export const desktopSuites: ByName<typeof suites.excel> = suites;
