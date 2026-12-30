import {
  claudeWorkspaceEvidence,
  claudeWorkspaceMethod,
  claudeWorkspaceSummary,
} from "../claude-workspace-performance";
import { t3Copies } from "../clips";
import { conductorPerformance } from "../conductor-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const t3: AppGuide = {
  id: "t3",
  performance:
    conductorPerformance.summary +
    "\n\n" +
    claudeWorkspaceSummary +
    "\n\n**OpenCode’s local server started responding sooner than T3 Code’s.** In this separate test, their pairing pages appeared almost equally quickly. We didn’t measure when you could start coding.",
  performanceText: {
    ...conductorPerformance,
    method:
      conductorPerformance.method +
      "\n\n" +
      claudeWorkspaceMethod +
      "\n\nSeparate startup test, excluded from the grade. On December 20, we ran OpenCode 2.6.6 and T3 Code 0.1.17 on one M4 Max Mac. Across six rounds, the median time to serve the first script was 259 ms versus 1,180 ms with fresh profiles and 115 ms versus 565 ms after restarting. With both servers already running, the first visible content on the pairing page took 360 ms versus 402 ms.",
  },
  name: "T3 Code",
  path: "/apps/reviews/t3/",
  title: "T3 Code review 2027: Claude Code and Codex in one app",
  description:
    "T3 Code brings your coding agents into one inbox. You can follow their work from your phone, but your computer has to stay on.",
  intro:
    "**Use Claude Code, Codex and OpenCode in one sidebar.** You can review their changes from your computer or phone.",
  verdict: {
    intro:
      "Give Claude Code a bug to fix and Codex a feature to build. **T3 Code keeps both tasks in one sidebar.** Open either thread to review its changes.",
    good: [
      "**You can change agents in the middle of a job.** T3 Code says you can start with Claude Code and hand the conversation to Codex. Long chats get shortened and attachments stay behind, so send any files the next agent needs.",
      "**You can answer an agent from your phone.** On iPhone or Android, you can start a task, read the changes and approve an agent’s next step.",
      "**The desktop app is free and open source.** Agent subscriptions are separate. T3 Connect lets you reach up to three computers for free.\n\nFor more, pay for T3 Chat or set up the connection yourself.",
    ],
    bad: [
      "**Your agents stop when your computer does.** T3 Code has no hosted version, so working overnight means leaving a machine on.",
      "**It’s still a beta.** One person gave up after a short trial because it was “too buggy”. Another, who moved from Conductor, still opens a separate editor “just to jump to definitions”.",
      "**Two agents can edit the same files by default.** Choose New worktree to give a job its own copy of the project. Choose Supervised if you want the agent to ask before it makes changes.",
    ],
  },
  edition:
    "Checked December 2026 · T3 Code 0.1.17 and 0.1.18 (Beta) · Mac, Windows and Linux",
  choice: "Claude Code and Codex in one app",
  reason:
    "T3 Code lets you change agents in the middle of a job and carry on from your phone. **It runs on Mac, Windows and Linux, with iPhone and Android apps.**",
  window: {
    src: "/store-preview/guides/conductor/t3-thread.webp",
    width: 2880,
    height: 1800,
    alt: "T3 Code with a list of conversations on the left, and one request being worked on by Claude, Codex, Muse and Gemini",
  },
  slides: [],
  originalLead: "/store-preview/guides/conductor/conductor-workspace.webp",
  hideOriginalGallery: true,
  headline: "When is T3 Code worth switching to?",
  body: "**If you already edit local files in the ChatGPT app, you can keep doing that.** Try T3 Code when you want a separate copy for an experiment. We asked it to redesign a product card, then undid the redesign without losing a teammate’s earlier change to the delivery date.",
  result:
    "**Already using Claude Code on desktop, Codex or OpenCode?** Keep your current app if one agent handles the job. Try T3 Code when you want to see which agent needs an answer without checking three windows.",
  snag: "Commit and pull request buttons can be turned on in Settings if you don’t see them.",
  comparison: "Features: can T3 Code replace Conductor?",
  tradeoff:
    "Both apps let you run agents side by side, review their edits and merge a pull request. **What you give up is Conductor Cloud.** To close your laptop while a job runs, you’ll need to run T3 Code on a different computer or server that stays on.",
  notes: {
    "several-agents":
      "Conductor includes the agents. T3 Code can install Claude Code and Codex for you. You add OpenCode yourself.",
    "comment-lines": "Comments go back to the agent as instructions.",
    "agent-finished":
      "T3 Code groups threads that are actively running in a Working section and returns them when they finish, fail, or need input. Conductor sends a completion notification when an agent finishes, in local workspaces too.",
    "pull-requests":
      "Conductor adds a Checks page that shows what still blocks a merge. In T3 Code, you can comment on changed lines, send the comments back to the agent, then open and merge the pull request without leaving T3 Code.",
    "setup-scripts":
      "Each one can run a setup script when a new copy is made. T3 Code skips it when an agent makes the copy, unless that agent has Full access.",
    "several-repositories":
      "Conductor turned this on for everyone in December 2026, for work on your Mac. T3 Code covers several repositories in one task.",
    "shared-chat":
      "Conductor lets Pro users share a workspace. Working together live needs a Team plan, which is invite-only. In T3 Code, a guest can suggest messages and you approve them.",
    "laptop-closed":
      "Conductor Cloud requires a paid Pro, Team or Enterprise plan. T3 Code needs another machine that stays on.",
    "windows-linux":
      "Conductor is a Mac app. T3 Code runs on Mac, Windows and Linux.",
    phone: "Conductor has an iPhone app. T3 Code has iPhone and Android apps.",
    "separate-copies":
      "In T3 Code, you choose a separate copy for each thread or make it the default. Conductor gives each task its own copy automatically.",
  },
  stories: [
    {
      kind: "story",
      id: "copies",
      taskGuide: {
        path: "/apps/guides/git-worktrees/",
        task: "using Git worktrees for parallel coding",
      },
      heading: "Can T3 Code give every task its own copy of the project?",
      blocks: [
        {
          text: [
            "**Choose New worktree before you send the first message if you want to undo file changes from the chat.** Conductor gives each task its own copy automatically.",
          ],
        },
        {
          text: [
            "**Current checkout shares the files you’re already editing.** That’s the default, so two agents can change the same files. Switch the setting below the message box before starting the second task, or set New worktree as the project default.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/t3-review/t3-checkout-selector-crop2.webp",
              alt: "T3 Code’s checkout selector open below the message box, showing Current checkout and New worktree",
              width: 720,
              height: 264,
            },
          ],
        },
        {
          text: [
            "**To undo a change, choose Edit from here on your original message, then Revert files too.** That removed the agent’s redesign of a product card and kept the delivery promise we’d already edited in that worktree. File undo only works in chats with their own worktree. In Current checkout, Revert files too was disabled.",
          ],
        },
        {
          text: [
            "**Back up any work you’ve done since that message.** T3 warns that restoring files can undo your own changes too. Choose Revert and keep changes to rewind just the conversation.",
          ],
        },
        {
          text: [
            "Finished copies stay on your disk unless you turn on cleanup. T3 Code can then delete them after a merge, or after a number of days you choose.",
          ],
        },
      ],
      clip: t3Copies,
      credit: [
        "Sources: ",
        {
          text: "Worktrees in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/thread-sidebar.md",
        },
        ", ",
        {
          text: "Cleanup in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/project-settings.md#storage-cleanup",
        },
        ", ",
        {
          text: "Undo in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.18/docs/user/composer.md#edit-an-earlier-prompt",
        },
        ", ",
        {
          text: "Worktrees in Conductor",
          href: "https://www.conductor.build/docs/concepts/git-worktrees",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "several-models",
      heading: "Can you send one request to several models?",
      blocks: [
        {
          text: [
            "**In a Git project, Shift-click several models in the picker.** T3 Code selected New worktree when we picked two. Its guide says each model gets a separate copy of the project and replies in its own thread. We stopped at the picker.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              detail: "Multi-model picker",
              src: "/store-preview/guides/t3-review/t3-several-models.webp?v=49d7eeba27",
              alt: "T3 Code in a clean Fieldnotes Git repository with the model picker open showing both Flint 1.1 Free and Muse Ember 1.1 Free checkmarked, both listed in the empty composer, and New worktree from main automatically selected, with no prompt sent",
              width: 740,
              height: 475,
            },
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Worktrees in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/thread-sidebar.md",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "switching",
      heading: "How do I try T3 Code on a project I already have?",
      blocks: [
        {
          text: [
            "**Open the same Git folder in T3 Code, choose an agent and send a small task.** For example, “Show Hello, guest! when the name is empty. Leave the rest of the file alone.” Open the diff to compare the old and new lines. If it changed too much, comment on the extra lines and ask it to undo just those changes.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/t3-review/t3-existing-project.webp",
              alt: "T3 Code’s project picker open on trail-log, with a request ready to send in a new thread",
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "**For local Claude Code, Codex and Pi chats, open Settings → Projects → Import projects and their threads.** T3 Code looks for sessions active in the last 30 days. It keeps the first prompt and recent messages, up to 200 in all. Turn on Pi first to include its chats. OpenCode chats aren’t imported. Resend attachments and rerun any tool whose output you need.",
          ],
        },
        {
          text: [
            "**Using ChatGPT signed out in a browser? Ask for code you can paste into your editor.** We asked for a greeting that used “guest” when the name was blank. ChatGPT asked us to upload the file. When we asked for code to paste instead, it gave us a working change. After a restart the file still worked, but the signed-out chat link opened an empty conversation.",
          ],
        },
        {
          text: [
            "**Keep a copy of any instructions you’ll need.** If a decision lives in a ChatGPT conversation, paste the relevant part into the new thread. We haven’t verified a way to import ChatGPT history.",
          ],
        },
      ],
      credit: [
        {
          text: "Which conversations T3 Code imports",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.18/docs/user/welcome-page.md",
        },
      ],
    },
    {
      kind: "story",
      id: "tools",
      taskGuide: {
        path: "/apps/guides/t3-code-vs-opencode/",
        task: "comparing T3 Code and OpenCode",
      },
      heading: "Can I keep my MCP servers and skills in T3 Code?",
      blocks: [
        {
          text: [
            "**Try your existing skills and tools in a new thread first.** Claude Code and Codex each used their own user and project settings in T3 without an import. If a Codex project tool is missing, check whether you trust that folder in Codex. Our project skill worked even when its MCP server was unavailable.\n\n**To share an MCP tool between Claude Code and Codex, add it to T3 Code.** We set up a price lookup in Claude Code alone. Claude could use it inside T3, but Codex couldn’t find it. When we added it to T3 instead, both agents returned the same price in new threads.\n\n**Open Settings → Tools → Found in your agents.** T3 Code lists MCP servers it finds in Claude Code and Codex. Choose Add to copy a connection without changing the original settings. You may need to sign in again or enter a key.",
          ],
        },
        {
          text: [
            "**Choose the agent first, then type $ to see its skills or / to see its commands.** Claude Code can read skills in the project’s .claude/skills folder. If a new tool doesn’t appear, open the command palette and choose Restart agent session.",
          ],
        },
      ],
      credit: [
        {
          text: "Claude Code desktop features",
          href: "https://code.claude.com/docs/en/desktop",
        },
        ", ",
        {
          text: "shared tool test",
          href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/coding-agents/shared-tools.md",
        },
        " and T3 Code’s guides to ",
        {
          text: "MCP tools",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/tools.md",
        },
        ", ",
        {
          text: "skills and commands",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/composer.md",
        },
        ", ",
        {
          text: "OpenCode setup",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/providers-opencode.md",
        },
        " and ",
        {
          text: "Claude Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/providers-claude.md",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "phone",
      heading: "Can you carry on from your phone in T3 Code?",
      blocks: [
        {
          text: [
            "**Your phone is a remote control, as long as your computer stays on.** You can start a task, read the changes and approve an agent’s next step while you’re out, but the work happens on your computer.",
          ],
        },
        {
          text: [
            "Unlike Conductor’s phone app, it’s available for Android as well as iPhone.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/conductor/t3-phone.webp",
              alt: "T3 Code on a computer and an iPhone, where an agent asks permission to run a command",
              width: 2000,
              height: 1367,
            },
          ],
        },
        {
          text: [
            "T3 Connect links your phone to your computer when you sign in with the same account on both. You can reach up to three computers for free, and your phone doesn’t count toward that limit.",
          ],
        },
        {
          text: [
            "**Closing the last desktop window ends the connection** unless you’ve set up the background service. Leave the computer awake.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "How T3 Code connects your devices",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/remote-access.md",
        },
        ", ",
        {
          text: "Remote control in Conductor",
          href: "https://www.conductor.build/changelog/0.106.0-remote-control",
        },
        ", ",
        {
          text: "T3 Code’s own picture",
          href: "https://github.com/pingdotgg/t3code",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "finish",
      heading: "Can T3 Code take a job all the way to a merge?",
      blocks: [
        {
          text: [
            "**Yes. You can comment on changed lines, send the comments back to the agent, then open and merge the pull request without leaving T3 Code.**",
          ],
        },
        {
          text: [
            "**Conductor makes it easier to see what’s left.** Its Checks tab puts failed tests, open comments and your own to-dos in one list. T3 Code shows checks and comments too, but we didn’t find a single list like that.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/t3-review/t3-commit.webp",
              alt: "A finished request in T3 Code, and a panel with the commit buttons turned on and 71 lines added",
              width: 1330,
              height: 372,
            },
          ],
        },
        {
          images: [
            {
              label: "Conductor",
              src: "/store-preview/guides/conductor/conductor-workspace.webp",
              alt: "Conductor with workspaces on the left, a chat in the middle, and changed files under a green Merge button on the right",
              width: 2798,
              height: 1344,
            },
          ],
        },
        {
          text: [
            "If your team doesn’t use GitHub, T3 Code also lists GitLab, Bitbucket and Azure DevOps. Conductor supports other Git hosts on your Mac, but Conductor Cloud requires GitHub.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Pull requests in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/source-control.md",
        },
        ", ",
        {
          text: "Comments on changes in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/diffs.md",
        },
        ", ",
        {
          text: "Conductor’s Checks tab",
          href: "https://www.conductor.build/docs/reference/checks",
        },
        ", ",
        {
          text: "Which hosts Conductor Cloud works with",
          href: "https://www.conductor.build/docs/cloud/faq",
        },
        ", ",
        {
          text: "T3 Code’s own picture",
          href: "https://github.com/pingdotgg/t3code",
        },
        ", ",
        {
          text: "Conductor’s own picture",
          href: "https://www.conductor.build/",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "What changes when you switch to T3 Code?",
    table: {
      rowLabel: "Starting point",
      takeaway:
        "**Keep your Git project and choose the agent for each job.** T3 Code gives Claude Code, Codex and OpenCode a shared sidebar. You can also set up a tool once for more than one agent.",
      columns: ["Why stay", "What changes in T3 Code", "What we checked"],
      rows: [
        {
          app: "Claude Code on desktop",
          cells: [
            "You can already review changes and give a session its own worktree.",
            "Open the same folder and choose Claude Code. Look for recent local sessions in the importer.",
            "A new Claude Code thread used our existing skills and MCP tools without copying them. We didn’t move a desktop chat.",
          ],
        },
        {
          app: "Codex workspace in the ChatGPT app",
          cells: [
            "Review uncommitted changes in the same app as your chats.",
            "Import a recent local thread to work alongside Claude Code. Resend attachments and check the instructions.",
            "Codex restyled the card. Last Turn couldn’t show the changes, and Edit message warned that it wouldn’t undo file edits.",
          ],
        },
        {
          app: "ChatGPT app with a local folder",
          cells: [
            "Link a project to a folder and edit files directly.",
            "Choose New worktree to try a change you can undo from the chat.",
            "ChatGPT redesigned the card and kept our delivery text. We couldn’t find a file restore control for that reply.",
          ],
        },
        {
          app: "ChatGPT signed out in a browser",
          cells: [
            "Ask for a short fix and choose where to paste it.",
            "Choose an agent to edit files directly. Paste any decisions you need from the chat.",
            "Our pasted fix worked after restarting. The signed-out chat link reopened empty.",
          ],
        },
        {
          app: "OpenCode",
          cells: [
            "You can change models and keep your tools in OpenCode.",
            "Sign in to OpenCode and enable it in Settings → Providers to see its work alongside other agents.",
            "OpenCode alone and OpenCode in T3 applied the same scripted fix after an edit failed.",
          ],
        },
        {
          app: "Conductor",
          cells: [
            "Each task gets its own project copy automatically.",
            "Choose New worktree in T3. Quit Conductor before continuing an imported Codex chat.",
            "One chat kept its prompt, reply, model, folder and branch. The running command, interrupted status and High effort setting stayed behind.",
          ],
        },
      ],
      caption:
        "We haven’t timed the same desktop job in Claude Code, Codex or ChatGPT against T3 Code. The speed grade compares T3 Code with Conductor and Emdash on cloning, reopening and displaying a large file.",
    },
    body: "**The compatibility grade measures saved edits.** In T3 Code’s Files editor, we changed a description in ten projects. Every project kept the edit and no other file changed. Chat imports didn’t count toward the grade.\n\n**Check the first messages in an imported thread.** T3 Code showed Conductor’s hidden instructions as our own messages and used them for the title. We could continue that chat only after quitting Conductor.",
    evidence: {
      label: "What T3 Code can import",
      href: "https://github.com/pingdotgg/t3code/blob/v0.1.18/docs/user/welcome-page.md",
    },
  },
  takeaway:
    "**Choose T3 Code to manage Claude Code, Codex and OpenCode together.** It also suits you if you work on Windows or Linux, carry an Android phone, or want an open-source app you can change.\n\n**Stay with Conductor if you want agents running in the cloud** without looking after a machine, or like having the last steps before a merge laid out for you.\n\nBoth desktop apps are free. Check what your agent charges before starting a job.",
  activity:
    "**T3 Code shipped an update every full month from April through November 2026.** It first came out in March. Conductor shipped updates in all twelve months checked.",
  method: [
    [
      "Conductor gets half credit for cloud jobs, which require at least a Pro plan.",
    ],
    [
      "We compared T3 Code 0.1.17 (Beta) with Conductor 0.107.2 in December 2026. We used the makers’ documentation and user reports alongside the checks below.\n\nFor this review we took a picture of T3 Code’s message box and timed it against Conductor. In a separate test, OpenCode 2.6.6 alone and through T3 Code 0.1.17 both fixed a CSV export without changing the existing filename or a note outside version control. A script supplied the retry and the fix. This didn’t count toward the grades.",
      {
        text: "Claude Code in T3 Code and in a terminal",
        href: claudeWorkspaceEvidence,
      },
      ", ",
      {
        text: "OpenCode and T3 Code startup times",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/coding-tools/README.md",
      },
      ", ",
      {
        text: "CSV recovery checks",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/coding-tools/controls/README.md",
      },
      ", ",
      {
        text: "Undo and permission checks",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/t3-code-vs-opencode/README.md",
      },
      "\n\nWe used a free Conductor account for the speed test. On December 27, we also tried T3 Code’s history import in a fresh profile. The imported Codex chat remembered a code word from before the switch. We didn’t test Claude Code chats from Conductor or the transfer of a whole workspace. On December 29, we checked file undo and permission rules in T3 Code 0.1.18 with OpenCode 2.7.0 and Pi 1.12.0.\n\nFor the undo test, we used the packaged T3 Code 0.1.16 server and its interface in Chromium with GPT-6.3 Astra Medium. We put “Free delivery by Friday” in the worktree before the first checkpoint. After the agent restyled the card, restoring files matched all five original files byte for byte, including that uncommitted change. We used separate copies of that project in two modes of the ChatGPT app (26.1218.51550). In the Codex workspace with Astra Medium, Uncommitted showed the earlier edit alongside the redesign. We canceled Edit message without resending. In ChatGPT mode with 6.2 Sol Medium, we didn’t ask the model to reverse the edit. We didn’t verify file restoration in either mode.\n\nIn a separate task, T3 Code and the ChatGPT app’s Codex workspace both installed the same package and passed all three tests without asking us to approve a step. T3 used Full access. Codex used Approve for me and retried a network error. Both produced identical package files and lockfiles. In ChatGPT mode, the install failed on a network lookup and the folder stayed unchanged, even though the reply reported three passing tests. Claude Desktop’s Code tab hit the account’s weekly limit before either task started. We didn’t score or time these checks.\n\nFor the tool check, we used T3 Code 0.1.16’s local server, Claude Code 2.1.358 and Codex CLI 0.180.0. Scripted replies asked both clients to call a real read-only MCP tool. Both returned $37.52. In separate OpenCode 1.19.6 sessions, two live models used one OpenCode registration. We didn’t switch agents within a running chat.\n\nFor the saved edits, we used T3 Code 0.1.18 in Chromium on Ubuntu and checked all 74 files across ten npm projects. We edited package.json by hand without an AI agent.\n\nFor the separate ChatGPT example, we used a signed-out browser and a sample Git project. We pasted the answer into greeting.js and checked the diff. Only that file changed. Both the named and empty greetings worked before and after restarting. We didn’t run this edit in T3 Code, Claude Code or Codex. The instructions for those tools come from the linked guides.",
    ],
    [
      "We compared the apps that manage the work. We didn’t grade the code written by the agents you connect.",
    ],
    [
      "A Claude model wrote this review, a GPT model edited it, and Gemini and Muse models helped sort the user reviews. Conductor is now part of Meta, which also makes Muse, and Anthropic, Google and OpenAI have their own apps for running coding agents.",
    ],
  ],
  original: "conductor",
  studies: {},
  questions: [
    [
      "Can I use my Claude or ChatGPT plan with T3 Code?",
      "**Check your plan’s access to Claude Code or Codex CLI.** T3 Code uses the agent’s sign-in. The Codex CLI download is free. Sign in with an eligible ChatGPT account to use your plan’s allowance, or use an API key and pay separately for usage.",
      "How OpenAI bills Codex CLI",
      "https://developers.openai.com/codex/auth/",
    ],
    [
      "Is Conductor shutting down?",
      "**No.** In November 2026 it said it was joining Meta and would close its cloud service. On November 13 it announced that “Conductor isn’t shutting down”.\n\nAn older page on its site still says the cloud service will close.",
      "Conductor’s changelog",
      "https://www.conductor.build/changelog/0.94.2-conductor-is-back",
    ],
    [
      "Does my code go to T3 Code’s servers?",
      "**Your code and prompts go directly to the provider you choose, by its makers’ description.** T3 Code also sends usage figures, such as which model you picked. To turn those reports off in the desktop version we checked, set DO_NOT_TRACK=1 in your environment and restart the app.",
      "What T3 Code collects",
      "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/telemetry.md",
    ],
    [
      "Will T3 Code ask before it changes something?",
      "**Check the setting below the message box.** T3 Code’s default is Full access, which lets agents edit files and run commands without asking. Choose Supervised to have the agent ask before editing files or running commands.\n\n**Full access overrides your OpenCode permission rules.** In our test, it ran a command those rules block.\n\nA project or your employer can change which settings apply.",
      "T3 Code’s permission modes",
      "https://github.com/pingdotgg/t3code/blob/v0.1.18/docs/user/permission-modes.md",
    ],
  ],
};
