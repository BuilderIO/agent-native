export function createMemorySettings() {
  const rows = new Map<string, Record<string, unknown>>();
  return {
    rows,
    getSetting: async (key: string) => rows.get(key) ?? null,
    mutateSetting: async (
      key: string,
      updater: (
        current: Record<string, unknown> | null,
      ) => Record<string, unknown> | Promise<Record<string, unknown>>,
    ) => {
      const next = await updater(rows.get(key) ?? null);
      rows.set(key, next);
      return next;
    },
    deleteSetting: async (key: string) => rows.delete(key),
    listSettingsByPrefix: async (prefix: string) =>
      [...rows]
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => ({ key, value })),
  };
}
