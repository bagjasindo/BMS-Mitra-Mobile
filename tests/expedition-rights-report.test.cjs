const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../modules/bms-finance.js'),'utf8');
const navigation=fs.readFileSync(path.join(__dirname,'../main-2321.js'),'utf8');
const dispatch=fs.readFileSync(path.join(__dirname,'../modules/bms-admin.js'),'utf8');

test('Invoice PDF restores original table colors and keeps left alignment and print colors',()=>{
  assert.ok(source.includes('print-color-adjust:exact!important'));
  assert.ok(source.includes('background:#2f86bd!important;background-color:#2f86bd!important;color:#fff!important'));
  assert.ok(source.includes('background:#f7f7f7!important'));
  assert.ok(source.includes('background:#fff!important'));
  assert.ok(source.includes('border-bottom:1px solid #ddd'));
  assert.doesNotMatch(source,/#174f73|#dcebf7|#f7fafd|bgcolor=/);
  assert.ok(source.includes('text-align:left!important'));
  assert.ok(source.includes('vertical-align:top;text-align:left!important;text-align-last:left!important'));
});



test('Rincian Hak Sopir memiliki menu Keuangan tersendiri dan membuka halaman khusus',()=>{
  assert.match(navigation,/rincian_hak_sopir:'Rincian Hak Sopir'/);
  assert.match(navigation,/subgroup\('Expedisi',expeditionItems\)/);
  assert.match(dispatch,/tab==='rincian_hak_sopir'\)return financeExpeditionDriverRightsPage\(\)/);
  assert.match(source,/async function financeExpeditionDriverRightsPage\(\)/);
});

test('Rincian Hak menampilkan INV Bounty yang sudah dibuat, termasuk belum lunas',()=>{
  assert.match(source,/for\(const inv of reportInvoices\.filter\(x=>x\.status!=='VOID'\)\)/);
  assert.doesNotMatch(source,/if\(!inv\|\|inv\.status!=='PAID'\)continue/);
  assert.match(source,/MENUNGGU PEMBAYARAN/);
  assert.match(source,/Menunggu pembayaran/);
});

test('Pajak dan kas bersih dibagi proporsional setelah INV dibayar',()=>{
  assert.match(source,/const ratio=gross\/invoiceGross/);
  assert.match(source,/const tax=isPaid&&gross>0\?invoiceTax\*ratio:null/);
  assert.match(source,/const net=isPaid&&gross>0\?invoiceCash\*ratio:null/);
});

test('Hak sopir Bounty ditentukan dari settlement_type Master, bukan nama sopir',()=>{
  assert.match(source,/db\.from\('expedition_drivers'\)\.select\('id,code,name,settlement_type'\)/);
  assert.match(source,/const driverSettlementType=name=>driverMasters\.find/);
  assert.match(source,/const personal=settlementType==='PERSONAL_VEHICLE',companyVehicle=settlementType==='COMPANY_VEHICLE'/);
  assert.match(source,/const driverRight=isPaid&&personal\?Math\.max\(0,net-100000\):isPaid&&companyVehicle\?net:null/);
  assert.match(source,/MASTER SOPIR BELUM DIATUR/);
  assert.match(source,/Bounty: skema mengikuti Master Sopir/);
  assert.doesNotMatch(source,/const isArip=driver\.toLowerCase\(\)==='arip indirwan'/);
});

test('Pembayaran hak sopir tersedia untuk semua skema Master melalui RPC generik',()=>{
  assert.match(source,/finance_expedition_driver_payout_preview_v2/);
  assert.match(source,/finance_pay_expedition_driver_payout_v2/);
  assert.match(source,/p_driver_name:driverName/);
  assert.match(source,/Pilih INV dan sopir yang belum dibayar/);
  assert.match(source,/Skema Master:/);
});

test('Rincian Hak per SJ menampilkan potongan pajak, hak perusahaan, hak sopir, dan status',()=>{
  assert.match(source,/Pajak Dipotong/);
  assert.match(source,/Hak Perusahaan/);
  assert.match(source,/Harus Dibayar ke Sopir/);
  assert.match(source,/DIBAYAR/);
});

test('Penerimaan Bounty menampilkan pajak otomatis dan laporan penerimaan memisahkan kas dengan pajak',()=>{
  assert.match(source,/fxPaymentTaxPreview/);
  assert.match(source,/Potongan Pajak \(otomatis\)/);
  assert.match(source,/tax_deduction\|\|0/);
  assert.match(source,/Total Pajak Dipotong/);
});

