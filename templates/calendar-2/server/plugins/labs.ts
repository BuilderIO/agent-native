import { createLabsPlugin } from "@agent-native/core/server";

import { CALENDAR_LABS } from "../../shared/calendar-labs.js";

export default createLabsPlugin({ labs: CALENDAR_LABS });
