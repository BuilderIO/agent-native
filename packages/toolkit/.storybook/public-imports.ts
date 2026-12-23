import portable from "../../design-system-react/package.json" with { type: "json" };

export const standalonePackage = {
  name: portable.name,
  version: portable.version,
  peerDependencies: {
    ...portable.peerDependencies,
    "@agent-native/design-system": "^" + portable.version,
  },
  stylesheet: "@agent-native/design-system/editor.css",
  status: "preview",
};

export function standaloneImports(text: string): string {
  return text.replace(
    /@agent-native\/toolkit\/ui\/base-ui\/([\w-]+)/g,
    (path, file: string) =>
      Object.hasOwn(portable.exports, "./" + file)
        ? portable.name + "/" + file
        : path,
  );
}
