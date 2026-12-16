import { stemmer } from "stemmer";

import type { InboxThreadMessage } from "../../shared/thread-detail.js";

export interface IncomingQuestion {
  id: string;
  index: number;
  messageId: string;
  senderName: string;
  questionText: string;
  /** Inclusive start offset inside the unquoted message bodyText. */
  startOffset: number;
  /** Exclusive end offset inside the unquoted message bodyText. */
  endOffset: number;
  /** Deterministic, non-fabricating editable answer stub derived only from the question text. */
  proposedAnswer: string;
}

export interface QuestionCheckItem extends IncomingQuestion {
  answered: boolean;
  matchedDraftExcerpt: string | null;
  matchedTokens: string[];
}

export interface QuestionSourceHighlight {
  questionId: string;
  messageId: string;
  startOffset: number;
  endOffset: number;
  questionText: string;
}

const STOP_WORDS = new Set([
  "a",
  "about",
  "above",
  "after",
  "again",
  "all",
  "also",
  "am",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "been",
  "before",
  "being",
  "below",
  "between",
  "both",
  "but",
  "by",
  "can",
  "could",
  "did",
  "do",
  "does",
  "doing",
  "done",
  "during",
  "each",
  "else",
  "for",
  "from",
  "further",
  "get",
  "got",
  "had",
  "has",
  "have",
  "having",
  "he",
  "her",
  "here",
  "hers",
  "herself",
  "him",
  "himself",
  "his",
  "how",
  "i",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "itself",
  "just",
  "know",
  "let",
  "like",
  "may",
  "me",
  "might",
  "more",
  "most",
  "must",
  "my",
  "myself",
  "need",
  "no",
  "nor",
  "not",
  "now",
  "of",
  "off",
  "ok",
  "okay",
  "on",
  "once",
  "one",
  "only",
  "or",
  "other",
  "our",
  "ours",
  "ourselves",
  "out",
  "over",
  "own",
  "please",
  "quick",
  "really",
  "same",
  "she",
  "should",
  "so",
  "some",
  "still",
  "such",
  "sure",
  "take",
  "than",
  "thanks",
  "that",
  "the",
  "their",
  "theirs",
  "them",
  "themselves",
  "then",
  "there",
  "these",
  "they",
  "think",
  "this",
  "those",
  "through",
  "to",
  "too",
  "under",
  "until",
  "up",
  "us",
  "very",
  "want",
  "was",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "whom",
  "why",
  "will",
  "with",
  "would",
  "yes",
  "yet",
  "you",
  "your",
  "yours",
  "yourself",
]);

const ATTRIBUTION_LINE_RE =
  /^(?:On\s+.+?\bwrote:\s*$|-{2,}\s*Original Message\s*-{2,}\s*$|From:\s+.+$|Begin forwarded message:\s*$|_+_{6,}\s*$)/i;

const LEADING_LIST_PREFIX_RE = /^(?:(?:\d+[.)]|[a-z][.)]|[-*•])\s+)/i;

const QUESTION_LEAD_INTRO_RE =
  /\b(?:can|could|would|will)\s+you\s+(?:confirm|let\s+me\s+know|tell\s+me|share|answer|clarify)\s+(?:these|the\s+following|(?:two|three|four|five|\d+)\s+(?:quick\s+|brief\s+)?(?:details|questions|items|things|points)|a\s+few\s+(?:quick\s+|brief\s+)?(?:details|questions|items|things|points))\s*\?$/i;

/**
 * Removes quoted email history (attribution blocks and `>` quoted lines)
 * while returning the unquoted prefix with identical character offsets.
 */
export function stripQuotedHistory(rawText: string): {
  body: string;
  quotedStart: number;
} {
  if (!rawText) return { body: "", quotedStart: 0 };
  const normalized = rawText.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  let offset = 0;
  let cutOffset = normalized.length;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (trimmed.startsWith(">")) {
      cutOffset = offset;
      break;
    }
    if (ATTRIBUTION_LINE_RE.test(trimmed)) {
      if (/^From:\s+/i.test(trimmed)) {
        const nextLines = lines.slice(i + 1, i + 4).join("\n");
        if (!/\b(?:Sent|Date|To|Subject):/i.test(nextLines)) {
          offset += line.length + 1;
          continue;
        }
      }
      cutOffset = offset;
      break;
    }
    // Multi-line "On ... \n ... wrote:" attribution header
    if (
      /^On\s+.+$/i.test(trimmed) &&
      i + 1 < lines.length &&
      /wrote:\s*$/i.test((lines[i + 1] ?? "").trim())
    ) {
      cutOffset = offset;
      break;
    }
    offset += line.length + 1;
  }

  let body = normalized.slice(0, cutOffset);
  body = body.replace(/[ \t\n]+$/, "");
  return { body, quotedStart: cutOffset };
}

