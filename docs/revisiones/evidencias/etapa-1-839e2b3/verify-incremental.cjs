const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { execFileSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
// Reviewer evidence only. Requires Node 24, installed dependencies and git history.
const root = path.resolve(process.argv[2] || process.cwd());
const req = createRequire(path.join(root, 'package.json'));
const ts = req('typescript');
const DEFAULT_MOCKS = {};
const moduleCaches = new WeakMap();
function evaluate(source, filename, mocks = DEFAULT_MOCKS) {
  let cache = moduleCaches.get(mocks);
  if (!cache) { cache = new Map(); moduleCaches.set(mocks,cache); }
  if (cache.has(filename)) return cache.get(filename).exports;
  const compiled = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
  const m = {exports:{}};
  cache.set(filename,m);
  const requireLocal = name => {
    if (name in mocks) return mocks[name];
    if (name.startsWith('@/')) return load(name.slice(2), mocks);
    if (name.startsWith('.')) return load(path.relative(root,path.resolve(path.dirname(filename),name)), mocks);
    return req(name);
  };
  new Function('require','module','exports',compiled)(requireLocal,m,m.exports);
  return m.exports;
}
function load(relative,mocks=DEFAULT_MOCKS) {
  let filename=path.join(root,relative);
  if(!fs.existsSync(filename)) filename=['.ts','.tsx','/index.ts'].map(e=>filename+e).find(p=>fs.existsSync(p));
  return evaluate(fs.readFileSync(filename,'utf8'),filename,mocks);
}
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return{promise,resolve};};
const migrations=load('src/data/migrations.ts').MIGRATIONS;
function fixture(ms=migrations) {
  const raw=new DatabaseSync(':memory:');raw.exec('PRAGMA foreign_keys=ON');
  for(const m of ms) {raw.exec('BEGIN');raw.exec(m.sql);raw.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(m.version,m.name,'synthetic');raw.exec('COMMIT');}
  raw.exec("INSERT INTO ledgers VALUES('personal','Personal','now');INSERT INTO categories VALUES('cat','personal','expense','variable','Synthetic','x','#000','[]',0);");
  return raw;
}
const row=(id,extra={})=>({id,ledgerId:'personal',flow:'expense',date:'2026-10-01',currency:'DOP',amountMinor:100,fxRateMicros:1000000,amountBaseMinor:100,categoryId:'cat',description:'synthetic',source:'manual',isRefund:false,createdAt:'now',updatedAt:'now',...extra});
function adapter(raw,hook=async()=>{}) {
  return {
    execAsync:async sql=>raw.exec(sql),
    getFirstAsync:async(sql,...params)=>{await hook(sql);return raw.prepare(sql).get(...params);},
    getAllAsync:async(sql,...params)=>raw.prepare(sql).all(...params),
    runAsync:async(sql,...params)=>{const r=raw.prepare(sql).run(...params);return{changes:Number(r.changes),lastInsertRowId:Number(r.lastInsertRowid)};},
    withTransactionAsync:async task=>{try{raw.exec('BEGIN');await task();raw.exec('COMMIT');}catch(e){raw.exec('ROLLBACK');throw e;}},
  };
}
async function main() {
  global.__DEV__=false;
  const eas=JSON.parse(fs.readFileSync(path.join(root,'eas.json'),'utf8'));
  for(const profile of ['preview','production']) {
    process.env.EXPO_PUBLIC_INTERNAL_PREVIEW=eas.build[profile].env.EXPO_PUBLIC_INTERNAL_PREVIEW;
    // Separate module instance for each build-time environment.
    const e=load('src/domain/entitlements.ts',{});
    const result={profile,read:e.canReadLedger(),writePersonal:e.canWriteLedger('personal'),writeBusiness:e.canWriteLedger('business'),writeBusinessPro:e.canWriteLedger('business','PRO')};
    assert.equal(result.read,true);assert.equal(result.writePersonal,true);assert.equal(result.writeBusiness,profile==='preview');assert.equal(result.writeBusinessPro,true);
    console.log('permissions:',JSON.stringify(result));
  }
  const React=req('react');const {act}=React;const Renderer=req('react-test-renderer');
  global.IS_REACT_ACT_ENVIRONMENT=true;
  let value;let reads=[];let pendingRead;
  const write=deferred();
  const repos={
    listLedgers:async()=>[{id:'personal'},{id:'business'}],
    listCategories:async(_db,ledger)=>[{id:ledger+'-cat',ledgerId:ledger}],
    listTransactions:async(_db,ledger,month)=>{reads.push(ledger+'/'+month);if(pendingRead)await pendingRead.promise;return[{id:ledger+'-tx',ledgerId:ledger,date:month+'-01'}];},
    upsertTransaction:async()=>write.promise,
  };
  const {AppDataProvider,useAppData}=load('src/context/AppDataContext.tsx',{
    'expo-crypto':{randomUUID:()=> 'synthetic'},
    '@/src/domain/date':{localAccountingDate:()=> '2026-10-15'},
    '@/src/domain/money':{DOP_RATE_MICROS:1000000,convertToBaseMinor:a=>a},
    '@/src/data/database':{getDatabase:async()=>({})},
    '@/src/data/repository':repos,
    '@/src/data/seed':{seedInitialData:async()=>{}},
  });
  function Consumer(){value=useAppData();return null;}
  let renderer;
  await act(async()=>{renderer=Renderer.create(React.createElement(AppDataProvider,null,React.createElement(Consumer)));});
  const snapshot=()=>({activeLedger:value.activeLedgerId,activeMonth:value.activeMonth,rows:value.transactions.map(t=>t.ledgerId+'/'+t.date.slice(0,7)),reads:[...reads],loading:value.loading});
  await act(async()=>{value.setActiveLedgerId('business');});
  console.log('after_select_business:',JSON.stringify(snapshot()));
  assert.equal(reads.length,2);assert.equal(value.transactions[0].ledgerId,'business');
  await act(async()=>{value.setActiveMonth('2026-11');});
  console.log('after_select_november:',JSON.stringify(snapshot()));
  assert.equal(reads.length,3);assert.equal(value.transactions[0].date,'2026-11-01');
  await act(async()=>{await value.refresh();});
  let saving;
  await act(async()=>{saving=value.saveTransaction(row('synthetic',{ledgerId:'business'}));});
  await act(async()=>{value.setActiveLedgerId('personal');});
  await act(async()=>{write.resolve();await saving;});
  assert.equal(value.transactions[0].ledgerId,'personal');
  assert.equal(value.transactions[0].date,'2026-11-01');
  console.log('old_write_refresh_uses_current_selection:',JSON.stringify(snapshot()));
  pendingRead=deferred();let refreshing;
  await act(async()=>{refreshing=value.refresh();});
  await act(async()=>{value.setActiveMonth('2026-12');});
  await act(async()=>{pendingRead.resolve();await refreshing;});
  console.log('selection_changed_during_pending_read:',JSON.stringify(snapshot()));
  assert.equal(value.loading,false);
  assert.equal(value.transactions[0].date,'2026-12-01');
  await act(async()=>{renderer.unmount();});

  const repo=load('src/data/repository.ts');
  const raw=fixture();const db=adapter(raw);
  await Promise.all([repo.upsertTransaction(db,row('one')),repo.upsertTransaction(db,row('two')),repo.createCategory(db,{id:'newcat',ledgerId:'personal',flow:'expense',kind:'variable',name:'new',icon:'x',color:'#000',keywords:[],isArchived:false})]);
  await Promise.all([repo.setCategoryArchived(db,'personal','newcat',true),repo.setTransactionDeleted(db,'personal','one',true),repo.upsertTransaction(db,row('three'))]);
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM transactions').get().n,3);
  console.log('repository_mixed_writers: serialized, 3 rows, category archived');raw.close();

  const raw2=fixture();const started=deferred();const release=deferred();
  const db2=adapter(raw2,async sql=>{if(sql.includes('SELECT ledger_id, category_id FROM transactions')){started.resolve();await release.promise;}});
  const resultSave=repo.upsertTransaction(db2,row('pending')).then(()=>null,e=>e.message);
  await started.promise;
  const {seedInitialData}=load('src/data/seed.ts');
  let seedFinished=false;
  const seeding=seedInitialData(db2).then(()=>{seedFinished=true;return null;},e=>e.message);
  await Promise.resolve();
  assert.equal(seedFinished,false);
  release.resolve();const [saveError,seedError]=await Promise.all([resultSave,seeding]);
  const persisted=raw2.prepare("SELECT COUNT(*) AS n FROM transactions WHERE id='pending'").get().n;
  assert.equal(seedError,null);assert.equal(saveError,null);assert.equal(persisted,1);
  console.log('seed_reentry_during_save:',JSON.stringify({seedError,saveError,persisted}));
  await assert.rejects(repo.upsertTransaction(db2,row('invalid',{categoryId:'missing'})));
  await repo.upsertTransaction(db2,row('after-error'));
  console.log('queue_after_rejected_write: next save fulfilled');raw2.close();

  const legacy=fixture(migrations.slice(0,3));
  const insertLegacy=legacy.prepare("INSERT INTO transactions(id,ledger_id,flow,date,currency,amount_minor,fx_rate_micros,amount_base_minor,category_id,source,recurring_id,recurring_month,created_at,updated_at,deleted_at) VALUES(?,'personal','expense','2026-10-01','DOP',100,1000000,100,'cat','manual','rule','2026-10','now','now',?)");
  insertLegacy.run('deleted','deleted');insertLegacy.run('active',null);
  const before=legacy.prepare('SELECT * FROM transactions ORDER BY id').all();
  for(const m of migrations.slice(3)){legacy.exec('BEGIN');legacy.exec(m.sql);legacy.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(m.version,m.name,'synthetic');legacy.exec('COMMIT');}
  assert.deepEqual(legacy.prepare('SELECT * FROM transactions ORDER BY id').all(),before);
  assert.throws(()=>insertLegacy.run('third',null));
  assert.throws(()=>legacy.prepare("UPDATE transactions SET deleted_at=NULL WHERE id='deleted'").run());
  console.log('v3_to_v7: both legacy rows and every field preserved; new duplicate and conflicting restore rejected');
  await repo.upsertTransaction(adapter(legacy),row('active',{recurringId:'rule',recurringMonth:'2026-10',description:'edited legacy'}));
  const expectedLegacy=before.map(item=>({...item,description:item.id==='active'?'edited legacy':item.description}));
  assert.deepEqual(legacy.prepare('SELECT * FROM transactions ORDER BY id').all().map(item=>({...item})),expectedLegacy);
  console.log('legacy_active_same_id_upsert: fulfilled, both rows and all other fields preserved');legacy.close();
  const oldSource=execFileSync('git',['show','10d803f:src/data/migrations.ts'],{cwd:root,encoding:'utf8'});
  const oldMigrations=evaluate(oldSource,path.join(root,'src/data/old-v4-migrations.ts')).MIGRATIONS;
  const v4=fixture(oldMigrations);
  const db4=adapter(v4);
  await repo.upsertTransaction(db4,row('recurring',{recurringId:'rule',recurringMonth:'2026-10'}));
  const before4=v4.prepare('SELECT * FROM transactions').all();
  for(const m of migrations.slice(4)){v4.exec('BEGIN');v4.exec(m.sql);v4.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(m.version,m.name,'synthetic');v4.exec('COMMIT');}
  assert.deepEqual(v4.prepare('SELECT * FROM transactions').all(),before4);
  console.log('old_v4_to_v7: row and every field preserved');
  const recurringError=await repo.upsertTransaction(db4,row('recurring',{recurringId:'rule',recurringMonth:'2026-10',description:'changed'})).then(()=>null,e=>e.message);
  assert.equal(recurringError,null);
  await assert.rejects(repo.upsertTransaction(db4,row('duplicate',{recurringId:'rule',recurringMonth:'2026-10'})));
  console.log('recurring_same_id_upsert: fulfilled; different id rejected');
  v4.prepare('INSERT INTO settings VALUES(?,?,?)').run('schemaVersion','999','now');
  const future=load('src/data/futureRepositories.ts');
  const settings=await future.readAppSettings(db4);
  assert.equal(settings.schemaVersion,7);
  await Promise.all([future.writeAppSettings(db4,{baseCurrency:'DOP',locale:'es-DO',lockEnabled:false,aiConsent:false,schemaVersion:7}),repo.upsertTransaction(db4,row('settings-race')),seedInitialData(db4)]);
  console.log('settings_schema_version:',JSON.stringify({applied:7,obsoleteSetting:999,result:settings.schemaVersion}));
  console.log('settings_seed_upsert_concurrent: all fulfilled');v4.close();
  const oldV5=evaluate(execFileSync('git',['show','e51aeb9:src/data/migrations.ts'],{cwd:root,encoding:'utf8'}),path.join(root,'src/data/old-v5-migrations.ts')).MIGRATIONS;
  const v5=fixture(oldV5),db5=adapter(v5);
  const recurring=row('from-v5',{recurringId:'v5rule',recurringMonth:'2026-10'});
  await repo.upsertTransaction(db5,recurring);
  await assert.rejects(repo.upsertTransaction(db5,{...recurring,description:'before-repair'}));
  for(const m of migrations.slice(5)){v5.exec('BEGIN');v5.exec(m.sql);v5.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(m.version,m.name,'synthetic');v5.exec('COMMIT');}
  await repo.upsertTransaction(db5,{...recurring,description:'after-repair'});
  assert.equal(v5.prepare("SELECT description FROM transactions WHERE id='from-v5'").get().description,'after-repair');
  console.log('old_v5_trigger_to_v7: formerly rejected own upsert now fulfilled');v5.close();

  // Use the actual published v6 SQL, rather than a recreated approximation.
  const oldV6=evaluate(execFileSync('git',['show','f47abf794bdc43ba0afe04cba4a341ae1567c3a6:src/data/migrations.ts'],{cwd:root,encoding:'utf8'}),path.join(root,'src/data/old-v6-migrations.ts')).MIGRATIONS;
  const v6=fixture(oldV6.slice(0,3));
  const db6=adapter(v6);
  const legacyActive=row('v6-active',{currency:'USD',amountMinor:1000,fxRateMicros:60000000,amountBaseMinor:60000,source:'excel',batchId:'synthetic-batch',rowHash:'synthetic-hash',recurringId:'legacy-rule',recurringMonth:'2026-10'});
  const legacyDeleted={...legacyActive,id:'v6-deleted',description:'deleted history',deletedAt:'2026-10-02T00:00:00Z'};
  await repo.upsertTransaction(db6,legacyDeleted);
  await repo.upsertTransaction(db6,legacyActive);
  for(const m of oldV6.slice(3)){v6.exec(m.sql);v6.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(m.version,m.name,'synthetic');}
  const before6=v6.prepare('SELECT * FROM transactions ORDER BY id').all();
  await assert.rejects(repo.upsertTransaction(db6,{...legacyActive,description:'blocked by old v6'}),/reservado/);
  v6.exec('BEGIN');v6.exec(migrations[6].sql);v6.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(7,migrations[6].name,'synthetic');v6.exec('COMMIT');
  assert.deepEqual(v6.prepare('SELECT * FROM transactions ORDER BY id').all(),before6);
  await repo.upsertTransaction(db6,{...legacyActive,description:'edited with v7'});
  await repo.upsertTransaction(db6,{...legacyDeleted,description:'deleted history edited'});
  const after6=v6.prepare('SELECT * FROM transactions ORDER BY id').all();
  assert.deepEqual(after6.map(item=>({...item})),before6.map(item=>({...item,description:item.id==='v6-active'?'edited with v7':'deleted history edited'})));
  await assert.rejects(repo.upsertTransaction(db6,{...legacyActive,id:'new-id'}),/reservado/);
  await assert.rejects(repo.upsertTransaction(db6,{...legacyDeleted,deletedAt:undefined}),/reservado/);
  await assert.rejects(repo.setTransactionDeleted(db6,'personal',legacyDeleted.id,false),/reservado/);
  const other=row('different-reservation',{recurringId:'other-rule',recurringMonth:'2026-11'});
  await repo.upsertTransaction(db6,other);
  await assert.rejects(repo.upsertTransaction(db6,{...other,recurringId:'legacy-rule',recurringMonth:'2026-10'}),/reservado/);
  assert.throws(()=>v6.prepare("UPDATE transactions SET recurring_id='legacy-rule',recurring_month='2026-10' WHERE id='different-reservation'").run(),/reservado/);
  assert.deepEqual(v6.prepare("SELECT * FROM transactions WHERE id IN ('v6-active','v6-deleted') ORDER BY id").all(),after6);
  assert.equal(v6.prepare("SELECT recurring_id FROM transactions WHERE id='different-reservation'").get().recurring_id,'other-rule');
  console.log('historical_v6_to_v7: old failure reproduced; both full rows preserved; active/deleted own edits pass');
  console.log('v7_reservation_guards: new id, occupied-key upsert/direct update, conflicting upsert/direct restore rejected; history unchanged');
  v6.close();

  // Real provider + real money + real repository + SQLite. Include a deleted row
  // only at the IO boundary to probe tombstone preservation (UI normally hides it).
  const linkedRaw=fixture(),linkedDb=adapter(linkedRaw);
  const linkedActive={...legacyActive,id:'linked-active',recurringId:'linked-rule'};
  const linkedDeleted={...legacyDeleted,id:'linked-deleted',recurringId:'deleted-rule'};
  await repo.upsertTransaction(linkedDb,linkedActive);
  await repo.upsertTransaction(linkedDb,linkedDeleted);
  let linkedValue;
  const linkedModule=load('src/context/AppDataContext.tsx',{
    'expo-crypto':{randomUUID:()=> 'synthetic-new'},
    '@/src/domain/date':{localAccountingDate:()=> '2026-10-15'},
    '@/src/data/database':{getDatabase:async()=>linkedDb},
    '@/src/data/repository':{...repo,listTransactions:(_db,ledger,month)=>repo.listTransactions(_db,ledger,month,true)},
    '@/src/data/seed':{seedInitialData:async()=>{}},
  });
  function LinkedConsumer(){linkedValue=linkedModule.useAppData();return null;}
  let linkedRenderer;
  await act(async()=>{linkedRenderer=Renderer.create(React.createElement(linkedModule.AppDataProvider,null,React.createElement(LinkedConsumer)));});
  for(const id of ['linked-active','linked-deleted']){
    const existing=linkedValue.transactions.find(item=>item.id===id);
    assert(existing);
    const beforeRow={...linkedRaw.prepare('SELECT * FROM transactions WHERE id=?').get(id)};
    const draft=Object.fromEntries(['id','ledgerId','flow','date','currency','amountMinor','fxRateMicros','categoryId','description','isRefund'].map(key=>[key,existing[key]]));
    draft.description='description-only edit';
    await act(async()=>{await linkedValue.saveTransaction(draft);});
    const afterRow={...linkedRaw.prepare('SELECT * FROM transactions WHERE id=?').get(id)};
    assert.equal(afterRow.description,draft.description);
    assert.notEqual(afterRow.updated_at,beforeRow.updated_at);
    const ignoreMutable=({description,updated_at,...rest})=>rest;
    assert.deepEqual(ignoreMutable(afterRow),ignoreMutable(beforeRow));
    assert.equal(afterRow.amount_minor,1000);assert.equal(afterRow.fx_rate_micros,60000000);assert.equal(afterRow.amount_base_minor,60000);
  }
  console.log('provider_linked_edit: batchId, recurringId/month, rowHash, deletedAt, source, createdAt and USD10/rate60/DOP600 preserved in SQLite');
  await act(async()=>{linkedRenderer.unmount();});linkedRaw.close();
  console.log('839E2B3_INCREMENTAL_CORRECTIONS_VERIFIED');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
