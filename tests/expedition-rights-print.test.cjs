const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');

test('invoice detail prints only the active driver and SJ, with matching totals and pending status',async()=>{
  const dom=new JSDOM('<main id="app"></main>',{url:'https://example.test/app/',runScripts:'outside-only'});
  try{
    const w=dom.window, date='2026-12-16';
    const trip=(id,driver)=>({id,driver,trip_date:date,mts_sj:'SJ-'+id,trip_price:500000,vehicle:'T 1234',zone:'Area 1'});
    const inv=(id,status)=>({id,invoice_number:'INV-'+id,invoice_date:date,status,total_amount:1000000});
    const fixtures={
      finance_expedition_trips:[trip('N','Nanang'),trip('A','Arip'),trip('P','Nanang')],
      finance_expedition_invoices:[inv('1','PAID'),inv('2','ISSUED'),inv('3','ISSUED')],
      finance_expedition_invoice_items:[{invoice_id:'1',trip_id:'N'},{invoice_id:'1',trip_id:'A'},{invoice_id:'2',trip_id:'P'}],
      finance_expedition_payments:[{invoice_id:'1',paid_on:date,amount:980000,tax_deduction:20000}],
      finance_expedition_driver_payouts:[{invoice_id:'1',driver_name:'Nanang',paid_on:date,payout_amount:390000}],
      expedition_drivers:[{name:'Nanang',settlement_type:'PERSONAL_VEHICLE'},{name:'Arip',settlement_type:'COMPANY_VEHICLE'}],
      expedisi_bru_invoices:[{...inv('4','LUNAS'),total_amount:500000}],
      expedisi_bru_trips:[{id:'B',driver_name:'Arip',trip_date:date,sj_number:'BRU-SJ',vehicle_number:'T 5555',area_name_snapshot:'Area BRU',tariff_amount_snapshot:500000}],
      expedisi_bru_invoice_items:[{invoice_id:'4',trip_id:'B',amount:500000}],
      expedisi_bru_payments:[{invoice_id:'4',paid_on:date,amount:490000,tax_deduction:10000}]
    };
    let captured;
    const read=name=>({select(){return this},order(){return this},then(resolve){resolve({data:fixtures[name]||[]})}});
    Object.assign(w,{db:{from:read,rpc:async()=>({data:[]})},tab:'rincian_hak_sopir',
      esc:x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
      prodNum:x=>Number(x||0),prodFmt:x=>Number(x).toLocaleString('id-ID',{maximumFractionDigits:0}),prodDateId:x=>x||'-',
      layout:html=>{w.document.querySelector('#app').innerHTML=html},msg:message=>{throw new Error(message)},
      BMSCore:{savePdfHtml:async(html,filename,options)=>{captured={html,filename,options}}}});
    w.eval(fs.readFileSync(path.join(__dirname,'../modules/bms-finance.js'),'utf8'));
    await w.financeExpeditionDriverRightsPage();
    const get=id=>w.document.getElementById(id);
    assert.equal(get('fxDriverFlowPrint'),null);
    const openInvoice=async key=>{const select=get('fxDriverFlowInvoice');select.value=key;select.onchange();await get('fxDriverFlowOpen').onclick()};
    await openInvoice('BOUNTY:1');
    assert.equal(get('fxDriverFlowPrint').disabled,false);
    await get('fxDriverFlowPrint').onclick();
    let printed=new JSDOM(captured.html).window.document;
    assert.equal(printed.querySelectorAll('tbody tr').length,2);
    assert.match(printed.querySelector('.rights-summary').textContent,/Rp 880\.000/);
    assert.equal(captured.options.pageSize,'landscape');
    assert.match(captured.filename,/Semua_Sopir/);
    const select=get('fxDriverFlowDriver');select.value='Nanang';await select.onchange();
    await get('fxDriverFlowPrint').onclick();
    printed=new JSDOM(captured.html).window.document;
    assert.equal(printed.querySelectorAll('tbody tr').length,1);
    assert.match(printed.body.textContent,/SJ-N/);
    assert.doesNotMatch(printed.body.textContent,/SJ-A|Arip|SJ-P/);
    assert.match(printed.body.textContent,/Rp 390\.000/);
    assert.match(printed.body.textContent,/DIBAYAR · 2026-12-16/);
    assert.equal(printed.querySelectorAll('button,select,input').length,0);
    assert.match(captured.filename,/Nanang/);
    await openInvoice('BOUNTY:2');
    await get('fxDriverFlowPrint').onclick();
    assert.match(captured.html,/Menunggu pembayaran/);
    assert.match(captured.html,/Belum ditetapkan/);
    await openInvoice('BOUNTY:3');
    assert.equal(get('fxDriverFlowPrint').disabled,true);
    await openInvoice('BRU:4');
    await get('fxDriverFlowPrint').onclick();
    printed=new JSDOM(captured.html).window.document;
    assert.match(printed.body.textContent,/BRU-SJ/);
    assert.match(printed.querySelector('.rights-summary').textContent,/Rp 490\.000/);
    assert.doesNotMatch(printed.body.textContent,/SJ-N/);
  }finally{dom.window.close()}
});
