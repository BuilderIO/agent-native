// The browser's stand-in for ./index: the Vite plugin in app/ swaps it in, so
// no page downloads every guide. `load.ts` fills in the guides a page reads.
import summary from "virtual:guide-summary";

import type { GuideGroup } from "../types";

export const groups = [summary as unknown as GuideGroup];
