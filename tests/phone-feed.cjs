// Offline regression test. Uses the same Next.js build and browser setup as p0-home.cjs.
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PW_TEST || 'playwright-core');
const base = process.env.FASHIGRAM_SNAP_LAB === '1' ? 'http://127.0.0.1:3271' : 'http://127.0.0.1:3261';
const posts = Array.from({length: 27}, (_, i) => ({
  id: '01000000-0000-4000-8000-' + String(i).padStart(12, '0'),
  user_id: '02000000-0000-4000-8000-000000000001',
  user: {username: 'collector' + i, avatar_url: '/logo/logo-transparent.png'},
  created_at: new Date(Date.now() - i * 3_600_000).toISOString(),
  declared_genre: i === 0 ? 'Goth' : 'Punk',
  substyle: i === 0 ? 'Romantic Goth' : i === 1 ? 'Pop Punk' : 'Street Punk',
  country_name: i === 2 ? 'France' : 'Japan', caption: 'Sample ' + i,
  post_images: [{url: '/logo/logo-transparent.png', order_index: 0}]
}));
const suggestions = [
  {id: '1', post_id: posts[0].id, genre: 'Punk > Street Punk'},
  {id: '2', post_id: posts[0].id, genre: 'Punk > Street Punk'},
  {id: '3', post_id: posts[1].id, genre: 'Goth > Romantic Goth'},
  {id: '4', post_id: posts[0].id, genre: 'Lolita > Punk Lolita'},
];

async function run() {
  const browser = await chromium.launch({executablePath: process.env.CHROME_TEST, headless: true});
  try {
    const page = await browser.newPage({
      viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url()), path = url.pathname;
      if (url.origin !== base || !['GET', 'HEAD'].includes(request.method())) {
        errors.push('Unexpected external request or mutation');
        return route.abort();
      }
      if (!path.startsWith('/api/')) return route.continue();
      if (path === '/api/session') return route.fulfill({json: null});
      if (path.endsWith('/credits')) return route.fulfill({json: {pieces: [], coord: null}});
      if (path === '/api/data/posts') {
        const id = url.searchParams.get('id')?.slice(3);
        return route.fulfill({json: id ? posts.find(row => row.id === id) : posts});
      }
      if (path === '/api/data/post_genre_votes') {
        if (request.method() === 'HEAD') {
          assert.equal(url.searchParams.get('vote_type'), 'eq.DECLARED');
          const id = url.searchParams.get('post_id')?.slice(3);
          const count = id === posts.at(-1).id ? 50 : 1;
          return route.fulfill({status: 200, headers: {'Content-Range': '0-0/' + count}});
        }
        if (url.searchParams.get('select') === 'id,post_id') {
          assert.equal(url.searchParams.get('vote_type'), 'eq.SUGGESTED');
          const genres = url.searchParams.get('genre').slice(4, -1).split(',');
          return route.fulfill({json: suggestions.filter(row => genres.includes(row.genre))});
        }
        return route.fulfill({json: []});
      }
      errors.push(path);
      return route.abort();
    });
    const button = name => page.getByRole('button', {name, exact: true});
    const tiles = page.locator('main [data-feed-post]');
    const assertSelection = async () => {
      await tiles.first().waitFor();
      assert.equal(await button('Top').getAttribute('aria-pressed'), 'true');
      for (const label of ['Punk', 'Street Punk', 'Japan']) await button(label).waitFor();
      assert.equal(await tiles.count(), 25);
      assert.equal(await page.locator('[data-feed-post="'+posts[0].id+'"]').count(), 1);
      assert.equal(await tiles.first().getAttribute('data-feed-post'), posts.at(-1).id);
    };
    await page.goto(base + '/');
    await tiles.first().waitFor();
    await button('Search styles').click();
    await page.getByRole('searchbox').fill('Punk');
    await button('Punk').click();
    await button('All Punk').click();
    await button('Street Punk').click();
    await button('Everywhere').click();
    await button('Japan').click();
    await button('Top').click();
    await assertSelection();
    const url = page.url();
    assert.equal(new URL(url).searchParams.get('substyle'), 'Street Punk');
    const picked = tiles.nth(14);
    await picked.evaluate(el => el.scrollIntoView({block: 'center'}));
    const y = (await picked.boundingBox()).y;
    assert.ok(await page.evaluate(() => window.scrollY > innerHeight));
    await picked.tap();
    await button('Suggest a style').waitFor();
    const id = new URL(page.url()).pathname.split('/').pop();
    const author = posts.find(post => post.id === id).user.username;
    assert.equal(new URL(page.url()).pathname, '/' + author + '/post/' + id);
    assert.equal(await page.locator('a[href="/profile/' + author + '"]').count(), 3);
    await button('Back').click();
    await page.waitForURL(url);
    await assertSelection();
    assert.equal(await page.getByRole('link',{ name: '@' + author, exact:true }).getAttribute('href'), '/profile/' + author);
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-feed-post'));
    assert.ok(await picked.evaluate(el => document.activeElement === el));
    assert.ok(Math.abs(y - (await picked.boundingBox()).y) <= 2, 'restore anchor position');
    await page.reload();
    await assertSelection();
    await page.setViewportSize({width: 320, height: 568});
    await page.addStyleTag({content: 'html {font-size: 200% !important}'});
    await page.waitForFunction(() => window.innerWidth === 320 && getComputedStyle(document.documentElement).fontSize === '32px');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => {
      const [first, second] = document.querySelectorAll('main [data-feed-post]');
      return second && second.getBoundingClientRect().top > first.getBoundingClientRect().top;
    });
    assert.ok((await tiles.nth(1).boundingBox()).y > (await tiles.first().boundingBox()).y);
    assert.ok((await button('Japan').boundingBox()).y > (await button('Punk').boundingBox()).y);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await button('Punk').click();
    await button('Goth').click();
    assert.equal(new URL(page.url()).searchParams.get('substyle'), null);
    assert.equal(await button('Street Punk').count(), 0);
    await page.goto(base + '/?style=Goth&substyle=Street+Punk&sort=bogus');
    await button('All Goth').waitFor();
    await tiles.first().waitFor();
    assert.equal(await button('New').getAttribute('aria-pressed'), 'true');
    const suggestedGoth = page.locator('[data-feed-post="'+posts[1].id+'"]');
    await suggestedGoth.waitFor();
    assert.equal(await tiles.count(), 2);
    await button('All Goth').click();
    await button('Romantic Goth').click();
    await suggestedGoth.waitFor();
    assert.equal(await tiles.count(), 2);
    await page.goto(base + '/?style=Punk&substyle=Punk+Lolita');
    await page.getByText('No matching looks').waitFor();
    await page.goto(base + '/?style=Lolita&substyle=Punk+Lolita');
    await page.locator('[data-feed-post="'+posts[0].id+'"]').waitFor();
    await page.goto(base + '/style/Goth');
    await suggestedGoth.waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS filtered Top order, Back scroll and focus, reload, large type, stale substyles and no vote mutations');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
