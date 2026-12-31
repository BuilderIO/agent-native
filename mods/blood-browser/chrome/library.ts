import { el, button, input, favicon, type Host, type Entry } from "./controls";
import { parseImport } from "./importer";

type Collection = "bookmarks" | "history";
function detail(entry: Entry) {
  return [
    entry.folder?.join(" / "),
    entry.visitedAt && new Date(entry.visitedAt).toLocaleString(),
    entry.url,
  ]
    .filter(Boolean)
    .join(" · ");
}
function summary(entry: Entry) {
  const text = el("span", "cc-summary");
  text.append(el("strong", "", entry.title), el("small", "", detail(entry)));
  text.title = detail(entry);
  return text;
}

export function library(shell: HTMLElement, host: Host) {
  const dialog = el("dialog", "cc-dialog");
  const heading = el("h2");
  dialog.setAttribute("aria-labelledby", "cc-heading");
  heading.id = "cc-heading";
  const header = el("header", "cc-row");
  const body = el("div", "cc-content");
  const error = el("div", "cc-error");
  error.setAttribute("role", "alert");
  const footer = el("footer", "cc-row");
  const close = () => dialog.close();
  header.append(heading, button("Close", close, "x"));
  dialog.append(header, body, error, footer);
  shell.append(dialog);
  function open(title: string, wide = false) {
    dialog.classList.toggle("cc-wide", wide);
    heading.textContent = title;
    body.replaceChildren();
    footer.replaceChildren();
    error.textContent = "";
    if (!dialog.open) dialog.showModal();
  }
  function save(kind: Collection, items: Entry[]) {
    try {
      if (kind === "bookmarks") host.setBookmarks(items);
      else host.setHistory(items);
      return true;
    } catch {
      error.textContent =
        "Couldn’t save. Check available space or choose fewer items.";
      return false;
    }
  }
  const primary = (name: string, action: () => void) =>
    button(name, action, undefined, "cc-action cc-primary");
  const secondary = (name: string, action: () => void) =>
    button(name, action, undefined, "cc-action");
  function inspect(item: Entry) {
    open(item.title);
    const field = input("Saved address");
    field.readOnly = true;
    field.value = item.url;
    body.append(
      el(
        "p",
        "",
        host.online
          ? "Imported addresses stay in your library. To visit a trusted HTTPS site, enter its address in the address bar."
          : "This address is saved locally. Only bundled pages can open in Blood Browser.",
      ),
      field,
    );
    footer.append(primary("Done", close));
    field.select();
  }
  function isLocal(entry: Entry) {
    return !host.online || entry.url.startsWith("blood://");
  }
  function visit(entry: Entry, other = false) {
    if (
      entry.importId ||
      !isLocal(entry) ||
      !host.getState().pages.some((x) => x.url === entry.url)
    )
      return inspect(entry);
    close();
    if (other) host.newTab(entry.url);
    else host.navigate(entry.url);
  }
  function edit(entry: Entry) {
    if (!isLocal(entry)) return;
    const existing = host.getState().bookmarks.find((x) => x.url === entry.url);
    open(existing ? "Edit bookmark" : "Add bookmark");
    const title = input("Name");
    title.maxLength = 160;
    title.value = existing?.title ?? entry.title;
    const folder = input("Folder");
    folder.maxLength = 160;
    folder.placeholder = "Bookmarks bar";
    folder.value = existing?.folder?.join(" / ") ?? "";
    for (const [name, field] of [
      ["Name", title],
      ["Folder", folder],
    ] as const) {
      const label = el("label", "cc-label", name);
      label.append(field);
      body.append(label);
    }
    const commit = () => {
      const path = folder.value
        .split("/")
        .map((x) => x.trim())
        .filter(Boolean);
      const updated: Entry = {
        url: entry.url,
        title: title.value.trim() || entry.title,
        folder: path,
      };
      const bookmarks = host.getState().bookmarks;
      if (
        save(
          "bookmarks",
          existing
            ? bookmarks.map((b) => (b.url === entry.url ? updated : b))
            : [...bookmarks, updated],
        )
      )
        close();
    };
    for (const field of [title, folder])
      field.onkeydown = (e) => {
        if (e.key === "Enter" && !e.isComposing) commit();
      };
    if (existing)
      footer.append(
        secondary("Remove", () => {
          if (
            save(
              "bookmarks",
              host.getState().bookmarks.filter((b) => b.url !== entry.url),
            )
          )
            close();
        }),
      );
    footer.append(secondary("Cancel", close), primary("Done", commit));
    title.select();
  }

  function list(kind: Collection, folder?: string[]) {
    const bookmarks = kind === "bookmarks";
    open(
      folder?.join(" / ") || (bookmarks ? "Bookmark manager" : "History"),
      true,
    );
    const filter = input(bookmarks ? "Search bookmarks" : "Search history");
    filter.type = "search";
    const rows = el("div", "cc-rows");
    const entries = [...host.getState()[kind]];
    const latest = entries
      .map((x) => x.importId)
      .filter((id): id is string => !!id)
      .sort()
      .at(-1);
    function render() {
      const q = filter.value.trim().toLowerCase();
      const matches = entries.filter(
        (x) =>
          (!folder || folder.every((part, i) => x.folder?.[i] === part)) &&
          (x.title + " " + detail(x)).toLowerCase().includes(q),
      );
      rows.replaceChildren();
      let count = 0;
      function next() {
        for (const item of matches.slice(count, count + 60)) {
          const row = el("div", "cc-row");
          const link = button(
            item.title,
            (e) => visit(item, e.metaKey || e.ctrlKey),
            undefined,
            "cc-entry",
          );
          link.replaceChildren(favicon(item.url), summary(item));
          row.append(
            link,
            button(
              "Remove " + item.title,
              () => {
                const live = host.getState()[kind];
                const removed = live.findIndex(
                  (x) => JSON.stringify(x) === JSON.stringify(item),
                );
                if (removed < 0) {
                  list(kind, folder);
                  return;
                }
                live.splice(removed, 1);
                if (!save(kind, live)) return;
                entries.splice(entries.indexOf(item), 1);
                render();
                const undo = secondary("Undo removal", () => {
                  const items = [...host.getState()[kind]];
                  items.splice(removed, 0, item);
                  if (save(kind, items)) list(kind, folder);
                });
                footer.querySelector(".cc-removed")?.remove();
                undo.classList.add("cc-removed");
                footer.prepend(undo);
              },
              "x",
            ),
          );
          rows.append(row);
          count++;
        }
        if (count < matches.length) {
          const more = secondary("Show more", () => {
            more.remove();
            next();
          });
          rows.append(more);
        }
      }
      if (!matches.length)
        rows.append(
          el(
            "p",
            "",
            q
              ? "No results"
              : bookmarks
                ? "No bookmarks here yet."
                : "No history yet.",
          ),
        );
      else next();
    }
    filter.oninput = render;
    body.append(filter, rows);
    if (latest && !folder)
      footer.append(
        secondary("Undo import", () => {
          const current = host.getState()[kind];
          if (
            save(
              kind,
              current.filter((x) => x.importId !== latest),
            )
          )
            list(kind, folder);
        }),
      );
    footer.append(
      secondary("Import from Chrome", chooseFile),
      primary("Done", close),
    );
    render();
    filter.focus();
  }
  function chooseFile() {
    open("Import from Chrome");
    const file = el("input");
    file.type = "file";
    file.hidden = true;
    const choose = primary("Choose file", () => file.click());
    body.append(
      el(
        "p",
        "",
        "Choose a Chrome Bookmarks file, exported bookmarks HTML or Google Takeout history JSON (up to 8 MB).",
      ),
      el(
        "p",
        "",
        "You’ll review the items before saving them locally. Imported web addresses stay offline. Query strings and fragments are removed.",
      ),
      file,
    );
    footer.append(secondary("Cancel", close), choose);
    file.onchange = async () => {
      const source = file.files?.[0];
      if (!source) return;
      file.value = "";
      error.textContent = "";
      choose.disabled = true;
      try {
        if (source.size > 8 * 1024 * 1024)
          throw new Error("Choose an export no larger than 8 MB.");
        const text = await source.text();
        if (!file.isConnected || !dialog.open) return;
        preview(parseImport(text, host.getState()));
      } catch (e) {
        if (file.isConnected)
          error.textContent =
            e instanceof Error ? e.message : "Couldn’t read this file.";
      } finally {
        choose.disabled = false;
      }
    };
    choose.focus();
  }
  function preview({
    kind,
    items,
    duplicates,
    skipped,
  }: ReturnType<typeof parseImport>) {
    open(kind === "history" ? "Review history" : "Review bookmarks", true);
    const selected = new Set(items);
    const grouped = new Map<string, typeof items>();
    for (const item of items) {
      if (!item.folder?.length) continue;
      const key = JSON.stringify(item.folder);
      const group = grouped.get(key) ?? [];
      group.push(item);
      grouped.set(key, group);
    }
    const checks = new Map<HTMLInputElement, typeof items>();
    const selectAll = el("input");
    selectAll.type = "checkbox";
    const label = el("label", "cc-row");
    label.append(selectAll, el("span", "", "Select all"));
    const counts = el(
      "small",
      "",
      duplicates +
        (duplicates === 1 ? " duplicate · " : " duplicates · ") +
        skipped +
        " skipped",
    );
    label.append(counts);

    const rows = el("div", "cc-rows");
    const accept = primary("Import", () => {
      const importId = Date.now() + "-" + crypto.randomUUID();
      const added = items
        .filter((item) => selected.has(item))
        .map((item) => ({ ...item, importId }));
      if (save(kind, [...host.getState()[kind], ...added])) list(kind);
    });
    function update() {
      for (const [box, group] of checks) {
        const count = group.filter((item) => selected.has(item)).length;
        box.checked = count === group.length;
        box.indeterminate = count > 0 && count < group.length;
      }
      selectAll.checked = selected.size === items.length && !!items.length;
      selectAll.indeterminate = !!selected.size && selected.size < items.length;
      selectAll.disabled = !items.length;
      accept.disabled = !selected.size;
      accept.textContent = "Import " + selected.size;
      accept.setAttribute("aria-label", accept.textContent);
    }
    let offset = 0;
    const page = () => {
      rows.replaceChildren();
      checks.clear();
      let previous: string | undefined;
      for (const entry of items.slice(offset, offset + 50)) {
        const key = JSON.stringify(entry.folder);
        if (entry.folder && previous !== key) {
          const group = grouped.get(key);
          if (!group) throw new Error("Missing bookmark folder");
          const folder = el("label", "cc-row cc-group");
          const box = el("input");
          box.type = "checkbox";
          checks.set(box, group);
          box.onchange = () => {
            for (const item of group) {
              if (box.checked) selected.add(item);
              else selected.delete(item);
            }
            update();
          };
          const name = entry.folder.join(" / ");
          folder.append(
            box,
            el("strong", "", name),
            el("small", "", String(group.length)),
          );
          rows.append(folder);
        }
        previous = key;
        const row = el("label", "cc-row");
        if (entry.folder) row.classList.add("cc-child");
        const check = el("input");
        check.type = "checkbox";
        checks.set(check, [entry]);
        check.onchange = () => {
          if (check.checked) selected.add(entry);
          else selected.delete(entry);
          update();
        };
        row.append(check, summary({ ...entry, folder: undefined }));
        rows.append(row);
      }
      if (!items.length) rows.append(el("p", "", "No new items to import."));
      rows.scrollTop = 0;
      prev.disabled = !offset;
      next.disabled = offset + 50 >= items.length;
      counter.textContent =
        String(offset + 1) +
        "–" +
        Math.min(offset + 50, items.length) +
        " of " +
        items.length;
      update();
    };
    const prev = button(
      "Previous",
      () => {
        offset -= 50;
        page();
      },
      "back",
    );
    const next = button(
      "Next",
      () => {
        offset += 50;
        page();
      },
      "forward",
    );
    const counter = el("small");
    selectAll.onchange = () => {
      selected.clear();
      if (selectAll.checked) items.forEach((item) => selected.add(item));
      update();
    };
    body.append(label);
    if (skipped)
      body.append(
        el("small", "", "Skipped invalid, private or unsupported addresses."),
      );
    body.append(rows);
    if (items.length > 50) footer.append(prev, counter, next);
    footer.append(secondary("Cancel", close), accept);
    page();
    selectAll.focus();
  }
  function info() {
    open("About this page");
    body.append(
      el(
        "p",
        "",
        host.online
          ? "Only enter trusted public HTTPS addresses. Remote tabs can’t be bookmarked. Imported addresses stay in your local library."
          : "The experimental Blood engine renders bundled pages offline. Imported web addresses are saved only in your local library.",
      ),
    );
    footer.append(primary("Done", close));
  }
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      body.replaceChildren();
      footer.replaceChildren();
      heading.textContent = "";
      error.textContent = "";
    }
  });
  return { isLocal, edit, list, chooseFile, visit, info, dialog };
}
