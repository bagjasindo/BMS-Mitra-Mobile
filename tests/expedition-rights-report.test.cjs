const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../modules/bms-finance.js'),'utf8');

test('Laporan Expedisi menyediakan menu Rincian Hak per SJ',()=>{
  assert.match(source,/\['RINCIAN_HAK','Rincian Hak per SJ'\]/);
  assert.match(source,/st\.view==='RINCIAN_HAK'/);
  assert.match(source,/No\. SJ/);
  assert.match(source,/Filter Sopir/);
});

test('Rincian Hak hanya menghitung INV PAID dan mengalokasikan pajak/kas secara proporsional',()=>{
  assert.match(source,/if\(!inv\|\|inv\.status!=='PAID'\)continue/);
  assert.match(source,/const ratio=gross\/invoiceGross/);
  assert.match(source,/const tax=gross>0\?invoiceTax\*ratio:0/);
  assert.match(source,/const net=gross>0\?invoiceCash\*ratio:0/);
});

test('Aturan Nanang dan Arip tidak dicampur dengan aturan sopir lain yang belum ditetapkan',()=>{
  assert.match(source,/isNanang\?100000:isArip\?net:null/);
  assert.match(source,/isNanang\?net-100000:isArip\?0:null/);
  assert.match(source,/ATURAN HAK BELUM DITETAPKAN/);
});
