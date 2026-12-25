import {
  bodyHoldsChanges,
  changedBlocksBetween,
  mergeDocumentBodyIntents,
  type PriorDocumentBodyIntent,
  type VerifiedPriorSameWriterCandidate,
} from "@shared/document-intent-merge";
import { describe, expect, it } from "vitest";

import {
  createAuthoredContentBase,
  type AuthoredContentBase,
} from "./authored-content-base";
import {
  buildFollowUpConvergedContent,
  rebaseDivergedPeerEdit,
} from "./collab-save-rebase";

type EngineMode = "head" | "main" | "f5feac299";

type ServerDoc = {
  rev: number;
  content: string;
};

type SaveRequest = {
  tabId: "A" | "B";
  writerId: string;
  generation: number;
  authoredBaseRev: number;
  authoredBaseContent: string;
  preRebaseAuthoredBase?: AuthoredContentBase;
  candidateContent: string;
  editorSnapshotContent: string;
  priorCandidate?: { generation: number; content: string };
};

type SaveResponse = {
  status: "applied" | "displaced";
  rev: number;
  content: string;
};

/**
 * Baseline authored-content-base tracker identical to live `f5feac299` and
 * `origin/main` (byte-identical between `f5feac299` and `main`).
 */
function createMainOrLiveAuthoredContentBase() {
  let unheld: { revision: string; base: AuthoredContentBase } | null = null;
  let acknowledged: {
    saved: AuthoredContentBase;
    base: AuthoredContentBase;
  } | null = null;
  let editorContent: string | null = null;
  const seen: string[] = [];
  const holds = (
    content: string,
    saved: AuthoredContentBase,
    base: AuthoredContentBase,
  ) =>
    content === saved.content ||
    bodyHoldsChanges(base.content, content, saved.content);

  return {
    saved(args: {
      saved: AuthoredContentBase;
      sentContent: string | undefined;
      authoredOn: AuthoredContentBase | null;
    }) {
      const { saved, sentContent, authoredOn } = args;
      if (!saved.revision) return;
      const shown = editorContent === null ? seen : [...seen, editorContent];
      acknowledged = authoredOn ? { saved, base: authoredOn } : null;
      unheld =
        authoredOn &&
        saved.content !== sentContent &&
        !shown.some((content) => holds(content, saved, authoredOn))
          ? { revision: saved.revision, base: authoredOn }
          : null;
    },
    adopted(saved: AuthoredContentBase, authoredOn: AuthoredContentBase) {
      if (!saved.revision) return;
      const shown = editorContent === null ? seen : [...seen, editorContent];
      acknowledged = { saved, base: authoredOn };
      unheld = shown.some((content) => holds(content, saved, authoredOn))
        ? null
        : { revision: saved.revision, base: authoredOn };
    },
    edited(content: string) {
      editorContent = content;
    },
    merged(revision: string) {
      if (acknowledged?.saved.revision === revision) acknowledged = null;
      if (unheld?.revision === revision) unheld = null;
    },
    observed(content: string, saved: AuthoredContentBase) {
      editorContent = content;
      seen.push(content);
      if (seen.length > 16) seen.shift();
      const ack = acknowledged;
      const acknowledgedRevision = ack?.saved.revision;
      if (
        ack &&
        acknowledgedRevision !== undefined &&
        acknowledgedRevision === saved.revision
      ) {
        unheld = holds(content, ack.saved, ack.base)
          ? null
          : { revision: acknowledgedRevision, base: ack.base };
        return;
      }
      if (!unheld || unheld.revision !== saved.revision) return;
      if (holds(content, saved, unheld.base)) unheld = null;
    },
    base(saved: AuthoredContentBase): AuthoredContentBase {
      return unheld && unheld.revision === saved.revision
        ? unheld.base
        : { revision: saved.revision, content: saved.content };
    },
  };
}

class SimulatedServer {
  readonly mode: EngineMode;
  rev = 1;
  content: string;
  intents: PriorDocumentBodyIntent[] = [];
  private acceptedByWriter = new Map<
    string,
    Map<number, { committedRevision: number; content: string }>
  >();

  constructor(initial: string, mode: EngineMode = "head") {
    this.content = initial;
    this.mode = mode;
  }

  getDoc(): ServerDoc {
    return { rev: this.rev, content: this.content };
  }

  agentEdit(nextContent: string): ServerDoc {
    const prev = this.content;
    const prevRev = this.rev;
    this.rev += 1;
    this.content = nextContent;
    this.intents.push({
      writerId: "agent:main",
      operationId: `agent:${this.rev}`,
      authoredBaseRevision: prevRev,
      committedRevision: this.rev,
      affectedBlockIndexes: changedBlocksBetween(prev, nextContent),
      canonicalChanged: true,
    });
    return this.getDoc();
  }

