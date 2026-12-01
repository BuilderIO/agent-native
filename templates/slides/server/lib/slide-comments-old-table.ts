import { sql, type DbExec } from "@agent-native/core/db";
import { ensureReviewTables } from "@agent-native/core/review";

import { DECK_REVIEW_RESOURCE } from "../../shared/deck-review.js";

const CLEARED = sql`content = '', quoted_text = NULL, anchor = NULL, emoji_reactions_json = '{}'`;
const CLEARED_PER_STATEMENT = 1_000;

export async function clearOldSlideComments(
  tx: DbExec,
  deckId: string,
  ids: readonly string[],
): Promise<void> {
  for (let start = 0; start < ids.length; start += CLEARED_PER_STATEMENT) {
    // guard:allow-unscoped — the kit checked the deleter's access before its write hook runs; this empties those comments' rows in the table Slides used before the kit.
    await tx.execute(sql`UPDATE slide_comments SET ${CLEARED}
        WHERE deck_id = ${sql.value(deckId)}
          AND id IN ${sql.in(ids.slice(start, start + CLEARED_PER_STATEMENT))}`);
  }
}

export async function clearOldSlideCommentsDeletedInKit(
  exec: DbExec,
): Promise<void> {
  await ensureReviewTables();
  // guard:allow-unscoped — a one-time startup step: it empties, in every deck, the old rows of comments the kit has deleted.
  await exec.execute(sql`UPDATE slide_comments SET ${CLEARED}
      WHERE EXISTS (
        SELECT 1 FROM agent_review_comments AS kit
        WHERE kit.id = slide_comments.id
          AND kit.resource_type = ${sql.value(DECK_REVIEW_RESOURCE)}
          AND kit.resource_id = slide_comments.deck_id
          AND kit.deleted_at IS NOT NULL
      )`);
}
