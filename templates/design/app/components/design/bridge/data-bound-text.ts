export const TEXT_FROM_DATA_ATTRIBUTE = "data-agent-native-text-from-data";

export function textInSource(source: string, text: string): boolean {
  const flat = source.replace(/\s+/g, " ");
  return (
    flat.includes(text) || flat.includes(JSON.stringify(text).slice(1, -1))
  );
}