  save(req: SaveRequest): SaveResponse {
    if (
      req.candidateContent === this.content &&
      req.authoredBaseRev === this.rev
    ) {
      return { status: "applied", rev: this.rev, content: this.content };
    }
    let priorSameWriterCandidate: VerifiedPriorSameWriterCandidate | undefined;
    if (this.mode === "head" && req.priorCandidate) {
      const recorded = this.acceptedByWriter
        .get(req.writerId)
        ?.get(req.priorCandidate.generation);
      if (recorded && recorded.content === req.priorCandidate.content) {
        priorSameWriterCandidate = {
          generation: req.priorCandidate.generation,
          committedRevision: recorded.committedRevision,
          content: recorded.content,
        };
      }
    }
    const merged = mergeDocumentBodyIntents({
      authoredBaseContent: req.authoredBaseContent,
      authoredCandidateContent: req.candidateContent,
      currentContent: this.content,
      currentRevision: this.rev,
      incoming: {
        writerId: req.writerId,
        operationId: `${req.writerId}:${req.generation}`,
        authoredBaseRevision: req.authoredBaseRev,
        generation: req.generation,
      },
      priorIntents: this.intents,
      ...(priorSameWriterCandidate ? { priorSameWriterCandidate } : {}),
    });
    if (merged.status !== "resolved" || merged.displaced) {
      return { status: "displaced", rev: this.rev, content: this.content };
    }
    const prev = this.content;
    if (merged.content !== this.content) {
      this.rev += 1;
      this.content = merged.content;
      this.intents.push({
        writerId: req.writerId,
        operationId: `${req.writerId}:${req.generation}`,
        authoredBaseRevision: req.authoredBaseRev,
        committedRevision: this.rev,
        affectedBlockIndexes: changedBlocksBetween(prev, merged.content),
        canonicalChanged: true,
      });
    }
    let writerMap = this.acceptedByWriter.get(req.writerId);
    if (!writerMap) {
      writerMap = new Map();
      this.acceptedByWriter.set(req.writerId, writerMap);
    }
    writerMap.set(req.generation, {
      committedRevision: this.rev,
      content: req.candidateContent,
    });
    return { status: "applied", rev: this.rev, content: this.content };
  }
}

class SimulatedTab {
  readonly id: "A" | "B";
  readonly mode: EngineMode;
  readonly writerId: string;
  live: string;
  lastSaved: AuthoredContentBase;
  journal: string | null = null;
  journalHistory: string[] = [];
  generation = 0;
  peerObservedBase: string | null = null;
  localEditOrigin: string | null = null;
  lastAccepted: {
    baseRevision: string;
    editGeneration: number;
    candidateContent: string;
  } | null = null;
  lastFollowUp: { revision: string; live: string } | null = null;
  readonly baseTracker: ReturnType<typeof createAuthoredContentBase>;
  queuedFollowUps: SaveRequest[] = [];

  constructor(id: "A" | "B", initial: string, mode: EngineMode = "head") {
    this.id = id;
    this.mode = mode;
    this.writerId = `browser:${id}`;
    this.live = initial;
    this.lastSaved = { revision: "body:1", content: initial };
    this.baseTracker =
      mode === "head"
        ? createAuthoredContentBase()
        : (createMainOrLiveAuthoredContentBase() as ReturnType<
            typeof createAuthoredContentBase
          >);
    this.baseTracker.edited(initial);
  }

  private revNum(rev: string | undefined): number {
    return Number((rev ?? "body:1").split(":")[1] ?? "1");
  }

  observePeer(nextLive: string) {
    const previousLive = this.live;
    this.live = nextLive;
    if (this.mode === "head") {
      if (nextLive !== this.lastSaved.content) {
        if (this.localEditOrigin === null) {
          this.peerObservedBase = nextLive;
        } else if (previousLive !== nextLive) {
          const shifted = mergeDocumentBodyIntents({
            authoredBaseContent: previousLive,
            authoredCandidateContent: nextLive,
            currentContent: this.localEditOrigin,
            currentRevision: 1,
            incoming: {
              writerId: "peer:yjs",
              operationId: "peer:yjs:1",
              authoredBaseRevision: 0,
              generation: 1,
            },
            priorIntents: [
              {
                writerId: "local:pending",
                operationId: "local:pending:1",
                authoredBaseRevision: 0,
                committedRevision: 1,
                affectedBlockIndexes: changedBlocksBetween(
                  previousLive,
                  this.localEditOrigin,
                ),
                canonicalChanged: true,
              },
            ],
          });
          if (shifted.status === "resolved" && !shifted.displaced) {
            this.localEditOrigin = shifted.content;
          }
        }
      } else if (this.localEditOrigin === null) {
        this.peerObservedBase = null;
      }
    }
    this.baseTracker.observed(nextLive, this.lastSaved);
  }

  localEdit(nextLive: string): {
    content: string;
    localOrigin: string | null;
    base: AuthoredContentBase;
    generation: number;
  } {
    const previousLive = this.live;
    this.live = nextLive;
    this.baseTracker.edited(nextLive);
    if (
      this.mode === "head" &&
      this.localEditOrigin === null &&
      this.peerObservedBase !== null &&
      this.peerObservedBase !== this.lastSaved.content
    ) {
      this.localEditOrigin = previousLive;
    }
    this.generation += 1;
    this.journal = nextLive;
    this.journalHistory.push(nextLive);
    return {
      content: nextLive,
      localOrigin: this.localEditOrigin,
      base: this.baseTracker.base(this.lastSaved),
      generation: this.generation,
    };
  }

