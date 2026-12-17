import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { calendarConfig } from "../server/app-config.js";
import { requireUserEmail } from "../server/calendar-store.js";
import { PLACE_SUGGESTION_QUERY_MAX_LENGTH } from "../shared/place-suggestion-query.js";

const AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";
const FIELD_MASK =
  "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text";
const MAX_QUERY_LENGTH = PLACE_SUGGESTION_QUERY_MAX_LENGTH;
const MAX_SUGGESTIONS = 5;

/** Per-user, per-minute allowance: typing is chatty and the provider bills per request. */
const RATE_LIMIT_PER_MINUTE = 60;
const rateWindow = new Map<string, { startedAt: number; count: number }>();

let readinessLogged = false;

function placesKey(): string | undefined {
  return calendarConfig.read().placesApiKey;
}

function withinRateLimit(user: string, now: number): boolean {
  const entry = rateWindow.get(user);
  if (!entry || now - entry.startedAt >= 60_000) {
    rateWindow.set(user, { startedAt: now, count: 1 });
    return true;
  }
  if (entry.count >= RATE_LIMIT_PER_MINUTE) return false;
  entry.count += 1;
  return true;
}

export const placeSuggestionSchema = z.object({
  name: z.string(),
  formattedAddress: z.string().optional(),
  placeId: z.string().optional(),
});

export type PlaceSuggestion = z.infer<typeof placeSuggestionSchema>;

export default defineAction({
  description:
    "Suggest places for an event location as the guest types. Proxies the places provider server-side so the key never reaches the browser; returns an empty list when no key is configured.",
  schema: z
    .object({ query: z.string().trim().min(1).max(MAX_QUERY_LENGTH) })
    .strict(),
  outputSchema: z.object({ suggestions: z.array(placeSuggestionSchema) }),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // autocomplete helper for the in-app location input
  run: async ({ query }, ctx) => {
    const user = requireUserEmail(ctx?.userEmail);
    const key = placesKey();
    if (!key) {
      if (!readinessLogged) {
        readinessLogged = true;
        console.info(
          "Location suggestions: places not configured (GOOGLE_PLACES_API_KEY absent); keeping recent locations only.",
        );
      }
      return { suggestions: [] as PlaceSuggestion[] };
    }

    if (!withinRateLimit(user, Date.now())) return { suggestions: [] };

    const response = await fetch(AUTOCOMPLETE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify({ input: query, languageCode: "en" }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return { suggestions: [] };

    const payload = (await response.json()) as {
      suggestions?: {
        placePrediction?: {
          placeId?: string;
          text?: { text?: string };
          structuredFormat?: {
            mainText?: { text?: string };
            secondaryText?: { text?: string };
          };
        };
      }[];
    };

    const suggestions: PlaceSuggestion[] = [];
    for (const entry of payload.suggestions ?? []) {
      const prediction = entry.placePrediction;
      if (!prediction) continue;
      const name =
        prediction.structuredFormat?.mainText?.text ??
        prediction.text?.text ??
        "";
      if (!name) continue;
      const secondary = prediction.structuredFormat?.secondaryText?.text;
      suggestions.push({
        name,
        ...(secondary ? { formattedAddress: secondary } : {}),
        ...(prediction.placeId ? { placeId: prediction.placeId } : {}),
      });
      if (suggestions.length >= MAX_SUGGESTIONS) break;
    }
    return { suggestions };
  },
});