test('Rincian Hak juga memasukkan setiap SJ dari INV BRU dengan sumber data dan kolom BRU tersendiri',()=>{
  assert.match(source,/for\(const inv of reportBruInvoices\.filter/);
  assert.match(source,/bruTripIdsForInvoice\(inv\.id\)/);
  assert.match(source,/source:'BRU'/);
  assert.match(source,/x\.trip\.sj_number/);
  assert.match(source,/x\.trip\.area_name_snapshot/);
  assert.match(source,/const settlementType=driver\.toLowerCase\(\)==='nanang'\?'PERSONAL_VEHICLE':driverSettlementType\(driver\)/);
  assert.match(source,/const company=personal\?100000:companyVehicle\?0:null/);
  assert.match(source,/const driverRight=isPaid&&personal\?Math\.max\(0,net-100000\):isPaid&&companyVehicle\?net:null/);
  assert.match(source,/MASTER SOPIR BELUM DIATUR/);
  assert.match(source,/x\.source==='BRU'/);
});

test('Baris SJ Bounty diberi sumber BOUNTY agar sopir seperti Nanang muncul pada pilihan INV',()=>{
  assert.match(source,/hakPerSjRows\.push\(\{source:'BOUNTY',invoice:inv,trip,driver,settlementType,gross,tax,net,company,driverRight,status,paidOn:payout\?\.paid_on\|\|null\}\)/);
  assert.match(source,/selectedFlowRows=selectedFlowInvoice\?hakPerSjRows\.filter\(x=>x\.source===selectedFlowInvoice\.source&&x\.invoice\.id===selectedFlowInvoice\.invoice\.id\)/);
});

test('Laporan Per Sopir memakai alur pilih INV, buka rincian, lalu pilih sopir',()=>{
  assert.match(source,/__fxDriverReportFlow/);
  assert.match(source,/fxDriverFlowInvoice/);
  assert.match(source,/fxDriverFlowOpen/);
  assert.match(source,/fxDriverFlowDriver/);
  assert.match(source,/selectedFlowRows=selectedFlowInvoice\?hakPerSjRows\.filter/);
  assert.match(source,/selectedFlowReportRows=selectedFlowDriver\?selectedFlowRows\.filter/);
  assert.match(source,/BRU: mengikuti Master Sopir\. Kendaraan pribadi dipotong Rp100\.000 per SJ; kendaraan perusahaan tidak dipotong selain pajak\./);
});


test('Laba Rugi Global memasukkan pembayaran hak sopir tanpa menghitung ganda perawatan',()=>{
  assert.match(source,/const labaExp=prodNum\(exp\.net_profit\)\+perawatanExp/);
  assert.match(source,/Setelah hak sopir, sebelum perawatan/);
});

test('SQL settlement menghitung hak berdasarkan Master dan mendukung pembayaran per sopir',()=>{
  const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261215160000_expedition_driver_master_settlement_v2.sql'),'utf8');
  assert.match(migration,/left join public\.expedition_drivers d on lower\(btrim\(d\.name\)\)=lower\(btrim\(t\.driver\)\)/);
  assert.match(migration,/d\.settlement_type='PERSONAL_VEHICLE'/);
  assert.match(migration,/d\.settlement_type='COMPANY_VEHICLE'/);
  assert.match(migration,/finance_expedition_driver_payout_preview_v2/);
  assert.match(migration,/finance_pay_expedition_driver_payout_v2/);
  assert.match(migration,/p_driver_name text/);
});


test('BRU memiliki preview dan pembayaran hak sopir yang tersambung ke laporan dan Arus Kas',()=>{
  assert.match(source,/finance_expedisi_bru_driver_payout_preview_v1/);
  assert.match(source,/finance_pay_expedisi_bru_driver_payout_v1/);
  assert.match(source,/bruDriverPayoutForm/);
  assert.match(source,/reportBruDriverShares/);
  assert.match(source,/driverPayoutDueTotal=reportDriverShares\.reduce[\s\S]*reportBruDriverShares\.reduce/);
  assert.match(source,/finance_cashflow_entries_v7/);
  assert.match(source,/source:'BRU',payout_amount:p\.payout_due,paid_on:p\.payout_paid_on/);
  assert.match(source,/reportPayouts\.forEach\(x=>\{const inv=x\.source==='BRU'\?bruInvoiceById\(x\.invoice_id\):invoiceById\(x\.invoice_id\)/);
});

test('Migrasi payout BRU memakai aturan Nanang dan Arip serta mengunci pembayaran ganda',()=>{
  const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261216125103_expedition_bru_driver_payout_and_cashflow.sql'),'utf8');
  assert.match(migration,/expedisi_bru_driver_payouts/);
  assert.match(migration,/create unique index if not exists expedisi_bru_driver_payout_invoice_driver_uidx/);
  assert.match(migration,/lower\(btrim\(coalesce\(new\.name,''\)\)\)='nanang'[\s\S]*PERSONAL_VEHICLE/);
  assert.match(migration,/lower\(btrim\(coalesce\(new\.name,''\)\)\)='arip indirwan'[\s\S]*COMPANY_VEHICLE/);
  assert.match(migration,/finance_pay_expedisi_bru_driver_payout_v1/);
  assert.match(migration,/finance_cashflow_entries_v7/);
  assert.match(migration,/BAYAR HAK SOPIR BRU/);
  assert.match(migration,/public\.expedisi_bru_driver_payouts p/);
});

test('P&L mengakru hak sopir Bounty dan BRU saat INV lunas, bukan hanya setelah transfer payout',()=>{
  const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261216125103_expedition_bru_driver_payout_and_cashflow.sql'),'utf8');
  assert.match(migration,/sum\(p\.payout_due\) from public\.finance_expedition_driver_payout_preview_v2/);
  assert.match(migration,/sum\(p\.payout_due\) from public\.finance_expedisi_bru_driver_payout_preview_v1/);
  assert.match(migration,/Akrual hak sopir timbul ketika INV lunas/);
});


test('Arus Kas v7 tidak menggandakan payout Bounty yang sudah tercatat pada v6',()=>{
  const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261216125955_fix_duplicate_bounty_payout_cashflow.sql'),'utf8');
  assert.match(migration,/select \* from public\.finance_cashflow_entries_v6\(\)/);
  assert.match(migration,/BAYAR HAK SOPIR BRU/);
  assert.doesNotMatch(migration,/BAYAR HAK SOPIR BOUNTY/);
});
