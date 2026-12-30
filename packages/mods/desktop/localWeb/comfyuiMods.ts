import type { LocalWebMod } from "./types.ts";

function extension(body: string) {
  return `(() => {
  const wait = setInterval(() => {
    const app = window.comfyAPI?.app?.app;
    if (!app?.canvas) return;
    clearInterval(wait);
    ${body}
  }, 50);
})();`;
}

const trace = extension(`
let clear;
app.registerExtension({
  name: "AgentNative.TraceInputs",
  getNodeMenuItems(root) {
    return [{
      content: "Trace inputs",
      callback() {
        const canvas = app.canvas;
        const nodes = new Set([root]);
        for (const node of nodes) {
          node.inputs?.forEach((_, slot) => {
            const source = node.getInputNode(slot);
            if (source) nodes.add(source);
          });
        }
        clear?.();
        canvas.selectNodes([...nodes]);
        const escape = event => {
          if (event.key !== "Escape") return;
          clear();
          if (canvas.selectedItems.size === nodes.size &&
              [...nodes].every(node => canvas.selectedItems.has(node))) canvas.deselectAll();
        };
        clear = () => {
          window.removeEventListener("keydown", escape);
          clear = undefined;
        };
        window.addEventListener("keydown", escape);
      }
    }];
  }
});
`);

export const workflowComparison = `
function index(graph) {
  if (!Array.isArray(graph?.nodes) || !Array.isArray(graph.links)) throw Error();
  const nodes = new Map();
  const links = new Map();
  for (const node of graph.nodes) {
    const id = String(node.id);
    if (node.id == null || typeof node.type !== "string") throw Error();
    nodes.set(id, nodes.has(id) ? null : node);
  }
  for (const link of graph.links) {
    const [, from, output, to, input] = Array.isArray(link) ? link :
      [link.id, link.origin_id, link.origin_slot, link.target_id, link.target_slot];
    if (from == null || to == null || !Number.isInteger(input) || !Number.isInteger(output)) throw Error();
    const id = String(to);
    if (!links.has(id)) links.set(id, new Map());
    const ports = links.get(id);
    ports.set(input, ports.has(input) ? null : { id: String(from), output });
  }
  return { nodes, links };
}

function differences(graph, revision) {
  const current = index(graph.serialize());
  const other = index(revision);
  const changes = [];
  const matches = id => current.nodes.get(id) &&
    current.nodes.get(id).type === other.nodes.get(id)?.type;
  const labels = new Map([["seed","Seed"], ["noise_seed","Seed"], ["steps","Steps"],
    ["sampler_name","Sampler"], ["sampler","Sampler"]]);
  for (const [id, data] of current.nodes) {
    if (!matches(id)) continue;
    const node = graph.getNodeById(data.id);
    if (!node) continue;
    const record = (label, before, after) => {
      if (before !== after) changes.push({ node, label, before, after });
    };
    const a = data.widgets_values;
    const b = other.nodes.get(id).widgets_values;
    const widgets = node.widgets ?? [];
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.length === widgets.length) {
      widgets.forEach(({name}, i) => {
        if (!labels.has(name) || widgets.filter(w => w.name === name).length !== 1) return;
        if ([a[i], b[i]].every(v => typeof v === "string" || Number.isFinite(v)))
          record(labels.get(name), a[i], b[i]);
      });
    }
    const left = current.links.get(id) ?? new Map();
    const right = other.links.get(id) ?? new Map();
    const describe = link => link ? "#" + link.id + " · output " + (link.output + 1) : "Disconnected";
    for (const slot of new Set([...left.keys(), ...right.keys()])) {
      const x = left.get(slot), y = right.get(slot);
      if ([x,y].some(link => link === null || (link && !matches(link.id)))) continue;
      record(node.inputs?.[slot]?.name ?? "Input " + (slot + 1), describe(x), describe(y));
    }
  }
  return changes;
}

`;

const compare = extension(`
${workflowComparison}

function review(changes, filename) {
  const dialog = new window.comfyAPI.dialog.ComfyDialog("dialog");
  const panel = dialog.element;
  panel.classList.add("comfy-dialog", "comfyui-dialog");
  const close = panel.querySelector("button");
  close.onclick = () => panel.close();
  const canvas = app.canvas;
  const selection = [...canvas.selectedItems];
  panel.onclose = () => {
    if (changes?.length) canvas.selectItems(selection);
    panel.remove();
  };
  const title = document.createElement("strong");
  const detail = document.createElement("span");
  detail.setAttribute("aria-live", "polite");
  dialog.show([title, document.createElement("br"), detail]);
  title.textContent = "Compare workflows";
  if (!changes) detail.textContent = "Choose a ComfyUI workflow JSON file.";
  else if (!changes.length) detail.textContent = "No changes found in matching nodes.";
  else {
    let position = 0;
    const button = (text, delta) => {
      const control = close.cloneNode();
      control.textContent = text;
      control.onclick = () => { position += delta; render(); };
      close.before(control);
      return control;
    };
    const previous = button("Previous", -1);
    const next = button("Next", 1);
    function render() {
      const { node, label, before, after } = changes[position];
      title.textContent = (position + 1) + " of " + changes.length + " · " + node.title + " #" + node.id;
      detail.textContent = label + " · Current: " + before + " → " + filename + ": " + after;
      previous.disabled = position === 0;
      next.disabled = position === changes.length - 1;
      app.canvas.selectNodes([node]);
      app.canvas.centerOnNode(node);
    }
    render();
  }
  for (const control of panel.querySelectorAll("button")) {
    control.classList.add("comfyui-button");
    control.style.fontSize = "inherit";
  }
  panel.style.cssText = "display:flex;inset:auto 0 2rem;padding:1rem;font:inherit;overflow-wrap:anywhere";
  panel.showModal();
}

const id = "AgentNative.CompareWorkflows";
app.registerExtension({
  name: id,
  menuCommands: [{ path: ["Workflow"], commands: [id] }],
  commands: [{
    id, label: "Compare workflows",
    function() {
      const picker = document.createElement("input");
      picker.type = "file";
      picker.accept = ".json,application/json";
      picker.onchange = async () => {
        const file = picker.files[0];
        if (!file) return;
        let changes;
        try {
          const revision = JSON.parse(await file.text());
          changes = differences(app.canvas.graph, revision);
        } catch {
          review(null);
          return;
        }
        review(changes, file.name);
      };
      picker.click();
    }
  }]
});
`);

export const comfyuiMods = [
  {
    id: "trace-inputs",
    name: "Trace inputs",
    description:
      "Right-click a node to select all the nodes that feed into it.",
    script: trace,
  },
  {
    id: "compare-workflows",
    name: "Compare workflows",
    description:
      "Open Workflow to compare seeds, steps, samplers and links with another JSON file.",
    script: compare,
  },
] satisfies readonly LocalWebMod[];
