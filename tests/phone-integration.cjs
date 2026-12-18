// Run with node --test tests/phone-integration.cjs after installing web dependencies.
// Real web routes and session header selection, synthetic cookies and RPC results.
// No server, database, hosted authentication, network requests or writes.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ts = require('../web/node_modules/typescript');

function compile(fileName) {
  const source = readFileSync(join(__dirname, '../web/src', fileName), 'utf8');
  const result = ts.transpileModule(source, {
    fileName, reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  assert.deepEqual(result.diagnostics, []);
  return new vm.Script(result.outputText, { filename: fileName });
}

const common = compile('supabase/shared.ts');
const avatars = compile('app/api/avatars/[...path]/route.ts');
const credits = compile('app/go/[kind]/[ref]/route.ts');
const member = '11000000-0000-4000-8000-000000000001';
const ref = '22000000-0000-4000-8000-000000000002';
const item = '33000000-0000-4000-8000-000000000003';
const token = 'test-only_'.repeat(4);
const session = 'f'.repeat(72);
const apiKey = 'sb_publishable_offline_fixture';
const application = 'fashigram';

function fixture(enabled = true) {
  const calls = [], cookieReads = [], unexpected = [];
  let reply;
  function load(script, imports) {
    const exports = {};
    script.runInNewContext({
      exports, Response, URL, URLSearchParams,
      process: { env: { NEXT_PUBLIC_SNAP_ENABLED: enabled ? '1' : '0', FASHIGRAM_PUBLISHABLE_KEY: apiKey } },
      require(name) {
        if (Object.hasOwn(imports, name)) return imports[name];
        throw new Error('Unexpected dependency ' + name);
      },
      fetch() { unexpected.push('fetch'); throw new Error('Network disabled'); },
    });
    return exports;
  }
  const shared = load(common, {
    'server-only': {},
    'next/headers': { cookies: async () => ({
      get(key) { cookieReads.push(key); return { value: session }; },
    }) },
    '@supabase/supabase-js': { createClient: (_url, _key, options) => ({
      async rpc(name, args) {
        calls.push(structuredClone({ name, args, headers: options.global.headers }));
        return reply;
      },
    }) },
  });
  const avatarRoute = load(avatars, { '@/supabase/shared': shared });
  const goRoute = load(credits, { '@/supabase/shared': shared, sharp: () => unexpected.push('sharp') });

  async function request(route, path, params, result, init) {
    calls.length = cookieReads.length = 0;
    reply = result;
    const req = new Request('https://fashigram.com' + path, init);
    const res = await route[req.method](req, { params: Promise.resolve(params) });
    assert.deepEqual(unexpected, []);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
    return res;
  }
  return {
    calls, cookieReads,
    avatar(path, result, init = { headers: { 'X-App-Member': member } }) {
      return request(avatarRoute, '/api/avatars/' + path.join('/'), { path }, result, init);
    },
    go(kind, value, result) {
      return request(goRoute, '/go/' + kind + '/' + value, { kind, ref: value }, result,
        { headers: { 'X-App-Member': member } });
    },
    publicRead(name, args) {
      assert.deepEqual(cookieReads, [], 'public endpoint must not read an owner cookie');
      assert.deepEqual(calls, [{ name, args, headers: { apikey: apiKey } }]);
    },
  };
}

test('direct viewer and profile use separate anonymous permissions, including after withdrawal', async () => {
  const f = fixture();
  const view = { revision: 1, audience: 'portrait', rig: 'original-v1', items: [], hairColor: 'espresso', traits: {} };
  for (const [path, rpc, args] of [
    [['public', ref], 'shared_avatar', { application, ref }],
    [['profile', 'mika'], 'profile_avatar', { application, handle: 'mika' }],
  ]) {
    const ok = await f.avatar(path, { data: view });
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), view);
    f.publicRead(rpc, args);
    for (const [reply, status] of [[{ data: null }, 404], [{ error: { code: 'offline' } }, 503]]) {
      const res = await f.avatar(path, reply);
      assert.equal(res.status, status);
      assert.equal(await res.text(), '');
      f.publicRead(rpc, args);
    }
  }
});

