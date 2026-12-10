import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { App } from "./src/App";

/** Render the real empty chat at build time, with no API requests or saved messages. */
export function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false } } });
  try { return renderToString(<QueryClientProvider client={client}><App /></QueryClientProvider>); }
  finally { client.clear(); }
}
