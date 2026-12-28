# Can Claude Code and Codex use the same MCP tool in T3 Code?

On December 28, 2026, we tried a read-only price lookup on an M2 Pro Mac running macOS 26.5.2. The server read a random price from a file outside the project. The prompt didn’t include the price. We checked the server calls as well as the replies.

| Where we added the tool        | Where we tried it                        | Result                     |
| ------------------------------ | ---------------------------------------- | -------------------------- |
| Claude Code user settings only | Claude Code alone and in T3 Code         | Both returned $37.52       |
| Claude Code user settings only | Codex in T3 Code                         | Tool lookup found no match |
| Claude Code user settings only | Standalone Codex and OpenCode            | Neither listed the server  |
| T3 Code environment only       | New Claude Code and Codex threads        | Both returned $37.52       |
| OpenCode settings only         | Two OpenCode models in separate sessions | Both returned $37.52       |

We used separate temporary profiles for the Claude-only and shared T3 setups. The T3 Code 0.1.16 custom build ran without a desktop window. Claude Code 2.1.358 and Codex CLI 0.180.0 received scripted requests from a local endpoint. The clients found and called the real tool. The script didn’t read the price file. This checks whether the clients can reach a tool when asked. It doesn’t tell us when a model would choose that tool.

OpenCode 1.19.6 used two hosted models, DeepSeek V4.1 Flash Free and Big Pickle. Each started a new session with the same OpenCode configuration. We didn’t test switching models in a running conversation, importing a chat or copying a skill in this experiment.

## Do existing skills and tools work without an import?

In a separate run with the same T3, Claude Code and Codex versions, we added nothing to T3. We set up user and project skills and MCP servers in each agent’s own configuration. Each skill contained a different random marker. Each server returned a new value on every call.

In new T3 threads, Claude Code loaded skills from its user and project .claude/skills folders. Codex read the skill files from its user and project .agents/skills folders. Each client passed the right marker to its own server and received a reply. Codex also found a user skill under ~/.codex/skills.

Codex listed and called the project server only after the test project was marked trusted in Codex. Removing trust hid that server again while the project skill still worked. In a second empty project, both agents could use their user tools and skills. Neither listed the first project’s entries.

The local script requested each action. We didn’t test automatic skill selection, the desktop menus, existing conversations or moving a skill from one agent to another.
