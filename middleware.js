// Site password gate (Vercel Routing Middleware). The browser shows a sign-in prompt; any username works.
// The password lives in the Vercel env var SITE_PASSWORD, never in this repo. If it is unset, the site stays locked.
// API, MCP and OAuth paths are not gated, so connectors and server calls keep working.
export const config = {
  matcher: '/((?!api|mcp|oauth|\\.well-known|_next|favicon\\.ico|robots\\.txt).*)',
};

export default function middleware(req) {
  const pass = process.env.SITE_PASSWORD;
  const auth = req.headers.get('authorization') || '';
  if (pass && auth.startsWith('Basic ')) {
    try {
      const decoded = atob(auth.slice(6));
      const given = decoded.slice(decoded.indexOf(':') + 1);
      if (given === pass) return undefined;
    } catch (e) { /* bad header */ }
  }
  return new Response('Password required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Private", charset="UTF-8"', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}
