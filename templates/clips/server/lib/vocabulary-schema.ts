export const teamVocabularyMigration = {
  version: 114,
  name: "team-vocabulary-unique-term",
  sql: `DELETE FROM clips_vocabulary AS older
  USING clips_vocabulary AS newer
  WHERE older.visibility = 'org' AND newer.visibility = 'org'
    AND older.org_id = newer.org_id
    AND upper(older.term) = upper(newer.term)
    AND (older.updated_at < newer.updated_at
      OR (older.updated_at = newer.updated_at AND older.id < newer.id));
CREATE UNIQUE INDEX IF NOT EXISTS clips_vocabulary_team_term_idx
  ON clips_vocabulary (org_id, upper(term))
  WHERE visibility = 'org'`,
};
