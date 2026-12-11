import { useEffect, useRef, useState } from "react";

import "./home-backdrop.css";
import { startMeshBackdrop } from "./home-mesh-backdrop";

export function HomeShaderBackdrop() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    let disposed = false;
    let dispose: (() => void) | null = null;
    const start = () => {
      startMeshBackdrop(host, canvas)
        .then((stop) => {
          if (disposed) {
            stop?.();
            return;
          }
          dispose = stop;
          setLive(stop !== null);
        })
        .catch((error: unknown) => {
          console.warn("Home backdrop shader unavailable", error);
        });
    };
    const handle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(start, { timeout: 1500 })
        : window.setTimeout(start, 300);
    return () => {
      disposed = true;
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(handle);
      } else {
        window.clearTimeout(handle);
      }
      dispose?.();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="design-home-backdrop"
      data-live={live ? "" : undefined}
    >
      <canvas ref={canvasRef} className="design-home-backdrop-canvas" />
    </div>
  );
}
