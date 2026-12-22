/**
 * The Base UI toast manager, registered by `ui/base-ui/toast` when it loads.
 * The app toast adapter reads it here so apps on the default route never
 * bundle Base UI's toast.
 */
export interface BaseUiToastHandle {
  add(options: Record<string, unknown>): string;
  close(id?: string): void;
}

let handle: BaseUiToastHandle | undefined;

export function registerBaseUiToast(next: BaseUiToastHandle): void {
  handle = next;
}

export function getBaseUiToast(): BaseUiToastHandle {
  if (!handle) {
    throw new Error(
      "The Base UI route is on but ui/base-ui/toast never loaded. Import it, or mount its Toaster, at the app root.",
    );
  }
  return handle;
}
