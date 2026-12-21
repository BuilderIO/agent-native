import cases from "../../../scripts/store-evidence/fieldwork/office/fidelity/cases.csv?raw";
import { compatibilityResults } from "./store-file-results";
export { extensionMatches, extensionResult } from "./store-file-results";
export const { officeCases, fileResult, guideScore } =
  compatibilityResults(cases);
