import type { LocalWebMod } from "./types.ts";

// Open WebUI replaces the response subtree when switching branches. Only inspect
// newly mounted action rows, never the changing text of a streaming reply.
function action(id: string, name: string, path: string, body: string) {
  return String.raw`(() => {
    const compare = ${id === "compare-answers"};
    const selector = ".buttons .copy-response-button";
    function element(tag, text, classes) {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      if (classes) node.className = classes;
      return node;
    }
    function mount(copy) {
      const row = copy.closest(".buttons");
      const reply = row.closest('[id^="message-"]');
      const arrows = row.querySelector(".next-message-button");
      if (!reply || row.querySelector("[data-${id}]")) return;
      if (compare ? !arrows : !reply.querySelector(".copy-code-button, pre code")) return;
      const anchor = compare ? arrows : copy;
      const button = element("button");
      button.type = "button";
      button.className = anchor.className;
      button.classList.remove("copy-response-button", "next-message-button");
      button.setAttribute("data-${id}", "");
      button.title = "${name}";
      button.setAttribute("aria-label", button.title);
      button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>';
      anchor.after(button);
      button.onclick = async () => {
        const chat = location.pathname.match(/^\/c\/([\w-]+)\/?$/)?.[1];
        const id = reply.id.slice(8);
        const dialog = element("dialog", "", "rounded-2xl bg-base-0 dark:bg-base-900 text-base-1000 dark:text-base-0 shadow-xl p-5");
        dialog.style.cssText = "width:min(42rem,92vw);max-height:80vh;margin:auto;color:inherit";
        dialog.setAttribute("aria-label", button.title);
        const header = element("div", "", "flex items-center justify-between mb-3");
        const close = element("button", "×", "size-7 rounded-lg hover:bg-base-1000/5 dark:hover:bg-base-0/5");
        close.setAttribute("aria-label","Close");
        close.onclick = () => dialog.close();
        header.append(element("h2", button.title, "font-medium"), close);
        const content = element("div", "", "text-sm");
        dialog.append(header, content);
        dialog.onclose = () => dialog.remove();
        function show() {
          document.body.append(dialog);
          dialog.showModal();
        }
        button.disabled = true;
        try {
          let messages;
          if (chat) {
            const response = await fetch("/api/v1/chats/" + chat);
            if (response.ok) messages = (await response.json()).chat?.history?.messages;
          }
          if (!button.isConnected || reply.id !== "message-" + id) return;
          const current = messages?.[id];
          ${body}
        } catch {
          content.textContent = "Could not read this reply. Try again after the chat is saved.";
          show();
        } finally {
          button.disabled = false;
        }
      };
    }
    document.querySelectorAll(selector).forEach(mount);
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(selector)) mount(node);
        else node.querySelectorAll(selector).forEach(mount);
        if (node.matches(".next-message-button, .copy-code-button")) {
          const copy = node.closest('[id^="message-"]')?.querySelector(selector);
          if (copy) mount(copy);
        }
      }
    }).observe(document.body, {childList:true, subtree:true});
  })();`;
}

