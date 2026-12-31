// Site password gate (Vercel Routing Middleware). Shows a password-only page (no username).
// The password lives in the Vercel env var SITE_PASSWORD, never in this repo. If it is unset, the site stays locked.
// API, MCP and OAuth paths are not gated, so connectors and server calls keep working.
export const config = {
  matcher: '/((?!api|mcp|oauth|\\.well-known|_next|favicon\\.ico|robots\\.txt).*)',
};

const COOKIE = 'site_gate';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

async function token(pass) {
  const data = new TextEncoder().encode('site-gate:' + pass);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(req, name) {
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}

function page(error) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Password required</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f0f10;color:#eee;font:16px/1.4 system-ui,-apple-system,sans-serif}
form{width:min(320px,90vw);display:grid;gap:12px}h1{font-size:18px;font-weight:600;margin:0 0 4px}
input,button{font:inherit;padding:12px 14px;border-radius:10px;border:1px solid #333}
input{background:#1a1a1c;color:#eee}input:focus{outline:2px solid #6b8cff;border-color:transparent}
button{background:#eee;color:#111;border:0;font-weight:600;cursor:pointer}.err{color:#ff7a7a;font-size:14px;margin:0}
</style></head><body>
<form method="POST"><h1>This site is private</h1>
<input type="password" name="password" placeholder="Password" autocomplete="current-password" autofocus required>
${error ? '<p class="err">Wrong password. Try again.</p>' : ''}
<button type="submit">Enter</button></form></body></html>`;
  return new Response(html, {
    status: 401,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}

export default async function middleware(req) {
  const pass = process.env.SITE_PASSWORD;
  if (!pass) return page(false);
  const expected = await token(pass);

  if (readCookie(req, COOKIE) === expected) return undefined;

  if (req.method === 'POST') {
    let given = '';
    try {
      const form = await req.formData();
      given = String(form.get('password') || '');
    } catch (e) { /* not a form post */ }
    if (given === pass) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: new URL(req.url).pathname + new URL(req.url).search,
          'Set-Cookie': `${COOKIE}=${expected}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store',
        },
      });
    }
    return page(true);
  }

  return page(false);
}
