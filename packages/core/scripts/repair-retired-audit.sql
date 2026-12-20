-- Run once inside an operator transaction after independently confirming the
-- completed rekey ($1) and the original account's permanent user ID ($2).
-- Supply only independently verified event IDs as a text array ($3).
-- Inspect the returned event IDs before committing. Leave chains, repeat moves,
-- and unverified histories for manual review.
WITH verified_move AS (
  SELECT r.old_email, r.new_email, t.retired_at
  FROM identity_rekeys r
  JOIN identity_retired_emails t ON t.email = LOWER(r.old_email)
  JOIN "user" u ON LOWER(u.email) = LOWER(r.new_email) AND u.id = $2
  WHERE r.id = $1 AND r.status = 'done'
    AND t.retiring_account_id IS NULL
    AND t.retired_at BETWEEN r.created_at AND r.completed_at
    AND NOT EXISTS (SELECT 1 FROM "user" WHERE LOWER(email) = LOWER(r.old_email))
    AND NOT EXISTS (
      SELECT 1 FROM identity_rekeys other
      WHERE other.id <> r.id AND (
        LOWER(other.old_email) IN (LOWER(r.old_email), LOWER(r.new_email)) OR
        LOWER(other.new_email) IN (LOWER(r.old_email), LOWER(r.new_email))
      )
    )
  FOR UPDATE OF r, t, u
)
UPDATE agent_audit_log a SET owner_email = LOWER(m.new_email)
FROM verified_move m
WHERE a.id = ANY($3::text[]) AND LOWER(a.owner_email) = LOWER(m.old_email) AND a.created_at <= m.retired_at
RETURNING a.id;