test('owner preview alone uses the member session, mismatched or expired sessions are refused', async () => {
  const f = fixture();
  for (const [reply, status] of [
    [{ data: { name: 'Private appearance' } }, 200],
    [{ error: { code: 'PT409' } }, 409],
    [{ error: { code: 'PT401' } }, 401],
  ]) {
    const res = await f.avatar(['active'], reply);
    assert.equal(res.status, status);
    assert.deepEqual(f.cookieReads, ['__Host-fg']);
    assert.deepEqual(f.calls, [{
      name: 'owner_avatar',
      args: { application, expected: member, read_settings: false, visibility: null, on_profile: null },
      headers: { apikey: apiKey, 'X-Fashigram-Session': session },
    }]);
    if (status !== 200) assert.equal(await res.text(), '');
  }
  const guest = await f.avatar(['active'], null, {});
  assert.equal(guest.status, 401);
  assert.deepEqual(f.calls, []);
});

test('avatar sharing accepts an exact custom-host match and rejects the sibling origin', async () => {
  const f = fixture();
  for (const from of ['https://fashigram.vercel.app', 'https://fashigram.com']) {
    const res = await f.avatar(['sharing'], {data: {saved: true}}, {
      method: 'POST', body: 'on_profile=true', headers: {Origin: from, 'X-App-Member': member},
    });
    const accepted = from === 'https://fashigram.com';
    assert.equal(res.status, accepted ? 200 : 403);
    assert.equal(f.calls.length, accepted ? 1 : 0);
    if (accepted) assert.equal(f.calls[0].args.on_profile, true);
  }
});

test('invalid avatar paths and cross-origin changes do not invoke an RPC', async () => {
  const f = fixture();
  for (const [path, status, init] of [
    [['public', 'invalid'], 404],
    [['profile', 'x'.repeat(97)], 404],
    [['profile', 'mika', 'extra'], 403],
    [['sharing'], 403, { method: 'POST', headers: { Origin: 'https://unrelated.test', 'X-App-Member': member } }],
  ]) {
    assert.equal((await f.avatar(path, null, init)).status, status);
    assert.deepEqual(f.calls, []);
  }
});

test('CoorDex links preserve only approved outfit membership, never owner credentials', async () => {
  const f = fixture();
  for (const [kind, data, path] of [
    ['piece', { id: item, coord: true }, '/item/' + item + '/?snap=' + ref],
    ['piece', { id: item, coord: false }, '/item/' + item + '/'],
    ['coord', { token }, '/coord/' + token + '/'],
  ]) {
    const res = await f.go(kind, ref, { data });
    assert.equal(res.status, 307);
    assert.equal(res.headers.get('Location'), 'https://co-or.de/x' + path);
    assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer');
    assert.equal(await res.text(), '');
    f.publicRead('fg_resolve', { p_kind: kind, p_ref: ref });
  }
});

test('revoked or invalid destinations never redirect or disclose the underlying failure', async () => {
  const f = fixture();
  for (const kind of ['piece', 'coord']) {
    for (const reply of [{ data: null }, { error: { message: 'private' } },
      { data: { id: 'bad-id', token: '../bad-token' } }]) {
      const res = await f.go(kind, ref, reply);
      assert.equal(res.status, 404);
      assert.equal(res.headers.get('Location'), null);
      assert.equal(await res.text(), 'This credit is no longer available.');
      f.publicRead('fg_resolve', { p_kind: kind, p_ref: ref });
    }
  }
});

test('disabled credits, unsupported routes and malformed references skip resolution', async () => {
  for (const [enabled, kind, value] of [
    [false, 'piece', ref], [false, 'coord', ref], [true, 'other', ref],
    [true, 'piece', 'invalid'], [true, 'coord', 'invalid'],
  ]) {
    const f = fixture(enabled);
    const res = await f.go(kind, value, { data: { id: item, token } });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('Location'), null);
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.cookieReads, []);
  }
});
