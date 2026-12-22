import { ignoreScript } from "./syncthingIgnores.ts";
import type { LocalWebMod } from "./types.ts";
// One explicit button. It reads folder and device state from the app's own origin, writes a short
// summary of counts and states with no names, paths, device IDs or error text, and copies it so the person can paste it to an assistant.
export const helpScript = `(() => {
  const states = new Set(["idle", "scanning", "scan-waiting", "sync-preparing", "sync-waiting",
    "syncing", "cleaning", "clean-waiting", "error", "stopped"]);
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : "unknown";
  const read = async path => {
    const response = await fetch(path, { credentials: "same-origin" });
    if (!response.ok) throw new Error();
    return response.json();
  };
  const report = async () => {
    const [folders, connections, errors] = await Promise.all([
      read("/rest/config/folders"),
      read("/rest/system/connections"),
      read("/rest/system/error"),
    ]);
    const lines = ["Syncthing sync report"];
    if (!folders.length) lines.push("No folders configured");
    for (const [index, folder] of folders.entries()) {
      // coercion-ok: Missing folder statistics are displayed as unknown.
      const status = await read("/rest/db/status?folder=" + encodeURIComponent(folder.id)).catch(() => ({}));
      const state = states.has(status.state) ? status.state : "unknown";
      lines.push("Folder " + (index + 1) + ": " + state + " | Files to sync: " +
        count(status.needFiles) + " | Errors: " + count(status.errors));
    }
    const remote = Object.values(connections.connections || {});
    lines.push("Devices connected: " + remote.filter(device => device.connected === true).length + " of " + remote.length);
    lines.push("Recent system errors: " + (Array.isArray(errors.errors) ? errors.errors.length : 0));
    return lines.join("\\n");
  };

  const mount = () => {
    const support = document.querySelector('nav .dropdown-menu a[href*="forum.syncthing.net"]');
    if (!support || document.getElementById("sync-report-action")) return;
    const $ = window.jQuery;
    const action = $('<a id="sync-report-action" class="navbar-link" href="#"><span class="fa fa-fw fa-copy"></span>&nbsp;Copy a sync report</a>');
    $(support).closest("li").after($("<li>").append(action));
    action.on("click", async event => {
      event.preventDefault();
      const modal = $(
        '<div class="modal fade" tabindex="-1" role="dialog" aria-labelledby="sync-report-title">' +
          '<div class="modal-dialog"><div class="modal-content">' +
            '<div class="modal-header"><h4 class="modal-title" id="sync-report-title">Copy a sync report</h4></div>' +
            '<div class="modal-body">' +
              '<p>Folder names, paths and device IDs are excluded.</p>' +
              '<textarea class="form-control hidden" readonly aria-label="Sync report" rows="6"></textarea>' +
              '<div role="status">Reading sync status…</div>' +
            '</div>' +
            '<div class="modal-footer">' +
              '<button class="btn btn-default" data-dismiss="modal">Close</button>' +
              '<button class="btn btn-primary" disabled>Copy</button>' +
            '</div>' +
          '</div></div>' +
        '</div>'
      );
      const preview = modal.find("textarea")[0];
      const status = modal.find('[role="status"]');
      const copy = modal.find(".btn-primary");
      modal.one("hidden.bs.modal", () => {
        modal.remove();
        $(support).closest(".dropdown").find(".dropdown-toggle").trigger("focus");
      });
      modal.appendTo(document.body).modal("show");
      try {
        preview.value = await report();
      } catch {
        status.text("Could not read sync status. Close this window and try again.");
        return;
      }
      if (!preview.isConnected) return;
      preview.classList.remove("hidden");
      status.text("");
      copy.prop("disabled", false).on("click", async () => {
        try {
          await navigator.clipboard.writeText(preview.value);
        } catch {
          preview.select();
          if (!document.execCommand?.("copy")) {
            status.text("Press Command+C to copy the selected report.");
            return;
          }
        }
        copy.text("Copied");
      });
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
`;

export const syncthingMods: readonly LocalWebMod[] = [
  {
    id: "sync-help",
    name: "Copy a sync report",
    description:
      "Open Help to check exactly what you’ll copy. Folder names, paths and device IDs stay private.",
    script: helpScript,
  },
  {
    id: "test-ignores",
    name: "Test ignores",
    description:
      "Paste relative paths in Ignore Patterns to see the first matching rule before saving.",
    script: ignoreScript,
  },
];
