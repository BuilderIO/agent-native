import { sql, type SQLWrapper } from "drizzle-orm";

// PostgreSQL 15 has no safe text-to-JSON cast. Admit only simple serialized
// timelines before casting. Other shapes are still available to the player,
// which can check the entire timeline with the application parser.
const timestamp = "(?:0|[1-9][0-9]{0,14})(?:[.][0-9]{1,15})?";
const splitField = `(?:"(?:startMs|endMs)":${timestamp}|"excluded":false|"id":"[a-zA-Z0-9_:-]+")`;
const split = `[{]${splitField}(?:,${splitField})*[}]`;
const field = `(?:"version":1|"thumbnail":null|"blurs":[[][]]|"trims":[[](?:${split}(?:,${split})*)?[]])`;
const simpleTimeline = `^[{](?:${field}(?:,${field})*)?[}]$`;

export function uncutRecordingQuery(raw: SQLWrapper) {
  // A hidden transcript must not change pagination or exclude a meeting
  // through a negative search term. Only allow well-formed uncut timelines.
  return sql`case when ${raw} ~ ${simpleTimeline} then (
    select jsonb_typeof(edits) = 'object'
      and not (edits ? 'viewerCopyId')
      and (not (edits ? 'version') or edits->'version' = '1'::jsonb)
      and case when not (edits ? 'trims') then true
        when jsonb_typeof(edits->'trims') = 'array' then not exists (
          select 1 from jsonb_array_elements(edits->'trims') as ranges(item)
          where (item->'excluded' = 'false'::jsonb
            and jsonb_typeof(item->'startMs') = 'number'
            and jsonb_typeof(item->'endMs') = 'number'
            and item->'startMs' >= '0'::jsonb
            and item->'endMs' >= item->'startMs'
            and item->'endMs' <= '1.7976931348623157e308'::jsonb) is not true
        ) else false end
    from (select ${raw}::jsonb as edits) as timeline
  ) else false end`;
}
