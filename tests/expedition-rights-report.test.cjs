const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../modules/bms-finance.js'),'utf8');
const navigation=fs.readFileSync(path.join(__dirname,'../main-2321.js'),'utf8');
const dispatch=fs.readFileSync(path.join(__dirname,'../modules/bms-admin.js'),'utf8');

test('Invoice PDF restores original table colors and keeps left alignment and print colors',()=>{
  assert.match(source,/print-color-adjust:exact!important/);
  assert.match(source,/background:#2f86bd!important;background-color:#2f86bd!important;color:#fff!important/);
  assert.match(source,/tbody tr:nth-child\\(even\\) td\\{background:#f7f7f7!important\\}/);
  assert.match(source,/tbody tr:nth-child\\(odd\\) td\\{background:#fff!important\\}/);
  assert.match(source,/border-bottom:1px solid #ddd/);
  assert.doesNotMatch(source,/#174f73|#dcebf7|#f7fafd|bgcolor=/);
  assert.match(source,/text-align:left!important/);
  assert.match(source,/vertical-align:top;text-align:left!important;text-align-last:left!important/);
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

test('Aturan Nanang dan Arip tidak dicampur dengan aturan sopir lain yang belum ditetapkan',()=>{
  assert.match(source,/const company=isNanang\?100000:isArip\?\(isPaid\?net:null\):null/);
  assert.match(source,/const driverRight=isNanang\?\(isPaid\?Math\.max\(0,net-100000\):null\):isArip\?0:null/);
  assert.match(source,/KAS BERSIH KURANG DARI POTONGAN RP100\.000/);
  assert.match(source,/ATURAN HAK BELUM DITETAPKAN/);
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
  assert.match(source,/ATURAN HAK BRU BELUM DITETAPKAN/);
  assert.match(source,/x\.source==='BRU'/);
});

test('Baris SJ Bounty diberi sumber BOUNTY agar sopir seperti Nanang muncul pada pilihan INV',()=>{
  assert.match(source,/hakPerSjRows\.push\(\{source:'BOUNTY',invoice:inv,trip,driver,gross,tax,net,company,driverRight,status,paidOn:payout\?\.paid_on\|\|null\}\)/);
  assert.match(source,/selectedFlowRows=selectedFlowInvoice\?hakPerSjRows\.filter\(x=>x\.source===selectedFlowInvoice\.source&&x\.invoice\.id===selectedFlowInvoice\.invoice\.id\)/);
});

test('Laporan Per Sopir memakai alur pilih INV, buka rincian, lalu pilih sopir',()=>{
  assert.match(source,/__fxDriverReportFlow/);
  assert.match(source,/fxDriverFlowInvoice/);
  assert.match(source,/fxDriverFlowOpen/);
  assert.match(source,/fxDriverFlowDriver/);
  assert.match(source,/selectedFlowRows=selectedFlowInvoice\?hakPerSjRows\.filter/);
  assert.match(source,/selectedFlowReportRows=selectedFlowDriver\?selectedFlowRows\.filter/);
  assert.match(source,/BRU: aturan hak perusahaan dan hak sopir belum ditetapkan/);
});
