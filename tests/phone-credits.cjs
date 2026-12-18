/**
 * Start the isolated, credits-enabled build with FASHIGRAM_SNAP_LAB=1 on 3271.
 * All public and account data is synthetic. No live image downloads or writes.
 */
const assert = require('node:assert/strict');

const origin='http://127.0.0.1:3271';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const post={
  id:'11000000-0000-4000-8000-000000000001',
  user_id:'21000000-0000-4000-8000-000000000001',
  user:{username:'mika',avatar_url:null},declared_genre:'Goth',
  created_at:'2026-01-01T00:00:00Z',caption:'An offline test',
  post_images:[{url:origin+'/api/preview/1',order_index:0}]
};
const pieces=Array.from({length:60},(_,i)=>({
  ref:'31000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),
  label:'Piece '+(i+1),name:'Test item '+(i+1),image:i===0,category:'Bag',
  pins:[{photo:0,x:.4,y:.4,dx:.5,dy:.5}]
}));

async function run(){
  const {chromium} = require(process.env.PW_TEST || 'playwright-core');
  const browser=await chromium.launch({executablePath:process.env.CHROME_TEST,headless:true});
  try {
    const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    page.setDefaultTimeout(7500);
    let creditStatus=200,photoStatus=503,reads=0,visible=60;
    const unexpected=[];
    page.on('pageerror',e=>unexpected.push(e.message));
    await page.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url()),p=url.pathname;
      if(url.origin!==origin || request.method()!=='GET') {unexpected.push(request.method()+' '+p);return route.abort();}
      if(p==='/api/session')return route.fulfill({json:null});
      if(p==='/api/data/posts')return route.fulfill({json:post});
      if(p==='/api/data/post_genre_votes')return route.fulfill({json:[]});
      if(p==='/api/preview/1')return route.fulfill({contentType:'image/png',body:png});
      if(p==='/api/posts/'+post.id+'/credits'){
        reads++;
        return route.fulfill({status:creditStatus,json:{pieces:pieces.slice(0,visible),coord:null}});
      }
      if(p==='/go/photo/'+pieces[0].ref)return route.fulfill(photoStatus===200 ? {contentType:'image/png',body:png} : {status:photoStatus,body:''});
      if(p.startsWith('/api/')||p.startsWith('/go/')){unexpected.push(p);return route.abort();}
      return route.continue();
    });
    const button=name=>page.getByRole('button',{name,exact:true});
    const refresh=async()=>page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    const dialog=page.getByRole('dialog',{name:'What I wore'});
    const heading=n=>dialog.getByRole('heading',{name:'Test item '+n,exact:true});
    const summary=page.getByRole('region',{name:'Outfit credits'});
    const pin=button('1. Piece 1');
    await page.goto(origin+'/post/'+post.id);
    await pin.waitFor();
    for(const [width,height] of [[320,568],[390,844]]){
      await page.setViewportSize({width,height});
      const rows=summary.locator('ol button');
      assert.equal(await rows.count(),9);
      assert.ok(await rows.evaluateAll(nodes=>nodes.every(b=>b.offsetHeight>=44)));
      assert.ok((await page.getByRole('link',{name:'mika',exact:true}).boundingBox()).height>=44);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await button('See all 60 pieces').click();
    const all=dialog.locator('ol button');
    await all.last().waitFor();
    assert.equal(await all.count(),60);
    await all.last().click();
    await heading(60).waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.activeElement?.matches('button') && document.activeElement.textContent.includes('See all 60 pieces'));

    await pin.click();
    await button('Retry photo').waitFor();
    const before=reads;
    photoStatus=200;
    await button('Retry photo').click();
    await dialog.getByAltText('Test item 1').evaluate(img=>img.decode());
    assert.ok(reads>before,'Thumbnail retry must reauthorize first');
    await button('Next piece').click();
    await heading(2).waitFor();

    creditStatus=503;
    await refresh();
    await dialog.getByRole('button',{name:'Retry credits'}).waitFor();
    assert.deepEqual(await dialog.getByRole('link').evaluateAll(links=>links.map(link=>link.getAttribute('href'))),['/profile/mika']);
    assert.equal(await page.locator('[href^="/go/"],img[src^="/go/"]').count(),0);
    assert.equal(await page.getByText('Piece 1',{exact:true}).count(),0);
    assert.equal(await heading(2).count(),0);
    creditStatus=200;
    await button('Retry credits').click();
    await heading(2).waitFor();
    assert.equal(await dialog.getByRole('link',{name:'View item in Coordex'}).getAttribute('href'),'/go/piece/'+pieces[1].ref);
    await button('Close outfit').click();
    await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='1. Piece 1');

    await pin.click();
    await heading(1).waitFor();
    creditStatus=403;
    await refresh();
    await dialog.waitFor({state:'detached'});
    assert.equal(await summary.count(),0);
    assert.equal(await button('Retry credits').count(),0);

    creditStatus=503;
    await refresh();
    await button('Retry credits').waitFor();
    creditStatus=200;
    await button('Retry credits').click();
    await pin.waitFor();
    visible=0;
    await refresh();
    await pin.waitFor({state:'detached'});
    assert.equal(await button('Retry credits').count(),0);
    assert.deepEqual(unexpected,[]);
    console.log('PASS phone credit targets, 60 pieces, photo retry, 503 recovery, selected item and focus restoration, 403 and withdrawal');
  }finally{await browser.close();}
}

