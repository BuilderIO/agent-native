import assert from "node:assert/strict";
import { test } from "node:test";

import { validate, validateSource } from "./validate.ts";

await test("the installed component types diagnose missing exports, invalid props and unknown modules", () => {
  const errors =
    validateSource(`import { Button, MissingButton } from "@agent-native/design-system-react/button";
import { Ghost } from "@agent-native/design-system-react/no-such-control";
const invalid = <Button imaginaryProp="no">Save</Button>;
const invalidVariant = <Button variant="liquid">Save</Button>;`);
  for (const [line, detail] of [
    "MissingButton",
    "no-such-control",
    "imaginaryProp",
    "liquid",
  ].entries()) {
    assert.ok(
      errors.some(
        (d) =>
          d.file === "example.tsx" &&
          d.line === line + 1 &&
          d.column > 0 &&
          d.severity === "error" &&
          d.code.startsWith("TS") &&
          d.message.includes(detail),
      ),
      detail,
    );
  }
});

await test("hints stay advisory and track aliases, namespace members and literal styling", () => {
  const result =
    validateSource(`import { Input as Name } from "@agent-native/design-system-react/input";
import * as actions from "@agent-native/design-system-react/button";
import { PropertyNumber } from "@agent-native/design-system-react/layout-properties";
const fields = <>
  <Name className="px-2 focus-visible:outline-none" style={{color:"var(--fg-unregistered)"}}/>
  <actions.IconButton style={{backgroundColor: "#123456"}} />
  <PropertyNumber label="Width" value={null} expressions={{}} onEdit={() => {}} />
</>;`);
  assert.deepEqual(
    result.map((d) => [d.line, d.severity, d.code]),
    [
      [5, "advice", "accessible-name"],
      [5, "advice", "input-padding"],
      [5, "advice", "focus-ring"],
      [5, "advice", "unknown-token"],
      [6, "advice", "accessible-name"],
      [6, "advice", "literal-color"],
      [7, "advice", "edit-phases"],
      [7, "advice", "mixed-edit"],
    ],
  );
});

await test("known associations, theme tokens and local components do not trigger component advice", () => {
  const result =
    validateSource(`import "@agent-native/design-system/editor.css";
import { Field, FieldLabel } from "@agent-native/design-system-react/field";
import { Input } from "@agent-native/design-system-react/input";
import { IconButton } from "@agent-native/design-system-react/button";
const labelled = <>
  <Field><FieldLabel>Title</FieldLabel><Input /></Field>
  <label htmlFor="file">File</label><Input id="file" style={{color:"var(--fg-default)"}} />
  <IconButton aria-label="Delete" />
</>;
function Local({ Input }: {Input: () => null}) {return <Input/>}`);
  assert.deepEqual(result, []);
});

await test("editor distributions are flagged separately from module resolution", () => {
  const result =
    validateSource(`import {Button} from "@agent-native/design-system-react/button";
import {DialogTrigger} from "@agent-native/toolkit/ui/base-ui/dialog";
const x=<DialogTrigger render={<Button/>} />;`);
  assert.ok(
    result.some(
      (d) =>
        d.code === "mixed-imports" && d.line === 2 && d.severity === "advice",
    ),
  );
});

await test("a snippet cannot resolve host files or request triple-slash filesystem access", () => {
  const result = validateSource('import {validate} from "./validate.js";');
  assert.ok(result.some((d) => d.code === "TS2307" && d.severity === "error"));
  for (const ref of ["path", "types", "lib"]) {
    const [error] = validateSource(
      "/// <reference " + ref + '="../package.json" />',
    );
    assert.equal(error?.code, "source-reference");
  }
});

await test("the real host example validates and an unreadable input cannot look clean", () => {
  assert.deepEqual(validate(["examples/clip-editor.tsx"]), []);
  const [error] = validate(["examples/missing-input.tsx"]);
  assert.equal(error?.code, "unreadable-file");
  assert.equal(error.severity, "error");
  assert.throws(() => validate([]), TypeError);
});

await test("repair hints follow the installed field shapes and public re-exports", () => {
  const errors =
    validateSource(`import type { GridSize } from "@agent-native/design-system-react/grid-size-picker";
import type { PropertyEdit } from "@agent-native/design-system-react/paint-editor";
import type { LayerRecord } from "@agent-native/design-system-react/layer-tree";
declare const grid: GridSize;
const bad=grid.width;
const layer:LayerRecord={id:"a",name:"A",parentId:null,children:[]};`);
  assert.match(
    errors.find((d) => d.line === 5)?.message ?? "",
    /columns, rows/,
  );
  assert.match(errors.find((d) => d.line === 6)?.message ?? "", /parentId/);
  assert.match(
    errors.find((d) => d.line === 2)?.message ?? "",
    /@agent-native\/design-system-react\/layout-properties/,
  );
});

await test("mixed editor layouts flag detached labels and focusable dividers without a value", () => {
  const result =
    validateSource(`import { Button } from "@agent-native/design-system-react/button";
const panel=<><Button>Save</Button>
<label>Size</label><input type="range" />
<select><option>Auto</option></select>
<div role="separator" tabIndex={0} aria-label="Resize"/>
<label htmlFor="height">Height</label><input type="range" id="height" />
<label>Rows<select><option>Auto</option></select></label>
<input type="hidden"/><div role="separator" />
<div role="separator" tabIndex={0} aria-valuenow={50} aria-label="Resize"/>
</>;`);
  assert.deepEqual(
    result.map((d) => [d.line, d.code]),
    [
      [3, "accessible-name"],
      [4, "accessible-name"],
      [5, "splitter-value"],
    ],
  );
});
