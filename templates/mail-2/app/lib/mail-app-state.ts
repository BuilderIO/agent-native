import {
  writeClientAppState,
  type ClientAppStateWriteOptions,
} from "@agent-native/core/client/hooks";

import { TAB_ID } from "./tab-id";

export function writeMailAppState<T>(
  key: string,
  value: T,
  options: ClientAppStateWriteOptions = {},
): Promise<[T, T]> {
  return Promise.all([
    writeClientAppState(`${key}:${TAB_ID}`, value, options),
    writeClientAppState(key, value, options),
  ]);
}
