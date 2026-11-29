import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  access: vi.fn(),
  db: vi.fn(),
  readLive: vi.fn(),
}));
vi.mock("@agent-native/core/sharing", () => ({ resolveAccess: mock.access }));
vi.mock("../server/db/index.js", () => ({
  getDb: mock.db,
  schema: { designFiles: { id: {}, designId: {} } },
}));
vi.mock("../server/source-workspace.js", () => ({
  readLiveSourceFile: mock.readLive,
}));

import action from "./inspect-root-css-variable.js";

const input = {
  designId: "private-fixture",
  fileId: "fixture-file",
  property: "--ink",
};
const file = {
  id: input.fileId,
  designId: input.designId,
  filename: "index.html",
  fileType: "html",
  content: "<style>:root{--ink:stored}</style>",
};
function files(rows: unknown[]) {
  mock.db.mockReturnValue({
    select: () => ({
      from: () => ({ where: () => ({ limit: () => Promise.resolve(rows) }) }),
    }),
  });
}
describe("inspect-root-css-variable", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  it("returns declaration offsets from the current collaborative file and its revision", async () => {
    mock.access.mockResolvedValue({ role: "viewer", resource: { data: "{}" } });
    files([file]);
    const content =
      "<!--offset 🌐--><style>@media(max-width:600px){:root{--ink:live}}</style>";
    mock.readLive.mockResolvedValue({
      content,
      versionHash: "current-revision",
    });
    const result = await action.run(input);
    expect(mock.access).toHaveBeenCalledWith("design", input.designId);
    expect(mock.readLive).toHaveBeenCalledWith(file);
    expect(result).toMatchObject({
      fileId: input.fileId,
      property: input.property,
      versionHash: "current-revision",
      declarations: [{ authoredValue: "live", media: ["(max-width:600px)"] }],
    });
    const [d] = result.declarations;
    expect(content.slice(d.valueRange.start, d.valueRange.end)).toBe("live");
  });
  it("preserves an authorization refusal before reading the file", async () => {
    mock.access.mockResolvedValue(null);
    await expect(action.run(input)).rejects.toMatchObject({
      statusCode: 404,
      errorCode: "not_found",
    });
    expect(mock.db).not.toHaveBeenCalled();
  });
  it.each([
    { sourceType: "fusion" },
    { boardFileId: input.fileId },
    { screenMetadata: { [input.fileId]: { sourceType: "localhost" } } },
  ])(
    "refuses board and linked source during scope resolution",
    async (data) => {
      mock.access.mockResolvedValue({
        role: "owner",
        resource: { data: JSON.stringify(data) },
      });
      await expect(action.run(input)).rejects.toMatchObject({
        statusCode: 422,
        errorCode: "unsupported_css_source",
      });
      expect(mock.db).not.toHaveBeenCalled();
    },
  );
  it("distinguishes a missing file from a stylesheet without matching declarations", async () => {
    mock.access.mockResolvedValue({ role: "viewer", resource: { data: "{}" } });
    files([]);
    await expect(action.run(input)).rejects.toMatchObject({ statusCode: 404 });
    expect(mock.readLive).not.toHaveBeenCalled();
    files([file]);
    mock.readLive.mockResolvedValue({
      content: "<p>No CSS here</p>",
      versionHash: "empty-revision",
    });
    await expect(action.run(input)).resolves.toMatchObject({
      declarations: [],
      truncated: false,
      versionHash: "empty-revision",
    });
  });
  it.each([
    { filename: "__board__.html", fileType: "html" },
    { filename: "theme.css", fileType: "css" },
  ])(
    "refuses a file outside the supported HTML screen format",
    async (metadata) => {
      mock.access.mockResolvedValue({ resource: { data: "{}" } });
      files([{ ...file, ...metadata }]);
      await expect(action.run(input)).rejects.toMatchObject({
        statusCode: 422,
        errorCode: "unsupported_css_source",
      });
      expect(mock.readLive).not.toHaveBeenCalled();
    },
  );
  it("distinguishes unreadable source metadata from inline mode", async () => {
    mock.access.mockResolvedValue({ resource: { data: "{" } });
    await expect(action.run(input)).rejects.toMatchObject({
      statusCode: 422,
      errorCode: "invalid_design_source",
    });
    expect(mock.db).not.toHaveBeenCalled();
  });
  it("propagates a failure to read the live revision", async () => {
    mock.access.mockResolvedValue({ role: "viewer", resource: { data: "{}" } });
    files([file]);
    mock.readLive.mockRejectedValue(new Error("live read failed"));
    await expect(action.run(input)).rejects.toThrow("live read failed");
  });
});
