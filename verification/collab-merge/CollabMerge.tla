---- MODULE CollabMerge ----
\* Real-time collab merge: two server instances persisting one doc through a
\* row lock and the version check, SSE fast-path delivery, reconnect catch-up,
\* and once-per-revision snapshot adoption. A write locks the stored row, loads
\* it, merges its update and saves it with the version check; before the row
\* exists there is nothing to lock, so first writes rely on the version check
\* alone. Adoption does not take the lock.
\*   editStoredDoc / applyUpdate / adoptProposal: packages/core/src/collab/ydoc-manager.ts
\*   getCollabState (catch-up): packages/core/src/collab/routes.ts
\* A Yjs update is an element of a set; merging is union, which is commutative,
\* associative, and idempotent, so duplicate and out-of-order delivery are
\* modelled by choosing any pending element and optionally keeping it.
EXTENDS Integers, FiniteSets

CONSTANTS RevLimit, MaxDrops, MaxAttempts, MaxProposals, Mutation

Clients == {"c1", "c2"}
Instances == {"i1", "i2"}
Updates == {"u1", "ua"}
Revs == {"r1", "r2"}
RevItem(n) == IF n = 1 THEN "r1" ELSE "r2"
Items == Updates \cup Revs
Mine(c) == IF c = "c1" THEN {"u1"} ELSE {}

VARIABLES db, dbVer, cache, rdVer, mrg, job, attempts, posted, acked,
          local, sse, drops, savedRev, proposals, proposed, authored, lock

vars == <<db, dbVer, cache, rdVer, mrg, job, attempts, posted, acked,
          local, sse, drops, savedRev, proposals, proposed, authored, lock>>

RevOf(S) ==
  IF "r2" \in S THEN 2 ELSE IF "r1" \in S THEN 1 ELSE 0

Proposal == [c : Clients, P : SUBSET Items, r : 1..RevLimit]

TypeOK ==
  /\ db \subseteq Items /\ dbVer \in Nat
  /\ cache \in [Instances -> SUBSET Items]
  /\ rdVer \in [Instances -> Nat \cup {-1}]
  /\ job \in [Instances -> Updates \cup {"none"}]
  /\ posted \subseteq Updates /\ acked \subseteq Updates
  /\ local \in [Clients -> SUBSET Items]
  /\ sse \in [Clients -> SUBSET Items]
  /\ savedRev \in 0..RevLimit
  /\ proposals \subseteq Proposal
  /\ lock \in Instances \cup {"none"}

Init ==
  /\ db = {} /\ dbVer = 0
  /\ cache = [i \in Instances |-> {}]
  /\ rdVer = [i \in Instances |-> -1]
  /\ mrg = [i \in Instances |-> {}]
  /\ job = [i \in Instances |-> "none"]
  /\ attempts = [i \in Instances |-> 0]
  /\ posted = {} /\ acked = {}
  /\ local = [c \in Clients |-> {}]
  /\ sse = [c \in Clients |-> {}]
  /\ drops = 0 /\ savedRev = 0
  /\ proposals = {} /\ proposed = 0
  /\ authored = {}
  /\ lock = "none"

Author(c) ==
  \E u \in Mine(c) \ authored :
    /\ authored' = authored \cup {u}
    /\ local' = [local EXCEPT ![c] = @ \cup {u}]
    /\ posted' = posted \cup {u}
    /\ UNCHANGED <<lock, db, dbVer, cache, rdVer, mrg, job, attempts, acked,
                   sse, drops, savedRev, proposals, proposed>>

AgentWrite ==
  /\ "ua" \notin authored
  /\ authored' = authored \cup {"ua"}
  /\ posted' = posted \cup {"ua"}
  /\ UNCHANGED <<lock, db, dbVer, cache, rdVer, mrg, job, attempts, acked,
                 local, sse, drops, savedRev, proposals, proposed>>

Start(i, u) ==
  /\ job[i] = "none" /\ u \in posted
  /\ job' = [job EXCEPT ![i] = u]
  /\ attempts' = [attempts EXCEPT ![i] = 0]
  /\ UNCHANGED <<lock, db, dbVer, cache, rdVer, mrg, posted, acked, local,
                 sse, drops, savedRev, proposals, proposed, authored>>

StartAny(i) == \E u \in Updates : Start(i, u)

Read(i) ==
  /\ job[i] # "none" /\ rdVer[i] = -1
  /\ IF dbVer > 0 THEN lock = "none" /\ lock' = i ELSE lock' = lock
  /\ rdVer' = [rdVer EXCEPT ![i] = dbVer]
  /\ mrg' = [mrg EXCEPT ![i] = db \cup {job[i]}]
  /\ acked' = IF Mutation = "ackBeforePersist" THEN acked \cup {job[i]} ELSE acked
  /\ UNCHANGED <<db, dbVer, cache, job, attempts, posted, local, sse, drops,
                 savedRev, proposals, proposed, authored>>

Emit(delta) == sse' = [c \in Clients |-> sse[c] \cup delta]

