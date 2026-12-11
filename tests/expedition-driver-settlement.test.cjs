const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../modules/bms-expedition-reports.js'),'utf8'),ctx=vm.createContext({});vm.runInContext(source,ctx);

test('pembagian kas bersih Nanang proporsional pada INV berisi SJ beberapa sopir',()=>{
  const m=ctx.expeditionDriverSettlementModel({
    invoiceTotal:3000000,cashReceived:2850000,taxDeduction:150000,
    trips:[
      {driver:'Nanang',trip_price:700000,additional:0,deduction:0},
      {driver:'Arip Indirwan',trip_price:1000000,additional:0,deduction:0},
      {driver:'Nanang',trip_price:800000,additional:0,deduction:0},
      {driver:'Arip Indirwan',trip_price:500000,additional:0,deduction:0}
    ]
  });
  assert.equal(m.sjCount,2);
  assert.equal(m.grossShare,1500000);
  assert.equal(m.taxShare,75000);
  assert.equal(m.netCashShare,1425000);
  assert.equal(m.companyFee,200000);
  assert.equal(m.payoutDue,1225000);
  assert.equal(m.valid,true);
});

test('SJ Arip tetap bagian perusahaan dan tidak memiliki potongan/payout Nanang',()=>{
  const m=ctx.expeditionDriverSettlementModel({
    invoiceTotal:1000000,cashReceived:950000,taxDeduction:50000,
    trips:[{driver:'Arip Indirwan',trip_price:1000000}]
  });
  assert.equal(m.sjCount,0);
  assert.equal(m.companyFee,0);
  assert.equal(m.payoutDue,0);
  assert.equal(m.valid,true);
});

test('payout ditolak bila bagian bersih tidak cukup menutup Rp100.000 per SJ',()=>{
  const m=ctx.expeditionDriverSettlementModel({
    invoiceTotal:1000000,cashReceived:50000,taxDeduction:950000,
    trips:[{driver:'Nanang',trip_price:1000000}]
  });
  assert.equal(m.valid,false);
  assert.equal(m.payoutDue,0);
});
