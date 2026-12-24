import { ROUTE_CHUNK_RECOVERY_BOOTSTRAP_SCRIPT } from "../shared/route-chunk-recovery-bootstrap.js";

const HEAD_OPEN_PATTERN = /<head\b[^>]*>/i;

export const CHUNK_RECOVERY_BOOTSTRAP_TAG = `<script data-agent-native-chunk-recovery-bootstrap>${ROUTE_CHUNK_RECOVERY_BOOTSTRAP_SCRIPT}</script>`;

// Inline scripts placed first in <head> run before any stylesheet or module
// preload is requested; anywhere after a stylesheet they wait for it to load.
export function installEarlyHeadScripts(
  body: ReadableStream<Uint8Array>,
  tags: string,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let pending = "";
  let injected = false;

  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        pending += decoder.decode(chunk, { stream: true });

        if (!injected) {
          const headOpenMatch = HEAD_OPEN_PATTERN.exec(pending);
          if (!headOpenMatch || headOpenMatch.index === undefined) return;

          const headEnd = headOpenMatch.index + headOpenMatch[0].length;
          controller.enqueue(encoder.encode(pending.slice(0, headEnd) + tags));
          pending = pending.slice(headEnd);
          injected = true;
        }

        if (pending) {
          controller.enqueue(encoder.encode(pending));
          pending = "";
        }
      },
      flush(controller) {
        pending += decoder.decode();

        if (!injected) {
          const headOpenMatch = HEAD_OPEN_PATTERN.exec(pending);
          if (headOpenMatch && headOpenMatch.index !== undefined) {
            const headEnd = headOpenMatch.index + headOpenMatch[0].length;
            controller.enqueue(
              encoder.encode(pending.slice(0, headEnd) + tags),
            );
            pending = pending.slice(headEnd);
            injected = true;
          }
        }

        if (pending) controller.enqueue(encoder.encode(pending));
      },
    }),
  );
}
