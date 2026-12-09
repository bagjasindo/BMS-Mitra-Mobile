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
const vehicleSql=read('supabase/migrations/20261209110000_expedisi_bru_link_existing_vehicle_master.sql');
const cargoSql=read('supabase/migrations/20261209130000_expedisi_bru_master_cargo.sql');
const tariffSql=read('supabase/migrations/20261209150000_expedisi_bru_tarif_per_kg.sql');
const destinationSql=read('supabase/migrations/20261209_bru_trip_destinations_snapshot.sql');

test('Expedisi BRU has a separate menu, route, and module loader',()=>{
  assert.doesNotMatch(main,/label:'Expedisi BRU',items:\['expedisi_bru'\]/);
  assert.match(main,/section\.label==='Logistik'&&canViewTab\('expedisi_usaha'\)/);
  assert.match(main,/navButton\('expedisi_bru'\)\+/);
  assert.match(main,/expedisi_bru:\['ADMIN','LOGISTIK','KEUANGAN'\]/);
  assert.match(admin,/if\(tab==='expedisi_bru'\)return expedisiBruPage\(\)/);
  assert.match(index,/modules\/bms-expedition-bru\.js/);
  assert.match(sw,/modules\/bms-expedition-bru\.js/);
});

test('Expedisi BRU uses the shared destination master for invoice display, not tariff calculation',()=>{
  assert.doesNotMatch(moduleSource,/finance_expedition_(trips|invoices|payments)/);
  assert.match(moduleSource,/db\.from\('expedition_destinations'\)\.select\('id,code,name'\)/);
  assert.match(moduleSource,/name="destination_ids"/);
  assert.match(moduleSource,/destination_names_snapshot/);
  assert.match(moduleSource,/Tujuan/);
  assert.match(moduleSource,/last_area_id/);
  assert.match(moduleSource,/area_name_snapshot/);
  assert.match(moduleSource,/Tonase Aktual \(ton\)/);
  assert.match(moduleSource,/Berat tagih minimal 8\.000 kg/);
  assert.match(moduleSource,/Tarif INV tetap mengikuti <strong>area terakhir<\/strong>/);
  assert.doesNotMatch(moduleSource,/destination_id:\s*[^,]+,\s*tariff/);
});

test('BRU destination names are stored as a display snapshot without changing the tariff basis',()=>{
  assert.match(destinationSql,/add column if not exists destination_names_snapshot text not null default ''/i);
  assert.match(moduleSource,/destination_names_snapshot:selectedDestinations\.map\(d=>d\.name\)/);
  assert.match(moduleSource,/td\.destination_names_snapshot\|\|'-'/);
  assert.match(moduleSource,/t\.destination_names_snapshot\|\|'-'/);
});

test('Expedisi BRU INV is calculated only from the area tariff snapshot',()=>{
  assert.match(moduleSource,/p_trip_ids:ids/);
  assert.match(sql,/sum\(t\.tariff_amount_snapshot\)/);
  assert.match(sql,/t\.tariff_amount_snapshot,t\.tariff_amount_snapshot/);
  assert.match(tariffSql,/greatest\(new\.quantity\*1000,8000\)/);
  assert.match(tariffSql,/round\(a\.tariff_amount\*v_weight,2\)/);
  assert.match(tariffSql,/sum\(t\.tariff_amount_snapshot\)/);
  assert.match(moduleSource,/tariff_per_kg_snapshot/);
  assert.match(moduleSource,/billable_weight_kg_snapshot/);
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


test('Expedisi BRU uses the existing Expedisi vehicle master',()=>{
  assert.match(moduleSource,/db\.from\('expedition_vehicles'\)\.select\('id,plate_number,vehicle_type,capacity_qty'\)/);
  assert.match(moduleSource,/Pilih kendaraan dari Master Kendaraan/);
  assert.match(moduleSource,/vehicle_id:vehicle\.id/);
  assert.match(moduleSource,/vehicle_number:vehicle\.plate_number/);
  assert.match(vehicleSql,/references public\.expedition_vehicles\(id\) on delete set null/i);
  assert.match(vehicleSql,/expedisi_bru_trips_vehicle_id_idx/);
});

test('BRU masters are managed under Master Data and cargo dropdown uses master records',()=>{
  assert.match(main,/expedisi_bru_master:\['ADMIN'\]/);
  assert.match(main,/expedisi_bru_master/);
  assert.match(main,/Master Expedisi BRU/);
  assert.match(main,/items:\[[^\]]*expedisi_bru_master/);
  assert.match(admin,/tab==='expedisi_bru_master'\)return expedisiBruMasterPage\(\)/);
  assert.match(moduleSource,/async function expedisiBruMasterPage\(\)/);
  assert.match(moduleSource,/db\.from\('expedisi_bru_cargos'\)/);
  assert.match(moduleSource,/const cargoOptions=cargos\.map/);
  assert.match(moduleSource,/\+cargoOptions\+/);
  assert.doesNotMatch(moduleSource,/if\(canAdmin\)html\+='<section class="panel"><h3>Master Area & Tarif BRU/);
  for(const cargo of ['CP Cirebon','NH Cirebon','COMFEED Cirebon'])assert.ok(cargoSql.includes("('"+cargo+"')"),cargo);
  assert.match(cargoSql,/p\.role='ADMIN'/);
});