  prepareSave(
    server: SimulatedServer,
    edit?: ReturnType<SimulatedTab["localEdit"]>,
  ): SaveRequest | null {
    const content = edit ? edit.content : this.live;
    const localOrigin = edit ? edit.localOrigin : this.localEditOrigin;
    const generation = edit ? edit.generation : ++this.generation;
    let effectiveContent = content;
    let effectiveBase = edit
      ? edit.base
      : this.baseTracker.base(this.lastSaved);
    let preRebaseAuthoredBase: AuthoredContentBase | undefined;

    if (
      this.mode === "head" &&
      localOrigin !== null &&
      localOrigin !== effectiveBase.content
    ) {
      const fresh = server.getDoc();
      const freshRevision = `body:${fresh.rev}`;
      const rebased = rebaseDivergedPeerEdit({
        knownBase: effectiveBase.content,
        knownBaseRevision: effectiveBase.revision,
        localOrigin,
        candidate: effectiveContent,
        freshContent: fresh.content,
        freshRevision,
        writerId: this.writerId,
        operationId: `local:${generation}`,
        generation,
      });
      if (rebased.status !== "rebased") {
        return null;
      }
      if (rebased.content !== content) {
        preRebaseAuthoredBase = { ...effectiveBase };
      }
      effectiveContent = rebased.content;
      effectiveBase = { revision: freshRevision, content: fresh.content };
      if (
        effectiveContent === content ||
        bodyHoldsChanges(localOrigin, effectiveContent, content)
      ) {
        this.journal = effectiveContent;
        this.journalHistory.push(effectiveContent);
      }
    }

    const priorCandidate =
      this.mode === "head" &&
      this.lastAccepted &&
      this.lastAccepted.baseRevision === effectiveBase.revision &&
      this.lastAccepted.editGeneration < generation
        ? {
            generation: this.lastAccepted.editGeneration,
            content: this.lastAccepted.candidateContent,
          }
        : undefined;

    return {
      tabId: this.id,
      writerId: this.writerId,
      generation,
      authoredBaseRev: this.revNum(effectiveBase.revision),
      authoredBaseContent: effectiveBase.content,
      ...(preRebaseAuthoredBase ? { preRebaseAuthoredBase } : {}),
      candidateContent: effectiveContent,
      editorSnapshotContent: content,
      ...(priorCandidate ? { priorCandidate } : {}),
    };
  }

  receiveSaveResponse(
    req: SaveRequest,
    res: SaveResponse,
    server: SimulatedServer,
  ) {
    if (res.status === "displaced") {
      this.lastAccepted = null;
      return;
    }
    const savedRev = `body:${res.rev}`;
    const savedBase: AuthoredContentBase = {
      revision: savedRev,
      content: res.content,
    };
    const prevNum = this.revNum(this.lastSaved.revision);
    if (res.rev >= prevNum) {
      this.lastSaved = savedBase;
      const followUp =
        this.mode === "head"
          ? buildFollowUpConvergedContent({
              sentContent: req.editorSnapshotContent,
              savedContent: res.content,
              liveContent: this.live,
            })
          : null;
      this.lastAccepted = {
        baseRevision: `body:${req.authoredBaseRev}`,
        editGeneration: req.generation,
        candidateContent: req.candidateContent,
      };
      if (followUp?.liveHoldsAllSavedChanges) {
        this.baseTracker.merged(savedRev);
      } else {
        this.baseTracker.saved({
          saved: savedBase,
          sentContent: req.editorSnapshotContent,
          authoredOn: req.preRebaseAuthoredBase ?? {
            revision: `body:${req.authoredBaseRev}`,
            content: req.authoredBaseContent,
          },
        });
      }
      if (
        followUp &&
        (this.lastFollowUp?.revision !== savedRev ||
          this.lastFollowUp.live !== followUp.content)
      ) {
        this.lastFollowUp = { revision: savedRev, live: followUp.content };
        this.localEditOrigin = null;
        this.peerObservedBase = null;
        if (followUp.liveHoldsAllSavedChanges) {
          const nextReq = this.prepareSave(server);
          if (nextReq) this.queuedFollowUps.push(nextReq);
        } else {
          this.generation += 1;
          const heldBase = this.baseTracker.base(this.lastSaved);
          this.queuedFollowUps.push({
            tabId: this.id,
            writerId: this.writerId,
            generation: this.generation,
            authoredBaseRev: res.rev,
            authoredBaseContent: res.content,
            preRebaseAuthoredBase: heldBase,
            candidateContent: followUp.content,
            editorSnapshotContent: this.live,
          });
        }
      }
    }
    this.localEditOrigin = null;
    if (this.live === res.content) {
      this.peerObservedBase = null;
      this.journal = null;
    }
  }

