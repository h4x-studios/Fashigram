// Local browser contract test. All data, sessions and images come from this fixture.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PW_TEST || 'playwright-core');

const origin = process.env.FASHIGRAM_SNAP_LAB==='1' ? 'http://127.0.0.1:3271' : 'http://127.0.0.1:3261';
const circle = { id: 'street', name: 'Street style', owner_user_id: 'owner', description: '' };
const artwork = color => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="80"><rect width="60" height="80" fill="${color}"/></svg>`
);
const post = {
  id: 'look', user_id: 'author', declared_genre: 'Gothic',
  user: { username: 'designer', avatar_url: artwork('purple') },
  post_images: [{ url: artwork('black'), order_index: 1 }, { url: artwork('pink'), order_index: 0 }],
  created_at: '2026-12-16T08:12:00Z'
};

async function test() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_TEST, headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 360, height: 760 }, serviceWorkers: 'block', colorScheme: 'light'
    });
    const failures = [];
    const memberships = new Map();
    let account = null;
    let spotlight = null;
    let createCount = 0, ownerJoinCount = 0, acceptCount = 0, addCount = 0, deleteCount = 0;
    let spotlightReads = 0;
    let removed = 0;
    let secondLook = false;

    async function fixture(route, url) {
      const request = route.request();
      const method = request.method();
      const params = url.searchParams;
      const body = request.postDataJSON();
      const reply = (value, status = 200) => route.fulfill({ json: value, status });
      const denied = () => reply({ code: '42501', message: 'Access denied' }, 403);
      const eq = (key, value) => assert.equal(params.get(key), 'eq.' + value, key);
      const member = memberships.get(account);
      const key = method + ' ' + url.pathname;
      if (key === 'GET /api/session') {
        return reply(account && { id: account, username: account, is_placeholder_username: false });
      }
      assert(account, 'Signed-out users should not request membership or Spotlight data');
      switch (key) {
        case 'POST /api/data/circles':
          assert.equal(account, 'owner');
          assert.equal(body.owner_user_id, account);
          assert.equal(body.name, circle.name);
          createCount++;
          return reply(circle, 201);
        case 'PATCH /api/data/circles':
          eq('id', circle.id);
          eq('owner_user_id', account);
          assert.equal(account, circle.owner_user_id);
          circle.name = body.name;
          circle.description = body.description;
          return reply([{ id: circle.id }]);
        case 'DELETE /api/data/circles':
          eq('id', circle.id);
          eq('owner_user_id', account);
          assert.equal(account, circle.owner_user_id);
          if (++removed === 1) return reply([]);
          memberships.clear();
          spotlight = null;
          return reply([{ id: circle.id }]);
        case 'GET /api/data/users':
          eq('username', 'member');
          return reply({ id: 'member', username: 'member' });
        case 'GET /api/data/circle_members':
          eq('user_id', account);
          assert.match(params.get('select'), /circles:fg_circles/);
          if (params.has('circle_id')) eq('circle_id', circle.id);
          if (params.has('status')) eq('status', 'ACTIVE');
          return reply(member && (!params.has('status') || member.status === 'ACTIVE')
            ? [{ ...member, circles: circle }] : []);
        case 'POST /api/data/circle_members':
          assert.equal(account, 'owner');
          assert.equal(body.circle_id, circle.id);
          assert.equal(body.invited_by_user_id, account);
          if (body.role === 'OWNER') {
            assert.equal(body.user_id, account);
            assert.equal(body.status, 'ACTIVE');
            if (++ownerJoinCount === 1) return denied();
          } else {
            assert.equal(body.user_id, 'member');
            assert.equal(body.role, 'MEMBER');
            assert.equal(body.status, 'INVITED');
          }
          memberships.set(body.user_id, body);
          return route.fulfill({ status: 201 });
        case 'PATCH /api/data/circle_members':
          eq('circle_id', circle.id);
          eq('user_id', account);
          eq('role', 'MEMBER');
          eq('status', 'INVITED');
          assert.equal(member.status, 'INVITED');
          assert.equal(body.status, 'ACTIVE');
          assert(body.joined_at);
          if (++acceptCount === 1) return reply([]);
          member.status = 'ACTIVE';
          return reply([{ circle_id: circle.id }]);
        case 'GET /api/data/posts':
          eq('id', post.id);
          return reply(post);
        case 'GET /api/data/post_genre_votes':
          eq('post_id', post.id);
          return reply([]);
        case 'GET /api/data/spotlight_entries':
          if (params.has('circle_id')) assert.equal(member?.status, 'ACTIVE');
          spotlightReads++;
          if (params.has('circle_id')) {
            eq('circle_id', circle.id);
            assert.equal(params.get('order'), 'added_at.desc');
            assert.match(params.get('select'), /posts:fg_posts.*user:fg_users.*post_images:fg_post_images/);
            const rows = spotlight ? [{ posts: post }] : [];
            if (secondLook) rows.push({ posts: { ...post, id: 'older', declared_genre: 'Vintage' } });
            return reply(rows);
          }
          eq('post_id', post.id);
          return reply(spotlight ? [spotlight] : []);
        case 'POST /api/data/spotlight_entries':
          assert.equal(member.status, 'ACTIVE');
          assert.deepEqual(body, { circle_id: circle.id, post_id: post.id, added_by_user_id: account });
          if (++addCount === 1) return denied();
          // Another member adds the same look from another tab between loading the chooser and saving.
          if (addCount === 3) spotlight = { ...body, added_by_user_id: 'other-member' };
          if (spotlight) return reply({ code: '23505', message: 'Duplicate' }, 409);
          spotlight = body;
          return reply([{ circle_id: circle.id }], 201);
        case 'DELETE /api/data/spotlight_entries':
          eq('post_id', post.id);
          eq('circle_id', circle.id);
          assert.equal(member.status, 'ACTIVE');
          assert(spotlight && (account === spotlight.added_by_user_id || account === 'owner'));
          if (++deleteCount === 1) return reply([]);
          spotlight = null;
          return reply([{ circle_id: circle.id }]);
        default:
          throw Error('Unexpected API request ' + key);
      }
    }

    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (url.pathname.endsWith('/credits')) return route.fulfill({ json: { pieces: [], coord: null } });
      try {
        await fixture(route, url);
      } catch (error) {
        failures.push(error.message);
        console.error(error.message);
        await route.abort();
      }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => failures.push(error.message));
    const go = path => page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    const button = name => page.getByRole('button', { name, exact: true });
    const link = name => page.getByRole('link', { name, exact: true });
    const heading = name => page.getByRole('heading', { name, exact: true });
    const shown = locator => locator.waitFor({ state: 'visible' });
    const absent = async locator => assert.equal(await locator.count(), 0);
    const alert = page.getByRole('alert').filter({ hasText: /retry|could not/i });
    const narrow = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const dialog = page.getByRole('dialog', { name: 'Add to Circle Spotlight' });
    const spotlightButton = button('Add to Circle Spotlight');
    const checkCircleIcon = async container => {
      const icon = container.locator('svg[aria-hidden="true"]');
      await shown(icon);
      const { width, height } = await icon.boundingBox();
      assert(width >= 20 && width === height);
      await absent(icon.locator('filter'));
    };
    const showChooser = async () => {
      await checkCircleIcon(spotlightButton);
      await spotlightButton.click();
      await shown(dialog);
      await checkCircleIcon(heading('Add to Circle Spotlight'));
      return dialog.getByRole('button', { name: /Street style/ });
    };
    const openPost = async () => {
      await go('/post/' + post.id);
      return showChooser();
    };
    const checkRow = async (row, action, pressed) => {
      await shown(row.filter({ hasText: action }));
      assert.equal(await row.getAttribute('aria-pressed'), String(pressed));
    };

    await go('/circles/street');
    await shown(button('Sign in'));
    await absent(heading('Spotlight'));
    account = 'other';
    await page.reload();
    await shown(heading('Circle unavailable'));
    await absent(button('Accept'));
    assert.equal(spotlightReads, 0);

    account = 'owner';
    await go('/circles');
    await checkCircleIcon(link('Circles'));
    await checkCircleIcon(heading('Circles'));
    await button('Create circle').click();
    const create = page.getByRole('dialog', { name: 'Create a circle' });
    await create.getByLabel('Circle name').fill(circle.name);
    await create.getByRole('button', { name: 'Create circle', exact: true }).click();
    await shown(alert);
    await button('Retry joining').click();
    await shown(heading('Spotlight'));
    assert.equal(createCount, 1);
    assert.equal(ownerJoinCount, 2);
    await button('Edit circle').click();
    await page.getByLabel('Circle name').fill('Street style archive');
    await page.getByLabel('Description').fill('Tailored layers');
    await button('Save').click();
    await shown(page.getByText('Tailored layers'));
    await shown(heading('Street style archive'));
    assert.equal(circle.name, 'Street style archive');
    assert.equal(circle.description, 'Tailored layers');
    await page.getByText('Invite someone').click();
    await page.getByLabel('Fashigram username').fill('@Member');
    await button('Send invitation').click();
    await shown(page.getByText('Invited @member.'));
    await narrow();

    const beforeInvite = spotlightReads;
    account = 'member';
    await page.emulateMedia({ colorScheme: 'dark' });
    await go('/circles/street');
    await shown(button('Accept'));
    await absent(heading('Spotlight'));
    await absent(button('Edit circle'));
    await go('/circles');
    await shown(link('Pending invites 1'));
    await absent(heading(circle.name));
    await link('Pending invites 1').click();
    await shown(heading(circle.name));
    if (process.env.P0_SHOTS) await page.screenshot({ path: require('node:path').join(process.env.P0_SHOTS, 'invite.png') });
    await button('Accept').click();
    await shown(alert);
    assert.equal(memberships.get(account).status, 'INVITED');
    assert.equal(spotlightReads, beforeInvite);
    await button('Accept').click();
    await shown(heading('Spotlight'));
    await shown(page.getByText('Member', { exact: true }));
    await absent(button('Edit circle'));
    await absent(button('Accept'));
    await page.reload();
    await shown(heading('Spotlight'));
    await go('/circles');
    await shown(link('Pending invites 0'));
    if (process.env.P0_SHOTS) await page.screenshot({ path: require('node:path').join(process.env.P0_SHOTS, 'membership.png') });

    await shown(heading(circle.name));
    await narrow();

    let row = await openPost();
    await checkRow(row, 'Add', false);
    await row.click();
    await shown(alert);
    await checkRow(row, 'Add', false);
    assert.equal(spotlight, null);
    await row.click();
    await checkRow(row, 'Remove', true);
    if (process.env.P0_SHOTS) await page.screenshot({ path: require('node:path').join(process.env.P0_SHOTS, 'spotlight.png') });
    assert.equal(spotlight.added_by_user_id, account);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert(await spotlightButton.evaluate(el => document.activeElement === el), 'Return focus to the post action');
    await go('/circles/street');
    const tile = page.getByRole('link', { name: 'Open Gothic look by @designer' });
    await shown(tile);
    await page.reload();
    await shown(tile);
    await absent(page.getByRole('link', { name: /@member/ }));
    assert.equal(await tile.locator('img').getAttribute('src'), artwork('pink'));
    assert.equal(await link('@designer').getAttribute('href'), '/profile/designer');
    assert.equal(await tile.getAttribute('href'), '/designer/post/' + post.id);
    await tile.click();

    row = await showChooser();
    await checkRow(row, 'Remove', true);
    await row.click();
    await shown(alert);
    await checkRow(row, 'Remove', true);
    await row.click();
    await checkRow(row, 'Add', false);
    assert.equal(spotlight, null);
    await row.click();
    await shown(alert);
    await checkRow(row, 'Add', false);
    await button('Refresh').click();
    await checkRow(row, 'Already in Spotlight', true);
    assert(await row.isDisabled());
    await narrow();
    assert.equal(addCount, 3);

    account = 'owner';
    row = await openPost();
    await checkRow(row, 'Remove', true);
    await row.click();
    await checkRow(row, 'Add', false);
    assert.equal(deleteCount, 3);
    await go('/circles/street');
    await shown(page.getByText(/No looks in the Spotlight/));
    await absent(tile);

    await button('Edit circle').click();
    await button('Delete circle').click();
    const confirm = page.getByRole('dialog', {name:'Delete circle?'});
    await confirm.getByRole('button', {name:'Cancel'}).click();
    assert.equal(removed, 0);
    await button('Delete circle').click();
    const remove = confirm.getByRole('button', {name:'Delete circle'});
    await remove.click();
    await shown(confirm.getByRole('alert'));
    await remove.click();
    await page.waitForURL(origin + '/circles');
    await shown(page.getByText(/Create a circle and invite/));
    assert.equal(removed, 2);

    await openPost();
    assert.equal(new URL(page.url()).pathname, '/designer/post/look');
    await dialog.getByLabel('Circle name').fill(circle.name);
    if (process.env.P0_SHOTS) await page.screenshot({path:require('node:path').join(process.env.P0_SHOTS,'first-circle.png')});
    await dialog.getByRole('button', {name:'Create circle and add look'}).click();
    await shown(dialog.getByText(/Added to Street style archive/));
    assert.equal(await link('View circle').getAttribute('href'), '/circles/street');
    await checkRow(dialog.getByRole('button', {name:/Street style/}), 'Remove', true);
    assert.equal(createCount, 2);
    assert.equal(spotlight.post_id, post.id);
    assert.equal(spotlight.added_by_user_id, 'owner');
    await button('Create a circle').click();
    await shown(dialog.getByLabel('Circle name'));
    await button('Back to circles').click();
    await page.keyboard.press('Escape');
    secondLook = true;
    await go('/circles/street');
    const older = link('Open Vintage look by @designer');
    await shown(older);
    for (const width of [320, 1280]) {
      await page.setViewportSize({width,height:850});
      const first = await tile.boundingBox(), next = await older.boundingBox();
      assert.equal(first.x, next.x);
      assert.ok(first.y + first.height < next.y);
      await narrow();
    }
    if (process.env.P0_SHOTS) await page.screenshot({path:require('node:path').join(process.env.P0_SHOTS,'vertical-circle.png'),fullPage:true});
    console.log('PASS confirmation, failed and successful deletion, inline create and add, canonical URL, vertical feed on mobile and desktop');
    assert.deepEqual(failures, []);
    console.log('Circles passed for guest, unrelated user, owner, invitee and member. Spotlight attribution, order, refresh, duplicate and failure checks passed.');
  } finally {
    await browser.close();
  }
}

test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
