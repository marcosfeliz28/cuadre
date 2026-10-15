const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { execFileSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const root = path.resolve(process.argv[2] || process.cwd());
const req = createRequire(path.join(root, 'package.json'));
const ts = req('typescript');
function evaluate(source, filename, mocks = {}) {
  const compiled = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
  const m = {exports:{}};
  const requireLocal = name => {
    if (name in mocks) return mocks[name];
    if (name.startsWith('@/')) return load(name.slice(2), mocks);
    if (name.startsWith('.')) return load(path.relative(root,path.resolve(path.dirname(filename),name)), mocks);
    return req(name);
  };
  new Function('require','module','exports',compiled)(requireLocal,m,m.exports);
  return m.exports;
}
function load(relative,mocks={}) {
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
    runAsync:async(sql,...params)=>{const r=raw.prepare(sql).run(...params);return{changes:Number(r.changes),lastInsertRowId:Number(r.lastInsertRowid)};},
    withTransactionAsync:async task=>{try{raw.exec('BEGIN');await task();raw.exec('COMMIT');}catch(e){raw.exec('ROLLBACK');throw e;}},
  };
}
async function main() {
  global.__DEV__=false;
  const eas=JSON.parse(fs.readFileSync(path.join(root,'eas.json'),'utf8'));
  for(const profile of ['preview','production']) {
    process.env.EXPO_PUBLIC_INTERNAL_PREVIEW=eas.build[profile].env.EXPO_PUBLIC_INTERNAL_PREVIEW;
    const e=load('src/domain/entitlements.ts');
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
  assert.equal(reads.length,1);assert.equal(value.transactions[0].ledgerId,'personal');
  await act(async()=>{value.setActiveMonth('2026-11');});
  console.log('after_select_november:',JSON.stringify(snapshot()));
  assert.equal(reads.length,1);assert.equal(value.transactions[0].date,'2026-10-01');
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
  assert.equal(value.loading,true);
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
  const seedError=await seedInitialData(db2).then(()=>null,e=>e.message);
  release.resolve();const saveError=await resultSave;
  const persisted=raw2.prepare("SELECT COUNT(*) AS n FROM transactions WHERE id='pending'").get().n;
  assert(seedError);assert(saveError);assert.equal(persisted,1);
  console.log('seed_reentry_during_save:',JSON.stringify({seedError,saveError,rowPersistedDespiteSaveError:persisted}));raw2.close();

  const legacy=fixture(migrations.slice(0,3));
  const insertLegacy=legacy.prepare("INSERT INTO transactions(id,ledger_id,flow,date,currency,amount_minor,fx_rate_micros,amount_base_minor,category_id,source,recurring_id,recurring_month,created_at,updated_at,deleted_at) VALUES(?,'personal','expense','2026-10-01','DOP',100,1000000,100,'cat','manual','rule','2026-10','now','now',?)");
  insertLegacy.run('deleted','deleted');insertLegacy.run('active',null);
  const before=legacy.prepare('SELECT * FROM transactions ORDER BY id').all();
  for(const m of migrations.slice(3)){legacy.exec('BEGIN');legacy.exec(m.sql);legacy.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(m.version,m.name,'synthetic');legacy.exec('COMMIT');}
  assert.deepEqual(legacy.prepare('SELECT * FROM transactions ORDER BY id').all(),before);
  assert.throws(()=>insertLegacy.run('third',null));
  assert.throws(()=>legacy.prepare("UPDATE transactions SET deleted_at=NULL WHERE id='deleted'").run());
  console.log('v3_to_v5: both legacy rows and every field preserved; new duplicate and conflicting restore rejected');legacy.close();
  const oldSource=execFileSync('git',['show','10d803f:src/data/migrations.ts'],{cwd:root,encoding:'utf8'});
  const oldMigrations=evaluate(oldSource,path.join(root,'src/data/migrations.ts')).MIGRATIONS;
  const v4=fixture(oldMigrations);
  const db4=adapter(v4);
  await repo.upsertTransaction(db4,row('recurring',{recurringId:'rule',recurringMonth:'2026-10'}));
  const before4=v4.prepare('SELECT * FROM transactions').all();
  v4.exec('BEGIN');v4.exec(migrations[4].sql);v4.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(5,migrations[4].name,'synthetic');v4.exec('COMMIT');
  assert.deepEqual(v4.prepare('SELECT * FROM transactions').all(),before4);
  console.log('old_v4_to_v5: row and every field preserved');
  const recurringError=await repo.upsertTransaction(db4,row('recurring',{recurringId:'rule',recurringMonth:'2026-10',description:'changed'})).then(()=>null,e=>e.message);
  assert(recurringError?.includes('reservado'));
  console.log('recurring_same_id_upsert:',recurringError);
  v4.prepare('INSERT INTO settings VALUES(?,?,?)').run('schemaVersion','999','now');
  const future=load('src/data/futureRepositories.ts');
  const settings=await future.readAppSettings(db4);
  assert.equal(settings.schemaVersion,5);
  console.log('settings_schema_version:',JSON.stringify({applied:5,obsoleteSetting:999,result:settings.schemaVersion}));v4.close();
  console.log('INCREMENTAL_REPRODUCTIONS_CONFIRMED');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
