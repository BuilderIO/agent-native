import { fail } from "@agent-native/core/action";

import { EVENT_TITLE_CONFLICT_CODE } from "../shared/event-title.js";

export function refuseEventTitleOverwrite(): never {
  fail(
    "This event was renamed somewhere else, so this title was not saved. Check the current title and rename it again.",
    { errorCode: EVENT_TITLE_CONFLICT_CODE, statusCode: 409 },
  );
}
