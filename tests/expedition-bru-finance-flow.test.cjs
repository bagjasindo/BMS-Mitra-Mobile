const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const finance=fs.readFileSync(path.join(__dirname,'../modules/bms-finance.js'),'utf8');
const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261215150000_expedition_bounty_bru_combined_profit_loss.sql'),'utf8');

test('Laporan Keuangan Expedisi menggabungkan invoice, pembayaran, pajak dan piutang Bounty + BRU',()=>{
  assert.match(finance,/db\.from\('expedisi_bru_invoices'\)/);
  assert.match(finance,/db\.from\('expedisi_bru_payments'\)/);
  assert.match(finance,/const reportBruInvoices=bruInvoices\.filter\(bruInvoiceMatches\)/);
  assert.match(finance,/const allReportPayments=/);
  assert.match(finance,/const bruReceivable=/);
  assert.match(migration,/from public\.expedisi_bru_invoices i/);
  assert.match(migration,/from public\.expedisi_bru_payments p/);
  assert.match(migration,/sum\(p\.amount\+coalesce\(p\.tax_deduction,0\)\)/);
});

test('Buku Besar memperlakukan uang muka BRU sebagai arus kas dan tidak menggandakan realisasi biaya sebagai kas keluar',()=>{
  assert.match(finance,/db\.from\('expedisi_bru_cash_advances'\)/);
  assert.match(finance,/BRU-KAS-JALAN-REALISASI:/);
  assert.match(finance,/bruCashIssuedTotal/);
  assert.match(finance,/bruCashReturnedTotal/);
  assert.match(finance,/bruCashAdditionalTotal/);
  assert.match(finance,/cashBopOutTotal/);
  assert.match(finance,/Pengembalian Kas Jalan BRU/);
  assert.match(finance,/Tambahan Kas Jalan BRU/);
});

test('Menu BOP Expedisi menampilkan realisasi biaya BRU dari pertanggungjawaban Kas Jalan tanpa input ulang',()=>{
  assert.match(finance,/Biaya Aktual BRU · Dari Pertanggungjawaban Kas Jalan/);
  assert.match(finance,/const bruBopRows=rows\.filter/);
  assert.match(finance,/Input dan koreksi uang muka tetap dilakukan di menu Kas Jalan BRU/);
});


test('Pembayaran INV BRU harus satu kali, langsung lunas, dan pajaknya tepat 2%',()=>{
  assert.match(finance,/const tax=Math\\.round\\(max\\*0\\.02\\),expectedAmount=max-tax/);
  assert.match(finance,/bruPayments\\.some\\(p=>p\\.invoice_id===invoiceId\\)/);
  assert.match(finance,/Nominal diterima BRU harus Rp/);
  assert.match(finance,/Pajak otomatis 2% dari total INV/);
  const fullPayment=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261215170000_expedisi_bru_full_payment_only.sql'),'utf8');
  assert.match(fullPayment,/expedisi_bru_validate_full_payment/);
  assert.match(fullPayment,/Pembayaran bertahap tidak diperbolehkan/);
  assert.match(fullPayment,/new\\.amount\\+coalesce\\(new\\.tax_deduction,0\\)/);
  assert.match(fullPayment,/sum\\(amount\\+coalesce\\(tax_deduction,0\\)\\)/);
  const strictPayment=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261216140000_expedition_single_receipt_exact_2pct_guard.sql'),'utf8');
  assert.match(strictPayment,/v_tax:=round\\(v_total\\*0\\.02,0\\)/);
  assert.match(strictPayment,/Pelunasan BRU harus sesuai pajak 2%/);
  assert.match(strictPayment,/INV BRU hanya boleh memiliki satu transaksi pelunasan/);
});

test('Penerimaan Bounty dikunci satu kali penuh dan pajaknya tepat 2%',()=>{
  const strictPayment=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261216140000_expedition_single_receipt_exact_2pct_guard.sql'),'utf8');
  assert.match(strictPayment,/finance_validate_expedition_payment_2pct_v1/);
  assert.match(strictPayment,/Satu INV Bounty hanya boleh memiliki satu penerimaan penuh/);
  assert.match(strictPayment,/INV Bounty sudah memiliki penerimaan/);
  assert.match(strictPayment,/finance_save_expedition_payment_atomic/);
  assert.match(finance,/Pajak otomatis 2% dari total INV/);
  assert.match(finance,/Nominal diterima harus Rp/);
});

test('Penerimaan BRU dapat dikoreksi aman sebelum payout dan terkunci setelah hak sopir dibayar',()=>{
  assert.match(finance,/window\.__bruPaymentEdit/);
  assert.match(finance,/data-edit-bru-payment/);
  assert.match(finance,/finance_correct_expedisi_bru_payment_v1/);
  assert.match(finance,/if\(editBruPayment\)/);
  assert.match(finance,/editBruPayment&&editBruPayment\.invoice_id===selected\.id\?prodNum\(selected\.total_amount\):bruOutstanding\(selected\)/);
  assert.match(finance,/Terkunci · hak sopir sudah dibayar/);
  const correction=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261216125352_expedisi_bru_payment_correction.sql'),'utf8');
  assert.match(correction,/finance_correct_expedisi_bru_payment_v1/);
  assert.match(correction,/Penerimaan BRU tidak dapat dikoreksi setelah hak sopir dibayarkan/);
  assert.match(correction,/Koreksi hanya tersedia untuk INV BRU dengan satu penerimaan penuh/);
  assert.match(correction,/tax_deduction=v_tax/);
});


test('Nanang tidak dapat menerima Kas Jalan BRU dari UI maupun database',()=>{
  const bru=fs.readFileSync(path.join(__dirname,'../modules/bms-expedition-bru.js'),'utf8');
  assert.match(bru,/trips\.filter\(t=>String\(t\.driver_name\|\|''\)\.trim\(\)\.toLowerCase\(\)!=='nanang'\)/);
  const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261216125703_bru_cash_advance_block_private_driver.sql'),'utf8');
  assert.match(migration,/Kas Jalan BRU tidak boleh diberikan kepada Nanang/);
  assert.match(migration,/trg_bru_cash_advance_personal_vehicle/);
  assert.match(migration,/before insert or update of trip_id,driver/);
  assert.match(migration,/revoke all on function public\.enforce_bru_cash_advance_personal_vehicle\(\) from public,anon,authenticated/);
});


test('Ringkasan Penerimaan BRU tidak memasukkan INV yang dibatalkan',()=>{
  assert.match(finance,/const activeBruInvoices=bruInvoices\.filter\(i=>i\.status!=='BATAL'\)/);
  assert.match(finance,/activeBruInvoices\.reduce\(\(n,x\)=>n\+prodNum\(x\.total_amount\),0\)/);
  assert.match(finance,/\.\.\.activeBruInvoices\.map\(x=>\(\{source:'BRU'/);
});
