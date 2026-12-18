// Offline. Compile the real handlers using web's installed TypeScript and stub every external dependency.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const ts = require('../web/node_modules/typescript');

const origins = ['https://fashigram.com', 'https://fashigram.vercel.app'];
// Execute the same allowlist as the routes with external services disabled.
const policy = {};
const source = fs.readFileSync(path.join(__dirname, '../web/src/supabase/shared.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
});
Function('exports', 'require', 'process', compiled.outputText)(policy, name => {
  assert.ok(['server-only', 'next/headers', '@supabase/supabase-js'].includes(name));
  return {};
}, {env: {VERCEL:'1'}});
const coordex = 'https://identity.test';
const code = 'b'.repeat(72);
const token = 'c'.repeat(72);
let exchange;
let rejectExchange = false;
const server = {
  isTrustedWrite: policy.isTrustedWrite, requestOrigin: policy.requestOrigin, coordex, sessionKey: 'mock-session', cookieOptions: { httpOnly: true }, privateHeaders: {},
  async sharedClient() {
    return {
      async rpc(name, args) {
        assert.equal(name, 'fg_exchange');
        exchange = args;
        return rejectExchange ? { error: 'expired' } : { data: token };
      },
    };
  },
};
const NextResponse = {
  redirect(url, options) {
    return { url: String(url), options, cookies: new Map() };
  },
};

function loadRoute(fileName) {
  const source = fs.readFileSync(path.join(__dirname, '../web/src/app/auth', fileName), 'utf8');
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName, reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  assert.equal(diagnostics.length, 0);
  const out = {};
  const stubs = { 'node:crypto': require('node:crypto'), 'next/server': { NextResponse }, '@/supabase/shared': server };
  Function('exports', 'require', 'fetch', outputText)(out, key => {
    assert.ok(stubs[key], 'Unexpected module: ' + key);
    return stubs[key];
  }, () => assert.fail('Unexpected network call'));
  return out;
}

const { POST } = loadRoute('connect/route.ts');
const { GET } = loadRoute('finish/route.ts');

async function run() {
  for (const to of [...origins, 'https://fashigram.com.evil.test', 'http://fashigram.com', 'https://fashigram.com:8443']) {
    for (const from of [...origins, to, null]) {
      const request = new Request(to+'/auth/connect', {method:'POST', headers:from ? {Origin:from} : {}});
      const allowed = origins.includes(to) && to === from;
      assert.equal(policy.isTrustedWrite(request), allowed);
      if (!allowed) assert.equal((await POST(request)).status,403);
    }
    if (!origins.includes(to)) assert.equal((await GET({url:to+'/auth/finish'})).status,403);
  }
  for (const origin of origins) for (const next of ['/create', '/create?unexpected', 'https://example.invalid', '//example.invalid', '/', '']) {
    const url = origin + '/auth/connect?next=' + encodeURIComponent(next);
    const forbidden = await POST(new Request(url, { method: 'POST', headers: { Origin: coordex } }));
    assert.equal(forbidden.status, 403);

    const start = await POST(new Request(url, { method: 'POST', headers: { Origin: origin } }));
    assert.equal(start.options.status, 303);
    const outbound = new URL(start.url);
    assert.equal(outbound.origin, coordex);
    assert.equal(outbound.searchParams.get('site'), origin === 'https://fashigram.com' ? 'custom' : null);
    assert.equal(outbound.searchParams.has('next'), false);
    const cookie = start.cookies.get('__Host-fg-login');
    const [state, verifier] = cookie.split('.');
    assert.equal(state, outbound.searchParams.get('state'));
    assert.equal(outbound.searchParams.get('challenge'), createHash('sha256').update(verifier).digest('hex'));

    function finish(stateArg, codeArg) {
      const nextUrl = new URL(origin + '/auth/finish');
      nextUrl.search = new URLSearchParams({ state: stateArg, code: codeArg, next: '//example.invalid' });
      return GET({ url: nextUrl.href, nextUrl, cookies: new Map([['__Host-fg-login', { value: cookie }]]) });
    }

    const retry = origin + '/auth/login?retry=1' + (next === '/create' ? '&next=/create' : '');
    exchange = null;
    assert.equal((await finish('wrong', code)).url, retry);
    assert.equal((await finish(state, 'wrong')).url, retry);
    assert.equal(exchange, null);
    rejectExchange = true;
    const failure = await finish(state, code);
    assert.equal(failure.url, retry);
    assert.equal(failure.cookies.has('mock-session'), false);
    rejectExchange = false;
    const done = await finish(state, code);
    assert.deepEqual(exchange, { code, verifier });
    assert.equal(done.url, origin + (next === '/create' ? next : '/'));
    assert.equal(done.cookies.get('__Host-fg-login'), '');
    assert.equal(done.cookies.get('mock-session'), token);
  }
  console.log('PASS both Fashigram origins, custom callback, cross-host denial, challenge, session, exact /create return, malicious redirects, invalid state, code and exchange');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
