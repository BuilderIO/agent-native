import type { ReactNode } from "react";

// Literal names in the recorded English UI, source files and keyboard shortcuts.
const code = {
  theme: "theme =",
  dark: "dark:",
  light: "light:",
  validate: "ghostty +validate-config",
  list: "ghostty +list-themes",
  binary: "ghostty",
  env: "PATH",
  config: "config.ghostty",
  query: 'filename:config path:ghostty "theme ="',
  comment: "# theme =",
  pair: "dark:...,light:...",
  mocha: "catppuccin-mocha.conf",
  night: "tokyonight_night",
  restartcmd: "docker restart open-webui",
  loopback: "localhost",
  host: "http://host.docker.internal:11434",
  remove: "docker rm open-webui",
  container: "open-webui",
  url: "http://127.0.0.1:3001",
  mapping: "127.0.0.1:3001:8080",
  startcmd: "docker start open-webui",
  all: "docker ps -a",
  models: "ollama list",
  data: "open-webui",
  ps: "docker ps",
  alternate: "3001",
  port: "3000",
  extension: ".excalidraw",
  seq: "sequenceDiagram",
  arrow: "Customer->>Store: Submit order",
  submit: "Submit order",
  place: "Place order",
  alt: "alt",
  else: "else",
  endword: "end",
  create: "CREATE TABLE",
  alter: "ALTER TABLE",
  insert: "INSERT",
  example: "05.sql",
  customerid: "orders.customer_id",
  customer: "customers.id",
  orderid: "order_items.order_id",
  order: "orders.id",
  single: "1",
  multiple: "n",
  foreign: "FOREIGN KEY",
  orders: "orders",
  items: "order_items",
  sql: ".sql",
  references: "REFERENCES",
  er: "erDiagram",
  reg: "registers",
  one: "||",
  many: "o{",
  pk: "PK",
  uk: "UK",
  fk: "FK",
  id: "id",
  eid: "endpoint_id",
  retry: "int retry_number",
  begin: "\x60\x60\x60mermaid",
  end: "\x60\x60\x60",
  mer: "mermaid",
  ep: "WEBHOOK_ENDPOINT.id",
  wid: "workspace_id",
  ws: "WORKSPACE.id",
  path: "templates/daily-build-log",
  logs: "logs",
  date: "YYYY-MM-DD",
  vault: "build-log-vault",
  dir: "templates",
};
const labels = {
  space: "Space",
  aiopen: "File → Open…",
  aisave: "File → Save As…",
  aiformat: "Format",
  compatible: "PDF-compatible .ai",
  selection: "Selection",
  area: "Area Type",
  exportsvg: "File → Export → Export As SVG…",
  preserve: "Preserve",
  white: "White",
  black: "Black",
  ok: "OK",
  hex: "Hex",
  current: "Current Colors",
  artwork: "Recolor Artwork",
  recolor: "Properties → Quick Actions → Recolor",
  expand: "Expand",
  colors: "16 Colors",
  preset: "Preset",
  flat: "Flat Logo",
  trace: "Image Trace",
  properties: "Properties → Quick Actions",
  placefile: "Place",
  openfile: "Open",
  fileplace: "File → Place",
  createfile: "Create",
  width: "Width",
  pixels: "Pixels",
  newfile: "File → New…",
  square: "Social Square Post",
  quick: "Quickly start a new file",
  preview: "Open With → Preview",
  fileopen: "File → Open",
  type: "T",
  layers: "Layers",
  saveas: "File → Save As",
  psd: ".psd",
  quickpng: "File → Export → Quick Export as PNG",
  savepsd: "File → Save as PSD",
  actions: "Actions",
  svg: "SVG",
  save: "Save",
  importsql: "File → Import from SQL",
  upload: "Upload file",
  import: "Import",
  filesave: "File → Save",
  last: "Last saved",
  png: "File → Export as → PNG",
  export: "Export",
  exportsql: "File → Export SQL",
  code: "Code",
  view: "Reading view",
  questions: "Open questions",
  plugins: "Settings → Core plugins",
  templates: "Templates",
  daily: "Daily notes",
  folder: "Settings → Templates → Template folder location",
  location: "Settings → Daily notes → Template file location",

  connections: "Admin Settings → Connections",
  created: "Created",
  healthy: "healthy",
  starting: "starting",
  loadfile: "Load from file",
  savefile: "Save to file",
  saveto: "Save to…",
  add: "Insert",
  syntax: "Mermaid Syntax",
  tools: "More tools → Mermaid to Excalidraw",
  error: 'Template file "templates" not found',
  new: "New file location",
  format: "Date format",
  today: "Daily notes: Open today’s daily note",
  open: "Open folder as vault",
};
const keys = {
  slash: "/",
  esc: "Esc",
  jump: "Command+B",
  closetab: "Ctrl+Shift+W",
  prefix: "Ctrl+B",
  reloadmac: "Command+Shift+Comma",
  reloadlinux: "Ctrl+Shift+Comma",
  openconfig: "Command+Comma",
  comma: ",",
  mac: "Command+O",
  win: "Ctrl+O",
  cmd: "Command+P",
  ctrl: "Ctrl+P",
};
export function GuideInstructions({
  text,
  links,
  inline = false,
}: {
  inline?: boolean;
  text: string;
  links?: Record<string, ReactNode>;
}) {
  const Tag = inline ? "span" : "p";
  return (
    <Tag className="[overflow-wrap:anywhere]">
      {text.split(/(@[a-z]+)/).map((part, i) => {
        if (i % 2 === 0) return part;
        const token = part.slice(1);
        if (Object.hasOwn(keys, token))
          return (
            <kbd dir="ltr" key={i}>
              {keys[token as keyof typeof keys]}
            </kbd>
          );
        if (Object.hasOwn(code, token))
          return (
            <code dir="ltr" key={i}>
              {code[token as keyof typeof code]}
            </code>
          );
        if (Object.hasOwn(labels, token))
          return (
            <strong dir="ltr" key={i}>
              {labels[token as keyof typeof labels]}
            </strong>
          );
        return <bdi key={i}>{links?.[token] ?? part}</bdi>;
      })}
    </Tag>
  );
}
