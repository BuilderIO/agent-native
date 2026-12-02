import * as React from "react";
import { createRoot } from "react-dom/client";
import * as jsxRuntime from "react/jsx-runtime";

export function mount(
  host: Element,
  initialize: (
    exports: { default?: React.ComponentType },
    require: (name: string) => unknown,
  ) => void,
) {
  const exports: { default?: React.ComponentType } = {};
  initialize(exports, (name) => {
    if (name === "react") return React;
    if (name === "react/jsx-runtime") return jsxRuntime;
    throw new Error(`Unsupported JSX export module: ${name}`);
  });
  if (!exports.default) throw new Error("Expected a default React component.");
  createRoot(host).render(React.createElement(exports.default));
}
