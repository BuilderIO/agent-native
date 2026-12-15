import { describe, expect, it } from "vitest";

import { prepareStandaloneJsxFiles } from "./standalone-jsx-export.js";

const screen = (content: string, filename = "Card.jsx") => ({
  filename,
  fileType: "jsx",
  content,
});

describe("standalone JSX export", () => {
  it("leaves HTML and legacy JSX-typed markup on their existing export path", () => {
    const files = [
      {
        filename: "index.html",
        fileType: "html",
        content: "<main>Home</main>",
      },
      screen("  <section><button>Static</button></section>"),
    ];
    expect(prepareStandaloneJsxFiles(files)).toBe(files);
  });

  it("compiles browser-only code without running it and shares one runtime between roots", () => {
    const component = `import { useState } from "react";
      if (typeof document === "undefined") throw Error("Browser only");
      export default function Card() { const [n] = useState(1); return <p>{n}</p>; }`;
    const files = prepareStandaloneJsxFiles([
      screen(component),
      screen(component, "Back.jsx"),
    ]);
    expect(files.map((file) => file.filename)).toEqual([
      "Card.jsx",
      "Back.jsx",
    ]);
    const markup = files.map((file) => file.content).join("");
    expect(markup.match(/<div data-design-react-/g)).toHaveLength(2);
    expect(markup.match(/<script /g)).toHaveLength(1);
  });

  it.each([
    [
      "relative file import",
      'import Card from "./other"; export default Card;',
    ],
    [
      "package import",
      'import { Card } from "fixture-library"; export default Card;',
    ],
    [
      "dynamic dependency",
      "export default function Card() { return import(window.location.pathname); }",
    ],
    [
      "invalid syntax",
      "export default function Card() { return <p>broken</div>; }",
    ],
    [
      "unused unsupported import",
      'import unused from "./helper"; export default () => <main />;',
    ],
    [
      "top-level await",
      "await Promise.resolve(); export default () => <main />;",
    ],
    ["module URL", "export default () => <p>{import.meta.url}</p>;"],
    ["named export without a default", "export const Card = () => <p />;"],
  ])("returns an explicit unsupported-file failure for %s", (_, input) => {
    expect(() => prepareStandaloneJsxFiles([screen(input)])).toThrow(
      expect.objectContaining({
        statusCode: 422,
        errorCode: "unsupported_jsx_export",
      }),
    );
  });
});