Save(i) ==
  /\ job[i] # "none" /\ rdVer[i] # -1
  /\ IF dbVer = rdVer[i] \/ Mutation = "blindSave"
     THEN /\ db' = mrg[i]
          /\ dbVer' = dbVer + 1
          /\ cache' = [cache EXCEPT ![i] = mrg[i]]
          /\ acked' = acked \cup {job[i]}
          /\ posted' = posted \ {job[i]}
          /\ Emit(mrg[i] \ db)
          /\ job' = [job EXCEPT ![i] = "none"]
          /\ rdVer' = [rdVer EXCEPT ![i] = -1]
          /\ attempts' = attempts
     ELSE /\ attempts' = [attempts EXCEPT ![i] = @ + 1]
          /\ rdVer' = [rdVer EXCEPT ![i] = -1]
          /\ job' = [job EXCEPT ![i] = IF attempts[i] + 1 >= MaxAttempts THEN "none" ELSE @]
          /\ UNCHANGED <<db, dbVer, cache, acked, posted, sse>>
  /\ lock' = IF lock = i THEN "none" ELSE lock
  /\ UNCHANGED <<mrg, local, drops, savedRev, proposals, proposed, authored>>

Deliver(c, x) ==
  /\ x \in sse[c]
  /\ local' = [local EXCEPT ![c] = @ \cup {x}]
  /\ \/ sse' = [sse EXCEPT ![c] = @ \ {x}]
     \/ sse' = sse
  /\ UNCHANGED <<lock, db, dbVer, cache, rdVer, mrg, job, attempts, posted,
                 acked, drops, savedRev, proposals, proposed, authored>>

Drop(c, x) ==
  /\ x \in sse[c] /\ drops < MaxDrops
  /\ sse' = [sse EXCEPT ![c] = @ \ {x}]
  /\ drops' = drops + 1
  /\ UNCHANGED <<lock, db, dbVer, cache, rdVer, mrg, job, attempts, posted,
                 acked, local, savedRev, proposals, proposed, authored>>

CatchUp(c) ==
  /\ (local[c] # local[c] \cup db \/ sse[c] # {})
  /\ local' = [local EXCEPT ![c] = @ \cup db]
  /\ sse' = [sse EXCEPT ![c] = {}]
  /\ UNCHANGED <<lock, db, dbVer, cache, rdVer, mrg, job, attempts, posted,
                 acked, drops, savedRev, proposals, proposed, authored>>

SaveBody ==
  /\ savedRev < RevLimit
  /\ savedRev' = savedRev + 1
  /\ UNCHANGED <<lock, db, dbVer, cache, rdVer, mrg, job, attempts, posted,
                 acked, local, sse, drops, proposals, proposed, authored>>

Propose(c) ==
  /\ savedRev >= 1 /\ proposed < MaxProposals
  /\ proposals' = proposals \cup {[c |-> c, P |-> local[c], r |-> savedRev]}
  /\ proposed' = proposed + 1
  /\ UNCHANGED <<lock, db, dbVer, cache, rdVer, mrg, job, attempts, posted,
                 acked, local, sse, drops, savedRev, authored>>

Adopt(p) ==
  /\ p \in proposals
  /\ proposals' = proposals \ {p}
  /\ LET already == RevItem(p.r) \in db
         rebase == Mutation # "noRebaseGuard"
                   /\ (RevOf(db) # RevOf(p.P) \/ ~(db \subseteq p.P))
         stale == p.r # savedRev
         adopted == p.P \cup {RevItem(p.r)}
         commit == ~already /\ ~rebase /\ ~stale
         newDb == IF commit THEN adopted ELSE db
     IN /\ db' = newDb
        /\ dbVer' = IF commit THEN dbVer + 1 ELSE dbVer
        /\ sse' = [c \in Clients |-> sse[c] \cup (newDb \ db)]
        /\ local' = [local EXCEPT ![p.c] = @ \cup newDb]
  /\ UNCHANGED <<lock, cache, rdVer, mrg, job, attempts, posted, acked,
                 drops, savedRev, proposed, authored>>

Next ==
  \/ \E c \in Clients : Author(c) \/ CatchUp(c) \/ Propose(c)
  \/ AgentWrite
  \/ \E i \in Instances : StartAny(i) \/ Read(i) \/ Save(i)
  \/ \E c \in Clients, x \in Items : Deliver(c, x) \/ Drop(c, x)
  \/ SaveBody
  \/ \E p \in proposals : Adopt(p)

Fair ==
  /\ \A i \in Instances :
       WF_vars(StartAny(i)) /\ WF_vars(Read(i)) /\ WF_vars(Save(i))
  /\ \A c \in Clients : WF_vars(CatchUp(c)) /\ WF_vars(Author(c))
  /\ WF_vars(AgentWrite) /\ WF_vars(SaveBody)
  /\ \A c \in Clients, x \in Items : WF_vars(Deliver(c, x))

Spec == Init /\ [][Next]_vars /\ Fair

NoLostAckedWrite == acked \subseteq db

MonotonicRevision ==
  [][dbVer' >= dbVer /\ RevOf(db') >= RevOf(db)]_vars

NoStaleSnapshotOverwrite ==
  /\ [][db \subseteq db']_vars
  /\ RevOf(db) <= savedRev

Converged == \A c \in Clients : local[c] = db

EventualConvergence == <>[]Converged

StateInvariants == TypeOK /\ NoLostAckedWrite /\ RevOf(db) <= savedRev
====