const compare = String.raw`
  const siblings = messages?.[current?.parentId]?.childrenIds
    ?.map(key => messages[key])
    .filter(item => item?.role === "assistant" && item.parentId === current.parentId && typeof item.content === "string");
  const index = siblings?.indexOf(current);
  if (!siblings || siblings.length < 2 || index < 0) {
    content.textContent = "Save this chat to compare its replies.";
    show();
    return;
  }
  const controls = element("div", "", "flex items-center gap-2 mb-3");
  const choices = element("select", "", "rounded-lg bg-base-100 dark:bg-base-800 p-2");
  choices.style.cssText = "max-width:40%;padding-inline-end:1.75rem";
  choices.setAttribute("aria-label", "Compare with");
  const label = (item, i) => (i+1) + ". " + (item.modelName || item.model || "Reply");
  siblings.forEach((item,i) => {
    if (i !== index) choices.add(new Option(label(item,i), String(i)));
  });
  choices.value = String(index ? index-1 : 1);
  const mode = choices.cloneNode(false);
  mode.style.maxWidth = "none";
  mode.setAttribute("aria-label", "Highlight changes by");
  mode.add(new Option("Words"));
  mode.add(new Option("Lines"));
  controls.append(choices, element("span","→"), element("span",label(current,index),"truncate flex-1"),mode);
  const output = element("div", "", "whitespace-pre-wrap break-words leading-relaxed");
  output.style.overflowWrap = "anywhere";
  content.append(controls, output);
  function render() {
    const before = siblings[Number(choices.value)].content;
    const after = current.content;
    output.replaceChildren();
    if (before === after) {
      output.textContent = "These replies are identical.";
      return;
    }
    const tokens = mode.value === "Lines" ? /[^\n]*\n|[^\n]+$/g : /[\p{L}\p{M}\p{N}_]+|[^\S\n]+|./gsu;
    const a = before.match(tokens) || [], b = after.match(tokens) || [];
    function append(tag, value) {
      if (!value) return;
      const last = output.lastElementChild;
      if (last?.localName === tag) {
        last.firstChild.appendData(value);
        return;
      }
      const part = element(tag, value);
      if (tag !== "span") {
        part.style.borderRadius = "0.2em";
        part.style.paddingInline = "0.12em";
        if (tag === "ins") part.style.textDecoration = "none";
        const color = tag === "del" ? "var(--color-red-500,red)" : "var(--color-green-500,green)";
        part.style.background = "color-mix(in srgb," + color + " 18%,transparent)";
      }
      output.append(part);
    }
    // Bound the LCS table for long transcripts. Preserve both unmatched ranges in full.
    function range(i,n,j,m) {
      const start = i, end = n;
      while (i < n && j < m && a[i] === b[j]) {i++; j++;}
      while (n > i && m > j && a[n-1] === b[m-1]) { n--; m--; }
      append("span", a.slice(start,i).join(""));
      const width = m-j+1, size = (n-i+1)*width;
      if (size > 4000000 && i<n && j<m) {
        // Split large ranges at a shared token near the middle before refining each half.
        const positions = new Map();
        const center = (m+j) / 2;
        for (let y=j; y<m; y++) {
          const old = positions.get(b[y]);
          if (old === undefined || Math.abs(y-center) < Math.abs(old-center)) positions.set(b[y],y);
        }
        let x = -1, score = Infinity;
        for (let t=i; t<n; t++) {
          const y = positions.get(a[t]);
          if (y === undefined) continue;
          const distance = Math.abs((t-i)/(n-i)-0.5) + Math.abs((y-j)/(m-j)-0.5);
          if (distance < score) { score = distance; x = t; }
        }
        if (x !== -1) {
          const y = positions.get(a[x]);
          range(i,x,j,y);
          append("span",a[x]);
          range(x+1,n,y+1,m);
          i=n; j=m;
        }
      } else if (i<n && j<m) {
        const lengths = new Uint32Array(size);
        for (let x=n-1; x>=i; x--) for (let y=m-1; y>=j; y--) {
          const k = (x-i)*width+y-j;
          lengths[k] = a[x] === b[y] ? 1+lengths[k+width+1] : Math.max(lengths[k+1], lengths[k+width]);
        }
        let k = 0;
        while (i<n && j<m) {
          if (a[i] === b[j]) { append("span",a[i++]); j++; k+=width+1; }
          else if (lengths[k+width] >= lengths[k+1]) { append("del",a[i++]); k+=width; }
          else { append("ins",b[j++]); k++; }
        }
      }
      append("del",a.slice(i,n).join(""));
      append("ins",b.slice(j,m).join(""));
      append("span",a.slice(n,end).join(""));
    }
    range(0,a.length,0,b.length);
  }
  choices.onchange = mode.onchange = render;
  render();
  show();
`;

const filename = "reply-code.md";
const collect = String.raw`
  const blocks = [];
  let fence, language, lines, indent;
  for (const line of (current?.content || "").split(/\r?\n/)) {
    if (!fence) {
      const start = line.match(/^( {0,3})(\x60{3,}|~{3,})\s*([^\s]*)/);
      if (!start) continue;
      indent = start[1].length;
      fence = start[2];
      language = start[3];
      lines = [];
    } else if (line.trim().startsWith(fence) && [...line.trim()].every(c => c === fence[0])) {
      blocks.push([language, lines.join("\n")]);
      fence = null;
    } else lines.push(line.slice(Math.min(indent,line.match(/^ */)[0].length)));
  }
  if (fence) blocks.push([language, lines.join("\n")]);
  if (!blocks.length) for (const code of reply.querySelectorAll("pre code")) {
    blocks.push([code.className.match(/language-([\w+-]+)/)?.[1] || "", code.textContent]);
  }
  if (!blocks.length) throw new Error();
  const extensions = new Map(Object.entries({javascript:"js",typescript:"ts",python:"py",rust:"rs",bash:"sh",shell:"sh","c++":"cpp","c#":"cs",ruby:"rb",markdown:"md",yaml:"yml"}));
  const bundle = blocks.map(([lang, code], i) => {
    lang = /^[a-z0-9+#-]{1,20}$/i.test(lang) ? lang.toLowerCase() : "";
    const ext = extensions.get(lang) || (/^[a-z0-9]{1,10}$/.test(lang) ? lang : "txt");
    const marker = "~".repeat((code.match(/~+/g) || []).reduce((length,run) => Math.max(length,run.length+1),3));
    return "## block-" + String(i+1).padStart(2,"0") + "." + ext + "\n\n" + marker + lang + "\n" + code + "\n" + marker + "\n";
  }).join("\n");
  const link = element("a");
  link.href = URL.createObjectURL(new Blob([bundle], {type:"text/markdown"}));
  link.download = "${filename}";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
`;

export const answerMods = [
  {
    id: "compare-answers",
    name: "Compare answers",
    description:
      "See which words or lines changed between two replies to the same prompt.",
    script: action(
      "compare-answers",
      "Compare answers",
      "M4 7h16l-4-4m4 14H4l4 4",
      compare,
    ),
  },
  {
    id: "collect-code",
    name: "Collect code",
    description:
      "Download every code block in a reply as one Markdown file, in order.",
    downloadFilename: filename,
    script: action(
      "collect-code",
      "Collect code",
      "M7 4 2 9l5 5m10-10 5 5-5 5M12 7v13m-4-4 4 4 4-4",
      collect,
    ),
  },
] satisfies LocalWebMod[];