function normalizeToken(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/^[^a-z0-9$€£]+|[^a-z0-9%]+$/g, "")
    .replace(/,/g, "");
  if (!cleaned) return "";
  if (/^\$?\d/.test(cleaned)) return cleaned;
  if (cleaned.length <= 2 || STOP_WORDS.has(cleaned)) return "";
  return stemmer(cleaned);
}

export function extractContentTokens(text: string): string[] {
  const rawTokens = text.match(/[$€£]?\d[\d.,]*%?|[a-zA-Z][a-zA-Z0-9'-]*/g);
  if (!rawTokens) return [];
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const raw of rawTokens) {
    const norm = normalizeToken(raw);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    tokens.push(norm);
  }
  return tokens;
}

function extractChoiceOptions(questionText: string): string[][] {
  const colonSplit = questionText.split(":");
  const tail =
    colonSplit.length > 1
      ? colonSplit.slice(1).join(":")
      : questionText.replace(/^[^?]*?\b(?:between|either)\s+/i, "");
  if (!/\bor\b/i.test(tail)) return [];
  const parts = tail
    .replace(/\?+$/, "")
    .split(/\s+\bor\b\s+|,\s*/i)
    .map((part) => extractContentTokens(part))
    .filter((tokens) => tokens.length > 0);
  return parts.length >= 2 ? parts : [];
}

/**
 * Generates an honest, deterministic editable draft stub anchored to the
 * incoming question's own words. Never invents facts, people, dates, or AI claims.
 */
export function buildProposedAnswer(questionText: string): string {
  const clean = questionText.trim().replace(/\?+$/, "").trim();
  const options = extractChoiceOptions(questionText);
  if (options.length >= 2 && /:/i.test(clean)) {
    const [lead, optionTail] = clean.split(/:(.*)/s);
    const topic = (lead ?? "")
      .replace(/^(?:which|what)\s+/i, "")
      .replace(/\s+(?:should|do|can|will|would)\s+we\s+/i, " to ")
      .trim();
    const formattedOptions = (optionTail ?? "")
      .replace(/\s+\bor\b\s+/i, " / ")
      .trim();
    return `For ${topic || "this option"}, let's go with [${formattedOptions}].`;
  }
  const whoMatch =
    /^who\s+(?:will|should|can|is\s+going\s+to|is)\s+(.+)$/i.exec(clean);
  if (whoMatch?.[1]) {
    const rest = whoMatch[1].trim();
    return `Regarding who will ${rest}: [Owner] will handle this.`;
  }
  const whenMatch = /^when\s+(?:will|should|can|do|does|did)\s+(.+)$/i.exec(
    clean,
  );
  if (whenMatch?.[1]) {
    return `For timing on ${whenMatch[1].trim()}: [Date/Time].`;
  }
  const yesNoMatch =
    /^(?:can|could|will|would|should|do|does|did|is|are)\s+(?:we|you|they|it|this|that)\s+(.+)$/i.exec(
      clean,
    );
  if (yesNoMatch?.[1]) {
    return `Regarding ${yesNoMatch[1].trim()}: [Yes / No - add details].`;
  }
  return `Regarding "${clean}": [add your answer].`;
}

function isOwnMessage(
  message: InboxThreadMessage,
  ownEmails: ReadonlySet<string>,
): boolean {
  const email = message.fromEmail.trim().toLowerCase();
  if (email && ownEmails.has(email)) return true;
  const name = message.from.trim().toLowerCase();
  return name === "you" || name === "me" || name === "note to self";
}

function splitUnquotedSentencesWithOffsets(
  text: string,
): Array<{ text: string; start: number; end: number }> {
  const results: Array<{ text: string; start: number; end: number }> = [];
  // Scan line by line so numbered/bulleted lists stay distinct spans, then
  // split sentences within each line on `. `, `! `, or `?`.
  let lineStart = 0;
  const lines = text.split("\n");
  for (const line of lines) {
    const lineEnd = lineStart + line.length;
    const trimmedLine = line.trim();
    if (trimmedLine) {
      let cursor = 0;
      const re = /[^.!?]+[.!?]+|[^.!?]+$/g;
      let match: RegExpExecArray | null;
      while ((match = re.exec(line)) !== null) {
        const rawSeg = match[0];
        const leadWs = rawSeg.length - rawSeg.trimStart().length;
        const trailWs = rawSeg.length - rawSeg.trimEnd().length;
        let segStart = lineStart + match.index + leadWs;
        const segEnd = lineStart + match.index + rawSeg.length - trailWs;
        let segText = text.slice(segStart, segEnd);
        const listPrefix = LEADING_LIST_PREFIX_RE.exec(segText);
        if (listPrefix) {
          segStart += listPrefix[0].length;
          segText = segText.slice(listPrefix[0].length);
        }
        if (segText.trim()) {
          results.push({ text: segText.trim(), start: segStart, end: segEnd });
        }
        cursor = match.index + rawSeg.length;
      }
      void cursor;
    }
    lineStart = lineEnd + 1;
  }
  return results;
}

/**
 * Extracts all incoming non-quoted questions from thread messages with exact
 * source offsets into each message's unquoted plain-text body.
 */
export function extractIncomingQuestions(
  messages: readonly InboxThreadMessage[],
  ownEmails: readonly string[] = [],
): IncomingQuestion[] {
  const ownSet = new Set(
    ownEmails.map((email) => email.trim().toLowerCase()).filter(Boolean),
  );
  const questions: IncomingQuestion[] = [];
  const seenNormalized = new Set<string>();

  for (const message of messages) {
    if (isOwnMessage(message, ownSet)) continue;
    const rawBody = message.bodyText;
    if (!rawBody.includes("?")) continue;
    const { body } = stripQuotedHistory(rawBody);
    if (!body.includes("?")) continue;

    const sentences = splitUnquotedSentencesWithOffsets(body);
    const candidateQuestions = sentences.filter((segment) => {
      if (!segment.text.endsWith("?")) return false;
      if (segment.text.length < 8) return false;
      return true;
    });

    // If a message has an intro line like "Before I lock ..., could you confirm
    // three quick details?" followed by the actual numbered/explicit questions,
    // skip the meta lead-in so the checklist cites the real questions cleanly.
    const hasSpecificFollowUps = candidateQuestions.some(
      (q) => !QUESTION_LEAD_INTRO_RE.test(q.text),
    );

    for (const segment of candidateQuestions) {
      if (
        hasSpecificFollowUps &&
        candidateQuestions.length > 1 &&
        QUESTION_LEAD_INTRO_RE.test(segment.text)
      ) {
        continue;
      }
      const normKey = segment.text.toLowerCase().replace(/\s+/g, " ");
      if (seenNormalized.has(normKey)) continue;
      seenNormalized.add(normKey);

      const index = questions.length;
      questions.push({
        id: `${message.id}:q${index + 1}`,
        index,
        messageId: message.id,
        senderName: message.from || message.fromEmail || "Sender",
        questionText: segment.text,
        startOffset: segment.start,
        endOffset: segment.end,
        proposedAnswer: buildProposedAnswer(segment.text),
      });
    }
  }

  return questions;
}

function splitDraftClauses(draftBody: string): string[] {
  const { body } = stripQuotedHistory(draftBody);
  if (!body.trim()) return [];
  const clauses: string[] = [];
  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.match(/[^.!?\n]+[.!?]?/g) ?? [trimmed];
    for (const part of parts) {
      const clean = part.trim();
      if (clean.length >= 3) clauses.push(clean);
    }
  }
  return clauses;
}

