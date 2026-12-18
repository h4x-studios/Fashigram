// Start the Fashigram SNAP lab on 3271. Start Coordex on 3272 with a dummy
// anon key and NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3274. No hosted data.
const { chromium } = require(process.env.PW_TEST || 'playwright-core');
const { createServer } = require('node:http');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const app = 'http://127.0.0.1:3271';
const identity = 'http://localhost:3272';
const member = { id: '01000000-0000-4000-8000-000000000001', email: 'user@example.invalid' };
const profile = '02000000-0000-4000-8000-000000000001';
const code = 'b'.repeat(72), token = 'c'.repeat(72);
let challenge, approvals = 0, passwords = 0;

function fixture(req, res) {
  const path = new URL(req.url, app).pathname;
  const json = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type':'application/json' });
    res.end(JSON.stringify(data));
  };
  let raw = '';
  req.on('data', part => { raw += part; });
  req.on('end', () => {
    const body = raw ? JSON.parse(raw) : {};
    if (path === '/auth/v1/token') {
      passwords++;
      if (body.password !== 'offline-only') return json({message:'Invalid credentials'}, 400);
      return json({ user:member, access_token:'fixture-only', refresh_token:'local-only', token_type:'bearer', expires_in:3600 });
    }
    if (path === '/auth/v1/user') return json(member);
    if (path === '/rest/v1/rpc/fg_approve') {
      assert.equal(req.headers.authorization, 'Bearer fixture-only');
      assert.equal(body.expected_user, member.id);
      challenge = body.challenge;
      approvals++;
      return json(code);
    }
    if (path === '/rest/v1/rpc/fg_exchange') {
      assert.equal(body.code, code);
      assert.equal(createHash('sha256').update(body.verifier).digest('hex'), challenge);
      challenge = null;
      return json(token);
    }
    if (path === '/rest/v1/rpc/fg_id') return json(req.headers['x-fashigram-session'] === token ? profile : null);
    if (path === '/rest/v1/fg_users') return json([{ username:'tester' }]);
    if (path === '/rest/v1/fg_posts') return json([]);
    return json(null, 404);
  });
}

async function run() {
  const servers = [createServer(fixture), createServer(fixture)];
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_TEST });
  try {
    await Promise.all(servers.map((server,i) => new Promise((resolve,reject) => {
      server.once('error', reject);
      server.listen(3273 + i, '127.0.0.1', resolve);
    })));
    const page = await browser.newPage({viewport: { width:390, height:844 }});
    page.setDefaultTimeout(20000);
    const unexpected = [];
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (![app,identity].includes(url.origin) || url.pathname.includes('/auth/sign-in')) {
        unexpected.push(url.pathname);
        return route.abort();
      }
      // Only the loopback copy of the handler sees this simulated production
      // origin. Translate its two fixed response locations back to loopback.
      if (url.origin === identity && url.pathname === '/x/auth/fashigram/approve/') {
        assert.equal(request.headers().origin, identity);
        const response = await route.fetch({headers:{...request.headers(),origin:'https://co-or.de'},maxRedirects:0});
        assert.equal(response.status(),303);
        const headers = response.headers(), to = new URL(headers.location);
        assert.ok(['https://co-or.de','https://fashigram.vercel.app'].includes(to.origin));
        headers.location = (to.origin === 'https://co-or.de' ? identity : app) + to.pathname + to.search;
        return route.fulfill({response,headers});
      }
      return route.continue();
    });
    const button = name => page.getByRole('button',{name,exact:true});
    await page.goto(app + '/create');
    await button('Sign in to post').click();
    for (const password of ['wrong','offline-only']) {
      await page.getByLabel('Email').fill(member.email);
      await page.getByLabel('Password').fill(password);
      await button('Sign in to Fashigram').click();
      if (password === 'wrong') {
        await page.getByText(/Unable to sign in/).waitFor();
        assert.equal(approvals,0);
      }
    }
    await page.waitForURL(app + '/create');
    await page.locator('input[type=file]').waitFor({state:'attached'});
    assert.equal(approvals,1);
    await page.context().clearCookies({name:'__Host-fg'});
    await page.goto(app + '/');
    await button('Profile').click();
    await button('Continue to Fashigram').waitFor();
    assert.equal(await page.locator('input[type=password]').count(),0);
    await button('Continue to Fashigram').click();
    await page.waitForURL(app + '/');
    await page.getByRole('link',{name:'Profile', exact:true}).waitFor();
    assert.equal(approvals,2);
    assert.equal(passwords,2);
    assert.deepEqual(unexpected,[]);
    assert.equal(challenge,null);
    console.log('PASS single Fashigram screen, failed password retry, Create return and shared-session reuse');
  } finally {
    await browser.close();
    servers.forEach(server => { server.close(); server.closeAllConnections(); });
  }
}

run().catch(error => { console.error(error); process.exitCode=1; });
