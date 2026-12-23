const apply = "agentNative.applyReview";
const discard = "agentNative.discardReview";
const reviewing = "resourceScheme == agent-review && isInDiffEditor";

export const reviewExtension = {
  name: "route-comments",
  publisher: "agent-native",
  displayName: "Route comments",
  version: "1.0.0",
  engines: { vscode: "^1.90.0" },
  main: "./extension.js",
  capabilities: { untrustedWorkspaces: { supported: true } },
  activationEvents: ["onLanguage"],
  contributes: {
    commands: [
      { command: apply, title: "Apply reviewed edit", icon: "$(check)" },
      { command: discard, title: "Discard reviewed edit", icon: "$(close)" },
    ],
    menus: {
      "editor/title": [
        { command: apply, when: reviewing, group: "navigation@1" },
        { command: discard, when: reviewing, group: "navigation@2" },
      ],
      commandPalette: [apply, discard].map((command) => ({
        command,
        when: reviewing,
      })),
    },
  },
};

// This runs in the pinned Node extension host, which supplies the vscode module.
export const reviewScript = String.raw`
const vscode = require("vscode");
const path = require("node:path");
const http = require("node:http");
const { randomUUID } = require("node:crypto");
const { commands, workspace, window, languages, CodeActionKind, Range, Uri } = vscode;
const scheme = "agent-review";
const reviews = new Map();

function noteAt(line) {
  const match = /(?:^|\s)(\/\/|#|\/\*)\s*@(Claude|ChatGPT)\b[\s:,-]*(.*)$/i.exec(line);
  if (!match) return;
  const question = match[3].replace(/\s*\*\/\s*$/, "").trim();
  if (!question) return;
  return { question, provider: match[2].toLowerCase() === "claude" ? "Claude" : "ChatGPT" };
}

async function scope(doc, line) {
  const { Method, Constructor, Function: fn, Class } = vscode.SymbolKind;
  const symbols = await commands.executeCommand("vscode.executeDocumentSymbolProvider", doc.uri)
    .then(result => result || [], () => []);
  let first = line;
  let last = line;
  function visit(items) {
    for (const item of items) {
      const range = item.range || item.location?.range;
      if (!range || range.start.line > line + 1 || range.end.line < line) continue;
      if ([Method, Constructor, fn, Class].includes(item.kind) && range.end.line > range.start.line) {
        first = Math.min(line, range.start.line);
        last = range.end.line;
      }
      if (item.children) visit(item.children);
    }
  }
  visit(symbols);
  // Plain text and languages without a symbol provider still have indentation.
  if (first === last) {
    const row = n => doc.lineAt(n);
    const indent = row(line).firstNonWhitespaceCharacterIndex;
    for (let i = line - 1; i >= 0 && i >= line - 60; i--) {
      if (row(i).isEmptyOrWhitespace) continue;
      if (row(i).firstNonWhitespaceCharacterIndex < indent) { first = i; break; }
      if (!indent) break;
    }
    const base = row(first).firstNonWhitespaceCharacterIndex;
    for (let i = line + 1; i < doc.lineCount && i <= line + 60; i++) {
      const next = row(i);
      if (next.isEmptyOrWhitespace) continue;
      if (next.firstNonWhitespaceCharacterIndex <= base && last > line) {
        if (/^\s*[}\])]/.test(next.text)) last = i;
        break;
      }
      last = i;
    }
  }
  return new Range(doc.lineAt(first).range.start, doc.lineAt(last).range.end);
}

function request(body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ socketPath: process.env.AGENT_NATIVE_REVIEW_SOCKET,
      path: "/review", method: "POST" }, res => {
      let answer = "";
      res.setEncoding("utf8");
      res.on("data", chunk => answer += chunk);
      res.on("error", reject);
      res.on("end", () => res.statusCode === 200 || res.statusCode === 204 ? resolve(answer) : reject());
    });
    req.on("error", reject);
    req.end(body);
  });
}

async function route(uri, version, line) {
  const doc = window.activeTextEditor?.document;
  if (!doc || doc.uri.toString() !== uri || doc.version !== version) return;
  const note = noteAt(doc.lineAt(line).text);
  if (!note) return;
  const range = await scope(doc, line);
  if (doc.isClosed || doc.version !== version) return;
  const file = path.basename(doc.fileName);
  const code = doc.getText(range);
  const location = file + ":" + (range.start.line + 1) + "-" + (range.end.line + 1);
  const body = JSON.stringify({ ...note, code, location });
  if (body.length > 7100) return window.showWarningMessage("This block is too long. Move the note to a smaller function.");
  const answer = await request(body).catch(() => {
    window.showWarningMessage("Could not reach the review. Run Quick Fix again.");
  });
  if (!answer) return;
  if (doc.isClosed || doc.version !== version)
    return window.showWarningMessage("The file changed. Run Quick Fix again.");
  const replacement = answer.replace(/\r?\n/g, doc.eol === vscode.EndOfLine.CRLF ? "\r\n" : "\n");
  if (replacement === code) return window.showInformationMessage("No changes proposed.");
  const id = randomUUID();
  const original = Uri.from({ scheme, path: "/" + id + "/original/" + file });
  const proposed = original.with({ path: "/" + id + "/proposed/" + file });
  reviews.set(id, { doc, range, version, code, replacement, proposed });
  await commands.executeCommand("vscode.diff", original, proposed, location + " · " + note.provider + " review", { preview: false });
}

function reviewId(uri) {
  return uri?.scheme === scheme ? uri.path.split("/")[1] : undefined;
}

async function finish(apply) {
  const id = reviewId(window.activeTextEditor?.document.uri);
  const review = reviews.get(id);
  if (!review) return;
  const { doc, range, version, replacement } = review;
  if (apply) {
    if (doc.isClosed || doc.version !== version || doc.getText(range) !== review.code)
      return window.showWarningMessage("The file changed. Run Quick Fix again.");
    const edit = new vscode.WorkspaceEdit();
    edit.replace(doc.uri, range, replacement);
    if (!await workspace.applyEdit(edit)) return window.showErrorMessage("The edit could not be applied.");
  }
  const tab = window.tabGroups.activeTabGroup.activeTab;
  if (reviewId(tab?.input?.modified) === id) await window.tabGroups.close(tab);
  reviews.delete(id);
  if (!doc.isClosed) await window.showTextDocument(doc);
}

exports.activate = context => {
  if (!process.env.AGENT_NATIVE_REVIEW_SOCKET) return;
  context.subscriptions.push(
    languages.registerCodeActionsProvider({ scheme: "file" }, {
      provideCodeActions(doc, range, context) {
        if (context.triggerKind === vscode.CodeActionTriggerKind.Automatic) return;
        const line = range.start.line;
        const note = noteAt(doc.lineAt(line).text);
        if (!note) return;
        const action = new vscode.CodeAction("Review with " + note.provider, CodeActionKind.QuickFix);
        action.command = { command: "agentNative.routeComment", title: action.title,
          arguments: [doc.uri.toString(), doc.version, line] };
        return [action];
      }
    }, { providedCodeActionKinds: [CodeActionKind.QuickFix] }),
    commands.registerCommand("agentNative.routeComment", route),
    commands.registerCommand("agentNative.applyReview", () => finish(true)),
    commands.registerCommand("agentNative.discardReview", () => finish(false)),
    workspace.registerTextDocumentContentProvider(scheme, {
      provideTextDocumentContent(uri) {
        const review = reviews.get(reviewId(uri));
        return review && (uri.path === review.proposed.path ? review.replacement : review.code);
      }
    }),
    window.tabGroups.onDidChangeTabs(event => {
      for (const tab of event.closed) reviews.delete(reviewId(tab.input?.modified));
    })
  );
};
`;
