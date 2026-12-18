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
    assert.equal(await dialog.getByRole('link').count(),0);
    assert.equal(await page.locator('[href^="/go/"],img[src^="/go/"]').count(),0);
    assert.equal(await page.getByText('Piece 1',{exact:true}).count(),0);
    assert.equal(await heading(2).count(),0);
    creditStatus=200;
    await button('Retry credits').click();
    await heading(2).waitFor();
    assert.equal(await dialog.getByRole('link').getAttribute('href'),'/go/piece/'+pieces[1].ref);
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

// Exercise actual route logic and Sharp using in-memory objects and anonymous clients.
// --route-only runs this section with web dependencies and no running app or browser.
async function testPreviewRoute(){
  const fs=require('node:fs'),path=require('node:path');
  const ts=require('../web/node_modules/typescript'),sharp=require('../web/node_modules/sharp');
  const source=fs.readFileSync(path.join(__dirname,'../web/src/app/go/[kind]/[ref]/route.ts'),'utf8');
  const {outputText,diagnostics}=ts.transpileModule(source,{
    fileName:'route.ts',reportDiagnostics:true,
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
  });
  assert.equal(diagnostics.length,0);
  const logs=[],modes=[],out={},env={};
  const record={id:post.user_id,image:post.id};
  const bytes=await sharp({create:{width:540,height:270,channels:3,background:'#EEE'}}).png().toBuffer();
  let scenario='ok',downloads=0;
  const adapter={
    snapEnabled:true,coordex:'https://example.invalid',privateHeaders:{'Cache-Control':'private, no-store'},
    async sharedClient(guest){
      modes.push(guest);
      return {
        rpc:async()=>({data:scenario==='resolve'?null:scenario==='image-reference'?{}:record}),
        from:()=>({
          select(){return this;},eq(){return this;},
          async maybeSingle(){
            if(scenario==='image-lookup')return {error:new Error('private failure')};
            if(scenario==='image-mapping')return {data:null};
            return {data:{storage_path:scenario==='object-key'?'../invalid':'public/approved-file.png'}};
          }
        }),
        storage:{from:()=>({download:async()=>{
          downloads++;
          if(scenario==='storage-download')return {data:null};
          if(scenario==='object-size')return {data:{size:16*1024*1024}};
          return {data:new Blob([scenario==='webp-transform'?'invalid':bytes])};
        }})}
      };
    }
  };
  const stubs={'@/supabase/shared':adapter,sharp:{default:sharp}};
  Function('exports','require','process','console','fetch',outputText)(
    out,id=>{assert.ok(stubs[id]);return stubs[id];},{env},{warn:(tag,obj)=>logs.push({tag,...obj})},
    ()=>assert.fail('No network access in route test')
  );
  const read=()=>out.GET(new Request('https://example.invalid'),{params:Promise.resolve({kind:'photo',ref:pieces[0].ref})});
  const response=await read();
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/webp');
  assert.equal(response.headers.get('cache-control'),'private, no-store');
  const meta=await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.deepEqual([meta.format,meta.width,meta.height],['webp',480,240]);
  scenario='resolve';
  const withheld=await read();
  assert.equal(withheld.status,404);
  assert.equal(withheld.headers.has('X-Request-Id'),false);
  assert.equal(logs.length,0);
  const message=await withheld.text();
  env.FG_CREDIT_DIAGNOSTICS='1';
  for(scenario of ['resolve','image-reference','image-lookup','image-mapping','object-key','storage-download','object-size','webp-transform']){
    downloads=0;
    const failed=await read();
    assert.equal(failed.status,404);
    assert.equal(await failed.text(),message);
    const requestId=failed.headers.get('X-Request-Id');
    assert.match(requestId,/^[0-9a-f-]{36}$/);
    assert.deepEqual(logs.pop(),{tag:'fg.credit.preview',requestId,stage:scenario,kind:'photo'});
    assert.equal(downloads,['storage-download','object-size','webp-transform'].includes(scenario)?1:0);
  }
  assert.ok(modes.every(guest=>guest===true));
  console.log('PASS anonymous thumbnail WebP generation, all eight diagnostic stages and opaque denial');
}

testPreviewRoute().then(()=>process.argv.includes('--route-only')?undefined:run())
  .catch(e=>{console.error(e);process.exitCode=1;});