  pollAndAdopt(server: SimulatedServer, applyToLive: boolean) {
    const fresh = server.getDoc();
    const freshRev = `body:${fresh.rev}`;
    if (
      fresh.content === this.live &&
      fresh.rev <= this.revNum(this.lastSaved.revision)
    ) {
      return;
    }
    const prev = this.lastSaved;
    const baseBefore = this.baseTracker.base(prev);
    this.lastSaved = { revision: freshRev, content: fresh.content };
    if (applyToLive) {
      if (this.live === fresh.content) {
        this.baseTracker.merged(freshRev);
        this.localEditOrigin = null;
        this.peerObservedBase = null;
        return;
      }
      const merged = mergeDocumentBodyIntents({
        authoredBaseContent: baseBefore.content,
        authoredCandidateContent: this.live,
        currentContent: fresh.content,
        currentRevision: fresh.rev,
        incoming: {
          writerId: this.writerId,
          operationId: `reconcile:${fresh.rev}`,
          authoredBaseRevision: this.revNum(baseBefore.revision),
          generation: this.generation + 1,
        },
        priorIntents: server.intents,
      });
      if (merged.status === "resolved") {
        this.live = merged.content;
        this.baseTracker.merged(freshRev);
        this.baseTracker.observed(this.live, this.lastSaved);
        this.localEditOrigin = null;
        this.peerObservedBase = null;
      }
    } else {
      this.baseTracker.adopted(this.lastSaved, prev);
    }
  }
}

function drainFollowUps(server: SimulatedServer, tabs: SimulatedTab[]) {
  for (let round = 0; round < 6; round += 1) {
    let didWork = false;
    for (const tab of tabs) {
      while (tab.queuedFollowUps.length > 0) {
        const req = tab.queuedFollowUps.shift();
        if (!req) break;
        const res = server.save(req);
        tab.receiveSaveResponse(req, res, server);
        didWork = true;
      }
    }
    if (!didWork) break;
  }
}

function mustPrepareSave(
  tab: SimulatedTab,
  server: SimulatedServer,
  edit?: ReturnType<SimulatedTab["localEdit"]>,
): SaveRequest {
  const req = tab.prepareSave(server, edit);
  if (!req) {
    throw new Error(`Expected save request for tab ${tab.id}`);
  }
  return req;
}

