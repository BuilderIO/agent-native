import type {
  ThreadSummaryAgentKitRunner,
  ThreadSummaryRunHandle,
  ThreadSummaryRunInput,
} from "./thread-summary-agentkit";
import { ThreadSummaryAgentKitError } from "./thread-summary-error";

/**
 * Resolve the real AgentKit runner only when a summary run is explicitly
 * requested. The controller must not import the adapter statically: doing so
 * loads the model runtime before any summary exists. `load` is injected so the dynamic import stays out of the light
 * modules and tests can drive each pending, failure, and disposal path.
 */
export interface LazyThreadSummaryRunnerOptions {
  load: () => Promise<ThreadSummaryAgentKitRunner>;
}

export interface LazyThreadSummaryRunHandle extends ThreadSummaryRunHandle {}

interface ThreadSummaryResult {
  preview: string;
  summary: string;
}

/** One run whose model client may not exist because its module is pending. */
interface PendingRun {
  disposed: boolean;
  input: ThreadSummaryRunInput | null;
  underlying: ThreadSummaryRunHandle | null;
  completed: boolean;
  disposePromise: Promise<void> | null;
}

/**
 * Wrap an injected `load` so the returned runner is synchronous to call but
 * defers resolving the real adapter until `run`. A dispose while the module is
 * pending settles `completion` with the fixed body-free error immediately,
 * never instantiates a client after the module lands, and drops the request
 * input. Late module/run results and rejections are ignored, and the
 * underlying handle is disposed at most once across dispose and completion.
 */
export function createLazyThreadSummaryAgentKitRunner(
  options: LazyThreadSummaryRunnerOptions,
): ThreadSummaryAgentKitRunner {
  return {
    run(input: ThreadSummaryRunInput): LazyThreadSummaryRunHandle {
      const run: PendingRun = {
        disposed: false,
        input: {
          actionScope: {
            kind: input.actionScope.kind,
            requestId: input.actionScope.requestId,
          },
          browserTabId: input.browserTabId,
          threadId: input.threadId,
        },
        underlying: null,
        completed: false,
        disposePromise: null,
      };

      let resolveCompletion!: (value: ThreadSummaryResult) => void;
      let rejectCompletion!: (error: ThreadSummaryAgentKitError) => void;
      const completion = new Promise<ThreadSummaryResult>((resolve, reject) => {
        resolveCompletion = resolve;
        rejectCompletion = reject;
      });
      // A caller that has already moved on may never await `completion`; keep a
      // rejection from surfacing as an unhandled promise without changing what
      // an awaiting caller observes.
      void completion.catch(() => undefined);

      const fail = (): void => {
        if (run.completed) return;
        run.completed = true;
        rejectCompletion(new ThreadSummaryAgentKitError());
      };

      const disposeUnderlying = (
        handle: ThreadSummaryRunHandle,
      ): Promise<void> => {
        run.underlying = null;
        return Promise.resolve()
          .then(() => handle.dispose())
          .catch(() => undefined);
      };

      const dispose = (): Promise<void> => {
        if (run.disposePromise) return run.disposePromise;
        run.disposed = true;
        run.input = null;
        const handle = run.underlying;
        fail();
        run.disposePromise = handle
          ? disposeUnderlying(handle)
          : Promise.resolve();
        return run.disposePromise;
      };

      void (async () => {
        let runner: ThreadSummaryAgentKitRunner;
        try {
          runner = await options.load();
        } catch {
          fail();
          return;
        }
        // Cancelled while the module was pending: never instantiate the client
        // and never touch the request input again.
        if (run.disposed || run.input === null) return;
        const pendingInput = run.input;
        run.input = null;
        let handle: ThreadSummaryRunHandle;
        try {
          handle = runner.run(pendingInput);
        } catch {
          fail();
          return;
        }
        if (run.disposed) {
          await disposeUnderlying(handle);
          return;
        }
        run.underlying = handle;
        try {
          const result = await handle.completion;
          if (run.disposed || run.completed) return;
          run.completed = true;
          resolveCompletion(result);
        } catch {
          if (run.disposed || run.completed) return;
          fail();
        }
      })();

      return { completion, dispose };
    },
  };
}
