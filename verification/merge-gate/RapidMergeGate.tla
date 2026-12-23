---- MODULE RapidMergeGate ----
\* Exact-head release merge gate.
\*   .github/workflows/auto-merge-version-packages.yml: pinned head_sha, wait,
\*     verify, pin recheck, `gh pr merge --admin --match-head-commit`
\*   scripts/release-required-checks.ts: waitForRequiredChecks,
\*     evaluateRequiredChecks, evaluateExactReleaseHead
\* Two gate runs may race on the same PR. The merge is an admin merge, so
\* GitHub's branch protection does not re-check anything: the gate's own reads
\* and --match-head-commit are the only protection.
EXTENDS Integers, FiniteSets

CONSTANTS Required, MaxPushes, MaxReruns, Mutation

Heads == {"h1", "h2"}
Gates == {"g1", "g2"}
Pinned == "h1"
CheckStates == {"none", "pending", "pass", "fail"}

VARIABLES head, chk, pc, seen, verifiedHead, prOpen, merges, mergedHead,
          mergedChk, receipt, pushes, reruns

vars == <<head, chk, pc, seen, verifiedHead, prOpen, merges, mergedHead,
          mergedChk, receipt, pushes, reruns>>

NotYet == IF Mutation = "zeroCiIsPass" THEN {"pending"} ELSE {"none", "pending"}

Eval(h) ==
  IF Required = {} THEN "failed"
  ELSE IF \E x \in Required : chk[h][x] = "fail" THEN "failed"
  ELSE IF \E x \in Required : chk[h][x] \in NotYet THEN "pending"
  ELSE "passed"

TypeOK ==
  /\ head \in Heads
  /\ chk \in [Heads -> [Required -> CheckStates]]
  /\ pc \in [Gates -> {"init", "pinned", "waited", "verified", "pinned2", "merged", "aborted"}]
  /\ prOpen \in BOOLEAN /\ merges \in Nat

Init ==
  /\ head = Pinned
  /\ chk = [h \in Heads |-> [x \in Required |-> "none"]]
  /\ pc = [g \in Gates |-> "init"]
  /\ seen = [g \in Gates |-> "none"]
  /\ verifiedHead = [g \in Gates |-> "none"]
  /\ prOpen = TRUE /\ merges = 0 /\ mergedHead = "none"
  /\ mergedChk = [x \in Required |-> "none"]
  /\ receipt = "none" /\ pushes = 0 /\ reruns = 0

CiReport(h, x) ==
  /\ chk[h][x] = "none"
  /\ chk' = [chk EXCEPT ![h][x] = "pending"]
  /\ UNCHANGED <<head, pc, seen, verifiedHead, prOpen, merges, mergedHead,
                 mergedChk, receipt, pushes, reruns>>

CiFinish(h, x) ==
  /\ chk[h][x] = "pending"
  /\ \/ chk' = [chk EXCEPT ![h][x] = "pass"]
     \/ chk' = [chk EXCEPT ![h][x] = "fail"]
  /\ UNCHANGED <<head, pc, seen, verifiedHead, prOpen, merges, mergedHead,
                 mergedChk, receipt, pushes, reruns>>

CiRerun(h, x) ==
  /\ reruns < MaxReruns /\ chk[h][x] \in {"pass", "fail"}
  /\ chk' = [chk EXCEPT ![h][x] = "pending"]
  /\ reruns' = reruns + 1
  /\ UNCHANGED <<head, pc, seen, verifiedHead, prOpen, merges, mergedHead,
                 mergedChk, receipt, pushes>>

Push ==
  /\ pushes < MaxPushes /\ prOpen
  /\ head' = IF head = "h1" THEN "h2" ELSE "h1"
  /\ pushes' = pushes + 1
  /\ UNCHANGED <<chk, pc, seen, verifiedHead, prOpen, merges, mergedHead,
                 mergedChk, receipt, reruns>>

