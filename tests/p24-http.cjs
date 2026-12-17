// Loopback-only transport for both Next servers. No hosted keys, no persistent accounts.
const http=require('node:http');
const fs=require('node:fs');
const crypto=require('node:crypto');
const path=require('node:path');
const root='http://127.0.0.1:3273';
const tableRPC={
 fg_id:[],fg_credits:['post','edit'],fg_picker:['q','skip'],fg_resolve:['kind','ref'],
 fg_publish_post:['key','style','caption','country','images','substyle'],
 fg_publish_look:['key','style','caption','country','images','substyle','credits'],
 fg_save_credits:['post','revision','key','credits']
};
module.exports=async function adapter(lab,run){
 const {sql,first,admin,use,guest,account,id,snap,token,owner,media}=lab;
 const sample=fs.readFileSync(process.env.SNAP_PHOTO||path.join(__dirname,'../docs/street-snap/assets/snap.png'));
 const photo=fs.readFileSync(path.join(__dirname,'../docs/street-snap/assets/snap.png'));
 const stored=new Map([[lab.image.path,sample]]);
 const type=sample[0]===137?'image/png':sample[0]===255?'image/jpeg':'image/webp';
 const image={id:media,storage_path:'local/sample.jpg',image_type:'photo',sort_order:0,is_primary:true};
 async function serve(req,res) {
   const url=new URL(req.url,root);
   const q=url.searchParams;
   const reply=(data,status=200)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
   const contents=[];
   for await (const chunk of req) contents.push(chunk);
   const body=contents.length?JSON.parse(Buffer.concat(contents).toString()):{};
   const route=url.pathname;
   if (route==='/post-photo.png'||route.startsWith('/storage/v1/object/public/fashigram-post-images/')) {const bytes=stored.get(route.split('/').slice(-2).join('/'))||photo;res.writeHead(200,{'Content-Type':bytes===photo?'image/png':type});res.end(bytes);return;}
   const rpc=route.split('/').pop();
   if (req.headers['x-fashigram-session']) await use(req.headers['x-fashigram-session']);
   else await guest();
   if(route.startsWith('/rest/v1/rpc/')&&Object.hasOwn(tableRPC,rpc)){
     const args=tableRPC[rpc].map(k=>body['p_'+k]).map(v=>typeof v==='object'&&v!==null?JSON.stringify(v):v);
     const placeholders=args.map((_,i)=>'$'+(i+1)).join(',');
     return reply(await first('select public.'+rpc+'('+placeholders+')',args));
   }
   const eq=k=>q.get(k)?.slice(3);
   const rows=async(...args)=>(await sql(...args)).rows;
   if(route==='/rest/v1/fg_users')return reply(await rows('select * from fg_users where id=$1',[eq('id')]));
   if(route==='/rest/v1/fg_posts'){
     const posts=await rows('select p.*,json_build_object(\'username\',u.username,\'avatar_url\',u.avatar_url) as "user" from fg_posts p join fg_users u on u.id=p.user_id where ($1::uuid is null or p.id=$1) order by p.created_at desc',[eq('id')||null]);
     for(const p of posts) p.post_images=(await rows('select order_index,description,url from fg_post_images where post_id=$1',[p.id]));
     return reply(eq('id')?posts[0]:posts);
   }
   if(route==='/rest/v1/fg_post_genre_votes') {
     if(req.method==='POST'){
       await sql('insert into fg_post_genre_votes(post_id,user_id,genre,vote_type) values($1,$2,$3,$4)',[body.post_id,body.user_id,body.genre,body.vote_type]);return reply(null);
     }
     if(req.method==='DELETE'){
       await sql('delete from fg_post_genre_votes where post_id=$1 and user_id=$2 and genre=$3',[eq('post_id'),eq('user_id'),eq('genre')]);return reply(null);
     }
     return reply(await rows('select * from fg_post_genre_votes where ($1::uuid is null or post_id=$1)',[eq('post_id')||null]));
   }
   // Minimal anonymous Coordex reads for the staging public item and coordinate pages.
   const item=(await admin("select id,user_id,name,category,visibility,lifecycle_status from wardrobe_items where id=$1 and visibility='public' and lifecycle_status='active' and deleted_at is null",[id])).rows[0];
   const share=(await admin("select title,published_at from coord_shares where share_token=$1 and visibility='public' and status='active' and unpublished_at is null",[token])).rows[0];
   if(route==='/rest/v1/wardrobe_items')return reply(item&&eq('id')===id?[{...item,created_at:'2026-01-01',item_images:[image]}]:[]);
   if(route==='/rest/v1/item_images'&&item&&q.get('id')==='in.('+media+')')return reply([{...image,wardrobe_item_id:id}]);
   if(route==='/rest/v1/item_images')return reply(item&&eq('id')===media&&eq('wardrobe_item_id')===id?[image]:[]);
   if(route==='/rest/v1/public_closet_profile_portraits'||route==='/rest/v1/public_profiles')return reply([{username:'alpha'}]);
   if(route==='/rest/v1/coord_shares')return reply(share&&eq('share_token')===token?[{user_id:account,layout_snapshot_id:snap}]:[]);
   if(route==='/rest/v1/rpc/get_public_coord_by_token'){
     if(!share||body.p_share_token!==token)return reply(null);
     const items=await rows(`select si.id as "snapshotItemId",slot,x_position::float as "xPosition",y_position::float as "yPosition",
       scale::float,rotation::float,sort_order as "sortOrder",item_image_id as "itemImageId",w.name,w.category,i.storage_path as "_storagePath"
       from outfit_layout_snapshot_items si join wardrobe_items w on w.id=si.wardrobe_item_id
       left join item_images i on i.id=si.item_image_id where snapshot_id=$1 order by sort_order`,[snap]);
     return reply({title:share.title,items,publishedAt:share.published_at});
   }
   if(route==='/rest/v1/outfit_layout_snapshot_items')return reply(share&&item&&eq('snapshot_id')===snap?
     (await rows('select id,wardrobe_item_id from outfit_layout_snapshot_items where snapshot_id=$1',[snap])).map(i=>({...i,wardrobe_items:item})):[]);
   if(item&&route==='/storage/v1/object/sign/wardrobe-items')return reply([{path:image.storage_path,signedURL:'/object/sign/wardrobe-items/local/sample.jpg?token=local'}]);
   if(item&&route.startsWith('/storage/v1/object/')&&route.endsWith('/wardrobe-items/local/sample.jpg')){
     res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(sample);return;
   }
   if(route.startsWith('/rest/v1/')&&!route.includes('/rpc/'))return reply([]);
   console.warn('Unsupported local request',route.slice(0,48));
   reply(null,404);
 }
 let queue=Promise.resolve();
 const server=http.createServer((req,res)=>{
    queue=queue.then(()=>serve(req,res)).catch(e=>{
      console.error('Local request failed',req.url.split('?')[0].slice(0,48),e.code,e.message?.slice(0,80));
      res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({code:e.code,message:'Local request failed'}));
    });
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(3273,'127.0.0.1',resolve)});
 try {await run({owner,root,upload(){
    const key=owner.id+'/'+crypto.randomUUID()+'.png';
    stored.set(key,stored.size===1?photo:sample);
    // The lab remaps the image origin in P1’s storage policy to loopback.
    // Uploaded bytes and returned photos stay entirely on loopback.
    return {path:key,url:lab.image.url.replace(lab.image.path,key),signedUrl:root+'/put'};
 }})}finally{server.closeAllConnections();server.close();}
};
