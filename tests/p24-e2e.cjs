const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require(process.env.PW_TEST || 'playwright-core');
const base='http://127.0.0.1:3271';
const lab=require('./p24-lab.cjs');
const adapter=require('./p24-http.cjs');
const shot=async(p,n)=>{if(process.env.SNAP_OUT)await p.screenshot({path:path.join(process.env.SNAP_OUT,'p24-'+n+'.png'),animations:'disabled'})};
lab(async db=>adapter(db,async({owner,root,upload})=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_TEST});
 const ctx=await browser.newContext({viewport:{width:1181,height:1170},reducedMotion:'reduce'});
 const errors=[];
 ctx.on('page',page=>{page.on('pageerror',err=>errors.push(err.message.slice(0,130)));page.on('response',r=>{if(r.status()>=400)console.log('Response',r.status(),new URL(r.url()).pathname.slice(0,36));});});
 await ctx.route('**/*',route=>{
   const url=new URL(route.request().url());
   if (![base,root,'http://localhost:3272','http://127.0.0.1:3272'].includes(url.origin)){
     if(route.request().resourceType()!=='font') errors.push('external '+url.origin);
     return route.abort();
   }
   if(url.pathname==='/api/upload')return route.fulfill({json:upload()});
   if(url.pathname==='/put')return route.fulfill({headers:{'Access-Control-Allow-Origin':base,'Access-Control-Allow-Methods':'PUT','Access-Control-Allow-Headers':'content-type'},status:200});
   return route.continue();
 });
 const page=await ctx.newPage();
 page.setDefaultTimeout(12000);
 const btn=(name,p=page)=>p.getByRole('button',{name,exact:true});
 const click=name=>btn(name).click();
 const content=async p=>(await p.locator('body').innerText()).slice(0,440);
 try {
   await ctx.addCookies([{name:'__Host-fg',value:owner.token,domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
   await page.goto(base+'/create');
   await page.locator('input[type=file]').setInputFiles([1,2].map(n=>({name:n+'.png',mimeType:'image/png',buffer:fs.readFileSync(n===2&&process.env.SNAP_PHOTO?process.env.SNAP_PHOTO:path.join(__dirname,'../docs/street-snap/assets/snap.png'))})));
   await page.locator('#post-style').fill('Punk');
   await page.selectOption('#substyle','Street Punk');
   await page.locator('#caption').fill('Local wardrobe integration test');
   await click('What I wore · Add from Coordex');
   const sel=page.getByRole('dialog');
   await sel.getByRole('checkbox',{name:/Studio test look/}).check();
   await sel.getByRole('checkbox',{name:new RegExp(db.name)}).check();
   await click('Pin to photo');await click('Photo 2');
   await btn('Position '+db.name).click();
   await btn('Position '+db.name).press('ArrowDown');
   await click('Done');
   await shot(page,'editor');
   await click('Review credits');
   await sel.getByText('Pinned on photo 2').waitFor();
   await click('Use these credits');
   await click('Move photo 2 earlier');
   await click('Post');

   await page.waitForURL('**/post/*',{timeout:15000});
   const post=page.url(),api=base+'/api/posts/'+post.split('/').pop()+'/credits';
   const response=await ctx.request.get(api);
   const result=await response.json();
   assert.equal(result.pieces[0].pins[0].photo,0);
   assert.equal(result.pieces[0].name,db.name);
   assert.equal(result.pieces[0].inCoord,true);
   assert.ok(!JSON.stringify(result).includes(db.token)&&!JSON.stringify(result).includes(db.account));
   console.log('PASS create, two photos, pin remap, approved selection and scoped read');
   await page.reload();
   await page.getByRole('button',{name:/What I wore/i}).click();
   await page.locator('dialog[open] li img').first().evaluate(img=>img.decode());
   assert.ok(await page.locator('dialog[open] li img').first().evaluate(img=>img.naturalWidth>0));
   await shot(page,'outfit');
   await page.keyboard.press('Escape');
   await click('Hide numbers');
   await click('Show numbers');
   await click('Show photo 2');
   assert.equal(await btn('Hide numbers').count(),0);
   await click('Show photo 1');
   await click('1. '+db.name);
   await sel.locator('img[src*="/go/photo/"]').evaluate(img=>img.decode());
   await shot(page,'piece');
   async function openLink(text) {
     const [tab]=await Promise.all([ctx.waitForEvent('page',{timeout:45000}),page.getByRole('link',{name:text}).click()]);
     await tab.waitForLoadState('domcontentloaded',{timeout:45000});
     return tab;
   }
   const item=await openLink('View item in Coordex');
   await item.getByRole('link',{name:/Worn in · Studio test look/}).waitFor({timeout:16000});
   assert.ok(item.url().includes('/x/item/'+db.id+'/'));
   assert.ok((await item.locator('body').innerText()).toLowerCase().includes(db.name.toLowerCase()));
   await shot(item,'coordex-item');
   await item.getByRole('link',{name:/Worn in · Studio test look/}).click({timeout:40000});
   await item.getByRole('heading',{name:'Studio test look'}).waitFor({timeout:40000});
   assert.ok(item.url().includes('/x/coord/'+db.token));
   assert.ok((await item.locator('body').innerText()).toLowerCase().includes(db.name.toLowerCase()));
   await item.getByAltText(db.name,{exact:true}).first().evaluate(img=>img.decode(),null,{timeout:6500});
   await shot(item,'coordex-coordinate');
   await item.close();
   await click('All pieces');
   const coord=await openLink('View in Coordex');
   await coord.getByRole('heading',{name:'Studio test look'}).waitFor();
   assert.ok(coord.url().includes('/x/coord/'+db.token));
   await coord.close();
   await page.keyboard.press('Escape');
   console.log('PASS photo marker, modal, thumbnail, actual Coordex item, exact coordinate by both routes');
   await click('Edit credits');
   await page.getByLabel('Label for '+db.name).fill('Skirt');
   await click('Review credits');await click('Save credits');
   await btn('1. Skirt').waitFor();
   await ctx.clearCookies();
   await page.reload();await btn('1. Skirt').waitFor();
   assert.equal(await btn('Edit credits').count(),0);
   assert.equal((await ctx.request.get(api+'?edit=1')).status(),403);
   assert.equal((await ctx.request.get(base+'/api/credits/picker')).status(),403);
   assert.equal((await ctx.request.put(api,{headers:{origin:'http://unrelated.invalid'},data:{}})).status(),403);
   await shot(page,'post');
   for(const width of [320,390,768,1366]){
     await page.setViewportSize({width,height:width<400?844:900});
     await page.emulateMedia({colorScheme:width===320?'dark':'light'});
     await page.getByRole('button',{name:/^1\s*Skirt$/i}).click();
     await sel.getByRole('link',{name:'View item in Coordex'}).waitFor();
     assert.ok(await sel.evaluate(d=>d.scrollWidth<=d.clientWidth+1 && document.body.scrollWidth<=innerWidth));
     await sel.locator('img[src*="/go/photo/"]').evaluate(img=>img.decode());
     if(width<400) await shot(page,'phone-'+width);
     await click('Close outfit');
   }
   // Supplement the single real item with eight local pieces to stress the print layout.
   const names=['Star clips','Heart chains','Cat tee','Mesh top','Eyelet belt','Star bag','Leg warmers','Platforms'];
   await db.admin("insert into wardrobe_items(user_id,name,category,visibility) select $1,unnest($2::text[]),'Other','public'",[db.account,names]);
   await db.use(owner.token);
   const catalog=await db.picker();
   const rows=names.map(label=>({ref:catalog.find(x=>x.name===label).ref,label,pins:[]}));
   rows.splice(5,0,db.credits.pieces[0]);
   for (const [n,p] of rows.entries()) {
     const x=.2+(n%3)*.3,y=.2+Math.floor(n/3)*.3;
     p.pins=[{photo:0,x,y,dx:x,dy:y}];
   }
   const many=await db.publish({...db.credits,pieces:rows});
   await page.goto(base+'/post/'+many);
   const list=page.getByRole('region',{name:'Outfit credits'}).getByRole('listitem');
   await list.last().waitFor();
   assert.equal(await list.count(),9);
   for (const width of [1181,390,320]){
     await page.setViewportSize({width,height:width>390?1170:844});
     const lines=await list.evaluateAll(nodes=>new Set(nodes.map(n=>n.offsetTop)).size);
     assert.equal(lines,width>390?2:3);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await list.first().getByRole('button').click();
   assert.equal(await sel.getByText('Coordinate name').count(),0);
   await page.keyboard.press('ArrowRight');
   await sel.getByRole('heading',{name:'Heart chains'}).waitFor();
   await click('All pieces');
   await sel.getByRole('button',{name:/Cat skirt|Sample skirt/}).click();
   await sel.getByText('Coordinate name').waitFor();
   await page.keyboard.press('Escape');
   console.log('PASS nine-piece caption, keyboard, grid, extra accessory without a false coordinate link');
   await page.goto(post);
   await page.getByRole('button',{name:/What I wore/i}).waitFor();
   const latest=await (await ctx.request.get(api)).json();
   const link=base+'/go/piece/'+latest.pieces[0].ref;
   assert.equal((await ctx.request.get(link,{maxRedirects:0})).status(),307);
   await db.admin("update wardrobe_items set visibility='private' where id=$1",[db.id]);
   assert.equal((await ctx.request.get(link,{maxRedirects:0})).status(),404);
   assert.equal((await ctx.request.get(base+'/go/photo/'+latest.pieces[0].ref)).status(),404);
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await page.getByRole('button',{name:/What I wore/i}).waitFor({state:'detached'});
   assert.deepEqual(errors,[]);
   console.log('PASS author edit, guest, wrong origin, dark/light, mobile, focus refresh, stale links and revocation');
 }catch(e){
   for(const p of ctx.pages()) {console.log('Page',new URL(p.url()).pathname.slice(0,14),await content(p).catch(()=>''));}
   console.log('Browser errors',errors.slice(0,4),await page.locator('dialog[open] img').evaluateAll(imgs=>imgs.map(img=>img.src.slice(0,48))));
   await shot(page,'error');throw e;
 }finally{await browser.close()}
})).catch(e=>{console.error(e.message.slice(0,620),e.stack.split('\n').filter(l=>l.includes('p24-e2e')).slice(-2));process.exitCode=1});
