// With the isolated app running at 127.0.0.1:3261, set PW_TEST and CHROME_TEST as needed.
// All API and media traffic uses these fixtures. Nothing signs in or posts to a real account.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PW_TEST || 'playwright-core');

const origin = process.env.FASHIGRAM_SNAP_LAB==='1' ? 'http://127.0.0.1:3271' : 'http://127.0.0.1:3261';
const member = { id: 'fd50cf10-36a6-471a-9633-5f7adecc07bd', username: 'member', is_placeholder_username: false };
const postId = '7a60d1e2-3e94-4165-9341-6c57f4d98d44';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const file = name => ({ name, mimeType: 'image/png', buffer: png });
const image = id => ({ url: origin + '/api/preview/' + id, path: member.id + '/' + id + '.png' });

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_TEST, headless: true });
  let release;
  const holdFirstPost = new Promise(resolve => { release = resolve; });
  try {
    const context = await browser.newContext({
      viewport: { width: 320, height: 600 }, isMobile: true, hasTouch: true,
      colorScheme: 'dark', reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const errors = [], attempts = [], uploads = [], puts = [];
    page.on('pageerror', error => errors.push(error.message));
    let session = null;

    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      const path = url.pathname;
      if (path === '/auth/connect' && request.method() === 'POST') return route.fulfill({ status: 204 });
      if (path === '/api/session') {
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(session) });
      }
      if (path === '/api/upload' && request.method() === 'POST') {
        const id = uploads.push(request.postDataJSON());
        return route.fulfill({ json: { ...image(id), signedUrl: origin + '/api/signed/' + id } });
      }
      if (path.startsWith('/api/signed/') && request.method() === 'PUT') {
        const id = Number(path.split('/').at(-1));
        puts.push(id);
        if (!request.postDataBuffer()?.equals(png)) errors.push('Incorrect file in signed PUT');
        return route.fulfill({ status: id === 2 ? 503 : 200 });
      }
      if (path.startsWith('/api/preview/')) return route.fulfill({ contentType: 'image/png', body: png });
      if (path === '/api/posts' && request.method() === 'POST') {
        const attempt = attempts.push(request.postDataJSON());
        if (attempt === 1) await holdFirstPost;
        return attempt < 3 ? route.fulfill({ status: 503 }) : route.fulfill({ json: { id: postId } });
      }
      if (path === '/api/data/posts' && url.searchParams.get('id') === 'eq.' + postId) {
        const payload = attempts.at(-1);
        return route.fulfill({ json: {
          id: postId, user_id: member.id, user: { ...member, avatar_url: image(1).url },
          declared_genre: payload.style, caption: payload.caption, country_name: payload.country,
          created_at: new Date().toISOString(),
          post_images: payload.images.map(({ url }, order_index) => ({ url, order_index })),
        } });
      }
      if (path.endsWith('/credits')) return route.fulfill({ json: { pieces: [], coord: null } });
      if (path.startsWith('/api/')) return route.fulfill({ json: [] });
      if (request.method() !== 'GET' || /^\/auth\/(connect|finish|dressing-room)/.test(path)) return route.abort();
      return route.continue();
    });

    const picker = page.locator('input[type="file"]');
    const button = name => page.getByRole('button', { name, exact: true });
    const openCreate = () => page.goto(origin + '/create', { waitUntil: 'domcontentloaded' });
    await openCreate();
    const signIn = page.getByRole('button', { name: 'Sign in to post' });
    await signIn.waitFor();
    assert.equal(await picker.count(), 0);
    assert.equal(await page.locator('main form').getAttribute('action'), '/auth/connect?next=/create');
    const start = page.waitForResponse(origin + '/auth/connect?next=/create');
    await signIn.click();
    assert.equal((await start).request().method(), 'POST');
    assert.equal(uploads.length, 0);

    session = { ...member, is_placeholder_username: true };
    await openCreate();
    await page.waitForURL(origin + '/auth/setup?next=/create');
    assert.equal(await picker.count(), 0);
    session = member;
    await openCreate();
    await picker.waitFor();
    await picker.setInputFiles({ ...file('video.mp4'), mimeType: 'video/mp4' });
    await page.getByText('Choose a JPEG, PNG, WebP or GIF.').waitFor();
    assert.equal(uploads.length, 0);
    await button('Remove photo 1').click();

    await picker.setInputFiles(['a.png', 'b.png', 'c.png', 'd.png'].map(file));
    await page.getByText(/Extra files were skipped/).waitFor();
    const retryUpload = button('Retry photo 2');
    await retryUpload.waitFor();
    const style = page.locator('#post-style');
    await style.fill('Lolita');
    assert.ok(await button('Post').isDisabled());
    if (process.env.P0_SHOTS) await page.screenshot({ path: require('node:path').join(process.env.P0_SHOTS, 'upload-retry.png') });
    await retryUpload.click();
    await page.getByAltText('Photo 2', { exact: true }).waitFor();
    assert.deepEqual(puts, [1, 2, 3, 4]);
    assert.deepEqual(uploads, Array(4).fill({ type: 'image/png' }));
    assert.equal(await picker.count(), 0);
    assert.equal(await page.locator('main ol li').count(), 3);
    await style.fill('unsupported-style');
    assert.ok(await button('Post').isDisabled());
    await style.fill('lolita');
    const caption = page.locator('#caption');
    await caption.fill('First draft');
    assert.equal(await page.locator('#country').inputValue(), '');
    await page.locator('#country').selectOption('JP');

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const post = button('Post');
    const bounds = await post.boundingBox();
    const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
    assert.ok(bounds && nav && bounds.y > 0 && bounds.y + bounds.height <= nav.y, 'Post clears the mobile nav');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal scrolling');

    // Two submit events in one task exercise the synchronous lock before React disables the button.
    await post.evaluate(node => { node.form.requestSubmit(); node.form.requestSubmit(); });
    await button('Posting…').waitFor();
    assert.ok(await button('Posting…').isDisabled());
    assert.ok(await caption.isDisabled());
    assert.ok(await button('Remove photo 1').isDisabled());
    release();
    const retryPost = button('Retry post');
    await retryPost.waitFor();
    await page.waitForFunction(() => document.activeElement?.textContent === 'Retry post');
    const retryBounds = await retryPost.boundingBox();
    assert.ok(retryBounds.y + retryBounds.height < nav.y - 8, 'Error and retry remain clear of the raised Create button');
    if (process.env.P0_SHOTS) await page.screenshot({ path: require('node:path').join(process.env.P0_SHOTS, 'publish-retry.png') });

    assert.equal(attempts.length, 1);
    assert.match(attempts[0].key, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    assert.deepEqual(attempts[0].images, [image(1), image(4), image(3)]);
    assert.equal(attempts[0].style, 'Lolita');
    assert.equal(attempts[0].country, 'Japan');
    assert.equal(await caption.inputValue(), 'First draft');
    assert.equal(await page.locator('#country').inputValue(), 'JP');
    assert.equal(await style.inputValue(), 'lolita');

    const retryDone = page.waitForResponse(response => response.url() === origin + '/api/posts');
    await retryPost.click();
    await retryDone;
    await retryPost.waitFor();
    assert.deepEqual(attempts[1], attempts[0], 'Unchanged retry reuses the original key and content');
    await caption.fill('Edited draft');
    await button('Post').click();
    await page.waitForURL(origin + '/' + member.username + '/post/' + postId);
    await page.getByText(/Edited draft/).waitFor();
    assert.equal(attempts.length, 3);
    assert.notEqual(attempts[2].key, attempts[1].key, 'Edited content gets a new key');
    assert.deepEqual(puts, [1, 2, 3, 4], 'Retries never re-upload successful photos');
    assert.deepEqual(errors, []);
    console.log('PASS Create guest gate, setup, photo validation and retry, ordering, mobile nav, submit lock, stable retry and redirect');
  } finally {
    release();
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
