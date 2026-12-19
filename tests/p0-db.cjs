const fs = require('node:fs');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { PGlite } = require(process.env.PGLITE_TEST || '@electric-sql/pglite');
const read = path => fs.readFileSync(path, 'utf8').replaceAll('\r', '');

async function test() {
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
    await db.exec('begin;\n' + read(process.env.FASHIGRAM_BASELINE) + '\ncommit;');
    await db.exec(read(__dirname + '/../web/supabase/migrations/20261217040000_fashigram_p0.sql'));

    await db.exec(read(__dirname + '/../web/supabase/migrations/20261217050000_visual_refresh.sql'));
    await db.exec(read(__dirname + '/../web/supabase/migrations/20261218230908_circle_owner_delete.sql'));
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
    const key = randomUUID();
    const images = [1,2,3].map(() => {
      const path = owner.id + '/' + randomUUID() + '.png';
      return {path, url:'https://wrxxqwmljysyxgrnlclo.supabase.co/storage/v1/object/public/fashigram-post-images/' + path};
    });
    const publish = (id=key, pictures=images, style='Lolita') =>
      first("select fg_publish_post($1,$2,'Hello','Everywhere',$3)", [id,style,JSON.stringify(pictures)]);
    const counts = async () => (await sql("select (select count(*) from fg_posts)::int as posts, (select count(*) from fg_post_images)::int as images, (select count(*) from fg_post_genre_votes)::int as votes")).rows[0];
    await guest();
    await assert.rejects(publish(), {code:'42501'});
    await use(other.token);
    await assert.rejects(publish(), {code:'42501'});
    await use(owner.token);
    await assert.rejects(publish(key,[]), {code:'22023'});
    await assert.rejects(publish(key,[...images,images[0]]), {code:'22023'});
    await assert.rejects(publish(key,images,''), {code:'23514'});
    await assert.rejects(publish(key,[images[0],{...images[1],url:'https://invalid.local/'}]), {code:'42501'});
    assert.deepEqual(await counts(), {posts:0,images:0,votes:0});

    // Inject errors at each write. Every failed publication must leave all three tables unchanged.
    for (const table of ['fg_posts','fg_post_images','fg_post_genre_votes']) {
      await db.exec(`reset role; create function public.stop_write() returns trigger language plpgsql as $$
        begin raise exception 'test interruption'; end $$;
        create trigger fail before insert on public.${table} for each row execute function public.stop_write();`);
      await use(owner.token);
      await assert.rejects(publish(), /test interruption/);
      assert.deepEqual(await counts(), {posts:0,images:0,votes:0});
      await db.exec(`reset role; drop trigger fail on public.${table}; drop function public.stop_write();`);
    }
    await use(owner.token);
    const post = await publish();
    assert.equal(await publish(), post);
    await assert.rejects(publish(key,images,'Goth'), {code:'23505'});
    assert.deepEqual(await counts(), {posts:1,images:3,votes:1});
    assert.deepEqual((await sql('select storage_path from fg_post_images order by order_index')).rows.map(r=>r.storage_path), images.map(i=>i.path));
    assert.equal(await first('select vote_type from fg_post_genre_votes'), 'DECLARED');
    await sql('delete from fg_post_genre_votes where post_id=$1',[post]);
    assert.equal(await publish(),post);
    assert.equal((await counts()).votes,0);
    assert.ok(await publish(randomUUID(), images.slice(0,1)));
    assert.ok(await publish(randomUUID(), images.slice(0,2)));
    console.log('PASS scoped sessions, image limits/order, three rollback points, replay, changed submissions and undo');

    // Exercise the actual browser store and Next handler together. The RPC adapter
    // substitutes the in-memory database for PostgREST without bypassing its RLS.
    const ts = require('../web/node_modules/typescript');
    function compile(file, modules, fetch = () => assert.fail('Unexpected network request')) {
      const result = ts.transpileModule(read(__dirname + '/../web/src/app/' + file), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
      });
      const exports = {};
      Function('exports', 'require', 'fetch', result.outputText)(exports, name => {
        assert.ok(Object.hasOwn(modules, name), name);
        return modules[name];
      }, fetch);
      return exports;
    }
    const origin = 'http://127.0.0.1:3261';
    const server = {
      origin, isTrustedWrite: req => new URL(req.url).origin === origin && req.headers.get('origin') === origin,
      privateHeaders: { 'Cache-Control':'private, no-store' },
      async sharedClient() {
        return { async rpc(name, args) {
          assert.equal(name, 'fg_publish_post');
          try {
            const data = await first('select fg_publish_post($1,$2,$3,$4,$5,$6)', [
              args.p_key,args.p_style,args.p_caption,args.p_country,JSON.stringify(args.p_images),args.p_substyle
            ]);
            return {data};
          } catch (error) { return {error}; }
        }};
      }
    };
    const {POST} = compile('api/posts/route.ts', {
      '@/app/data/styles': compile('data/styles.ts',{}), '@/supabase/shared':server
    });
    const send = (body, from = origin) => POST(new Request(origin+'/api/posts', {
      method:'POST', body, headers:{origin:from, 'Content-Type':'application/json'}
    }));
    const taxonomy = compile('data/styles.ts', {});
    const styleVotes = compile('data/styleVotes.ts', {'./styles':taxonomy});
    const {supabaseStore} = compile('supabase-store.ts', {
      '@/supabase/config':{}, './data/styles':taxonomy, './data/styleVotes':styleVotes
    }, (url, options) => {
      assert.equal(url,'/api/posts');
      return send(options.body);
    });
    const draft = {id:key, style:'Lolita',countryName:'Everywhere',caption:'Hello',
      images:images.map(img=>img.url),imagePaths:images.map(img=>img.path)};
    assert.equal((await send('{}','https://unrelated.invalid')).status,403);
    assert.equal((await send('not json')).status,400);
    await assert.rejects(supabaseStore.savePost({...draft, style:'not-a-style'}),/Unable to publish/);
    assert.equal(await supabaseStore.savePost(draft),post);
    await assert.rejects(supabaseStore.savePost({...draft, id:randomUUID(), substyle:'Romantic Goth'}), /Unable to publish/);
    await assert.rejects(first("select fg_publish_post($1,'Lolita','','Everywhere',$2,'Romantic Goth')", [randomUUID(),JSON.stringify(images)]),{code:'23514'});
    const newDraft = {...draft, id:randomUUID(), substyle:'Classic Lolita', descriptions:['Burgundy dress','','Shoes']};
    const newPost = await supabaseStore.savePost(newDraft);
    assert.equal(await supabaseStore.savePost(newDraft),newPost);
    assert.equal(await first('select substyle from fg_posts where id=$1',[newPost]),'Classic Lolita');
    assert.deepEqual((await sql('select description from fg_post_images where post_id=$1 order by order_index',[newPost])).rows.map(i=>i.description),['Burgundy dress',null,'Shoes']);
    await assert.rejects(supabaseStore.savePost({...newDraft,substyle:'Sweet Lolita'}),/Unable to publish/);
    assert.equal(await first('select count(*)::int from fg_post_genre_votes where post_id = $1',[newPost]),1);
    assert.equal(await first('select count(*)::int from fg_post_images where post_id = $1',[newPost]),3);
    await guest();
    await assert.rejects(supabaseStore.savePost(newDraft),/Unable to publish/);
    await use(owner.token);
    console.log('PASS real savePost → Next route → PostgreSQL with local RPC adapter, guest, origin, taxonomy and duplicate checks');

    const { voteKey, groupVotes } = styleVotes;
    const keys = taxonomy.ALL_STYLES.flatMap(style => [style,
      ...taxonomy.getSubstylesForStyle(style).map(child => voteKey(style, child))]);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(keys.every(key => key.length <= 100));
    const punk = voteKey('Punk','Punk Lolita'), lolita = voteKey('Lolita','Punk Lolita');
    const suggest = key => sql("insert into fg_post_genre_votes(post_id,user_id,genre,vote_type) values($1,fg_id(),$2,'SUGGESTED')", [newPost,key]);
    await suggest(lolita);
    await suggest(punk);
    await assert.rejects(suggest(punk),{code:'23505'});
    await use(other.token);
    await suggest(punk);
    await sql("delete from fg_post_genre_votes where post_id=$1 and genre=$2",[newPost,punk]);
    const stored = await sql('select genre as style,user_id as "userId",vote_type as "voteType" from fg_post_genre_votes where post_id=$1',[newPost]);
    const grouped = groupVotes(newDraft, stored.rows, owner.id);
    assert.equal(grouped.count('Lolita'),1);
    assert.equal(grouped.count('Punk'),0);
    assert.equal(grouped.count(punk),1);
    assert.equal(grouped.count(lolita),1);
    assert.deepEqual(grouped.userVotes,new Set(['Lolita',lolita,punk]));
    await use(owner.token);
    console.log('PASS distinct parent and child votes, duplicate protection and independent undo');

    const circle = await first("insert into fg_circles(name,owner_user_id) values('Test',fg_id()) returning id");
    await sql("insert into fg_circle_members(circle_id,user_id,role,status,invited_by_user_id,joined_at) values ($1,fg_id(),'OWNER','ACTIVE',fg_id(),now())", [circle]);
    await sql("insert into fg_circle_members(circle_id,user_id,role,status,invited_by_user_id) values ($1,$2,'MEMBER','INVITED',fg_id())", [circle,invited.id]);
    const accept = () => first("update fg_circle_members set status='ACTIVE', joined_at=now() where circle_id=$1 and user_id=$2 and status='INVITED' returning circle_id",[circle,invited.id]);
    const change = () => first("update fg_circles set name='New name',description='Test edit' where id=$1 returning id", [circle]);
    const remove = () => first('delete from fg_circles where id=$1 returning id', [circle]);
    const feature = () => sql("insert into fg_spotlight_entries(circle_id,post_id,added_by_user_id) values($1,$2,fg_id())",[circle,post]);
    assert.equal(await change(),circle);
    assert.equal(await first('select name from fg_circles where id=$1', [circle]), 'New name');
    assert.equal(await accept(), undefined);
    await guest();
    assert.equal(await accept(),undefined);
    await use(other.token);
    assert.equal(await accept(),undefined);
    await use(invited.token);
    assert.equal(await first("select status from fg_circle_members where user_id=fg_id()"),'INVITED');
    await assert.rejects(feature(),{code:'42501'});
    await assert.rejects(sql("update fg_circle_members set role='OWNER'"),{code:'42501'});
    await assert.rejects(sql("update fg_circle_members set status='ACTIVE'"),{code:'42501'});
    assert.equal(await accept(),circle);
    assert.equal(await accept(),undefined);
    assert.equal(await change(),undefined);
    await feature();
    await assert.rejects(feature(), {code:'23505'});
    assert.equal(await first('select p.user_id from fg_posts p join fg_spotlight_entries e on p.id=e.post_id'),owner.id);
    await use(other.token);
    assert.equal(await first('select count(*)::int from fg_spotlight_entries'),0);
    await use(owner.token);
    assert.equal(await first('delete from fg_spotlight_entries returning post_id'),post);
    await feature();
    await guest();
    assert.equal(await remove(),undefined);
    await use(other.token);
    assert.equal(await remove(),undefined);
    await use(invited.token);
    assert.equal(await remove(),undefined);
    await use(owner.token);
    assert.equal(await remove(),circle);
    await db.exec('reset role');
    assert.equal(await first('select count(*)::int from fg_circle_members where circle_id=$1',[circle]),0);
    assert.equal(await first('select count(*)::int from fg_spotlight_entries where circle_id=$1',[circle]),0);
    assert.equal(await first('select id from fg_posts where id=$1',[post]),post);
    console.log('PASS owner-only circle rename and deletion, cascaded memberships and Spotlight, original post preserved');
    console.log('PASS owner-only edits, invite-only acceptance, no escalation or replay, Spotlight access, attribution and duplicate guard');
  } finally {
    await db.close();
  }
}
test().catch(err => { console.error(err.message, err.code, err.where, err.stack?.split('\n').slice(0,5).join('\n')); process.exitCode=1; });
