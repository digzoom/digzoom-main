// Deliberately allow only fixed, non-personal diagnostics. Never redact arbitrary text.
const routes = [
  'home', 'catalog', 'product', 'checkout', 'payment', 'account',
  'auth', 'admin', 'marketing', 'service', 'legal', 'support', 'other',
] as const;
type Route = typeof routes[number];
type ErrorKind = 'window_error' | 'unhandled_rejection';

export function errorRoute(path: string): Route {
  if (path === '/') return 'home';
  if (/^\/(shop|store|freebies|digital-assets)(\/|$)/.test(path)) return 'catalog';
  if (/^\/product(\/|$)/.test(path)) return 'product';
  if (/^\/(cart|checkout|service-checkout)(\/|$)/.test(path)) return 'checkout';
  if (/^\/(thank-you|payment|shared-payment-complete|service-payment-success)(\/|$)/.test(path)) return 'payment';
  if (/^\/(login|signup|register|forgot-password|reset-password|auth)(\/|$)/.test(path)) return 'auth';
  if (/^\/(profile|orders|partner-dashboard)(\/|$)/.test(path)) return 'account';
  if (/^\/admin(\/|$)/.test(path)) return 'admin';
  if (/^\/marketing(\/|$)/.test(path)) return 'marketing';
  if (/^\/(services|plans)(\/|$)/.test(path)) return 'service';
  if (/^\/(privacy|terms|refund|delivery|acceptable-use|trust-security)(\/|$)/.test(path)) return 'legal';
  if (/^\/(contact|about|company|partners)(\/|$)/.test(path)) return 'support';
  return 'other';
}

export function makeClientError(kind: ErrorKind, path: string) {
  return { kind, route: errorRoute(path) };
}

// Server-side allowlisting protects against old or hostile clients too.
export function parseClientError(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const { kind, route } = input as Record<string, unknown>;
  if (kind !== 'window_error' && kind !== 'unhandled_rejection') return null;
  if (typeof route !== 'string' || !routes.includes(route as Route)) return null;
  return { message: kind, source: 'browser', stack: null, page_url: route, user_agent: null };
}
