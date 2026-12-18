// Offline check of production origins. No account, network access or database required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('../web/node_modules/typescript');
const id = '12000000-0000-4000-8000-000000000001';
const primary = 'https://fashigram.com';
const legacy = 'https://fashigram.vercel.app';
const blocked = () => { throw Error('Unexpected service access'); };
function load(file, imports, env = {}) {
  const source = fs.readFileSync(path.join(__dirname,'../web/src',file),'utf8');
  const result = ts.transpileModule(source, {fileName:file,reportDiagnostics:true,
    compilerOptions:{target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS}});
  assert.deepEqual(result.diagnostics, []);
  const out = {};
  Function('exports','require','process','fetch',result.outputText)(out, name => {
    assert.ok(Object.hasOwn(imports,name), 'Unknown dependency '+name);
    return imports[name];
  }, {env}, blocked);
  return out;
}
const policy = load('supabase/shared.ts', {
  'server-only':{}, 'next/headers':{cookies:blocked}, '@supabase/supabase-js':{createClient:blocked},
}, {VERCEL:'1', FASHIGRAM_SNAP_LAB:'1', NEXT_PUBLIC_SNAP_ENABLED:'1'});
const styles = load('app/data/styles.ts', {});
const cases = [
  ['api/data/[table]', 'PATCH', {table:'users'}],
  ['api/data/[table]', 'DELETE', {table:'posts'}],
  ['api/data/[table]', 'POST', {table:'circles'}],
  ['api/posts', 'POST', {}],
  ['api/posts/[id]/credits', 'PUT', {id}],
  ['api/upload', 'POST', {}],
  ['api/session', 'POST', {}],
  ['api/avatars/[...path]', 'POST', {path:['sharing']}],
  ['auth/dressing-room', 'POST', {}],
];
for (const [route,method,params] of cases) test(method+' '+route+' enforces same-host writes', async()=>{
  assert.equal(policy.origin,primary);
  assert.equal(policy.snapLab,false);
  const gateReached = Error('Reached mock service');
  const stop = () => {throw gateReached;};
  const mod = load('app/'+route+'/route.ts', {
    '@/supabase/shared':{...policy,sharedClient:stop,connectionHeaders:stop},
    '@/app/data/styles':styles,'next/server':{},
  });
  const path = route.replace('[table]',params.table).replace('[id]',id).replace('[...path]','sharing');
  const body = JSON.stringify({key:id,style:'Punk',country:'Everywhere',caption:'',
    images:[{path:'test.jpg',url:'https://photo.test/test.jpg'}],revision:1,credits:{pieces:[]}});
  for (const target of [primary,legacy,'http://127.0.0.1:3271','https://unrelated.test']) {
    for (const from of new Set([target,primary,legacy,'null','https://unrelated.test',null])) {
      const req = new Request(target+'/'+path, {method,headers:from?{Origin:from}:{},body});
      const result=mod[method](req, {params:Promise.resolve(params)});
      if ([primary,legacy].includes(target) && from === target) {
        await assert.rejects(result, e=>e===gateReached);
      } else {
        assert.equal((await result).status,403);
      }
    }
  }
});
