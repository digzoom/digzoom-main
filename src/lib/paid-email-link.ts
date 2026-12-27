// This module is the only static dependency of the bootstrap entry.
// Keep the paid email bearer in module memory, never in persistent browser storage.
type EmailVisit = Readonly<{ orderId: string; token: string | null }>;
type BrowserPort = {
  location: { pathname: string; search: string; hash: string };
  history: { state: unknown; replaceState(state: unknown, unused: string, url: string): void };
};
let initialVisit: { path: string; search: string; value: EmailVisit } | null = null;

export function capturePaidEmailLink(browser: BrowserPort): EmailVisit | null {
  const { pathname, search, hash } = browser.location;
  if (pathname !== "/thank-you" && pathname !== "/thank-you/") return null;
  const fragment = new URLSearchParams(hash.slice(1));
  if (!fragment.has("delivery_token")) return null;
  const tokens = fragment.getAll("delivery_token");
  const ids = new URLSearchParams(search).getAll("order_id");
  const orderId = ids.length === 1 && ids[0].length >= 6 && ids[0].length <= 200 ? ids[0] : "";
  const token = orderId && tokens.length === 1 && /^[0-9a-f]{64}$/i.test(tokens[0]) ? tokens[0] : null;
  // Sanitize even invalid/duplicate values. If history replacement fails,
  // throw before the app/telemetry loads; never persist or log the token.
  browser.history.replaceState(browser.history.state, "", pathname + search);
  const value = Object.freeze({ orderId, token });
  initialVisit = { path: pathname, search, value };
  return value;
}

export function getInitialPaidEmailLink(location: BrowserPort["location"]): EmailVisit | null {
  return initialVisit && initialVisit.path === location.pathname && initialVisit.search === location.search
    ? initialVisit.value : null;
}

export function isPrivatePaidEmailVisit(): boolean {
  return initialVisit !== null;
}
