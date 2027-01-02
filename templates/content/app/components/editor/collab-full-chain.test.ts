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
  applyPeerRebaseOnFreshDoc,
  computePollAdoptionAuthoredOn,
  decideConvergedRemoteSaveAction,
  resolveEditorSnapshotContentForSave,
  settleConfirmedSaveDecision,
  shiftLocalOriginAfterRemoteChange,
  shouldAttemptPeerRebase,
  type AcceptedAuthoredIntentRecord,
  type FollowUpConvergenceMarker,
  type SavedContentWatermark,
} from "./collab-save-decisions";

type EngineMode = "head" | "baseline";

type SaveRequest = {
  tabId: "A" | "B" | "C";
  writerId: string;
  generation: number;
  authoredBaseRev: number;
  authoredBaseContent: string;
  candidateContent: string;
  effectiveContent: string;
  editorSnapshotContent: string;
  authoredLocalOrigin?: string;
  preRebaseAuthoredBase?: AuthoredContentBase;
  priorCandidate?: { generation: number; content: string };
};

type SaveResponse = {
  status: "applied" | "displaced" | "failed";
  rev: number;
  content: string;
};

/**
 * Baseline authored-content-base tracker matching live `f5feac299` / `main`.
 */
function createBaselineAuthoredContentBase() {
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
      if (unheld && unheld.revision === saved.revision) {
        return unheld.base;
      }
      return {
        ...(saved.revision !== undefined ? { revision: saved.revision } : {}),
        content: saved.content,
      };
    },
    reset() {
      unheld = null;
      acknowledged = null;
      editorContent = null;
      seen.length = 0;
    },
  };
}

class SimulatedServer {
  readonly mode: EngineMode;
  rev = 1;
  content: string;
  intents: PriorDocumentBodyIntent[] = [];
  failNextGetDoc = false;
  failNextSave = false;
  private acceptedByWriter = new Map<
    string,
    Map<number, { committedRevision: number; content: string }>
  >();

  constructor(initial: string, mode: EngineMode = "head") {
    this.content = initial;
    this.mode = mode;
  }

  getDoc(): { rev: number; content: string } {
    if (this.failNextGetDoc) {
      this.failNextGetDoc = false;
      throw new Error("simulated get-document error");
    }
    return { rev: this.rev, content: this.content };
  }

  agentEdit(nextContent: string, writerId = "agent:main") {
    const prev = this.content;
    const prevRev = this.rev;
    this.rev += 1;
    this.content = nextContent;
    this.intents.push({
      writerId,
      operationId: `${writerId}:${this.rev}`,
      authoredBaseRevision: prevRev,
      committedRevision: this.rev,
      affectedBlockIndexes: changedBlocksBetween(prev, nextContent),
      canonicalChanged: true,
    });
  }

