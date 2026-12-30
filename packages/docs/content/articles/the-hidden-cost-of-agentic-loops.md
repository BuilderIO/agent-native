---
slug: the-hidden-cost-of-agentic-loops
type: how-to-guide
title: The hidden cost of agentic loops
seo_title: The hidden cost of agentic loops
og_line: Where 90% of the cost of one Claude loop went
meta_description: I dug into the cost of my Claude, Codex and Antigravity loops. Here’s what happened when I tried compacting, starting fresh and controlling the handoff.
og_image: https://www.agent-native.com/videos/agentic-loops/share.png
published: 2026-12-30
updated: 2026-12-30
author:
  name: Steve Sewell
  url: https://x.com/Steve8708
images: []
faqs: []
---

![Input and output together account for just 10% of one Claude loop’s cost. What accounts for the other 90%?](/videos/agentic-loops/cover.png "The hidden cost of agentic loops")

I recently noticed that one of our engineers was on track to cost us **nearly $1 million a year** in tokens.

They had no clue how that was possible. They didn’t feel like their agents were outputting that much.

Then I looked at mine.

At the rate I was going that week, I was using the equivalent of **over $3 million a year** in tokens across a bunch of monthly plans.

I didn’t feel like I was doing *that* much more than usual. But I was draining my subscriptions faster than ever and I couldn’t figure out why.

## The surprise line item

I love agent loops. I use them to automatically fix bugs people report, review PRs, reply to people on Slack, you name it.

If you’re running loops or you’ve built yourself a “software factory,” you’re probably hitting the same issues.

When I looked at the breakdown for one of my Claude loops, input and output tokens, including all the cache reads, were only 10% of the cost.

The other **90% went to cache writes**.

Cache writes?!

We checked that engineer’s Claude usage for the month, and it was the same for him too.

## The cache write problem

Say Claude reads a giant build log, changes a line of code and runs the tests.

When the tests finish, Claude gets the conversation all over again. Including that giant build log.

The first time around, Claude processes the log and saves that work. Those input tokens get billed at the cache write rate instead of the regular input rate.

Next time, Claude can reuse that work for a fraction of the price. That’s a cache read.

[![Opus 5.6, per million tokens. Output $20, regular input $4, cache reads $0.20 and one-hour writes $8.](/videos/agentic-loops/01-price.png)](/videos/agentic-loops/01-price.mp4)

