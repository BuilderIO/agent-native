---- MODULE ProviderWriteQueue ----
\* Provider write queue: one durable FIFO per (connection, caller), claimed by
\* fenced workers with a renewable lease.
\*   packages/core/src/provider-api/write-queue.ts
\*     enqueueProviderWrite, drainProviderWrites (reap, claim, advance, execute,
\*     fenced finish), reconcileProviderWrite, stopProviderWrite,
\*     publishCompletedWrites
\* A caller is one principal on one connection. Two principals on the same
\* connection are two independent queues (callerKey includes principalId).
EXTENDS Integers, Sequences, FiniteSets

CONSTANTS Writes, AgentWrites, MaxAttempts, MaxCrashes, MaxLeaseLoss, Mutation

OwnerOf(w) == IF w \in AgentWrites THEN "agent" ELSE "ui"
Callers == {OwnerOf(w) : w \in Writes}

Statuses == {"none", "queued", "running", "uncertain", "completed", "failed"}
Pending == {"queued", "running", "uncertain"}
Workers == {"idle", "prep", "disp", "finished", "crashed"}
Outcomes == {"none", "ok", "unknown", "defer", "reject"}

VARIABLES st, ph, tok, nextTok, wk, wtok, out, order, applied, attempts, log,
          crashes, leaseLoss, published, view, dirty

vars == <<st, ph, tok, nextTok, wk, wtok, out, order, applied, attempts, log,
          crashes, leaseLoss, published, view, dirty>>

TypeOK ==
  /\ st \in [Writes -> Statuses]
  /\ ph \in [Writes -> {"none", "preparing", "dispatching"}]
  /\ wk \in [Writes -> Workers]
  /\ out \in [Writes -> Outcomes]
  /\ order \in Seq(Writes)
  /\ applied \subseteq Writes /\ published \subseteq Writes /\ view \subseteq Writes

Init ==
  /\ st = [w \in Writes |-> "none"] /\ ph = [w \in Writes |-> "none"]
  /\ tok = [w \in Writes |-> 0] /\ nextTok = 1
  /\ wk = [w \in Writes |-> "idle"] /\ wtok = [w \in Writes |-> 0]
  /\ out = [w \in Writes |-> "none"]
  /\ order = <<>> /\ applied = {} /\ attempts = [w \in Writes |-> 0]
  /\ log = <<>> /\ crashes = 0 /\ leaseLoss = 0
  /\ published = {} /\ view = {} /\ dirty = FALSE

Pos(w) == CHOOSE i \in 1..Len(order) : order[i] = w

HeadStatuses ==
  IF Mutation = "headIgnoresRunning" THEN {"queued", "uncertain"} ELSE Pending

HeadOf(c) ==
  LET ws == {w \in Writes : st[w] \in HeadStatuses /\ OwnerOf(w) = c}
  IN IF ws = {} THEN "none" ELSE CHOOSE w \in ws : \A v \in ws : Pos(w) <= Pos(v)

Enqueue(w) ==
  /\ st[w] = "none"
  /\ st' = [st EXCEPT ![w] = "queued"]
  /\ order' = Append(order, w)
  /\ UNCHANGED <<ph, tok, nextTok, wk, wtok, out, applied, attempts, log,
                 crashes, leaseLoss, published, view, dirty>>

Claim(w) ==
  /\ st[w] = "queued" /\ attempts[w] < MaxAttempts
  /\ (HeadOf(OwnerOf(w)) = w \/ Mutation = "skipHead")
  /\ st' = [st EXCEPT ![w] = "running"]
  /\ ph' = [ph EXCEPT ![w] = "preparing"]
  /\ tok' = [tok EXCEPT ![w] = nextTok]
  /\ nextTok' = nextTok + 1
  /\ wk' = [wk EXCEPT ![w] = "prep"]
  /\ wtok' = [wtok EXCEPT ![w] = nextTok]
  /\ out' = [out EXCEPT ![w] = "none"]
  /\ attempts' = [attempts EXCEPT ![w] = @ + 1]
  /\ UNCHANGED <<order, applied, log, crashes, leaseLoss, published, view, dirty>>

