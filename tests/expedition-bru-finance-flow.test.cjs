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