// Use the actual Fashigram route and a stub CoorDex image response.
async function testPreviewRoute(){
  const fs=require('node:fs'),path=require('node:path');
  const ts=require('../web/node_modules/typescript'),sharp=require('../web/node_modules/sharp');
  const source=fs.readFileSync(path.join(__dirname,'../web/src/app/go/[kind]/[ref]/route.ts'),'utf8');
  const {outputText,diagnostics}=ts.transpileModule(source,{
    fileName:'route.ts',reportDiagnostics:true,
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
  });
  assert.equal(diagnostics.length,0);
  const logs=[],out={},env={},calls=[];
  const bytes=await sharp({create:{width:480,height:240,channels:3,background:'#EEE'}}).webp().toBuffer();
  const token='b'.repeat(72),handle='a'.repeat(64);
  let scenario='ok',sessionReads=0;
  const adapter={
    snapEnabled:true,coordex:'https://example.invalid/x',privateHeaders:{'Cache-Control':'private, no-store'},
    async connectionHeaders(){
      sessionReads++;
      return scenario==='choice-session'?{}:{apikey:'do-not-forward','X-Fashigram-Session':token};
    }
  };
  async function upstream(url,init){
    calls.push({url,init});
    if(scenario==='preview-request')throw new Error('Offline');
    if(scenario==='preview-response')return new Response('private detail',{status:404});
    const headers={'Content-Type':scenario==='wrong-type'?'text/html':'image/webp','Set-Cookie':'do-not-forward'};
    if(scenario==='preview-size')return new Response(new Uint8Array(2097153),{headers});
    return new Response(scenario==='preview-format'?'invalid':bytes,{headers});
  }
  Function('exports','require','process','console','fetch',outputText)(
    out,id=>{assert.equal(id,'@/supabase/shared');return adapter;},{env},{warn:(tag,obj)=>logs.push({tag,...obj})},upstream
  );
  const read=(kind='photo',ref=pieces[0].ref)=>out.GET(
    new Request('https://example.invalid',{headers:{cookie:'unrelated',authorization:'ignored'}}),
    {params:Promise.resolve({kind,ref})});
  const response=await read();
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/webp');
  assert.equal(response.headers.get('cache-control'),'private, no-store');
  assert.equal(response.headers.has('set-cookie'),false);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
  assert.equal(calls[0].url,adapter.coordex+'/api/shared-image/?snap='+pieces[0].ref);
  assert.deepEqual(calls[0].init.headers,{Accept:'image/webp'});
  assert.equal(calls[0].init.cache,'no-store');
  assert.equal(calls[0].init.redirect,'error');
  assert.equal(sessionReads,0);
  scenario='preview-response';
  const withheld=await read();
  assert.equal(withheld.status,404);
  assert.equal(withheld.headers.has('X-Request-Id'),false);
  const message=await withheld.text();
  assert.ok(!message.includes('private detail'));
  assert.equal(logs.length,0);
  scenario='wrong-type';
  assert.equal((await read()).status,404);
  env.FG_CREDIT_DIAGNOSTICS='1';
  for(scenario of ['preview-request','preview-response','preview-size','preview-format','choice-session']){
    const choice=scenario==='choice-session';
    const before=calls.length;
    const failed=choice?await read('choice',handle):await read();
    assert.equal(failed.status,404);
    assert.equal(await failed.text(),message);
    const requestId=failed.headers.get('X-Request-Id');
    assert.match(requestId,/^[a-f0-9-]{36}$/);
    assert.deepEqual(logs.pop(),{tag:'fg.credit.preview',requestId,stage:scenario,kind:choice?'choice':'photo'});
    assert.equal(calls.length,before+(choice?0:1));
  }
  scenario='ok';
  assert.equal((await read('choice',handle)).status,200);
  assert.equal(calls.at(-1).url,adapter.coordex+'/api/shared-image/?choice='+handle);
  assert.deepEqual(calls.at(-1).init.headers,{Accept:'image/webp','X-Fashigram-Session':token});
  assert.equal(sessionReads,2);
  const before=calls.length;
  assert.equal((await read('photo','invalid')).status,404);
  assert.equal(calls.length,before);
  console.log('PASS scoped WebP proxy, isolated picker sessions, response limits, revocation and opaque failure');
}

testPreviewRoute().then(()=>process.argv.includes('--route-only')?undefined:run())
  .catch(e=>{console.error(e);process.exitCode=1;});