PrepOutcome(w) ==
  /\ wk[w] = "prep"
  /\ \/ /\ out' = [out EXCEPT ![w] = "defer"]
        /\ wk' = [wk EXCEPT ![w] = "finished"]
     \/ /\ out' = [out EXCEPT ![w] = "reject"]
        /\ wk' = [wk EXCEPT ![w] = "finished"]
  /\ UNCHANGED <<st, ph, tok, nextTok, wtok, order, applied, attempts, log,
                 crashes, leaseLoss, published, view, dirty>>

Advance(w) ==
  /\ wk[w] = "prep"
  /\ IF st[w] = "running" /\ tok[w] = wtok[w] /\ ph[w] = "preparing"
     THEN /\ ph' = [ph EXCEPT ![w] = "dispatching"]
          /\ wk' = [wk EXCEPT ![w] = "disp"]
          /\ log' = Append(log, w)
     ELSE /\ wk' = [wk EXCEPT ![w] = "idle"]
          /\ UNCHANGED <<ph, log>>
  /\ UNCHANGED <<st, tok, nextTok, wtok, out, order, applied, attempts, crashes,
                 leaseLoss, published, view, dirty>>

DispatchOutcome(w) ==
  /\ wk[w] = "disp"
  /\ \/ /\ applied' = applied \cup {w}
        /\ out' = [out EXCEPT ![w] = "ok"]
     \/ /\ applied' = applied \cup {w}
        /\ out' = [out EXCEPT ![w] = "unknown"]
     \/ /\ UNCHANGED applied
        /\ out' = [out EXCEPT ![w] = "unknown"]
     \/ /\ UNCHANGED applied
        /\ out' = [out EXCEPT ![w] = "defer"]
     \/ /\ UNCHANGED applied
        /\ out' = [out EXCEPT ![w] = "reject"]
  /\ wk' = [wk EXCEPT ![w] = "finished"]
  /\ UNCHANGED <<st, ph, tok, nextTok, wtok, order, attempts, log, crashes,
                 leaseLoss, published, view, dirty>>

Finish(w) ==
  /\ wk[w] = "finished"
  /\ wk' = [wk EXCEPT ![w] = "idle"]
  /\ IF st[w] = "running" /\ tok[w] = wtok[w]
     THEN /\ st' = [st EXCEPT ![w] =
               CASE out[w] = "ok" -> "completed"
                 [] out[w] = "defer" -> "queued"
                 [] out[w] = "reject" -> "failed"
                 [] OTHER -> "uncertain"]
          /\ ph' = [ph EXCEPT ![w] = "none"]
          /\ tok' = [tok EXCEPT ![w] = 0]
     ELSE UNCHANGED <<st, ph, tok>>
  /\ UNCHANGED <<nextTok, wtok, out, order, applied, attempts, log, crashes,
                 leaseLoss, published, view, dirty>>

Crash(w) ==
  /\ wk[w] \in {"prep", "disp"} /\ crashes < MaxCrashes
  /\ crashes' = crashes + 1
  /\ wk' = [wk EXCEPT ![w] = "crashed"]
  /\ \/ UNCHANGED applied
     \/ /\ wk[w] = "disp"
        /\ applied' = applied \cup {w}
  /\ UNCHANGED <<st, ph, tok, nextTok, wtok, out, order, attempts, log,
                 leaseLoss, published, view, dirty>>

LoseLease(w) ==
  /\ wk[w] \in {"prep", "disp"} /\ st[w] = "running" /\ leaseLoss < MaxLeaseLoss
  /\ leaseLoss' = leaseLoss + 1
  /\ st' = [st EXCEPT ![w] = IF ph[w] = "preparing" THEN "queued" ELSE "uncertain"]
  /\ ph' = [ph EXCEPT ![w] = "none"]
  /\ tok' = [tok EXCEPT ![w] = 0]
  /\ UNCHANGED <<nextTok, wk, wtok, out, order, applied, attempts, log, crashes,
                 published, view, dirty>>

