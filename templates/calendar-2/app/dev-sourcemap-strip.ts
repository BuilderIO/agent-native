import type { Plugin } from "vite";

const SCRIPT_MODULE = /\.[cm]?[jt]sx?$/;
const INLINE_SOURCE_MAP = /\n?\/\/# sourceMappingURL=data:[^\n]*$/m;

export function stripDevSourcemapsPlugin(): Plugin {
  return {
    name: "calendar-no-dev-sourcemaps",
    apply: "serve",
    enforce: "post",
    transform(code, id) {
      if (this.environment.name !== "client") return;
      if (this.environment.mode !== "dev") return;
      if (!SCRIPT_MODULE.test((id.split("?")[0] ?? id).replace(/\\/g, "/"))) {
        return;
      }
      return {
        code: `${code.replace(INLINE_SOURCE_MAP, "")}\n`,
        map: { mappings: "" },
      };
    },
  };
}
