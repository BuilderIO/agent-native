import DOMPurify from "dompurify";
import {
  useEffect,
  useRef,
  useCallback,
  useState,
  lazy,
  Suspense,
} from "react";

import { Skeleton } from "@/components/ui/skeleton";

import { useExcalidrawAppSelection } from "./excalidraw-app-selection";

const Excalidraw = lazy(async () => {
  await import("@excalidraw/excalidraw/index.css");
  const mod = await import("@excalidraw/excalidraw");
  return { default: mod.Excalidraw };
});

export interface ExcalidrawData {
  elements: any[];
  appState?: Record<string, any>;
  files?: Record<string, any>;
}

interface ExcalidrawSlideProps {
  initialData?: string;
  onChange?: (data: string) => void;
  readOnly?: boolean;
  /** Deck and slide this canvas belongs to; scope its host selection. */
  deckId?: string;
  slideId?: string;
}

export function parseExcalidrawData(json?: string): ExcalidrawData | null {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function ExcalidrawSlide({
  initialData,
  onChange,
  readOnly = false,
  deckId,
  slideId,
}: ExcalidrawSlideProps) {
  const excalidrawRef = useRef<any>(null);
  const [mounted, setMounted] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSerializedRef = useRef<string>(initialData || "");

  const parsed = parseExcalidrawData(initialData);

  const reportSelection = useExcalidrawAppSelection({
    deckId,
    slideId,
    active: !readOnly,
  });

  const handleChange = useCallback(
    (elements: readonly any[], appState: any, files: any) => {
      if (readOnly) return;
      reportSelection(elements, appState?.selectedElementIds);
      if (!onChange) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        const data: ExcalidrawData = {
          elements: elements.filter((el: any) => !el.isDeleted),
          appState: {
            viewBackgroundColor: appState.viewBackgroundColor,
            gridSize: appState.gridSize,
          },
          files: files || {},
        };
        const serialized = JSON.stringify(data);
        if (serialized !== lastSerializedRef.current) {
          lastSerializedRef.current = serialized;
          onChange(serialized);
        }
      }, 500);
    },
    [onChange, readOnly, reportSelection],
  );

  useEffect(() => {
    setMounted(true);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  if (!mounted) {
    return <Skeleton className="w-full h-full bg-accent" />;
  }

  return (
    <div className="w-full h-full" style={{ minHeight: 200 }}>
      <Suspense fallback={<Skeleton className="w-full h-full bg-accent" />}>
        <Excalidraw
          excalidrawAPI={(api: any) => {
            excalidrawRef.current = api;
          }}
          initialData={{
            elements: parsed?.elements || [],
            appState: {
              theme: "dark",
              viewBackgroundColor: "transparent",
              ...(parsed?.appState || {}),
            },
            files: parsed?.files,
          }}
          onChange={handleChange}
          viewModeEnabled={readOnly}
          zenModeEnabled={readOnly}
          UIOptions={{
            canvasActions: readOnly
              ? {
                  changeViewBackgroundColor: false,
                  export: false,
                  loadScene: false,
                  saveToActiveFile: false,
                  toggleTheme: false,
                }
              : {},
          }}
        />
      </Suspense>
    </div>
  );
}

export function ExcalidrawThumbnail({ data }: { data: string }) {
  const [svg, setSvg] = useState<string>("");
  const [renderState, setRenderState] = useState<"pending" | "ready" | "error">(
    "pending",
  );

  useEffect(() => {
    let cancelled = false;
    setSvg("");
    setRenderState("pending");
    const parsed = parseExcalidrawData(data);
    if (!parsed?.elements?.length) {
      setRenderState("error");
      return () => {
        cancelled = true;
      };
    }

    void import("@excalidraw/excalidraw")
      .then(async (mod) => {
        const svgEl = await mod.exportToSvg({
          elements: parsed.elements,
          appState: {
            theme: "dark",
            viewBackgroundColor: "transparent",
            exportWithDarkMode: true,
            ...(parsed.appState || {}),
          },
          files: parsed.files || {},
        });
        const sanitized = DOMPurify.sanitize(svgEl.outerHTML, {
          USE_PROFILES: { svg: true, svgFilters: true },
        });
        if (cancelled) return;
        setSvg(sanitized);
        setRenderState("ready");
      })
      .catch(() => {
        if (!cancelled) setRenderState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [data]);

  if (renderState === "pending") {
    return <div data-excalidraw-renderer="pending" />;
  }
  if (renderState === "error") {
    return <div data-excalidraw-renderer="error" aria-hidden="true" />;
  }

  return (
    <div
      data-excalidraw-renderer="ready"
      className="w-full h-full flex items-center justify-center [&_svg]:max-w-full [&_svg]:max-h-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
