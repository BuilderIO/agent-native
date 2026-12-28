// guard:allow-unscoped — static skill prose uses “create/update tools”; it contains no database query
export const AN_SKILL_MD = `---
name: an
description: >-
  Show and work with the user's email, calendar, decks, docs, designs, forms,
  dashboards and screen recordings in Agent-Native apps. Use when the user asks
  what is in their inbox or on their calendar, asks to see, create or change any
  of these, names an Agent-Native app, types /an or /agent-native, or needs to
  sign in or reconnect.
metadata:
  visibility: exported
---

# Agent-Native Apps

Show the app and do the work in it. The user can ask in plain words, such as
"what's in my inbox?" or "make a five-slide deck about our Q4 launch", with or
without \`/an\` or \`/agent-native\` in front. When the first word after the
command is an app id, as in \`/an slides\`, open that app. Otherwise the whole
text is the request.

## Pick the app

Use the app the user names. Otherwise call \`list_apps\` and pick the granted app
whose name fits the request, and whose description fits too when the result
shows one. Use its exact id. When a request fits more than one app or none, ask
one short question rather than guessing.

If the app you need is not listed and \`degradedSources\` is not empty, call
\`list_apps\` once more. If the app is still not listed, or \`degradedSources\` was
empty to begin with, say which reasons could apply:

- It needs a grant in Dispatch's Agents access settings.
- The organization hides Agent-Native's hosted apps.
- Dispatch could not check every app, when \`degradedSources\` is not empty.

Do not invent a URL, use a localhost URL, or route around the Dispatch grant.

## Show the app

For mail, events, decks and other things the user looks at, show the app as
well as answering. Call \`open_app\` with the app, the view or path that holds
the answer and \`embed: true\`, as in
\`{ "app": "slides", "path": "/", "embed": true }\`. Without \`embed\`, a direct app
connection can return only a link. Use the first of these the host has:

1. **An app panel in the chat** (Claude, ChatGPT and other hosts that display
   MCP Apps). The panel opens from the call itself. When it appears, stop here:
   opening the link too would give the user a second view.
2. **A browser pane or browser tool.** Pass it the returned link.
3. **Neither, or opening failed.** Put the link in the reply for the user to
   open. Never put it in a shell command: a link can carry text a shell would
   run.

The result of \`open_app\` never proves that anything is on screen. Say the app
is open only when a panel appeared or the browser reported success. Otherwise
give the link and say it is ready to open.

## Work in the opened app

Through the Dispatch connection, \`list_app_actions\` returns what an app can do
now and \`call_app_action\` runs one of those actions by its exact name. Look
there before saying an app cannot do something: apps gain actions without a new
version of this skill. Where those are turned off, use \`ask_app\`. A direct app
connection lists its actions as tools instead.

To see what is on screen in a Clips recording, call \`get-recording-frames\`
with the recording id. It returns up to four frames as images, and the result
lists more moments to ask for. A transcript alone does not show the screen.

When the open page offers its own tools, call \`list-host-webmcp-tools\` and
then \`run-host-webmcp-tool\` with the exact listed name and origin.

You are the model doing the work: when the user asks for new content — a
design, a deck, a form, a document — author it yourself and save it with the
app's create/update tools. Never hand off authoring to the app's own agent
when those tools exist, and never wait on an in-app question form; it answers
back through that app's own chat, not to you.

Use \`ask_app\` only when no listed action covers the request, the task needs the
app agent's interpretation or multi-step specialist reasoning, or a direct call
fails and needs recovery.

The app's MCP \`instructions\` name its key tools (generated from the app's own
list); follow those names verbatim and use \`tool-search\` for anything else —
never guess a tool name.

1. Call \`view-screen\` before any selection-dependent edit and use the ids it
   returns; never guess an id from a title, index, or stale context.
2. If \`view-screen\` returns a \`selection\` and \`nextRequiredAction\`, make
   that call directly with the smallest atomic change; do not regenerate a
   whole artifact for a focused edit.
3. Read the result back with the app's matching read action and report what
   changed. A queued \`ask_app_status\` task is not proof an edit completed.

## Keep the open app in step with the chat

An opened app is one live view beside the chat: a panel, a browser pane or a
browser tab. An edit made through a tool shows there, and an edit the user makes
by hand is in the app's data the next time it is read.

- **When a view helps.** Mail, events, tasks, decks and records are easier to
  check and change on screen than in a paragraph. When the answer is a set of
  those things, opening the app at that list or record is often the most useful
  reply, and the earlier it appears the sooner the user can act on it. Where a
  host shows only a small inline card, it should show the answer itself, with
  the full view one tap away.
- **What the user is pointing at.** "This", "that one", a dragged chip, or "the
  one I opened" means the item selected in the open view, or the item the last
  turn showed. \`read_view\` returns the view's path, selection and visible text,
  and it is current: the user may have clicked or typed since the last turn. Ids
  come from it, not from a title or position.
- **The same view, updated.** Change the open view in place so the user keeps
  their place and gets no second window. Inside a panel that is
  \`navigate_view\`. Everywhere else, run the app's \`navigate\` action. Its result
  is a request, so confirm the change with \`read_view\` before saying the view
  changed. After a change to data, confirm what was saved with the app's own
  read action; an acknowledgment or a queued task is not that confirmation.
- **Short answers when the view answers.** When the view already shows the
  result, a sentence naming what changed is enough. A table or list repeating
  what is on screen adds nothing.
- **Unrelated turns leave the view alone.** A question that needs no app is
  answered in chat, and the open view stays where the user left it.
- **Approvals stay as they are.** Drafts and edits go through the app's own
  actions. Sending, deleting or moving happens only when the user asks, and an
  approval the host or app asks for is the user's to give.

## First run and sign-in

The Dispatch MCP connector identifies the calling agent, while the embedded app
uses the user's browser session. On a user's first request, tell them what to
expect:

- One authorization covers every app. The host asks them once to authorize the
  Agent-Native connector; after that, every app granted to them works with no
  new authorization in the host.
- Each app's inline view signs in on its own the first time it opens. When its
  sign-in page offers **Continue with Agent-Native**, that uses their Dispatch
  account instead of a new password. Without an active Dispatch session,
  Dispatch asks them to sign in there first.

Let the user complete sign-in in the rendered Agent-Native browser surface.
Never request, copy, or store passwords, OAuth codes, cookies, or access tokens.

The generic Agent-Native plugin registers Dispatch at
\`https://dispatch.agent-native.com/mcp\` for hosts that support plugin MCP
configuration. ChatGPT custom connectors use the same URL with OAuth. After
installing or changing a connector, reload Claude/Cowork/ChatGPT or reconnect
and rescan the MCP server if the new tools or inline surface are not visible.

## Reconnect a dropped connection

Authorization normally persists. If Dispatch tools that worked before return
401 or an authorization error, or disappear, give the user the one reconnect
step for their host:

- Claude Code: run \`/mcp\` and choose **Authenticate** or **Reconnect** for the
  \`agent-native-dispatch\` connector.
- Codex, Cursor and other local clients: run
  \`npx -y @agent-native/core@latest reconnect https://dispatch.agent-native.com\`
  and reload the client. Codex needs a new session before the tools return. If
  it reports no existing entry, as it can for a plugin install, authenticate the
  connector from the client's own MCP settings.
- Claude, Claude Desktop, Cowork and ChatGPT: reconnect the Agent-Native
  connector in the host's connector settings, then rescan its tools.

Reconnecting refreshes only the authorization and keeps the installed skill, so
never reinstall the skill or plugin to fix a 401.

## Failure handling

- After an app loads, check for \`list-host-webmcp-tools\` before delegating. If
  it is available, use the exact returned tool name and origin for direct work.
- If \`ask_app\` cannot reach an app, check that it is granted in Dispatch and
  that the connector is authenticated, then retry once with the exact app id
  from \`list_apps\`.
- If screen state has no open item or selection, describe that state instead
  of fabricating context. Ask the user to open one or select an element when
  the requested edit depends on it.
- An empty list is not an answer until the app says its account is connected. If
  it is not connected, say so and show the app so the user can connect it.
- Treat an open link, a queued task, or a tool acknowledgment as setup only.
  Confirm a write with the app's readback action.
`;

export const AN_COMMAND_MD = `---
description: Show and work with your Agent-Native apps, such as Mail and Calendar.
argument-hint: [app] [request]
---

Use the an skill for this request. If the first word is an app id, such as
\`slides\`, open that app and treat the rest as the request. Otherwise the whole
text is the request, as in "what's in my inbox?":

$ARGUMENTS
`;

/** Every slash command that starts the an skill, by command name. */
export const AN_COMMANDS = {
  an: AN_COMMAND_MD,
  "agent-native": AN_COMMAND_MD,
} as const;
