import * as parse5 from "parse5";
import { beforeEach, expect, it, vi } from "vitest";

import {
  ensureNativeShaderRuntime,
  NATIVE_SHADER_RUNTIME_SOURCE,
  stripGeneratedShaderRuntimes,
} from "./shader-fills";

vi.mock("parse5", async (importOriginal) => {
  const actual = await importOriginal<typeof import("parse5")>();
  return { ...actual, parse: vi.fn(actual.parse) };
});

const parse = vi.mocked(parse5.parse);

beforeEach(() => {
  parse.mockClear();
});

it("parses a changed screen again", () => {
  const screen = ensureNativeShaderRuntime(
    "<!DOCTYPE html><html><body><main>Board</main></body></html>",
  );
  const edited = screen.replace("Board", "Roadmap");
  parse.mockClear();

  expect(stripGeneratedShaderRuntimes(edited)).not.toContain(
    NATIVE_SHADER_RUNTIME_SOURCE,
  );
  expect(parse).toHaveBeenCalledTimes(1);
});

it("does not parse a screen that only carries the legacy runtime marker", () => {
  const legacy =
    '<!DOCTYPE html><html><body><script data-agent-native-shader-runtime data-runtime-version="1">1</script></body></html>';
  parse.mockClear();

  const prepared = ensureNativeShaderRuntime(legacy);

  expect(parse).not.toHaveBeenCalled();
  expect(prepared).toContain(NATIVE_SHADER_RUNTIME_SOURCE);
  expect(prepared).toContain(legacy.slice(0, legacy.indexOf("</body>")));
});
