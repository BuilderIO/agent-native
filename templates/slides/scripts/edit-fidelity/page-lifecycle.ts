import {
  isPlaywrightTargetTransportFailure,
  shouldUseFreshBrowserPageForCleanup,
} from "./run-outcomes.ts";

export const AUTHORING_PARITY_PAGE_RECYCLE_INTERVAL = 4;

export interface RecyclablePage {
  close(): Promise<void>;
  goto(
    url: string,
    options?: { waitUntil?: "domcontentloaded"; timeout?: number },
  ): Promise<unknown>;
  isClosed?: () => boolean;
}

export async function closePageBestEffort(
  page: Pick<RecyclablePage, "close" | "isClosed"> | null,
): Promise<void> {
  if (!page || page.isClosed?.()) return;
  try {
    await page.close();
  } catch (error) {
    if (isPlaywrightTargetTransportFailure(error) || page.isClosed?.()) return;
    throw error;
  }
}

export async function recyclePage<P extends RecyclablePage>(
  current: P | null,
  createPage: () => Promise<P>,
): Promise<P> {
  await closePageBestEffort(current);
  return createPage();
}

export async function cleanupDeckWithPageRecovery<P extends RecyclablePage>(
  page: P | null,
  createPage: () => Promise<P>,
  base: string,
  deleteDeck: (targetPage: P) => Promise<unknown>,
): Promise<void> {
  let primaryError: unknown = null;
  const pageClosed = !page || Boolean(page.isClosed?.());
  if (page && !pageClosed) {
    try {
      await deleteDeck(page);
      return;
    } catch (error) {
      if (
        !shouldUseFreshBrowserPageForCleanup(error, Boolean(page.isClosed?.()))
      ) {
        throw error;
      }
      primaryError = error;
    }
  }
  const recoveryPage = await createPage();
  try {
    await recoveryPage.goto(`${base}/home`, { waitUntil: "domcontentloaded" });
    await deleteDeck(recoveryPage);
  } catch (recoveryError) {
    if (primaryError) {
      throw new Error(
        `${String(primaryError)} (fresh-page cleanup retry failed: ${String(recoveryError)})`,
      );
    }
    throw recoveryError;
  } finally {
    await closePageBestEffort(recoveryPage);
  }
}
