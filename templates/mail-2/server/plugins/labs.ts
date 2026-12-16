import { createLabsPlugin } from "@agent-native/core/server";

import { MAIL_LABS } from "../../shared/mail-labs.js";

export default createLabsPlugin({ labs: MAIL_LABS });
