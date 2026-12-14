#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { run, read, tools, version } from "./catalog.js";
const [command, ...args] = process.argv.slice(2);
const print = (value: unknown) => console.log(JSON.stringify(value, null, 2));
function install(file: string, text: string) {
  if (existsSync(file)) {
    if (readFileSync(file, "utf8") !== text)
      throw new Error(
        "Existing " +
          file +
          " differs. Merge manually using the installed skill or the MCP example in README.md.",
      );
    return;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text, { flag: "wx" });
}
async function main() {
  if (!command || command === "--help") {
    console.log(
      "an-design " +
        version +
        "\ninit [--claude] [--mcp] | doctor | search <task> | recipe <id|*> | validate <files...> | mcp\n" +
        Object.entries(tools)
          .map(([n, d]) => n + " <query> — " + d)
          .join("\n"),
    );
    return;
  }
  if (command === "mcp") {
    await import("./mcp.js");
    return;
  }
  if (command === "doctor") {
    const status = Object.fromEntries(
      [
        "react",
        "react-dom",
        "@agent-native/design-system/editor.css",
        "typescript",
        "@modelcontextprotocol/sdk/server/index.js",
      ].map((id) => {
        try {
          return [id, import.meta.resolve(id)];
        } catch (error) {
          process.exitCode = 1;
          return [id, String(error)];
        }
      }),
    );
    print({ version, status });
    return;
  }
  if (command === "init") {
    if (args.some((a) => !["--claude", "--mcp"].includes(a)))
      throw new Error("Use init [--claude] [--mcp]");
    const skill =
      (args.includes("--claude") ? ".claude" : ".agents") +
      "/skills/agent-native-design-system/SKILL.md";
    install(skill, read("skills/agent-native-design-system/SKILL.md"));
    if (args.includes("--mcp"))
      install(
        ".mcp.json",
        JSON.stringify(
          {
            mcpServers: {
              "design-system": {
                command: "npx",
                args: ["--no-install", "an-design", "mcp"],
              },
            },
          },
          null,
          2,
        ) + "\n",
      );
    print({ version, skill, mcp: args.includes("--mcp") });
    return;
  }
  if (command === "validate") {
    if (!args.length) throw new Error("Specify TSX files to check");
    const diagnostics = (await import("./validate.js")).validate(args);
    print(diagnostics);
    if (diagnostics.some((d) => d.severity === "error")) process.exitCode = 1;
    return;
  }
  const name =
    command === "search"
      ? "search_components"
      : command === "recipe"
        ? "get_recipe"
        : command;
  print(await run(name, args.join(" ")));
}
try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
