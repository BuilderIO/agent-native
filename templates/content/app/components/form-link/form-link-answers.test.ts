import type { ContentFormQuestion } from "@shared/content-forms";
import { describe, expect, it } from "vitest";

import {
  formLinkAnswerEntries,
  formLinkAnswersFromEntries,
  formLinkColumns,
  formLinkProblemsByQuestion,
  formLinkQuestionsByBlock,
} from "./form-link-answers";

const questions: ContentFormQuestion[] = [
  {
    key: "name",
    wording: "Name",
    help: null,
    placeholder: null,
    required: true,
    answerType: "text",
  },
  {
    key: "bedtime",
    wording: "When did you go to bed?",
    help: "Your usual time",
    placeholder: null,
    required: true,
    answerType: "date",
  },
  {
    key: "sleep",
    wording: "How did you sleep?",
    help: null,
    placeholder: null,
    required: false,
    answerType: "one_choice",
    choices: [
      { id: "well", label: "Well" },
      { id: "badly", label: "Badly" },
    ],
  },
];

describe("formLinkColumns", () => {
  it("gives each question the column kind its answer type takes", () => {
    const columns = formLinkColumns(questions);
    expect(columns.get("bedtime")).toMatchObject({
      name: "When did you go to bed?",
      type: "date",
      status: "ready",
    });
    expect(columns.get("sleep")).toMatchObject({
      type: "select",
      choices: [
        { id: "well", label: "Well", color: "gray" },
        { id: "badly", label: "Badly", color: "gray" },
      ],
    });
  });
});

describe("formLinkQuestionsByBlock", () => {
  it("asks each question at the first block for its column", () => {
    const byBlock = formLinkQuestionsByBlock(questions, [
      { blockId: "b-name", given: true, propertyId: "name" },
      { blockId: "b-bed", given: true, propertyId: "bedtime" },
      { blockId: "b-bed-again", given: true, propertyId: "bedtime" },
      { blockId: "b-sleep", given: false, propertyId: "sleep" },
    ]);
    expect(byBlock && [...byBlock]).toEqual([
      ["b-name", { key: "name", required: true }],
      ["b-bed", { key: "bedtime", required: true }],
      ["b-sleep", { key: "sleep", required: false }],
    ]);
  });

  it("can't place a form whose page lost a question's block", () => {
    expect(
      formLinkQuestionsByBlock(questions, [
        { blockId: "b-name", given: true, propertyId: "name" },
      ]),
    ).toBeNull();
  });
});

describe("formLinkAnswerEntries", () => {
  it("sends only answered questions the form asks", () => {
    expect(
      formLinkAnswerEntries(questions, {
        name: "Ada",
        bedtime: "  ",
        sleep: "well",
        other: "not asked",
      }),
    ).toEqual([
      { question: "name", value: "Ada" },
      { question: "sleep", value: "well" },
    ]);
  });

  it("reads a draft back without answers to questions the form no longer asks", () => {
    expect(
      formLinkAnswersFromEntries(questions, [
        { question: "name", value: "Ada" },
        { question: "removed", value: "gone" },
      ]),
    ).toEqual({ name: "Ada" });
  });
});

describe("formLinkProblemsByQuestion", () => {
  it("keeps the first message for each question", () => {
    expect(
      formLinkProblemsByQuestion([
        { question: "name", wording: "Name", message: '"Name" is required.' },
        { question: "name", wording: "Name", message: "Second" },
      ]),
    ).toEqual({ name: '"Name" is required.' });
  });
});
