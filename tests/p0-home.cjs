// Run against a local Next server with no credentials. No live requests or profile state.
const { chromium } = require(process.env.PW_TEST || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.FASHIGRAM_SNAP_LAB==='1' ? 'http://127.0.0.1:3271' : 'http://127.0.0.1:3261';
const sample = (n, style, substyle, country) => ({
  id: '01000000-0000-4000-8000-00000000000' + n,
  user_id: '02000000-0000-4000-8000-000000000001',
  created_at: new Date(Date.now() - n * 3600000).toISOString(),
  declared_genre:style, substyle, country_name:country, caption:'Offline example',
  user:{ username:'mika', avatar_url:'/logo/logo-transparent.png' },
  post_images: [{url:'/logo/logo-transparent.png',order_index:0}]
});
const examples = [sample(1,'Lolita','Classic Lolita','Japan'),sample(2,'Goth','Romantic Goth','France')];
const folder = process.env.P0_SHOTS;
async function run() {
  const browser = await chromium.launch({executablePath:process.env.CHROME_TEST, headless:true});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},colorScheme:'light',reducedMotion:'reduce'});
    page.setDefaultTimeout(5500);
    const errors=[], unexpected=[];
    page.on('pageerror', error => errors.push(error.message));
    let mode='empty', rankingFailed=false, release;
    const paused = new Promise(resolve => {release = resolve;});
    await page.route('**/*', async route => {
      const req=route.request(), url=new URL(req.url()), p=url.pathname;
      if (url.origin !== base) { unexpected.push(url.origin); return route.abort(); }
      if (!p.startsWith('/api/')) return route.continue();
      if (p.endsWith('/credits')) return route.fulfill({json:{pieces:[],coord:null}});
      if (p==='/api/session') return route.fulfill({json:null});
      if (p==='/api/data/posts') {
        if (url.searchParams.has('id')) return route.fulfill({json:examples[0]});
        if (mode==='pending') await paused;
        if (mode==='error') return route.fulfill({status:503,json:{message:'Offline'}});
        return route.fulfill({json:mode==='empty'?[]:examples});
      }
      if (p==='/api/data/post_genre_votes') {
        if (req.method()==='HEAD') {
          if (rankingFailed) return route.fulfill({status:400});
          const count=url.searchParams.get('genre')==='eq.Goth'?9:1;
          return route.fulfill({status:200,headers:{'Content-Range':'0-0/'+count}});
        }
        return route.fulfill({json:[]});
      }
      unexpected.push(p);
      return route.abort();
    });
    const btn = name => page.getByRole('button',{name,exact:true});
    const link = name => page.getByRole('link',{name,exact:true});
    const dialog = page.getByRole('dialog');
    const wait = text => page.getByText(text,{exact:true}).first().waitFor();
    const shot = async name => {
      if (!folder) return;
      fs.mkdirSync(folder,{recursive:true});
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({path:path.join(folder,name+'.png')});
    };
    async function layout() {
      const actual = await page.evaluate(() => ({
        top:document.querySelector('header')?.getBoundingClientRect().top,
        headers:document.querySelectorAll('header').length,
        nav:document.querySelectorAll('nav').length,
        overflow:document.documentElement.scrollWidth - innerWidth
      }));
      assert.deepEqual(actual,{top:0,headers:1,nav:1,overflow:0},page.url()+' '+JSON.stringify(actual));
    }
    await page.goto(base);
    await wait('The first look could be yours.');
    assert.equal(await btn('Clear Filters').count(),0);
    for (const [width,height] of [[320,690],[768,1024],[1440,940],[390,844]]) {
      await page.setViewportSize({width,height});
      await layout();
      for (const name of ['Home','Create','Circles']) assert.ok(await link(name).isVisible());
      assert.ok(await btn('Profile').isVisible() || await link('Profile').isVisible());
    }
    await shot('home');
    for (const colorScheme of ['light','dark']) {
      await page.emulateMedia({colorScheme});
      for(const name of ['Open menu','Search styles','All Styles','Everywhere']) {
        const contrast = await btn(name).evaluate(el => {
          const luminance = value => value.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255)
            .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
            .reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
          let parent=el;
          while(parent.parentElement && getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)') parent=parent.parentElement;
          const fg = luminance(getComputedStyle(el).color);
          const bg = luminance(getComputedStyle(parent).backgroundColor);
          return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
        });
        assert.ok(contrast>=4.5, name+' contrast '+contrast);
      }
    }
    await shot('home-dark');
    await btn('Open menu').click();
    await dialog.waitFor();
    assert.equal(await dialog.getByText('Settings').count(),0);
    await shot('menu');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.ok(await btn('Open menu').evaluate(e=>e===document.activeElement));
    console.log('PASS first visit, four widths, labelled navigation, light/dark contrast, drawer Escape and focus');
    await btn('Search styles').click();
    const search = page.getByRole('searchbox');
    await search.waitFor();
    assert.ok(await search.evaluate(e=>e===document.activeElement));
    await search.fill('lolita');
    await shot('finder');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await wait('No matching looks');
    await btn('All Lolita').click();
    await btn('Classic Lolita').click();
    await btn('Lolita').click();
    await btn('Goth').click();
    assert.equal(await btn('Classic Lolita').count(),0);
    await btn('Clear Filters').click();
    await wait('The first look could be yours.');
    await link('Share the first look').click();
    await wait('Sign in to post');
    assert.equal(await page.locator('input[type=file]').count(),0);
    await shot('sign-in-gate');
    await btn('Back').click();
    await wait('The first look could be yours.');
    mode='pending';
    await page.reload({waitUntil:'domcontentloaded'});
    await wait('Loading looks…');
    await shot('loading');
    await btn('Search styles').click();
    await search.fill('lolita');
    await page.keyboard.press('Enter');
    mode='error';
    release();
    await wait('Feed unavailable');
    await shot('failed');
    assert.ok(await btn('Lolita').isVisible());
    mode='ready';
    await btn('Try again').click();
    await page.locator('main [data-feed-post]').first().waitFor();
    assert.equal(await page.locator('main [data-feed-post]').count(),1);
    await btn('Everywhere').click();
    await btn('France').click();
    await wait('No matching looks');
    await shot('filtered');
    await btn('Clear Filters').click();
    const tiles=page.locator('main [data-feed-post]');
    assert.equal(await tiles.count(),2);
    assert.match(await tiles.first().innerText(),/Lolita/i);
    rankingFailed=true;
    await btn('Top').click();
    await wait('Feed unavailable');
    rankingFailed=false;
    await btn('Try again').click();
    await tiles.first().waitFor();
    assert.match(await tiles.first().innerText(),/Goth/i);
    await btn('New').click();
    await tiles.first().focus();
    await page.keyboard.press('Enter');
    await btn('Suggest a style').click();
    await dialog.waitFor();
    await search.fill('Goth');
    await shot('suggestions');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.ok(await btn('Suggest a style').evaluate(e=>e===document.activeElement));
    console.log('PASS controlled search, dependent filters, guest gate, skeleton, retry, New and Top, keyboard tile and dialog');
    for (const route of ['/style/Lolita','/settings','/circles']) {
      await page.goto(base+route);
      await page.waitForLoadState('networkidle');
      await layout();
      await shot(route.split('/')[1]);
      await btn('Back').click();
      await page.waitForURL(base+'/');
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(unexpected,[]);
    console.log('PASS direct-entry back fallback, single header/nav on Style, Settings and Circles, zero external calls');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
