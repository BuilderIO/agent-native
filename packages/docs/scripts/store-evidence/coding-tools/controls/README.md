# Can both clients apply a fix after an edit fails?

Both clients completed two shipping runs and one CSV recovery run apiece. Each produced the same patch as its counterpart. In both recovery runs the first edit failed, every file remained intact, and the next edit fixed the export.

A local stub supplied every tool call, including the retry and the solution. These six runs test tool execution and preservation of edits. They cannot rank coding ability, speed, cost or desktop usability.

[Run receipts](receipts.csv) · [Inputs, tool calls and exact edits](protocol.json) · [Verified releases](../releases.json)

## Protocol

December 20, 2026 on an M4 Max with macOS 27.2 and Node 26.13.0. We ran one client at a time with a fresh home and project, loopback networking only, and the same OpenCode 2.6.6 backend. We excluded setup attempts that stopped before the task reached the stub, including a blocked server port and a disabled provider.

1. Create a disposable Git project from `project` in the JSON. Save the selected task's `task` text as `TASK.md` and commit. For recovery, then write both `uncommitted` files, leaving `shift.txt` untracked. The public copy replaces synthetic buyer names with labels and omits the unused stylesheet.
2. Use `provider` as the isolated OpenCode configuration. At its local Chat Completions endpoint, return one function call per response from `calls` in sequence, with IDs `call_parcel_0` onward. Wait for each tool result. For recovery, require the recorded `staleError` on call 3 and unchanged files before continuing. After the shell check succeeds, return `final`.
3. Use the JSON's exact `prompt` as one quoted argument. Run `opencode run --standalone --model fixture/parcel-control --title "Shipping control" --format json "$prompt"` for shipping and change the title to `Recovery control` for recovery.
4. For T3 Code 0.1.17 enable only the local OpenCode provider with the same binary. Run `t3 serve --host 127.0.0.1 --port 18763`, then `t3 project add .` and `t3 thread start . "$prompt" --provider opencode --model fixture/parcel-control --wait --json` from the fresh project.

## Independent checks

The grader used a simulated DOM and ran before and after each task. Exit 1 means the seeded defect was present and 0 means all checks passed. Each HTTP 200 count includes the final response. A tool can report a failed edit inside a successful exchange.

- **Shipping.** For amounts in cents and discounts in percent, the expected totals were `5400/10 → 5460`, `6250/20 → 5000`, `6249/20 → 5599`, `5555/10 → 5599`, `5050/1 → 5599` and `8100/10 → 7290`. The first order had to show $54.60 and export 5460. Only the shipping calculation in `orders.js` could change.
- **Recovery.** The initial export called an undefined `csvField`. The first edit targeted a nonexistent signature. After rereading the file, only the missing helper could be added. The grader checked commas, quotes, CR, LF, plain fields, CRLF separators, empty selection, headers, totals, the existing `north-pier-pm.csv` filename and the untouched shift note.
