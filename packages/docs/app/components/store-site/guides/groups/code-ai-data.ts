import { chatgptAlternatives } from "../alternatives/chatgpt";
import { claudeCodeAlternatives } from "../alternatives/claude-code";
import { conductorAlternatives } from "../alternatives/conductor";
import { manusAlternatives } from "../alternatives/manus";
import { vsCodeAlternatives } from "../alternatives/vs-code";
import { warpAlternatives } from "../alternatives/warp";
import { openclaw } from "../apps/openclaw";
import { chatgpt as chatgptData } from "../comparisons/chatgpt";
import { claudeCode as claudeCodeData } from "../comparisons/claude-code";
import { conductor as conductorData } from "../comparisons/conductor";
import { manus as manusData } from "../comparisons/manus";
import { vsCode as vsCodeData } from "../comparisons/vs-code";
import { warp as warpData } from "../comparisons/warp";
import { chatgpt } from "../originals/chatgpt";
import { claudeCode } from "../originals/claude-code";
import { conductor } from "../originals/conductor";
import { manus } from "../originals/manus";
import { vsCode } from "../originals/vs-code";
import { warp } from "../originals/warp";
import type { GuideGroup } from "../types";

export const codeAiData: GuideGroup = {
  originals: [chatgpt, claudeCode, conductor, manus, vsCode, warp],
  reviews: [openclaw],
  alternatives: [
    chatgptAlternatives,
    claudeCodeAlternatives,
    conductorAlternatives,
    manusAlternatives,
    vsCodeAlternatives,
    warpAlternatives,
  ],
  comparisons: [
    chatgptData,
    claudeCodeData,
    conductorData,
    manusData,
    vsCodeData,
    warpData,
  ],
};