ReapExpired(w) ==
  /\ Mutation # "noReaper"
  /\ st[w] = "running" /\ wk[w] = "crashed"
  /\ st' = [st EXCEPT ![w] = IF ph[w] = "preparing" THEN "queued" ELSE "uncertain"]
  /\ ph' = [ph EXCEPT ![w] = "none"]
  /\ tok' = [tok EXCEPT ![w] = 0]
  /\ UNCHANGED <<nextTok, wk, wtok, out, order, applied, attempts, log, crashes,
                 leaseLoss, published, view, dirty>>

Reconcile(w) ==
  /\ st[w] = "uncertain" /\ w \in applied
  /\ st' = [st EXCEPT ![w] = "completed"]
  /\ UNCHANGED <<ph, tok, nextTok, wk, wtok, out, order, applied, attempts, log,
                 crashes, leaseLoss, published, view, dirty>>

Abandon(w) ==
  /\ st[w] = "uncertain"
  /\ st' = [st EXCEPT ![w] = "failed"]
  /\ UNCHANGED <<ph, tok, nextTok, wk, wtok, out, order, applied, attempts, log,
                 crashes, leaseLoss, published, view, dirty>>

Cancel(w) ==
  /\ st[w] = "queued"
  /\ st' = [st EXCEPT ![w] = "failed"]
  /\ UNCHANGED <<ph, tok, nextTok, wk, wtok, out, order, applied, attempts, log,
                 crashes, leaseLoss, published, view, dirty>>

Publish(w) ==
  /\ (st[w] = "completed" \/ (Mutation = "publishEarly" /\ st[w] = "running"))
  /\ w \notin published
  /\ published' = published \cup {w}
  /\ dirty' = TRUE
  /\ UNCHANGED <<st, ph, tok, nextTok, wk, wtok, out, order, applied, attempts,
                 log, crashes, leaseLoss, view>>

Reload ==
  /\ dirty
  /\ view' = applied
  /\ dirty' = FALSE
  /\ UNCHANGED <<st, ph, tok, nextTok, wk, wtok, out, order, applied, attempts,
                 log, crashes, leaseLoss, published>>

Next ==
  \E w \in Writes :
    \/ Enqueue(w) \/ Claim(w) \/ PrepOutcome(w) \/ Advance(w)
    \/ DispatchOutcome(w) \/ Finish(w) \/ Crash(w) \/ LoseLease(w)
    \/ ReapExpired(w) \/ Reconcile(w) \/ Abandon(w) \/ Cancel(w) \/ Publish(w)
    \/ Reload

Fair ==
  \A w \in Writes :
    /\ WF_vars(Advance(w)) /\ WF_vars(Finish(w)) /\ WF_vars(ReapExpired(w))
    /\ WF_vars(PrepOutcome(w) \/ DispatchOutcome(w))

Spec == Init /\ [][Next]_vars /\ Fair

PerCaller(c) == {w \in Writes : OwnerOf(w) = c /\ st[w] = "running"}

SingleInFlightPerCaller == \A c \in Callers : Cardinality(PerCaller(c)) <= 1

SingleInFlightPerAccount == Cardinality({w \in Writes : st[w] = "running"}) <= 1

NoOverlappingDispatch ==
  \A c \in Callers :
    Cardinality({w \in Writes : OwnerOf(w) = c /\ wk[w] = "disp"}) <= 1

FIFOOrderPreserved ==
  \A i, j \in 1..Len(log) :
    (i < j /\ log[i] # log[j] /\ OwnerOf(log[i]) = OwnerOf(log[j]))
      => Pos(log[i]) < Pos(log[j])

NoStuckLockOnCrash ==
  \A w \in Writes : (st[w] = "running") ~> (st[w] # "running")

NoStaleReadAfterWrite ==
  /\ published \subseteq applied
  /\ ~dirty => published \subseteq view

StateInvariants ==
  TypeOK /\ SingleInFlightPerCaller /\ FIFOOrderPreserved /\ NoStaleReadAfterWrite
====