function runRandomizedTrial(
  mode: EngineMode,
  seed: number,
): {
  ok: boolean;
  expected: string;
  actualSql: string;
  actualA: string;
  actualB: string;
} {
  let s = seed >>> 0;
  const nextRand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const pick = <T>(arr: readonly T[]): T =>
    arr[Math.floor(nextRand() * arr.length)] as T;

  const words = ["fox", "foxes", "cat", "dog", "wolf", "ok", "hill", "oak"];
  const wInitial = pick(words);
  const wRetype = pick([
    wInitial,
    `${wInitial}!`,
    wInitial.slice(0, Math.max(2, wInitial.length - 1)),
  ]);
  const wNext = `W${seed}B`;
  const wOther = `W${seed}A`;
  const wAgent = `AG${seed}`;
  const scenarioKind = seed % 5;

  const init = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wInitial}`;
  const server = new SimulatedServer(init, mode);
  const a = new SimulatedTab("A", init, mode);
  const b = new SimulatedTab("B", init, mode);

  if (scenarioKind === 0) {
    // 5+ consecutive saves with a peer while agent edit is unseen, with optional
    // page-data poll (`adopted`) before editor receives the agent edit.
    const pollEarly = nextRand() < 0.5;
    server.agentEdit(
      `Alpha paragraph. ${wAgent}\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wInitial}`,
    );
    if (pollEarly) {
      b.pollAndAdopt(server, false);
    }
    let suffix = "";
    for (let k = 1; k <= 6; k += 1) {
      suffix += String(k);
      const next = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wInitial} ${wNext}${suffix}`;
      const edit = b.localEdit(next);
      a.observePeer(next);
      const req = b.prepareSave(server, edit);
      if (req) {
        const res = server.save(req);
        b.receiveSaveResponse(req, res, server);
      }
    }
    drainFollowUps(server, [a, b]);
    a.pollAndAdopt(server, true);
    b.pollAndAdopt(server, true);
    const expected = `Alpha paragraph. ${wAgent}\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wInitial} ${wNext}123456`;
    return {
      ok:
        server.content === expected &&
        a.live === expected &&
        b.live === expected,
      expected,
      actualSql: server.content,
      actualA: a.live,
      actualB: b.live,
    };
  }

  if (scenarioKind === 1) {
    // Returned Backspace letter (`zqc809`): A types `Wqq`, backspaces to `Wq`,
    // backspaces to `W`; B's stale save of `Wq` races A's save of `W` in either order.
    const aSaveFirst = nextRand() < 0.5;
    const withTypo = `Alpha paragraph.\nBravo paragraph. ${wOther}q\nCharlie paragraph.\nDelta paragraph. ${wInitial}`;
    const clean = `Alpha paragraph.\nBravo paragraph. ${wOther}\nCharlie paragraph.\nDelta paragraph. ${wInitial}`;
    a.localEdit(withTypo);
    b.observePeer(withTypo);
    const bStaleReq = b.prepareSave(server);
    const aCleanEdit = a.localEdit(clean);
    b.observePeer(clean);
    const aCleanReq = a.prepareSave(server, aCleanEdit);
    if (aSaveFirst) {
      if (aCleanReq)
        a.receiveSaveResponse(aCleanReq, server.save(aCleanReq), server);
      if (bStaleReq)
        b.receiveSaveResponse(bStaleReq, server.save(bStaleReq), server);
    } else {
      if (bStaleReq)
        b.receiveSaveResponse(bStaleReq, server.save(bStaleReq), server);
      if (aCleanReq)
        a.receiveSaveResponse(aCleanReq, server.save(aCleanReq), server);
    }
    drainFollowUps(server, [a, b]);
    return {
      ok: server.content === clean && a.live === clean && b.live === clean,
      expected: clean,
      actualSql: server.content,
      actualA: a.live,
      actualB: b.live,
    };
  }

  if (scenarioKind === 2) {
    // Forced deleted word (`zz-trace`): A types + saves word; B deletes word
    // before reading A's save, in either HTTP arrival order.
    const aSaveFirst = nextRand() < 0.5;
    const added = `Alpha paragraph. ${wOther}\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wInitial}`;
    const aAddEdit = a.localEdit(added);
    const aAddReq = a.prepareSave(server, aAddEdit);
    b.observePeer(added);
    const bDelEdit = b.localEdit(init);
    a.observePeer(init);
    if (aSaveFirst) {
      if (aAddReq) a.receiveSaveResponse(aAddReq, server.save(aAddReq), server);
      const bDelReq = b.prepareSave(server, bDelEdit);
      if (bDelReq) b.receiveSaveResponse(bDelReq, server.save(bDelReq), server);
    } else {
      const bDelReq = b.prepareSave(server, bDelEdit);
      if (bDelReq) b.receiveSaveResponse(bDelReq, server.save(bDelReq), server);
      if (aAddReq) a.receiveSaveResponse(aAddReq, server.save(aAddReq), server);
    }
    drainFollowUps(server, [a, b]);
    return {
      ok: server.content === init && a.live === init && b.live === init,
      expected: init,
      actualSql: server.content,
      actualA: a.live,
      actualB: b.live,
    };
  }

  if (scenarioKind === 3) {
    // Agent/History restores deleted text while a tab saves in another paragraph
    // every 10s before receiving the restore.
    const afterDel = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph.`;
    const delEdit = a.localEdit(afterDel);
    const delReq = a.prepareSave(server, delEdit);
    if (delReq) a.receiveSaveResponse(delReq, server.save(delReq), server);
    b.observePeer(afterDel);
    b.pollAndAdopt(server, false);

    // Agent/History restores wInitial in Delta.
    server.agentEdit(init);
    for (let k = 1; k <= 5; k += 1) {
      const next = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph. ${wOther}${"x".repeat(k)}\nDelta paragraph.`;
      const e = a.localEdit(next);
      b.observePeer(next);
      const r = a.prepareSave(server, e);
      if (r) a.receiveSaveResponse(r, server.save(r), server);
    }
    drainFollowUps(server, [a, b]);
    a.pollAndAdopt(server, true);
    b.pollAndAdopt(server, true);
    const expected = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph. ${wOther}xxxxx\nDelta paragraph. ${wInitial}`;
    return {
      ok:
        server.content === expected &&
        a.live === expected &&
        b.live === expected,
      expected,
      actualSql: server.content,
      actualA: a.live,
      actualB: b.live,
    };
  }

  // scenarioKind === 4: Full two-tab delete + retype + next word + concurrent agent + multi-saves.
  const withAgent = nextRand() < 0.5;
  const agentRunsEarly = nextRand() < 0.5;
  const aSaveBeforeB = nextRand() < 0.5;
  const bTypesExtraBeforeRetypeSave = nextRand() < 0.5;
  const multiSaves = nextRand() < 0.4;

  if (withAgent && agentRunsEarly) {
    server.agentEdit(
      `Alpha paragraph. ${wAgent}\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wInitial}`,
    );
  }

  const afterDel = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph.`;
  const aDelEdit = a.localEdit(afterDel);
  const aDelReq = a.prepareSave(server, aDelEdit);
  b.observePeer(afterDel);

  if (withAgent && !agentRunsEarly) {
    server.agentEdit(
      `Alpha paragraph. ${wAgent}\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wInitial}`,
    );
  }

  const afterRetype = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wRetype}`;
  const bRetypeEdit = b.localEdit(afterRetype);
  a.observePeer(afterRetype);

  if (bTypesExtraBeforeRetypeSave) {
    const afterNext = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wRetype} ${wNext}`;
    const bNextEdit = b.localEdit(afterNext);
    a.observePeer(afterNext);
    if (aSaveBeforeB) {
      if (aDelReq) a.receiveSaveResponse(aDelReq, server.save(aDelReq), server);
      const bReq2 = b.prepareSave(server, bNextEdit);
      if (bReq2) b.receiveSaveResponse(bReq2, server.save(bReq2), server);
    } else {
      const bReq2 = b.prepareSave(server, bNextEdit);
      if (bReq2) b.receiveSaveResponse(bReq2, server.save(bReq2), server);
      if (aDelReq) a.receiveSaveResponse(aDelReq, server.save(aDelReq), server);
    }
  } else {
    if (aSaveBeforeB) {
      if (aDelReq) a.receiveSaveResponse(aDelReq, server.save(aDelReq), server);
      const bReq1 = b.prepareSave(server, bRetypeEdit);
      if (bReq1) b.receiveSaveResponse(bReq1, server.save(bReq1), server);
    } else {
      const bReq1 = b.prepareSave(server, bRetypeEdit);
      if (bReq1) b.receiveSaveResponse(bReq1, server.save(bReq1), server);
      if (aDelReq) a.receiveSaveResponse(aDelReq, server.save(aDelReq), server);
    }
    drainFollowUps(server, [a, b]);
    const afterNext = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.\nDelta paragraph. ${wRetype} ${wNext}`;
    const bNextEdit = b.localEdit(afterNext);
    a.observePeer(afterNext);
    const bReq2 = b.prepareSave(server, bNextEdit);
    if (bReq2) b.receiveSaveResponse(bReq2, server.save(bReq2), server);
  }

  drainFollowUps(server, [a, b]);

  const suffixes = multiSaves ? ["1", "12", "123", "1234", "12345"] : [""];
  for (const suffix of suffixes) {
    const nextA = `Alpha paragraph.\nBravo paragraph.\nCharlie paragraph. ${wOther}${suffix}\nDelta paragraph. ${wRetype} ${wNext}`;
    const eA = a.localEdit(nextA);
    b.observePeer(nextA);
    const rA = a.prepareSave(server, eA);
    if (rA) a.receiveSaveResponse(rA, server.save(rA), server);
  }
  drainFollowUps(server, [a, b]);

  if (withAgent) {
    a.pollAndAdopt(server, true);
    b.pollAndAdopt(server, true);
  }

  const expectedCharlie = multiSaves
    ? `Charlie paragraph. ${wOther}12345`
    : `Charlie paragraph. ${wOther}`;
  const expectedAlpha = withAgent
    ? `Alpha paragraph. ${wAgent}`
    : `Alpha paragraph.`;
  const expected = `${expectedAlpha}\nBravo paragraph.\n${expectedCharlie}\nDelta paragraph. ${wRetype} ${wNext}`;
  return {
    ok:
      server.content === expected && a.live === expected && b.live === expected,
    expected,
    actualSql: server.content,
    actualA: a.live,
    actualB: b.live,
  };
}

describe("full-chain collaborative save, base tracker, and merge invariants", () => {
  it("Blocker 1A: 'red foxes' -> A deletes ' foxes' (delayed) -> B types ' fox' -> converges to 'red fox' and never corrupts B's journal", () => {
    const server = new SimulatedServer("red foxes");
    const a = new SimulatedTab("A", "red foxes");
    const b = new SimulatedTab("B", "red foxes");

    const aEdit = a.localEdit("red");
    const aSaveReq = mustPrepareSave(a, server, aEdit);
    b.observePeer("red");

    const bEdit = b.localEdit("red fox");
    const bSaveReq = mustPrepareSave(b, server, bEdit);
    expect(bSaveReq.candidateContent).toBe("red fox");
    expect(b.journalHistory).not.toContain("red foxes");

    const bRes = server.save(bSaveReq);
    b.receiveSaveResponse(bSaveReq, bRes, server);
    a.observePeer("red fox");
    expect(server.content).toBe("red fox");

    const aRes = server.save(aSaveReq);
    a.receiveSaveResponse(aSaveReq, aRes, server);
    drainFollowUps(server, [a, b]);

    expect(a.live).toBe("red fox");
    expect(b.live).toBe("red fox");
    expect(server.content).toBe("red fox");
  });

  it("Blocker 1B: 'red fox' -> A deletes ' fox' (delayed) -> B types ' fox!' -> self-corrects to 'red fox!' regardless of save order", () => {
    for (const order of ["B-then-A", "A-then-B"] as const) {
      const server = new SimulatedServer("red fox");
      const a = new SimulatedTab("A", "red fox");
      const b = new SimulatedTab("B", "red fox");

      const aEdit = a.localEdit("red");
      const aSaveReq = mustPrepareSave(a, server, aEdit);
      b.observePeer("red");

      const bEdit = b.localEdit("red fox!");
      a.observePeer("red fox!");

      if (order === "B-then-A") {
        const bSaveReq = mustPrepareSave(b, server, bEdit);
        b.receiveSaveResponse(bSaveReq, server.save(bSaveReq), server);
        a.receiveSaveResponse(aSaveReq, server.save(aSaveReq), server);
      } else {
        a.receiveSaveResponse(aSaveReq, server.save(aSaveReq), server);
        const bSaveReq = mustPrepareSave(b, server, bEdit);
        b.receiveSaveResponse(bSaveReq, server.save(bSaveReq), server);
      }
      drainFollowUps(server, [a, b]);

      expect(a.live).toBe("red fox!");
      expect(b.live).toBe("red fox!");
      expect(server.content).toBe("red fox!");
    }
  });

  it("Blocker 2 & Opus B2: agent replaces 'fox'->'dog' while B saves 6 times in a row (with peer & with early poll) -> never overwrites agent", () => {
    for (const pollBeforeEditorReceives of [false, true]) {
      const server = new SimulatedServer("red fox over the hill");
      const a = new SimulatedTab("A", "red fox over the hill");
      const b = new SimulatedTab("B", "red fox over the hill");

      server.agentEdit("red dog over the hill");
      if (pollBeforeEditorReceives) {
        b.pollAndAdopt(server, false);
      }

      for (const suffix of [
        " a",
        " ab",
        " abc",
        " abcd",
        " abcde",
        " abcdef",
      ]) {
        const next = `red fox over the hill${suffix}`;
        const edit = b.localEdit(next);
        a.observePeer(next);
        const req = mustPrepareSave(b, server, edit);
        b.receiveSaveResponse(req, server.save(req), server);
      }
      drainFollowUps(server, [a, b]);

      expect(server.content).toBe("red dog over the hill abcdef");

      b.pollAndAdopt(server, true);
      expect(b.live).toBe("red dog over the hill abcdef");
      const editG = b.localEdit("red dog over the hill abcdefg");
      const reqG = mustPrepareSave(b, server, editG);
      b.receiveSaveResponse(reqG, server.save(reqG), server);
      expect(server.content).toBe("red dog over the hill abcdefg");
    }
  });

  it("Scenario I: agent edits Alpha while A deletes ' foxes' in Delta (delayed) and B types ' fox' -> keeps both", () => {
    const initial = "Alpha.\nDelta foxes";
    const server = new SimulatedServer(initial);
    const a = new SimulatedTab("A", initial);
    const b = new SimulatedTab("B", initial);

    server.agentEdit("Alpha agent.\nDelta foxes");

    const aEdit = a.localEdit("Alpha.\nDelta");
    const aReq = mustPrepareSave(a, server, aEdit);
    b.observePeer("Alpha.\nDelta");

    const bEdit = b.localEdit("Alpha.\nDelta fox");
    a.observePeer("Alpha.\nDelta fox");
    const bReq = mustPrepareSave(b, server, bEdit);
    expect(bReq.candidateContent).toBe("Alpha agent.\nDelta fox");
    b.receiveSaveResponse(bReq, server.save(bReq), server);

    a.receiveSaveResponse(aReq, server.save(aReq), server);
    drainFollowUps(server, [a, b]);

    expect(server.content).toBe("Alpha agent.\nDelta fox");
  });

  it("follow-up convergence never overwrites an unseen agent edit or deletion", () => {
    const server1 = new SimulatedServer("red fox");
    const a1 = new SimulatedTab("A", "red fox");
    server1.agentEdit("red");
    const e1 = a1.localEdit("red fox!");
    const r1 = mustPrepareSave(a1, server1, e1);
    a1.receiveSaveResponse(r1, server1.save(r1), server1);
    drainFollowUps(server1, [a1]);
    expect(server1.content).toBe("red!");

    const server2 = new SimulatedServer("red fox over the hill");
    const a2 = new SimulatedTab("A", "red fox over the hill");
    const b2 = new SimulatedTab("B", "red fox over the hill");
    server2.agentEdit("red dog over the hill");
    const e2a = a2.localEdit("red fox over the");
    const r2a = mustPrepareSave(a2, server2, e2a);
    b2.observePeer("red fox over the");
    const e2b = b2.localEdit("red fox over the!");
    a2.observePeer("red fox over the!");
    a2.receiveSaveResponse(r2a, server2.save(r2a), server2);
    const r2b = mustPrepareSave(b2, server2, e2b);
    b2.receiveSaveResponse(r2b, server2.save(r2b), server2);
    drainFollowUps(server2, [a2, b2]);
    expect(server2.content).toBe("red dog over the!");
  });

  it("returned Backspace letter (zqc809) and forced deleted word (zz-trace) converge in both save orders without toolkit changes", () => {
    for (const order of ["A-then-B", "B-then-A"] as const) {
      const server = new SimulatedServer("Bravo paragraph.");
      const a = new SimulatedTab("A", "Bravo paragraph.");
      const b = new SimulatedTab("B", "Bravo paragraph.");

      a.localEdit("Bravo paragraph. A3xq");
      b.observePeer("Bravo paragraph. A3xq");
      const bStaleReq = mustPrepareSave(b, server);

      const aCleanEdit = a.localEdit("Bravo paragraph. A3x");
      b.observePeer("Bravo paragraph. A3x");
      const aCleanReq = mustPrepareSave(a, server, aCleanEdit);

      if (order === "A-then-B") {
        a.receiveSaveResponse(aCleanReq, server.save(aCleanReq), server);
        b.receiveSaveResponse(bStaleReq, server.save(bStaleReq), server);
      } else {
        b.receiveSaveResponse(bStaleReq, server.save(bStaleReq), server);
        a.receiveSaveResponse(aCleanReq, server.save(aCleanReq), server);
      }
      drainFollowUps(server, [a, b]);
      expect(server.content).toBe("Bravo paragraph. A3x");
      expect(a.live).toBe("Bravo paragraph. A3x");
      expect(b.live).toBe("Bravo paragraph. A3x");
    }
  });

  it("Opus B1, B3, and NOTE: closed-page agent edit with two tabs opening together, join-as-lead, History restore under 10s saves, and two tabs of one person with a hidden stuck draft", () => {
    // 1. Agent edits a closed page; Tab A and Tab B open together. Neither
    //    blocks adoption on peerCount > 0, so both adopt SQL immediately and
    //    the next keystroke preserves the agent's text.
    const closedServer = new SimulatedServer("red fox over the hill");
    closedServer.agentEdit("red dog over the hill");
    const openA = new SimulatedTab("A", "red fox over the hill");
    const openB = new SimulatedTab("B", "red fox over the hill");
    openA.pollAndAdopt(closedServer, true);
    openB.pollAndAdopt(closedServer, true);
    expect(openA.live).toBe("red dog over the hill");
    expect(openB.live).toBe("red dog over the hill");
    const nextEdit = openA.localEdit("red dog over the hill!");
    const nextReq = mustPrepareSave(openA, closedServer, nextEdit);
    openA.receiveSaveResponse(
      nextReq,
      closedServer.save(nextReq),
      closedServer,
    );
    expect(closedServer.content).toBe("red dog over the hill!");

    // 2. Join as lead before an already-edited tab has taken the agent's save.
    const joinServer = new SimulatedServer("Alpha.\nBravo.");
    joinServer.agentEdit("Alpha agent.\nBravo.");
    const existingTab = new SimulatedTab("A", "Alpha.\nBravo.");
    const editA = existingTab.localEdit("Alpha.\nBravo. typed");
    const reqA = mustPrepareSave(existingTab, joinServer, editA);
    existingTab.receiveSaveResponse(reqA, joinServer.save(reqA), joinServer);
    expect(joinServer.content).toBe("Alpha agent.\nBravo. typed");
    const joiningLead = new SimulatedTab("B", "Alpha.\nBravo. typed");
    joiningLead.pollAndAdopt(joinServer, true);
    expect(joiningLead.live).toBe("Alpha agent.\nBravo. typed");

    // 3. History / agent restores deleted text while a tab saves every 10s
    //    (5 consecutive saves) before receiving the restore.
    const histServer = new SimulatedServer("Alpha.\nDelta. restored");
    const hA = new SimulatedTab("A", "Alpha.\nDelta. restored");
    const hB = new SimulatedTab("B", "Alpha.\nDelta. restored");
    const delE = hA.localEdit("Alpha.\nDelta.");
    const delR = mustPrepareSave(hA, histServer, delE);
    hA.receiveSaveResponse(delR, histServer.save(delR), histServer);
    hB.observePeer("Alpha.\nDelta.");
    hB.pollAndAdopt(histServer, false);
    histServer.agentEdit("Alpha.\nDelta. restored");
    for (let i = 1; i <= 5; i += 1) {
      const next = `Alpha. s${i}\nDelta.`;
      const e = hA.localEdit(next);
      hB.observePeer(next);
      const r = mustPrepareSave(hA, histServer, e);
      hA.receiveSaveResponse(r, histServer.save(r), histServer);
    }
    drainFollowUps(histServer, [hA, hB]);
    expect(histServer.content).toBe("Alpha. s5\nDelta. restored");
    hA.pollAndAdopt(histServer, true);
    hB.pollAndAdopt(histServer, true);
    expect(hA.live).toBe("Alpha. s5\nDelta. restored");
    expect(hB.live).toBe("Alpha. s5\nDelta. restored");

    // 4. Hidden tab + two tabs of one person: hidden tab holds an unconfirmed
    //    draft while agent updates SQL; visible tab still adopts the newer
    //    server body and a 3rd fresh viewer sees exact converged text.
    const personServer = new SimulatedServer("Alpha.\nBravo.");
    const hiddenTab = new SimulatedTab("A", "Alpha.\nBravo.");
    const visibleTab = new SimulatedTab("B", "Alpha.\nBravo.");
    hiddenTab.localEdit("Alpha. hidden-unsent\nBravo.");
    personServer.agentEdit("Alpha.\nBravo. agent");
    visibleTab.pollAndAdopt(personServer, true);
    expect(visibleTab.live).toBe("Alpha.\nBravo. agent");
    const thirdViewer = new SimulatedTab("B", personServer.content);
    expect(thirdViewer.live).toBe(personServer.content);
  });

  it("generated 3-way full-chain comparison: 2,000 randomized sequences vs f5feac299 and main have 0 failures and 0 regressions", () => {
    const failedSeeds: number[] = [];
    const worseThanMainSeeds: number[] = [];
    const worseThanLiveSeeds: number[] = [];
    let mainWrong = 0;
    let liveWrong = 0;

    for (let seed = 1; seed <= 2000; seed += 1) {
      const headRes = runRandomizedTrial("head", seed);
      const mainRes = runRandomizedTrial("main", seed);
      const liveRes = runRandomizedTrial("f5feac299", seed);

      if (!mainRes.ok) mainWrong += 1;
      if (!liveRes.ok) liveWrong += 1;
      if (!headRes.ok) failedSeeds.push(seed);
      if (!headRes.ok && mainRes.ok) worseThanMainSeeds.push(seed);
      if (!headRes.ok && liveRes.ok) worseThanLiveSeeds.push(seed);
    }

    expect(mainWrong).toBeGreaterThan(0);
    expect(liveWrong).toBeGreaterThan(0);
    expect(failedSeeds).toEqual([]);
    expect(worseThanMainSeeds).toEqual([]);
    expect(worseThanLiveSeeds).toEqual([]);
  });
});
