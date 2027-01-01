#!/usr/bin/env node

import { readdirSync, statSync, createReadStream } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";

const FOLLOWUP_ACTION = String.raw`(?:check(?:ed)?(?:\s+(?:back|whether|if))?|re-?check(?:ed)?|follow(?:ed)?[ -]+up(?:\s+(?:on|with))?|re-?read|revisit|re-?triage|disposition)`;
const FOLLOWUP_TARGET = String.raw`(?:clarification|unanswered\s+feedback|follow[ -]?up|reporter|repl(?:y|ies|ied)|response|thread)`;
const MISSED_FOLLOWUP_CONTEXT = String.raw`(?:miss(?:ed|ing)|prior|previous(?:ly)?|unanswered|pending|no\s+(?:reply|response)|still\s+(?:waiting|unanswered|no\s+(?:reply|response))|waiting\s+for|asked\s+for|requested\s+(?:a\s+)?clarification|reporter\s+(?:hasn['’]t|didn['’]t|never)\s+(?:repl(?:y|ied|ies)|respond))`;
const FEEDBACK_CORRECTION_GUARDS = String.raw`(?=[^.!?]{0,140}\b${FOLLOWUP_ACTION}\b)(?=[^.!?]{0,140}\b${FOLLOWUP_TARGET}\b)(?=[^.!?]{0,140}\b${MISSED_FOLLOWUP_CONTEXT}\b)[^.!?]{0,180}`;

const UNANSWERED_FEEDBACK_FOLLOWUP_RE = new RegExp(
  [
    String.raw`\b(?:did|have)\s+(?:you|we)\s+check\s+(?:whether|if)\s+the\s+reporter\s+(?:repl(?:y|ies|ied)|respond(?:ed|s)?)\s+to\s+the\s+clarification\b`,
    String.raw`\b(?:did|have)\s+(?:you|we)\b${FEEDBACK_CORRECTION_GUARDS}`,
    String.raw`\b(?:you|we)\s+(?:still\s+)?(?:haven['’]t|didn['’]t|never)\b${FEEDBACK_CORRECTION_GUARDS}`,
    String.raw`\b(?:why|how\s+come)\b[^.!?]{0,80}\b(?:didn['’]t|haven['’]t|never|still|not)\b${FEEDBACK_CORRECTION_GUARDS}`,
    String.raw`\b(?:please|can you|make sure|be sure)\b${FEEDBACK_CORRECTION_GUARDS}`,
  ].join("|"),
  "i",
);

const FEEDBACK_REGEX_CASES = [
  [true, "Did you recheck the unanswered feedback?"],
  [true, "Did you check whether the reporter replied to the clarification?"],
  [true, "Have you followed up on the clarification after the prior request?"],
  [true, "Why haven't you re-read the thread after the missed reporter reply?"],
  [true, "Please re-triage the pending clarification; no response arrived."],
  [false, "Have you checked back with the reporter about the thread?"],
  [false, "Please re-triage this clarification."],
  [false, "Nobody has responded."],
  [false, "Can you re-read the thread after the deploy?"],
  [false, "Did you re-triage this clarification again?"],
  [false, "Answered clarification from yesterday."],
  [false, "Follow-up pass complete."],
  [false, "eyes-only thread"],
];

const RESOURCE_CLEANUP_TARGET = String.raw`(?:tabs?|browsers?|processes|servers?|node(?:\.js)?|watchers?|repls?)`;
const RESOURCE_CLEANUP_FAILURE = String.raw`(?:fail(?:ed)? to (?:close|stop)|(?:don['’]?t|do not|didn['’]?t|did not|can['’]?t|cannot|never|not) (?:close|stop|shut down|closing|stopping)|orphan(?:ed|ing)?|(?:left|leave|leaving)[^.!?\n]{0,50}(?:open|running|unclosed))`;
const RESOURCE_CLEANUP_RE = new RegExp(
  String.raw`\b(?:agents?|claude(?: code)?|codex)\b[^.!?\n]{0,200}(?:\b${RESOURCE_CLEANUP_TARGET}\b[^.!?\n]{0,160}\b${RESOURCE_CLEANUP_FAILURE}\b|\b${RESOURCE_CLEANUP_FAILURE}\b[^.!?\n]{0,160}\b${RESOURCE_CLEANUP_TARGET}\b)|\b${RESOURCE_CLEANUP_TARGET}\b[^.!?\n]{0,80}\b(?:left open|left running|not closed|not stopped|orphaned)\b`,
  "i",
);
const SLOW_EDITOR_RUNTIME_RE =
  /\b(?:zoom(?:ing)?|pan(?:ning)?|drag(?:ging)?|select(?:ing|ion)?|typing|text edits?|canvas|editor|frames?|screens?|scroll(?:ing)?|interactions?)\b[^.!?]{0,80}\b(?:laggy|lags|janky|jank|stutter(?:s|ing)?|sluggish|so slow|super slow|really slow|terrible|not (?:snappy|smooth)|keeps? (?:on )?(?:rebuilding|refreshing|flashing))\b|\b(?:refresh|rebuild|flash)\w*\b[^.!?]{0,40}\bkeeps? (?:on )?happening\b|\b(?:memory|heap)\b[^.!?]{0,60}\b(?:too much|too high|leak(?:s|ing)?|keeps? growing|\d+(?:\.\d+)?\s*GB)\b/i;
const SLOW_EDITOR_RUNTIME_REGEX_CASES = [
  [true, "the zoom is terrible, super slow on this file"],
  [true, "these frames keep on rebuilding themselves"],
  [true, "the refreshses still keep on happening tho"],
  [true, "memory is too much, the main heap is at 2.3 GB"],
  [true, "selecting a layer feels laggy on big files"],
  [false, "the CI run is super slow today"],
  [false, "add it to memory so you remember next time"],
  [false, "the list query is so slow in production"],
];
const SNAPSHOT_DIFF_REVIEW_RE =
  /\b(?:snapshot output|inline snapshots?)\b[^.!?\n]{0,100}\b(?:for reading|readable|reviewers? read|diff)\b|\breviewers?\b[^.!?\n]{0,80}\b(?:read|review)\b[^.!?\n]{0,80}\bsnapshot(?: output)?\b[^.!?\n]{0,80}\bdiff\b/i;
const SNAPSHOT_DIFF_REVIEW_REGEX_CASES = [
  [true, "Snapshot output is for reading; reviewers read its diff."],
  [
    true,
    "Keep inline snapshots readable so reviewers can read the behavior diff.",
  ],
  [false, "Vitest writes an inline snapshot for this test."],
  [false, "The generated snapshot file changed."],
];
const AUTH_PAGE_BACKGROUND_REGRESSION_RE =
  /\b(?:signup|sign[ -]?in|auth(?:entication)?|homepage|home page)\b[^.!?\n]{0,200}\b(?:wave|background|graphic|welcome|webgl)\b[^.!?\n]{0,100}\b(?:again|over and over|revert\w*|wrong|missing|flash|not|should always|never)\b|\b(?:welcome|fallback|graphic)\b[^.!?\n]{0,100}\b(?:flash|revert\w*|wrong|missing|not)\b[^.!?\n]{0,100}\b(?:signup|sign[ -]?in|auth(?:entication)?|homepage|home page)\b/i;
