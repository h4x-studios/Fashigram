const fs = require('node:fs');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { PGlite } = require(process.env.PGLITE_TEST || '@electric-sql/pglite');
const read = path => fs.readFileSync(path, 'utf8').replaceAll('\r', '');

async function lab(run) {
  const db = await PGlite.create();
  const sql = (q, values = []) => db.query(q, values);
  const first = async (...args) => Object.values((await sql(...args)).rows[0] ?? {})[0];
  try {
    // Reuse the synthetic lab fixture and the checked-in baseline. Never connect to a hosted database.
    const fixture = read(process.env.FASHIGRAM_FIXTURE).replace(/^alter database .*$/m, '').replace(/^\\.*$/gm, '');
    await db.exec(fixture + `
      create table auth.sessions(id uuid primary key, user_id uuid references auth.users, not_after timestamptz);
      create table storage.buckets(id text, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    `);
    await db.exec('begin;\n' + read(process.env.FASHIGRAM_BASELINE).replaceAll('https://wrxxqwmljysyxgrnlclo.supabase.co','http://127.0.0.1:3273') + '\ncommit;');
    await db.exec(read(__dirname + '/../web/supabase/migrations/20261217040000_fashigram_p0.sql'));

    await db.exec(read(__dirname + '/../web/supabase/migrations/20261217050000_visual_refresh.sql'));
    const as = async (role, claims = {}, headers = {}) => {
      await db.exec(`reset role; set role ${role};`);
      await sql("select set_config('request.jwt.claims',$1,false),set_config('request.headers',$2,false)",
        [JSON.stringify({role, ...claims}), JSON.stringify(headers)]);
    };
    const guest = () => as('anon');
    const use = token => as('anon', {}, {'x-fashigram-session':token});
    async function session(n, name) {
      const sub = '00000000-0000-4000-8000-00000000000' + n;
      const sid = randomUUID();
      await db.exec('reset role');
      await sql('insert into auth.sessions values ($1,$2,null)', [sid,sub]);
      await as('authenticated', {sub, session_id:sid, is_anonymous:false});
      const verifier = randomBytes(32).toString('hex');
      const code = await first("select fg_approve(encode(sha256(convert_to($1,'UTF8')),'hex'), auth.uid())",[verifier]);
      await guest();
      const token = await first('select fg_exchange($1,$2)', [code,verifier]);
      await use(token);
      const id = await first('select fg_id()');
      assert.ok(id && id !== sub);
      await sql('insert into fg_users(id,username) values($1,$2)', [id,name]);
      return {id,token};
    }

    const owner = await session(1,'alpha');
    const invited = await session(2,'bravo');
    const other = await session(4,'delta');
    await db.exec('reset role');
    // Mirror only the columns exercised by this feature. All accounts, tokens and shares are disposable.
    await db.exec(`
      update profiles set is_public_closet_enabled=true;
      alter table wardrobe_items add column id uuid primary key default gen_random_uuid(),
        add column name text,add column category text,add column visibility text default 'private',
        add column lifecycle_status text default 'active',add column deleted_at timestamptz,
        add column primary_image_id uuid,add column updated_at timestamptz default now();
      create table item_images(id uuid primary key,user_id uuid,wardrobe_item_id uuid,storage_path text);
      create table outfit_layout_snapshots(id uuid primary key,user_id uuid,outfit_draft_id uuid);
      create table outfit_layout_snapshot_items(id uuid primary key default gen_random_uuid(),snapshot_id uuid,
        wardrobe_item_id uuid,item_image_id uuid,slot text,x_position numeric,y_position numeric,
        scale numeric,rotation numeric,sort_order int);
      create table coord_shares(id uuid primary key default gen_random_uuid(),user_id uuid,outfit_draft_id uuid,
        layout_snapshot_id uuid,share_token text,title text,status text default 'active',
        visibility text default 'unlisted',published_at timestamptz default now(),unpublished_at timestamptz,
        updated_at timestamptz default now());
    `);
    await db.exec(read(__dirname+'/../web/supabase/migrations/20261217050335_street_snap_credits.sql'));
    const sample=process.env.SNAP_SAMPLE ? JSON.parse(read(process.env.SNAP_SAMPLE)) :
      {id:randomUUID(),name:'Sample skirt',category:'SK',slot:'main_piece',x_position:50,y_position:45,rotation:0,scale:1,sort_order:0};
    const account='00000000-0000-4000-8000-000000000001';
    const {id,name,category}=sample;
    const media=randomUUID(),draft=randomUUID(),snap=randomUUID(),token=randomBytes(48).toString('base64url');
    await sql("insert into wardrobe_items(id,user_id,name,category,visibility,primary_image_id) values($1,$2,$3,$4,'public',$5)",[id,account,name,category,media]);
    await sql("insert into item_images values($1,$2,$3,'local/sample.jpg')",[media,account,id]);
    await sql("insert into outfit_layout_snapshots values($1,$2,$3)",[snap,account,draft]);
    await sql("insert into outfit_layout_snapshot_items(snapshot_id,wardrobe_item_id,slot,x_position,y_position,rotation,scale,sort_order) values($1,$2,$3,$4,$5,$6,$7,$8)",
      [snap,id,sample.slot,sample.x_position,sample.y_position,sample.rotation,sample.scale,sample.sort_order]);
    await sql("insert into coord_shares(user_id,outfit_draft_id,layout_snapshot_id,share_token,title) values($1,$2,$3,$4,'Studio test look')",[account,draft,snap,token]);
    const admin=async(q,v)=>{await db.exec('reset role');return sql(q,v)};
    const picker=()=>first("select fg_picker('',0)");
    await use(owner.token);
    assert.deepEqual((await picker()).map(r=>r.name),[name]);
    await admin("update coord_shares set visibility='public'");
    await use(owner.token);
    const [coord,piece]=await picker();
    assert.equal(coord.members[0],piece.ref);
    const path=owner.id+'/'+randomUUID()+'.png';
    const image={path,url:'http://127.0.0.1:3273/storage/v1/object/public/fashigram-post-images/'+path};
    const credits={coord:{ref:coord.ref},pieces:[{ref:piece.ref,label:name,pins:[{photo:0,x:.5,y:.45,dx:.7,dy:.4}]}]};
    const publish=(body=credits,k=randomUUID())=>first("select fg_publish_look($1,'Punk','A test','Everywhere',$2,'Street Punk',$3)",[k,JSON.stringify([image]),JSON.stringify(body)]);
    await run({db,sql,first,admin,use,guest,owner,other,invited,picker,publish,credits,piece,coord,image,id,media,name,snap,account,token});
  } finally { await db.close(); }
}
module.exports=lab;
