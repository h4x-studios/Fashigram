// Test only the credential-free local build. Provide P1_PHOTOS (optional 3x2 study sheet) for visual review.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.PW_TEST || 'playwright-core');
const base = process.env.FASHIGRAM_SNAP_LAB==='1' ? 'http://127.0.0.1:3271' : 'http://127.0.0.1:3261';
const { P1_SHOTS: out, P1_PHOTOS: sheet } = process.env;
const user = { id:'02000000-0000-4000-8000-000000000001', username:'mika', is_placeholder_username:false,
  bio:'Tokyo · Collecting street snaps and vintage silhouettes.', avatar_url:null };
const look = {revision:1, name:'Cherry look', items:['ivory','cherry','mary','ribbon'], hairColor:'espresso',
  traits:{skin:'cocoa', style:'waves', eyes:'jade', lips:'rose', detail:'natural', frames:'gold', scene:'garden'}};
const photo = i => base+'/api/preview/'+i;
const posts = ['Lolita','Goth','Decora','Minimalist','Cottagecore','Punk','Lolita','Goth','Lolita'].map((style,i)=>({
  id:'01000000-0000-4000-8000-00000000000'+i, user_id:user.id,
  declared_genre:style, substyle:i===0?'Classic Lolita':null, country_name:['Japan','France','Canada'][i%3],
  created_at:new Date(Date.now()-[1,2,3,5,10,12,18,1490,2200][i]*3600000).toISOString(),
  user:{username:['mika','lucie','noa','hana','liv','jo'][i%6], avatar_url:null},
  caption:'A cherry ribbon and a little lace for a walk around the city.',
  post_images:Array.from({length:[3,1,2][i%3]},(_,j)=>({order_index:j,url:photo(((i===6?2:i===8?0:i)+j)%6),description:'Street look '+(i+j)}))
}));
const href = i=>'/'+posts[i].user.username+'/post/'+posts[i].id;
async function run() {
  const browser=await chromium.launch({executablePath:process.env.CHROME_TEST, headless:true});
  const mobile={width:390,height:844};
  const page=await browser.newPage({viewport:mobile,colorScheme:'light',reducedMotion:'reduce',hasTouch:true});
  page.setDefaultTimeout(5000);
  const btn=name=>page.getByRole('button',{name,exact:true});
  const go=path=>page.goto(base+path);
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page.url());
  async function shot(name,fullPage=false) {
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>i.decode().catch(()=>{})));});
    await fits();
    if(out) await page.screenshot({path:out+'/p1-'+name+'.png', fullPage,animations:'disabled'});
  }
  try {
    const images=[], errors=[];
    const src=sheet?fs.readFileSync(sheet).toString('base64'):'';
    const plate=await browser.newPage({viewport:{width:456,height:570}});
    for(let i=0;i<6;i++){
      await plate.setContent('<style>body{margin:0;background-color:#e6becb;background-image:url(data:image/png;base64,'+src+');background-size:301% 201%;background-repeat:no-repeat;background-position:'+([.18,50,99.9][i%3])+'% '+(i<3?'.3':'99.9')+'%}</style>');
      images.push(await plate.screenshot({type:'jpeg',quality:94}));
    }
    for(const [width,height] of [[180,90],[110,390]]) {
      await plate.setViewportSize({width,height});
      images.push(await plate.screenshot({type:'jpeg'}));
    }
    await plate.close();
    const {optimizeImage}=require('../web/node_modules/next/dist/server/image-optimizer');
    const sources=images.slice(0,6);
    const compressed=await Promise.all(sources.map(buffer=>optimizeImage({buffer,width:360,quality:75,contentType:'image/webp'})));
    const bytes=arr=>arr.reduce((n,item)=>n+item.length,0);
    console.log('Sample bytes JPEG vs WebP',bytes(sources),bytes(compressed));
    const remote=await page.request.get(base+'/_next/image?url=%2Flogo%2Flogo-transparent.png&w=360&q=75',{headers:{accept:'image/webp'},maxRedirects:0});
    assert.equal(remote.status(),200);
    assert.equal(remote.headers()['content-type'],'image/webp');
    let release;
    let delayed=new Promise(resolve=>{release=resolve;});
    page.on('pageerror',e=>errors.push(e.message));
    let session=user, settings={ref:'fake',audience:'hidden',onProfile:false,closetEnabled:null};
    let votes=[{user_id:'other',post_id:posts[0].id,vote_type:'SUGGESTED',genre:'Vintage'}];
    let writes=0, fail=false, uploaded=0, posted;
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url()),p=url.pathname,q=url.searchParams,method=req.method();
      if(url.origin!==base){errors.push(url.origin);return route.abort();}
      if(!p.startsWith('/api/'))return route.continue();
      const json=data=>route.fulfill({json:data});
      if(p==='/api/session')return json(session);
      if(p.startsWith('/api/preview/'))await delayed;
      if(p.startsWith('/api/preview/'))return route.fulfill({contentType:'image/jpeg',body:images[Number(p.split('/').pop())]});
      if(p==='/api/data/users')return json(user);
      if(p==='/api/data/posts'){
        if(q.has('id'))return json(posts.find(row=>row.id===q.get('id').slice(3)));
        return json(q.has('user.username')?posts.map(row=>({...row,user})):posts);
      }
      if(p==='/api/data/post_genre_votes'){
        const id=q.get('post_id')?.slice(3);
        if(method==='HEAD'){
          if(q.get('vote_type')!=='eq.DECLARED')errors.push('Top must count declared votes only');
          const count=[2,1,1,1,1,1,9,1,10][posts.findIndex(row=>row.id===id)];
          return route.fulfill({status:200,headers:{'Content-Range':'0-0/'+count}});
        }
        if(method==='GET')return json(votes.filter(v=>v.post_id===id));
        writes++;
        await new Promise(resolve=>setTimeout(resolve,120));
        if(fail)return route.fulfill({status:409,json:{message:'Failed'}});
        if(method==='POST')votes.push(req.postDataJSON());
        else votes=votes.filter(v=>!(v.user_id===user.id&&v.genre===q.get('genre').slice(3)));
        return route.fulfill({status:204,body:''});
      }
      if(p==='/api/avatars/active')return json(look);
      if(p==='/api/avatars/sharing'){
        if(method==='POST'){
          const body=new URLSearchParams(req.postData());
          settings.audience=body.get('visibility');
          if(body.has('on_profile'))settings.onProfile=body.get('on_profile')==='true';
        }
        return json(settings);
      }
      if(p.startsWith('/api/avatars/')){
        if(settings.audience==='hidden'||(p.includes('/profile/')&&!settings.onProfile))return route.fulfill({status:404});
        return json({...look,audience:settings.audience,rig:'original-v1'});
      }
      if(p==='/api/upload'){
        const i=[1,0,2][uploaded++];
        return json({url:photo(i),path:user.id+'/'+i+'.jpg',signedUrl:base+'/api/signed/'+i});
      }
      if(p.startsWith('/api/signed/'))return route.fulfill({status:200});
      if(p.endsWith('/credits'))return json({pieces:[],coord:null});
      if(p==='/api/posts'){posted=req.postDataJSON();return json({id:posts[0].id});}
      return json([]);
    });
    const tiles=page.locator('main a[href*="/post/"]');
    const first=async i=>{await tiles.first().waitFor();assert.equal(await tiles.first().getAttribute('href'),href(i));};
    await page.goto(base+'/',{waitUntil:'domcontentloaded'});
    await first(0);
    const tile=tiles.first().locator('img');
    await page.evaluate(()=>document.fonts.ready);
    const before=await tile.boundingBox();
    assert.equal(await tile.evaluate(img=>img.complete),false);
    release();
    await tile.evaluate(img=>img.decode());
    assert.deepEqual(await tile.boundingBox(),before);
    await shot('home');
    const size=await tile.boundingBox();
    console.log('390px tile',size);
    assert.ok(Math.abs(size.width-176)<=1 && Math.abs(size.height-220)<=1);
    if(out){
      // Same fixtures, with only the grid geometry from the P0 CSS applied for comparison.
      const old=await page.addStyleTag({content:'main[aria-label="Looks"] {grid-template-columns:repeat(3,minmax(0,1fr));padding:12px;gap:12px} main a[href*="/post/"]>div{aspect-ratio:1}'});
      await shot('square-study');
      await old.evaluate(el=>el.remove());
    }
    await page.emulateMedia({colorScheme:'dark'});
    await shot('dark');
    await page.emulateMedia({colorScheme:'light'});
    for(const width of [320,768,1440]){
      await page.setViewportSize({width,height:944});
      await shot('home-'+width);
      const cols=await tiles.evaluateAll(nodes=>nodes.filter(n=>n.offsetTop===nodes[0].offsetTop).length);
      assert.equal(cols,width===320?2:3);
    }
    await btn('Top').click();await first(6);
    await btn('New').click();await first(0);
    await page.setViewportSize({width:1280,height:720});
    await btn('All Styles').click();
    await btn('Show substyles for Academia').click();
    await btn('Dark Academia').waitFor();
    await btn('Show substyles for Y2K').click();
    await btn('McBling').scrollIntoViewIfNeeded();
    const lastChoice = await btn('McBling').boundingBox();
    assert.ok(lastChoice.y + lastChoice.height <= 720);
    await btn('Hide substyles for Y2K').click();
    await btn('Hide substyles for Academia').click();
    await page.getByRole('searchbox').fill('punk lolita');
    assert.equal(await btn('Punk Lolita').count(),2);
    await shot('style-tree');
    await page.getByRole('group',{name:'Punk substyles',exact:true}).getByRole('button',{name:'Punk Lolita'}).click();
    assert.equal(new URL(page.url()).searchParams.get('style'),'Punk');
    assert.equal(new URL(page.url()).searchParams.get('substyle'),'Punk Lolita');
    await btn('Punk').click();
    await page.getByRole('searchbox').fill('classic lolita');
    await page.keyboard.press('Enter');
    await first(0);
    assert.equal(await tiles.count(),1);
    assert.equal(new URL(page.url()).searchParams.get('style'),'Lolita');
    assert.equal(new URL(page.url()).searchParams.get('substyle'),'Classic Lolita');
    await btn('Lolita').click();
    await page.locator('button[data-choice]').filter({hasText:/^Lolita$/}).click();
    assert.equal(new URL(page.url()).searchParams.get('substyle'),null);
    await tiles.nth(2).waitFor();
    assert.equal(await tiles.count(),3);
    await page.setViewportSize(mobile);
    await go('/style/Lolita');await first(0);
    await shot('new');
    await btn('Top').click();await first(6);
    await shot('top');
    await btn('New').click();await first(0);
    console.log('Home + Style New and Top passed');
    const normal=posts[2].post_images;
    posts[2].post_images=normal.map((im,i)=>({...im,url:photo(i+6)}));
    for(const i of [1,2,0]){
      const count=posts[i].post_images.length;
      delayed=new Promise(resolve=>{release=resolve;});
      await go(href(i));
      const mainPhoto=btn('View '+posts[i].declared_genre+' photo 1 of '+count+' full screen');
      const thumbs=page.locator('button[aria-label^="Show photo "]');
      await mainPhoto.waitFor();
      assert.equal(await thumbs.count(),count>1?count:0);
      assert.deepEqual((await thumbs.allTextContents()).map(t=>t.trim()),
        count>1?posts[i].post_images.map((_,n)=>String(n+1)):[]);
      release();
      if(count>1){
        const previews=await thumbs.locator('img').evaluateAll(images=>Promise.all(images.map(async img=>{
          await img.decode();
          return [img.loading,img.currentSrc];
        })));
        assert.deepEqual(previews,posts[i].post_images.map(photo=>['eager',photo.url]));
        await thumbs.locator('span[aria-hidden=true]').first().waitFor({state:'detached'});
      }
      await mainPhoto.click();
      const modal=page.getByRole('dialog');
      await modal.waitFor();
      assert.equal(await btn('Next →').count(),count>1?1:0);
      if(count>1)await btn('Next →').click();
      if(i===2){
        await modal.locator('img').evaluate(img=>img.decode());
        assert.equal(await modal.locator('img').evaluate(img=>getComputedStyle(img).objectFit),'contain');
        await btn('← Previous').click();
        await modal.locator('img').evaluate(img=>img.decode());
        assert.equal(await modal.locator('img').evaluate(img=>img.naturalWidth),180);
      }
      await page.keyboard.press('Escape');
      await modal.waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')?.includes('full screen'));
    }
    posts[2].post_images=normal;
    await btn('Show photo 3').click();
    await btn('View Lolita photo 3 of 3 full screen').waitFor();
    assert.equal(await btn('Show photo 3').getAttribute('aria-pressed'),'true');
    await btn('Show photo 1').click();
    const chip=n=>btn('Declared style Lolita, '+n+(n===1?' vote':' votes'));
    await chip(0).waitFor();
    await shot('detail');
    await btn('Show photo 2').click();
    await btn('View Lolita photo 2 of 3 full screen').click();
    const modal=page.getByRole('dialog');
    await modal.getByText('2 / 3').waitFor();
    for(let i=0;i<5;i++){
      await page.keyboard.press('Tab');
      assert.ok(await modal.evaluate(el=>el.contains(document.activeElement)||document.activeElement===document.body));
    }
    await btn('Next →').focus();
    await page.keyboard.press('ArrowRight');
    await modal.getByText('3 / 3').waitFor();
    await btn('Next →').click();
    await modal.getByText('1 / 3').waitFor();
    await shot('gallery');
    await modal.locator('img').evaluate(img=>{
      const swipe=x=>new Touch({identifier:2,target:img,clientX:x,clientY:50});
      img.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[swipe(300)]}));
      img.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[swipe(50)]}));
    });
    await modal.getByText('2 / 3').waitFor();
    await page.keyboard.press('ArrowLeft');
    await btn('Close full-screen image').click();
    assert.equal(await page.getByText('How to vote').count(),0);
    await chip(0).evaluate(el=>{el.click();el.click();});
    await chip(1).waitFor();assert.equal(writes,1);
    assert.equal(await chip(1).getAttribute('aria-pressed'),'true');
    await chip(1).click();await chip(0).waitFor();
    fail=true;
    await chip(0).click();await page.getByText(/Couldn’t confirm/).waitFor();
    fail=false;
    await btn('Declared substyle Classic Lolita under Lolita, 0 votes').click();
    await btn('Declared substyle Classic Lolita under Lolita, 1 vote').waitFor();
    assert.equal(votes.at(-1).vote_type,'SUGGESTED');
    await chip(0).waitFor();
    await btn('Suggest a style').click();
    await btn('Show substyles for Lolita').click();
    assert.ok(await btn('Classic Lolita').isDisabled());
    await shot('suggest-tree');
    await btn('Punk Lolita').click();
    await btn('Suggested substyle Punk Lolita under Lolita, 1 vote').waitFor();
    assert.equal(votes.at(-1).genre,'Lolita > Punk Lolita');
    await btn('Suggest a style').click();
    await page.getByRole('searchbox').fill('Punk Lolita');
    await modal.getByRole('group',{name:'Punk substyles'}).getByRole('button',{name:'Punk Lolita',exact:true}).click();
    await btn('Suggested style Punk, 0 votes').waitFor();
    assert.equal(votes.at(-1).genre,'Punk > Punk Lolita');
    await btn('Suggested substyle Punk Lolita under Punk, 1 vote').click();
    await btn('Suggest a style').waitFor();
    await btn('Suggested substyle Punk Lolita under Lolita, 1 vote').waitFor();
    await btn('Suggest a style').click();
    await page.getByRole('searchbox').fill('Goth');
    await shot('suggest-style');
    await modal.getByRole('button',{name:'Suggest Goth',exact:true}).click();
    await btn('Suggested style Goth, 1 vote').waitFor();
    assert.equal(await btn('Suggest a style').count(),0);
    await btn('Add a substyle for Goth').click();
    assert.equal(await btn('Punk Lolita').count(),0);
    await shot('substyle');
    await btn('Romantic Goth').click();
    const romantic=btn('Suggested substyle Romantic Goth under Goth, 1 vote');
    await romantic.waitFor();
    await btn('Suggested style Goth, 1 vote').click();
    await btn('Suggested style Goth, 0 votes').waitFor();
    await page.reload();
    await romantic.waitFor();
    await btn('Suggested style Goth, 0 votes').click();
    await btn('Suggested style Goth, 1 vote').waitFor();
    await btn('Suggested style Vintage, 1 vote').click();
    await btn('Suggested style Vintage, 2 votes').waitFor();
    await btn('Suggested substyle Punk Lolita under Lolita, 1 vote').click();
    await btn('Suggested substyle Punk Lolita under Lolita, 1 vote').waitFor({state:'hidden'});
    await chip(0).waitFor();
    assert.equal(await romantic.getAttribute('aria-pressed'),'true');
    await page.setViewportSize({width:320,height:680});
    await chip(0).evaluate(el=>el.scrollIntoView({block:'center'}));
    await shot('votes');
    console.log('Gallery and voting passed');
    await page.setViewportSize(mobile);
    for (const index of [0,1,2]) {
      await go(href(0));
      const authorLinks = page.locator('a[href="/profile/mika"]');
      await authorLinks.nth(index).click();
      await page.waitForURL(base+'/profile/mika');
      await page.getByRole('heading',{name:'@mika'}).waitFor();
      await first(0);
    }
    console.log('Post avatar, username and caption navigation passed');
    await page.setViewportSize({width:1320,height:930});
    for (const [name, path] of [['Home','/'], ['Fashigram home','/'], ['Create','/create'], ['Circles','/circles'], ['Profile','/profile/you'], ['Back','/']]) {
      await go(href(0));
      await btn('Add to Circle Spotlight').waitFor();
      await page.getByRole(name === 'Back' ? 'button' : 'link',{name,exact:true}).click();
      await page.waitForURL(base+path);
    }
    await page.setViewportSize(mobile);
    console.log('Post navigation and direct-entry Back passed');
    await go('/profile/you');
    await page.getByText('Cherry look').waitFor();
    await page.getByText('Avatar visibility').click();
    await page.locator('[value="outfit"]').check();
    await btn('Save sharing').click();
    await page.getByText('Full body · Link only').waitFor();
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.setViewportSize({width:390,height:990});
    await shot('owner');
    await page.setViewportSize(mobile);
    await page.reload();
    await page.getByText('Cherry look').waitFor();
    assert.equal(await page.locator('.appearance').count(),1);
    await page.locator('.profile-doll').waitFor();
    await page.waitForLoadState('networkidle');
    await shot('avatar-mobile');
    await page.setViewportSize({width:1260,height:880});
    await shot('avatar-desktop');
    await page.getByRole('link',{name:/View public profile/}).click();
    await page.waitForURL(base+'/profile/mika');
    await first(0);
    assert.equal(await page.locator('.appearance, .sharing, .profile-avatar').count(),0);
    await page.setViewportSize(mobile);
    session=null;
    await go('/profile/mika');
    await first(0);
    assert.equal(await page.locator('.profile-avatar').count(),0);
    assert.ok(await page.locator('main h3').count()>=2);
    await shot('archive');
    await btn('All styles').click();
    await page.getByRole('searchbox').fill('romantic goth');
    await btn('Romantic Goth').click();
    await first(0);
    assert.equal(await tiles.count(),1);
    await page.getByLabel('Include suggested styles').uncheck();
    await page.getByText('No posts found in this archive.').waitFor();
    await btn('Clear Filter').click();
    await page.getByLabel('Include suggested styles').check();
    await btn('All styles').click();
    await page.getByRole('searchbox').fill('Vintage');
    await btn('Vintage').click();
    await first(0);
    assert.equal(await tiles.count(),1);
    await page.getByLabel('Include suggested styles').uncheck();
    await page.getByText('No posts found in this archive.').waitFor();
    await go('/avatar/fake');
    await btn('Full body').waitFor();
    settings.audience='hidden';
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.getByText('Avatar unavailable',{exact:true}).waitFor();
    settings.onProfile=true;
    await go('/profile/mika');
    await first(0);
    assert.equal(await page.locator('.profile-avatar').count(),0);
    settings.audience='portrait';
    await page.reload();
    await page.getByText('View avatar').click();
    await page.locator('.figure.close').waitFor();
    assert.equal(await btn('Full body').count(),0);
    settings.audience='outfit';
    await page.reload();
    await page.getByText('View avatar').click();
    await btn('Full body').waitFor();
    assert.equal(await page.getByText(/Open Dressing Room/).count(),0);
    await shot('visitor');
    await btn('Close-up').click();
    await page.locator('.figure.close').waitFor();
    settings.audience='hidden';
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.locator('.profile-avatar').waitFor({state:'detached'});
    console.log('Archive + avatar visibility passed');
    session=user;
    await go('/create');
    await page.locator('input[type=file]').setInputFiles([images[1],images[0],images[2]].map((buffer,i)=>({buffer,name:i+'.jpg',mimeType:'image/jpeg'})));
    await page.getByAltText('Photo 3',{exact:true}).waitFor();
    const style=page.locator('#post-style');
    await style.fill('Lolita');
    await page.selectOption('#substyle','Classic Lolita');
    await style.fill('Goth');
    assert.equal(await page.inputValue('#substyle'),'');
    await style.fill('Lolita');
    await page.selectOption('#substyle','Classic Lolita');
    await page.fill('#caption',posts[0].caption);
    await page.getByText('Photo descriptions (optional)').click();
    await page.locator('details input').nth(1).fill('Ivory blouse under a cherry red dress');
    await btn('Move photo 2 earlier').click();
    await page.getByText('Photo descriptions (optional)').click();
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.setViewportSize({width:390,height:1290});
    await shot('create');
    await page.setViewportSize(mobile);
    await btn('Preview look').click();
    await modal.getByAltText('Ivory blouse under a cherry red dress').waitFor();
    await shot('preview');
    await btn('Done').click();
    await btn('Post').scrollIntoViewIfNeeded();
    await btn('Post').click();
    await page.waitForURL(base+href(0),{timeout:20000});
    assert.equal(posted.substyle,'Classic Lolita');
    assert.deepEqual(posted.images.map(im=>im.url),[photo(0),photo(1),photo(2)]);
    assert.equal(posted.images[0].description,'Ivory blouse under a cherry red dress');
    assert.deepEqual(errors,[]);
    console.log('Reorder, preview, descriptions, substyle and submit passed');
  } catch(e) {
    console.error(page.url(), (await page.locator('body').innerText()).slice(-420));
    if(out)await page.screenshot({path:out+'/error.png'});
    throw e;
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
