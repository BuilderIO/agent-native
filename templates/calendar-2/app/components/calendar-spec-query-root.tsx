import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";

export function createQueryRoot(host: Element | DocumentFragment) {
  const root = createRoot(host);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    render: (node: ReactNode) =>
      root.render(
        <QueryClientProvider client={client}>{node}</QueryClientProvider>,
      ),
    unmount: () => {
      root.unmount();
      client.clear();
    },
  };
}