const AUTH_PAGE_BACKGROUND_REGRESSION_CASES = [
  [true, "Signup pages should always show the WebGL wave, not this graphic."],
  [true, "The wrong sign-in background has come back again."],
  [true, "Why does the Welcome fallback flash on the sign-in page?"],
  [false, "The sign-in page uses the shared wave background."],
  [false, "The homepage hero uses a WebGL wave."],
];
const RESOURCE_CLEANUP_REGEX_CASES = [
  [
    true,
    "Agents constantly spawn browser tabs and don't close them when done, then spawn node processes and don't stop them.",
  ],
  [true, "Agents fail to close browser tabs after the task."],
  [true, "The Node process was left running."],
  [false, "Agents spawn browser tabs for a quick check."],
  [false, "Agents are leaving browser tabs for the next session."],
  [false, "Open a browser tab for a quick check."],
];
const MOUNTED_NAVIGATION_PATH_REGEX_CASES = [
  [
    true,
    "The path-only /chat/thread-one command was incorrectly stripped to /thread-one under the /chat mount.",
  ],
  [
    true,
    "Don't strip the mount prefix from a path-only local navigation command.",
  ],
  [
    true,
    "Keep navigation.path router-local and put the mounted URL in publicPath.",
  ],
  [false, "The app is mounted under /chat."],
  [false, "Navigate to the new chat thread."],
  [false, "The public URL for the share page is /chat/share/abc."],
];
const MOUNTED_NAVIGATION_PATH_RE =
  /\b(?:path[- ]only|navigation\.path)\b[^.!?\n]{0,140}\b(?:strip(?:ped|ping)?|normaliz(?:e|ed|ing)|rewrit(?:e|es|ten|ing)|infer(?:red|ring)?|treat(?:ed|ing)?)\b[^.!?\n]{0,120}\b(?:mount|prefix|public|local)\b|\b(?:mount|prefix|public)\b[^.!?\n]{0,100}\b(?:path[- ]only|navigation\.path)\b[^.!?\n]{0,120}\b(?:strip(?:ped|ping)?|normaliz(?:e|ed|ing)|rewrit(?:e|s|ten|ing)|infer(?:red|ring)?|treat(?:ed|ing)?)\b|\b(?:keep|use)\s+(?:`?navigation\.path`?\s+)?router[- ]local\b[^.!?\n]{0,100}\bpublicPath\b|\b(?:don['’]?t|do not|never|must not)\s+strip\b[^.!?\n]{0,100}\b(?:mount|prefix)\b[^.!?\n]{0,60}\bpath[- ]only\b/i;

const SHIPPING_CHURN_RE =
  /\b(?:don['’]?t|do not|stop)\b(?!\s+(?:forget|remember)\b)(?=[^.!?\n]{0,220}\b(?:(?:routin\w*|generic|maintenance|chore|repeated|again|100\s+times|clean|behind|timer)\b|unless[^.!?\n]{0,60}\b(?:conflict\w*|necessary|routin\w*|chore|clear)\b))[^.!?\n]{0,220}\b(?:merg(?:e|ed|es|ing)\s+(?:the\s+)?`?(?:origin\/)?main`?|chore(?:\s+|[- :])?\s*(?:publish\s+branch\s+work\s+)?commits?|ship:push|(?:generic|routine|maintenance|unnecessary)\s+(?:ship|publish)?\s*(?:commits?|changes?)|(?:ship|publish)\s+(?:(?:a|the|generic|routine|maintenance)\s+)?(?:commits?|changes?)|(?:push|commit)(?:ting|ing)?\s+(?:up\s+)?(?:(?:generic|routine|maintenance|unnecessary)\s+)?(?:commits?|changes?)|(?:updat(?:e|ing|ed)|sync(?:e|ing)|refresh(?:e|ing))\b[^.!?\n]{0,80}\b(?:from|with|against)\s+`?(?:origin\/)?main`?)\b|\bonly\s+(?:push(?:\s+up)?|merg(?:e|ed|es|ing)\s+(?:the\s+)?`?(?:origin\/)?main`?)\b[^.!?\n]{0,220}\b(?:CI\s+errors?|PR\s+feedback|merge\s+conflicts?|clear\s+(?:CI|merge)|prevent(?:s|ing)?\s+merge)\b/i;

const UNAUTHORIZED_PR_PUSH_RE =
  /\b(?:never|stop|don['’]?t|do not|must not|should not|shouldn['’]?t)\b(?!\s+(?:\w+\s+){0,3}forget\b(?![^.!?\n]{0,100}\b(?:not|never|avoid|refrain|stop|prohibit|prevent|do not|don['’]?t|must not|mustn['’]?t|should not|shouldn['’]?t|cannot|can['’]?t)\b))[^.!?\n]{0,100}\bpush(?:ed|ing)?\b[^.!?\n]{0,100}\b(?:someone\s+else(?:['’]s)?|another\s+person(?:['’]s)?|my|our|external|third[- ]party)\b[^.!?\n]{0,60}\b(?:PRs?|pull requests?)\b|\b(?:never|stop|don['’]?t|do not|must not|should not|shouldn['’]?t)\b(?!\s+(?:\w+\s+){0,3}forget\b(?![^.!?\n]{0,100}\b(?:not|never|avoid|refrain|stop|prohibit|prevent|do not|don['’]?t|must not|mustn['’]?t|should not|shouldn['’]?t|cannot|can['’]?t)\b))[^.!?\n]{0,100}\bpush(?:ed|ing)?\b[^.!?\n]{0,100}\b(?:PRs?|pull requests?)\b[^.!?\n]{0,60}\b(?:(?:I|we)(?:['’]ve| have)?\s+(?:(?:don['’]?t|do not|must not)\s+)?(?:own|opened|created|authored)|you\s+(?:don['’]?t|do not|must not)\s+own|(?:(?:is|are)(?:n['’]?t|\s+not)|not)\s+yours?|unless\s+you\s+(?:(?:don['’]?t|do not|must not)\s+)?own|(?:that\s+)?(?:don['’]?t|do not|doesn['’]?t|does not)\s+belong\s+to\s+you)\b|\bpush(?:ed|ing)\b[^.!?\n]{0,100}\b(?:someone\s+else(?:['’]s)?|another\s+person(?:['’]s)?|my|our|external|third[- ]party)\b[^.!?\n]{0,60}\b(?:PRs?|pull requests?)\b[^.!?\n]{0,100}\b(?:without|unless)\b[^.!?\n]{0,50}\b(?:explicit(?:ly)?|authori[sz]ation|permission|instruction|told|ask(?:ed|ing)?)\b|\bpush(?:ed|ing)\b[^.!?\n]{0,100}\b(?:PRs?|pull requests?)\b[^.!?\n]{0,100}\b(?:someone\s+else(?:['’]s)?|another\s+person(?:['’]s)?|(?:(?:I|we)(?:['’]ve| have)?\s+(?:(?:don['’]?t|do not|must not)\s+)?(?:own|opened|created|authored)|you\s+(?:don['’]?t|do not|must not)\s+own|(?:(?:is|are)(?:n['’]?t|\s+not)|not)\s+yours?|unless\s+you\s+(?:(?:don['’]?t|do not|must not)\s+)?own|(?:that\s+)?(?:don['’]?t|do not|doesn['’]?t|does not)\s+belong\s+to\s+you))\b[^.!?\n]{0,100}\b(?:without|unless)\b[^.!?\n]{0,50}\b(?:explicit(?:ly)?|authori[sz]ation|permission|instruction|told|ask(?:ed|ing)?)\b/i;

const AFFIRMATIVE_PR_PUSH_REMINDER_RE =
  /\b(?:never|must not|don['’]?t|do not)\b[^.!?\n]{0,100}\bforget\b(?![^.!?\n]{0,100}\b(?:not|never|avoid|refrain|stop|prohibit|prevent|do not|don['’]?t|must not|mustn['’]?t|should not|shouldn['’]?t|cannot|can['’]?t)\b)[^.!?\n]{0,100}\bpush(?:ed|ing)?\b/i;
const matchesUnauthorizedPrPush = (text) =>
  String(text)
    .split(/[.!?\n]+/)
    .some(
      (sentence) =>
        UNAUTHORIZED_PR_PUSH_RE.test(sentence) &&
        !AFFIRMATIVE_PR_PUSH_REMINDER_RE.test(sentence),
    );

const OWN_PR_REFERENCE = String.raw`(?:(?:my|our|your|yours)\s+own|own|my|our|your|yours)\s+(?:PRs?|pull requests?)`;
const OWN_PR_COMMENT_AUTHORIZATION_RE = new RegExp(
  String.raw`\b(?:don't|do not|doesn't|does not)\s+need\s+(?:any\s+)?(?:extra\s+)?(?:authorization|permission|approval)\b[^.!?\n]{0,90}\b${OWN_PR_REFERENCE}\b|\b${OWN_PR_REFERENCE}\b[^.!?\n]{0,90}\b(?:don't|do not|doesn't|does not)\s+need\s+(?:any\s+)?(?:extra\s+)?(?:authorization|permission|approval)\b|\bno\s+(?:extra\s+)?(?:authorization|permission|approval)(?:\s+is)?\s+needed\b[^.!?\n]{0,90}\b${OWN_PR_REFERENCE}\b|\b${OWN_PR_REFERENCE}\b[^.!?\n]{0,90}\b(?:authorization|permission|approval)\s+(?:isn't|is not)\s+needed\b`,
  "i",
);
const matchesOwnPrCommentAuthorization = (text) =>
  /\b(?:comments?|repl(?:y|ies)|respond|responses?)\b/i.test(text) &&
  OWN_PR_COMMENT_AUTHORIZATION_RE.test(text);

const BETA_PUBLISHER_OPERATION = String.raw`cancel(?:l?ed|l?ing|l?ations?)?|re-?dispatch(?:ed|ing)?|pin(?:ned|ning)?`;
const BETA_PUBLISHER_RUN_INTERFERENCE_RE = new RegExp(
  [
    String.raw`\b(?:don['’]?t|do not|never|stop)\b[^.!?;\n]{0,140}\b(?:${BETA_PUBLISHER_OPERATION})\b(?:(?:\s*,\s*(?:(?:and|or)\s+)?|\s+(?:and|or)\s+)\b(?:${BETA_PUBLISHER_OPERATION})\b){0,2}(?!(?:(?!\bbeta\s+publisher\b)[^.!?;\n]){0,120}\bbeta\s+production[\s-]+deploy\w*\b)(?:\s+(?:(?:the|a|an|duplicate|stale|queued|old|pending|obsolete|current|any|all|our|those|these))){0,3}\s+\bbeta\b[^.!?;\n]{0,60}\bpublisher\b`,
    String.raw`\b(?:don['’]?t|do not|never|stop)\b[^.!?;\n]{0,140}\b(?:${BETA_PUBLISHER_OPERATION})\b[^.!?;\n]{0,120}\b(?:including|and|or)\b[^.!?;\n]{0,60}\bbeta\b[^.!?;\n]{0,60}\bpublisher\b`,
    String.raw`\b(?:don['’]?t|do not|never|stop)\b[^.!?;\n]{0,100}\bbeta\b[^.!?;\n]{0,60}\bpublisher\b(?:\s+(?:runs?|jobs?))?(?:\s+(?:from\s+being|being|be|is|are)\s+\b(?:${BETA_PUBLISHER_OPERATION})\b|\s+(?:cancellations?|cancelations?|canceling|cancelling|re-?dispatching|pinning)\b)`,
  ].join("|"),
  "i",
);

const BETA_VERIFICATION_RE =
  /\b(?:tests?|testing|checks?|verify|verifying|smoke|e2e|end[- ]to[- ]end)\b/i;
const BETA_REPETITION_RE =
  /\b(?:every|each|all|routine|always|by default|repeatedly)\b/i;
const BETA_OVERUSE_RE =
  /\b(?:too many|too much|extensive|excessive|overkill|unnecessary|needlessly|not needed)\b/i;
const BETA_ROUTINE_CORRECTION_RE =
  /\bno need to\s+(?:test|check|verify|smoke|run)\b[^,;:\n]{0,12}\b(?:beta|staging)\b|\bno need for\b[^,;:\n]{0,12}\b(?:beta|staging|e2e|tests?|checks?)\b|\b(?:don['’]?t|do not)\s+need\b[^,;:\n]{0,16}\b(?:e2e|end[- ]to[- ]end|tests?|checks?)\b|\b(?:don['’]?t|do not)\s+(?:add|get|test|check|verify|run)\b[^,;:\n]{0,12}\b(?:beta|staging)\b|\bstop\s+(?:testing|checking|running)\b[^,;:\n]{0,20}\b(?:beta|staging)\b/i;
const BETA_ENDORSE_SKIP_RE =
  /\b(?:don['’]?t|do not)\s+(?:need\s+(?:to\s+)?)?(?:skip|stop|avoid|omit)\b|\bno need\s+to\s+(?:skip|stop|avoid|omit)\b/i;
const BETA_REFERENTIAL_RE = /\b(?:it|they|them|those|these|that|this)\b/i;
const BETA_PREDICATE_OVERUSE_RE =
  /\b(?:is|are|was|were)\s+(?:too many|too much|extensive|excessive|overkill|unnecessary|needlessly|not needed)\b/i;
const BETA_OVERVERIFICATION_RE = {
  test(text) {
    let previousBetaChecks = false;
    let previousBetaRoutine = false;
    for (const clause of text.split(
      /[.!?;:\n,]|\b(?:and|but|however|whereas|although)\b/i,
    )) {
      if (!clause.trim()) continue;

      if (
        previousBetaChecks &&
        ((BETA_REFERENTIAL_RE.test(clause) &&
          BETA_OVERUSE_RE.test(clause) &&
          (previousBetaRoutine || BETA_REPETITION_RE.test(clause))) ||
          (previousBetaRoutine && BETA_PREDICATE_OVERUSE_RE.test(clause)))
      ) {
        return true;
      }

      const betaIndex = clause.search(/\b(?:beta|staging)\b/i);
      if (betaIndex < 0) {
        previousBetaChecks = false;
        previousBetaRoutine = false;
        continue;
      }

      const context = clause.slice(Math.max(0, betaIndex - 35), betaIndex + 80);
      previousBetaChecks = BETA_VERIFICATION_RE.test(context);
      previousBetaRoutine =
        previousBetaChecks && BETA_REPETITION_RE.test(context);
      if (
        previousBetaRoutine &&
        (BETA_OVERUSE_RE.test(context) ||
          (BETA_ROUTINE_CORRECTION_RE.test(context) &&
            !BETA_ENDORSE_SKIP_RE.test(context))) &&
        !BETA_ENDORSE_SKIP_RE.test(context)
      ) {
        return true;
      }
    }
    return false;
  },
};

const BETA_OVERVERIFICATION_REGEX_CASES = [
  [true, "All threads are testing beta right now and it's extensive."],
  [true, "No need to test beta on every PR."],
  [true, "Beta tests on every PR are overkill."],
  [true, "Don't need an E2E check on every beta change."],
  [true, "Do not get a beta E2E check for every app."],
  [true, "Don't add beta E2E checks for every task."],
  [true, "Routine beta E2E for all apps is overkill."],
  [true, "All tasks get E2E on beta, and it's too much."],
  [true, "Don't test beta E2E on every small change."],
  [true, "Beta E2E runs on every PR. Running them on every PR is overkill."],
  [true, "All threads are testing beta right now, and it's extensive."],
  [true, "Beta checks happen on every PR, and they're excessive."],
  [true, "Beta checks happen on every PR and are excessive."],
  [false, "Don't skip beta E2E checks for every task."],
  [false, "You don't need to skip beta checks."],
  [false, "You don't need to skip beta checks on every PR."],
  [false, "You don't stop beta tests on every PR."],
  [false, "Don't stop testing beta on every PR."],
  [false, "Don't run production tests but always run beta E2E for every page."],
  [false, "Don't run production tests and always run beta E2E for every page."],
  [
    false,
    "No need to change deployment, but always run beta E2E for every page.",
  ],
  [
    false,
    "No need to change deployment and always run beta E2E for every page.",
  ],
  [false, "Beta E2E is required for every auth callback."],
  [false, "All beta E2E checks passed."],
  [false, "Production tests are unnecessary; the beta check passed."],
];

const WORKTREE_PERMISSION_CORRECTION_RE =
  /\b(?:stop|don't|do not|no need to|never)\b[^.!?\n]{0,100}\bask(?:ing)?\b[^.!?\n]{0,60}\b(?:permission|approval)s?\b[^.!?\n]{0,100}\bworktrees?\b|\b(?:stop|don't|do not|no need to|never)\b[^.!?\n]{0,100}\bask(?:ing)?\s+before\b[^.!?\n]{0,120}\bworktrees?\b|\b(?:stop|don't|do not|no need to|never)\b[^.!?\n]{0,100}\bask(?:ing)?\b[^.!?\n]{0,60}\b(?:whether|if)\b[^.!?\n]{0,40}\b(?:you|i|we)\s+(?:can|could|may)\b[^.!?\n]{0,100}\bworktrees?\b|\b(?:only|just)\s+ask\b[^.!?\n]{0,80}\b(?:permission|approval)s?\b[^.!?\n]{0,80}\b(?:outside|not in)\s+(?:a\s+)?worktrees?\b|\bno\s+(?:permissions?|approval)\s+(?:(?:are|is)\s+)?needed\b/i;
const WORKTREE_BRANCH_CONTEXT_RE =
  /\b(?:(?:creat(?:e|ing)|mak(?:e|ing)|switch(?:ing)?|mov(?:e|ing)|rotat(?:e|ing)|chang(?:e|ing))\s+(?:a\s+)?(?:new\s+)?branch(?:es)?|branch(?:es)?\s+(?:creation|changes?|movement|rotation|switch(?:es)?)|new\s+branches?|switch(?:ing)?\s+to\s+(?:a\s+)?task\s+branch(?:es)?)\b/i;
const WORKTREE_BRANCH_PERMISSION_RE = {
  test(text) {
    return text
      .split(/[.!?;\n]/)
      .some(
        (sentence) =>
          !/\bshared\s+checkout\b/i.test(sentence) &&
          /\bworktrees?\b/i.test(sentence) &&
          WORKTREE_PERMISSION_CORRECTION_RE.test(sentence) &&
          WORKTREE_BRANCH_CONTEXT_RE.test(sentence),
      );
  },
};
const WORKTREE_BRANCH_PERMISSION_REGEX_CASES = [
  [true, "Stop asking for permissions to create branches in worktrees."],
  [
    true,
    "Stop asking for permission for new branches in task-owned worktrees.",
  ],
  [true, "In a worktree, no permission is needed to switch to a task branch."],
  [
    true,
    "No permission is needed to create a branch in a task-owned worktree.",
  ],
  [true, "Stop asking before creating a branch in a task-owned worktree."],
  [true, "Stop asking permission to create a new branch in a task worktree."],
  [true, "Stop asking whether you can create a branch in a worktree."],
  [true, "Don't ask if I can make a new branch inside the worktree."],
  [true, "Don't ask for approval to make a new branch inside a worktree."],
  [
    true,
    "We should only ask permission for branch changes when not in a worktree.",
  ],
  [
    true,
    "No permissions are needed for changing branches in task-owned worktrees.",
  ],
  [true, "Only ask permission to create a new branch outside a worktree."],
  [
    false,
    "Do not ask permission to access production data from this worktree.",
  ],
  [false, "No approvals are needed for reading customer data in worktrees."],
  [
    false,
    "No permission is needed to open a production dashboard in this worktree.",
  ],
  [
    false,
    "Do not ask permission to access production in this worktree; the feature branch was created yesterday.",
  ],
  [
    false,
    "Stop asking whether you can access production data in this worktree. The feature branch was created yesterday.",
  ],
  [
    false,
    "Stop asking for permissions in worktrees. This is only to prevent shared branch issues.",
  ],
  [false, "Ask before changing branches in the shared checkout."],
  [
    false,
    "No permission is needed to create a new branch in a shared checkout.",
  ],
  [
    false,
    "No permission is needed to create a branch in a shared checkout worktree.",
  ],
  [false, "The worktree has a branch checked out."],
];
const BRANCH_SETUP_PROMPT_RE = new RegExp(
  [
    String.raw`\b(?:stop|don['’]?t|do not|no need to|never|why (?:did|do|are|were|was))\b[^.!?\n]{0,120}\b(?:ask\w*|prompt\w*|request\w*|confirmation|approval|permission)\b[^.!?\n]{0,100}\b(?:branch(?:es)?|worktrees?)\b`,
    String.raw`\bwhy (?:did|do|are|were|was)\b[^.!?\n]{0,100}\b(?:branch(?:es)?|worktrees?)\b[^.!?\n]{0,100}\b(?:require\w*|need\w*)\s+(?:(?:my|your)\s+)?(?:confirmation|approval|permission)\b`,
  ].join("|"),
  "i",
);
const BRANCH_WORKTREE_ASK_RE = {
  test(text) {
    return text
      .split(/[.!?;\n]/)
      .some(
        (sentence) =>
          BRANCH_SETUP_PROMPT_RE.test(sentence) &&
          !WORKTREE_BRANCH_PERMISSION_RE.test(sentence),
      );
  },
};
const BRANCH_WORKTREE_ASK_REGEX_CASES = [
  [true, "Never ask me to create a new branch inside the worktree."],
  [
    true,
    "I've had multiple threads ask for this to stop: never ask Codex to create a new branch anymore, especially in a worktree.",
  ],
  [
    true,
    "Why did you ask for a task worktree before shipping from my checkout again?",
  ],
  [true, "Stop asking whether you can create a new branch."],
  [true, "Stop prompting me before creating a task worktree."],
  [true, "Don't request confirmation before creating the shipping branch."],
  [true, "Why did creating a task worktree require my confirmation?"],
  [
    true,
    "Don't ask for approval to merge fresh origin/main into the clean PR branch during its authorized ship.",
  ],
  [
    true,
    "Why did you ask for permission to create a branch in the shared checkout?",
  ],
  [false, "Stop asking permission to create a branch in a task worktree."],
  [false, "Again, ask me before moving to a task branch."],
  [false, "Ask before changing branches in the shared checkout."],
  [false, "Never create a new branch in the shared checkout."],
  [false, "Please create a task branch for this feature."],
];
const BRANCH_MOVEMENT_CANDIDATE_RE =
  /\b(?:why did you (?:make|create|switch|check(?:\s+out)?|checkout|change|move)\b[^.!?\n]{0,100}\bbranch(?:es)?|you (?:made|created|switched|checked\s+out|checked-out|checkedout|changed|moved)\b[^.!?\n]{0,100}\bbranch(?:es)?)\b/i;
// A prompt correction does not prove that a branch moved.
const BRANCH_MOVES_RE = {
  test(text) {
    return text
      .split(/[.!?;\n]/)
      .some(
        (sentence) =>
          !BRANCH_SETUP_PROMPT_RE.test(sentence) &&
          BRANCH_MOVEMENT_CANDIDATE_RE.test(sentence),
      );
  },
};
const BRANCH_CLASSIFICATION_REGEX_CASES = [
  [false, true, "Never ask me to create a new branch inside the worktree."],
  [false, false, "Again, ask me before moving to a task branch."],
  [
    false,
    false,
    "Stop asking permission to create a branch in a task worktree.",
  ],
  [true, false, "Why did you create a new branch without asking?"],
  [false, true, "Why did creating a task worktree require my confirmation?"],
  [true, false, "You created a new branch in the shared checkout."],
  [true, false, "Why did you switch to a new branch?"],
  [true, false, "You switched to a different branch."],
  [true, false, "Why did you check out a task branch?"],
  [true, false, "You checked out a new branch after I asked you not to."],
  [false, false, "Did you switch to a new branch?"],
  [false, false, "Don't create a new branch in the shared checkout."],
  [false, false, "Never create a new branch in the shared checkout."],
];
// ponytail: count explicit "couldn't renew, so stopped" reports; broaden only from clear transcript examples.
const BABYSIT_LEASE_BLOCKS_WORK_RE = new RegExp(
  [
    String.raw`(?:^|[.!?\n])\s*(?!(?:if|when|unless|should|suppose|assuming)\b)(?![^.!?\n]{0,80}\b(?:hypothet\w*|examples?|illustrat\w*|fiction\w*)\b)[^.!?\n]{0,80}?\b(?:codex|agents?|sessions?|threads?|i|we|this\s+task|the\s+task)\b[^.!?\n]{0,80}\b(?:couldn['’]?t|could not|were unable to)\s+(?:get|acquire|renew)\b[^.!?\n]{0,50}\bleases?\b[^.!?\n]{0,40}\b(?:so|then|and then|therefore)\b\s+(?:would\s+)?(?:just\s+)?(?:(?:it|they|i|we|the\s+(?:session|task|thread|agent)|(?:session|task|thread|agent|codex))\s+)?stop\w*(?:\s+working)?\b(?![.!?]\s*(?:this|that|the above|the preceding|that sentence)\s+(?:is|was)\s+(?:(?:just|only|merely)\s+)?(?:an?\s+)?(?:illustrat\w*|hypothet\w*|fiction\w*|examples?)\b)(?=\s*(?:[.!?]|$))`,
    String.raw`(?:^|[.!?\n])\s*(?!(?:if|when|unless|should|suppose|assuming)\b)(?![^.!?\n]{0,80}\b(?:hypothet\w*|examples?|illustrat\w*|fiction\w*)\b)[^.!?\n]{0,80}?\bi\s+(?:(?:had|have) to\s+)?(?:tell|told|asked|reminded)\s+(?:at\s+)?(?:the\s+)?(?:threads?|sessions?|agents?)\s+(?:to\s+)?finish(?:ing)?\s+shipping\s+and\s+(?:to\s+)?(?:ignore|bypass)\s+(?:the\s+)?leases?(?:\s+stuff)?\b(?![.!?]\s*(?:this|that|it|the above|the preceding|that sentence)\s+(?:is|was)\s+(?:(?:just|only|merely)\s+)?(?:an?\s+)?(?:illustrat\w*|hypothet\w*|fiction\w*|examples?)\b)(?=\s*(?:[.!?]|$))`,
  ].join("|"),
  "i",
);

const STALE_PR_WATCHER_RE = new RegExp(
  [
    String.raw`\b(?:stop|remove|delete|pause|cancel|disable|turn off)\b[^.!?\n]{0,100}\b(?:ship[- ]watchdog|PR|pull request)\b[^.!?\n]{0,100}\b(?:monitor|watcher|babysitter|heartbeat)\b`,
    String.raw`\b(?:stop|remove|delete|pause|cancel|disable|turn off)\b[^.!?\n]{0,100}\b(?:monitor|watcher|babysitter|heartbeat)\b[^.!?\n]{0,100}\b(?:PR|pull request|ship[- ]watchdog)\b`,
    String.raw`\b(?:PR|pull request)\b[^.!?\n]{0,100}\b(?:merged|closed|complete|finished)\b[^.!?\n]{0,100}\b(?:monitor|watcher|babysitter|heartbeat|scheduled task)\b`,
    String.raw`\b(?:pointless|duplicate|stale|redundant)\b[^.!?\n]{0,80}\b(?:scheduled tasks?|monitors?|watchers?)\b[^.!?\n]{0,80}\b(?:repeat(?:ed)?|same thing|same status|again)\b`,
  ].join("|"),
  "i",
);

const SHIP_USER = String.raw`(?:i|we|(?:the\s+)?user)`;
const SHIP_OPT_OUT_TARGET = String.raw`(?:to\s+not\s+merge|not\s+to\s+merge|don['’]?t\s+merge(?:\s+(?:it|(?:the\s+)?(?:PR|pull request)(?:\s*#?\d+)?))?|do\s+not\s+merge(?:\s+(?:it|(?:the\s+)?(?:PR|pull request)(?:\s*#?\d+)?))?|leave\s+(?:(?:the\s+)?(?:PR|pull request)(?:\s*#?\d+)?|it)\s+(?:open|unmerged)|no[- ]merge|ship_mode\s*=\s*ready[- ]only|ready[- ]only(?:\s+(?:mode|shipment|endpoint))?)`;
const SHIP_AFFIRMATIVE_OPT_OUT_RE = new RegExp(
  String.raw`(?:\b${SHIP_USER}\s+(?:explicitly\s+)?(?:asked|told|said|requested)[^.!?\n]{0,100}\b${SHIP_OPT_OUT_TARGET}|\b${SHIP_USER}\s+(?:explicitly\s+)?(?:opted\s+out\s+of|declined)\s+(?:the\s+)?merg\w*|^\s*(?:please\s+)?(?:don['’]?t|do\s+not)\s+merge\s+.{0,40}\b(?:PR|pull request)\s*#?\d+|^\s*(?:please\s+)?keep\s+(?:the\s+)?(?:PR|pull request)\s*#?\d+\s+(?:open|unmerged))\b`,
  "i",
);
const SHIP_DIRECT_LEAVE_OPEN_RE =
  /^\s*(?:please\s+)?leave\s+(?:the\s+)?(?:PR|pull request)\s*#?\d+\s+(?:open|unmerged)\b/i;
const SHIP_FALSE_OPT_OUT_BEFORE_RE = new RegExp(
  String.raw`\b(?:i|we)\s+(?:didn['’]?t|did not|never)\s+(?:ask|tell|say|request)\b[^.!?\n]{0,100}\b${SHIP_OPT_OUT_TARGET}`,
  "i",
);
const SHIP_FALSE_OPT_OUT_AFTER_RE =
  /^(?:\s*[,;]?\s*(?:but|although|however|which)\s+)?(?:i|we)\s+(?:didn['’]?t|did not|never)(?:\s*$|\s*[.!?]\s*$|\s*[,;]\s*(?:because|since|as|i|we)\b)/i;
const SHIP_FALSE_OPT_OUT_CLAIM_RE =
  /\b(?:(?:that|this|it)\s+(?:is|was)\s+(?:false|wrong|untrue)|(?:i|we)\s+asked\s+for\s+(?:the\s+)?opposite)\b/i;
const SHIP_AGENT_ATTRIBUTED_OPT_OUT_RE = new RegExp(
  String.raw`\b(?:it|(?:the\s+)?(?:agent|assistant|model))\s+(?:(?:falsely|wrongly)\s+)?(?:claimed|thought|assumed|believed|asserted|reported|said)\s+(?:that\s+)?${SHIP_USER}\s+(?:(?:had|has)\s+)?(?:explicitly\s+)?(?:asked|told|said|requested)\b[^.!?\n]{0,100}\b${SHIP_OPT_OUT_TARGET}`,
  "i",
);
const SHIP_FALSE_OPT_OUT_FOLLOWUP_RE =
  /^\s*[,;]?\s*(?:(?:but|although|however|which)\s+)?(?:(?:i|we)\s+(?:didn['’]?t|did not|never)(?:\s+(?:ask|tell|say|request)\b|[.!?,;]?\s*$)|(?:i|we)\s+(?:never|didn['’]?t|did not)\s+(?:authoriz\w*|approv\w*)\s+(?:that|it)\b|(?:that|this|it)\s+(?:is|was)\s+(?:false|wrong|untrue)\b|(?:i|we)\s+(?:asked|told|requested)\s+(?:for\s+)?(?:the\s+)?opposite\b)/i;

const SHIP_STOPPED_BEFORE_MERGE_POSITIVE_RE = new RegExp(
  String.raw`(?:${[
    String.raw`\b(?:i|we)\b[^.!?\n]{0,30}\b(?:had|have)\s+to\s+tell\b[^.!?\n]{0,80}\b(?:the\s+)?(?:agent|you)\b[^.!?\n]{0,80}\b(?:keep|continue)\b[^.!?\n]{0,80}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,60}\b(?:running|active)\b`,
    String.raw`\b(?:i|we)\b[^.!?\n]{0,40}\b(?:asked|told|instructed|requested)\b[^.!?\n]{0,60}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,60}\bto\s+merge\b[^.!?\n]{0,60}\b(?:the\s+)?(?:PR|pull request)(?:\s*#?\d+)?\b[^.!?\n]{0,80}\bbut\b[^.!?\n]{0,80}\b(?:(?:it\s+)?(?:never\s+did|didn['’]?t\s+merge|did\s+not\s+merge|never\s+merged|didn['’]?t\s+finish|did\s+not\s+finish)|(?:(?:the\s+)?merge|it)\s+never\s+happened|never\s+happened)\b`,
    String.raw`(?:\/ship\b|\[\$ship\])[^.!?\n]{0,50}\b(?:stopp?ed|ended|quit|returned)\b[^.!?\n]{0,50}\bwithout\s+merg(?:e|ing)\b[^.!?\n]{0,40}\b(?:the\s+)?(?:PR|pull request)\s*#?\d+\b`,
    String.raw`\b(?:i|we)\b[^.!?\n]{0,40}\b(?:asked|told|instructed|requested)\b[^.!?\n]{0,60}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,60}\bto\s+merge\b[^.!?\n]{0,40}\b(?:PR|pull request)\s*#?\d+\b[^.!?\n]{0,80}\bbut\b[^.!?\n]{0,80}\b(?:merely|only|just)\b[^.!?\n]{0,80}\b(?:open(?:ed)?|creat(?:ed)?|return(?:ed)?|finish(?:ed)?|stopp?ed|quit)\b`,
    String.raw`\b(?:these are all|all these|all the)\s+(?:threads?|PRs?)\b[^.!?\n]{0,80}\b(?:i|we)\b[^.!?\n]{0,40}\b(?:told|asked|instructed)\b[^.!?\n]{0,60}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,100}\b(?:but|yet|still)\b[^.!?\n]{0,80}\b(?:i|we)\b[^.!?\n]{0,40}\b(?:have|had)\s+to\b[^.!?\n]{0,80}(?:\/|\[\$)?ship-watchdog\b`,
    String.raw`\b(?:i|we)\b[^.!?\n]{0,60}\b(?:have|had)\s+to\b[^.!?\n]{0,60}(?:\/|\[\$)?ship-watchdog\b[^.!?\n]{0,80}\b(?:because|since)\b[^.!?\n]{0,60}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,60}\b(?:stopp?ed|ended|quit|left)\b`,
    String.raw`\b(?:had|have)\s+to\s+remind\b[^.!?\n]{0,80}\b(?:the\s+)?(?:agent|you)\b[^.!?\n]{0,80}\b(?:keep|continue)\b[^.!?\n]{0,80}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,80}\b(?:until|through)\b[^.!?\n]{0,80}\b(?:merged|merge)\b`,
    String.raw`\b(?:the\s+)?(?:agent|you|they)\b[^.!?\n]{0,100}\b(?:stopp?ed|ended|quit|abandoned|returned|finished|completed)\b[^.!?\n]{0,80}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,80}\b(?:before|without|while|although|but|yet)\b[^.!?\n]{0,80}\b(?:the\s+)?(?:PR|pull request)\b[^.!?\n]{0,60}\b(?:merge|merged|open|unmerged)\b`,
    String.raw`(?:\/ship\b|\[\$ship\])[^.!?\n]{0,80}\b(?:stopp?ed|ended|quit|abandoned|returned|finished|completed)\b[^.!?\n]{0,80}\b(?:before|without|while|although|but|yet)\b[^.!?\n]{0,80}\b(?:the\s+)?(?:PR|pull request)\b[^.!?\n]{0,60}\b(?:merge|merged|open|unmerged)\b`,
    String.raw`\bwhy\s+did\b[^.!?\n]{0,80}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,60}\b(?:finish(?:ed)?|stopp?ed|ended|quit|abandoned)\b[^.!?\n]{0,80}\b(?:before|without)\b[^.!?\n]{0,60}\b(?:merg(?:e|ed|ing)|PR|pull request)\b`,
    String.raw`\b(?:the\s+)?(?:agent|you|they)\b[^.!?\n]{0,60}\b(?:reported|called|marked)\b[^.!?\n]{0,80}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,40}\b(?:complete|done|finished)\b[^.!?\n]{0,80}\b(?:but|yet|while)\b[^.!?\n]{0,80}\b(?:the\s+)?(?:PR|pull request)\b[^.!?\n]{0,40}\b(?:open|unmerged|not merged)\b`,
    String.raw`\b(?:the\s+)?(?:agent|you|they)\b[^.!?\n]{0,60}\b(?:stopp?ed|ended|quit|abandoned)\b[^.!?\n]{0,40}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,60}\b(?:with|while|although)\b[^.!?\n]{0,40}\b(?:the\s+)?(?:PR|pull request)\b[^.!?\n]{0,40}\b(?:unmerged|not merged|still open)\b`,
    String.raw`\b(?:they|you|agents?|the\s+agent)\b[^.!?\n]{0,60}\b(?:just\s+)?stop\b[^.!?\n]{0,80}\bafter\b[^.!?\n]{0,60}\b(?:opening|creating|pushing)\b[^.!?\n]{0,30}\b(?:the\s+)?(?:PR|pull request)\b[^.!?\n]{0,80}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,80}\b(?:until|through)\b[^.!?\n]{0,60}\b(?:merge|merged)\b`,
    String.raw`\b(?:i|we)\b[^.!?\n]{0,50}\b(?:already|again|repeatedly|multiple times|more than once)\b[^.!?\n]{0,100}\b(?:asked|told|reminded|said)\b[^.!?\n]{0,100}\b(?:don['’]?t|do not|never)\s+stop\b[^.!?\n]{0,60}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,80}\buntil\b[^.!?\n]{0,60}\b(?:the\s+)?(?:PR|pull request)\b[^.!?\n]{0,40}\bmerged\b`,
    String.raw`\b(?:i|we)\b[^.!?\n]{0,50}\b(?:told|asked|instructed)\b[^.!?\n]{0,80}(?:\/ship\b|\[\$ship\])[^.!?\n]{0,100}\b(?:but|yet|still)\b[^.!?\n]{0,100}\b(?:stopp?ed|ended|quit|abandoned|watchdog|babysit|left\s+(?:the\s+)?(?:PR|pull request)\s+open|unmerged)\b`,
  ].join("|")})`,
  "i",
);
const SHIP_STOPPED_BEFORE_MERGE_ALL_RE = new RegExp(
  SHIP_STOPPED_BEFORE_MERGE_POSITIVE_RE.source,
  "gi",
);

function sentenceBoundsAt(text, index) {
  const start =
    Math.max(
      text.lastIndexOf(".", index - 1),
      text.lastIndexOf("?", index - 1),
      text.lastIndexOf("!", index - 1),
      text.lastIndexOf("\n", index - 1),
    ) + 1;
  const end = [
    text.indexOf(".", index),
    text.indexOf("?", index),
    text.indexOf("!", index),
    text.indexOf("\n", index),
  ].filter((boundary) => boundary >= 0);
  return [start, end.length ? Math.min(...end) : text.length];
}

function prNumbers(text) {
  return new Set(
    [...text.matchAll(/\b(?:PR|pull request)\s*#?(\d+)\b/gi)].map(
      (match) => match[1],
    ),
  );
}

function prNumbersNearMatch(text, match) {
  const direct = prNumbers(match[0]);
  if (direct.size > 0) return direct;

  const start = match.index;
  const end = start + match[0].length;
  const references = [
    ...text.matchAll(/\b(?:PR|pull request)\s*#?(\d+)\b/gi),
  ].map((reference) => ({
    number: reference[1],
    distance:
      reference.index > end
        ? reference.index - end
        : start > reference.index + reference[0].length
          ? start - (reference.index + reference[0].length)
          : 0,
  }));
  const nearestDistance = Math.min(
    ...references.map(({ distance }) => distance),
  );
  return new Set(
    references
      .filter(({ distance }) => distance === nearestDistance && distance <= 100)
      .map(({ number }) => number),
  );
}

function sameShipment(leftPrs, rightPrs) {
  if (leftPrs.size === 0 || rightPrs.size === 0) {
    return leftPrs.size === 0 && rightPrs.size === 0;
  }
  return [...leftPrs].some((number) => rightPrs.has(number));
}

function shipStopPrNumbers(text, stopMatch) {
  const direct = prNumbers(stopMatch[0]);
  if (direct.size > 0) return direct;

  const stopEnd = stopMatch.index + stopMatch[0].length;
  const optOut = shipOptOutMatches(text)
    .map(({ match }) => match)
    .find((match) => match.index >= stopEnd);
  const stopContext = optOut === undefined ? text : text.slice(0, optOut.index);
  const beforeOptOut = prNumbersNearMatch(stopContext, stopMatch);
  if (beforeOptOut.size > 0 || optOut === undefined) return beforeOptOut;

  const afterOptOut = text.slice(optOut.index + optOut[0].length);
  return prNumbersNearMatch(afterOptOut, { 0: "", index: 0 });
}

function shipOptOutMatches(text, previousShipmentPrs = new Set()) {
  const matches = [
    ...text.matchAll(new RegExp(SHIP_AFFIRMATIVE_OPT_OUT_RE.source, "gi")),
    ...text.matchAll(new RegExp(SHIP_DIRECT_LEAVE_OPEN_RE.source, "gi")),
  ].sort((left, right) => left.index - right.index);
  return matches.map((match) => {
    const directPrs = prNumbers(match[0]);
    const afterOptOut = text.slice(match.index + match[0].length);
    const nearestPrs = prNumbersNearMatch(text, match);
    const correction = afterOptOut.match(
      /^\s*[,;—-]?\s*(?:no,\s*)?not\s+(?:the\s+)?(?:PR|pull request)\s*#?(\d+)\s*,?\s*(?:but|rather)\s+(?:the\s+)?(?:PR|pull request)\s*#?(\d+)\b/i,
    );
    const correctedPrs =
      correction && nearestPrs.has(correction[1])
        ? new Set([correction[2]])
        : undefined;
    const prs = correctedPrs ?? nearestPrs;
    const mentionsDifferentWork =
      /\b(?:separate|another|other|different)\s+(?:deploy(?:ment)?|PR|pull request|shipment|work|project)\b/i.test(
        match[0],
      ) ||
      /^\s+(?:(?:a|an|the)\s+)?(?:separate|another|other|different)\s+(?:deploy(?:ment)?|PR|pull request|shipment|work|project)\b/i.test(
        afterOptOut,
      ) ||
      /^\s+(?:for|to|about|regarding)\s+(?:(?:a|an|the)\s+)?(?:separate|another|other|different)\s+(?:deploy(?:ment)?|PR|pull request|shipment|work|project)\b/i.test(
        afterOptOut,
      );
    const refersBackToShipment =
      previousShipmentPrs.size === 1 &&
      directPrs.size === 0 &&
      correctedPrs === undefined &&
      !mentionsDifferentWork &&
      /(?:\bleave\s+it\s+(?:open|unmerged)\b|\b(?:don['’]?t|do not)\s+merge\s+it\b|\b(?:opted\s+out\s+of|declined)\s+(?:the\s+)?merg\w*)/i.test(
        match[0],
      );
    const attributedPrs =
      mentionsDifferentWork && directPrs.size === 0
        ? directPrs
        : refersBackToShipment
          ? previousShipmentPrs
          : prs;
    return {
      match,
      sentence: text,
      prs: attributedPrs,
    };
  });
}

function hasFalseOptOutDenial(optOut) {
  const { match: optOutMatch, sentence: optOutSentence } = optOut;
  if (SHIP_AGENT_ATTRIBUTED_OPT_OUT_RE.test(optOutSentence)) {
    return true;
  }

  const denials = [
    ...optOutSentence.matchAll(
      new RegExp(SHIP_FALSE_OPT_OUT_BEFORE_RE.source, "gi"),
    ),
  ];
  if (
    denials.some((denial) =>
      sameShipment(prNumbersNearMatch(optOutSentence, denial), optOut.prs),
    )
  ) {
    return true;
  }

  const denialTail = optOutSentence.slice(
    optOutMatch.index + optOutMatch[0].length,
  );
  const afterOptOut = optOut.afterSentence;
  const afterOptOutPrs = prNumbers(afterOptOut);
  return (
    SHIP_FALSE_OPT_OUT_AFTER_RE.test(denialTail) ||
    SHIP_FALSE_OPT_OUT_CLAIM_RE.test(denialTail) ||
    SHIP_FALSE_OPT_OUT_FOLLOWUP_RE.test(denialTail) ||
    ((sameShipment(afterOptOutPrs, optOut.prs) ||
      (afterOptOutPrs.size === 0 && optOut.prs.size === 1)) &&
      SHIP_FALSE_OPT_OUT_FOLLOWUP_RE.test(afterOptOut))
  );
}

function isShipStoppedBeforeMerge(text) {
  for (const match of text.matchAll(SHIP_STOPPED_BEFORE_MERGE_ALL_RE)) {
    const [start, end] = sentenceBoundsAt(text, match.index);
    const sentence = text.slice(start, end);
    const previousSentenceStart =
      start > 0 ? sentenceBoundsAt(text, start - 1)[0] : start;
    const previousSentence = text.slice(previousSentenceStart, start).trim();
    let nextStart = end < text.length ? end + 1 : end;
    while (/\s/.test(text[nextStart] ?? "")) nextStart++;
    const [nextSentenceStart, nextSentenceEnd] = sentenceBoundsAt(
      text,
      nextStart,
    );
    const nextSentence = text.slice(nextSentenceStart, nextSentenceEnd).trim();
    let followingStart =
      nextSentenceEnd < text.length ? nextSentenceEnd + 1 : nextSentenceEnd;
    while (/\s/.test(text[followingStart] ?? "")) followingStart++;
    const [, followingSentenceEnd] = sentenceBoundsAt(text, followingStart);
    const followingSentence = text
      .slice(followingStart, followingSentenceEnd)
      .trim();
    let fourthStart =
      followingSentenceEnd < text.length
        ? followingSentenceEnd + 1
        : followingSentenceEnd;
    while (/\s/.test(text[fourthStart] ?? "")) fourthStart++;
    const [, fourthSentenceEnd] = sentenceBoundsAt(text, fourthStart);
    const fourthSentence = text.slice(fourthStart, fourthSentenceEnd).trim();
    const stopMatch = {
      0: match[0],
      index: match.index - start,
    };
    const stopPrs = shipStopPrNumbers(sentence, stopMatch);

    const optOutMatch = [
      ...shipOptOutMatches(
        previousSentence,
        prNumbers(previousSentence).size === 0 ? stopPrs : new Set(),
      )
        .filter(
          (optOut) =>
            stopPrs.size > 0 &&
            optOut.prs.size > 0 &&
            sameShipment(stopPrs, optOut.prs),
        )
        .map((optOut) => ({ ...optOut, afterSentence: sentence })),
      ...shipOptOutMatches(sentence, stopPrs).map((optOut) => ({
        ...optOut,
        afterSentence: nextSentence,
      })),
      ...shipOptOutMatches(
        nextSentence,
        prNumbers(nextSentence).size === 0 ? stopPrs : new Set(),
      ).map((optOut) => ({ ...optOut, afterSentence: followingSentence })),
      ...shipOptOutMatches(followingSentence)
        .filter(
          (optOut) =>
            stopPrs.size > 0 &&
            optOut.prs.size > 0 &&
            sameShipment(stopPrs, optOut.prs),
        )
        .map((optOut) => ({ ...optOut, afterSentence: fourthSentence })),
    ].find((optOut) => sameShipment(stopPrs, optOut.prs));

    if (!optOutMatch) return true;
    if (hasFalseOptOutDenial(optOutMatch)) {
      return true;
    }
  }

  return false;
}

const SHIP_STOPPED_BEFORE_MERGE_RE = { test: isShipStoppedBeforeMerge };

const CREDENTIAL_NAMESPACE_SIGNAL = String.raw`(?:mismatched?[ -]pairs?|GOOGLE_SIGN_IN_[A-Z_]+)`;
const CREDENTIAL_CORRECTION_CONTEXT = String.raw`(?:wrong|incorrect|mistaken|mistake|not the (?:fix|pair)|changes? nothing|changed nothing|didn['’]?t (?:fix|change)|fixed the wrong|repair\w*|rotat\w*|regenerat\w*|replac\w*|don't|do not|stop|never|avoid)`;
const CREDENTIAL_NAMESPACE_RE = new RegExp(
  [
    String.raw`\b${CREDENTIAL_NAMESPACE_SIGNAL}\b[^.!?]{0,120}\b${CREDENTIAL_CORRECTION_CONTEXT}\b`,
    String.raw`\b${CREDENTIAL_CORRECTION_CONTEXT}\b[^.!?]{0,120}\b${CREDENTIAL_NAMESPACE_SIGNAL}\b`,
  ].join("|"),
  "i",
);

const CREDENTIAL_REGEX_CASES = [
  [
    true,
    "Do not rotate the key because the mismatched pairs identify different clients.",
  ],
  [
    true,
    "The GOOGLE_SIGN_IN_CLIENT_SECRET was repaired instead of the active provider pair.",
  ],
  [true, "The mismatched pair was the wrong fix and changed nothing."],
  [false, "Check mismatched pairs before changing credentials."],
  [false, "GOOGLE_SIGN_IN_CLIENT_ID identifies the sign-in client."],
  [false, "Mismatched pairs can be intentional on a host."],
];

const DESIGN_FEEDBACK_SCOPE_RE =
  /\b(?:design|visual|ui|ux)\b[^.!?\n]{0,80}\b(?:out of scope|not in scope|skip\w*|ignor\w*|rule|gate|blocked)\b|\b(?:out of scope|not in scope|skip\w*|ignor\w*|rule|gate|blocked)\b[^.!?\n]{0,80}\b(?:design|visual|ui|ux)\b/i;

const DESIGN_FEEDBACK_REGEX_CASES = [
  [true, "Remove that design rule. I want you fixing design things."],
  [true, "Why are these visual issues out of scope?"],
  [true, "Don't ignore the UI polish feedback."],
  [false, "Fix the Design gradient fill bug."],
  [false, "The design needs a little more contrast."],
];

// Complaints only: a request that names a style ("add a purple gradient",
// "use the default fonts") is not friction.
const GENERIC_VISUAL_DESIGN_RE =
  /\bai[- ]?slop\b|\b(?:looks?|feels?|looking)\s+(?:so\s+|too\s+|really\s+|very\s+|pretty\s+|kind of\s+)?(?:generic|bland|boring|templated|cookie[- ]cutter|ai[- ]generated)\b|\b(?:ui|design|styling|visuals?|look|palette|colou?rs?|theme|layout|page|screen|app|dashboard|landing page)\s+(?:is|are|looks?|feels?)\s+(?:still\s+)?(?:so\s+|too\s+|really\s+|very\s+|pretty\s+)?(?:generic|bland|boring|templated|cookie[- ]cutter)\b|\blooks? like (?:every|any) other (?:app|site|saas|dashboard|ai)\b|\b(?:looks?|feels?) like (?:a |an )?(?:generic |stock |default )?(?:template(?![- ]?(?:literal|string|tag|param|parameter|argument|type|engine|file|method|function))|ai (?:made|built|generated) it|it was ai[- ]generated)\b|\b(?:this|it)(?:[\'’]s| is)\s+(?:so|really|very)\s+(?:generic|bland|boring|templated)\b|\b(?:generic|bland|templated|cookie[- ]cutter)[- ]looking\b|\b(?:still|stuck (?:on|with))\s+(?:the\s+)?(?:inter\b|default (?:gr[ae]y|fonts?|palette|theme|shadcn)|gr[ae]y (?:palette|theme|placeholder))|\b(?:no more\s+|not another\s+|stop (?:using |with )?(?:the |a )?)purple gradients?\b|\bpurple gradients? again\b/i;

const GENERIC_VISUAL_DESIGN_REGEX_CASES = [
  [true, "This looks so generic."],
  [true, "AI slop again."],
  [true, "Why is it still Inter?"],
  [true, "It's still the default gray."],
  [true, "The palette is so bland."],
  [true, "Not another purple gradient."],
  [true, "Looks like every other SaaS dashboard."],
  [true, "The UI is too generic."],
  [true, "The design is still bland."],
  [true, "Very generic-looking dashboard."],
  [true, "It looks like a template."],
  [true, "The landing page looks AI-generated."],
  [true, "This looks like AI made it."],
  [true, "This is so generic."],
  [true, "The UI feels like a template."],
  [false, "Add a purple gradient to the hero."],
  [false, "Add another purple gradient to the footer."],
  [false, "Use the default fonts."],
  [false, "Just the default fonts are fine."],
  [false, "The return type is so generic it hides bugs."],
  [false, "Build a generic SaaS dashboard for invoices."],
  [false, "Add generic error handling."],
  [false, "Use the dashboard template as a starting point."],
  [false, "Generic types are too generic here."],
  [false, "This looks like a template literal."],
  [false, "It looks like a template string bug in the parser."],
];

const PROMO_ARTWORK_READABILITY_RE =
  /\b(?:promo(?:tional)?|social(?: media)?|(?:static\s+)?(?:ad|advert(?:isement)?|artwork|creative)|flyer|poster|banner|campaign graphic)\b[^.!?\n]{0,120}\b(?:text|type|font|headline|copy|typography|hierarchy|legibility|readability)\b[^.!?\n]{0,80}\b(?:too small|tiny|unreadable|hard to read|illegible|not legible|poorly readable|poor readability|weak hierarchy|poor hierarchy|bad hierarchy)\b|\b(?:text|type|font|headline|copy|typography|hierarchy|legibility|readability)\b[^.!?\n]{0,80}\b(?:too small|tiny|unreadable|hard to read|illegible|not legible|poorly readable|poor readability|weak hierarchy|poor hierarchy|bad hierarchy)\b[^.!?\n]{0,120}\b(?:promo(?:tional)?|social(?: media)?|(?:static\s+)?(?:ad|advert(?:isement)?|artwork|creative)|flyer|poster|banner|campaign graphic)\b|\b(?:text|type|font|headline|copy|typography|hierarchy|legibility|readability)\b[^.!?\n]{0,80}\b(?:promo(?:tional)?|social(?: media)?|(?:static\s+)?(?:ad|advert(?:isement)?|artwork|creative)|flyer|poster|banner|campaign graphic)\b[^.!?\n]{0,80}\b(?:too small|tiny|unreadable|hard to read|illegible|not legible|poorly readable|poor readability|weak hierarchy|poor hierarchy|bad hierarchy)\b/i;
const PROMO_ARTWORK_READABILITY_REGEX_CASES = [
  [true, "The promo artwork headline is too small to read at feed size."],
  [true, "The social ad has tiny text and weak hierarchy."],
  [true, "Font sizes on this flyer are illegible in the final export."],
  [true, "The headline is unreadable in this campaign graphic."],
  [false, "The settings UI text is too small."],
  [false, "The Design toolbar has poor hierarchy."],
  [false, "The promo image export is blurry."],
  [false, "The promo art looks poor."],
];

const FEEDBACK_EYES_RE =
  /(?:\b(?:no|not|zero|without|missing)\b[^.!?]{0,80}(?:\beyes?\b|👀)|\b(?:put|add|place|react|mark)\b[^.!?]{0,80}(?:\beyes?\b|👀)|\b(?:remove|clear|take off)\b[^.!?]{0,80}(?:\beyes?\b|👀)[^.!?]{0,80}\b(?:confiden\w*|sure|fix\w*)\b)/i;

const FEEDBACK_EYES_REGEX_CASES = [
  [true, "There's not a single eye emoji on anything."],
  [true, "Put eye emoji on it and fix the bug."],
  [true, "Remove eye emoji if you're not confident you can fix it."],
  [false, "I like the eyes emoji."],
  [false, "One eye emoji is already on the bug."],
  [false, "Fixed, add a checkmark."],
];

const FEEDBACK_STATUS_REACTIONS_RE =
  /(?=.*(?:\beyes?\b|\beyeballs?\b|👀))(?=.*(?:checkmark|check mark|checks? off|check off|✅))(?=.*(?:ticket(?: emoji)?|🎫|repl(?:y|ies)))((?=.*(?:not fixed|don['’]?t fix|didn['’]?t fix|we didn['’]?t|unfixed|not addressed|opposite of (?:a )?checkmark))|(?=.*(?:\bno\b|\bnot\b|\bmissing\b|\bwhy\b)))/is;
const FEEDBACK_STATUS_REACTIONS_REGEX_CASES = [
  [true, "Keep 👀; use ✅ when fixed and 🎫 when not fixed."],
  [
    true,
    "When we put eyes on it, add a checkmark for fixes and a ticket emoji for unfixed issues.",
  ],
  [
    true,
    "Keep 👀. Some things we fixed and some things we didn't; add ✅ and 🎫.",
  ],
  [
    true,
    "I see a lot of eyeballs but not a lot of checkmarks; why no checks, replies, or ticket emojis?",
  ],
  [false, "Keep 👀 and ✅ on fixed reports; ask about anything unfixed."],
  [false, "A ticket emoji is already on the issue."],
];

const FEEDBACK_SWEEP_LIFETIME_RE =
  /(?=.*\b(?:slack|feedback)\b)(?=.*\b(?:sweep|triag\w*|scan)\b)(?=.*\b(?:forever|perpetual|open[- ]ended|endless|(?:3|three)\s+days?|every few hours)\b)(?=.*\b(?:stop|not supposed to|should(?:n['’]?t| not)\s+(?:go|continue|run)|do not|don['’]?t)\b)/is;
const FEEDBACK_SWEEP_LIFETIME_REGEX_CASES = [
  [
    true,
    "You've been sweeping Slack for 3 days; stop, this should not go forever because separate agents sweep every few hours.",
  ],
  [
    true,
    "Stop the open-ended feedback triage at its cutoff; scheduled agents handle later windows.",
  ],
  [false, "A scheduled Slack sweep runs every few hours."],
  [false, "Please triage this bounded feedback window."],
];

const POST_MERGE_FEEDBACK_FOLLOWUP_RE =
  /(?=.*\b(?:Slack|reporter|thread)s?\b)(?=.*(?:\b(?:PR|fix|issue)\b[^.!?]{0,160}\b(?:merg(?:e|ed|es|ing)|land(?:s|ed|ing)?)\b|\b(?:merg(?:e|ed|es|ing)|land(?:s|ed|ing)?)\b[^.!?]{0,160}\b(?:PR|fix|issue)\b))(?=.*\b(?:go back|follow[ -]?up|reply|respond|tell|notify|update)\b)(?=.*\b(?:after|once|when|anytime|every time|please|make sure|remind|forgot|missed|didn['’]?t|haven['’]?t|merg(?:e|ed|es|ing)|land(?:s|ed|ing)?)\b)/is;
const POST_MERGE_FEEDBACK_FOLLOWUP_REGEX_CASES = [
  [
    true,
    "Anytime we fix something reported in Slack and the PR is merged, please go back to the threads and tell them.",
  ],
  [true, "You forgot to notify the Slack thread after the fix was merged."],
  [true, "The PR merged, so reply in the Slack thread."],
  [true, "The PR merges, so reply in the Slack thread."],
  [true, "The fix lands, so update the feedback thread."],
  [true, "After merging the PR, reply in the Slack thread."],
  [false, "The PR merged and the fix should be live on beta soon."],
  [false, "Please ask the Slack reporter for more information."],
];

const PR_REVIEW_HANDOFF_SUBJECTS = String.raw`(?:(?:your|our|this|my|the)\s+)?(?:handoff|recap|summary|report|output|review)`;
const PR_REVIEW_HANDOFF_DETAILS = [
  String.raw`which\s+(?:PRs?|pull\s+requests?)\s+(?:were|are)\s+ready(?:\s+to\s+merge)?`,
  String.raw`(?:(?:the|a|an)\s+)?merge[- ]readiness(?:\s+(?:recommendation|status))?`,
  String.raw`(?:(?:the|an?)\s+)?(?:(?:drafts?\s+)?(?:(?:author[- ]facing|author)\s+)?repl(?:y|ies)(?:\s+drafts?)?|drafts?\s+(?:(?:author[- ]facing)\s+)?comments?(?:\s+drafts?)?|author[- ]facing\s+comments?(?:\s+drafts?)?)`,
  String.raw`(?:the\s+)?(?:(?:UI|UX)\s+)?screenshots?(?:\s+(?:for|of|showing)\s+(?:(?:the\s+)?(?:changed\s+)?(?:UI|UX)|changes?|updated interface|changed interface))?`,
  String.raw`(?:whether|if)\s+(?:(?:the\s+)?(?:UI|UX)\s+|the\s+)?screenshots?\s+(?:were|are|was|is)\s+(?:present|available|attached|included)`,
  String.raw`(?:whether|if)\s+(?:(?:the|a|any|all|which|these|those)\s+)?(?:PRs?|pull\s+requests?)\s+(?:were|are|was|is)\s+ready(?:\s+to\s+merge)?`,
  String.raw`(?:the\s+)?review\s+(?:disposition|status)|(?:the\s+)?approval\s+status|(?:whether|if)\s+(?:(?:the|a)\s+)?(?:PRs?|pull\s+requests?)\s+(?:were|are|was|is)\s+(?:approved|not approved|skipped)`,
  String.raw`(?:the\s+)?screenshot(?:s)?\s+(?:availability|presence|status|disposition|evidence|available|present|attached|included)`,
].join("|");
const PR_REVIEW_HANDOFF_MISS_ACTIONS = [
  String.raw`(?:didn['’]?t|did not)\s+(?:say|state|report|mention|include|note)\s+(?:${PR_REVIEW_HANDOFF_DETAILS})`,
  String.raw`(?:didn['’]?t|did not)\s+(?:ask(?:\s+for)?|request|draft|write|prepare|provide)\s+(?:${PR_REVIEW_HANDOFF_DETAILS})`,
  String.raw`missed\s+(?:asking\s+for|saying|reporting|mentioning|including|requesting|drafting|writing|preparing|providing)\s+(?:${PR_REVIEW_HANDOFF_DETAILS})`,
  String.raw`(?:forgot|failed)\s+to\s+(?:say|state|report|mention|include|note|ask(?:\s+for)?|request|draft|write|prepare|provide)\s+(?:${PR_REVIEW_HANDOFF_DETAILS})`,
  String.raw`(?:left out|left off|omitted|(?:was|is|were|are)\s+missing)\s+(?:${PR_REVIEW_HANDOFF_DETAILS})`,
].join("|");
const PR_REVIEW_MERGE_GATE_RE =
  /\b(?:approvals?|approve(?:s|d)?|decision|sign[-\s]+off|checks?|ci|green|deployments?|deploy|(?:test\s+suites?|tests?|builds?)|reviews?|reviewers?|review\s+threads?|comments?|conversations?|conversation[-\s]+resolution|requested\s+changes?|feedback|branch[-\s]+protections?(?:\s+requirements?)?|rulesets?(?:\s+conditions?)?|merge[-\s]+queues?|security(?:[-\s]team(?:['’]s)?)?|product[-\s]+owners?|ux(?:[-\s]+owners?)?|steve(?:['’]s)?|(?:it|they)\s+(?:pass(?:es|ed|ing)?|succeed(?:s|ed)?|complete(?:s|d)?))\b/gi;
const PR_REVIEW_MERGE_OBJECT = String.raw`(?:\s+(?:(?:(?:the|a|an|this|that|these|those|my|our)\s+)?(?:PR|pull\s+request|fix|code|change|changes|commit|branch|update)|it|this|that))?`;
const PR_REVIEW_WITH_MERGE_PREFIX = String.raw`(?:merge${PR_REVIEW_MERGE_OBJECT}(?:\s+only)?|only(?:\s+merge${PR_REVIEW_MERGE_OBJECT})?)`;
const PR_REVIEW_GATE_MERGE_PREFIX_RE = new RegExp(
  String.raw`\bmerge${PR_REVIEW_MERGE_OBJECT}(?:\s+only)?(?:\s+without\s+(?:waiting\s+for\s+)?(?:another\s+)?(?:approval|reviewer))?\s+(?:after|upon|once|when|until|unless|if|requires?|needs?|as\s+long\s+as|subject\s+to|contingent\s+(?:upon|on)|provided(?:\s+that)?(?=\s+\S)|conditional\s+on|dependent\s+on)\b[^.!?;]{0,60}$`,
  "i",
);
const PR_REVIEW_GATE_WAIT_FOR_RE =
  /\bwait(?:ing)?\s+for\b(?:\s+[\w’'-]+){0,5}\s*$/i;
const PR_REVIEW_GATE_REQUIRED_FOR_MERGE_RE = new RegExp(
  String.raw`\b(?:(?:required|mandatory)\s+)?(?:security\s+)?approval\s+(?:(?:(?:is|are)\s+)?(?:required|mandatory|needed|necessary)|(?:must|needs?\s+to|has\s+to|have\s+to)\s+(?:be\s+)?(?:granted|obtained|received|provided|given))\b[^.!?]{0,40}\b(?:before|prior\s+to|to)\s+(?:we\s+(?:can\s+)?)?(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b`,
  "i",
);
const PR_REVIEW_GATE_THEN_MERGE_RE =
  /\b(?:then\s+)?(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b/i;
const PR_REVIEW_GATE_WITH_APPROVAL_RE = new RegExp(
  String.raw`\b${PR_REVIEW_WITH_MERGE_PREFIX}\s+with\b(?:\s+[\w’'-]+){0,5}\s*$`,
  "i",
);
const PR_REVIEW_GATE_APPROVAL_HEAD_RE =
  /^\s*(?:(?:from|by|of|is(?:n['’]t)?|are(?:n['’]t)?|was|were|not\s+(?:required|needed|necessary)|required|needed|necessary|before|prior\s+to|and|or)\b|$|[.,;:!?])/i;
const PR_REVIEW_GATE_NEGATION_BEFORE_RE =
  /\b(?:no|without)\b(?:\s+[\w’'-]+){0,3}\s*$/i;
const PR_REVIEW_GATE_WAIVER_RE =
  /\b(?:(?:(?:don't|do\s+not|never|stop)(?:\s+need\s+to)?|instead\s+of|rather\s+than|without|no\s+need\s+to|not\s+(?:required|needed|necessary)\s+to)\s+wait(?:ing)?\s+for)\b(?:\s+[\w’'-]+){0,5}\s*$/i;
const PR_REVIEW_GATE_COMPLETION = String.raw`(?:(?:has|have)\s+)?(?:pass(?:es|ed|ing)?|succeed(?:s|ed)?|complete(?:s|d)?|finish(?:es|ed)?|resolv(?:e|es|ed|ing)|sign(?:s|ed)?[-\s]+off)`;
const PR_REVIEW_GATE_CONDITION_AFTER_RE = new RegExp(
  String.raw`^\s*(?:${PR_REVIEW_GATE_COMPLETION}[^.!?]{0,40}\b(?:before|prior\s+to)\s+(?:we\s+(?:can\s+)?)?(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b|${PR_REVIEW_GATE_COMPLETION}[^.!?]{0,40}\bthen\s+(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b|(?:must|needs?\s+to|has\s+to|have\s+to)\s+(?:pass|succeed|complete|finish|sign\s+off|approve)\b[^.!?]{0,40}\b(?:before|prior\s+to|then)\s+(?:we\s+(?:can\s+)?)?(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b|(?:must|needs?\s+to|has\s+to|have\s+to)\s+(?:pass|succeed|complete|finish|sign\s+off|approve)\b[^.!?]{0,20}\bfirst\b|[^.!?]{0,80}\b(?:is|are|has\s+been|have\s+been)\s+(?:still\s+)?(?:required|mandatory|needed|necessary)\b[^.!?]{0,40}\b(?:before|prior\s+to)\s+(?:we\s+(?:can\s+)?)?(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b|before\s+(?:we\s+(?:can\s+)?)?(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b)`,
  "i",
);
const PR_REVIEW_GATE_COMMA_MERGE_RE = new RegExp(
  String.raw`^\s*${PR_REVIEW_GATE_COMPLETION}[^.!?]{0,40}[,;]\s*(?:then\s+)?(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b`,
  "i",
);
const PR_REVIEW_GATE_NEGATION_AFTER_RE =
  /^\s*(?:(?:(?:is|are)\s+)?not\s+(?:required|needed|necessary|a\s+prerequisite)|(?:isn't|aren't|isn['’]t|aren['’]t)\s+(?:required|needed|necessary)|(?:will\s+not|won['’]t)\s+be\s+(?:required|needed|necessary)|(?:is|are)\s+(?:optional|waived))\b/i;
const PR_REVIEW_GATE_PRECONDITION_RE = new RegExp(
  String.raw`\b(?:after|once|when|if|unless|provided(?:\s+that)?)\b[^.!?]{0,80}${PR_REVIEW_MERGE_GATE_RE.source}[^.!?]{0,40}\b(?:green|pass(?:es|ed|ing)?|succeed(?:s|ed)?|complete(?:s|d)?|finish(?:es|ed)?|resolv(?:e|es|ed|ing)|sign(?:s|ed)?[-\s]+off|approve(?:s|d)?|admit(?:s|ted)?|satisf(?:y|ies|ied)|required|mandatory|needed|necessary)\b`,
  "i",
);
const PR_REVIEW_GATE_NOUN_PRECONDITION_RE =
  /\b(?:after|once|when|unless|provided(?:\s+that)?)\b(?:(?!\bmerge\b)[^.!?;]){0,80}\b(?:approvals?|reviews?|sign[-\s]+offs?)\b/i;
const PR_REVIEW_GATE_BASE_FRESHNESS_RE =
  /\b(?:after|once|when|unless|provided(?:\s+that)?|if)\b(?:(?!\bmerge\b)[^.!?]){0,80}\b(?:up[-\s]+to[-\s]+date|current|fresh|updated)\b[^.!?]{0,40}\b(?:with|against)\s+(?:the\s+)?(?:main|base|target)(?:\s+branch)?\b/i;
const PR_REVIEW_GATE_NEGATIVE_STATE = String.raw`\b(?:no\s+(?:unresolved|outstanding|open)\s+review\s+threads?|no\s+(?:(?:failed|failing|pending)\s+(?:required\s+)?checks?|(?:required\s+)?checks?\s+(?:are\s+)?(?:failed|failing|pending))|no\s+(?:merge\s+)?conflicts?)\b`;
const PR_REVIEW_GATE_NEGATIVE_STATE_RE = new RegExp(
  String.raw`(?:\bmerge(?:\s+(?:it|the\s+PR))?(?:\s+only)?\s+(?:after|once|when|unless|if|provided(?:\s+that)?)\b[^.!?;]{0,80}${PR_REVIEW_GATE_NEGATIVE_STATE}|\bprovided(?:\s+that)?\b[^.!?;]{0,80}${PR_REVIEW_GATE_NEGATIVE_STATE}[^.!?;]{0,80}\bmerge\b)`,
  "i",
);
const PR_REVIEW_GATE_OTHER_SCOPE_RE =
  /\b(?:(?:Steve(?:['’]s)?|product[-\s]+owners?(?:['’]s)?|ux[-\s]+owners?(?:['’]s)?)\b[^.!?]{0,40})?(?:security(?:[-\s]+team(?:['’]s)?)?\s+)?(?:decision|approval|sign[-\s]+off)\b[^.!?]{0,40}\b(?:any\s+(?:major\s+)?product\s+changes?|(?:other|another|unrelated)\s+(?:(?:major\s+)?product\s+)?changes?|(?:other|another|unrelated)\s+(?:PRs?|pull\s+requests?))\b/i;
const PR_REVIEW_READY_MERGE_RE =
  /\b(?:(?:if|when)\b[^.!?]{0,80}\b(?:no changes?(?:\s+(?:are|is))?\s+needed|nothing to change)\b[^.!?]{0,100}\bmerge\b|if\s+we(?:\s+are|['’]re)\s+happy\b[^.!?]{0,40}\bwe\s+merge\b)[^.!?]*/gi;
const PR_REVIEW_MERGE_PROHIBITION_RE =
  /\b(?:don['’]t|do\s+not|never|must\s+not|mustn['’]t|should\s+not|shouldn['’]t|can\s+not|can['’]t|cannot)\s+merge\b/gi;
const PR_REVIEW_OTHER_PR_TARGET_RE =
  /^\s+(?:(?:any|all|the|those|these)\s+)?(?:other|unrelated|different|another|separate|remaining|additional)\s+(?:PRs?|pull\s+requests?)\b/i;
const PR_REVIEW_GATE_WITH_GREEN_CHECKS_RE = new RegExp(
  String.raw`\b${PR_REVIEW_WITH_MERGE_PREFIX}\s+with\s+(?:the\s+)?(?:CI\s+green|green\s+CI)(?:\s+checks?)?\b(?!\s+(?:badge|banner|label|indicator|update|workflow|notes?|dashboard)\b)`,
  "i",
);
const PR_REVIEW_GATE_WITH_PASSING_CHECKS_RE = new RegExp(
  String.raw`\b${PR_REVIEW_WITH_MERGE_PREFIX}\s+with\b(?:\s+[\w’'-]+){0,4}\s+(?:checks?|tests?|builds?)\s+(?:pass(?:es|ed|ing)?|succeed(?:s|ed)?|complete(?:s|d)?|green)\b`,
  "i",
);

function hasActivePrReviewMergeGate(sentence) {
  if (
    [
      PR_REVIEW_GATE_BASE_FRESHNESS_RE,
      PR_REVIEW_GATE_NEGATIVE_STATE_RE,
      PR_REVIEW_GATE_REQUIRED_FOR_MERGE_RE,
    ].some((pattern) => hasUnscopedPrReviewGateMatch(sentence, pattern))
  ) {
    return true;
  }

  const greenChecks =
    PR_REVIEW_GATE_WITH_GREEN_CHECKS_RE.exec(sentence) ??
    PR_REVIEW_GATE_WITH_PASSING_CHECKS_RE.exec(sentence);
  if (greenChecks) {
    const before = sentence.slice(
      Math.max(0, greenChecks.index - 70),
      greenChecks.index,
    );
    const after = sentence.slice(greenChecks.index + greenChecks[0].length);
    if (
      !PR_REVIEW_GATE_WAIVER_RE.test(before) &&
      !PR_REVIEW_GATE_NEGATION_BEFORE_RE.test(before) &&
      !PR_REVIEW_GATE_NEGATION_AFTER_RE.test(after) &&
      !isOtherProductMergeGate(sentence, greenChecks)
    ) {
      return true;
    }
  }

  for (const match of sentence.matchAll(PR_REVIEW_MERGE_GATE_RE)) {
    if (isOtherProductMergeGate(sentence, match)) continue;
    const before = sentence.slice(Math.max(0, match.index - 70), match.index);
    const after = sentence.slice(
      match.index + match[0].length,
      match.index + match[0].length + 120,
    );
    if (PR_REVIEW_GATE_WAIVER_RE.test(before)) continue;
    if (
      match[0].toLowerCase().startsWith("approval") &&
      !PR_REVIEW_GATE_APPROVAL_HEAD_RE.test(after)
    ) {
      continue;
    }
    const mergePrefixIsConditional =
      PR_REVIEW_GATE_MERGE_PREFIX_RE.test(before);
    if (
      PR_REVIEW_GATE_NEGATION_AFTER_RE.test(after) &&
      !mergePrefixIsConditional
    ) {
      continue;
    }
    if (PR_REVIEW_GATE_NEGATION_BEFORE_RE.test(before)) continue;
    if (
      mergePrefixIsConditional ||
      PR_REVIEW_GATE_WAIT_FOR_RE.test(before) ||
      (match[0].toLowerCase().startsWith("approval") &&
        PR_REVIEW_GATE_APPROVAL_HEAD_RE.test(after) &&
        PR_REVIEW_GATE_WITH_APPROVAL_RE.test(before)) ||
      (match[0].toLowerCase().startsWith("sign") &&
        PR_REVIEW_GATE_WITH_APPROVAL_RE.test(before) &&
        !/\b(?:notes?|summary|report|documentation|badge|banner|update)\b/i.test(
          after,
        )) ||
      (PR_REVIEW_GATE_CONDITION_AFTER_RE.test(after) &&
        !isOtherProductMergeGate(sentence, match)) ||
      PR_REVIEW_GATE_COMMA_MERGE_RE.test(after)
    ) {
      return true;
    }
  }
  return false;
}

function hasUnscopedPrReviewGateMatch(sentence, pattern) {
  const matcher = new RegExp(
    pattern.source,
    `${pattern.flags.replace("g", "")}g`,
  );
  return Array.from(sentence.matchAll(matcher)).some(
    (match) => !isOtherProductMergeGate(sentence, match),
  );
}

function isOtherProductMergeGate(sentence, gate) {
  const otherScope = PR_REVIEW_GATE_OTHER_SCOPE_RE.exec(sentence);
  return (
    otherScope &&
    gate.index < otherScope.index + otherScope[0].length &&
    gate.index + gate[0].length > otherScope.index
  );
}

const PR_REVIEW_LINKED_COMMENT_URL = String.raw`(?:\[\s*)?(?:https?:\/\/)?github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+(?:#(?:issuecomment-\d+|discussion_r\d+|pullrequestreview-\d+)|\/comments\/\d+)`;
const PR_REVIEW_NEXT_ACTION_CUE = String.raw`(?:next\s+action|what\s+should\s+(?:the\s+author|the\s+contributor|they|them)\s+do(?:\s+next)?|what\s+(?:(?:they|the\s+author|the\s+contributor)\s+)?(?:(?:should\s+)?do|to\s+do)(?:\s+next)?|what\s+happens\s+next)`;
const PR_REVIEW_NO_FEEDBACK_ACTION = String.raw`(?:say|saying|write|writing|use|using|tell|telling|reply|replying|post|posting|send|sending|end|ending|close|closing)`;
const PR_REVIEW_NO_FEEDBACK_BRIDGE = String.raw`(?:\s+(?:with|that|to|as|me|them|someone|anyone|the\s+author|the\s+contributor|saying))?`;
const PR_REVIEW_NO_FEEDBACK_GAP = String.raw`(?:(?!\b(?:and|but|or|while)\b)[^.!?;\n])`;
const PR_REVIEW_CONTEXT_KIND = String.raw`(?:comments?|repl(?:y|ies)|responses?|reviews?|threads?)`;
const PR_REVIEW_NON_RESPONSE_OBJECT = String.raw`(?:(?:PR|pull\s+request)\s+)?(?:(?:comment|reply|review)\s+)?(?:templates?|descriptions?|titles?|bodies|commits?(?:\s+messages?)?|release\s+notes?|docs?|documentation|guides?|examples?|samples?|readmes?)`;
const PR_REVIEW_NON_RESPONSE_CONTEXT = String.raw`(?!\s+(?:${PR_REVIEW_NON_RESPONSE_OBJECT}\b|${PR_REVIEW_CONTEXT_KIND}\s+${PR_REVIEW_NON_RESPONSE_OBJECT}\b|(?:in|within|inside|from|as|about)\s+(?:the\s+)?${PR_REVIEW_NON_RESPONSE_OBJECT}\b))`;
const PR_REVIEW_NON_RESPONSE_TAIL = String.raw`(?![^.!?\n]{0,80}\b(?:in|within|inside|from|as|about)\s+(?:the\s+)?${PR_REVIEW_NON_RESPONSE_OBJECT}\b)`;
const PR_REVIEW_PR_CONTEXT = String.raw`\b(?:in|on|for|as|during)\s+(?:(?:the|a|an|your|our|this|my)\s+)?(?:PRs?|pull\s+requests?)(?:\s+${PR_REVIEW_CONTEXT_KIND})?\b${PR_REVIEW_NON_RESPONSE_CONTEXT}`;
const PR_REVIEW_DIRECT_REPLY_CONTEXT = String.raw`\b(?:(?:the|a|an|your|our|this|my)\s+)?(?:PRs?|pull\s+requests?)\s+${PR_REVIEW_CONTEXT_KIND}\b${PR_REVIEW_NON_RESPONSE_CONTEXT}`;
const PR_REVIEW_AUDIENCE_CONTEXT = String.raw`(?:\b(?:PRs?|pull\s+requests?)\s+(?:authors?|contributors?)(?:['’]s)?\b|\bto\s+(?:the\s+)?(?:PR|pull\s+request)\s+(?:author|contributor)s?\b|\b(?:PRs?|pull\s+requests?)\s+${PR_REVIEW_CONTEXT_KIND}\s+(?:to|for)\s+(?:the\s+)?(?:author|contributor)s?\b|\b${PR_REVIEW_CONTEXT_KIND}\s+(?:to|for)\s+(?:the\s+)?(?:PR|pull\s+request)\s+(?:author|contributor)s?\b|\b(?:PR|pull\s+request)\s+(?:review\s+)?threads?\b)${PR_REVIEW_NON_RESPONSE_CONTEXT}`;
const PR_REVIEW_NO_FEEDBACK_CONTEXT = String.raw`(?:${PR_REVIEW_PR_CONTEXT}|${PR_REVIEW_DIRECT_REPLY_CONTEXT}|${PR_REVIEW_AUDIENCE_CONTEXT})`;
const PR_REVIEW_NO_FEEDBACK_TEXT = String.raw`(?:(?:I|you|we)\s+have\s+)?no\s+(?:further|more)\s+(?:check\s+)?feedback(?:\s+or\s+thanks?)?`;
const PR_REVIEW_NO_FEEDBACK_END = String.raw`(?:[.!?]?['"”’]?)`;
const PR_REVIEW_NO_FEEDBACK_RE = new RegExp(
  String.raw`(?:\b(?:don['’]t|do\s+not|never|avoid|stop)\b(?:\s+\w+){0,3}\s+\b${PR_REVIEW_NO_FEEDBACK_ACTION}\b${PR_REVIEW_NO_FEEDBACK_BRIDGE}\s+['"“‘]?${PR_REVIEW_NO_FEEDBACK_TEXT}\b${PR_REVIEW_NO_FEEDBACK_END}${PR_REVIEW_NON_RESPONSE_TAIL}(?:${PR_REVIEW_NO_FEEDBACK_GAP}{0,80}${PR_REVIEW_NO_FEEDBACK_CONTEXT}|[^.!?\n]{0,120}\b${PR_REVIEW_NEXT_ACTION_CUE}\b\s*[.!?]?\s*${PR_REVIEW_LINKED_COMMENT_URL})|\b(?:don['’]t|do\s+not|never|avoid|stop)\b(?:\s+\w+){0,3}\s+\b${PR_REVIEW_NO_FEEDBACK_ACTION}\b${PR_REVIEW_NO_FEEDBACK_GAP}{0,40}${PR_REVIEW_NO_FEEDBACK_CONTEXT}${PR_REVIEW_NO_FEEDBACK_GAP}{0,50}\b${PR_REVIEW_NO_FEEDBACK_TEXT}\b${PR_REVIEW_NO_FEEDBACK_END}${PR_REVIEW_NON_RESPONSE_TAIL})`,
  "i",
);
const PR_REVIEW_NO_FEEDBACK_LIST_RE = new RegExp(
  String.raw`\b(?:don['’]t|do\s+not|never|avoid|stop)\b[^.!?\n]{0,40}\b${PR_REVIEW_NO_FEEDBACK_ACTION}\b[^.!?\n]{0,100}\b${PR_REVIEW_DIRECT_REPLY_CONTEXT}\b[^.!?\n]{0,80}:\s*\r?\n\s*(?:[-*]|\d+[.)])\s*['"“‘]?${PR_REVIEW_NO_FEEDBACK_TEXT}\b${PR_REVIEW_NO_FEEDBACK_END}`,
  "i",
);
const PR_REVIEW_NO_FEEDBACK_OBSERVATION_RE = new RegExp(
  String.raw`\b(?:why\s+)?(?:does|did)\s+${PR_REVIEW_DIRECT_REPLY_CONTEXT}\s+(?:say|read|end|close|contain)\b[^.!?\n]{0,60}['"“‘]?${PR_REVIEW_NO_FEEDBACK_TEXT}\b${PR_REVIEW_NO_FEEDBACK_END}${PR_REVIEW_NON_RESPONSE_TAIL}`,
  "i",
);
const PR_REVIEW_AMBIGUOUS_COMMENT_CORE = String.raw`(?:\b(?:I|you|we)\b[^.!?\n]{0,30}\b(?:should|must|need to)\s+(?:never|not)\s+leave\s+the\s+(?:PR|pull\s+request)\s+(?:comment|reply|response|review|thread)\s+(?:ambiguous|vague|unclear)\b|\b(?:don['’]t|do\s+not|never|avoid)\b(?:\s+\w+){0,3}\s+leave\s+the\s+(?:PR|pull\s+request)\s+(?:comment|reply|response|review|thread)\s+(?:ambiguous|vague|unclear)\b)`;
const PR_REVIEW_AUTHOR_NEXT_STEP_CUE = String.raw`(?:\b(?:tell|say|state|name|explain)\b[^.!?\n]{0,80}\b(?:author|contributor|them)\b[^.!?\n]{0,80}\bnext\s+steps?\b|\bnext\s+steps?\b[^.!?\n]{0,80}\b(?:PR\s+)?(?:author|contributor|they|them)\b)`;
const PR_REVIEW_AMBIGUOUS_AUTHOR_ACTION_CUE = String.raw`(?:\b(?:tell|say|state|name|explain)\s+(?:(?:the|this|their|our|your)\s+)?(?:PR\s+)?(?:author|contributor|them)\b[^.!?\n]{0,80}\b${PR_REVIEW_NEXT_ACTION_CUE}\b|\b${PR_REVIEW_NEXT_ACTION_CUE}\b[^.!?\n]{0,80}\b(?:PR\s+)?(?:author|contributor)\b|${PR_REVIEW_AUTHOR_NEXT_STEP_CUE})`;
const PR_REVIEW_AMBIGUOUS_COMMENT_RE = new RegExp(
  String.raw`(?:${PR_REVIEW_AMBIGUOUS_COMMENT_CORE}[^.!?\n]{0,100}\b${PR_REVIEW_NEXT_ACTION_CUE}\b|\b${PR_REVIEW_NEXT_ACTION_CUE}\b[^.!?\n]{0,100}${PR_REVIEW_AMBIGUOUS_COMMENT_CORE}|${PR_REVIEW_AMBIGUOUS_COMMENT_CORE}[^.!?\n]{0,100}${PR_REVIEW_AMBIGUOUS_AUTHOR_ACTION_CUE}|${PR_REVIEW_AMBIGUOUS_AUTHOR_ACTION_CUE}[^.!?\n]{0,100}${PR_REVIEW_AMBIGUOUS_COMMENT_CORE}|${PR_REVIEW_AMBIGUOUS_COMMENT_CORE}[^.!?\n]{0,80}[.!?]\s*[^.!?\n]{0,80}${PR_REVIEW_AMBIGUOUS_AUTHOR_ACTION_CUE}|${PR_REVIEW_AMBIGUOUS_AUTHOR_ACTION_CUE}[^.!?\n]{0,80}[.!?]\s*[^.!?\n]{0,80}${PR_REVIEW_AMBIGUOUS_COMMENT_CORE})`,
  "i",
);
const PR_REVIEW_AMBIGUOUS_OBSERVATION_RE = new RegExp(
  String.raw`(?:\bwhy\s+(?:is|was)\s+${PR_REVIEW_DIRECT_REPLY_CONTEXT}\b[^?\n]{0,80}\b(?:ambiguous|vague|unclear)\b[^?\n]{0,20}\?\s*[^.!?\n]{0,80}\b${PR_REVIEW_NEXT_ACTION_CUE}\b|\b(?:the|this|that)\s+${PR_REVIEW_DIRECT_REPLY_CONTEXT}\b[^.!?\n]{0,80}\b(?:ambiguous|vague|unclear)\b\s*[,;]\s*(?:the\s+)?(?:author|contributor)\b[^.!?\n]{0,60}\b(?:doesn't|does\s+not|can't|cannot)\s+know\b[^.!?\n]{0,80}\b${PR_REVIEW_NEXT_ACTION_CUE}\b)`,
  "i",
);
const PR_REVIEW_AMBIGUOUS_LINKED_COMMENT_RE = new RegExp(
  String.raw`(?:\b(?:I|you|we)\b[^.!?\n]{0,30}\b(?:should|must|need to)\s+(?:never|not)\s+leave\s+it\s+(?:ambiguous|vague|unclear)\s+like\s+this\s*[.!?]?\s*${PR_REVIEW_LINKED_COMMENT_URL}|\b(?:don['’]t|do\s+not|never|avoid)\b(?:\s+\w+){0,3}\s+leave\s+it\s+(?:ambiguous|vague|unclear)\s+like\s+this\s*[.!?]?\s*${PR_REVIEW_LINKED_COMMENT_URL})`,
  "i",
);
const PR_REVIEW_VAGUE_CLOSURE_RE = {
  test(text) {
    return (
      PR_REVIEW_NO_FEEDBACK_RE.test(text) ||
      PR_REVIEW_NO_FEEDBACK_LIST_RE.test(text) ||
      PR_REVIEW_NO_FEEDBACK_OBSERVATION_RE.test(text) ||
      PR_REVIEW_AMBIGUOUS_COMMENT_RE.test(text) ||
      PR_REVIEW_AMBIGUOUS_OBSERVATION_RE.test(text) ||
      PR_REVIEW_AMBIGUOUS_LINKED_COMMENT_RE.test(text)
    );
  },
};

const PR_REVIEW_HANDOFF_RE = new RegExp(
  [
    String.raw`\b(?:you|we|${PR_REVIEW_HANDOFF_SUBJECTS})\b[^.!?]{0,80}\b(?:${PR_REVIEW_HANDOFF_MISS_ACTIONS})\b`,
    String.raw`\b(?:you|we)\s+missed\s*:\s*(?:\r?\n\s*[-*]\s*)+(?:${PR_REVIEW_HANDOFF_DETAILS})\b`,
    String.raw`\b(?:you|we)\s+(?:marked|called|classified)\s+(?:it|the\s+PR|the\s+pull\s+request)\s+(?:as\s+)?ready\b[^.!?]{0,80}\b(?:despite|although|without|ignoring)\b[^.!?]{0,40}\b(?:unresolved|active)\s+(?:human\s+)?(?:review|feedback|comments?|change requests?)\b`,
    String.raw`\b(?:stop\s+saying|no\s+saying|don't\s+say|do\s+not\s+say|never\s+say)\s+["'“‘]?(?:someone else|another maintainer|another reviewer)\b[^.!?]{0,40}\b(?:needs?\s+to\s+approve|needs?\s+approval|must\s+approve|approval\s+is\s+required)\b`,
    String.raw`\b(?:you|we)\s+(?:sent|posted|drafted|added|left)\s+another\s+(?:author[- ]facing\s+)?(?:comment|reply|follow[- ]?up)[^.!?]{0,120}(?:prior|previous|earlier|last)\s+(?:Steve\s+)?(?:request|comment|ask)[^.!?]{0,80}(?:unanswered|unaddressed|still\s+outstanding|has(?:n['’]?t|\s+not)\s+been\s+addressed)`,
    String.raw`\b(?:you|we)\s+(?:commented|replied|followed\s+up)\s+again[^.!?]{0,120}(?:unanswered|unaddressed|still\s+outstanding)[^.!?]{0,80}(?:prior|previous|earlier|last)\s+(?:Steve\s+)?(?:request|comment|ask)`,
    String.raw`\b(?:you|we)\s+(?:commented|replied|followed\s+up)\s+again[^.!?]{0,80}(?:prior|previous|earlier|last)\s+(?:Steve\s+)?(?:request|comment|ask)[^.!?]{0,80}(?:unanswered|unaddressed|still\s+outstanding)`,
    String.raw`\b(?:do\s+not|don't|never|avoid)\s+(?:post|draft|send|leave)\s+(?:(?:another|additional|further)\s+(?:author[- ]facing\s+)?(?:comment|reply|follow[- ]?up)|a\s+follow[- ]?up)[^.!?]{0,120}(?:until|while)[^.!?]{0,100}(?:contributor|author|they)[^.!?]{0,80}(?:update|respond|reply|address)[^.!?]{0,80}(?:Steve['’]s?\s+)?(?:outstanding|prior|previous|unanswered)?\s*(?:request|comment|ask)`,
    String.raw`\b(?:you|we)\s+should\s+have\s+waited[^.!?]{0,120}(?:contributor|author|they)[^.!?]{0,80}(?:update|respond|reply|address)[^.!?]{0,80}(?:Steve['’]s?\s+)?(?:outstanding|prior|previous|unanswered)?\s*(?:request|comment|ask)[^.!?]{0,80}(?:before|for)\s+(?:a\s+)?follow[- ]?up`,
    String.raw`\b(?:the\s+)?(?:UI\s+)?screenshots?\s+(?:status|availability|presence|disposition)\s+(?:was|were|is|are)\s+(?:omitted|missing|not\s+(?:reported|included|mentioned))\b`,
    String.raw`\b(?:the\s+)?(?:${PR_REVIEW_HANDOFF_DETAILS})\s+(?:was|were|is|are)\s+(?:omitted|missing|not\s+(?:reported|included|mentioned))\b`,
  ].join("|"),
  "i",
);

const PR_REVIEW_DIRECT_READY_MERGE_RE =
  /\b(?:the|this)\s+(?:PR|pull\s+request)\s+is\s+ready(?:\s+to\s+merge)?\b[\s\S]{0,80}(?:\bmerge(?:\s+(?:it|the\s+PR))?\b[^.!?\n]{0,50}\bwithout\s+(?:waiting\s+for\s+)?(?:another\s+)?(?:approval|reviewer)\b|\b(?:don't|do\s+not|never)\s+wait\s+for\s+(?:another\s+)?(?:approval|reviewer)\b[^.!?\n]{0,50}\bmerge(?:\s+(?:it|the\s+PR))?\b|\bmerge\s+(?:it|the\s+PR)\b)[^.!?]*/gi;

function followingPrReviewMergeRequirement(text, match) {
  const following = text.slice(match.index + match[0].length);
  const nextSentence = following.match(/^\s*[.!?]\s*[^.!?]{0,160}/)?.[0] ?? "";
  if (PR_REVIEW_GATE_REQUIRED_FOR_MERGE_RE.test(nextSentence)) {
    return nextSentence;
  }
  if (/\bwait(?:ing)?\s+for\b/i.test(nextSentence)) {
    const laterMerge =
      following
        .slice(nextSentence.length)
        .match(/^\s*[.!?]\s*[^.!?]{0,160}/)?.[0] ?? "";
    return `${nextSentence}${
      PR_REVIEW_GATE_THEN_MERGE_RE.test(laterMerge) ? laterMerge : ""
    }`;
  }
  return /\b(?:before|prior\s+to)\s+(?:we\s+(?:can\s+)?)?(?:the\s+)?(?:PR\s+)?merg(?:e|ing)\b/i.test(
    nextSentence,
  )
    ? nextSentence
    : "";
}

function isUnblockedPrReviewReadyCorrection(text, match) {
  const preceding = text.slice(0, match.index);
  const sentenceBoundary = Math.max(
    preceding.lastIndexOf("."),
    preceding.lastIndexOf("!"),
    preceding.lastIndexOf("?"),
    preceding.lastIndexOf("\n"),
  );
  const sentenceStart = sentenceBoundary + 1;
  const sentencePrefix = preceding.slice(sentenceStart);
  const previousBoundary = Math.max(
    preceding.lastIndexOf(".", sentenceStart - 2),
    preceding.lastIndexOf("!", sentenceStart - 2),
    preceding.lastIndexOf("?", sentenceStart - 2),
    preceding.lastIndexOf("\n", sentenceStart - 2),
  );
  const previousSentence = preceding.slice(previousBoundary + 1, sentenceStart);
  const candidateMergeText = `${sentencePrefix}${match[0]}${followingPrReviewMergeRequirement(text, match)}`;
  const reviewText = `${previousSentence}${candidateMergeText}`;
  const mergeIndex = match[0].search(/\bmerge\b/i);
  const mergePreconditions = `${sentencePrefix}${match[0].slice(0, mergeIndex)}`;
  return (
    ![...candidateMergeText.matchAll(PR_REVIEW_MERGE_PROHIBITION_RE)].some(
      (prohibition) =>
        !PR_REVIEW_OTHER_PR_TARGET_RE.test(
          candidateMergeText.slice(prohibition.index + prohibition[0].length),
        ),
    ) &&
    !hasUnscopedPrReviewGateMatch(
      previousSentence,
      PR_REVIEW_GATE_PRECONDITION_RE,
    ) &&
    !hasUnscopedPrReviewGateMatch(
      sentencePrefix,
      PR_REVIEW_GATE_PRECONDITION_RE,
    ) &&
    !hasUnscopedPrReviewGateMatch(
      previousSentence,
      PR_REVIEW_GATE_NOUN_PRECONDITION_RE,
    ) &&
    !hasUnscopedPrReviewGateMatch(
      mergePreconditions,
      PR_REVIEW_GATE_NOUN_PRECONDITION_RE,
    ) &&
    !hasActivePrReviewMergeGate(reviewText)
  );
}

const PR_REVIEW_HANDOFF_MATCHER = {
  test(text) {
    return (
      PR_REVIEW_HANDOFF_RE.test(text) ||
      [...text.matchAll(PR_REVIEW_DIRECT_READY_MERGE_RE)].some((match) =>
        isUnblockedPrReviewReadyCorrection(text, match),
      ) ||
      [...text.matchAll(PR_REVIEW_READY_MERGE_RE)].some((match) => {
        return isUnblockedPrReviewReadyCorrection(text, match);
      })
    );
  },
};

const PR_REVIEW_DISPOSITION_MATCHER = {
  test(text) {
    return PR_REVIEW_VAGUE_CLOSURE_RE.test(text);
  },
};

const PR_REVIEW_DISPOSITION_REGEX_CASES = [
  [true, "Stop saying 'I have no further feedback' on PRs."],
  [true, "Don't say 'I have no further feedback.' in the PR reply."],
  [true, "Why does the PR reply say ‘I have no further feedback.’?"],
  [true, "The PR reply is vague; the author doesn't know what to do next."],
  [true, "Why is the PR reply unclear? What should the author do next?"],
  [
    true,
    "Don't say 'no further feedback' during PR review; tell them what to do next.",
  ],
  [true, "Don't say 'I have no more feedback' on your PR."],
  [
    true,
    "Don't tell the PR author 'I have no further feedback'; tell them what to do next.",
  ],
  [true, "Don't say 'I have no further feedback' to the PR author."],
  [
    true,
    "Don't say 'no further feedback' in PR replies; tell them what to do next.",
  ],
  [true, "Don't reply with 'no further feedback' to the PR contributor."],
  [
    false,
    "Don't tell the author 'I have no further feedback' in the customer-support thread.",
  ],
  [false, "Don't reply with 'no further feedback' to the contributor."],
  [
    true,
    "Don't end the PR reply with 'no further feedback'; say what they should do next.",
  ],
  [
    true,
    "Don't close the reply to the PR contributor with 'no further feedback'.",
  ],
  [
    true,
    "Don't close the PR review thread with 'no further feedback'; tell the author what to do next.",
  ],
  [false, "Don't close the Slack thread with 'no further feedback'."],
  [
    false,
    "Don't close the reply to the contributor with 'no further feedback'.",
  ],
  [false, "Don't close the review thread with 'no further feedback'."],
  [
    false,
    "Don't reply on the PR thread; the implementation has no further feedback.",
  ],
  [
    false,
    "Don't reply on the PR thread and say that the data loader has no further feedback.",
  ],
  [
    false,
    "Don't post the release notes on the PR; no further feedback is needed from you.",
  ],
  [
    true,
    "Don't ever say 'I have no further feedback' in a PR comment; state what they should do next.",
  ],
  [
    true,
    "I should never leave the PR comment ambiguous about the next action.",
  ],
  [true, "Don't leave the PR reply vague; tell the author what to do next."],
  [true, "Don't leave the PR reply vague. Tell the author what to do next."],
  [
    true,
    "Tell the PR author what they should do next. Don't leave the PR reply vague.",
  ],
  [
    false,
    "Don't leave the PR reply vague. The next action is updating the docs.",
  ],
  [false, "Don't leave the PR reply vague. Tell support what to do next."],
  [
    false,
    "The template says don't leave the PR comment vague when documenting the artifact.",
  ],
  [
    true,
    "Don’t say in the pull request reply that ‘I have no further feedback’; name the next action.",
  ],
  [
    false,
    "Don't say 'I have no further feedback' in PR templates; the wording is generic.",
  ],
  [
    true,
    "Don't say 'I have no further feedback' in the PR thread; say what happens next.",
  ],
  [true, "Never say 'I have no further feedback' on the PR."],
  [true, "Don't say that you have no further feedback on the PR."],
  [true, "Don't end a PR reply with no further feedback or thanks."],
  [
    true,
    "Don't end PR replies with this closing:\n- ‘I have no further feedback’.",
  ],
  [false, "Don't say 'I have no further feedback' in the PR description."],
  [false, "Don't say 'I have no further feedback' in the PR commit message."],
  [false, "Don't say 'I have no further feedback' in a PR comment template."],
  [false, "Don't say 'I have no further feedback' in the PR release notes."],
  [false, "Don't end a PR reply with 'no further feedback' in the docs."],
  [false, "Don't end the PR reply with no further feedback about the docs."],
  [false, "The PR reply is vague about the docs."],
  [true, "Don't leave the PR reply vague. Tell the author the next step."],
  [true, "Don't leave the PR reply vague. Tell them the next step."],
  [
    false,
    "Don't leave the PR reply vague. The next step is updating the docs.",
  ],
  [
    false,
    "No further feedback or thanks are needed from me about the data loader.",
  ],
  [
    true,
    "Don't ever say 'I have no further feedback'; people look to me for what they should do. https://github.com/BuilderIO/agent-native/pull/7629#issuecomment-6359578348.",
  ],
  [true, "I should never leave the PR review ambiguous about the next action."],
  [
    true,
    "I should never leave it ambiguous like this https://github.com/BuilderIO/agent-native/pull/7629#issuecomment-6359578348.",
  ],
  [
    false,
    "I should never leave it ambiguous like this https://github.com/BuilderIO/agent-native/pull/7629.",
  ],
  [
    false,
    "I should never leave it ambiguous. This unrelated note links to https://github.com/BuilderIO/agent-native/pull/7629#issuecomment-6359578348.",
  ],
  [
    false,
    "I should never leave it ambiguous; this unrelated note links to https://github.com/BuilderIO/agent-native/pull/7629#issuecomment-6359578348.",
  ],
  [
    true,
    "I should never leave it ambiguous like this https://github.com/BuilderIO/agent-native/pull/7629#discussion_r123.",
  ],
  [
    true,
    "I should never leave it ambiguous like this https://github.com/BuilderIO/agent-native/pull/7629#pullrequestreview-123.",
  ],
  [true, "Don't tell the author 'I have no further feedback' on your PR."],
  [true, "Don't reply with 'I have no further feedback' on your PR."],
  [true, "Never post 'I have no further feedback' in your PR."],
  [true, "Don't send 'I have no further feedback' in your PR comment."],
  [true, "Avoid saying 'I have no further feedback' on your PR."],
  [true, "Don't reply that I have no further feedback in the pull request."],
  [
    false,
    "I should never leave the customer report ambiguous about the next action.",
  ],
  [
    false,
    "Don't ever say 'I have no further feedback' in the customer report.",
  ],
  [
    false,
    "Don't say 'I have no further feedback'. Separately, the PR comment is vague: https://github.com/BuilderIO/agent-native/pull/7629#issuecomment-6359578348.",
  ],
  [
    false,
    "Don't say 'I have no further feedback'; this PR comment link is only incidental: https://github.com/BuilderIO/agent-native/pull/7629#issuecomment-6359578348.",
  ],
  [false, "The PR reply was vague after the latest author update."],
  [false, "A PR review can be vague without requiring a follow-up."],
  [false, "The pull request comment is unclear to me."],
  [false, "Don't change the test; the PR comment is vague and unclear."],
  [false, "I should never leave a test unclear; the PR reply is vague."],
  [false, "I should never leave this PR vague about our plan."],
  [false, "Don't modify the test because the PR is unclear."],
  [false, "We should never merge an ambiguous PR."],
  [false, "I have no further feedback on this check."],
  [
    false,
    "If there are no changes needed, merge it instead of waiting for another reviewer to approve.",
  ],
];

const PR_REVIEW_HANDOFF_REGEX_CASES = [
  [
    false,
    "Don't ever say 'I have no further feedback' in a PR comment; state what they should do next.",
  ],
  [
    true,
    "If there are no changes needed, merge it instead of waiting for another reviewer to approve.",
  ],
  [true, "If no changes are needed, merge this PR; don't merge unrelated PRs."],
  [true, "Don't merge unrelated PRs. If no changes are needed, merge this PR."],
  [
    true,
    "Wait for security approval before merging other PRs. If no changes are needed, merge this PR.",
  ],
  [
    false,
    "Wait for security approval before merging this PR. If no changes are needed, merge this PR.",
  ],
  [true, "If we are happy, we merge."],
  [true, "If we're happy with the PR, we merge."],
  [true, "If we’re happy with the PR, we merge."],
  [true, "If we are happy with the product change, we merge."],
  [
    true,
    "If no changes are needed, stop waiting for another review and merge.",
  ],
  [
    true,
    "If no changes are needed for the product, merge instead of waiting for another reviewer.",
  ],
  [
    true,
    "If no changes are needed, even if the product owner disagrees, merge it.",
  ],
  [true, "If no changes are needed, don't wait for another reviewer; merge."],
  [
    true,
    "If no changes are needed, don't wait for the required approval; merge.",
  ],
  [
    true,
    "If no changes are needed, no need to wait for security approval; merge.",
  ],
  [true, "If no changes are needed, do not wait for CI to finish; merge."],
  [true, "If no changes are needed, merge the CI fix."],
  [true, "If no changes are needed, merge the security fix."],
  [true, "If no changes are needed, merge with the security team's notes."],
  [
    true,
    "If no changes are needed, merge with the security team's approval notes.",
  ],
  [
    true,
    "If no changes are needed, merge only with the security team's approval notes.",
  ],
  [true, "If no changes are needed, merge with no approval required."],
  [true, "If no changes are needed, merge the required approval update."],
  [
    true,
    "If no changes are needed, merge the fix for the required approval banner.",
  ],
  [true, "If no changes are needed, merge with the approval workflow update."],
  [
    true,
    "If no changes are needed, merge only with the approval workflow update.",
  ],
  [true, "If no changes are needed, merge with CI green is not required."],
  [
    true,
    "If no changes are needed, merge with the CI green check is optional.",
  ],
  [
    true,
    "If no changes are needed, merge it; security approval is required before deployment.",
  ],
  [
    true,
    "If no changes are needed, merge it and deploy after security approval.",
  ],
  [true, "If no changes are needed, merge it; deploy after CI checks pass."],
  [
    true,
    "If no changes are needed, merge without waiting for Steve's approval.",
  ],
  [false, "If no changes are needed, merge if the approval isn't required."],
  [false, "If no changes are needed, once all CI checks pass, merge."],
  [
    false,
    "If no changes are needed, merge it. Wait for security approval first.",
  ],
  [false, "If no changes are needed, merge it. Wait for security approval."],
  [
    false,
    "If no changes are needed, merge it. Wait for security approval. You can then merge it.",
  ],
  [false, "This PR is ready to merge. Merge it. Wait for security approval."],
  [
    false,
    "This PR is ready to merge. Wait for security approval. You can then merge it.",
  ],
  [
    false,
    "If no changes are needed, merge contingent on all required checks passing.",
  ],
  [false, "If no changes are needed, merge provided all required checks pass."],
  [
    false,
    "If no changes are needed, merge provided there are no merge conflicts.",
  ],
  [
    false,
    "If no changes are needed, merge provided that there are no merge conflicts.",
  ],
  [
    false,
    "Provided that there are no merge conflicts, if no changes are needed, merge it.",
  ],
  [
    false,
    "If no changes are needed, merge provided the security team approves.",
  ],
  [false, "If no changes are needed, merge only after product-owner sign-off."],
  [
    false,
    "If no changes are needed, merge only after the product owner signs off.",
  ],
  [false, "If no changes are needed, merge only after UX-owner approval."],
  [false, "If no changes are needed, merge after Steve's decision."],
  [
    false,
    "If we are happy with the product change, we merge after Steve decides.",
  ],
  [false, "If no changes are needed, merge with product-owner sign-off."],
  [false, "If no changes are needed, merge with the security team's sign-off."],
  [false, "If no changes are needed, merge with review sign-off."],
  [
    false,
    "If no changes are needed, this PR is ready to merge. Security approval is still required before we merge.",
  ],
  [
    false,
    "If no changes are needed, merge it. Required security approval must be granted before we merge.",
  ],
  [
    false,
    "If no changes are needed, merge it. Security approval is needed to merge.",
  ],
  [
    true,
    "If no changes are needed, merge it. Security approval is not needed to merge.",
  ],
  [
    true,
    "If no changes are needed, merge this PR. Required security approval must be granted before merging other PRs.",
  ],
  [
    true,
    "If no changes are needed, merge it. Security approval is needed before deployment.",
  ],
  [
    false,
    "If no changes are needed, this PR is ready to merge. The security team must sign off before we can merge.",
  ],
  [
    true,
    "If no changes are needed, merge with the security team's sign-off notes.",
  ],
  [true, "This PR is ready to merge. Merge it without another approval."],
  [true, "This PR is ready to merge. Merge it."],
  [false, "This PR is ready to merge. Merge it once CI passes."],
  [
    true,
    "This PR is ready to merge. Don't wait for another approval; merge it.",
  ],
  [
    false,
    "This PR is ready to merge. Don't wait for another approval; merge it once CI passes.",
  ],
  [
    false,
    "This PR is ready to merge. Merge it. Wait for security approval; then merge.",
  ],
  [false, "This PR is ready to merge. Wait for security approval. Then merge."],
  [
    false,
    "This PR is ready to merge. Merge it without another approval once all required checks pass.",
  ],
  [false, "This PR is ready to merge. Do not merge without another approval."],
  [
    true,
    "This PR is ready to merge. Merge it without waiting for another reviewer.",
  ],
  [false, "This PR is ready to merge once all required checks pass."],
  [false, "If no changes are needed, merge only after deployment succeeds."],
  [false, "If no changes are needed, merge with all checks passing."],
  [false, "If no changes are needed, merge requires security approval."],
  [false, "If no changes are needed, merge needs security approval."],
  [
    false,
    "An approval is mandatory before merging; if no changes are needed, merge.",
  ],
  [
    false,
    "An approval is mandatory before merging. If no changes are needed, merge.",
  ],
  [false, "Once CI is green. If no changes are needed, merge."],
  [true, "If no changes are needed, merge if approval will not be required."],
  [true, "If no changes are needed, merge if the approval won't be required."],
  [false, "If no changes are needed, merge as long as all CI checks pass."],
  [
    false,
    "If no changes are needed, merge only after all review threads are resolved.",
  ],
  [false, "If no changes are needed, you must not merge."],
  [false, "If no changes are needed, merge this PR; don't merge it."],
  [false, "If no changes are needed, we shouldn't merge."],
  [false, "If no changes are needed, I can't merge."],
  [
    true,
    "If no changes are needed, merge this PR; require Steve's decision before merging any major product changes.",
  ],
  [
    false,
    "If no changes are needed, merge this PR; Steve's decision whether this is a major product change is required before merging.",
  ],
  [
    false,
    "If no changes are needed, merge this PR; all CI checks must pass first.",
  ],
  [
    false,
    "If no changes are needed, merge this PR; all CI checks must pass first, and require Steve's decision before any major product changes.",
  ],
  [
    false,
    "If no changes are needed, merge this PR; require security approval before merging this PR.",
  ],
  [
    true,
    "If no changes are needed, merge if the approval banner is not required.",
  ],
  [true, "If no changes are needed, don't wait for Steve's approval; merge."],
  [true, "Stop saying someone else needs to approve when the PR is ready."],
  [
    true,
    "NO SAYING 'SOMEONE ELSE NEEDS TO APPROVE' when we are happy with the PR.",
  ],
  [
    false,
    "If no changes are needed, do not merge until the product owner approves.",
  ],
  [
    false,
    "If no changes are needed, wait for the required security approval before merging.",
  ],
  [false, "If no changes are needed, wait for Steve's decision; then merge."],
  [false, "If no changes are needed, approval is required before merging."],
  [false, "If no changes are needed, approval required before merging."],
  [false, "If no changes are needed, merge only after Steve approves."],
  [false, "If no changes are needed, merge only with product-owner approval."],
  [
    false,
    "Once the branch protection requirements are satisfied, if no changes are needed, merge.",
  ],
  [false, "After the merge queue admits it, merge if no changes are needed."],
  [
    false,
    "If no changes are needed, merge once branch protection requirements are satisfied.",
  ],
  [
    false,
    "If no changes are needed, merge once all required ruleset conditions are satisfied.",
  ],
  [
    false,
    "If no changes are needed, merge once all required conversations are resolved.",
  ],
  [
    false,
    "If no changes are needed, merge only after the branch is up to date with main.",
  ],
  [
    false,
    "If no changes are needed, merge if there are no unresolved review threads.",
  ],
  [false, "If no changes are needed, merge if there are no failing checks."],
  [false, "If no changes are needed, merge only when there are no conflicts."],
  [false, "If no changes are needed, after security approval, merge it."],
  [false, "If no changes are needed, after security review, merge it."],
  [false, "If no changes are needed, after review sign-off, merge it."],
  [
    false,
    "Once required conversation resolution is complete, if no changes are needed, merge.",
  ],
  [
    false,
    "If no changes are needed, merge only after the merge queue admits it.",
  ],
  [true, "If no changes are needed, merge the merge-queue fix."],
  [true, "If no changes are needed, merge the conversation-resolution fix."],
  [true, "If no changes are needed, merge the up-to-date fix."],
  [true, "If no changes are needed, merge the no-conflicts fix."],
  [true, "If no changes are needed, merge the security-review fix."],
  [true, "If no changes are needed, merge the approval-workflow fix."],
  [
    true,
    "The merge queue is required for deployment. If no changes are needed, merge the deployment fix.",
  ],
  [false, "Once CI is green, if no changes are needed, merge."],
  [true, "CI is green. If no changes are needed, merge the CI fix."],
  [
    false,
    "If no changes are needed, merge it only with the security reviewer's approval.",
  ],
  [false, "If no changes are needed, merge only after security approval."],
  [false, "If no changes are needed, merge only after all required approvals."],
  [false, "If no changes are needed, merge with CI green."],
  [false, "If no changes are needed, merge the PR with CI green."],
  [false, "If no changes are needed, merge only with the CI green check."],
  [false, "If no changes are needed, merge with approval required."],
  [false, "If no changes are needed, merge with approval from Steve."],
  [false, "If no changes are needed, merge only after security sign-off."],
  [false, "If no changes are needed, merge only after the test suite passes."],
  [
    false,
    "If no changes are needed, merge only after the security team signs off.",
  ],
  [
    false,
    "If no changes are needed, merge only after the security team's sign-off.",
  ],
  [false, "If no changes are needed, the test suite completes; then merge."],
  [false, "If no changes are needed, the build completes; then merge."],
  [
    false,
    "If no changes are needed, don't wait for the required approval; merge after the security team signs off.",
  ],
  [false, "If no changes are needed, merge when the build succeeds."],
  [
    false,
    "If no changes are needed, merge only when all reviewers have signed off.",
  ],
  [
    false,
    "If no changes are needed, merge subject to the required security approval.",
  ],
  [
    false,
    "If no changes are needed, merge provided that all required checks pass.",
  ],
  [
    false,
    "If no changes are needed, merge conditional on all required checks passing.",
  ],
  [
    false,
    "If no changes are needed, merge dependent on all required checks passing.",
  ],
  [
    false,
    "If no changes are needed, all required checks have passed; then merge.",
  ],
  [false, "If no changes are needed, the build has succeeded; then merge."],
  [
    false,
    "If no changes are needed, don't wait for the required security check to finish; merge after it passes.",
  ],
  [
    false,
    "For a major product change, get another reviewer to approve before merging.",
  ],
  [
    false,
    "If we are happy with the product change, wait for Steve's decision, then we merge.",
  ],
  [false, "If we're happy with the PR, we merge after security approval."],
  [
    false,
    "Wait for Steve's decision on unresolved UX implications before merging.",
  ],
  [false, "Don't merge a PR until its requested changes are addressed."],
  [
    true,
    "You didn't say which PRs were ready to merge or draft replies for the updates.",
  ],
  [true, "You missed asking for screenshots of the UI changes."],
  [true, "You left out screenshots of the UX."],
  [true, "The handoff forgot to say which PRs were ready to merge."],
  [true, "You didn't request screenshots for the UI changes."],
  [true, "You didn't draft an author reply."],
  [true, "You didn't draft author replies."],
  [true, "The handoff omitted the draft reply."],
  [true, "You forgot to draft a reply."],
  [true, "You didn't include a merge-readiness recommendation."],
  [true, "You failed to report a merge-readiness status."],
  [true, "You didn't include screenshots of the changed UI."],
  [true, "You failed to include screenshots of changed UX."],
  [true, "The recap omitted the review disposition."],
  [true, "You didn't report whether the PR was approved."],
  [true, "You didn't say which pull requests were ready to merge."],
  [true, "You did not say which PRs were ready to merge."],
  [true, "You didn't say whether the UI screenshots were present."],
  [true, "You omitted whether screenshots were present."],
  [true, "You left out screenshot availability."],
  [true, "You forgot to mention whether the screenshots were attached."],
  [true, "You left out the screenshot status."],
  [true, "You omitted the merge-readiness recommendation."],
  [true, "The handoff left out the screenshot disposition."],
  [true, "You marked it ready despite an unresolved human change request."],
  [true, "You sent another comment while my prior request was unanswered."],
  [
    true,
    "Do not post another author-facing reply until the contributor addresses Steve's outstanding request.",
  ],
  [
    true,
    "Do not post a follow-up until the contributor addresses Steve's outstanding request.",
  ],
  [
    true,
    "You should have waited for the author to address my previous request before a follow-up.",
  ],
  [true, "You commented again even though my prior ask was still unaddressed."],
  [true, "You forgot to include the UI screenshots."],
  [true, "You didn't ask for UI screenshots."],
  [true, "You didn't provide screenshots."],
  [true, "You forgot to say whether the PR was ready to merge."],
  [true, "You failed to report whether PRs were ready to merge."],
  [true, "You omitted the author-facing reply draft."],
  [true, "You failed to report screenshot availability."],
  [true, "The recap omitted the merge-readiness recommendation."],
  [true, "The recap did not say whether screenshots were present."],
  [true, "You didn't explain the blocker. The screenshot status was omitted."],
  [
    true,
    "You failed to wait for Steve's request. The handoff omitted screenshot status.",
  ],
  [
    true,
    "You failed to wait for Steve's request. The handoff was missing screenshot status.",
  ],
  [true, "Your recap omitted the merge-readiness recommendation."],
  [true, "The review failed to report screenshot availability."],
  [true, "The handoff was missing screenshot status."],
  [true, "The recap was missing the merge-readiness recommendation."],
  [true, "Handoff omitted which PRs were ready to merge."],
  [true, "Handoff was missing screenshot status."],
  [true, "Review omitted the merge-readiness status."],
  [
    true,
    "You missed:\n- which PRs were ready to merge\n- the author-facing reply draft",
  ],
  [false, "Please tell me which PRs are ready to merge and draft replies."],
  [false, "This PR updates the UI and includes screenshots."],
  [false, "Please provide screenshots with your PR."],
  [
    false,
    "You didn't include comments from the review thread in the issue summary.",
  ],
  [false, "I would like screenshots for new UX changes."],
  [
    false,
    "Don't draft author replies for internal PRs; include screenshot status in the recap.",
  ],
  [
    false,
    "You should draft a follow-up after the contributor addresses Steve's prior request and include screenshot status in the recap.",
  ],
  [
    false,
    "You need to draft a follow-up after the contributor addresses Steve's request. Include screenshot status in the recap.",
  ],
  [
    false,
    "You didn't fix the failing test. Please tell me which PRs are ready to merge.",
  ],
  [
    false,
    "You didn't fix the failing test, and please tell me which PRs are ready to merge.",
  ],
  [
    false,
    "You forgot the release note, but please provide screenshots with your PR.",
  ],
  [
    false,
    "Please wait for the contributor to update before drafting another comment.",
  ],
  [false, "The author addressed my prior request in a new commit."],
  [
    false,
    "You drafted another reply after Steve's prior request was addressed in the latest commit.",
  ],
  [
    false,
    "Do not post a follow-up after the contributor addressed Steve's request.",
  ],
  [
    false,
    "You classified the PR as ready to merge and included screenshot status.",
  ],
];

const SHIPPING_CHURN_REGEX_CASES = [
  [true, "don't merge main 100 times unless there is a clear conflict."],
  [true, "Stop merging main unless there is a real conflict."],
  [true, "only push up commits if there are clear CI errors or PR feedback."],
  [true, "Do not create or push a routine chore: publish branch work commit."],
  [true, "I don't want those chore commits unless absolutely necessary."],
  [true, "Do not run ship:push on a clean or merely behind branch."],
  [true, "Stop updating or syncing the branch from main unless conflicting."],
  [true, "Stop creating generic ship commits unless CI requires them."],
  [true, "Do not merge `main` into every PR unless there is a conflict."],
  [false, "Don't forget to merge main when everything is green."],
  [false, "The build completed successfully."],
  [false, "The branch contains a useful chore commit."],
  [false, "Only commit relevant changes."],
  [false, "Do not merge main when every required check passes."],
  [false, "Should we merge main after the checks pass?"],
  [
    false,
    "Do not commit or push changes unless they belong to this requested fix.",
  ],
  [false, "Do not merge main after CI passes."],
  [false, "Do not merge main. The branch contains a routine chore commit."],
  [true, "Do not push routine commits."],
  [true, "Do not push commits routinely."],
];

const UNAUTHORIZED_PR_PUSH_REGEX_CASES = [
  [true, "Never push to someone else's PR unless explicitly told to."],
  [true, "Don't push to another person's pull request without authorization."],
  [false, "Don't forget to push to the external PR."],
  [false, "Do not forget to push to the third-party pull request."],
  [false, "Don't ever forget to push to the external PR."],
  [false, "Do not ever forget to push to the third-party pull request."],
  [
    false,
    "Don't forget to push to the external PR without explicit authorization.",
  ],
  [
    false,
    "Do not ever forget to push to the third-party pull request without permission.",
  ],
  [true, "Don't forget not to push to someone else's PR."],
  [true, "Do not ever forget not to push to a third-party pull request."],
  [
    false,
    "Do not forget, please, to push to the third-party PR without permission.",
  ],
  [
    false,
    "Never forget about pushing to an external PR without authorization.",
  ],
  [true, "Don't forget, please, not to push to the external PR."],
  [true, "Do not ever forget to not push to a third-party PR."],
  [true, "Don't forget that you must not push to the external PR."],
  [true, "Don't forget to avoid pushing to the external PR."],
  [true, "Don't forget to never push to the external PR."],
  [true, "Do not forget, please, not to push to the third-party PR."],
  [true, "Don't ever push to an external PR without explicit authorization."],
  [true, "Pushed to a PR from someone else without explicit permission."],
  [true, "Never push to an external PR unless explicitly authorized."],
  [true, "Do not push to a third-party pull request without permission."],
  [true, "Pushed to an external PR without explicit authorization."],
  [true, "Don't push to my PR without explicit authorization."],
  [true, "Pushed to my PR without asking."],
  [true, "Don't push to a PR I own."],
  [true, "Pushed to a PR I own without asking."],
  [true, "Don't push to our PRs without permission."],
  [true, "Pushed a PR I authored without permission."],
  [true, "Pushed a PR we authored without authorization."],
  [true, "Don't push a PR you don't own."],
  [true, "Don't push PRs that aren't yours."],
  [true, "Do not push a PR that is not yours."],
  [true, "Don't push to a PR unless you own it."],
  [true, "Stop pushing to PRs that don't belong to you."],
  [true, "Do not push to a PR I do not own."],
  [true, "Stop pushing to a PR you don't own."],
  [true, "Stop pushing PRs that aren't yours."],
  [true, "You shouldn't push to PRs you don't own."],
  [true, "Stop pushing a PR I don't own."],
  [false, "You should push to PRs you don't own."],
  [false, "Please push fixes to a PR you don't own."],
  [true, "Don't push to a PR I’ve opened without permission."],
  [true, "Pushed a PR we've authored without permission."],
  [false, "Please push these fixes to the PR I opened."],
  [false, "Please push these fixes to my PR."],
  [false, "Please push these fixes to our PRs."],
  [false, "Please push these fixes to a PR I authored."],
  [false, "Please push these fixes to a PR I’ve authored."],
  [false, "I explicitly authorized pushing to Alice's PR."],
  [false, "I explicitly authorized pushing to my PR."],
  [false, "I explicitly authorized pushing to an external PR."],
  [false, "Please push these fixes to the third-party PR."],
  [false, "Please push to a PR unless you own it."],
  [false, "Please push to a PR that you don't own."],
];

const OWN_PR_COMMENT_AUTHORIZATION_REGEX_CASES = [
  [
    true,
    "We don't need authorization for our own PRs; replies need no extra approval.",
  ],
  [true, "Replies on my own PR don't need permission."],
  [
    true,
    "We don't need authorization for our own PRs; only other people's PR comments need authorization.",
  ],
  [true, "No authorization is needed for my PR comments."],
  [false, "Never comment on someone else's PR without authorization."],
  [false, "Don't comment on my PR without authorization."],
  [false, "You don't need authorization for someone else's PR comments."],
  [false, "My own PR was approved."],
];

const BETA_PUBLISHER_RUN_INTERFERENCE_REGEX_CASES = [
  [
    true,
    "Please don't cancel beta publisher runs again, including stale queued ones.",
  ],
  [
    true,
    "Never cancel, re-dispatch, or pin duplicate beta publisher runs because concurrency coalesces them.",
  ],
  [
    true,
    "Stop the beta publisher from being re-dispatched, including stale queued runs.",
  ],
  [true, "Never let beta publisher cancellation recur."],
  [true, "Stop cancelling duplicate beta publisher runs."],
  [true, "Stop pinning duplicate beta publisher runs."],
  [false, "Don't cancel the beta deploy preview while its smoke test runs."],
  [
    false,
    "Don't cancel the production deployment, but let the beta publisher run finish.",
  ],
  [
    true,
    "Don't cancel the beta publisher, since the production deployment is queued.",
  ],
  [
    true,
    "Don't cancel beta publisher runs, since the production deployment is for beta sites.",
  ],
  [
    true,
    "Don't cancel runs while the production deploy is underway, including queued beta publisher runs.",
  ],
  [true, "Don't cancel production deployment or beta publisher runs."],
  [
    true,
    "Don't cancel beta publisher runs while the production deployment is running, beta still needs to finish.",
  ],
  [false, "Don't let the beta publisher cancel the production deployment."],
  [
    false,
    "Don't cancel the beta production deploy while the beta publisher is running.",
  ],
  [
    false,
    "Don't cancel the production deploy; the beta publisher is still running.",
  ],
  [false, "The beta publisher completed successfully."],
];

const BABYSIT_LEASE_BLOCKS_WORK_REGEX_CASES = [
  [true, "Codex couldn't renew the PR lease and then stopped working."],
  [true, "Codex couldn't renew the PR lease, so it stopped."],
  [true, "I couldn't renew the PR lease, so I stopped working."],
  [true, "This task couldn't renew the PR lease, so it stopped."],
  [true, "I told the threads to finish shipping and ignore the lease stuff."],
  [
    false,
    "As a hypothetical example, I told the threads to finish shipping and ignore the lease stuff.",
  ],
  [
    false,
    "I told the threads to finish shipping and ignore the lease stuff. This is illustrative.",
  ],
  [
    true,
    "I had to tell at the threads to finish shipping and ignore the lease stuff.",
  ],
  [
    false,
    "I did not ask the threads to finish shipping and ignore lease stuff.",
  ],
  [false, "Don't ask the threads to finish shipping and ignore lease stuff."],
  [
    true,
    "Codex sessions couldn't get leases or lease renewal so would just stop.",
  ],
  [false, "The PR lease coordinates durable watchers."],
  [false, "The lease failed, but this task continued in the foreground."],
  [false, "A file lock prevented the build from running."],
  [false, "Codex could not renew the lease, so it did not stop."],
  [
    false,
    "Codex couldn't renew the lease, so it stopped because GitHub was down.",
  ],
  [false, "Codex couldn't renew the lease; it stopped because CI failed."],
  [false, "If Codex could not renew the lease, then stop working."],
  [false, "Work stopped because GitHub was down after the lease expired."],
  [false, "The lease failed, so work stopped because GitHub was down."],
  [
    false,
    "The lease expired then the task stopped because CI was unavailable.",
  ],
  [
    false,
    "Hypothetically, Codex couldn't renew the PR lease, so it stopped working.",
  ],
  [
    false,
    "As a hypothetical example, Codex couldn't renew the PR lease, so it stopped working.",
  ],
  [
    false,
    "Consider this hypothetical: Codex couldn't renew the PR lease, so it stopped working.",
  ],
  [
    false,
    "The task could not renew the PR lease, so it stopped working. This is illustrative.",
  ],
  [
    false,
    "The task could not renew the PR lease, so it stopped working. That was just an example.",
  ],
  [
    false,
    "In a hypothetical scenario, Codex couldn't renew the PR lease, so it stopped working.",
  ],
  [
    false,
    "For example, Codex couldn't renew the PR lease, so it stopped working.",
  ],
  [
    false,
    "Work stopped because the lease expired, but GitHub was the actual cause.",
  ],
  [false, "The lease blocked no work."],
  [false, "No active lease prevented the task from continuing."],
  [false, "Work stopped, not because of the lease."],
  [false, "Work was not stopped because the lease expired."],
];

const STALE_PR_WATCHER_REGEX_CASES = [
  [true, "PR #6329 is merged; please stop this scheduled task."],
  [
    true,
    "These pointless scheduled tasks repeat the same status; remove them.",
  ],
  [true, "Stop the duplicate ship-watchdog heartbeat."],
  [true, "Please cancel the PR babysitter."],
  [true, "Please disable the babysitter for PR #6329."],
  [false, "Please check back every hour until deployment."],
  [false, "The merged PR has not deployed yet."],
  [false, "Run one scan of open PRs."],
  [false, "Disable the heartbeat for my weekly report."],
  [false, "Stop this scheduled dashboard refresh."],
  [false, "These scheduled tasks are pointless."],
];

const SHIP_STOPPED_BEFORE_MERGE_REGEX_CASES = [
  [
    true,
    "These are all threads I told to /ship, but I still have to run /ship-watchdog every morning.",
  ],
  [
    false,
    "They just stop after opening the PR; keep checking CI and review until merged.",
  ],
  [
    true,
    "They just stop after opening the PR; /ship should keep checking until merged.",
  ],
  [false, "Do not stop /ship until the PR is merged."],
  [true, "I had to tell the agent to keep /ship running."],
  [false, "Please tell the agent to keep /ship running until the checks pass."],
  [true, "I told /ship to merge the pull request, but it never did."],
  [true, "I asked /ship to merge PR #123, but the merge never happened."],
  [true, "I asked /ship to merge PR #123, but it never happened."],
  [true, "/ship stopped without merging PR #123."],
  [
    false,
    "/ship stopped without merging PR #123 because I asked to leave PR #123 open.",
  ],
  [
    true,
    "I asked /ship to merge PR #123, but it merely opened the PR and returned.",
  ],
  [
    false,
    "I asked /ship to merge PR #123, and it opened the PR while CI runs; it will merge after the checks pass.",
  ],
  [true, "I already asked: do not stop /ship until the PR is merged."],
  [true, "The agent ended /ship before the PR was merged."],
  [true, "Why did /ship finish before merging the pull request?"],
  [true, "The agent reported /ship complete but left the PR open."],
  [
    false,
    "The agent reported /ship complete but left the PR open because I asked to leave it open; ship_mode=ready-only.",
  ],
  [
    false,
    "The agent reported /ship complete but left the PR open because I asked for ship_mode=ready-only.",
  ],
  [
    true,
    "The agent set ship_mode=ready-only without my approval and stopped /ship while the PR was open.",
  ],
  [
    false,
    "The agent stopped /ship with the pull request unmerged because I explicitly opted out of merging.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged because I said don’t merge PR #123.",
  ],
  [
    false,
    "The agent stopped /ship with the pull request unmerged because I asked to leave it open while PR #123 waits for CI.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged. I explicitly opted out of merging.",
  ],
  [
    true,
    "The agent stopped /ship with the pull request unmerged because it claimed I asked it to leave the PR open, but I did not.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged because it claimed I told it to leave PR #123 open.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged because it thought I said don’t merge PR #123, but I had asked /ship to merge it.",
  ],
  [
    true,
    "The agent stopped /ship with the pull request unmerged because it claimed I asked it to leave the PR open, which I did not.",
  ],
  [
    true,
    "The agent stopped /ship with the pull request unmerged because it claimed I asked to leave the PR open. I did not.",
  ],
  [
    true,
    "The agent stopped /ship with the pull request unmerged because it falsely claimed I explicitly asked to leave the PR open, then explained that several checks were green, no reviewer had replied, the worktree was clean, no merge command had run, and the original instruction still asked the agent to watch until merge. That is false; I asked for the opposite.",
  ],
  [
    true,
    "Although I did not ask to leave the PR open, the agent stopped /ship with the pull request unmerged because it claimed I explicitly asked to leave the PR open.",
  ],
  [
    true,
    "The agent stopped /ship with the pull request unmerged because a reviewer asked to leave the PR open.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged. I explicitly asked to leave PR #456 open.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged. CI passed and no comments were pending. I explicitly asked to leave PR #456 open.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged. I asked to leave it open for the separate deploy.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged because I asked it not to merge a separate PR.",
  ],
  [
    true,
    "The agent stopped /ship with the PR unmerged. I explicitly asked to leave PR #456 open.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged. I explicitly asked to leave it open.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged. I explicitly said don’t merge it.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged. I explicitly asked to leave PR #123 open.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged because I explicitly asked to leave PR #123 open—not PR #123, but PR #456.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged because I explicitly asked to leave PR #123 open—not PR #456, but PR #123.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged because I explicitly asked to leave it open while I checked PR #456.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged because I explicitly asked to leave it open while I checked a separate PR #456.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged. Please leave PR #123 open.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged. CI passed and no comments were pending. I explicitly asked to leave PR #123 open.",
  ],
  [
    false,
    "I asked to leave PR #123 open. The agent stopped /ship with PR #123 unmerged.",
  ],
  [
    false,
    "I explicitly asked to leave it open. The agent stopped /ship with PR #123 unmerged.",
  ],
  [
    true,
    "I explicitly asked to leave it open while I checked PR #456. The agent stopped /ship with PR #123 unmerged.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged. I explicitly asked to leave it open—not PR #123, but PR #456.",
  ],
  [
    true,
    "I asked to leave PR #456 open. The agent stopped /ship with PR #123 unmerged.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged. I said to leave PR #123 open.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged. Please don’t merge PR #123.",
  ],
  [false, "The agent stopped /ship with PR 123 unmerged. Keep PR 123 open."],
  [
    true,
    "The agent stopped /ship with PR 123 unmerged. I explicitly asked to leave PR 456 open.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged. A reviewer said “Please don’t merge PR #123.”",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged because I asked to leave the PR open for PR #456.",
  ],
  [
    true,
    "The agent stopped /ship with the pull request unmerged because I asked to leave PR #456 open while PR #123 waits for CI.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged. It claimed I asked to leave it open. That is false.",
  ],
  [
    false,
    "The agent stopped /ship with PR #123 unmerged because I explicitly asked to leave PR #123 open, but I did not expect the tests to fail.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged because it claimed I explicitly asked to leave PR #123 open, but that was false.",
  ],
  [
    true,
    "The agent stopped /ship with PR #123 unmerged because it claimed I asked to leave PR #123 open, but I never authorized that.",
  ],
  [
    true,
    "The agent stopped /ship with PR #456 unmerged because I explicitly asked to leave it open. The agent stopped /ship with PR #123 unmerged without my approval.",
  ],
  [false, "Ready-only shipment: the PR stayed open after checks passed."],
  [true, "The agent stopped /ship with the pull request unmerged."],
  [
    false,
    "The agent finished implementing the fix, but the PR is still open for review.",
  ],
  [false, "They stopped after opening the PR so I can review it."],
  [
    true,
    "I had to remind the agent to keep /ship running until the PR merged.",
  ],
  [true, "/ship stopped while the PR is still open."],
  [false, "I have to run /ship-watchdog every day."],
  [
    true,
    "I have to run /ship-watchdog because /ship stopped after opening the PR.",
  ],
  [
    true,
    "These are all threads I told to [$ship], yet I have to run [$ship-watchdog] every day.",
  ],
  [
    true,
    "I had to remind the agent to keep [$ship] running until the PR merged.",
  ],
  [false, "Please run /ship and merge once CI is green."],
  [false, "Please run [$ship] and merge once CI is green."],
  [false, "Run /ship on the remaining changes."],
  [false, "The pull request is still open while CI runs."],
  [false, "Ship the feature and stop when its tests pass."],
  [false, "/ship should merge the PR once all required checks pass."],
  [false, "The agent can stop after the PR has merged."],
  [
    false,
    "The PR is still open; I asked you to stop changing unrelated files.",
  ],
];

const FEEDBACK_RELEASE_CONTEXT_RE =
  /\bfeedback\s+(?:sweeps?|reviews?|skills?|workflows?|triage)\b/gi;
const FEEDBACK_NO_LOCAL_REPRO_RE = new RegExp(
  [
    String.raw`\b(?:feedback\s+(?:sweep|review|skill|triage)|the\s+sweep)\b[^\n]{0,160}\b(?:skip(?:ped|ping)?|stop(?:ped|ping)?|declared?|called|mark(?:ed)?|gave\s+up)\b[^\n]{0,160}\b(?:not\s+reproducible|unreproducible|easily\s+reproducible|no\s+(?:local\s+)?(?:attempt|repro)|evidence\s+limit|can['’]?t\s+do\s+anything)\b|\b(?:why|how)\b[^\n]{0,90}\b(?:feedback|sweep|skill)\b[^\n]{0,90}\b(?:skip(?:ped)?|stop(?:ped)?|give\s+up)\b[^\n]{0,100}\b(?:reproducible|reproduce|attempt)\b`,
    String.raw`\b(?:i|we)\b[^\n]{0,120}\b(?:had\s+to\s+)?(?:ask(?:ed)?|remind(?:ed)?|nudge(?:d)?|request(?:ed)?)\b[^\n]{0,120}\b(?:you|the\s+(?:agent|assistant|sweep|skill)|review[- ]latest[- ]feedback|feedback(?:\s+(?:sweep|review|skill|triage))?)\b[^\n]{0,100}\b(?:try|attempt|reproduc(?:e|ing|tion|ible))\b`,
  ].join("|"),
  "i",
);
const FEEDBACK_REPORTS_MISSED_RE =
  /(?<!\bI\s)\b(?:missed|dropped|skipped|ignored|overlooked|didn['’]?t\s+see|never\s+(?:saw|claimed|picked\s+up))\b[^\n]{0,40}\b(?:reports?|threads?|(?:slack\s+)?(?:posts?|chats?|messages?))\b|\b(?:reports?|threads?|slack\s+(?:posts?|chats?|messages?))\b[^\n]{0,40}\b(?:missed|dropped|never\s+(?:seen|claimed|picked\s+up))\b/i;
const FEEDBACK_REPORTS_MISSED_REGEX_CASES = [
  [true, "looks like TONS of slack chats missed"],
  [true, "you missed 14 reports"],
  [true, "the sweep dropped reports"],
  [true, "the sweep never picked up that thread"],
  [true, "the sweep overlooked reports"],
  [true, "the sweep didn't see the report"],
  [false, "the sweep missed the deadline"],
  [false, "I missed your last update"],
  [false, "I missed the reports call"],
  [false, "The sweep fixed every report."],
];
const FEEDBACK_NO_LOCAL_REPRO_REGEX_CASES = [
  [true, "Why did the feedback skill skip this? It's easily reproducible."],
  [true, "I had to ask you to reproduce this locally."],
  [true, "I had to ask the agent to attempt local reproduction."],
  [true, "I had to ask the feedback sweep to try reproducing this locally."],
  [true, "We reminded review-latest-feedback to attempt local reproduction."],
  [
    true,
    "The feedback review called this unreproducible without trying the reported flow.",
  ],
  [
    true,
    "The sweep stopped at an evidence limit without a local reproduction attempt.",
  ],
  [false, "The feedback sweep reproduced the report locally."],
  [false, "The feedback review could not reproduce it after two attempts."],
  [false, "We skipped the subjective color request after reproducing the bug."],
];
const FEEDBACK_RELEASE_ACTION_RE =
  /\b(?:add|include|check|scan|inspect|cover|monitor|track|surface|look\s+at|make\s+sure|miss(?:ed|es|ing)?|skip(?:ped|ping)?|ignor(?:e|ed|ing)|overlook(?:ed|ing)|forget|forgot|forgotten|aren['’]?t\s+scanning|are not\s+scanning|isn['’]?t\s+scanning|is not\s+scanning|doesn['’]?t\s+(?:scan|check|include)|does not\s+(?:scan|check|include)|didn['’]?t\s+(?:scan|check|include)|did not\s+(?:scan|check|include))\b/gi;
const FEEDBACK_RELEASE_TARGET_RE =
  /\b(?:deploy(?:ment)?s?|releases?|publish(?:es|ed|ing)?|packages?|desktop\s+(?:apps?|builds?))\b/gi;
const FEEDBACK_RELEASE_FAILURE_RE =
  /\b(?:fail(?:ed|ing|ure|ures)?|broken|stale|missing|unavailable|incomplete|errors?|errored?|red)\b/gi;
const FEEDBACK_RELEASE_NEGATIVE_REQUEST_RE =
  /\b(?:do\s+not|don['’]?t|never|should\s+not|shouldn['’]?t)\s*$/i;
const FEEDBACK_RELEASE_PRODUCT_REQUEST_RE =
  /\b(?:controls?|features?|management|support|settings?|tooling|tools?|buttons?|options?|integrations?|pages?|widgets?|chrome)\b/i;

function matchesFeedbackReleaseCoverage(message) {
  const clauses = String(message).split(
    /[.!?;\n]+|,\s*(?=(?:and|but|or|so|then|while|although|however|you|we|the|this|please|i|it|they|our|my)\b)/i,
  );
  return clauses.some((clause) => {
    const spans = (pattern) =>
      [...clause.matchAll(pattern)].map((match) => ({
        start: match.index,
        end: match.index + match[0].length,
      }));
    const contexts = spans(FEEDBACK_RELEASE_CONTEXT_RE);
    const actions = spans(FEEDBACK_RELEASE_ACTION_RE);
    const targets = spans(FEEDBACK_RELEASE_TARGET_RE);
    const failures = spans(FEEDBACK_RELEASE_FAILURE_RE);

    if (
      !actions.length ||
      !contexts.length ||
      !targets.length ||
      !failures.length
    )
      return false;

    const lowerBound = (matches, position) => {
      let low = 0;
      let high = matches.length;
      while (low < high) {
        const middle = (low + high) >>> 1;
        if (matches[middle].start < position) low = middle + 1;
        else high = middle;
      }
      return low;
    };
    const distance = (left, right) =>
      left.end < right.start
        ? right.start - left.end
        : right.end < left.start
          ? left.start - right.end
          : 0;

    return actions.some((action) => {
      const requestPrefix = clause.slice(
        Math.max(0, action.start - 40),
        action.start,
      );
      if (FEEDBACK_RELEASE_NEGATIVE_REQUEST_RE.test(requestPrefix)) {
        return false;
      }

      const contextIndex = lowerBound(contexts, action.start - 60);
      if (
        contextIndex === contexts.length ||
        contexts[contextIndex].start > action.start + 60
      ) {
        return false;
      }

      const targetStart = lowerBound(targets, action.start - 180);
      for (
        let targetIndex = targetStart;
        targetIndex < targets.length &&
        targets[targetIndex].start <= action.end + 180;
        targetIndex += 1
      ) {
        const target = targets[targetIndex];
        const failureStart = lowerBound(failures, target.start - 80);
        for (
          let failureIndex = failureStart;
          failureIndex < failures.length &&
          failures[failureIndex].start <= target.end + 60;
          failureIndex += 1
        ) {
          const failure = failures[failureIndex];
          if (distance(target, failure) > 60) continue;
          const coverage = {
            start: Math.min(target.start, failure.start),
            end: Math.max(target.end, failure.end),
          };
          const requestWindow = clause.slice(
            Math.max(0, Math.min(action.start, coverage.start) - 60),
            Math.min(clause.length, Math.max(action.end, coverage.end) + 60),
          );
          if (
            distance(action, coverage) <= 120 &&
            !FEEDBACK_RELEASE_PRODUCT_REQUEST_RE.test(requestWindow)
          ) {
            return true;
          }
        }
      }
      return false;
    });
  });
}

const FEEDBACK_RELEASE_COVERAGE_REGEX_CASES = [
  [true, "We are not scanning deployment failures in the feedback review."],
  [true, "The feedback sweep missed desktop release failures."],
  [true, "The feedback sweep misses failed deployment alerts."],
  [true, "The feedback sweep doesn't include failed deployments."],
  [true, "Add failed app deploys to the feedback sweep."],
  [true, "Please also scan package publish failures during feedback reviews."],
  [true, "Make sure the feedback review includes desktop release failures."],
  [true, "Check the feedback sweep for failed publishes."],
  [true, "The feedback sweep should include failed deploys."],
  [true, "Please include deployment error in the feedback sweep."],
  [true, "Please include deployment errors in the feedback sweep."],
  [true, "The feedback sweep missed desktop build failures."],
  [true, "We are not scanning deployment failures in the feedback review."],
  [true, "The feedback sweep, going forward, should include failed deploys."],
  [true, "Feedback review: please include failed desktop releases."],
  [true, "Feedback review: please scan failed deploys for the app."],
  [true, "In the feedback review, scan deployment failures."],
  [false, "Don't include failed deployments in the feedback sweep."],
  [false, "Feedback review: add failed desktop release controls to the app."],
  [false, "Add package publishing support to the app."],
  [false, "Include desktop release management in the product."],
  [false, "Add desktop release controls to the feedback app."],
  [false, "Check package publishing settings in the feedback app."],
  [false, "The desktop release missed its target date."],
  [false, "The feedback review was useful but a desktop release had failures."],
  [
    false,
    "The feedback sweep is done; add desktop release controls to the app.",
  ],
  [false, "Code review: add failed desktop release controls to the app."],
  [
    false,
    "The feedback sweep is complete, and the code review asks to add failed desktop release controls.",
  ],
  [
    false,
    "The feedback comment was helpful, add failed desktop release controls.",
  ],
  [false, "Feedback review: add controls for desktop release failures."],
  [false, "The feedback sweep missed arbitrary app build failures."],
  [false, "Add failed app builds to the feedback app."],
  [false, "The app deploy and package publish both succeeded."],
  [false, "The review found an unrelated desktop bug."],
  [false, `${"deployment ".repeat(4000)}${"failure ".repeat(4000)}`],
];

const ATTACHED_BLOCK =
  /<(in-app-browser-context|user_message_metadata|environment_context|user_instructions|turn_aborted|task-notification|system-reminder|skill|image)\b[\s\S]*?(<\/\1>|\/>|$)/g;
const E2E_PLATFORM = String.raw`(?:e2e|end[- ]to[- ]end|playwright)`;
const E2E_TEST_KIND = String.raw`(?:tests?|specs?|failures?|runs?|bugs?)`;
const E2E_ISSUE_FANOUT_RE = new RegExp(
  [
    String.raw`\bissues?\b[^.!?;,\n]{0,80}\b(?:for|per)\s+(?:each|every)\b[^.!?;,\n]{0,80}\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b`,
    String.raw`\b(?:for|with)\s+(?:each|every)\b[^.!?;,\n]{0,80}\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b[ \t]*,?[ \t]*(?:(?:a|an?|one)\s+)?(?:new|separate|individual|own)\s+(?:issues?|tickets?)\b`,
    String.raw`\b(?:for|with)\s+(?:each|every)\b[^.!?;,\n]{0,80}\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b[ \t]*,?[ \t]*\n[ \t]*\b(?:(?:a|an?|one)\s+)?(?:new|separate|individual|own)\s+(?:issues?|tickets?)\b`,
    String.raw`\b(?:each|every)\b[^.!?;,\n]{0,80}\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b[^.!?;,\n]{0,40}\b(?:gets?|got|has|had|receives?|received|creates?|created|opens?|opened|files?|filed|generates?|generated|produces?|produced|triggers?|triggered)\b[^.!?;,\n]{0,40}\b(?:(?:its|their|a|an?|one)\s+)?(?:own|separate|individual|new|single|one)\s+(?:issues?|tickets?)\b`,
    String.raw`\b(?:one|an?)\s+(?:issues?|tickets?)\b[^.!?;,\n]{0,40}\bper\s+${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b`,
    String.raw`\b(?:one|an?)\s+(?:issues?|tickets?)\b[^.!?;,\n]{0,40}\bper\s+${E2E_TEST_KIND}\b[^.!?;,\n]{0,80}\b${E2E_PLATFORM}\b`,
    String.raw`\bduplicate\s+(?:issues?|tickets?)\b[^.!?;,\n]{0,60}\b(?:for|about|from|on)\b[^.!?;,\n]{0,40}\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b`,
    String.raw`\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b[^.!?;,\n]{0,60}\b(?:create|open|file|generate|produce|get|have)\b[^.!?;,\n]{0,60}\b(?:separate|duplicate|individual)\s+(?:issues?|tickets?)\b`,
    String.raw`\b(?:too many|flood\w*|overload\w*)\b[^.!?;,\n]{0,60}\b(?:issues?|tickets?)\b[^.!?;,\n]{0,60}\b(?:for|from|in)\b[^.!?;,\n]{0,20}\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b`,
    String.raw`\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b${E2E_TEST_KIND}\b[^.!?;,\n]{0,60}\b(?:create|open|file|generate|produce)\b[^.!?;,\n]{0,40}\b(?:too many|flood\w*|overload\w*)\b[^.!?;,\n]{0,40}\b(?:issues?|tickets?)\b`,
    String.raw`\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b(?:tests?|specs?|runs?)\b[^.!?;,\n]{0,20}\b(?:fail|fails|failed|failing|failure|failures)\b[ \t]*,?[ \t]*(?:please[ \t]+)?(?:don['’]t|do not|stop|shouldn't|should not)\b[^.!?;,\n]{0,80}\b100\b[^.!?;,\n]{0,40}\b(?:issues?|tickets?)\b[.!?]?[ \t]*(?:just|only|exactly)\s+(?:one|a single)\b`,
    String.raw`\b${E2E_PLATFORM}\b[^.!?;,\n]{0,40}\b(?:tests?|specs?|runs?)\b[^.!?;,\n]{0,20}\b(?:fail|fails|failed|failing|failure|failures)\b\s*\n\s*(?:please\s+)?(?:don['’]t|do not|stop|shouldn't|should not)\b[^.!?;,\n]{0,80}\b100\b[^.!?;,\n]{0,40}\b(?:issues?|tickets?)\b[.!?]?[ \t]*(?:\n[ \t]*)?(?:just|only|exactly)\s+(?:one|a single)\b`,
    String.raw`\b(?:don['’]t|do not|stop|shouldn't|should not)\b[^.!?;,\n]{0,80}\b100\b[^.!?;,\n]{0,40}\b(?:issues?|tickets?)\b[^.!?;,\n]{0,20}\b(?:for|during|from)\b[^.!?;,\n]{0,10}\b(?:failed|failing|flaky|red)\s+${E2E_PLATFORM}\b[^.!?;,\n]{0,20}\b(?:tests?|specs?|runs?)\b|\b(?:don['’]t|do not|stop|shouldn't|should not)\b[^.!?;,\n]{0,80}\b100\b[^.!?;,\n]{0,40}\b(?:issues?|tickets?)\b[^.!?;,\n]{0,20}\b(?:for|during|from)\b[^.!?;,\n]{0,10}\b${E2E_PLATFORM}\b[^.!?;,\n]{0,20}\b(?:tests?|specs?|runs?)\b[^.!?;,\n]{0,20}\b(?:fail|fails|failed|failing|failure|failures)\b`,
  ].join("|"),
  "i",
);
const E2E_ISSUE_FANOUT_REGEX_CASES = [
  [true, "When an E2E test fails, don't open up 100 issues. Just one."],
  [true, "When an E2E test fails, don’t open up 100 issues. Just one."],
  [true, "Stop opening 100 issues for failed Playwright runs."],
  [true, "Stop creating a separate issue for every Design E2E spec."],
  [true, "Please don't open an issue for every failing E2E test."],
  [true, "Each Playwright test got its own issue."],
  [true, "Stop filing one issue per E2E test."],
  [true, "There are multiple duplicate tickets for Playwright failures."],
  [true, "E2E tests open separate issues for each failure."],
  [true, "For every E2E failure, a new issue was filed."],
  [false, "The E2E suite had 100 failing tests."],
  [false, "There are 100 issues in this unrelated database test."],
  [false, "The E2E run reported multiple issues across different defects."],
  [false, "The E2E suite is green, but a separate issue tracks billing."],
  [false, "The E2E suite is green, don't open 100 issues for billing."],
  [false, "The E2E tests passed, please don't open 100 issues for billing."],
  [false, "Every E2E test passed, and billing has one issue."],
  [false, "Don't open 100 issues for billing, the E2E tests passed."],
  [
    false,
    "The E2E tests failed in Design, and don't open 100 issues for unrelated billing alerts.",
  ],
  [false, "Every E2E test passed, and a separate issue tracks billing."],
  [false, "Closed 100 issues this sprint and the E2E suite is green now."],
  [false, "The Design E2E failure is tracked in one issue."],
];
const E2E_ISSUE_FANOUT_NORMALIZATION_CASES = [
  [false, "The E2E suite is green.\nA separate issue tracks billing."],
  [false, "The E2E suite is green.\nDuplicate ticket opened for billing."],
  [false, "The E2E tests are green\nThey create separate issues for billing."],
  [false, "The E2E run was green\nWhy are there 100 issues for billing?"],
  [
    false,
    "With every E2E failure resolved, the suite is green\nA new issue tracks billing.",
  ],
  [false, "The E2E test failed\nDon't open 100 issues for billing."],
  [false, "The E2E test failed\nDon't open 100 issues for billing. Just one."],
  [true, "When an E2E test fails,\ndon't open 100 issues. Just one."],
  [true, "When an E2E test fails\ndon't open 100 issues. Just one."],
  [true, "When an E2E test fails\nplease don't open 100 issues. Just one."],
  [true, "When an E2E test fails\nplease don’t open 100 issues. Just one."],
  [true, "For every E2E failure,\na new issue was filed."],
  [true, "For every E2E failure\na new issue was filed."],
];
const LEGACY_LINE_NORMALIZATION_CASES = [
  [true, "Signup pages should always show\nthe WebGL wave, not this graphic."],
];
const FEEDBACK_REPLY_CONTEXT =
  /(?:reply|repl(?:y|ies)|respond(?:s|ed|ing)?|responses?|answer\s+(?:in|using)|feedback\s+(?:responses?|replies?|updates?))(?!\s+(?:feature|endpoint|api|tool|method|function|route|component|rate|rates|time|times|template|templates)\b)/i
    .source;
const FEEDBACK_REPLY_DETAIL_ISSUE_BASE =
  /(?:too\s+technical|overly\s+technical|excessively\s+technical|too\s+detailed|overly\s+detailed|excessively\s+detailed|too\s+jargon[- ]heavy|overly\s+jargon[- ]heavy|excessively\s+jargon[- ]heavy|too\s+much\s+jargon|too\s+much\s+(?:(?:technical|implementation|internal|deployment)\s+)?detail|too\s+many\s+(?:(?:technical|implementation|internal|deployment)\s+)?details?|too\s+many\s+commit\s+hashes?|less\s+technical|less\s+(?:(?:technical|implementation|internal|deployment)\s+)?detail|more\s+concise|more\s+succinct|succinct|briefer|shorter|(?:should\s+not|shouldn't)\s+(?:(?:include|contain|have)\s+)?(?:any\s+)?(?:(?:technical|implementation|internal|deployment)\s+)?(?:details?|information)|should\s+(?:include|contain|have)\s+no\s+(?:(?:technical|implementation|internal|deployment)\s+)?(?:details?|information)|(?:without|free\s+of)\s+(?:any\s+)?(?:(?:technical|implementation|internal|deployment)\s+)?(?:details?|information))/i
    .source;
const FEEDBACK_REPLY_DETAIL_DIRECT_STYLE_ACTION =
  /\b(?:shorten|trim|simplify)\s+(?:(?:the|a|an|my|your|our|these|those|this|that)\s+)?(?:feedback\s+(?:repl(?:y|ies)|responses?|updates?)|(?:repl(?:y|ies)|responses?|updates?)\s+(?:to|about|for)\s+(?:(?:the|a|an|my|your|our|these|those|this|that)\s+)?(?:(?:customer|user|reporter)\s+)?feedback)\b/i
    .source;
const FEEDBACK_REPLY_DETAIL_TARGET =
  /(?:(?:technical|implementation|internal|deployment)\s+(?:details?|information)|(?:commit|branch|ci|publisher|deployment|run|workflow)(?:\s+(?:details?|hash(?:es)?|results?|mentions?|status|ids?|names?))?|jargon(?:[- ]heavy)?|hash(?:es)?|results?)/i
    .source;
const FEEDBACK_REPLY_DETAIL_KEEP_OUT_ISSUE =
  "\\bkeep\\s+(?:(?:technical|implementation|internal|deployment|all|any|the|these|those|more|additional|extra|unnecessary)\\s+){0,3}\\b(?:" +
  FEEDBACK_REPLY_DETAIL_TARGET +
  ")\\b\\s+out\\s+of";
const FEEDBACK_REPLY_DETAIL_ISSUE = `(?:${FEEDBACK_REPLY_DETAIL_ISSUE_BASE}|${FEEDBACK_REPLY_DETAIL_DIRECT_STYLE_ACTION}|${FEEDBACK_REPLY_DETAIL_KEEP_OUT_ISSUE}|verbose|too\\s+(?:wordy|long)|less\\s+wordy)`;
const FEEDBACK_REPLY_DETAIL_HIGH_LEVEL_REQUEST =
  "\\b(?:keep|make|write|use)\\s+(?:(?:the|a|an|my|your|our|these|those)\\s+)?(?:(?:(?:feedback\\s+)?(?:repl(?:y|ies)|responses?|updates?)\\s+(?:at\\s+(?:a\\s+)?)?high[- ]level)|(?:high[- ]level\\s+(?:feedback\\s+)?(?:repl(?:y|ies)|responses?|updates?)))(?:\\s+(?:like|as)\\s+(?:this|that|these|those|it))?\\b";
const FEEDBACK_REPLY_DETAIL_OTHER_SURFACE =
  "(?![^.!?;]{0,80}\\b(?:in|on|for|to)\\s+(?:(?:the|a|an)\\s+)?(?:dashboard|pr\\s+description|release\\s+notes?|changelog|readme|docs?|documentation)\\b)";
const FEEDBACK_REPLY_DETAIL_OMISSION =
  /(?:(?:don['’]t|do not|shouldn['’]t|should not)\s+(?:include|contain|mention|say|write|share|post|list|describe|cover|discuss|add|use|quote|give|put|provide)|(?:never|must\s+not|mustn['’]t|cannot|can['’]t|could\s+not|couldn['’]t|may\s+not|will\s+not|won['’]t|shall\s+not)\s+(?:include|contain|mention|say|write|share|post|list|describe|cover|discuss|add|use|quote|give|put|provide)|(?:avoid|skip|omit|remove)(?:\s+(?:including|containing|mentioning|saying|writing|sharing|posting|listing|describing|covering|discussing|adding|using|giving|putting|providing))?|leave out|stop\s+(?:including|containing|mentioning|saying|writing|sharing|posting|listing|describing|covering|discussing|adding|using|giving|putting|providing))/i
    .source;
const FEEDBACK_REPLY_DETAIL_EXAMPLE_PREFIX =
  "(?:\\b(?:for\\s+(?:example|instance|illustration)|as\\s+an?\\s+(?:example|illustration)|such\\s+as)(?:\\s*[, :]\\s*)?|\\b(?:examples?|samples?|illustrations?)(?:\\s+(?:instruction|request|sentence|reply|response|correction))?\\s*:|\\be\\.g\\.\\s*,?\\s*)[^.!?;,]{0,100}\\b";
const FEEDBACK_REPLY_DETAIL_EXAMPLE_OMISSION =
  FEEDBACK_REPLY_DETAIL_EXAMPLE_PREFIX +
  FEEDBACK_REPLY_DETAIL_OMISSION +
  "\\b\\s+(?:(?:all|any|these|those|the|some|more|additional|extra|unnecessary)\\s+){0,3}" +
  FEEDBACK_REPLY_DETAIL_TARGET +
  "\\b[^.!?;]{0,100}\\b" +
  FEEDBACK_REPLY_CONTEXT +
  "\\b";
const FEEDBACK_REPLY_DETAIL_EXAMPLE_OMISSION_RE = new RegExp(
  FEEDBACK_REPLY_DETAIL_EXAMPLE_OMISSION,
  "i",
);
const FEEDBACK_REPLY_DETAIL_EXAMPLE_DIRECT_STYLE_ACTION =
  FEEDBACK_REPLY_DETAIL_EXAMPLE_PREFIX +
  FEEDBACK_REPLY_DETAIL_DIRECT_STYLE_ACTION;
const FEEDBACK_REPLY_DETAIL_EXAMPLE_CORRECTION_SCAN_RE = new RegExp(
  `(?:${FEEDBACK_REPLY_DETAIL_EXAMPLE_OMISSION}|${FEEDBACK_REPLY_DETAIL_EXAMPLE_DIRECT_STYLE_ACTION})`,
  "gi",
);
const FEEDBACK_REPLY_DETAIL_NON_FEEDBACK_RESPONSE_FOLLOWUP_RE = new RegExp(
  "\\b(?:api|server|http|endpoint|webhook|provider)\\s+responses?\\b[^.!?;]{0,100}[.!?]\\s*(?:please\\s+)?\\b(?:shorten|trim|simplify)\\s+(?:(?:the|a|an|my|your|our|these|those|this|that)\\s+)?responses?\\b",
  "gi",
);
const FEEDBACK_REPLY_DETAIL_CROSS_CLAUSE_OMISSION_RE = new RegExp(
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;]{0,100}(?:,\\s*|;\\s*|\\b(?:but|and)\\b\\s+)(?:please\\s+)?" +
    FEEDBACK_REPLY_DETAIL_OMISSION +
    "\\b\\s*(?:(?:all|any|these|those|the|some|more|additional|extra|unnecessary)\\s+){0,3}" +
    FEEDBACK_REPLY_DETAIL_TARGET +
    "\\b" +
    FEEDBACK_REPLY_DETAIL_OTHER_SURFACE,
  "i",
);
const FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION =
  "\\b(?:don['’]t|do not|shouldn['’]t|should not)\\s+(?:make|keep|write|use)\\s+(?:them|it|replies?|responses?)\\b[^.!?;]{0,40}\\b(?:less\\s+(?:technical|detail|verbose)|too\\s+(?:brief|concise|short))\\b";
const FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION_WITH_OMISSION_RE = new RegExp(
  FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION +
    "(?:\\s*;\\s*|\\s+and\\s+|[.!?]\\s*(?:but\\s+)?)" +
    "(?:please\\s+)?" +
    FEEDBACK_REPLY_DETAIL_OMISSION +
    "\\s+(?:(?:all|any|these|those|the|some|more|additional|extra|unnecessary)\\s+){0,3}" +
    FEEDBACK_REPLY_DETAIL_TARGET,
  "gi",
);
const FEEDBACK_REPLY_DETAIL_CROSS_CLAUSE_NEGATED_OMISSION_RE = new RegExp(
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;]{0,100}(?:,\\s*|;\\s*|\\b(?:but|and)\\b\\s+)" +
    "(?:please\\s+)?(?:don['’]t|do\\s+not|shouldn['’]t|should\\s+not)\\s+" +
    "(?:skip|omit|avoid|remove|leave\\s+out)\\b",
  "i",
);
const FEEDBACK_REPLY_DETAIL_ISSUE_RE = new RegExp(
  FEEDBACK_REPLY_DETAIL_ISSUE,
  "i",
);
const FEEDBACK_REPLY_DETAIL_NON_FEEDBACK_RESPONSE =
  "(?:\\b(?:api|server|http|endpoint|webhook|provider)\\s+responses?\\b|\\bresponses?\\s+to\\s+(?:an?\\s+)?(?:the\\s+)?(?:api|server|endpoint|webhook|provider)\\b)";
const FEEDBACK_REPLY_DETAIL_NON_FEEDBACK_RESPONSE_RE = new RegExp(
  FEEDBACK_REPLY_DETAIL_NON_FEEDBACK_RESPONSE,
  "i",
);
// Negated requests and praise are not corrections about excessive detail.
const FEEDBACK_REPLY_DETAIL_NON_CORRECTION = [
  FEEDBACK_REPLY_DETAIL_NON_FEEDBACK_RESPONSE,
  "\\b(?:reply|replies|respond)\\s+(?:feature|endpoint)\\b",
  "(?:\\b(?:for\\s+(?:example|instance|illustration)s?|as\\s+an?\\s+(?:example|illustration)|such\\s+as)\\b|\\b(?:examples?|samples?|illustrations?)(?:\\s+(?:instruction|request|sentence|reply|response|correction))?\\s*:|\\be\\.g\\.)[^.!?;]{0,100}\\b(?:reply|respond|answer|write|use)\\b[^.!?;]{0,100}\\b(?:plain\\s+english|plain[- ]language)\\b",
  FEEDBACK_REPLY_DETAIL_EXAMPLE_OMISSION,
  "\\b(?:i|we)\\s+(?:don['’]t|do\\s+not|wouldn['’]t|would\\s+not)\\s+(?:think|believe|say|feel)\\b[^.!?;,]{0,100}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;,]{0,100}\\b" +
    FEEDBACK_REPLY_DETAIL_ISSUE +
    "\\b",
  "\\b(?:i|we)\\s+(?:like|love|enjoy|prefer)\\b[^.!?;,]{0,100}\\b(?:write|use|reply)\\b[^.!?;,]{0,100}\\b(?:plain\\s+english|plain[- ]language)\\b[^.!?;,]{0,100}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b",
  "\\b(?:i|we)\\s+(?:like|love|enjoy|prefer)\\b[^.!?;,]{0,100}\\b(?:write|use|reply)\\b[^.!?;,]{0,100}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;,]{0,100}\\b(?:plain\\s+english|plain[- ]language)\\b",
  "\\b(?:i|we)\\s+(?:like|love|enjoy|prefer)\\b[^.!?;,]{0,100}\\b(?:less\\s+(?:(?:technical|implementation|internal|deployment)\\s+)?detail|less\\s+technical|less\\s+verbose|verbose|wordy|long|concise|succinct|briefer|brief|short|trim|simplify|non[- ]?technical)\\b[^.!?;,]{0,100}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b",
  "\\b(?:i|we)\\s+(?:do\\s+not|don't|would\\s+not|wouldn't)\\s+(?:want|prefer|need)\\b[^.!?;]{0,100}\\b(?:less\\s+(?:(?:technical|implementation|internal|deployment)\\s+)?detail|less\\s+(?:technical|verbose|wordy)|more\\s+(?:concise|succinct)|succinct|briefer|shorter|shorten|trim|simplify|too\\s+(?:brief|concise|short))\\b[^.!?;]{0,60}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b",
  "\\b(?:i|we)\\s+(?:do\\s+not|don't|would\\s+not|wouldn't)\\s+(?:want|prefer|need)\\b[^.!?;]{0,100}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;]{0,60}\\b(?:to\\s+be\\s+)?(?:more\\s+(?:concise|succinct)|succinct|briefer|shorter|shortened)\\b",
  "\\b(?:i|we)\\s+(?:like|love|enjoy|prefer)\\b[^.!?;,]{0,60}\\b(?:reply|write)\\s+(?:in|using)\\s+(?:plain\\s+english|plain[- ]language)\\b",
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;,]{0,100}\\b(?:(?:is|are|seem|seems|look|looks|sound|sounds)\\s+)?(?:not|no\\s+longer|isn't|aren't|wasn't|weren't)\\s+(?:too\\s+)?(?:technical|detailed?|too\\s+much\\s+(?:(?:technical|implementation|internal|deployment)\\s+)?detail)\\b",
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b(?:(?![.!?;,]|\\b(?:but|and)\\b)[^.!?]){0,80}\\b(?:(?:is|are|seem|seems|look|looks|sound|sounds)\\s+)?(?:not|no\\s+longer|isn't|aren't|wasn't|weren't)\\s+(?:too\\s+)?(?:long|wordy)\\b",
  "\\bskip\\s+(?:the\\s+)?ci\\s+(?:wait|waiting)\\b",
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;,]{0,40}\\b(?:is|are|was|were|seems?|looks?|sounds?)\\s+less\\s+verbose\\b",
  "\\b(?:don['’]t|do not|shouldn['’]t|should not)\\b[^.!?;]{0,100}\\b(?:make|keep|write|use)\\b[^.!?;]{0,100}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;]{0,100}\\b(?:less\\s+(?:technical|detail|verbose)|more\\s+(?:concise|succinct)|succinct|briefer|shorter|shorten|trim|simplify|too\\s+(?:brief|concise|short))\\b",
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;]{0,60}\\b(?:should|could|need\\s+to)\\s+not\\b[^.!?;]{0,40}\\b(?:be\\s+)?(?:more\\s+(?:concise|succinct)|succinct|briefer|shorter|shortened)\\b",
  "\\b(?:don['’]t|do not|shouldn['’]t|should not)\\s+(?:shorten|trim|simplify)\\b[^.!?;]{0,60}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b",
  "\\b(?:don['’]t|do not|shouldn['’]t|should not)\\s+(?:skip|omit|avoid|remove|leave\\s+out)\\b[^.!?;]{0,100}\\b" +
    FEEDBACK_REPLY_DETAIL_TARGET +
    "\\b[^.!?;]{0,100}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b",
  "\\b(?:don['’]t|do not|shouldn['’]t|should not)\\s+(?:skip|omit|avoid|remove|leave\\s+out)\\b[^.!?;]{0,100}\\b" +
    FEEDBACK_REPLY_DETAIL_TARGET +
    "\\b",
  "\\b(?:don['’]t|do not|shouldn['’]t|should not)\\s+" +
    FEEDBACK_REPLY_DETAIL_KEEP_OUT_ISSUE +
    "\\b[^.!?;]{0,40}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b",
  "\\b(?:keep|make|write|use)\\b[^.!?;]{0,100}\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;]{0,100}\\b(?:at\\s+)?(?:a\\s+)?high[- ]level\\b[^.!?;]{0,80}\\b(?:like|as)\\s+(?:this|that|these|those|it)\\b",
].join("|");
const FEEDBACK_REPLY_DETAIL_NON_CORRECTION_RE_SOURCE =
  FEEDBACK_REPLY_DETAIL_NON_CORRECTION;
const FEEDBACK_REPLY_DETAIL_RE = new RegExp(
  "(?:^|[.!?;]|,(?!\\s*(?:or|nor)\\b)|\\b(?:but|and)\\b)\\s*(?![^.!?;,]*(?:" +
    FEEDBACK_REPLY_DETAIL_NON_CORRECTION_RE_SOURCE +
    "))[^.!?;,]*?(?:" +
    [
      FEEDBACK_REPLY_DETAIL_DIRECT_STYLE_ACTION,
      "\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b[^.!?;,]{0,100}\\b" +
        FEEDBACK_REPLY_DETAIL_ISSUE +
        "\\b(?![^.!?;]{0,160}\\bbut\\b[^.!?;]{0,100}(?:" +
        FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION +
        "))",
      "\\b" +
        FEEDBACK_REPLY_DETAIL_ISSUE +
        "\\b[^.!?;,]{0,100}\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b(?![^.!?;]{0,160}\\bbut\\b[^.!?;]{0,100}(?:" +
        FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION +
        "))",
      FEEDBACK_REPLY_DETAIL_HIGH_LEVEL_REQUEST,
      "\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b[^.!?;]{0,80}\\b(?:should|could|must)\\s+be\\s+(?:at\\s+(?:a\\s+)?)?high[- ]level\\b",
      "\\b(?:keep|make|write|use)\\b[^.!?;]{0,100}\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b[^.!?;]{0,100}\\b(?:concise|brief|short|non[- ]?technical|plain\\s+english|plain[- ]language)\\b",
      "\\b(?:keep|make|write|use)\\b[^.!?;]{0,100}\\b(?:plain\\s+english|plain[- ]language)\\b[^.!?;]{0,100}\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b",
      "\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b[^.!?;]{0,80}\\b(?:should|could|must|needs?\\s+to)\\b[^.!?;]{0,40}\\b(?:be\\s+)?less\\s+verbose\\b",
      "\\b(?:please\\s+)?(?:keep|make|write|use)\\b[^.!?;]{0,80}\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b[^.!?;]{0,80}\\bless\\s+verbose\\b",
      "(?:^|[.!?;,:]\\s*|\\bbut\\s*)(?:please\\s+)?(?:reply|respond|answer|write)\\b[^.!?;]{0,20}\\b(?:in|using)\\s+(?:plain\\s+english|plain[- ]language)\\b",
      "\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b[^.!?;]{0,100};\\s*[^.!?;]{0,40}\\b(?:keep|make|write|use)\\b[^.!?;]{0,40}\\b(?:it|them)\\b[^.!?;]{0,80}\\b(?:concise|brief|plain\\s+english|plain[- ]language)\\b",
      "\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b[^.!?;]{0,100};\\s*(?!(?:don['’]t|do not|shouldn['’]t|should not)\\s+post\\s+(?:until|after|once|before|when)\\b)" +
        FEEDBACK_REPLY_DETAIL_OMISSION +
        "\\b\\s+(?:(?:all|any|these|those|the|some|more|additional|extra|unnecessary)\\s+){0,3}" +
        FEEDBACK_REPLY_DETAIL_TARGET +
        "\\b" +
        FEEDBACK_REPLY_DETAIL_OTHER_SURFACE,
      "\\b" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b[^.!?;]{0,100}\\b" +
        FEEDBACK_REPLY_DETAIL_OMISSION +
        "\\b\\s+(?:(?:all|any|these|those|the|some|more|additional|extra|unnecessary)\\s+){0,3}" +
        FEEDBACK_REPLY_DETAIL_TARGET +
        "\\b" +
        FEEDBACK_REPLY_DETAIL_OTHER_SURFACE,
      "\\b" +
        FEEDBACK_REPLY_DETAIL_OMISSION +
        "\\b\\s+(?:(?:all|any|these|those|the|some|more|additional|extra|unnecessary)\\s+){0,3}" +
        FEEDBACK_REPLY_DETAIL_TARGET +
        "\\b[^.!?;]{0,120}\\b(?:in|from|for|when)\\b[^.!?;]{0,30}\\b(?:you\\s+)?" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b",
      "\\bno\\b[^.!?;]{0,120}\\b" +
        FEEDBACK_REPLY_DETAIL_TARGET +
        "\\b[^.!?;]{0,120}\\b(?:in|from|for|when)\\b[^.!?;]{0,30}\\b(?:you\\s+)?" +
        FEEDBACK_REPLY_CONTEXT +
        "\\b(?![^.!?;]{0,100}\\b(?:which\\s+is\\s+)?(?:exactly|just)\\s+what\\s+(?:we|i)\\s+(?:want|need)\\b)",
    ].join("|") +
    ")",
  "i",
);
const FEEDBACK_REPLY_DETAIL_MATCH_SCAN_RE = new RegExp(
  FEEDBACK_REPLY_DETAIL_RE.source,
  "gi",
);
const FEEDBACK_REPLY_DETAIL_NON_CORRECTION_RE = new RegExp(
  FEEDBACK_REPLY_DETAIL_NON_CORRECTION_RE_SOURCE,
  "i",
);
const FEEDBACK_REPLY_DETAIL_COMMA_ASIDE_RE = new RegExp(
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?;]{0,60},\\s*(?:honestly|frankly|unfortunately|sadly|regrettably|personally|in\\s+my\\s+view|in\\s+my\\s+opinion|to\\s+be\\s+honest|i\\s+think)\\s*,?[^.!?;]{0,60}\\b" +
    FEEDBACK_REPLY_DETAIL_ISSUE +
    "\\b",
  "gi",
);
const FEEDBACK_REPLY_DETAIL_COMMA_ASIDE_NEGATION_RE =
  /\b(?:not|no\s+longer|isn't|aren't|wasn't|weren't)\b/i;
const FEEDBACK_REPLY_DETAIL_RETRACTION_RE =
  /^\s*(?:no|actually)\s*,?\s*(?:(?:they|it)\s+(?:(?:are|is)\s+not|aren['’]t|isn['’]t)|(?:they|it)['’](?:re|s)\s+not)\s*[.!?]?\s*$/i;
const FEEDBACK_REPLY_DETAIL_AFFIRMATIVE_FOLLOWUP_RE = new RegExp(
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b[^.!?]{0,100}\\b(?:not|no\\s+longer|aren['’]t|isn['’]t|wasn['’]t|weren['’]t)\\b[^.!?]{0,40}\\b(?:(?:way|much|very)\\s+)?(?:too\\s+)?(?:technical|verbose|detailed?|jargon[- ]heavy|wordy|long)\\b[^.!?]{0,100}[.!?]\\s*(?:actually|yes|right)\\s*,?\\s*(?:(?:they|it)\\s+(?:are|is)|(?:they|it)['’](?:re|s))(?:\\s+(?:(?:way|much|very)\\s+)?(?:too\\s+)?(?:technical|verbose|detailed?|jargon[- ]heavy|wordy|long))?\\s*[.!?]",
  "i",
);
const FEEDBACK_REPLY_DETAIL_PRONOUN_FOLLOWUP_RE = new RegExp(
  "\\b" +
    FEEDBACK_REPLY_CONTEXT +
    "\\b(?:[^.!?;,:]{0,100}[.!?;,:]\\s*(?:(?:but|and)\\s+)?|\\s+(?:but|and)\\s+)" +
    "(?!(?:they|it)(?:['’](?:re|s))?\\b[^.!?]{0,80}\\b(?:not|no\\s+longer|shouldn['’]t|should\\s+not|isn't|aren't|wasn't|weren't)\\b)(?:(?:(?:please\\s+)?(?:make|keep|write|use)\\s+(?:them|it)|(?:they|it)(?:['’](?:re|s))?\\s+(?:should|could|must|need\\s+to))[^.!?]{0,60}\\b(?:" +
    FEEDBACK_REPLY_DETAIL_ISSUE +
    "|concise|brief|short)\\b|(?:they|it)(?:['’](?:re|s))?\\s+(?:are|is)\\s+(?:(?:way|much|very)\\s+)?(?:too|overly|excessively)\\s+(?:technical|verbose|detailed?|jargon[- ]heavy|wordy|long)\\b)",
  "i",
);
const FEEDBACK_REPLY_DETAIL_CONTEXT_RE = new RegExp(
  "\\b" + FEEDBACK_REPLY_CONTEXT + "\\b",
  "i",
);
const FEEDBACK_REPLY_DETAIL_CANDIDATE_RE =
  /\b(?:too|overly|excessively|less|should(?:n['’]t|\s+not)?|do\s+not|don['’]t|never|must|mustn['’]t|cannot|can['’]t|could|may|will|won['’]t|shall|avoid|skip|omit|remove|leave\s+out|stop|keep|contain|no|without|free\s+of|concise|succinct|briefer|brief|short|shorten|shorter|trim|simplify|verbose|wordy|long|non[- ]?technical|plain\s+(?:english|language)|jargon(?:[- ]heavy)?|high[- ]level)\b/i;
const FEEDBACK_REPLY_DETAIL_SIGNAL_RE =
  /\b(?:technical|implementation|internal|deployment|detailed|details?|information|jargon|commit|branch|ci|publisher|run|workflow|hash(?:es)?|results?|verbose|wordy|long|shorten|shorter|trim|simplify|succinct|briefer|concise|brief|short|non[- ]?technical|plain\s+(?:english|language)|high[- ]level)\b/i;
const FEEDBACK_REPLY_DETAIL_SCAN_BUCKET_SIZE = 256;
const FEEDBACK_REPLY_DETAIL_CANDIDATE_SCAN_RE = new RegExp(
  FEEDBACK_REPLY_DETAIL_CANDIDATE_RE.source,
  "gi",
);
const FEEDBACK_REPLY_DETAIL_NON_CORRECTION_SCAN_RE = new RegExp(
  `(?=(?:${FEEDBACK_REPLY_DETAIL_NON_CORRECTION_RE_SOURCE}))`,
  "gi",
);
const FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION_SCAN_RE = new RegExp(
  `(?=${FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION})`,
  "gi",
);
const FEEDBACK_REPLY_DETAIL_BOUNDARY_SCAN_RE =
  /(?:\.(?<![Ee]\.[Gg]\.)(?![Gg]\.)|[!?;]|,(?!\s*(?:or|nor)\b)(?<![Ee]\.[Gg]\.,)|\b(?:but|and)\b)/gi;
const FEEDBACK_REPLY_DETAIL_END_SCAN_RE =
  /[!?;]|,(?<![Ee]\.[Gg]\.,)|\.(?<![Ee]\.[Gg]\.)(?![Gg]\.)/g;
const FEEDBACK_REPLY_DETAIL_SENTENCE_END_SCAN_RE =
  /[!?]|\.(?<![Ee]\.[Gg]\.)(?![Gg]\.)/g;
const FEEDBACK_REPLY_DETAIL_SENTENCE_BUT_RETRACTION_SCAN_RE = new RegExp(
  `[.!?]\\s*but\\s*(?=${FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION})`,
  "gi",
);

function isCrossClauseExampleOmission(input, match) {
  const matchEnd = match.index + match[0].length;
  const suffix = input.slice(matchEnd, matchEnd + 150);
  const nextBoundary = suffix.search(FEEDBACK_REPLY_DETAIL_BOUNDARY_SCAN_RE);
  const scopeEnd =
    nextBoundary === -1 ? matchEnd + suffix.length : matchEnd + nextBoundary;
  const example = FEEDBACK_REPLY_DETAIL_EXAMPLE_OMISSION_RE.exec(
    input.slice(match.index, scopeEnd),
  );
  return example !== null && example.index < match[0].length;
}

function hasFeedbackReplyDetailFollowup(input, followupPattern) {
  if (!followupPattern.test(input)) return false;
  const followupMatches = input.matchAll(
    new RegExp(followupPattern.source, `${followupPattern.flags}g`),
  );
  const clauseSpans = [];
  let clauseStart = 0;
  for (const boundary of input.matchAll(
    FEEDBACK_REPLY_DETAIL_BOUNDARY_SCAN_RE,
  )) {
    const end = boundary.index;
    clauseSpans.push({
      end: end + boundary[0].length,
      isNonFeedbackResponse:
        FEEDBACK_REPLY_DETAIL_NON_FEEDBACK_RESPONSE_RE.test(
          input.slice(clauseStart, end),
        ),
    });
    clauseStart = end + boundary[0].length;
  }
  clauseSpans.push({
    end: input.length,
    isNonFeedbackResponse: FEEDBACK_REPLY_DETAIL_NON_FEEDBACK_RESPONSE_RE.test(
      input.slice(clauseStart),
    ),
  });

  let clauseIndex = 0;
  for (const match of followupMatches) {
    while (
      clauseIndex < clauseSpans.length - 1 &&
      clauseSpans[clauseIndex].end <= match.index
    ) {
      clauseIndex += 1;
    }
    if (!clauseSpans[clauseIndex].isNonFeedbackResponse) return true;
  }
  return false;
}

function hasFeedbackReplyDetailCorrection(message) {
  const input = textForPattern(message, true);
  if (!FEEDBACK_REPLY_DETAIL_CANDIDATE_RE.test(input)) return false;
  if (!FEEDBACK_REPLY_DETAIL_SIGNAL_RE.test(input)) return false;
  const crossClauseOmission =
    FEEDBACK_REPLY_DETAIL_CROSS_CLAUSE_OMISSION_RE.exec(input);
  if (
    crossClauseOmission &&
    !isCrossClauseExampleOmission(input, crossClauseOmission) &&
    !FEEDBACK_REPLY_DETAIL_CROSS_CLAUSE_NEGATED_OMISSION_RE.test(
      crossClauseOmission[0],
    )
  ) {
    return true;
  }
  if (
    hasFeedbackReplyDetailFollowup(
      input,
      FEEDBACK_REPLY_DETAIL_AFFIRMATIVE_FOLLOWUP_RE,
    )
  ) {
    return true;
  }
  if (
    hasFeedbackReplyDetailFollowup(
      input,
      FEEDBACK_REPLY_DETAIL_PRONOUN_FOLLOWUP_RE,
    )
  ) {
    return true;
  }

  const candidates = [
    ...input.matchAll(FEEDBACK_REPLY_DETAIL_CANDIDATE_SCAN_RE),
  ];
  const exampleCorrections = [
    ...input.matchAll(FEEDBACK_REPLY_DETAIL_EXAMPLE_CORRECTION_SCAN_RE),
  ];
  const nonFeedbackResponseFollowups = [
    ...input.matchAll(FEEDBACK_REPLY_DETAIL_NON_FEEDBACK_RESPONSE_FOLLOWUP_RE),
  ];
  const boundaries = [
    ...input.matchAll(FEEDBACK_REPLY_DETAIL_BOUNDARY_SCAN_RE),
  ].map(({ index }) => index);
  const ends = [...input.matchAll(FEEDBACK_REPLY_DETAIL_END_SCAN_RE)].map(
    ({ index }) => index,
  );
  const nonCorrections = [
    ...input.matchAll(FEEDBACK_REPLY_DETAIL_NON_CORRECTION_SCAN_RE),
  ].map(({ index }) => index);
  const styleRetractions = [
    ...input.matchAll(FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION_SCAN_RE),
  ].map(({ index }) => index);
  const sentenceEnds = [
    ...input.matchAll(FEEDBACK_REPLY_DETAIL_SENTENCE_END_SCAN_RE),
  ].map(({ index }) => index);
  const sentenceButRetractions = [
    ...input.matchAll(FEEDBACK_REPLY_DETAIL_SENTENCE_BUT_RETRACTION_SCAN_RE),
  ].map(({ index }) => index);

  let boundaryIndex = 0;
  let endIndex = 0;
  let nonCorrectionIndex = 0;
  let exampleCorrectionIndex = 0;
  let nonFeedbackResponseFollowupIndex = 0;
  let styleRetractionIndex = 0;
  let sentenceEndIndex = 0;
  let sentenceButRetractionIndex = 0;
  let lastScannedBucket = -1;
  let lastScannedStart = 0;
  let lastScannedWindow = "";
  let lastScannedWindowHasContextAndSignal = false;
  let lastScannedIntervals = null;
  for (const candidate of candidates) {
    while (
      exampleCorrectionIndex < exampleCorrections.length &&
      exampleCorrections[exampleCorrectionIndex].index +
        exampleCorrections[exampleCorrectionIndex][0].length <=
        candidate.index
    ) {
      exampleCorrectionIndex += 1;
    }
    if (exampleCorrections[exampleCorrectionIndex]?.index <= candidate.index) {
      continue;
    }
    while (
      nonFeedbackResponseFollowupIndex < nonFeedbackResponseFollowups.length &&
      nonFeedbackResponseFollowups[nonFeedbackResponseFollowupIndex].index +
        nonFeedbackResponseFollowups[nonFeedbackResponseFollowupIndex][0]
          .length <=
        candidate.index
    ) {
      nonFeedbackResponseFollowupIndex += 1;
    }
    if (
      nonFeedbackResponseFollowups[nonFeedbackResponseFollowupIndex]?.index <=
      candidate.index
    ) {
      continue;
    }
    const scanBucket = Math.floor(
      candidate.index / FEEDBACK_REPLY_DETAIL_SCAN_BUCKET_SIZE,
    );
    if (scanBucket !== lastScannedBucket) {
      lastScannedBucket = scanBucket;
      lastScannedStart = Math.max(
        0,
        scanBucket * FEEDBACK_REPLY_DETAIL_SCAN_BUCKET_SIZE - 384,
      );
      const end = Math.min(
        input.length,
        (scanBucket + 1) * FEEDBACK_REPLY_DETAIL_SCAN_BUCKET_SIZE + 384,
      );
      lastScannedWindow = input.slice(lastScannedStart, end);
      lastScannedWindowHasContextAndSignal =
        FEEDBACK_REPLY_DETAIL_CONTEXT_RE.test(lastScannedWindow) &&
        FEEDBACK_REPLY_DETAIL_SIGNAL_RE.test(lastScannedWindow);
      lastScannedIntervals = null;
    }
    if (!lastScannedWindowHasContextAndSignal) continue;

    while (
      boundaryIndex < boundaries.length &&
      boundaries[boundaryIndex] < candidate.index
    ) {
      boundaryIndex += 1;
    }
    while (endIndex < ends.length && ends[endIndex] < candidate.index) {
      endIndex += 1;
    }

    const boundary = boundaries[boundaryIndex - 1] ?? 0;
    const lastEnd = ends[endIndex - 1] ?? -1;
    if (boundary < lastEnd) continue;

    while (
      nonCorrectionIndex < nonCorrections.length &&
      nonCorrections[nonCorrectionIndex] < boundary
    ) {
      nonCorrectionIndex += 1;
    }
    const nextEnd = ends[endIndex] ?? input.length;
    if (nonCorrections[nonCorrectionIndex] <= nextEnd) continue;

    while (
      styleRetractionIndex < styleRetractions.length &&
      styleRetractions[styleRetractionIndex] < boundary
    ) {
      styleRetractionIndex += 1;
    }
    while (
      sentenceEndIndex < sentenceEnds.length &&
      sentenceEnds[sentenceEndIndex] < candidate.index
    ) {
      sentenceEndIndex += 1;
    }
    const nextSentenceEnd = sentenceEnds[sentenceEndIndex] ?? input.length;
    const followingSentenceEnd =
      sentenceEnds[sentenceEndIndex + 1] ?? input.length;
    const followingSentence = input.slice(
      nextSentenceEnd + 1,
      followingSentenceEnd + 1,
    );
    if (FEEDBACK_REPLY_DETAIL_RETRACTION_RE.test(followingSentence)) continue;
    while (
      sentenceButRetractionIndex < sentenceButRetractions.length &&
      sentenceButRetractions[sentenceButRetractionIndex] < candidate.index
    ) {
      sentenceButRetractionIndex += 1;
    }
    if (styleRetractions[styleRetractionIndex] <= nextSentenceEnd) continue;
    if (
      sentenceButRetractions[sentenceButRetractionIndex] === nextSentenceEnd
    ) {
      const previousSentenceEnd = sentenceEnds[sentenceEndIndex - 1] ?? -1;
      const sentenceStart = previousSentenceEnd + 1;
      const previousSentence = input.slice(sentenceStart, nextSentenceEnd);
      const issue = FEEDBACK_REPLY_DETAIL_ISSUE_RE.exec(previousSentence);
      if (issue && sentenceStart + issue.index === candidate.index) continue;
    }

    if (lastScannedIntervals === null) {
      // A bucket shares one bounded scan with enough room for nearby context.
      lastScannedIntervals = [];
      for (const match of lastScannedWindow.matchAll(
        FEEDBACK_REPLY_DETAIL_MATCH_SCAN_RE,
      )) {
        const matchStart = lastScannedStart + match.index;
        lastScannedIntervals.push({
          start: matchStart,
          end: matchStart + match[0].length,
        });
      }
      for (const match of lastScannedWindow.matchAll(
        FEEDBACK_REPLY_DETAIL_STYLE_RETRACTION_WITH_OMISSION_RE,
      )) {
        const matchStart = lastScannedStart + match.index;
        const contextWindow = input.slice(
          Math.max(0, matchStart - 160),
          matchStart + match[0].length,
        );
        if (FEEDBACK_REPLY_DETAIL_CONTEXT_RE.test(contextWindow)) {
          lastScannedIntervals.push({
            start: matchStart,
            end: matchStart + match[0].length,
          });
        }
      }
      for (const match of lastScannedWindow.matchAll(
        FEEDBACK_REPLY_DETAIL_COMMA_ASIDE_RE,
      )) {
        if (
          !FEEDBACK_REPLY_DETAIL_COMMA_ASIDE_NEGATION_RE.test(match[0]) &&
          !FEEDBACK_REPLY_DETAIL_NON_CORRECTION_RE.test(match[0])
        ) {
          const matchStart = lastScannedStart + match.index;
          lastScannedIntervals.push({
            start: matchStart,
            end: matchStart + match[0].length,
          });
        }
      }
    }
    if (
      lastScannedIntervals.some(
        ({ start, end }) => start <= candidate.index && candidate.index < end,
      )
    ) {
      return true;
    }
  }

  return false;
}
const FEEDBACK_REPLY_DETAIL_PATTERN = {
  lineSensitive: true,
  matches: hasFeedbackReplyDetailCorrection,
};
const FEEDBACK_OPEN_WITHOUT_QUESTION_RE =
  /\b(?:why (?:are you )?(?:saying|replying|marking)[\s\S]{0,80}\b(?:open|in progress)\b|should be asking for what you need(?: for each)?|ask for clarification when needed)\b/i;

const COMMUNITY_PR_CONTEXT_RE =
  /\b(?:community|outside|external|open[- ]source|first[- ]time)\s+(?:prs?|pull requests?|contribut\w*)\b|\bcontributors?'?s?\b(?!\s+(?:guide|guidelines|docs?|covenant|agreement|license))|\bcommunity-prs\b/i;
const COMMUNITY_PR_CORRECTION_RE =
  /\b(?:why (?:did|would|are|were) you|you (?:forgot|didn't|did not|rebased|force[- ]pushed|closed|tagged|pinged|@-?mentioned|mentioned|dropped|lost|removed)|forgot to|should(?:n't| not) have|sounds? (?:harsh|curt|cold|demanding|rude|robotic|bossy)|too (?:harsh|curt|cold|demanding|bossy|blunt)|(?:no ?one|nobody) (?:has |had )?(?:replied|responded|answered)|(?:has|have)(?:n't| not) (?:had|gotten|got) (?:a |any )?(?:reply|response))/gi;

// "You closed it correctly, thanks" uses the same verbs as a correction.
const COMMUNITY_PR_PRAISE_RE =
  /\b(?:correctly|right call|good call|well done|nice work|great job)\b/i;

/** A correction about handling an outside PR: the cue and the context sit close together. */
function hasCommunityPrCorrection(message) {
  const input = textForPattern(message);
  if (!COMMUNITY_PR_CONTEXT_RE.test(input)) return false;
  return [...input.matchAll(COMMUNITY_PR_CORRECTION_RE)].some((match) => {
    const sentenceStart =
      Math.max(
        input.lastIndexOf(".", match.index),
        input.lastIndexOf("!", match.index),
        input.lastIndexOf("?", match.index),
        input.lastIndexOf("\n", match.index),
      ) + 1;
    const sentenceEnd = input.slice(match.index).search(/[.!?\n]/);
    const sentence = input.slice(
      sentenceStart,
      sentenceEnd < 0 ? undefined : match.index + sentenceEnd,
    );
    return (
      !COMMUNITY_PR_PRAISE_RE.test(sentence) &&
      COMMUNITY_PR_CONTEXT_RE.test(
        input.slice(Math.max(0, match.index - 200), match.index + 200),
      )
    );
  });
}
const COMMUNITY_PR_HANDLING_PATTERN = { matches: hasCommunityPrCorrection };

function fleetCorrection(re, text) {
  for (const sentence of String(text).split(/[.!?;\n]/)) {
    let offset = 0;
    for (const clause of sentence.split(/\b(?:and|but|however)\b/i)) {
      const start = sentence.indexOf(clause, offset);
      offset = start + clause.length;
      const hit = re.exec(clause);
      if (!hit) continue;
      const after = sentence.slice(start + hit.index + hit[0].length);
      if (
        /\b(?:not|isn['’]t|aren['’]t|wasn['’]t|weren['’]t|don['’]t|doesn['’]t|didn['’]t|never|no longer)\s+(?:\w+\s+){0,4}(?:idle|idling|underused|underutili[sz]ed|sound|sounds|read|reads|look|looks|empty|blank|unavailable)\b/i.test(
          hit[0],
        ) ||
        /^\s*,?\s*(?:(?:and|but)\s+)?(?:you|we|it|that|this)\s+(?:(?:have|has|had|was|is)\s+)?(?:finished|completed|fixed|delivered|resolved|done)\b/i.test(
          after,
        ) ||
        /\b(?:measure|measuring|count|track|report|evaluate|audit|assess)\s+(?:how\s+(?:often|many)|whether|if)\b/i.test(
          clause.slice(0, hit.index),
        )
      )
        continue;
      return true;
    }
  }
  return false;
}

const FLEET_PATTERNS = [
  {
    key: "fleet-m5-idle",
    label: "M5 idle while work needs capacity",
    fixedBy: "fleet-ops briefs/LEAD.md: Hourly check-in, item 1",
    re: /\b(?:m5\b[^.!?\n]{0,100}\b(?:idle|idling|underutili[sz]ed|underused|no (?:jobs|work))|(?:idle|idling)\b[^.!?\n]{0,60}\bm5)\b/i,
  },
  {
    key: "fleet-dropped-asks",
    label: "Dropped or overdue ask / empty dashboard",
    fixedBy:
      "fleet-ops briefs/LEAD.md: Operator loop, Stay responsive (no specific overdue-ask rule)",
    re: /\b(?:asked|requested)\b[^.!?\n]{0,100}\b(?:24\s*(?:h|hours?)|yesterday|days? ago|still (?:not|hasn['’]t|haven['’]t))\b|\b(?:dropped|forgotten|missed)\s+(?:my |the |an? )?(?:asks?|requests?)\b|\b(?:dashboard|board)\b[^.!?\n]{0,70}\b(?:empty|blank)\b/i,
  },
  {
    key: "fleet-unmeasured-panels",
    label: "Dashboard panels unmeasured or unavailable",
    fixedBy:
      "fleet-ops briefs/LEAD.md: Operator loop, report-only fleet health telemetry",
    re: /\b(?:dashboard|panels?|metrics?|scorecard)\b[^.!?\n]{0,80}\b(?:unmeasured|unavailable|not measured|missing data|no data)\b|\b(?:unmeasured|unavailable)\b[^.!?\n]{0,60}\b(?:dashboard|panels?|metrics?|scorecard)\b/i,
  },
  {
    key: "fleet-outward-copy",
    label: "Outward messages sound machine-written",
    fixedBy:
      "fleet-ops briefs/RULES.md: 21 (contact boundary; no outward-copy quality rule)",
    re: /\b(?:messages?|repl(?:y|ies)|emails?|posts?)\b[^.!?\n]{0,100}\b(?:sounds?|reads?|looks?)\s+(?:like\s+)?(?:an?\s+)?(?:ai|bot|robot|robotic|machine[- ]written)\b|\b(?:ai|bot|robotic)\b[^.!?\n]{0,60}\b(?:sounding|generated)\s+(?:messages?|repl(?:y|ies)|emails?|posts?)\b/i,
  },
].map((pattern) => ({
  ...pattern,
  matches: (text) => fleetCorrection(pattern.re, text),
}));

const FLEET_REGEX_CASES = [
  ["fleet-m5-idle", true, "M5 idle again with work queued"],
  ["fleet-m5-idle", false, "M5 has work running"],
  ["fleet-m5-idle", false, "M5 is not idle"],
  ["fleet-m5-idle", true, "M5 was not idle, but M5 is idle again"],
  ["fleet-m5-idle", true, "You completed the M5 ticket and M5 is idle again"],
  ["fleet-m5-idle", true, "Track M5 idle and fix it if it stalls"],
  ["fleet-dropped-asks", true, "I asked for this 24 hours ago"],
  ["fleet-dropped-asks", true, "Why is the dashboard empty?"],
  ["fleet-dropped-asks", true, "The dashboard is empty and M5 is not idle"],
  ["fleet-dropped-asks", false, "The dashboard was empty, but we fixed it"],
  ["fleet-dropped-asks", false, "Please add this to the dashboard"],
  ["fleet-dropped-asks", false, "I asked yesterday and you finished it"],
  ["fleet-dropped-asks", true, "I asked yesterday and it is still not done"],
  ["fleet-unmeasured-panels", true, "These dashboard panels are unavailable"],
  ["fleet-unmeasured-panels", false, "Measure the dashboard panels"],
  [
    "fleet-unmeasured-panels",
    false,
    "Measure how often dashboard panels are unavailable",
  ],
  ["fleet-unmeasured-panels", true, "The dashboard metrics are not measured"],
  ["fleet-outward-copy", true, "Those replies sound like a bot"],
  ["fleet-outward-copy", false, "Read the messages in the channel"],
  ["fleet-outward-copy", false, "These replies do not sound like a bot"],
  ["fleet-outward-copy", false, "These replies don't sound like a bot"],
];

function matchesPattern(pattern, text) {
  return pattern.matches
    ? pattern.matches(text)
    : pattern.re.test(textForPattern(text, pattern.lineSensitive));
}

const FEEDBACK_REPLY_DETAIL_REGEX_CASES = [
  [true, "When you reply, don't include all those technical details."],
  [true, "Too much technical detail in replies."],
  [true, "Make replies less technical."],
  [true, "Use less detail in replies."],
  [true, "Your replies\nare too technical."],
  [true, "Replies are too technical."],
  [true, "Don’t put technical details in replies."],
  [true, "Please don't give technical information in replies."],
  [true, "There are too many commit hashes in replies."],
  [true, "The feedback reply is too jargon-heavy."],
  [true, "Avoid jargon in replies."],
  [true, "Use plain language in replies."],
  [true, "Reply in plain English."],
  [true, "Please respond in plain English."],
  [true, "Please answer using plain language."],
  [true, "Write replies in plain language."],
  [true, "Please use less internal detail in replies."],
  [true, "The feedback response should be less verbose."],
  [true, "Responses are too verbose."],
  [true, "The response should be shorter."],
  [true, "Replies are too verbose."],
  [true, "Replies are verbose."],
  [true, "Reply is overly verbose."],
  [true, "Replies are too detailed."],
  [true, "Replies are too wordy."],
  [true, "Replies should be less wordy."],
  [true, "Replies are way too long; please shorten them."],
  [true, "Replies should be more concise."],
  [true, "Replies should be shorter."],
  [true, "Can you shorten the feedback reply?"],
  [true, "Make the replies briefer."],
  [true, "Replies should be more succinct."],
  [true, "Trim the feedback replies."],
  [true, "Simplify the feedback replies."],
  [false, "I don't want replies to be shorter."],
  [false, "I don't want replies to be more succinct."],
  [false, "Please don't make replies more concise."],
  [false, "Replies should not be shorter."],
  [false, "I like succinct replies."],
  [false, "Don't trim replies."],
  [false, "Don't shorten replies."],
  [false, "Don't simplify replies."],
  [true, "Replies are great. Make them shorter."],
  [true, "Replies are great. They should be shorter."],
  [true, "Replies are great. They are too wordy."],
  [true, "Replies are good. They should be concise."],
  [true, "Replies are good. They should be brief."],
  [true, "Replies are good. Keep them concise."],
  [true, "Replies were nice, but they are too technical."],
  [true, "Replies are good, but please make them shorter."],
  [true, "Replies are good; they should be concise."],
  [true, "Replies are not too long, but they are too technical."],
  [true, "Replies are too technical, but they are not too long."],
  [true, "Replies should be high-level."],
  [true, "Replies should be at a high level."],
  [true, "Replies could be high-level."],
  [true, "Replies must be at a high level."],
  [false, "Replies should not be high-level."],
  [false, "Replies are great. They are not too wordy."],
  [false, "Replies are good. They are shorter now."],
  [false, "Replies were nice, but they are not too technical."],
  [false, "Replies were nice; they are no longer too technical."],
  [false, "The reply feature is too technical for end users."],
  [false, "The respond endpoint is too technical; please document it better."],
  [false, "Our reply rate is too long to measure."],
  [false, "Our reply templates are too long; trim the onboarding email."],
  [true, "Replies are not too technical, but please remove CI results."],
  [true, "Replies are not too technical, and don't mention CI."],
  [
    false,
    "The feedback reply was helpful, but don't include CI results in the dashboard.",
  ],
  [
    false,
    "Reply to the reporter, but don't include CI logs in the PR description.",
  ],
  [
    true,
    "Replies are too technical. But don't make replies less technical. Please remove commit hashes.",
  ],
  [false, "The API response is too verbose; trim the JSON payload."],
  [false, "The API response is too verbose. Please shorten the response."],
  [
    true,
    "The feedback response is too verbose. Please shorten the feedback response.",
  ],
  [false, "This answer key is too long."],
  [false, "Our response times are too long."],
  [true, "Please keep feedback updates short and non-technical."],
  [false, "I like replies in plain English."],
  [false, "Replies in plain English read well."],
  [false, "The reply in plain English was clear."],
  [false, "The response in plain English was clear."],
  [false, "I like to write replies in plain English."],
  [false, "I like to reply in plain English."],
  [false, "I like the less internal detail in replies."],
  [false, "I like the less verbose responses."],
  [false, "I like verbose replies."],
  [false, "I prefer verbose responses."],
  [false, "I like long replies."],
  [false, "I do not want less wordy replies."],
  [false, "Don't make the replies too brief though."],
  [false, "I do not want less technical replies."],
  [false, "The response is less verbose now."],
  [false, "Please don't make replies less verbose."],
  [false, "E.g. reply in plain English. Too many PRs are open this week."],
  [false, "E.g., reply in plain English. Too many PRs are open this week."],
  [false, "E.g., reply in plain English, too many PRs are open this week."],
  [false, "I like replies in plain English, but the roadmap is too detailed."],
  [false, "Replies are too technical? No, they are not."],
  [true, "Your replies are, honestly, too technical."],
  [true, "Replies, in my view, are too technical."],
  [true, "Replies are, unfortunately, too technical."],
  [true, "Replies are, sadly, too technical."],
  [true, "Replies are, sadly, too detailed."],
  [false, "Replies are, honestly, not too technical."],
  [false, "Replies are, sadly, not too technical."],
  [true, "Replies are not too technical. Actually, they are."],
  [false, "Replies are not too technical. Actually, they are not."],
  [true, "Replies are not too technical. Actually, they are too technical."],
  [
    false,
    "API responses are not too verbose. Actually, they are too technical.",
  ],
  [
    true,
    "Replies are not too technical, and the API response is fine. Actually, they are too technical.",
  ],
  [false, "Server responses aren't too detailed. Yes, they are."],
  [
    true,
    "API responses are not too verbose. The feedback reply is too technical.",
  ],
  [
    true,
    "Replies are not too technical. Actually, they are too technical. API responses are fine.",
  ],
  [true, "Replies are not too technical. Yes, they are too verbose."],
  [true, "Don't include commit hashes, or CI results, in replies."],
  [true, "Don't include commit hashes, nor branch details, in replies."],
  [true, "Replies must not mention commit hashes."],
  [true, "Never mention commit hashes in replies."],
  [true, "Replies cannot mention CI results."],
  [false, "Replies can mention CI results."],
  [false, "For example: reply in plain English."],
  [false, "For example, reply in plain English."],
  [false, "For instance: reply in plain English."],
  [false, "As an example, reply in plain English."],
  [false, "Example instruction: answer in plain English."],
  [false, "Examples: reply in plain English."],
  [false, "E.g., reply in plain English."],
  [false, "E.g. reply in plain English."],
  [false, "Such as: reply in plain English."],
  [false, "Sample instruction: answer in plain English."],
  [false, "For illustration: respond in plain English."],
  [false, "As an illustration, reply in plain English."],
  [true, "Examples aside, please reply in plain English."],
  [
    true,
    "E.g., reply in plain English. Also, I need replies to be less technical.",
  ],
  [true, "Leave out publisher details from replies."],
  [true, "Please keep replies at a high level."],
  [true, "Please use high-level replies."],
  [true, "Please keep feedback replies concise and in plain English."],
  [true, "Reply after deployment; don't mention deployment details."],
  [
    false,
    "Reply after deployment; don't include deployment details in release notes.",
  ],
  [
    false,
    "Reply after deployment; don't include deployment details in the changelog.",
  ],
  [true, "Reply after deployment; keep it concise."],
  [true, "Don't include commit hashes or CI results in replies."],
  [true, "Don't include commit hashes in feedback responses."],
  [false, "Replies are great, but don't skip the CI results."],
  [false, "Replies are good, but don't remove the commit hashes."],
  [
    true,
    "Replies are great, but please remove the commit hashes from the reply.",
  ],
  [false, "Reply to the reporter and simplify the migration script."],
  [
    false,
    "Please respond on the issue and trim the trailing whitespace in the README.",
  ],
  [true, "Please simplify the feedback reply."],
  [true, "Trim the feedback response."],
  [true, "Shorten your feedback reply."],
  [
    true,
    "Please shorten the feedback reply, although replies are not too technical.",
  ],
  [true, "Please shorten the feedback reply, which is not too technical."],
  [true, "Please shorten the feedback reply."],
  [true, "Trim the feedback response."],
  [true, "Simplify our feedback replies."],
  [true, "Trim the response to customer feedback."],
  [true, "Simplify the reply about feedback."],
  [false, "Simplify the response schema for the endpoint."],
  [false, "Trim the response payload from the provider."],
  [false, "Shorten server responses."],
  [false, "Trim API responses."],
  [false, "Shorten the replies in the dashboard."],
  [false, "For example, shorten the reply."],
  [false, "Example instruction: trim the response."],
  [false, "E.g., simplify a feedback reply."],
  [
    true,
    "For example, the message has a clear cause, but shorten the feedback reply.",
  ],
  [
    true,
    "For example, shorten the feedback reply, but trim the feedback response.",
  ],
  [true, "For example, this reply is too technical, so shorten the reply."],
  [false, "For example, don't include commit hashes in replies."],
  [
    false,
    "Replies are great, but for example, don't include commit hashes in replies.",
  ],
  [
    true,
    "Replies are great, but don't include commit hashes, and for example, don't mention CI in replies.",
  ],
  [false, "E.g., don't include commit hashes in replies."],
  [true, "Keep technical details out of the reply."],
  [false, "Don't keep technical details out of the reply."],
  [false, "Responses to the API are too technical."],
  [true, "Replies should not include any more technical details."],
  [true, "Do not include additional technical details in replies."],
  [true, "Do not mention CI in replies."],
  [true, "Leave out publisher from replies."],
  [true, "Avoid CI in replies."],
  [true, "Skip CI in replies."],
  [true, "Omit publisher from replies."],
  [true, "Remove publisher from replies."],
  [true, "Replies should not contain technical details."],
  [true, "Replies must not contain commit hashes."],
  [true, "Replies should contain no technical details."],
  [true, "Keep commit hashes out of replies."],
  [false, "Don't keep commit hashes out of replies."],
  [true, "Replies should not include commit hashes."],
  [true, "Keep replies without technical details."],
  [true, "Replies should be free of technical details."],
  [true, "No technical details in replies."],
  [false, "Please reply with technical details."],
  [false, "Please reply with very technical details."],
  [false, "Don't make replies less technical."],
  [false, "Replies are too high level."],
  [false, "Your replies are already high level."],
  [false, "I like the high-level replies."],
  [false, "We will keep moving on the fix and the replies look high level."],
  [false, "Don't make them less technical; don't include commit hashes."],
  [false, "I like concise and plain-English replies."],
  [false, "Replies are no longer too technical."],
  [false, "I don't think replies are too technical."],
  [false, "I don't believe the reply is too detailed."],
  [false, "I wouldn't say the reply is too technical."],
  [
    true,
    "I don't think replies are too technical, but don't include commit hashes in replies.",
  ],
  [
    true,
    "I don't think replies are too technical and don't include commit hashes in replies.",
  ],
  [
    false,
    "There are no technical details in replies, which is exactly what we want.",
  ],
  [false, "Nice work. Keep the replies high-level like this one."],
  [false, "Replies are too technical, but don't make them less technical."],
  [false, "Do not make replies, or responses, less technical."],
  [false, "Don't skip technical details in your reply."],
  [false, "Replies are great; don't omit technical details in your reply."],
  [false, "Replies are great; don’t omit technical details in your reply."],
  [false, "Replies are not too technical."],
  [false, "Replies are not too long."],
  [false, "Replies aren't too technical."],
  [false, "Replies are too technical. But don't make replies less technical."],
  [
    false,
    "Replies are not too technical. Replies are too technical. But don't make replies less technical.",
  ],
  [
    true,
    "Replies are too technical. But don't make replies less technical; don't include commit hashes.",
  ],
  [
    false,
    `Replies are too technical ${"background ".repeat(40)}but don't make replies less technical.`,
  ],
  [
    false,
    `Replies are too technical, ${"background ".repeat(40)}but don't make replies less technical.`,
  ],
  [false, "Replies are too technical; but don't make replies less technical."],
  [
    true,
    "Replies aren't too technical. Please stop including CI results in replies.",
  ],
  [
    true,
    "Replies are not too technical. But don't include commit hashes in replies.",
  ],
  [
    true,
    "Replies are not too technical, but don't include commit hashes in replies.",
  ],
  [
    true,
    "Replies are too technical, but don't make them less technical; don't include commit hashes.",
  ],
  [
    true,
    "Replies are too technical but don't make them less technical and don't include commit hashes.",
  ],
  [
    true,
    "Replies are not too technical but don't include commit hashes in replies.",
  ],
  [
    true,
    `Replies are not too technical ${"background ".repeat(40)}but don't include commit hashes in replies.`,
  ],
  [false, "Reply once there are no CI results yet."],
  [false, "Reply once there are\nno CI results yet."],
  [false, "Reply after CI is green; don't post until deployment is done."],
  [false, "Please skip the CI wait when you reply."],
  [true, "Keep replies high level; do not mention commit hashes."],
  [true, `${"x".repeat(440)} Replies are too technical.`],
  [
    false,
    `${"x".repeat(440)} There are no technical details in replies, which is exactly what we want.`,
  ],
  [false, `${"x".repeat(440)} Don't make replies less technical.`],
  [
    false,
    `${"x".repeat(440)} Nice work. Keep the replies high-level like this one.`,
  ],
  [false, "CI results and branch details are useful."],
];

const FEEDBACK_OPEN_WITHOUT_QUESTION_REGEX_CASES = [
  [
    true,
    "why are you saying open and describing. you should be ASKING for what you need for each",
  ],
  [true, "ask for clarification when needed"],
  [
    true,
    "Why are you marking this in progress instead of asking for the missing artifact?",
  ],
  [false, "This is open while I reproduce the issue."],
  [false, "I asked which Figma file link to use."],
];

const COMMUNITY_PR_HANDLING_REGEX_CASES = [
  [
    true,
    "Why did you rebase the contributor's branch? Merge main into it instead.",
  ],
  [true, "That reply on the community PR sounds harsh. Thank them first."],
  [true, "You forgot to credit the contributor in the squash commit."],
  [true, "The outside PR from last week still hasn't had a reply."],
  [
    true,
    "You tagged Steve on the external PR again; his review arrives on its own.",
  ],
  [true, "nobody replied to that community PR for two weeks"],
  [true, "Why are you asking this contributor to rerun CI again?"],
  [
    true,
    `The outside PR is ready. ${"x".repeat(150)} You forgot to say what shipped.`,
  ],
  [false, "Don't post on any outside PR or issue."],
  [false, "You closed the contributor's duplicate PR correctly, thanks."],
  [
    true,
    "Thanks, but you forgot to credit the contributor in the squash commit.",
  ],
  [false, "You forgot to update the contributor guide."],
  [
    false,
    `You forgot to run the linter. ${"x".repeat(250)} The outside PR is fine.`,
  ],
  [false, "Never @-mention or request Builder reviewers on outside PRs."],
  [false, "The contributor's PR looks good; merge it."],
  [false, "You forgot to run the tests."],
  [false, "Why did you close the Linear issue?"],
];

const FEEDBACK_CHANNEL_COVERAGE_RE =
  /\b(?:also|add|include|check|scan|review)\b[^.!?\n]{0,120}\b(?:the\s+)?#?[\w-]*feedback(?:[-\s]+channel)?\b|\b(?:missed|skipped|ignored|excluded)\b[^.!?\n]{0,100}\b#?[\w-]*feedback\b|\b(?:missed|skipped|ignored|excluded)\b[^.!?\n]{0,140}\b(?:reports?|parent(?:\s+messages?)?|messages?)\b[^.!?\n]{0,100}\b(?:in|from|within)\s+(?:the\s+)?#?[\w-]+/i;
const FEEDBACK_CHANNEL_COVERAGE_REGEX_CASES = [
  [true, "you missed TONS of reports in #qa-agent-native"],
  [
    true,
    "The scan skipped parent messages within #product-agent-native-feedback.",
  ],
  [true, "Please also include #dev-agent-native-feedback."],
  [false, "The report artifact lists seven failed CI shards."],
  [false, "All channel pages were exhausted and every parent was inventoried."],
];
const FEEDBACK_ATTACHMENT_COVERAGE_RE =
  /\b(?:missed|skipped|ignored|overlooked|dropped|didn['’]?t\s+read|did\s+not\s+read)\b[^.!?\n]{0,100}\b(?:attachments?|screenshots?|images?|files?)\b|\b(?:attachment|file)[- ]only\s+(?:reply|message)\b[^.!?\n]{0,100}\b(?:treated|recorded|coerced|counted|handled|seen)\b[^.!?\n]{0,60}\b(?:empty|missing|absent|no|nothing)\b/i;
const FEEDBACK_ATTACHMENT_COVERAGE_REGEX_CASES = [
  [true, "The checker ignored the attachment-only reply and called it empty."],
  [true, "You missed the screenshots in the thread."],
  [true, "The file-only message was treated as missing evidence."],
  [false, "I attached a screenshot to the report."],
  [false, "Please inspect the image before reproducing the bug."],
];
const A2A_NEGATION_RE = String.raw`\b(?:don['’]?t|do not|shouldn['’]?t|should not|never|stop)\s+`;
const A2A_NEGATED_DIRECT_PEER_RE = String.raw`(?:delegate\w*\s+(?:to\s+)?|call\w*\s+)(?:the\s+)?(?:assets|design|analytics|slides|content|another|different|peer)\s+(?:app|agent)\b(?!['’]s)`;
const A2A_NEGATED_USE_PEER_RE = String.raw`use\s+(?:the\s+)?(?:assets|design|analytics|slides|content)\s+(?:app|agent)\b(?!['’]s)`;
const A2A_OVERDELEGATION_RE = new RegExp(
  [
    String.raw`\b(?:way too|too|so|overly)\s+(?:eager|quick|frequent|often|ready|inclined)\b[^.!?\n]{0,80}\b(?:a2a|call-agent|(?:delegat\w*|handoff\w*)\s+(?:to\s+)?(?:another|different|peer)\s+(?:app|agent))\b`,
    String.raw`\b(?:a2a|call-agent)\b[^.!?\n]{0,35}\b(?:delegat\w*|handoff\w*)\b[^.!?\n]{0,40}\b(?:irrelevant|unnecessary|not relevant|too eager|too much)\b`,
    `${A2A_NEGATION_RE}use\\s+(?:a2a|call-agent)\\b`,
    `${A2A_NEGATION_RE}${A2A_NEGATED_DIRECT_PEER_RE}`,
    `${A2A_NEGATION_RE}${A2A_NEGATED_USE_PEER_RE}`,
  ].join("|"),
  "i",
);
const A2A_OVERDELEGATION_REGEX_CASES = [
  [true, "We are being way too eager to use A2A when it is not relevant."],
  [true, "Slides should not delegate to the Design app for slide generation."],
  [true, "A2A delegation is unnecessary for work this app can do."],
  [true, "The A2A handoff is unnecessary for this local action."],
  [true, "Don't call the Assets app for this."],
  [true, "Stop calling the Design app."],
  [true, "Never use A2A for this."],
  [true, "Do not delegate to the peer app for this request."],
  [false, "Call a peer when it owns the credentials required for the task."],
  [false, "The Design app is available in this workspace."],
  [false, "Design system corrections are unrelated to app handoffs."],
  [false, "A2A is too slow for this generation task."],
  [false, "The A2A response has too much verbosity."],
  [false, "A2A has unnecessary latency."],
  [false, "The Assets app is not available in this workspace."],
  [false, "Never use stock assets for this slide."],
  [false, "Never use the Design color system for this slide."],
  [false, "Never use the Design app's color palette on this slide."],
  [
    false,
    "Don't use local image generation; use the Assets app for the brand library.",
  ],
  [
    false,
    "Use the Assets app for this image because the user asked for its brand library.",
  ],
  [true, "Don't use the Assets app; generate this image locally."],
  [
    false,
    "Delegate coding tasks to sub-agents when the user asks for parallel work.",
  ],
];

const FEEDBACK_UNREQUESTED_SLACK_POSTS_RE =
  /(?=[^.!?\n]*\bslack\b)(?=[^.!?\n]*\b(?:messages?|posts?|repl(?:y|ies)|threads?)\b)(?=[^.!?\n]*\b(?:never asked|unrequested|unsolicited|random|didn['’]t ask)\b)[^.!?\n]+/i;

const FEEDBACK_UNREQUESTED_SLACK_POSTS_CASES = [
  [true, "The bot reply in Slack was unrequested."],
  [true, "wtf are these slack messages that i never asked for"],
  [false, "Review the Slack thread. I never asked for a random report."],
  [false, "The Slack reply was requested."],
];

if (process.argv.includes("--self-test")) {
  const failures = FEEDBACK_UNREQUESTED_SLACK_POSTS_CASES.filter(
    ([expected, message]) =>
      FEEDBACK_UNREQUESTED_SLACK_POSTS_RE.test(message) !== expected,
  );
  failures.push(
    ...FLEET_REGEX_CASES.filter(
      ([key, expected, message]) =>
        matchesPattern(
          FLEET_PATTERNS.find((pattern) => pattern.key === key),
          message,
        ) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_REGEX_CASES.filter(
      ([expected, message]) =>
        UNANSWERED_FEEDBACK_FOLLOWUP_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...RESOURCE_CLEANUP_REGEX_CASES.filter(
      ([expected, message]) => RESOURCE_CLEANUP_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...MOUNTED_NAVIGATION_PATH_REGEX_CASES.filter(
      ([expected, message]) =>
        MOUNTED_NAVIGATION_PATH_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_REPLY_DETAIL_REGEX_CASES.filter(
      ([expected, message]) =>
        matchesPattern(FEEDBACK_REPLY_DETAIL_PATTERN, message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_OPEN_WITHOUT_QUESTION_REGEX_CASES.filter(
      ([expected, message]) =>
        FEEDBACK_OPEN_WITHOUT_QUESTION_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...COMMUNITY_PR_HANDLING_REGEX_CASES.filter(
      ([expected, message]) =>
        matchesPattern(COMMUNITY_PR_HANDLING_PATTERN, message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_CHANNEL_COVERAGE_REGEX_CASES.filter(
      ([expected, message]) =>
        FEEDBACK_CHANNEL_COVERAGE_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_SWEEP_LIFETIME_REGEX_CASES.filter(
      ([expected, message]) =>
        FEEDBACK_SWEEP_LIFETIME_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_ATTACHMENT_COVERAGE_REGEX_CASES.filter(
      ([expected, message]) =>
        FEEDBACK_ATTACHMENT_COVERAGE_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...A2A_OVERDELEGATION_REGEX_CASES.filter(
      ([expected, message]) => A2A_OVERDELEGATION_RE.test(message) !== expected,
    ),
  );
  const stressMessage = "reply and but ".repeat(7_000);
  const stressCorrection = `${stressMessage}reply too technical`;
  const stressNegation = "Replies are not too technical. ".repeat(3_500);
  const stressDenseNegative = "reply too ".repeat(4_000);
  const stressDenseCorrection = `${"reply too ".repeat(12_000)}Don't include commit hashes in replies.`;
  const stressBoundaryDensePrefix = "Replies are not too technical. ".repeat(
    12_000,
  );
  const stressStart = process.hrtime.bigint();
  const stressMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressMessage,
  );
  const stressCorrectionMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressCorrection,
  );
  const stressNegationMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressNegation,
  );
  const stressDurationMs =
    Number(process.hrtime.bigint() - stressStart) / 1_000_000;
  if (
    !stressCorrectionMatched ||
    stressMatched ||
    stressNegationMatched ||
    stressDurationMs > 2_000
  ) {
    failures.push([
      false,
      `Long feedback message took ${stressDurationMs.toFixed(1)} ms or matched unexpectedly`,
    ]);
  }
  const denseStart = process.hrtime.bigint();
  const denseNegativeMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressDenseNegative,
  );
  const denseCorrectionMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressDenseCorrection,
  );
  const denseDurationMs =
    Number(process.hrtime.bigint() - denseStart) / 1_000_000;
  if (
    denseNegativeMatched ||
    !denseCorrectionMatched ||
    denseDurationMs > 2_000
  ) {
    failures.push([
      false,
      `Dense feedback message took ${denseDurationMs.toFixed(1)} ms or matched unexpectedly`,
    ]);
  }
  const boundaryDenseStart = process.hrtime.bigint();
  const boundaryDenseNegativeMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressBoundaryDensePrefix,
  );
  const boundaryDenseCorrectionMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    `${stressBoundaryDensePrefix} Please use less internal detail in replies.`,
  );
  const boundaryDenseDurationMs =
    Number(process.hrtime.bigint() - boundaryDenseStart) / 1_000_000;
  if (
    boundaryDenseNegativeMatched ||
    !boundaryDenseCorrectionMatched ||
    boundaryDenseDurationMs > 2_000
  ) {
    failures.push([
      false,
      `Boundary-dense feedback message took ${boundaryDenseDurationMs.toFixed(1)} ms or matched unexpectedly`,
    ]);
  }
  const commaDenseNegative =
    "Please shorten the timeout in feedback replies, ".repeat(270);
  const commaDenseCorrection = `${commaDenseNegative} Please shorten the feedback reply.`;
  const commaDenseStart = process.hrtime.bigint();
  const commaDenseNegativeMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    commaDenseNegative,
  );
  const commaDenseCorrectionMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    commaDenseCorrection,
  );
  const commaDenseDurationMs =
    Number(process.hrtime.bigint() - commaDenseStart) / 1_000_000;
  if (
    commaDenseNegativeMatched ||
    !commaDenseCorrectionMatched ||
    commaDenseDurationMs > 2_000
  ) {
    failures.push([
      false,
      `Comma-dense feedback message took ${commaDenseDurationMs.toFixed(1)} ms or matched unexpectedly`,
    ]);
  }
  const stressApiResponseFollowups =
    "API responses are not too verbose. Actually, they are too technical. ".repeat(
      3_000,
    );
  const apiResponseFollowupStart = process.hrtime.bigint();
  const apiResponseFollowupsMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressApiResponseFollowups,
  );
  const apiResponseFollowupDurationMs =
    Number(process.hrtime.bigint() - apiResponseFollowupStart) / 1_000_000;
  if (apiResponseFollowupsMatched || apiResponseFollowupDurationMs > 5_000) {
    failures.push([
      false,
      `API response follow-ups took ${apiResponseFollowupDurationMs.toFixed(1)} ms or matched unexpectedly`,
    ]);
  }
  const stressLargeDenseNegative = "reply too ".repeat(100_000);
  const stressLargeDenseCorrection = `${stressLargeDenseNegative}Don't include commit hashes in replies.`;
  const largeDenseStart = process.hrtime.bigint();
  const largeDenseNegativeMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressLargeDenseNegative,
  );
  const largeDenseCorrectionMatched = matchesPattern(
    FEEDBACK_REPLY_DETAIL_PATTERN,
    stressLargeDenseCorrection,
  );
  const largeDenseDurationMs =
    Number(process.hrtime.bigint() - largeDenseStart) / 1_000_000;
  if (
    largeDenseNegativeMatched ||
    !largeDenseCorrectionMatched ||
    largeDenseDurationMs > 2_000
  ) {
    failures.push([
      false,
      `Large dense feedback message took ${largeDenseDurationMs.toFixed(1)} ms or matched unexpectedly`,
    ]);
  }
  failures.push(
    ...AUTH_PAGE_BACKGROUND_REGRESSION_CASES.filter(
      ([expected, message]) =>
        AUTH_PAGE_BACKGROUND_REGRESSION_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...SHIPPING_CHURN_REGEX_CASES.filter(
      ([expected, message]) => SHIPPING_CHURN_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...UNAUTHORIZED_PR_PUSH_REGEX_CASES.filter(
      ([expected, message]) => matchesUnauthorizedPrPush(message) !== expected,
    ),
  );
  failures.push(
    ...OWN_PR_COMMENT_AUTHORIZATION_REGEX_CASES.filter(
      ([expected, message]) =>
        matchesOwnPrCommentAuthorization(message) !== expected,
    ),
  );
  failures.push(
    ...BETA_PUBLISHER_RUN_INTERFERENCE_REGEX_CASES.filter(
      ([expected, message]) =>
        BETA_PUBLISHER_RUN_INTERFERENCE_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...BETA_OVERVERIFICATION_REGEX_CASES.filter(
      ([expected, message]) =>
        BETA_OVERVERIFICATION_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_RELEASE_COVERAGE_REGEX_CASES.filter(
      ([expected, message]) =>
        matchesFeedbackReleaseCoverage(message) !== expected,
    ),
  );
  failures.push(
    ...E2E_ISSUE_FANOUT_REGEX_CASES.filter(
      ([expected, message]) => E2E_ISSUE_FANOUT_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...E2E_ISSUE_FANOUT_NORMALIZATION_CASES.filter(
      ([expected, message]) =>
        E2E_ISSUE_FANOUT_RE.test(
          textForPattern(normalizeHumanText(message), true),
        ) !== expected,
    ),
  );
  failures.push(
    ...LEGACY_LINE_NORMALIZATION_CASES.filter(
      ([expected, message]) =>
        AUTH_PAGE_BACKGROUND_REGRESSION_RE.test(
          textForPattern(normalizeHumanText(message)),
        ) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_REPORTS_MISSED_REGEX_CASES.filter(
      ([expected, message]) =>
        FEEDBACK_REPORTS_MISSED_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_NO_LOCAL_REPRO_REGEX_CASES.filter(
      ([expected, message]) =>
        FEEDBACK_NO_LOCAL_REPRO_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...BABYSIT_LEASE_BLOCKS_WORK_REGEX_CASES.filter(
      ([expected, message]) =>
        BABYSIT_LEASE_BLOCKS_WORK_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...STALE_PR_WATCHER_REGEX_CASES.filter(
      ([expected, message]) => STALE_PR_WATCHER_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...SHIP_STOPPED_BEFORE_MERGE_REGEX_CASES.filter(
      ([expected, message]) =>
        SHIP_STOPPED_BEFORE_MERGE_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...CREDENTIAL_REGEX_CASES.filter(
      ([expected, message]) =>
        CREDENTIAL_NAMESPACE_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...DESIGN_FEEDBACK_REGEX_CASES.filter(
      ([expected, message]) =>
        DESIGN_FEEDBACK_SCOPE_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...GENERIC_VISUAL_DESIGN_REGEX_CASES.filter(
      ([expected, message]) =>
        GENERIC_VISUAL_DESIGN_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...PROMO_ARTWORK_READABILITY_REGEX_CASES.filter(
      ([expected, message]) =>
        PROMO_ARTWORK_READABILITY_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_EYES_REGEX_CASES.filter(
      ([expected, message]) => FEEDBACK_EYES_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...FEEDBACK_STATUS_REACTIONS_REGEX_CASES.filter(
      ([expected, message]) =>
        FEEDBACK_STATUS_REACTIONS_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...POST_MERGE_FEEDBACK_FOLLOWUP_REGEX_CASES.filter(
      ([expected, message]) =>
        POST_MERGE_FEEDBACK_FOLLOWUP_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...PR_REVIEW_HANDOFF_REGEX_CASES.filter(
      ([expected, message]) =>
        PR_REVIEW_HANDOFF_MATCHER.test(message) !== expected,
    ),
  );
  failures.push(
    ...PR_REVIEW_DISPOSITION_REGEX_CASES.filter(
      ([expected, message]) =>
        PR_REVIEW_DISPOSITION_MATCHER.test(message) !== expected,
    ),
  );
  failures.push(
    ...WORKTREE_BRANCH_PERMISSION_REGEX_CASES.filter(
      ([expected, message]) =>
        WORKTREE_BRANCH_PERMISSION_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...BRANCH_WORKTREE_ASK_REGEX_CASES.filter(
      ([expected, message]) =>
        BRANCH_WORKTREE_ASK_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...BRANCH_CLASSIFICATION_REGEX_CASES.filter(
      ([expectedMoves, expectedPrompt, message]) =>
        BRANCH_MOVES_RE.test(message) !== expectedMoves ||
        BRANCH_WORKTREE_ASK_RE.test(message) !== expectedPrompt,
    ),
  );
  failures.push(
    ...SLOW_EDITOR_RUNTIME_REGEX_CASES.filter(
      ([expected, message]) =>
        SLOW_EDITOR_RUNTIME_RE.test(message) !== expected,
    ),
  );
  failures.push(
    ...SNAPSHOT_DIFF_REVIEW_REGEX_CASES.filter(
      ([expected, message]) =>
        SNAPSHOT_DIFF_REVIEW_RE.test(message) !== expected,
    ),
  );
  if (failures.length > 0) {
    console.error("Feedback regex self-test failed:", failures);
    process.exitCode = 1;
  } else {
    console.log(
      `Friction regex self-test passed (${FLEET_REGEX_CASES.length + FEEDBACK_UNREQUESTED_SLACK_POSTS_CASES.length + FEEDBACK_REGEX_CASES.length + RESOURCE_CLEANUP_REGEX_CASES.length + MOUNTED_NAVIGATION_PATH_REGEX_CASES.length + AUTH_PAGE_BACKGROUND_REGRESSION_CASES.length + SHIPPING_CHURN_REGEX_CASES.length + UNAUTHORIZED_PR_PUSH_REGEX_CASES.length + OWN_PR_COMMENT_AUTHORIZATION_REGEX_CASES.length + BETA_PUBLISHER_RUN_INTERFERENCE_REGEX_CASES.length + BETA_OVERVERIFICATION_REGEX_CASES.length + BABYSIT_LEASE_BLOCKS_WORK_REGEX_CASES.length + STALE_PR_WATCHER_REGEX_CASES.length + SHIP_STOPPED_BEFORE_MERGE_REGEX_CASES.length + CREDENTIAL_REGEX_CASES.length + DESIGN_FEEDBACK_REGEX_CASES.length + GENERIC_VISUAL_DESIGN_REGEX_CASES.length + PROMO_ARTWORK_READABILITY_REGEX_CASES.length + FEEDBACK_EYES_REGEX_CASES.length + FEEDBACK_STATUS_REACTIONS_REGEX_CASES.length + POST_MERGE_FEEDBACK_FOLLOWUP_REGEX_CASES.length + PR_REVIEW_HANDOFF_REGEX_CASES.length + PR_REVIEW_DISPOSITION_REGEX_CASES.length + WORKTREE_BRANCH_PERMISSION_REGEX_CASES.length + BRANCH_WORKTREE_ASK_REGEX_CASES.length + BRANCH_CLASSIFICATION_REGEX_CASES.length + SLOW_EDITOR_RUNTIME_REGEX_CASES.length + SNAPSHOT_DIFF_REVIEW_REGEX_CASES.length + FEEDBACK_RELEASE_COVERAGE_REGEX_CASES.length + FEEDBACK_NO_LOCAL_REPRO_REGEX_CASES.length + FEEDBACK_REPORTS_MISSED_REGEX_CASES.length + E2E_ISSUE_FANOUT_REGEX_CASES.length + E2E_ISSUE_FANOUT_NORMALIZATION_CASES.length + LEGACY_LINE_NORMALIZATION_CASES.length + FEEDBACK_REPLY_DETAIL_REGEX_CASES.length + FEEDBACK_OPEN_WITHOUT_QUESTION_REGEX_CASES.length + FEEDBACK_CHANNEL_COVERAGE_REGEX_CASES.length + FEEDBACK_SWEEP_LIFETIME_REGEX_CASES.length + A2A_OVERDELEGATION_REGEX_CASES.length + COMMUNITY_PR_HANDLING_REGEX_CASES.length + 1} cases).`,
    );
  }
  process.exit(failures.length > 0 ? 1 : 0);
}

const PATTERNS = [
  {
    key: "editorial-test-log",
    label: "Had to ask for reader takeaways instead of a test log",
    fixedBy: "packages/docs/.agents/skills/store-editorial + guide-wording",
    re: /\b(?:reads?|sounds?|looks?) (?:a (?:bit|lot) )?like (?:an? |the )?(?:test|qa) (?:logs?|scripts?)\b|\b(?:stop|hate|tired of|too much|again)\b[^.!?\n]{0,90}\b(?:test|qa) (?:logs?|scripts?)\b/i,
  },
  ...FLEET_PATTERNS,
  {
    key: "snapshot-oracle-diff",
    label: "Had to clarify snapshot output is reviewed as a diff",
    fixedBy:
      ".agents/skills/adding-tests-and-ci snapshot review bullet (2026-10-26)",
    re: SNAPSHOT_DIFF_REVIEW_RE,
  },
  {
    key: "no-failing-test-first",
    label: "Had to ask for a failing test before the fix",
    fixedBy:
      "guard:e2e-quarantine + templates/design/.agents/skills/design-editor-architecture (2026-09-02)",
    re: /\b(write|add).{0,24}(failing|red) test|test.{0,16}fail(s|ed)? first|where'?s the (failing )?test|no test for (this|that) (fix|bug)|prove it fails\b/i,
  },
  {
    key: "shipping-churn",
    label: "Had to stop routine ship commits or main merges",
    fixedBy: ".agents/skills/ship + .agents/skills/babysit-pr (2026-08-27)",
    re: SHIPPING_CHURN_RE,
  },
  {
    key: "unauthorized-pr-push",
    label: "Had to prohibit pushes to someone else's PR",
    fixedBy:
      "AGENTS.md + ship + babysit-pr + review-latest-feedback (exact-PR authorization, 2026-09-28)",
    re: { test: matchesUnauthorizedPrPush },
  },
  {
    key: "unauthorized-pr-comment",
    label: "Had to clarify authorization for replies on our own PRs",
    fixedBy:
      "AGENTS.md + ship + ship-now + babysit-pr (own-PR review reply scope, 2026-10-08)",
    re: { test: matchesOwnPrCommentAuthorization },
  },
  {
    key: "babysit-lease-blocks-work",
    label: "Had to ask for requested work to continue after a lease failure",
    fixedBy: ".agents/skills/babysit-pr foreground fallback (2026-09-25)",
    re: BABYSIT_LEASE_BLOCKS_WORK_RE,
  },
  {
    key: "stale-pr-watchers",
    label: "Had to stop a monitor after its PR was complete",
    fixedBy:
      ".agents/skills/babysit-pr + ship-watchdog (terminal-state and opt-in gates, 2026-09-23)",
    re: STALE_PR_WATCHER_RE,
  },
  {
    key: "branch-moves",
    label: "Unrequested branch creation / movement",
    fixedBy: ".agents/skills/new-branch (activation guard, 2026-07-28)",
    re: BRANCH_MOVES_RE,
  },
  {
    // Added 2026-09-25 because `branch-moves` measures unwanted branch moves,
    // while asking permission to create a safe branch inside a task-owned
    // worktree is a separate, repeated error.
    key: "worktree-branch-permission",
    label: "Had to correct permission asks for task-owned worktree branches",
    fixedBy:
      ".agents/skills/new-branch + ship + concurrent-agents (worktree ownership, 2026-09-25)",
    re: WORKTREE_BRANCH_PERMISSION_RE,
  },
  {
    key: "branch-worktree-ask",
    label: "Had to correct branch, worktree, or authorized PR sync prompts",
    fixedBy:
      "AGENTS.md + ship + new-branch + babysit-pr (task-scoped authorization persists across resumptions, 2026-10-21)",
    re: BRANCH_WORKTREE_ASK_RE,
  },
  {
    key: "design-feedback-scope",
    label: "Had to ask to act on design feedback",
    fixedBy:
      ".agents/skills/review-latest-feedback (design/UX scope, 2026-09-11)",
    re: DESIGN_FEEDBACK_SCOPE_RE,
  },
  {
    key: "feedback-no-local-repro",
    label: "Had to ask the feedback sweep to attempt reproducing a defect",
    fixedBy:
      ".agents/skills/review-latest-feedback (local reproduction before evidence limits, 2026-10-07)",
    re: FEEDBACK_NO_LOCAL_REPRO_RE,
  },
  {
    key: "feedback-reports-missed",
    label: "Had to point out reports the feedback sweep never picked up",
    fixedBy:
      ".agents/skills/review-latest-feedback (unmarked-root backstop search every run, 2026-11-05)",
    re: FEEDBACK_REPORTS_MISSED_RE,
  },
  {
    key: "false-done",
    label: "Reported done while still broken",
    fixedBy: ".agents/skills/verifying-changes (2026-07-31)",
    re: /\b(you (said|claimed) (you )?fixed|third time|still (broken|not working|happening)|didn'?t (actually )?(work|fix)|not (actually )?fixed)\b/i,
  },
  {
    key: "auth-page-background-regression",
    label: "Had to repeat the sign-in wave or no-flash requirement",
    fixedBy:
      ".agents/skills/authentication + Toolkit auth SSR and shared wave regression tests (2026-10-05)",
    re: AUTH_PAGE_BACKGROUND_REGRESSION_RE,
  },
  {
    key: "ssr-cache-regression",
    label: "Had to repeat the public SSR/SWR cache contract",
    fixedBy:
      "guard:ssr-cache-artifact + performance skill cache artifact contract (2026-08-20)",
    re: /\b(?:cache|caching|cache-control|stale-while-revalidate|SWR|CDN)\b[^.!?]{0,140}\b(?:wrong|broken|slow|again|regression|revert|reverted|no-cache|no-store|max-age=0|must-revalidate|fire|every few weeks)\b/i,
  },
  {
    key: "request-path-schema",
    label:
      "Reported schema work on the request path, a missing framework table, or migration drift",
    fixedBy:
      "defineStore registry + store-migrations.lock.json in guard:release-schema-complete + framework-stores skill (2026-10-15)",
    re: /\b(?:migrations?|ensure\w*Table|schema|ddl|CREATE TABLE)\b[^.!?]{0,80}\b(?:every (?:cold start|request|boot)|on cold start|hundreds of|not migrated|SchemaNotMigrated|relation [^ ]+ does not exist|missing (?:table|column)|drift(?:ed)?)\b|\b(?:hundreds of|every cold start|each cold start)\b[^.!?]{0,40}\b(?:migrations?|schema checks?|ddl)\b/i,
  },
  {
    key: "slow-list-query",
    label: "Reported a list/read that is slow in production",
    fixedBy:
      "guard:no-blob-column-predicate + performance skill heavy-column rule (2026-08-22)",
    re: /\b(?:list|lists|query|queries|search|sidebar|dashboard|page|endpoint|request|chats?|threads?|results?|rows?|load(?:ing)?)\b[^.!?]{0,80}\b(?:takes? forever|so slow|insanely slow|really slow|super slow|\d+\s*(?:s|sec|seconds)\s*to\s*(?:load|populate|render))\b/i,
  },
  {
    key: "slow-editor-runtime",
    label:
      "Reported an editor or canvas that lags, flashes, or uses too much memory",
    fixedBy:
      "performance skill client-runtime section + templates/design/.agents/skills/design-editor-performance + design perf budget (2026-10-02)",
    re: SLOW_EDITOR_RUNTIME_RE,
  },
  {
    key: "unnecessary-realtime-sync",
    label: "Had to stop broad or unnecessary background sync",
    fixedBy:
      "guard:realtime-opt-in + .agents/skills/real-time-sync (2026-09-28)",
    re: /\b(?:too many|too much|every page|all pages|all tabs|unnecessary|unneeded|don't need|do not need|shouldn't|should not|default on|by default)\b[^.!?]{0,100}\b(?:real[- ]?time|realtime|poll(?:ing|s)?|SSE|background sync|sync transport)\b|\b(?:real[- ]?time|realtime|poll(?:ing|s)?|SSE|background sync|sync transport)\b[^.!?]{0,100}\b(?:too many|too much|every page|all pages|all tabs|unnecessary|unneeded|don't need|do not need|shouldn't|should not|default on|by default)\b/i,
  },
  {
    key: "stopped-early",
    label: "Stopped mid-task / queued instead of doing",
    fixedBy: ".agents/skills/verifying-changes (2026-07-31)",
    re: /\b(stop stopping|keep stopping|why (did|do) you stop|don'?t stop|still queued|should be doing everything now)\b/i,
  },
  {
    key: "resource-cleanup",
    label: "Had to ask agents to close spawned tabs or stop processes",
    fixedBy: "AGENTS.md + personal global resource-cleanup rule (2026-09-25)",
    re: RESOURCE_CLEANUP_RE,
  },
  {
    key: "ship-stopped-before-merge",
    label: "Had to demand authorized /ship continue through merge",
    fixedBy:
      ".agents/skills/ship + babysit-pr (goal and blocking merge lifecycle, 2026-09-24)",
    re: SHIP_STOPPED_BEFORE_MERGE_RE,
  },
  {
    key: "cheap-model",
    label: "Told to delegate to a cheaper model",
    fixedBy: ".agents/skills/delegating-work (2026-07-31)",
    re: /\b(coding on the main thread|cheaper (sub ?agents?|models?)|use (sonnet|terra|luna|haiku)|not you,? the main thread|don'?t use (you|fable|opus))\b/i,
  },
  {
    key: "symptom-by-symptom-fixes",
    label:
      "Had to ask for fixes grouped by root cause instead of one at a time",
    fixedBy:
      ".agents/skills/review-latest-feedback and address-feedback (2026-11-19)",
    re: /\b(group(ed)? (these|the|those|all|related) (feedback|reports?|bugs|issues|fixes) (by|into|together)|(fix(es|ed|ing)?|handle[ds]?|address(ed)?) (these|the|each|every) (feedback item|report|bug|issue)s? (one|each) (at a time|by one|separately)|(fix(es|ed|ing)?|handle[ds]?|address(ed)?) (each|every) (feedback item|report|bug|issue) separately|(these|the) (reports|bugs|issues) (one by one|one at a time|separately)|one (bug|fix) not (five|many|\d+))\b/i,
  },
  {
    key: "review-round-churn",
    label:
      "Had to cap bot review rounds to critical-and-high only after round 2",
    fixedBy: ".agents/skills/babysit-pr (Review round cap, 2026-11-20)",
    re: /\b(too many (rounds? of )?(bot |ai |code )?reviews?( rounds?)?|(\d+ )?(review )?rounds? of (bot |ai )?review (is|are) (way )?too much|after a couple (of )?rounds,? (let'?s )?only (worry about|fix) critical)\b/i,
  },
  {
    key: "pr-file-overlap",
    label: "Had to ask whether open PRs already touch the same files",
    fixedBy:
      ".agents/skills/review-latest-feedback and address-feedback (2026-11-19)",
    re: /\b(open prs? (already )?(touch\w*|overlap\w*) (the )?same files?|same files? (as|in|that) (another|an|other|open)( open)? prs?|(overlapping|shared) files? (with|in|across) (another|an|other|open)( open)? prs?|prs? (that )?(touch|edit)\w* the same files?)\b/i,
  },
  {
    key: "missed-siblings",
    label: "Had to ask whether sibling call sites were swept",
    fixedBy: ".agents/skills/fix-at-the-boundary (2026-07-31)",
    re: /\b(any other (apps?|providers?|templates?|places?)|other (apps?|templates?) (that )?do(es)? this|same (bug|issue|thing) (in|across)|sweep of other|fix that too)\b/i,
  },
  {
    key: "mounted-navigation-path",
    label: "Had to correct mounted vs router-local navigation paths",
    fixedBy:
      ".agents/skills/context-awareness (local path and publicPath contract, 2026-10-19)",
    re: MOUNTED_NAVIGATION_PATH_RE,
  },
  {
    key: "ai-gate-bypass",
    label: "Had to repeat that prompts must not send without connected AI",
    fixedBy:
      "guard:chat-send-gate + shared readiness dispatch gate (2026-10-08)",
    re: /\b(?:never|can(?:not|'t)|must not|should not|shouldn't)\b[^.!?\n]{0,100}\b(?:send|submit)\b[^.!?\n]{0,80}\b(?:prompt|message)s?\b[^.!?\n]{0,100}\b(?:without|unless)\b[^.!?\n]{0,60}\b(?:AI|LLM|provider)\b|\b(?:send|submit)\b[^.!?\n]{0,80}\b(?:prompt|message)s?\b[^.!?\n]{0,60}\bwithout\b[^.!?\n]{0,40}\b(?:AI|LLM|provider)\b|\b(?:AI|LLM) provider\b[^.!?\n]{0,40}\b(?:not connected|not configured|missing)\b/i,
  },
  {
    key: "credential-wrong-namespace",
    label: "Had to stop a credential rotation that was the wrong fix",
    fixedBy:
      "pnpm check:google-redirect-uris (MISMATCHED-PAIRS remediation, 2026-08-29)",
    re: new RegExp(
      [
        String.raw`\b(?:don'?t|do not|stop|no need to|didn'?t need to)\b[^.!?]{0,60}\b(?:rotat\w+|regenerat\w+|new secret|another key|update the key)\b`,
        String.raw`\b(?:wrong|losing|stale) (?:key|secret|pair|namespace)\b`,
        CREDENTIAL_NAMESPACE_RE.source,
      ].join("|"),
      "i",
    ),
  },
  {
    key: "missed-localization",
    label: "Had to ask whether changed copy was translated",
    fixedBy: "guard:i18n-changed-copy + AGENTS.md review rule (2026-08-20)",
    re: /\b(?:forgot|missed|missing|stale|not updated|didn['’]?t update|update(?:d)?|add)\b[^.!?]{0,100}\b(?:translation|translations|locali[sz]ation|locale|i18n)\b|\b(?:translation|translations|locali[sz]ation|locale|i18n)\b[^.!?]{0,100}\b(?:forgot|missed|missing|stale|not updated|didn['’]?t update)\b/i,
  },
  {
    key: "unanswered-feedback-followup",
    label: "Had to ask whether unanswered feedback was rechecked",
    fixedBy: ".agents/skills/review-latest-feedback (2026-08-19)",
    re: UNANSWERED_FEEDBACK_FOLLOWUP_RE,
  },
  {
    key: "collision",
    label: "Agents clobbering each other in the shared checkout",
    fixedBy: ".agents/skills/concurrent-agents",
    re: /\b(collision|overwrit\w+|clobber\w*|reverted (my|our|their) work|lost (my|our) (work|edits)|another agent (is|was) (shipping|editing))\b/i,
  },
  {
    key: "repo-temp-files",
    label: "Had to clarify where repo-local temporary files belong",
    fixedBy: "AGENTS.md root .tmp/ rule (2026-08-25)",
    re: /\b(?:where|only|put|place|stop|don['’]t|do not)\b[^.!?]{0,80}\b(?:temp(?:orary)?|scratch)\b[^.!?]{0,80}\b(?:files?|artifacts?|output|folder|directory|repo|repository|gitignored)\b/i,
  },
  {
    key: "unpushed-work",
    label: "Had to demand local work be pushed",
    fixedBy: "pnpm ship:push (scripts/ship-push.mjs, 2026-08-12)",
    re: /\b(push (up|it up|them up|all|everything|shit up)|not pushed|never pushed|unpushed|files to push|tons of (local|files)|push the local)\b/i,
  },
  {
    key: "beta-production-split",
    label: "Had to clarify beta auto-deploy vs manual production",
    fixedBy:
      ".agents/skills/ship + .agents/skills/ship-and-monitor (2026-08-20)",
    re: /\b(?:netlify\s+lock|(?:remove|clear|unlock).*\b(?:netlify|production)\s+lock|\b(?:main|merge|merged)\b[^.!?]{0,70}\b(?:auto[- ]?deploy|deploys?|go(?:es)? live)\b[^.!?]{0,50}\bproduction\b|\bproduction\b[^.!?]{0,70}\b(?:manual|not auto|doesn['’]t auto|isn['’]t auto)|\bbeta\b[^.!?]{0,70}\bproduction\b[^.!?]{0,40}\b(?:split|manual|not automatic)\b)/i,
  },
  {
    key: "beta-oververification",
    label: "Had to stop routine beta behavior checks",
    fixedBy: ".agents/skills/verifying-changes + ship-and-monitor (2026-09-27)",
    re: BETA_OVERVERIFICATION_RE,
  },
  {
    key: "beta-publisher-run-interference",
    label: "Had to stop manual beta publisher run interference",
    fixedBy: ".agents/skills/ship-and-monitor (2026-09-26)",
    re: BETA_PUBLISHER_RUN_INTERFERENCE_RE,
  },
  {
    key: "no-progress",
    label: "Had to chase status on a long-running run",
    fixedBy: ".agents/skills/reporting-progress (2026-08-12)",
    re: /\b(hows? (it going|we looking)|what'?s the status|are we done|you done|did you finish|how close|still (going|running|working)|progress check|any update)\b/i,
  },
  {
    key: "feedback-reply-tone",
    label:
      "Reported duplicate feedback clarification or missing thank-first reply",
    fixedBy:
      ".agents/skills/address-feedback* + .agents/skills/review-prs (first-contact thanks, 2026-09-24)",
    re: /\b(?:ask(?:ed|ing)?|request(?:ed|ing)?)\b[^.!?]{0,100}\bclarif(?:ication|y)\b|\b(?:ask(?:ed|ing)?|request(?:ed|ing)?)\b[^.!?]{0,100}\b(?:again|repeat(?:ed|ing)?|restate|re-?provide)\b|\b(?:again|repeat(?:ed|ing)?|restate|re-?provide)\b[^.!?]{0,80}\b(?:url|link|details?|information|issue)\b|\bclarif(?:ication|y)\b[^.!?]{0,120}\b(?:already|thread|reply|fixed|fixing|solved|found|agent-native|someone|details?|not|unfriendly|robotic|tone|warm|harsh)\b|\bthank(?:s|ed|ing)?\b[^.!?]{0,80}\b(?:first|before|them|reporter)\b|\b(?:didn'?t|doesn'?t|without|skipped|forgot(?:ten)?)\b[^.!?]{0,80}\bthank(?:s|ed|ing)?\b/i,
  },
  {
    key: "feedback-reply-detail",
    label: "Had to correct overly technical feedback replies",
    fixedBy:
      ".agents/skills/review-latest-feedback + address-feedback-with-replies (concise, plain-language replies, 2026-10-09)",
    ...FEEDBACK_REPLY_DETAIL_PATTERN,
  },
  {
    key: "feedback-open-without-question",
    label: "Had to ask the feedback sweep for a direct question when blocked",
    fixedBy:
      ".agents/skills/review-latest-feedback (direct question when reporter-side evidence blocks a fix, 2026-10-12)",
    re: FEEDBACK_OPEN_WITHOUT_QUESTION_RE,
  },
  {
    key: "community-pr-handling",
    label: "Had to correct how an outside contributor's PR was handled",
    fixedBy:
      ".agents/skills/community-prs (owner, time limits, credit, and reply voice, 2026-10-15)",
    ...COMMUNITY_PR_HANDLING_PATTERN,
  },
  {
    key: "pr-review-handoff",
    label: "Had to correct PR merge handoffs or repeated external follow-ups",
    fixedBy:
      ".agents/skills/review-prs (ready-PR merge action and external reply gate)",
    re: PR_REVIEW_HANDOFF_MATCHER,
  },
  {
    key: "pr-review-reply-disposition",
    label: "Had to correct vague PR reply dispositions",
    fixedBy:
      ".agents/skills/review-prs + ship (no vague closing; next action and owner)",
    re: PR_REVIEW_DISPOSITION_MATCHER,
  },
  {
    key: "feedback-eyes-missed",
    label: "Had to demand correct 👀 ownership and release",
    fixedBy:
      ".agents/skills/review-latest-feedback (every 👀 closes with ✅ or 🎫 plus a reply in the same run, 2026-10-26)",
    re: FEEDBACK_EYES_RE,
  },
  {
    key: "feedback-status-reactions",
    label:
      "Had to ask for checkmark/ticket reactions matching feedback outcomes",
    fixedBy:
      ".agents/skills/review-latest-feedback (reaction contract table, 2026-10-26)",
    re: FEEDBACK_STATUS_REACTIONS_RE,
  },
  {
    key: "post-merge-feedback-followup",
    label: "Had to ask for Slack follow-up after a feedback fix merged",
    fixedBy: ".agents/skills/review-latest-feedback (2026-09-30)",
    re: POST_MERGE_FEEDBACK_FOLLOWUP_RE,
  },
  {
    key: "repeat-report-refix",
    label: "Told we keep re-fixing an already-reported bug",
    fixedBy:
      ".agents/skills/review-latest-feedback (2026-09-02 repeat-report gate)",
    re: /\b(?:same|identical)\b[^.!?\n]{0,60}\b(?:thing|bug|issue|problem|report|error|failure)\b[^.!?\n]{0,80}\b(?:again|over and over|on repeat|repeatedly|multiple times|keeps? (?:getting )?report\w*|twice|three times|third time)\b|\bkeep(?:s)?\b[^.!?\n]{0,40}\b(?:re-?)?(?:fix|investigat|report)\w*\b[^.!?\n]{0,60}\b(?:same|again|over and over|on repeat)\b|\b(?:already|previously)\b[^.!?\n]{0,50}\b(?:said|told|claimed|marked)\b[^.!?\n]{0,40}\bfixed\b[^.!?\n]{0,60}\b(?:still|again|not|isn['’]?t)\b|\b(?:report|answer|fix)(?:ed|s)?\b[^.!?\n]{0,60}\b(?:twice|three times|two|three|four)\b[^.!?\n]{0,40}\b(?:times?|separate|different)\b[^.!?\n]{0,40}\b(?:investigat\w*|report\w*|thread\w*|repl\w*)\b|\b(?:duplicate|dupe)\w*\b[^.!?\n]{0,50}\b(?:investigation|report|of the same|work)\b/i,
  },
  {
    key: "feedback-unrequested-slack-posts",
    label: "Reported unrequested feedback sweep Slack posts",
    fixedBy:
      ".agents/skills/review-latest-feedback (claimed and investigated threads)",
    re: FEEDBACK_UNREQUESTED_SLACK_POSTS_RE,
  },
  {
    key: "feedback-question-volume",
    label: "Told the feedback sweep asked too many or low-value questions",
    fixedBy:
      ".agents/skills/review-latest-feedback (2026-09-01 three-question budget)",
    re: /\b(?:too many|so many|stop asking|spam(?:ming|med)?|carpet|blast(?:ed|ing)?|barrage|flood(?:ed|ing)?)\b[^.!?\n]{0,80}\b(?:questions?|asks?|replies|messages?|threads?)\b|\b(?:questions?|asks?|replies|messages?)\b[^.!?\n]{0,60}\b(?:odd|weird|strange|pointless|useless|low[- ]value|generic|templated|robotic|noisy|annoying)\b|\b(?:don['’]?t|do not|stop|quit)\b[^.!?\n]{0,60}\b(?:ask(?:ing)?|reply(?:ing)?|post(?:ing)?)\b[^.!?\n]{0,60}\b(?:every|each|all)\b[^.!?\n]{0,40}\b(?:thread|report|message|item)\b/i,
  },
  {
    key: "e2e-issue-fanout",
    label: "Had to stop per-test E2E issue creation",
    fixedBy:
      ".agents/skills/review-latest-feedback (one grouped #qa-agent-native message per run, 2026-10-26)",
    re: E2E_ISSUE_FANOUT_RE,
    lineSensitive: true,
  },
  {
    key: "feedback-channel-coverage",
    label: "Had to ask for feedback-channel or parent-report coverage",
    fixedBy:
      ".agents/skills/review-latest-feedback (open 👀 items first, then each channel read to the window start, 2026-10-26)",
    re: FEEDBACK_CHANNEL_COVERAGE_RE,
  },
  {
    key: "feedback-sweep-unbounded",
    label: "Had to stop an open-ended feedback sweep",
    fixedBy:
      ".agents/skills/review-latest-feedback (5-day window, 15-minute collect budget, 2026-10-26)",
    re: FEEDBACK_SWEEP_LIFETIME_RE,
  },
  {
    key: "feedback-attachment-coverage",
    label: "Had to ask the feedback sweep to preserve attachment-only evidence",
    fixedBy:
      ".agents/skills/review-latest-feedback (open screenshots and attachments first, 2026-10-26)",
    re: FEEDBACK_ATTACHMENT_COVERAGE_RE,
  },
  {
    key: "feedback-release-coverage",
    label:
      "Had to ask the feedback sweep to inspect failed deploys or publishes",
    fixedBy:
      ".agents/skills/review-latest-feedback (deployment/release scan coverage, 2026-10-06)",
    re: { test: matchesFeedbackReleaseCoverage },
  },
  {
    key: "a2a-user-identity-boundary",
    label: "Had to correct user identity trusted from a shared A2A org secret",
    fixedBy:
      ".agents/skills/a2a-protocol + shared A2A/MCP identity verifier (2026-10-05)",
    re: /\b(?:a2a|mcp)\b[^.!?\n]{0,100}\b(?:impersonat\w*|shared (?:org|organization|team) secret|org(?:anization)? secret|forg(?:e|ed|ery)|approvedActions)\b|\b(?:impersonat\w*|forg(?:e|ed|ery))\b[^.!?\n]{0,100}\b(?:a2a|mcp|org(?:anization)? secret)\b/i,
  },
  {
    key: "cross-thread-interference",
    label: "Agent acted on other agents' threads or work uninvited",
    fixedBy: ".agents/skills/reporting-progress (2026-08-12)",
    re: /\b(other (chats?|threads?|agents?)|pause (their|other)|don'?t (tell|message) (other|the other)|didn'?t ask you to (touch|message))\b/i,
  },
  {
    key: "agent-tool-misuse",
    label:
      "Had to tell an agent which tool to call, or to author content itself instead of delegating to ask_app / the in-app agent",
    fixedBy:
      "external-agents skill + initialToolNames→MCP instructions (2026-09-05)",
    re: /\b(?:use|call) (?:the )?(?:right |correct |named )?tool\b|\bwrong tool\b|\bdon['’]t (?:use|call) ask_app\b|\b(?:write|author) (?:it|the (?:content|copy|text|deck|slide|design)) yourself\b|\bdon['’]t delegate (?:this|that|authoring)\b|\bstop waiting (?:on|for) the (?:in-app agent|app['’]s agent)\b/i,
  },
  {
    key: "a2a-overdelegation",
    label: "Had to turn down unnecessary A2A delegation",
    fixedBy:
      "local-first A2A threshold in runtime prompts, app instructions, and A2A skills (2026-10-19)",
    re: A2A_OVERDELEGATION_RE,
  },
  {
    key: "text-heavy-ui",
    label: "Told the UI has too much text / chrome upfront",
    fixedBy:
      "guard:no-default-chrome + .agents/skills/frontend-design (2026-08-12)",
    re: /\b(too much (text|copy|chrome)|too many (words|titles|headers|labels|sections)|so much text|text[ -]?heavy|text overload|(less|fewer|way less|trim the|bloated with|unnecessary) (text|copy)|too (wordy|verbose)|too keen to add|descriptions? everywhere|remove (the|that) (descriptions?|titles?|headers?|breadcrumbs?|eyebrows?|subtitles?|blurb|subtext|copy|top bar|bottom row)|(we|i) don'?t need (the|these|those|that|all|an?)[^.!?]{0,50}\b(text|titles?|headers?|sections?|descriptions?|eyebrows?|labels?|rows?|blocks?|copy|line|about)|don'?t show the (sub ?text|description|title)|eyebrows?\b|overwhelming|clutter(ed)?\b|too busy|in your face|minimal u[ix]|less info upfront|progressive disclosure)/i,
  },
  {
    key: "promo-artwork-readability",
    label:
      "Had to ask for promo artwork text/hierarchy readable at delivery size",
    fixedBy:
      "templates/design/.agents/skills/design-generation (conditional fixed-canvas typography and intended-display-scale check; added 2026-10-23; first measurement 0 in the prior 2 weeks, with no earlier trend baseline)",
    re: PROMO_ARTWORK_READABILITY_RE,
  },
  {
    key: "starter-patch-drift",
    label:
      "Had to report the Builder Code starter breaking or drifting after a Chat change",
    fixedBy: "guard:template-layers + pnpm template-layer rebase (2026-10-07)",
    re: /\b((fusion|builder[- ]code|builder-agent-native-starter|starter)[^.!?]{0,40}\b(broke|breaks|broken|drift(ed|ing|s)?|out of sync|sync (failed|broke)|patch (failed|broke))|apply\.ts (failed|broke)|starter-patch)/i,
  },
  {
    key: "config-sprawl",
    label: "Told to stop adding environment variables / bespoke config",
    fixedBy:
      ".agents/skills/configuration + packages/core/src/app-config (2026-08-13)",
    re: /\b((another|a new|more|adding|stop adding|why (another|a new|an?))[^.!?]{0,40}\benv(ironment)? ?(vars?|variables?|keys?)|env(ironment)? ?(vars?|variables?) (should (only|just|not)|are (only|just)|only for)|shouldn'?t need (an? )?env|without (needing |requiring )?(an? )?env(ironment)? ?(var|variable|key)|no more env|too many env|why (is|does) this (an? )?env|hardcod\w+ (the )?(env|config)|second (way|namespace) to (set|configure))/i,
  },
  {
    key: "ci-overspend",
    label: "Told CI runs work a change cannot affect",
    fixedBy:
      ".agents/skills/adding-tests-and-ci + scripts/ci-change-scope.ts per-app outputs (2026-09-29)",
    re: /\b(?:runs?|running|triggers?|fires?) on every (?:ci|pr|push|merge|commit|template|change)\b|\brunning so (?:often|frequently)\b|\bunnecessarily (?:running|runs?|triggered)\b|\b(?:ci|tests?|jobs?|lanes?|workflows?)\b[^.!?]{0,40}\b(?:absur\w*ly|way too|so|super) expensive\b|\bshould(?:n'?t| not) it (?:only )?(?:listen|run|trigger) (?:to|on|for)\b|\beats? up (?:our|the) (?:entire )?(?:quota|capacity|runners?)\b|\bwaiting for (?:a )?(?:runner|resources)\b/i,
  },
  {
    key: "admin-grant-hack",
    label: "Had to fix a hardcoded-email admin grant",
    fixedBy: ".agents/skills/sharing (make-me-admin recipe, 2026-09-22)",
    re: /\bmake me (?:an )?admin\b|\bmade me (?:an )?admin\b|\bhardcoded (?:my |the )?email\b|\bstill (?:not|no) admin\b/i,
  },
  {
    key: "additive-bloat",
    label: "Told to simplify, delete, or stop piling on layers",
    fixedBy:
      "AGENTS.md + .agents/skills/frontend-design (10% subtraction rule, 2026-11-27)",
    re: /\b(?:stop (?:adding|piling)|too many layers|delete (?:first|more)|simplify (?:first|this|before)|over-?engineered|unnecessary (?:layer|wrapper|abstraction|complexity)|10% rule)\b/i,
  },
  {
    key: "generic-visual-design",
    label:
      "Told a generated UI looks generic, AI-made, or stuck on default fonts and colors",
    fixedBy:
      ".agents/skills/frontend-design references/visual-direction.md (authority order, defaults to refuse, type scale, contrast pairs, 2026-12-18)",
    re: GENERIC_VISUAL_DESIGN_RE,
  },
  {
    key: "native-ux-parity",
    label: "Reported a new surface fell below the host app's native UX bar",
    fixedBy:
      "AGENTS.md + .agents/skills/frontend-design (native craft / UX parity bar, 2026-11-27)",
    re: /\b(?:ux|ui|quality) (?:parity|bar)\b[^.!?\n]{0,80}\b(?:below|not up to|degrad\w*|worse|rough|wonky|native)\b|\b(?:bare|raw|unthemed) (?:primitives?|controls?|buttons?)\b|\b(?:duplicate|dead|unwired) (?:controls?|buttons?|composers?)\b/i,
  },
];

const AUTHORED_BY_AGENT =
  /<(subagent_notification|codex_delegation)\b|^\s*(The following is the Codex agent history|Claude here\s*[—-]\s*watchdog)/i;

const args = process.argv.slice(2);
const weeks = Number(valueOf("--weeks") ?? 8);
const only = valueOf("--pattern");
if (!Number.isInteger(weeks) || weeks < 1)
  fail(`--weeks must be a positive integer`);

const cutoff = Date.now() - weeks * 7 * 24 * 60 * 60 * 1000;
const selected = only ? PATTERNS.filter((p) => p.key === only) : PATTERNS;
if (selected.length === 0)
  fail(
    `unknown --pattern ${only}. Known: ${PATTERNS.map((p) => p.key).join(", ")}`,
  );

const sources = [
  {
    name: "Claude Code",
    root: path.join(os.homedir(), ".claude", "projects"),
    read: claudeMessage,
  },
  {
    name: "Codex",
    root: path.join(os.homedir(), ".codex", "sessions"),
    read: codexMessage,
  },
];

const counts = new Map(selected.map((p) => [p.key, new Map()]));
const lastSeen = new Map();
let scanned = 0;
let messages = 0;

for (const source of sources) {
  const files = walk(source.root).filter(
    (f) => f.endsWith(".jsonl") && mtime(f) >= cutoff,
  );
  if (files.length === 0) {
    process.stderr.write(
      `[friction] no ${source.name} transcripts newer than ${weeks}w under ${source.root}\n`,
    );
    continue;
  }
  scanned += files.length;
  for (const file of files) await scan(file, source.read);
}

if (scanned === 0)
  fail("no transcripts found for either harness — cannot report");

report();

async function scan(file, read) {
  try {
    await scanLines(file, read);
  } catch (error) {
    // Codex archives rollouts while the report runs; the open error surfaces
    // asynchronously from the stream, not from createReadStream.
    if (error?.code !== "ENOENT" && error?.code !== "EACCES") throw error;
    process.stderr.write(`[friction] unreadable: ${file} (${error.code})\n`);
  }
}

async function scanLines(file, read) {
  const stream = createReadStream(file, { encoding: "utf8" });
  for await (const line of createInterface({
    input: stream,
    crlfDelay: Infinity,
  })) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const found = read(entry);
    if (!found) continue;
    const { text, at } = found;
    if (!at || at < cutoff) continue;
    messages += 1;
    for (const pattern of selected) {
      if (!matchesPattern(pattern, text)) continue;
      const week = weekOf(at);
      const bucket = counts.get(pattern.key);
      bucket.set(week, (bucket.get(week) ?? 0) + 1);
      const previous = lastSeen.get(pattern.key) ?? 0;
      if (at > previous) lastSeen.set(pattern.key, at);
    }
  }
}

function normalizeHumanText(raw) {
  return String(raw ?? "")
    .replace(ATTACHED_BLOCK, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function textForPattern(text, lineSensitive = false) {
  return lineSensitive
    ? text.replace(/, *\n */g, ", ")
    : text.replace(/\s+/g, " ");
}

function humanText(raw) {
  const raw_ = String(raw ?? "");
  if (AUTHORED_BY_AGENT.test(raw_)) return null;
  const text = normalizeHumanText(raw_);
  if (!text || text.startsWith("<")) return null;
  return text.length > 2 ? text : null;
}

function claudeMessage(entry) {
  const at = Date.parse(entry?.timestamp ?? "");
  if (entry?.type === "queue-operation" && entry.operation === "enqueue") {
    const text = humanText(entry.content);
    return text ? { text, at } : null;
  }
  if (entry?.type !== "user" || entry.isSidechain) return null;
  const content = entry?.message?.content;
  if (typeof content === "string") {
    const text = humanText(content);
    return text ? { text, at } : null;
  }
  if (!Array.isArray(content)) return null;
  const text = humanText(
    content
      .filter((part) => part?.type === "text")
      .map((part) => part.text ?? "")
      .join("\n"),
  );
  return text ? { text, at } : null;
}

function codexMessage(entry) {
  if (entry?.type !== "event_msg" || entry?.payload?.type !== "user_message")
    return null;
  const text = humanText(entry.payload.message);
  return text ? { text, at: Date.parse(entry?.timestamp ?? "") } : null;
}

function report() {
  const buckets = [];
  for (let index = weeks - 1; index >= 0; index -= 1) {
    buckets.push(weekOf(Date.now() - index * 7 * 24 * 60 * 60 * 1000));
  }
  const unique = [...new Set(buckets)];

  console.log(`\nAgent friction over the last ${weeks} weeks`);
  console.log(`${scanned} transcripts, ${messages} user messages\n`);
  const width = Math.max(...selected.map((p) => p.label.length));

  for (const pattern of selected) {
    const bucket = counts.get(pattern.key);
    const series = unique.map((week) => bucket.get(week) ?? 0);
    const total = series.reduce((sum, n) => sum + n, 0);
    const seen = lastSeen.get(pattern.key);
    console.log(
      `${pattern.label.padEnd(width)}  ${series.map((n) => String(n).padStart(3)).join("")}   total ${String(total).padStart(3)}   last ${seen ? new Date(seen).toISOString().slice(0, 10) : "never"}`,
    );
    console.log(`${" ".repeat(width)}  carried by ${pattern.fixedBy}\n`);
  }

  console.log(`weeks, oldest to newest: ${unique.join("  ")}`);
  console.log(
    `\nA pattern that keeps climbing after its guidance landed means the guidance is\n` +
      `not working — rewrite it to name the situation the agent is actually tempted\n` +
      `in. Reach for a mechanism only once guidance has measurably failed.\n`,
  );
}

function weekOf(ms) {
  const date = new Date(ms);
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(5, 10);
}

function walk(root) {
  const out = [];
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else out.push(full);
    }
  }
  return out;
}

function mtime(file) {
  try {
    return statSync(file).mtimeMs;
  } catch {
    return 0;
  }
}

function valueOf(flag) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

function fail(message) {
  process.stderr.write(`[friction] ${message}\n`);
  process.exit(1);
}