/**
 * Evaluates which incoming questions are answered by the unquoted reply draft.
 * Quoted history in the draft is stripped first and never counts as an answer.
 */
export function evaluateUnansweredQuestions(
  questions: readonly IncomingQuestion[],
  draftBody: string,
): QuestionCheckItem[] {
  const draftClauses = splitDraftClauses(draftBody)
    // A bare question echoed in the draft does not answer the incoming question.
    .filter((clause) => !clause.trim().endsWith("?"))
    .map((clause) => ({
      text: clause,
      tokens: new Set(extractContentTokens(clause)),
    }))
    .filter((clause) => clause.tokens.size > 0);

  return questions.map((question) => {
    const qTokens = extractContentTokens(question.questionText);
    const choiceOptions = extractChoiceOptions(question.questionText);

    if (qTokens.length === 0 || draftClauses.length === 0) {
      return {
        ...question,
        answered: false,
        matchedDraftExcerpt: null,
        matchedTokens: [],
      };
    }

    let bestScore = 0;
    let bestClause: string | null = null;
    let bestMatched: string[] = [];

    for (const clause of draftClauses) {
      const matched = qTokens.filter((token) => clause.tokens.has(token));
      const matchedChoice = choiceOptions.some(
        (optionTokens) =>
          optionTokens.length > 0 &&
          optionTokens.every((token) => clause.tokens.has(token)),
      );
      const coverage = matched.length / qTokens.length;
      const numericMatches = matched.filter((token) =>
        /^\$?\d/.test(token),
      ).length;

      const qualifies =
        matched.length >= 2 ||
        (qTokens.length <= 2 && matched.length >= 1) ||
        (matchedChoice && matched.length >= 1) ||
        (numericMatches >= 1 && coverage >= 0.34);

      if (!qualifies) continue;

      const score =
        matched.length * 2 +
        coverage * 3 +
        (matchedChoice ? 2 : 0) +
        numericMatches;
      if (score > bestScore) {
        bestScore = score;
        bestClause = clause.text;
        bestMatched = matched;
      }
    }

    return {
      ...question,
      answered: bestClause !== null,
      matchedDraftExcerpt: bestClause,
      matchedTokens: bestMatched,
    };
  });
}
