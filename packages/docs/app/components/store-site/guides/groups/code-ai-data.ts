import { chatgptAlternatives } from "../alternatives/chatgpt";
import { claudeCodeAlternatives } from "../alternatives/claude-code";
import { conductorAlternatives } from "../alternatives/conductor";
import { cursorAlternatives } from "../alternatives/cursor";
import { datagripAlternatives } from "../alternatives/datagrip";
import { dbdiagramIoAlternatives } from "../alternatives/dbdiagram-io";
import { lucidchartAlternatives } from "../alternatives/lucidchart";
import { manusAlternatives } from "../alternatives/manus";
import { miroAlternatives } from "../alternatives/miro";
import { omnigraffleAlternatives } from "../alternatives/omnigraffle";
import { openaiSkydiveAlternatives } from "../alternatives/openai-skydive";
import { sibeliusAlternatives } from "../alternatives/sibelius";
import { tableplusAlternatives } from "../alternatives/tableplus";
import { tldrawAlternatives } from "../alternatives/tldraw";
import { vsCodeAlternatives } from "../alternatives/vs-code";
import { warpAlternatives } from "../alternatives/warp";
import { codeServer } from "../apps/code-server";
import { dbeaver } from "../apps/dbeaver";
import { drawdb } from "../apps/drawdb";
import { excalidraw } from "../apps/excalidraw";
import { ghostty } from "../apps/ghostty";
import { graphviz } from "../apps/graphviz";
import { mermaid } from "../apps/mermaid";
import { openWebui } from "../apps/open-webui";
import { openclaw } from "../apps/openclaw";
import { opencode } from "../apps/opencode";
import { t3 } from "../apps/t3";
import { zed } from "../apps/zed";
import { chatgpt as chatgptData } from "../comparisons/chatgpt";
import { claudeCode as claudeCodeData } from "../comparisons/claude-code";
import { conductor as conductorData } from "../comparisons/conductor";
import { cursor as cursorData } from "../comparisons/cursor";
import { datagrip as datagripData } from "../comparisons/datagrip";
import { dbdiagramIo as dbdiagramIoData } from "../comparisons/dbdiagram-io";
import { lucidchart as lucidchartData } from "../comparisons/lucidchart";
import { manus as manusData } from "../comparisons/manus";
import { miro as miroData } from "../comparisons/miro";
import { omnigraffle as omnigraffleData } from "../comparisons/omnigraffle";
import { openaiSkydive as openaiSkydiveData } from "../comparisons/openai-skydive";
import { sibelius as sibeliusData } from "../comparisons/sibelius";
import { tableplus as tableplusData } from "../comparisons/tableplus";
import { tldraw as tldrawData } from "../comparisons/tldraw";
import { vsCode as vsCodeData } from "../comparisons/vs-code";
import { warp as warpData } from "../comparisons/warp";
import { chatgpt } from "../originals/chatgpt";
import { claudeCode } from "../originals/claude-code";
import { conductor } from "../originals/conductor";
import { cursor } from "../originals/cursor";
import { datagrip } from "../originals/datagrip";
import { dbdiagramIo } from "../originals/dbdiagram-io";
import { lucidchart } from "../originals/lucidchart";
import { manus } from "../originals/manus";
import { miro } from "../originals/miro";
import { omnigraffle } from "../originals/omnigraffle";
import { openaiSkydive } from "../originals/openai-skydive";
import { sibelius } from "../originals/sibelius";
import { tableplus } from "../originals/tableplus";
import { tldraw } from "../originals/tldraw";
import { vsCode } from "../originals/vs-code";
import { warp } from "../originals/warp";
import type { GuideGroup } from "../types";

export const codeAiData: GuideGroup = {
  originals: [
    chatgpt,
    claudeCode,
    conductor,
    cursor,
    datagrip,
    dbdiagramIo,
    lucidchart,
    manus,
    miro,
    omnigraffle,
    openaiSkydive,
    sibelius,
    tableplus,
    tldraw,
    vsCode,
    warp,
  ],
  reviews: [
    openclaw,
    openWebui,
    t3,
    opencode,
    codeServer,
    zed,
    ghostty,
    dbeaver,
    drawdb,
    excalidraw,
    graphviz,
    mermaid,
  ],
  alternatives: [
    chatgptAlternatives,
    claudeCodeAlternatives,
    conductorAlternatives,
    cursorAlternatives,
    datagripAlternatives,
    dbdiagramIoAlternatives,
    lucidchartAlternatives,
    manusAlternatives,
    miroAlternatives,
    omnigraffleAlternatives,
    openaiSkydiveAlternatives,
    sibeliusAlternatives,
    tableplusAlternatives,
    tldrawAlternatives,
    vsCodeAlternatives,
    warpAlternatives,
  ],
  comparisons: [
    chatgptData,
    claudeCodeData,
    conductorData,
    cursorData,
    datagripData,
    dbdiagramIoData,
    lucidchartData,
    manusData,
    miroData,
    omnigraffleData,
    openaiSkydiveData,
    sibeliusData,
    tableplusData,
    tldrawData,
    vsCodeData,
    warpData,
  ],
};
