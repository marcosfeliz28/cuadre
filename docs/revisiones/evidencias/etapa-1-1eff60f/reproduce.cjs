const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || process.cwd());
const req = createRequire(path.join(root, 'package.json'));
const ts = req('typescript');
function load(relative, mocks = {}) {
  const filename = path.join(root, relative);
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => name in mocks ? mocks[name] : req(name), module, module.exports);
  return module.exports;
}
async function main() {
  const { DatabaseSync } = require('node:sqlite');
  const { MIGRATIONS } = load('src/data/migrations.ts');
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  for (const migration of MIGRATIONS.filter(m => m.version <= 3)) db.exec(migration.sql);
  db.exec("INSERT INTO ledgers VALUES('personal','Personal','now'); INSERT INTO categories VALUES('cat','personal','expense','variable','Test','x','#000','[]',0);");
  const insert = db.prepare(`INSERT INTO transactions(id,ledger_id,flow,date,currency,amount_minor,fx_rate_micros,amount_base_minor,category_id,source,recurring_id,recurring_month,created_at,updated_at,deleted_at) VALUES(?,'personal','expense','2026-10-01','DOP',100,1000000,100,'cat','manual','rule-1','2026-10','now','now',?)`);
  insert.run('old-deleted', 'deleted'); insert.run('new-active', null);
  console.log('v3_valid_fixture: 2 rows, same recurrence/month, one soft deleted');
  db.exec('BEGIN');
  let failed = false;
  try { db.exec(MIGRATIONS[3].sql); db.exec('COMMIT'); }
  catch (e) { failed = true; db.exec('ROLLBACK'); console.log('v3_to_v4:', e.message); }
  assert(failed);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM transactions').get().n, 2);
  console.log('migration_rollback: both rows preserved, v4 not applied');
  db.close();

  global.__DEV__ = false;
  const { isFeatureEnabled } = load('src/domain/entitlements.ts');
  assert.equal(isFeatureEnabled('businessLedger'), false);
  console.log('release_business_selector_disabled:', !isFeatureEnabled('businessLedger'));

  global.IS_REACT_ACT_ENVIRONMENT = true;
  const React = req('react');
  const { act } = React;
  const Renderer = req('react-test-renderer');
  let completeWrite;
  const write = new Promise(resolve => { completeWrite = resolve; });
  const repository = {
    listLedgers: async () => [{id:'personal',name:'Personal'},{id:'business',name:'Negocio'}],
    listCategories: async (_db, ledger) => [{id:ledger + '-category',ledgerId:ledger}],
    listTransactions: async (_db, ledger, month) => [{id:ledger+'-tx',ledgerId:ledger,date:month+'-01'}],
    upsertTransaction: async () => { await write; },
  };
  const { AppDataProvider, useAppData } = load('src/context/AppDataContext.tsx', {
    'expo-crypto': { randomUUID: () => 'synthetic-tx' },
    '@/src/domain/date': {localAccountingDate: () => '2026-10-15'},
    '@/src/domain/money': { DOP_RATE_MICROS:1000000, convertToBaseMinor: amount => amount },
    '@/src/data/database': { getDatabase: async () => ({}) },
    '@/src/data/repository': repository,
    '@/src/data/seed': {seedInitialData:async () => {}},
  });
  let value;
  function Consumer() { value = useAppData(); return null; }
  let renderer;
  await act(async () => { renderer = Renderer.create(React.createElement(AppDataProvider, null, React.createElement(Consumer))); });
  assert.equal(value.activeLedgerId, 'personal');
  let saving;
  await act(async () => { saving = value.saveTransaction({ledgerId:'personal',flow:'expense',date:'2026-10-15',currency:'DOP',amountMinor:100,fxRateMicros:1000000,categoryId:'personal-category',description:'synthetic',isRefund:false}); });
  await act(async () => { value.setActiveLedgerId('business'); });
  assert.equal(value.transactions[0].ledgerId, 'business');
  console.log('race_before_old_write_finishes:', JSON.stringify({activeLedger:value.activeLedgerId,visibleRows:value.transactions.map(t=>t.ledgerId)}));
  await act(async () => { completeWrite(); await saving; });
  console.log('race_after_old_write_finishes:', JSON.stringify({activeLedger:value.activeLedgerId,visibleRows:value.transactions.map(t=>t.ledgerId),categories:value.categories.map(c=>c.ledgerId)}));
  assert.equal(value.activeLedgerId, 'business');
  assert.equal(value.transactions[0].ledgerId, 'personal');
  assert.equal(value.categories[0].ledgerId, 'personal');
  await act(async () => { renderer.unmount(); });

  let rejectInitialRead;
  let reads = 0;
  let background;
  let authSuccess = false;
  let lastAuthOptions;
  let childMounted = false;
  const initialRead = new Promise((_resolve, reject) => { rejectInitialRead = reject; });
  const { SecurityProvider } = load('src/context/SecurityContext.tsx', {
    'expo-secure-store': {getItemAsync:() => ++reads === 1 ? initialRead : Promise.resolve('true'),setItemAsync:async()=>{}},
    'expo-local-authentication': {authenticateAsync:async options => {lastAuthOptions=options; return {success:authSuccess};}},
    'react-native': {AppState:{addEventListener:(_event, handler)=>{background=handler;return{remove(){}};}},StyleSheet:{create:s=>s},View:'View',Text:'Text',Pressable:'Pressable'},
    '@/src/i18n': {t:key=>key},
  });
  function ProtectedChild() {
    React.useEffect(()=>{childMounted=true;return()=>{childMounted=false;};},[]);
    return null;
  }
  let security;
  await act(async()=>{security=Renderer.create(React.createElement(SecurityProvider,null,React.createElement(ProtectedChild)));});
  assert.equal(childMounted,false);
  await act(async()=>{rejectInitialRead(new Error('synthetic SecureStore failure'));});
  assert.equal(childMounted,false);
  console.log('security_initial_pending_and_read_error: children not mounted');
  await act(async()=>{await security.root.findByType('Pressable').props.onPress();});
  await act(async()=>{security.root.findByType('Pressable').props.onPress();});
  assert.equal(childMounted,false);
  console.log('security_cancelled_auth: children not mounted');
  authSuccess=true;
  await act(async()=>{security.root.findByType('Pressable').props.onPress();});
  assert.equal(childMounted,true);
  assert.equal(lastAuthOptions.disableDeviceFallback,false);
  await act(async()=>{background('background');});
  assert.equal(childMounted,false);
  await act(async()=>{background('active');});
  assert.equal(childMounted,false);
  console.log('security_success_then_background_and_return: children unmounted until new auth');
  await act(async()=>{security.unmount();});
  console.log('REPRODUCTIONS_CONFIRMED');
}
main().catch(e => { console.error(e); process.exitCode=1; });
