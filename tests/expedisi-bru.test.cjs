const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const moduleSource=read('modules/bms-expedition-bru.js');
const main=read('main-2321.js');
const admin=read('modules/bms-admin.js');
const index=read('index.html');
const sw=read('sw.js');
const sql=read('supabase/migrations/20261209074100_expedisi_bru_module.sql');

test('Expedisi BRU has a separate menu, route, and module loader',()=>{
  assert.match(main,/label:'Expedisi BRU',items:\['expedisi_bru'\]/);
  assert.match(main,/expedisi_bru:\['ADMIN','LOGISTIK','KEUANGAN'\]/);
  assert.match(admin,/if\(tab==='expedisi_bru'\)return expedisiBruPage\(\)/);
  assert.match(index,/modules\/bms-expedition-bru\.js/);
  assert.match(sw,/modules\/bms-expedition-bru\.js/);
});

test('Expedisi BRU does not reuse legacy Expedisi tables or destination tariff logic',()=>{
  assert.doesNotMatch(moduleSource,/finance_expedition_(trips|invoices|payments)/);
  assert.doesNotMatch(moduleSource,/name="destination"|destination_id/);
  assert.match(moduleSource,/last_area_id/);
  assert.match(moduleSource,/area_name_snapshot/);
  assert.match(moduleSource,/standar muatan 8 ton/);
  assert.doesNotMatch(moduleSource,/Tonase hanya informasi dan tidak mengubah tarif/);
});

test('Expedisi BRU INV is calculated only from the area tariff snapshot',()=>{
  assert.match(moduleSource,/p_trip_ids:ids/);
  assert.match(sql,/sum\(t\.tariff_amount_snapshot\)/);
  assert.match(sql,/t\.tariff_amount_snapshot,t\.tariff_amount_snapshot/);
  assert.doesNotMatch(sql,/finance_expedition_(trips|invoices|payments)/);
});

test('Expedisi BRU role boundaries and isolated data tables are present',()=>{
  for(const table of ['expedisi_bru_areas','expedisi_bru_trips','expedisi_bru_invoices','expedisi_bru_invoice_items','expedisi_bru_payments']){
    assert.ok(sql.includes('create table if not exists public.'+table),table);
    assert.ok(sql.includes('alter table public.'+table+' enable row level security'),table+' RLS');
  }
  assert.match(sql,/p\.role in \('ADMIN','LOGISTIK'\)/);
  assert.match(sql,/p\.role in \('ADMIN','KEUANGAN'\)/);
  assert.match(sql,/p\.role in \('ADMIN','KEUANGAN','OWNER'\)/);
  assert.match(sql,/grant update\(status\)/);
  assert.match(sql,/set status='SUDAH_INV'/);
  assert.match(moduleSource,/financeRead=canFinance\|\|role==='OWNER'/);
});