Pin(g) ==
  /\ pc[g] = "init"
  /\ pc' = [pc EXCEPT ![g] = IF head = Pinned THEN "pinned" ELSE "aborted"]
  /\ UNCHANGED <<head, chk, seen, verifiedHead, prOpen, merges, mergedHead,
                 mergedChk, receipt, pushes, reruns>>

ReadStatuses(g) ==
  /\ pc[g] \in {"pinned", "waited"}
  /\ seen' = [seen EXCEPT ![g] = Eval(head)]
  /\ UNCHANGED <<head, chk, pc, verifiedHead, prOpen, merges, mergedHead,
                 mergedChk, receipt, pushes, reruns>>

ReadExact(g) ==
  /\ pc[g] \in {"pinned", "waited"} /\ seen[g] = "passed"
  /\ LET exact == Eval(Pinned)
     IN /\ pc' = [pc EXCEPT ![g] =
              IF exact = "passed" THEN (IF pc[g] = "pinned" THEN "waited" ELSE "verified")
              ELSE IF exact = "failed" THEN "aborted" ELSE pc[g]]
        /\ verifiedHead' = [verifiedHead EXCEPT ![g] =
              IF exact = "passed" THEN Pinned ELSE @]
  /\ seen' = [seen EXCEPT ![g] = "none"]
  /\ UNCHANGED <<head, chk, prOpen, merges, mergedHead, mergedChk, receipt,
                 pushes, reruns>>

Pin2(g) ==
  /\ pc[g] = "verified"
  /\ pc' = [pc EXCEPT ![g] = IF head = Pinned THEN "pinned2" ELSE "aborted"]
  /\ UNCHANGED <<head, chk, seen, verifiedHead, prOpen, merges, mergedHead,
                 mergedChk, receipt, pushes, reruns>>

SkipChecks(g) ==
  /\ Mutation = "shipNow" /\ pc[g] = "init"
  /\ pc' = [pc EXCEPT ![g] = "pinned2"]
  /\ verifiedHead' = [verifiedHead EXCEPT ![g] = Pinned]
  /\ UNCHANGED <<head, chk, seen, prOpen, merges, mergedHead, mergedChk,
                 receipt, pushes, reruns>>

Merge(g) ==
  /\ pc[g] = "pinned2"
  /\ IF (prOpen \/ Mutation = "noOpenGuard")
        /\ (head = Pinned \/ Mutation = "noMatchHead")
     THEN /\ prOpen' = FALSE
          /\ merges' = merges + 1
          /\ mergedHead' = head
          /\ mergedChk' = chk[head]
          /\ receipt' = head
          /\ pc' = [pc EXCEPT ![g] = "merged"]
     ELSE /\ pc' = [pc EXCEPT ![g] = "aborted"]
          /\ UNCHANGED <<prOpen, merges, mergedHead, mergedChk, receipt>>
  /\ UNCHANGED <<head, chk, seen, verifiedHead, pushes, reruns>>

Next ==
  \/ \E h \in Heads, x \in Required : CiReport(h, x) \/ CiFinish(h, x) \/ CiRerun(h, x)
  \/ Push
  \/ \E g \in Gates :
       Pin(g) \/ ReadStatuses(g) \/ ReadExact(g) \/ Pin2(g) \/ SkipChecks(g) \/ Merge(g)

Spec == Init /\ [][Next]_vars

MergedAny == merges > 0

NeverMergeUncheckedHead ==
  MergedAny => (mergedHead = Pinned /\ \E g \in Gates : verifiedHead[g] = mergedHead)

NeverMergeZeroCi ==
  MergedAny => (Required # {} /\ \A x \in Required : mergedChk[x] # "none")

NeverMergeRedRequiredCheck ==
  MergedAny => \A x \in Required : mergedChk[x] # "fail"

NeverMergeUnfinishedCheck ==
  MergedAny => \A x \in Required : mergedChk[x] = "pass"

NoDuplicateMerge == merges <= 1

ReceiptMatchesPinned == MergedAny => receipt = Pinned
====
