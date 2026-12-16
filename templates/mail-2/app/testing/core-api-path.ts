type CoreApiPath = typeof import("@agent-native/core/client/api-path");

export async function coreApiPathActual(
  importOriginal: <T = CoreApiPath>() => Promise<T>,
): Promise<CoreApiPath> {
  return importOriginal<CoreApiPath>();
}
