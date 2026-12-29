// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { BesideTable } from "./store-beside-table";

const rows = [
  {
    plan: "ChatGPT Free or Go",
    price: "$0 or $8/mo",
    openCode: "No",
    codex: "Desktop app only (GPT-6 Luna, subject to rollout)",
    notes:
      "Standard speed only; excludes Codex CLI, IDE extension and Codex Cloud.",
  },
  {
    plan: "ChatGPT Plus",
    price: "$20/mo",
    openCode: "Yes (/connect)",
    codex: "CLI, desktop, IDE, web, iOS, Cloud",
    notes:
      "Shared 5-hour and weekly caps with ChatGPT; extendable with ChatGPT credits.",
  },
  {
    plan: "ChatGPT Pro",
    price: "$100, $200 or $500/mo",
    openCode: "Yes (/connect)",
    codex: "CLI, desktop, IDE, web, iOS, Cloud",
    notes: "No 5-hour limit; adds Ultrafast mode and ChatGPT credit top-ups.",
  },
  {
    plan: "ChatGPT Business",
    price: "$20/user/mo annual",
    openCode: "Unconfirmed (docs list Plus/Pro; subject to workspace policy)",
    codex: "Full suite + workspace controls",
    notes:
      "$25/user/mo monthly; adds ChatGPT credits, SSO and no default training. Enterprise adds RBAC and flexible pricing.",
  },
  {
    plan: "OpenCode Go / Go Plus",
    price: "$10 or $40/mo",
    openCode: "Yes (open coding models)",
    codex: "No",
    notes: "Go Teams is $20/member/mo. OpenCode Console adds pay-as-you-go.",
  },
  {
    plan: "Claude or Google plans",
    price: "Provider rates",
    openCode: "Yes (Claude Agent / AI Ultra)",
    codex: "No",
    notes:
      "Claude Agent runs Claude Code underneath and skips CLAUDE.md, hooks and MCP.",
  },
  {
    plan: "API keys (BYOK)",
    price: "Per token",
    openCode: "330 providers (models.dev)",
    codex: "OpenAI, Bedrock, Vertex, gateways",
    notes: "Codex API billing covers CLI and IDE, not Codex Cloud.",
  },
  {
    plan: "Local models",
    price: "Free (own hardware)",
    openCode: "Auto-discovers Ollama, LM Studio, vLLM",
    codex: "Ollama or LM Studio (--oss)",
    notes: "No account sign-in or cloud billing required.",
  },
] as const;

export function OpenCodeCodexPlans() {
  return (
    <BesideTable
      fits
      lead={
        <div className="space-y-4">
          <h2 className="text-2xl font-medium tracking-tight">
            Subscriptions, model choice and rate limits
          </h2>
          <p className="leading-relaxed">
            <strong>
              ChatGPT Plus and Pro work in both OpenCode and Codex.
            </strong>{" "}
            Sign in with the same ChatGPT account in OpenCode through{" "}
            <code>/connect</code>, or in Codex directly. What the plan covers
            still differs: in Codex, Plus, Pro and Business unlock the CLI, the
            ChatGPT desktop app, the IDE extension and hosted Codex Cloud tasks
            (subject to workspace admin policies on Business and Enterprise).
            OpenCode’s docs explicitly list Plus and Pro rather than Business.
          </p>
          <p className="leading-relaxed text-[var(--b-text-secondary)]">
            When you hit a Plus or Business usage cap in Codex, eligible plans
            can buy ChatGPT credits to keep going, upgrade to Pro or switch to a
            separately billed API key (which excludes Codex Cloud). In OpenCode,
            you can switch mid-session to another provider, a free model,
            OpenCode Go or a local Ollama runtime.
          </p>
        </div>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="caption-bottom pt-3 text-left text-xs leading-relaxed text-[var(--b-text-secondary)]">
            Plan coverage verified against{" "}
            <a
              href="https://learn.chatgpt.com/docs/pricing"
              target="_blank"
              rel="noreferrer"
              className="underline! underline-offset-4"
            >
              OpenAI’s Codex pricing docs
            </a>
            ,{" "}
            <a
              href="https://learn.chatgpt.com/docs/auth"
              target="_blank"
              rel="noreferrer"
              className="underline! underline-offset-4"
            >
              Codex auth docs
            </a>
            ,{" "}
            <a
              href="https://opencode.ai/docs/providers/"
              target="_blank"
              rel="noreferrer"
              className="underline! underline-offset-4"
            >
              OpenCode’s provider docs
            </a>{" "}
            and{" "}
            <a
              href="https://opencode.ai/docs/console/go/"
              target="_blank"
              rel="noreferrer"
              className="underline! underline-offset-4"
            >
              OpenCode Go
            </a>
            . OpenAI API standard rates: GPT-6.3 Astra $8/$0.40/$40 and GPT-6.2
            Sol $2/$0.10/$10 per 1M input/cached/output tokens.
          </caption>
          <thead>
            <tr className="border-b border-[var(--b-border-subtle)] text-xs text-[var(--b-text-secondary)]">
              <th className="py-2.5 pr-3 font-medium">Plan or source</th>
              <th className="py-2.5 pr-3 font-medium">Price</th>
              <th className="py-2.5 pr-3 font-medium">OpenCode</th>
              <th className="py-2.5 pr-3 font-medium">Codex</th>
              <th className="py-2.5 font-medium">Limits &amp; notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.plan}
                className="border-t border-[var(--b-border-subtle)] align-top"
              >
                <th scope="row" className="py-2.5 pr-3 font-medium">
                  {row.plan}
                </th>
                <td className="py-2.5 pr-3 whitespace-nowrap text-[var(--b-text-secondary)]">
                  {row.price}
                </td>
                <td className="py-2.5 pr-3">{row.openCode}</td>
                <td className="py-2.5 pr-3">{row.codex}</td>
                <td className="py-2.5 text-[var(--b-text-secondary)]">
                  {row.notes}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BesideTable>
  );
}
