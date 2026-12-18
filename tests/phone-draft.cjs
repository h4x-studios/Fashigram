// Run against the isolated production-mode build, with the same environment as p0-create.cjs.
// All data, sessions, image transfers and publish responses are local synthetic fixtures.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PW_TEST || 'playwright-core');
const creditsEnabled = process.env.FASHIGRAM_SNAP_LAB === '1';
const origin = creditsEnabled ? 'http://127.0.0.1:3271' : 'http://127.0.0.1:3261';
const member = { id: 'fd50cf10-36a6-471a-9633-5f7adecc07bd', username: 'test_member', is_placeholder_username: false };
const other = { ...member, id: '5a5440f8-14b2-4a4d-96f8-439786f22124', username: 'other' };
const postId = '18c108aa-c2cc-48eb-8e0b-bf25ba930b6c';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const file = name => ({ name, mimeType: 'image/png', buffer: png });

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_TEST, headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      reducedMotion: 'reduce', serviceWorkers: 'block'
    });
    page.setDefaultTimeout(7000);
    const errors = [], attempts = [], transfers = [];
    let session = member, uploads = 0;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url()), path = url.pathname;
      if (url.origin !== origin) return route.abort();
      if (path === '/api/session') {
        if (req.method() === 'POST') session = null;
        return route.fulfill({ contentType:'application/json', body:JSON.stringify(session) });
      }
      if (path === '/api/upload') {
        const id = ++uploads;
        return route.fulfill({ json: {
          path: member.id + '/' + id + '.png', url: origin + '/api/preview/' + id,
          signedUrl: origin + '/api/signed/' + id + '?token=never-store'
        } });
      }
      if (path.startsWith('/api/signed/')) {
        const id = Number(path.split('/').at(-1));
        transfers.push(id);
        return route.fulfill({ status: id === 2 ? 503 : 200 });
      }
      if (path.startsWith('/api/preview/')) return route.fulfill({ contentType: 'image/png', body: png });
      if (path === '/api/credits/picker') return route.fulfill({ json: [
        { ref:'a'.repeat(64), name:'Star bag', category:'Bag', kind:'item', image:false }
      ] });
      if (path === '/api/posts' && req.method() === 'POST') {
        attempts.push(req.postDataJSON());
        return attempts.length === 1 ? route.fulfill({ status:503 }) : route.fulfill({ json:{id:postId} });
      }
      if (path.endsWith('/credits')) return route.fulfill({ json: { pieces: [], coord: null } });
      if (path === '/api/data/posts') return route.fulfill({ json: {
        id: postId, user_id: member.id, user: {username: member.username},
        created_at: new Date().toISOString(), declared_genre: 'Lolita',
        post_images: [{url: origin + '/api/preview/3', order_index: 0}]
      } });
      if (path.startsWith('/api/')) return route.fulfill({ json: [] });
      if (req.method() !== 'GET' || path.startsWith('/auth/')) return route.abort();
      return route.continue();
    });

    const button = name => page.getByRole('button', { name, exact:true });
    const img = n => page.getByAltText('Photo ' + n, { exact:true });
    const key = 'fg:create:v1';
    const readDraft = () => page.evaluate(k => sessionStorage.getItem(k), key);
    const waitSaved = () => page.waitForFunction(k => Boolean(sessionStorage.getItem(k)), key);
    const caption = page.locator('#caption');
    const assertReachable = async () => {
      const result = await button('Post').evaluate(el => {
        const r = el.getBoundingClientRect();
        const tabs = document.querySelector('nav[aria-label="Main"]').getBoundingClientRect();
        return r.bottom < tabs.top && r.y > 0 && document.documentElement.scrollWidth <= innerWidth &&
          document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)?.closest('button') === el;
      });
      assert.equal(result, true, 'Post should be clear of bottom navigation');
    };

    await page.goto(origin + '/create');
    await caption.waitFor();
    for (const [width,height] of [[390,844],[360,800],[320,568]]) {
      await page.setViewportSize({width,height});
      await assertReachable();
    }
    const largeText = await page.addStyleTag({content:'html { font-size: 200% !important; }'});
    await assertReachable();
    await largeText.evaluate(n => n.remove());
    await page.setViewportSize({width:390,height:844});
    await page.locator('input[type=file]').setInputFiles(['one.png','two.png','three.png'].map(file));
    await img(3).waitFor();
    await button('Retry photo 2').waitFor();
    await page.fill('#post-style','Lolita');
    await page.selectOption('#substyle','Classic Lolita');
    await page.selectOption('#country','JP');
    await caption.fill('My unfinished look');
    await page.locator('details summary').click();
    await page.locator('details input').nth(1).fill('Midnight dress');
    await page.locator('details summary').click();
    await button('Move photo 3 earlier').click();
    await page.waitForFunction(k => JSON.parse(sessionStorage.getItem(k))?.value.photos[2]?.description === 'Midnight dress', key);
    assert.doesNotMatch(await readDraft(), /never-store|signedUrl|one\.png|two\.png|three\.png|base64/);
    await page.reload();
    await button('Restore draft').click();
    await img(2).waitFor();
    assert.equal(await page.inputValue('#post-style'),'Lolita');
    assert.equal(await page.inputValue('#substyle'),'Classic Lolita');
    assert.equal(await page.inputValue('#country'),'JP');
    assert.equal(await caption.inputValue(),'My unfinished look');
    assert.equal(await page.locator('details input').nth(2).inputValue(),'Midnight dress');
    assert.ok(await button('Post').isDisabled());
    assert.deepEqual(transfers,[1,2,3]);
    await page.getByLabel('Choose photo 3 again').setInputFiles(file('two.png'));
    await img(3).waitFor();
    if (creditsEnabled) {
      await page.getByRole('button',{name:/What I wore.*Add from Coordex/}).click();
      await page.getByRole('checkbox',{name:/Star bag/}).check();
      await button('Pin to photo').click();
      await button('Photo 2').click();
      await button('Position Star bag').click();
      await button('Done').click();
      await button('Review credits').click();
      await button('Use these credits').click();
      await button('Move photo 2 earlier').click();
    }
    await assertReachable();
    assert.equal(attempts.length,0);
    await button('Post').click();
    await button('Retry post').waitFor();
    await page.reload();
    await button('Restore draft').click();
    await button('Retry post').waitFor();
    assert.equal(attempts.length,1);
    await button('Retry post').click();
    await page.waitForURL(origin + '/' + member.username + '/post/' + postId);
    await button('Add to Circle Spotlight').waitFor();
    assert.equal(attempts.length,2);
    assert.deepEqual(attempts[0],attempts[1]);
    if (creditsEnabled) assert.equal(attempts[1].credits.pieces[0].pins[0].photo,0);
    assert.deepEqual(attempts[1].images.map(im=>im.url.split('/').at(-1)), creditsEnabled ? ['3','1','4'] : ['1','3','4']);
    assert.equal(attempts[1].images[2].description,'Midnight dress');
    assert.deepEqual(transfers,[1,2,3,4]);
    assert.equal(await readDraft(),null);

    await page.goto(origin + '/create');
    await caption.fill('Expired checkpoint');
    await waitSaved();
    await page.evaluate(k => {
      const entry = JSON.parse(sessionStorage.getItem(k));
      entry.expiresAt = Date.now() - 1;
      sessionStorage.setItem(k, JSON.stringify(entry));
    }, key);
    await page.reload();
    await caption.waitFor();
    assert.equal(await caption.inputValue(),'');
    assert.equal(await readDraft(),null);
    await caption.fill('Discard me');
    await waitSaved();
    await page.reload();
    await button('Discard draft').click();
    await caption.waitFor();
    assert.equal(await readDraft(),null);
    await caption.fill('Private to this member');
    await waitSaved();
    session = other;
    await page.reload();
    await caption.waitFor();
    assert.equal(await caption.inputValue(),'');
    assert.equal(await readDraft(),null);
    await caption.fill('Clear at sign-out');
    await waitSaved();
    await page.goto(origin + '/');
    await button('Open menu').click();
    await button('Log Out').click();
    await page.waitForFunction(k => sessionStorage.getItem(k) === null, key);
    assert.equal(session,null);
    assert.deepEqual(errors,[]);
    console.log('PASS phone composer, reload and retry, order, private receipt handling, discard, account changes and logout');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