  save(req: SaveRequest): SaveResponse {
    if (this.failNextSave) {
      this.failNextSave = false;
      return { status: "failed", rev: this.rev, content: this.content };
    }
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

/**
 * Simulated browser tab that delegates every save decision directly to
 * `collab-save-decisions.ts` — the exact plain module `DocumentEditor.tsx`
 * imports. No hand-copied decision logic lives in this test.
 */
class SimulatedTab {
  readonly id: "A" | "B" | "C";
  readonly mode: EngineMode;
  readonly writerId: string;
  live: string;
  lastSaved: SavedContentWatermark;
  journalHistory: string[] = [];
  generation = 0;
  peerObservedBase: string | null = null;
  localEditOrigin: string | null = null;
  lastAccepted: AcceptedAuthoredIntentRecord | null = null;
  lastFollowUp: FollowUpConvergenceMarker | null = null;
  unmounted = false;
  debouncedPending: {
    content: string;
    localOrigin: string | null;
    generation: number;
    authoredBase: AuthoredContentBase;
    lastSavedAtQueue: SavedContentWatermark;
  } | null = null;
  queuedFollowUps: SaveRequest[] = [];
  readonly baseTracker: ReturnType<typeof createAuthoredContentBase>;

  constructor(id: "A" | "B" | "C", initial: string, mode: EngineMode = "head") {
    this.id = id;
    this.mode = mode;
    this.writerId = `browser:${id}`;
    this.live = initial;
    this.lastSaved = { revision: "body:1", content: initial, updatedAt: "t1" };
    this.baseTracker =
      mode === "head"
        ? createAuthoredContentBase()
        : createBaselineAuthoredContentBase();
    this.baseTracker.edited(initial);
  }

  private revNum(rev: string | undefined): number {
    return Number((rev ?? "body:1").split(":")[1] ?? "1");
  }

  observePeer(nextLive: string) {
    if (this.unmounted) return;
    const previousLive = this.live;
    this.live = nextLive;
    if (this.mode === "head") {
      const shifted = shiftLocalOriginAfterRemoteChange({
        previousLive,
        nextLive,
        lastSavedContent: this.lastSaved.content,
        peerObservedBase: this.peerObservedBase,
        localEditOrigin: this.localEditOrigin,
      });
      this.peerObservedBase = shifted.peerObservedBase;
      this.localEditOrigin = shifted.localEditOrigin;
    }
    this.baseTracker.observed(nextLive, this.lastSaved);
  }

  typeLocal(nextLive: string) {
    if (this.unmounted) return;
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
    this.journalHistory.push(nextLive);
    this.debouncedPending = {
      content: nextLive,
      localOrigin: this.localEditOrigin,
      generation: this.generation,
      authoredBase: this.baseTracker.base(this.lastSaved),
      lastSavedAtQueue: { ...this.lastSaved },
    };
  }

  flushSave(
    server: SimulatedServer,
    override?: {
      content: string;
      contentBase: SavedContentWatermark;
      authoredBase: AuthoredContentBase;
      callerEditorSnapshotContent?: string;
      localOrigin?: string | null;
      generation?: number;
    },
  ): SaveRequest | null {
    if (this.unmounted) return null;
    const pending = override
      ? {
          content: override.content,
          localOrigin: override.localOrigin ?? null,
          generation: override.generation ?? ++this.generation,
          authoredBase: override.authoredBase,
          lastSavedAtQueue: override.contentBase,
        }
      : this.debouncedPending;
    if (!pending) return null;
    if (!override) this.debouncedPending = null;

    let editorSnapshotContent =
      this.mode === "head"
        ? resolveEditorSnapshotContentForSave(
            pending.content,
            override?.callerEditorSnapshotContent,
          )
        : pending.content;
    let effectiveContent = pending.content;
    let effectiveContentBase: SavedContentWatermark = {
      ...pending.lastSavedAtQueue,
    };
    let effectiveAuthoredBase: AuthoredContentBase = {
      ...pending.authoredBase,
    };
    let preRebaseAuthoredBase: AuthoredContentBase | undefined;

    if (
      this.mode === "head" &&
      shouldAttemptPeerRebase({
        hasContentUpdate: true,
        isLinkedLocalSourceDocument: false,
        isLocalFileDocument: false,
        authoredLocalOrigin: pending.localOrigin ?? undefined,
        effectiveContentBase,
        currentAuthoredBase: this.baseTracker.base(this.lastSaved),
      }) &&
      pending.localOrigin !== null
    ) {
      let freshDoc: { rev: number; content: string } | undefined;
      try {
        freshDoc = server.getDoc();
      } catch {
        freshDoc = undefined;
      }
      if (freshDoc) {
        const rebased = applyPeerRebaseOnFreshDoc({
          content: effectiveContent,
          localOrigin: pending.localOrigin,
          effectiveContentBase,
          freshDoc: {
            content: freshDoc.content,
            revision: `body:${freshDoc.rev}`,
            updatedAt: `t${freshDoc.rev}`,
          },
          writerId: this.writerId,
          operationId: `local:${pending.generation}`,
          generation: pending.generation,
        });
        if (rebased.status === "rebased") {
          effectiveContent = rebased.effectiveContent;
          effectiveContentBase = rebased.effectiveContentBase;
          effectiveAuthoredBase = {
            ...(rebased.effectiveContentBase.revision !== undefined
              ? { revision: rebased.effectiveContentBase.revision }
              : {}),
            content: rebased.effectiveContentBase.content,
          };
          editorSnapshotContent = rebased.editorSnapshotContent;
          preRebaseAuthoredBase = rebased.preRebaseAuthoredBase;
          if (rebased.shouldUpdateJournal) {
            this.journalHistory.push(rebased.effectiveContent);
          }
        }
      }
    }

    const priorCandidate =
      this.mode === "head" &&
      this.lastAccepted &&
      this.lastAccepted.baseRevision === effectiveAuthoredBase.revision &&
      this.lastAccepted.editGeneration < pending.generation
        ? {
            generation: this.lastAccepted.editGeneration,
            content: this.lastAccepted.candidateContent,
          }
        : undefined;

    return {
      tabId: this.id,
      writerId: this.writerId,
      generation: pending.generation,
      authoredBaseRev: this.revNum(effectiveAuthoredBase.revision),
      authoredBaseContent: effectiveAuthoredBase.content,
      candidateContent: effectiveContent,
      effectiveContent,
      editorSnapshotContent,
      ...(pending.localOrigin !== null
        ? { authoredLocalOrigin: pending.localOrigin }
        : {}),
      ...(preRebaseAuthoredBase ? { preRebaseAuthoredBase } : {}),
      ...(priorCandidate ? { priorCandidate } : {}),
    };
  }

  receiveSaveResponse(
    req: SaveRequest,
    res: SaveResponse,
    server: SimulatedServer,
  ) {
    if (this.unmounted || res.status === "failed") return;
    if (res.status === "displaced") {
      this.lastAccepted = null;
      return;
    }
    const savedRev = `body:${res.rev}`;
    const isNewerOrEqual = res.rev >= this.revNum(this.lastSaved.revision);
    if (isNewerOrEqual) {
      this.lastSaved = {
        revision: savedRev,
        content: res.content,
        updatedAt: `t${res.rev}`,
      };
    }

    if (this.mode !== "head") {
      if (isNewerOrEqual) {
        this.baseTracker.saved({
          saved: { revision: savedRev, content: res.content },
          sentContent: req.editorSnapshotContent,
          authoredOn: {
            revision: `body:${req.authoredBaseRev}`,
            content: req.authoredBaseContent,
          },
        });
      }
      return;
    }

    const settlement = settleConfirmedSaveDecision({
      hasContentUpdate: true,
      adoptedDisplacedWinner: false,
      effectiveOrigin: req.authoredLocalOrigin ?? req.authoredBaseContent,
      effectiveContent: req.effectiveContent,
      editorSnapshotContent: req.editorSnapshotContent,
      savedContent: res.content,
      savedRevision: savedRev,
      savedUpdatedAt: `t${res.rev}`,
      liveContent: this.live,
      isNewerOrEqualOrder: isNewerOrEqual,
      sentIntent: {
        editGeneration: req.generation,
        baseRevision: `body:${req.authoredBaseRev}`,
        baseContent: req.authoredBaseContent,
        candidateContent: req.candidateContent,
      },
      preRebaseAuthoredBase: req.preRebaseAuthoredBase,
      isLiveCopyBodySave: false,
      bodyIntentOutcomeStatus: "applied",
      previousAcceptedIntent: this.lastAccepted,
      canTriggerFollowUp: this.debouncedPending === null,
      lastFollowUp: this.lastFollowUp,
      currentAuthoredBase: this.baseTracker.base(this.lastSaved),
    });

    if (settlement.nextAcceptedIntent !== "keep") {
      this.lastAccepted = settlement.nextAcceptedIntent;
    }
    if (settlement.baseTrackerAction.kind === "merged") {
      this.baseTracker.merged(settlement.baseTrackerAction.revision);
    } else if (settlement.baseTrackerAction.kind === "saved") {
      this.baseTracker.saved(settlement.baseTrackerAction);
    }
    if (settlement.followUpAction.kind === "live") {
      const action = settlement.followUpAction;
      this.lastFollowUp = { revision: action.revision, live: action.content };
      this.localEditOrigin = null;
      this.peerObservedBase = null;
      this.generation += 1;
      const reqFollow = this.flushSave(server, {
        content: this.live,
        contentBase: { ...this.lastSaved },
        authoredBase: this.baseTracker.base(this.lastSaved),
        generation: this.generation,
      });
      if (reqFollow) this.queuedFollowUps.push(reqFollow);
    }
    this.localEditOrigin = null;
    if (this.live === res.content) {
      this.peerObservedBase = null;
    }
  }

  pollMetadataOnly(server: SimulatedServer) {
    if (this.unmounted) return;
    let fresh: { rev: number; content: string };
    try {
      fresh = server.getDoc();
    } catch {
      return;
    }
    if (fresh.content === this.lastSaved.content) return;
    const prevLastSaved = { ...this.lastSaved };
    const authoredOn =
      this.mode === "head"
        ? computePollAdoptionAuthoredOn({
            lastSaved: prevLastSaved,
            currentAuthoredBase: this.baseTracker.base(prevLastSaved),
          })
        : prevLastSaved;
    this.baseTracker.adopted(
      { revision: `body:${fresh.rev}`, content: fresh.content },
      authoredOn,
    );
    this.lastSaved = {
      revision: `body:${fresh.rev}`,
      content: fresh.content,
      updatedAt: `t${fresh.rev}`,
    };
  }

  runSaveConvergedRemote(server: SimulatedServer): SaveRequest | null {
    if (this.unmounted || this.debouncedPending !== null) return null;
    if (this.live === this.lastSaved.content) return null;
    let fresh: { rev: number; content: string };
    try {
      fresh = server.getDoc();
    } catch {
      return null;
    }
    if (this.mode === "head") {
      const decision = decideConvergedRemoteSaveAction({
        freshDoc: {
          content: fresh.content,
          revision: `body:${fresh.rev}`,
          updatedAt: `t${fresh.rev}`,
        },
        lastSaved: this.lastSaved,
        currentAuthoredBase: this.baseTracker.base(this.lastSaved),
        live: this.live,
      });
      if (decision.kind === "already_synced") {
        if (decision.nextLastSaved) {
          this.lastSaved = decision.nextLastSaved;
          if (decision.nextLastSaved.revision) {
            this.baseTracker.merged(decision.nextLastSaved.revision);
          }
        }
        this.peerObservedBase = null;
        return null;
      }
      if (decision.kind === "adopt_and_wait") {
        this.lastSaved = decision.nextLastSaved;
        this.baseTracker.adopted(decision.nextLastSaved, decision.authoredOn);
        return null;
      }
    }
    this.generation += 1;
    return this.flushSave(server, {
      content: this.live,
      contentBase: { ...this.lastSaved },
      authoredBase: this.baseTracker.base(this.lastSaved),
      generation: this.generation,
    });
  }

  reconcileAdoptToLive(server: SimulatedServer) {
    if (this.unmounted) return;
    const fresh = server.getDoc();
    const freshRev = `body:${fresh.rev}`;
    if (fresh.content === this.live) {
      this.lastSaved = {
        revision: freshRev,
        content: fresh.content,
        updatedAt: `t${fresh.rev}`,
      };
      this.baseTracker.merged(freshRev);
      return;
    }
    const baseBefore = this.baseTracker.base(this.lastSaved);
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
      this.lastSaved = {
        revision: freshRev,
        content: fresh.content,
        updatedAt: `t${fresh.rev}`,
      };
      this.baseTracker.merged(freshRev);
      this.baseTracker.observed(this.live, this.lastSaved);
      this.localEditOrigin = null;
      this.peerObservedBase = null;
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

function mustFlush(tab: SimulatedTab, server: SimulatedServer): SaveRequest {
  const req = tab.flushSave(server);
  if (!req) throw new Error(`Expected save request for tab ${tab.id}`);
  return req;
}

function runAdversarialTrial(
  mode: EngineMode,
  seed: number,
): { ok: boolean; lostAgent: boolean; got: string; want: string } {
  let s = seed >>> 0;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const pick = <T>(arr: readonly T[]): T =>
    arr[Math.floor(rnd() * arr.length)] as T;

  const kind = seed % 14;
  const wA = `A${seed}`;
  const wB = `B${seed}`;
  const wC = `C${seed}`;
  const wAg = `AG${seed}`;
  const wAg2 = `AG2_${seed}`;

  if (kind === 0) {
    const init = "Red\nGreen\nBlue";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    srv.agentEdit(`Red\nGreen ${wAg}\nBlue`);
    a.typeLocal(`Red ${wA}\nGreen\nBlue`);
    const rA = mustFlush(a, srv);
    b.observePeer(`Red ${wA}\nGreen\nBlue`);
    b.typeLocal(`Red ${wA}\nGreen\nBlue ${wB}`);
    a.observePeer(`Red ${wA}\nGreen\nBlue ${wB}`);
    a.receiveSaveResponse(rA, srv.save(rA), srv);
    drainFollowUps(srv, [a, b]);
    const rB = b.flushSave(srv);
    if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
    drainFollowUps(srv, [a, b]);
    const want = `Red ${wA}\nGreen ${wAg}\nBlue ${wB}`;
    return {
      ok: srv.content === want,
      lostAgent: !srv.content.includes(wAg),
      got: srv.content,
      want,
    };
  }

  if (kind === 1) {
    const init = "Red\nGreen\nBlue";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    srv.agentEdit(`Red\nGreen ${wAg}\nBlue`);
    a.typeLocal(`Red ${wA}1\nGreen\nBlue`);
    const rA1 = mustFlush(a, srv);
    a.receiveSaveResponse(rA1, srv.save(rA1), srv);
    b.observePeer(`Red ${wA}1\nGreen\nBlue`);
    b.typeLocal(`Red ${wA}1\nGreen\nBlue ${wB}`);
    a.observePeer(`Red ${wA}1\nGreen\nBlue ${wB}`);
    a.typeLocal(`Red ${wA}2\nGreen\nBlue ${wB}`);
    const rA2 = a.flushSave(srv);
    if (rA2) a.receiveSaveResponse(rA2, srv.save(rA2), srv);
    drainFollowUps(srv, [a, b]);
    const want = `Red ${wA}2\nGreen ${wAg}\nBlue ${wB}`;
    return {
      ok: srv.content === want,
      lostAgent: !srv.content.includes(wAg),
      got: srv.content,
      want,
    };
  }

  if (kind === 2) {
    const init = "Red\nGreen\nBlue";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    srv.agentEdit(`Red\nGreen ${wAg}\nBlue`);
    a.pollMetadataOnly(srv);
    srv.agentEdit(`Red\nGreen ${wAg}\nBlue ${wAg2}`);
    a.pollMetadataOnly(srv);
    a.typeLocal(`Red ${wA}\nGreen\nBlue`);
    const rA = mustFlush(a, srv);
    a.receiveSaveResponse(rA, srv.save(rA), srv);
    drainFollowUps(srv, [a]);
    const want = `Red ${wA}\nGreen ${wAg}\nBlue ${wAg2}`;
    return {
      ok: srv.content === want,
      lostAgent: !srv.content.includes(wAg) || !srv.content.includes(wAg2),
      got: srv.content,
      want,
    };
  }

  if (kind === 3) {
    const init = "One\nTwo\nThree";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    srv.agentEdit(`One ${wAg}\nTwo\nThree`);
    a.typeLocal(`One\nTwo\nThree ${wA}`);
    const rA = mustFlush(a, srv);
    b.observePeer(`One\nTwo\nThree ${wA}`);
    b.typeLocal(`Two\nOne\nThree ${wA}`);
    a.observePeer(`Two\nOne\nThree ${wA}`);
    a.receiveSaveResponse(rA, srv.save(rA), srv);
    drainFollowUps(srv, [a, b]);
    const ok =
      srv.content.includes(wAg) &&
      srv.content.includes("Two") &&
      (srv.content.match(/One/g) ?? []).length === 1;
    return {
      ok,
      lostAgent: !srv.content.includes(wAg),
      got: srv.content,
      want: `keeps ${wAg}, Two, single One`,
    };
  }

  if (kind === 4) {
    const pairs: Array<[string, string]> = [
      ["to", "the"],
      ["cat", "car"],
      ["plan", "play"],
      ["fox", "for"],
      ["ok", "wolf"],
    ];
    const [w1, w2] = pick(pairs);
    const base = "red fox over hill";
    const srv = new SimulatedServer(base, mode);
    const a = new SimulatedTab("A", base, mode);
    srv.agentEdit("blue fox over hill", "agent:1");
    a.typeLocal(`red fox over hill ${w1}`);
    const r1 = mustFlush(a, srv);
    a.receiveSaveResponse(r1, srv.save(r1), srv);
    srv.agentEdit(`blue fox over hill ${w2}`, "browser:B");
    a.typeLocal(`red fox over hill ${w2} ${w1}`);
    const r2 = mustFlush(a, srv);
    const res2 = srv.save(r2);
    a.receiveSaveResponse(r2, res2, srv);
    const want = `blue fox over hill ${w2} ${w1}`;
    return {
      ok: res2.status === "applied" && srv.content === want,
      lostAgent: !srv.content.includes("blue"),
      got: `${res2.status}:${srv.content}`,
      want: `applied:${want}`,
    };
  }

  if (kind === 5) {
    const init = "Alpha\nBravo\nCharlie";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    srv.agentEdit(`Alpha ${wAg}\nBravo\nCharlie`);
    const next =
      rnd() < 0.5 ? `Alpha\nBravo\nCharlie\nDelta ${wA}` : `Alpha\nCharlie`;
    a.typeLocal(next);
    const rA = mustFlush(a, srv);
    b.observePeer(next);
    a.receiveSaveResponse(rA, srv.save(rA), srv);
    drainFollowUps(srv, [a, b]);
    const lostAgent = !srv.content.includes(wAg);
    return {
      ok: !lostAgent,
      lostAgent,
      got: srv.content,
      want: `keeps ${wAg}`,
    };
  }

  if (kind === 6) {
    const init = "Alpha\nBravo\nCharlie";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    srv.agentEdit(`Alpha ${wAg}\nBravo\nCharlie`);
    a.typeLocal(`Alpha\nBravo ${wA}1\nCharlie`);
    a.typeLocal(`Alpha\nBravo ${wA}12\nCharlie`);
    const rA1 = mustFlush(a, srv);
    srv.failNextSave = true;
    a.receiveSaveResponse(rA1, srv.save(rA1), srv);
    a.typeLocal(`Alpha\nBravo ${wA}123\nCharlie`);
    const rA2 = mustFlush(a, srv);
    a.receiveSaveResponse(rA2, srv.save(rA2), srv);
    a.receiveSaveResponse(rA1, srv.save(rA1), srv);
    drainFollowUps(srv, [a, b]);
    const want = `Alpha ${wAg}\nBravo ${wA}123\nCharlie`;
    return {
      ok: srv.content === want,
      lostAgent: !srv.content.includes(wAg),
      got: srv.content,
      want,
    };
  }

  if (kind === 7) {
    const init = "Alpha\nBravo\nCharlie";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    srv.agentEdit(`Alpha ${wAg}\nBravo\nCharlie`);
    b.typeLocal(`Alpha\nBravo\nCharlie ${wB}`);
    a.observePeer(`Alpha\nBravo\nCharlie ${wB}`);
    const c1 = a.runSaveConvergedRemote(srv);
    if (c1) a.receiveSaveResponse(c1, srv.save(c1), srv);
    const c2 = a.runSaveConvergedRemote(srv);
    if (c2) a.receiveSaveResponse(c2, srv.save(c2), srv);
    drainFollowUps(srv, [a, b]);
    const want = `Alpha ${wAg}\nBravo\nCharlie ${wB}`;
    return {
      ok: srv.content === want,
      lostAgent: !srv.content.includes(wAg),
      got: srv.content,
      want,
    };
  }

  if (kind === 8) {
    const init = "One\nTwo\nThree\nFour";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    const c = new SimulatedTab("C", init, mode);
    srv.agentEdit(`One ${wAg}\nTwo\nThree\nFour`);
    a.typeLocal(`One\nTwo ${wA}\nThree\nFour`);
    b.observePeer(`One\nTwo ${wA}\nThree\nFour`);
    c.observePeer(`One\nTwo ${wA}\nThree\nFour`);
    const rA = mustFlush(a, srv);
    b.typeLocal(`One\nTwo ${wA}\nThree ${wB}\nFour`);
    a.observePeer(`One\nTwo ${wA}\nThree ${wB}\nFour`);
    c.observePeer(`One\nTwo ${wA}\nThree ${wB}\nFour`);
    c.typeLocal(`One\nTwo ${wA}\nThree ${wB}\nFour ${wC}`);
    a.observePeer(`One\nTwo ${wA}\nThree ${wB}\nFour ${wC}`);
    b.observePeer(`One\nTwo ${wA}\nThree ${wB}\nFour ${wC}`);
    const rC = c.flushSave(srv);
    c.unmounted = true;
    a.receiveSaveResponse(rA, srv.save(rA), srv);
    if (rC) srv.save(rC);
    const rB = b.flushSave(srv);
    if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
    drainFollowUps(srv, [a, b]);
    const ok =
      srv.content.includes(wAg) &&
      srv.content.includes(wA) &&
      srv.content.includes(wB);
    return {
      ok,
      lostAgent: !srv.content.includes(wAg),
      got: srv.content,
      want: `keeps ${wAg}, ${wA}, ${wB}`,
    };
  }

  if (kind === 9) {
    const init = `Alpha\nDelta restored${seed}`;
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    a.typeLocal("Alpha\nDelta");
    const rDel = mustFlush(a, srv);
    a.receiveSaveResponse(rDel, srv.save(rDel), srv);
    b.observePeer("Alpha\nDelta");
    b.pollMetadataOnly(srv);
    srv.agentEdit(init, "history:restore");
    for (let tick = 10; tick <= 50; tick += 10) {
      const curDelta = a.live.split("\n")[1] ?? "Delta";
      const next = `Alpha s${tick}\n${curDelta}`;
      a.typeLocal(next);
      b.observePeer(next);
      const r = mustFlush(a, srv);
      a.receiveSaveResponse(r, srv.save(r), srv);
      if (tick === 20) {
        a.reconcileAdoptToLive(srv);
        b.observePeer(a.live);
      }
    }
    drainFollowUps(srv, [a, b]);
    const want = `Alpha s50\nDelta restored${seed}`;
    return {
      ok: srv.content === want,
      lostAgent: !srv.content.includes(`restored${seed}`),
      got: srv.content,
      want,
    };
  }

  if (kind === 10) {
    const w0 = pick(["fox", "foxes", "B6x", "cat"]);
    const wRet = pick([w0, `${w0}!`, w0.slice(0, Math.max(2, w0.length - 1))]);
    const init = `Alpha\nDelta ${w0}`;
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    a.typeLocal("Alpha\nDelta");
    const rA = mustFlush(a, srv);
    b.observePeer("Alpha\nDelta");
    b.typeLocal(`Alpha\nDelta ${wRet}`);
    a.observePeer(`Alpha\nDelta ${wRet}`);
    b.typeLocal(`Alpha\nDelta ${wRet} ${wB}`);
    a.observePeer(`Alpha\nDelta ${wRet} ${wB}`);
    if (rnd() < 0.5) {
      a.receiveSaveResponse(rA, srv.save(rA), srv);
      const rB = b.flushSave(srv);
      if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
    } else {
      const rB = b.flushSave(srv);
      if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
      a.receiveSaveResponse(rA, srv.save(rA), srv);
    }
    drainFollowUps(srv, [a, b]);
    const want = `Alpha\nDelta ${wRet} ${wB}`;
    return {
      ok: srv.content === want && a.live === want && b.live === want,
      lostAgent: false,
      got: srv.content,
      want,
    };
  }

  if (kind === 11) {
    const w0 = pick(["fox", "foxes", "B6x"]);
    const wRet = pick([w0, `${w0}!`]);
    const init = `Alpha\nDelta ${w0}`;
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    srv.agentEdit(`Alpha ${wAg}\nDelta ${w0}`);
    a.typeLocal("Alpha\nDelta");
    const rA = mustFlush(a, srv);
    b.observePeer("Alpha\nDelta");
    b.typeLocal(`Alpha\nDelta ${wRet} ${wB}`);
    a.observePeer(`Alpha\nDelta ${wRet} ${wB}`);
    if (rnd() < 0.5) {
      a.receiveSaveResponse(rA, srv.save(rA), srv);
      const rB = b.flushSave(srv);
      if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
    } else {
      const rB = b.flushSave(srv);
      if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
      a.receiveSaveResponse(rA, srv.save(rA), srv);
    }
    drainFollowUps(srv, [a, b]);
    const want = `Alpha ${wAg}\nDelta ${wRet} ${wB}`;
    return {
      ok: srv.content === want,
      lostAgent: !srv.content.includes(wAg),
      got: srv.content,
      want,
    };
  }

  if (kind === 12) {
    const init = "Alpha\nDelta";
    const srv = new SimulatedServer(init, mode);
    const a = new SimulatedTab("A", init, mode);
    const b = new SimulatedTab("B", init, mode);
    srv.agentEdit(`Alpha ${wAg}\nDelta`);
    a.typeLocal(`Alpha\nDelta ${wA}`);
    const rA = mustFlush(a, srv);
    a.receiveSaveResponse(rA, srv.save(rA), srv);
    b.observePeer(`Alpha\nDelta ${wA}`);
    b.typeLocal(`Alpha\nDelta ${wA} ${wB}`);
    srv.failNextGetDoc = true;
    const rB = b.flushSave(srv);
    if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
    drainFollowUps(srv, [a, b]);
    const want = `Alpha ${wAg}\nDelta ${wA} ${wB}`;
    return {
      ok: srv.content === want,
      lostAgent: !srv.content.includes(wAg),
      got: srv.content,
      want,
    };
  }

  const init = "Alpha\nDelta keep";
  const srv = new SimulatedServer(init, mode);
  const a = new SimulatedTab("A", init, mode);
  const b = new SimulatedTab("B", init, mode);
  a.typeLocal(`Alpha ${wA}\nDelta keep`);
  const rA = mustFlush(a, srv);
  b.observePeer(`Alpha ${wA}\nDelta keep`);
  b.typeLocal(`Alpha ${wA}\nDelta`);
  a.observePeer(`Alpha ${wA}\nDelta`);
  if (rnd() < 0.5) {
    a.receiveSaveResponse(rA, srv.save(rA), srv);
    const rB = b.flushSave(srv);
    if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
  } else {
    const rB = b.flushSave(srv);
    if (rB) b.receiveSaveResponse(rB, srv.save(rB), srv);
    a.receiveSaveResponse(rA, srv.save(rA), srv);
  }
  drainFollowUps(srv, [a, b]);
  const want = `Alpha ${wA}\nDelta`;
  return {
    ok: srv.content === want && !srv.content.includes("keep"),
    lostAgent: false,
    got: srv.content,
    want,
  };
}

describe("full-chain collaborative save decisions, base tracker, and merge invariants", () => {
  it("Blocker 1: Red/Green/Blue with agent AGENT in Green, A in Red, B in Blue before A's answer -> never loses AGENT", () => {
    const init = "Red\nGreen\nBlue";
    const srv = new SimulatedServer(init, "head");
    const a = new SimulatedTab("A", init, "head");
    const b = new SimulatedTab("B", init, "head");

    srv.agentEdit("Red\nGreen AGENT\nBlue");
    a.typeLocal("Red A\nGreen\nBlue");
    const reqA = mustFlush(a, srv);
    b.observePeer("Red A\nGreen\nBlue");
    b.typeLocal("Red A\nGreen\nBlue B");
    a.observePeer("Red A\nGreen\nBlue B");

    a.receiveSaveResponse(reqA, srv.save(reqA), srv);
    drainFollowUps(srv, [a, b]);
    const reqB = b.flushSave(srv);
    if (reqB) b.receiveSaveResponse(reqB, srv.save(reqB), srv);
    drainFollowUps(srv, [a, b]);

    expect(srv.content).toBe("Red A\nGreen AGENT\nBlue B");
  });

  it("Blocker 2a & Condition 3: skipping peer rebase while an outside edit is held still saves typed words immediately without another keystroke", () => {
    const init = "Red\nGreen\nBlue";
    const srv = new SimulatedServer(init, "head");
    const a = new SimulatedTab("A", init, "head");
    const b = new SimulatedTab("B", init, "head");

    srv.agentEdit("Red\nGreen AGENT\nBlue");
    a.typeLocal("Red A1\nGreen\nBlue");
    const reqA1 = mustFlush(a, srv);
    a.receiveSaveResponse(reqA1, srv.save(reqA1), srv);
    b.observePeer("Red A1\nGreen\nBlue");

    // B makes an unsaved edit to Blue, A observes it, then A edits Red again.
    b.typeLocal("Red A1\nGreen\nBlue B");
    a.observePeer("Red A1\nGreen\nBlue B");
    a.typeLocal("Red A2\nGreen\nBlue B");

    // Peer rebase is skipped because AGENT is still held, yet the same save
    // immediately persists both Red A2 and Blue B without another keystroke.
    const reqA2 = mustFlush(a, srv);
    a.receiveSaveResponse(reqA2, srv.save(reqA2), srv);
    drainFollowUps(srv, [a, b]);

    expect(srv.content).toBe("Red A2\nGreen AGENT\nBlue B");
  });

  it("Blocker 2b: repeated polling before the editor receives agent edits never advances the held base past AGENT1", () => {
    const init = "Red\nGreen\nBlue";
    const srv = new SimulatedServer(init, "head");
    const a = new SimulatedTab("A", init, "head");

    srv.agentEdit("Red\nGreen AGENT1\nBlue");
    a.pollMetadataOnly(srv);
    srv.agentEdit("Red\nGreen AGENT1\nBlue AGENT2");
    a.pollMetadataOnly(srv);

    a.typeLocal("Red A\nGreen\nBlue");
    const reqA = mustFlush(a, srv);
    a.receiveSaveResponse(reqA, srv.save(reqA), srv);
    drainFollowUps(srv, [a]);

    expect(srv.content).toBe("Red A\nGreen AGENT1\nBlue AGENT2");
  });

  it("Blocker 3: reordered blocks (One/Two/Three -> Two/One/Three) while agent edits One never drops Two or doubles One", () => {
    const init = "One\nTwo\nThree";
    const srv = new SimulatedServer(init, "head");
    const a = new SimulatedTab("A", init, "head");
    const b = new SimulatedTab("B", init, "head");

    srv.agentEdit("One AGENT\nTwo\nThree");
    a.typeLocal("One\nTwo\nThree!");
    const reqA = mustFlush(a, srv);
    b.observePeer("One\nTwo\nThree!");
    b.typeLocal("Two\nOne\nThree!");
    a.observePeer("Two\nOne\nThree!");

    a.receiveSaveResponse(reqA, srv.save(reqA), srv);
    drainFollowUps(srv, [a, b]);

    expect(srv.content).toContain("AGENT");
    expect(srv.content).toContain("Two");
    expect(srv.content.match(/One/g)).toHaveLength(1);
  });

  it("Blocker 4: repeated suffix ('the to') on a held base applies cleanly without displacement", () => {
    const base = "red fox over hill";
    const srv = new SimulatedServer(base, "head");
    const a = new SimulatedTab("A", base, "head");

    srv.agentEdit("blue fox over hill", "agent:1");
    a.typeLocal("red fox over hill to");
    const req1 = mustFlush(a, srv);
    a.receiveSaveResponse(req1, srv.save(req1), srv);

    srv.agentEdit("blue fox over hill the", "browser:B");
    a.typeLocal("red fox over hill the to");
    const req2 = mustFlush(a, srv);
    const res2 = srv.save(req2);
    a.receiveSaveResponse(req2, res2, srv);

    expect(res2.status).toBe("applied");
    expect(srv.content).toBe("blue fox over hill the to");
  });

  it("retype cases ('red foxes'->'red'->'red fox' and 'red fox'->'red'->'red fox!') converge cleanly in both save orders", () => {
    // Blocker 1A
    const srvA = new SimulatedServer("red foxes", "head");
    const a1 = new SimulatedTab("A", "red foxes", "head");
    const b1 = new SimulatedTab("B", "red foxes", "head");
    a1.typeLocal("red");
    const reqA1 = mustFlush(a1, srvA);
    b1.observePeer("red");
    b1.typeLocal("red fox");
    const reqB1 = mustFlush(b1, srvA);
    expect(b1.journalHistory).not.toContain("red foxes");
    b1.receiveSaveResponse(reqB1, srvA.save(reqB1), srvA);
    a1.observePeer("red fox");
    a1.receiveSaveResponse(reqA1, srvA.save(reqA1), srvA);
    drainFollowUps(srvA, [a1, b1]);
    expect(srvA.content).toBe("red fox");

    // Blocker 1B in both save orders
    for (const order of ["B-then-A", "A-then-B"] as const) {
      const srvB = new SimulatedServer("red fox", "head");
      const a2 = new SimulatedTab("A", "red fox", "head");
      const b2 = new SimulatedTab("B", "red fox", "head");
      a2.typeLocal("red");
      const rA = mustFlush(a2, srvB);
      b2.observePeer("red");
      b2.typeLocal("red fox!");
      a2.observePeer("red fox!");
      if (order === "B-then-A") {
        const rB = mustFlush(b2, srvB);
        b2.receiveSaveResponse(rB, srvB.save(rB), srvB);
        a2.receiveSaveResponse(rA, srvB.save(rA), srvB);
      } else {
        a2.receiveSaveResponse(rA, srvB.save(rA), srvB);
        const rB = mustFlush(b2, srvB);
        b2.receiveSaveResponse(rB, srvB.save(rB), srvB);
      }
      drainFollowUps(srvB, [a2, b2]);
      expect(srvB.content).toBe("red fox!");
      expect(a2.live).toBe("red fox!");
      expect(b2.live).toBe("red fox!");
    }
  });

  it("6 consecutive saves behind an unseen agent edit (with and without early poll) preserve the agent edit", () => {
    for (const pollEarly of [false, true]) {
      const srv = new SimulatedServer("red fox over the hill", "head");
      const a = new SimulatedTab("A", "red fox over the hill", "head");
      const b = new SimulatedTab("B", "red fox over the hill", "head");
      srv.agentEdit("red dog over the hill");
      if (pollEarly) b.pollMetadataOnly(srv);
      for (const suffix of [
        " a",
        " ab",
        " abc",
        " abcd",
        " abcde",
        " abcdef",
      ]) {
        const next = `red fox over the hill${suffix}`;
        b.typeLocal(next);
        a.observePeer(next);
        const r = mustFlush(b, srv);
        b.receiveSaveResponse(r, srv.save(r), srv);
      }
      drainFollowUps(srv, [a, b]);
      expect(srv.content).toBe("red dog over the hill abcdef");
    }
  });

  it("2,100 adversarial full-chain comparison vs baseline: 0 chains worse than baseline, 0 lost agent edits, and 0 retype failures without concurrent agent", () => {
    const worseSeeds: number[] = [];
    const lostAgentSeeds: number[] = [];
    const retypeNoAgentFailedSeeds: number[] = [];
    let baselineWrong = 0;

    for (let seed = 1; seed <= 2100; seed += 1) {
      const h = runAdversarialTrial("head", seed);
      const b = runAdversarialTrial("baseline", seed);
      if (!b.ok) baselineWrong += 1;
      if (!h.ok && b.ok) worseSeeds.push(seed);
      if (h.lostAgent) lostAgentSeeds.push(seed);
      if (seed % 14 === 10 && !h.ok) retypeNoAgentFailedSeeds.push(seed);
    }

    expect(baselineWrong).toBeGreaterThan(0);
    expect(worseSeeds).toEqual([]);
    expect(lostAgentSeeds).toEqual([]);
    expect(retypeNoAgentFailedSeeds).toEqual([]);
  });
});