On [Opus 5.6](https://platform.claude.com/docs/en/about-claude/pricing), a one-hour cache write costs **40 times** as much per token as a read. An hour is the default in Claude Code on a plan.

That loop that spent 90% on writes? Its job was to check if any of my other agents were stuck. Every 10 minutes it would pull up lists of what they were working on.

Across 88 runs, Claude read three times as many tokens from cache as it wrote. The writes still cost **13 times as much**.

Using API prices as a rough guide to what’s eating through my weekly limits, I found over 40% of my Claude cost that week went to cache writes.

Then I found another conversation where over 60% of the cost was cache **reads**.

How do you spend that much on the “cheap” tokens?

## How the cost adds up

Say you’ve got an agent watching all your PRs. At 8 a.m. it finds a broken build, reads the log and pushes a fix.

At 8:30 a.m. everything’s green. At 9 a.m. it’s still green.

Guess what’s still in the conversation.

[![The same log travels from one check to the next. Four blocks compact to two and start growing again.](/videos/agentic-loops/03-growth.png)](/videos/agentic-loops/03-growth.mp4)

This is what Claude Code is optimized for. Give it one big job and let it grind through it. It can keep referring back to that log, dirt cheap, until it figures out the problem.

But my loop keeps running long after the bug is fixed.

I’m paying for that log on the next check. And on every tool call it takes to do that check. And now there’s a second build log. And a third.

## The timing paradox

You’d think if you ran your loop less often, it’d cost you less, right?

I looked at over 280k requests in long Opus conversations. I checked how long Claude sat idle between requests and how much the next one cost.

[![Comparing over 280k gaps, the next request cost about 21 times as much at the median after a break of at least an hour.](/videos/agentic-loops/04-gap.png)](/videos/agentic-loops/04-gap.mp4)

When the gap was an hour or more, the median cost of the next request was **21 times as high**.

Why? In [Claude Code](https://code.claude.com/docs/en/prompt-caching), every cache hit restarts the clock.

Come back in half an hour and Claude can read the old conversation from cache and just write the new stuff. Come back in two hours and it may have to write the whole thing again.

With an API key, the default is five minutes. You can set promptCacheTtl to 1h if you want an hour.

## Should my loops run every 30 minutes?

I wouldn’t wake an agent up just to keep the cache warm.

Remember that build log from the PR my agent already fixed?

Say it stays in the conversation. If my agent checks every half hour and reads that log just once per check, that’s **48 reads** a day.

On Opus, 40 reads cost as much as the original one-hour cache write. The last eight put you 20% over.

[![Illustration at Opus 5.6 rates. Reading an unchanged log 48 times costs 20% more than writing it once to the one-hour cache.](/videos/agentic-loops/05-reads.png)](/videos/agentic-loops/05-reads.mp4)

That’s just one log. Every time the agent checks another PR, there’s more to read next time.

That conversation where reads were over 60% of the cost? It made over 9k requests in 52 hours.

And good luck timing this perfectly across models.

[OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching/) lists a 30-minute default for its newer API models. In Codex I regularly saw cache hits after an hour. On one half-hour loop in Antigravity, [Gemini](https://ai.google.dev/gemini-api/docs/caching) started 19 of 26 quiet runs with mostly uncached input.

## Can’t you just compact it?

I suggested this to my agent every time we looked into it.

Auto-compact gets the model to summarize the conversation when you’re running out of room. Across 417 of my Claude compactions, the median went from 365k input tokens to 87k on the next request.

87k is still a lot.

**What if I set the auto-compact limit really low?**

We told Codex to compact at 75k tokens. It kept 153 of the messages from our side of the conversation. The next request was still 115k tokens.

The limit tells it when to compact. It doesn’t tell it how much to throw away.

So it compacted again. And again.

We’d created a **compaction loop of death**. Ten compactions in seven minutes. We spent 24 times as many output tokens summarizing as we did on the calls right after.

You do not want to turn that on globally.

[![Reconstruction. Compaction, one tool call, compaction, one tool call, compaction. Ten compactions in about seven minutes.](/videos/agentic-loops/06-compact.png)](/videos/agentic-loops/06-compact.mp4)

**Can’t I tell it to compact down to just the stuff I need?**

I tried this in Claude Code and Codex with the same debugging problem.

When I asked Claude in plain English to compact the conversation down to a tiny note, it wrote me a lovely little note.

The next request still had **104k tokens**. It had just added the note to the conversation.

Using [/compact](https://code.claude.com/docs/en/commands) actually shrank it to about 30k. I tried again with very specific instructions about what to keep. About 29k.

You can steer the summary. You don’t get to choose everything that stays in the conversation. Codex even kept the logs I’d pasted in.

**Why not compact every turn?**

Besides keeping way more than you might want, you’re paying to summarize the conversation every time.

And when you replace the history, a lot of what was cached no longer matches. Claude had to write almost 25k tokens back to cache on the very next request.

[![Claude Code compacts a 103k-token conversation. The next request has 29k tokens. About 4k are read from cache and 25k are written.](/videos/agentic-loops/15-rewrite.png)](/videos/agentic-loops/15-rewrite.mp4)

Compaction’s great when I’m halfway through debugging something and need room to finish.

But take my loop that cleans up old worktrees when my agents fill up my hard drive.

Why would I want a summary of yesterday’s disk space?

## Should I start a new chat every time?

I switched three loops from keeping the conversation to starting fresh each run.

The median cost per run went **up on all three**.

One of my agents charts how fast we’re merging PRs so I can see when we’re slowing down. It runs every hour and takes about a minute and a half.

That leaves 58 and a half minutes between runs. Just inside that one-hour cache.

I compared 35 charts Claude made in the same conversation with 80 it made starting fresh each hour.

[![Per hourly progress chart. Fresh chats used 58% fewer tokens but cost 33% more. The line marks where the old cost ended.](/videos/agentic-loops/07-report.png)](/videos/agentic-loops/07-report.mp4)

**58% fewer tokens. 33% more expensive.**

We’d gotten rid of a ton of cheap reads. But now Claude had to go dig up the information it needed all over again. It went from writing about 10k tokens to cache per chart to 46k.

And that agent checking if my other agents were stuck? The one spending 90% on cache writes?

**It already started fresh every time.**

Every ten minutes it had to go fetch those lists again.

Starting fresh is only half of it. You have to control what it starts with.

## How I saved 68% on thread startup

One of my favorite loops picks up bug reports in Slack. It gets the bug fixed or asks for more info, then follows up in the original thread when the fix is live.

The first thing a fresh thread has to figure out is which conversations still need a reply. That’s the startup cost I measured.

I watched it dig through a giant Markdown file to figure out which 49 conversations to check for replies.

On the next run it did the whole thing again. Same 49 conversations.

Why didn’t I just give it the list?

I tried it both ways in fresh Opus sessions. Claude got either every version of the list or just the latest one.

[![Cost of recovering the current list. The latest snapshot cost 68% less than reading the list history.](/videos/agentic-loops/08-watch.png)](/videos/agentic-loops/08-watch.mp4)

Claude picked the right conversations all 42 times. With the snapshot, figuring out where to look cost **68% less**.

That’s work this agent does every hour, all day, every day.

## Control exactly what your agent hands off

Here’s how I set up my long-running loops now.

I set the scheduled task to start a fresh session every time and point it at a folder with two files.

**1. thread-instructions.md** — Write this once. What’s the job, how do you do it and when should you stop?

For a Sentry bug fixer, I’d use something like this.

> Check for new Sentry errors and replies on open bugs. Reproduce each new bug before opening a PR. If there’s already a PR, update it. If nothing’s changed, stop.

**2. thread-state.md** — This is the part the agent updates. What’s still open? What did it learn that’ll save the next run a bunch of work?

> Checked through 9 a.m. Checkout timeout has a fix in PR #42. Waiting for CI. If it fails again, run the test with two tabs open.

![The agent hands off instructions and open issues. Old tool results, build logs and abandoned fixes stay out of the next session.](/videos/agentic-loops/09-note.png "What survives until the next run?")

Here’s the prompt for the scheduled task.

> Read thread-instructions.md and thread-state.md. Do the job. After a successful check, replace thread-state.md with the latest checkpoint, open work and anything you learned that the next run needs. Keep it under 10 lines. Fetch older details only if you need them.

The trick is being specific about what to carry over.

In that debugging test, “give me a short summary” lost important details. Asking for the exact cause, fixes we’d ruled out and the test that would prove it was fixed kept everything I checked.

In Claude Code, writing that handoff and doing the next two turns cost **65% less** than using focused compaction. In Codex the first request used **79% fewer input tokens**.

## Which setup for which task?

- **Everyday coding.** Leave the defaults alone.
- **Short-running loops.** Watching one PR until CI passes? Keep the conversation. While it’s cached, that can be the cheapest option. Try [/loop 30m check CI on this PR until it passes](https://code.claude.com/docs/en/scheduled-tasks) in Claude Code.
- **Long-running loops and factories.** Use a scheduled task with a fresh session and a short handoff.

[![Fix a bug with the defaults. For a short loop, use /loop. For a long loop, schedule fresh sessions with a handoff.](/videos/agentic-loops/14-setup.png)](/videos/agentic-loops/14-setup.mp4)

## How to set up long-running loops

Here’s the part I found confusing. **Where you see the runs** and **what the agent remembers** are two separate things.

**[Claude Code Desktop](https://code.claude.com/docs/en/desktop-scheduled-tasks)**. Go to Code → Scheduled → New task and choose Local. Pick the folder with your two files and paste in the prompt. Each run starts fresh. You can show one row per task in the sidebar and click into History for past runs. /loop keeps the current conversation.

**[Codex](https://developers.openai.com/codex/app/automations/)**. In the desktop app, ask “Schedule this every 30 minutes in this project. Start a new chat each run.” Add the prompt above. You’ll find the runs under Scheduled. If you ask it to come back to this chat, it keeps the history.

**[Antigravity](https://antigravity.google/docs/commands/automation/)**. In Automations, choose “New conversation each run.” The local default is to reuse the conversation. Weirdly, if you type /automation instead, a fresh conversation is already the default. Turn it on in Automations.

## Solving the exploding threads problem

Depending on your setup, you can wind up with 48 chats a day for one loop. Or the whole thing gets buried in a separate tab.

[![Two sidebars. Repeated PR checks crowd out other chats on the left. On the right each automation gets one row.](/videos/agentic-loops/10-sidebar.png)](/videos/agentic-loops/10-sidebar.mp4)

I want one pinned thread per loop. I want to scroll back and see everything it’s been doing. I just don’t want my agent loading that entire history every time it wakes up.

I use T3 Code to run my Claude, Codex and Antigravity threads side by side.

I wanted different compaction settings for different threads. So I modded T3 Code to let me right-click any thread and pick one.

[![T3 demo with sample data. Open Compaction and select Loop. The checkmark moves from Standard to Loop.](/videos/agentic-loops/11-loop.png)](/videos/agentic-loops/11-loop.mp4)

Standard leaves the defaults alone. Eager compacts earlier. Stateless starts each turn fresh.

**Loop** automates the handoff I described above. Each run starts fresh with my instructions and a little editable note. I tell the agent to replace the note after each run.

If either of us needs to look something up, the full history’s right there. I can even ask my agent to change the setting for me.

I’ve been building [Agent-Native](https://agent-native.com) to make it easy to share stuff like this. It’s kind of like a package manager for modding open source software.

You can install my setup with this command.

npx an-mod@latest t3 thread-compaction

Or open [Agent-Native Desktop](https://www.agent-native.com/download/), search for “thread compaction” and click **Get**. If it doesn’t show up, use the command above.

Either way, you get a custom build of T3 Code with the mod applied.

[![Staged Desktop demo. Clicking Get on Thread Compaction Mode shows progress, then a checkmark and Installed. Build time is compressed.](/videos/agentic-loops/12-desktop.png)](/videos/agentic-loops/12-desktop.mp4)

[Check out the mod](https://github.com/BuilderIO/agent-native/tree/main/mods/t3/thread-compaction) and let me know what you think.

There are a bunch of other mods you can try, too.

I use [Simple Sidebar](https://www.agent-native.com/apps/mods/simple-sidebar/) to keep my T3 threads in order.

And with [Live Component](https://www.agent-native.com/apps/mods/vscode-live-component/) in VS Code, you can drag a number in your React code and watch the component update right between the lines.

[![The Agent-Native mod store scrolls through Developer tools. Canvas and Live Component play inline above Ghostty, Zed and the Simple Sidebar card for T3 Code.](/videos/agentic-loops/13-more.png)](/videos/agentic-loops/13-more.mp4)
