async function financeExpeditionBruMasterPage(){
  if(profile?.role!=='ADMIN')return layout('<section class="panel"><h3>Akses Ditolak</h3><p>Master tarif BRU hanya dapat dikelola Administrator.</p></section>');
  const {data,error}=await db.from('expedisi_bru_areas').select('*').order('area_name');
  const areas=data||[];
  const editId=window.__bruAreaEdit||'';
  const editArea=areas.find(x=>x.id===editId)||null;
  const money=v=>'Rp '+prodFmt(v||0,0);
  let html='<section class="panel"><h3>Master Tarif Wilayah BRU</h3><p class="muted">Tarif ditentukan berdasarkan wilayah, bukan kendaraan atau sopir. Perubahan tarif hanya berlaku untuk Surat Jalan baru; transaksi lama tetap memakai snapshot tarif saat dibuat.</p>'+
    '<form id="bruAreaForm" class="form-vertical">'+
      '<label>Nama Wilayah<input name="area_name" required value="'+esc(editArea?.area_name||'')+'"></label>'+
      '<label>Kode Tarif<input name="tariff_code" value="'+esc(editArea?.tariff_code||'')+'"></label>'+
      '<label>Tarif (Rp/kg)<input name="tariff_amount" data-number="1" inputmode="decimal" required value="'+(editArea?fmtNumber(editArea.tariff_amount||0):'')+'"></label>'+
      '<div class="inline-actions"><button type="submit">'+(editArea?'Simpan Perubahan':'Tambah Wilayah')+'</button>'+(editArea?'<button type="button" id="bruAreaCancel">Batal</button>':'')+'</div>'+
    '</form></section>'+
    '<section class="panel"><h3>Daftar Master Tarif Wilayah BRU</h3><div class="tablewrap"><table id="bruAreaTable"><thead><tr><th>Wilayah</th><th>Kode Tarif</th><th>Tarif Rp/kg</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+
    areas.map(a=>'<tr><td>'+esc(a.area_name)+'</td><td>'+esc(a.tariff_code||'-')+'</td><td>'+money(a.tariff_amount)+'</td><td>'+(a.active?'AKTIF':'NONAKTIF')+'</td><td><div class="inline-actions"><button type="button" data-bru-area-edit="'+esc(a.id)+'">Edit</button><button type="button" class="btn-danger" data-bru-area-delete="'+esc(a.id)+'">Hapus</button></div></td></tr>').join('')+
    '</tbody></table></div>'+(areas.length?'':'<p class="muted">Belum ada master wilayah BRU.</p>')+'</section>';
  layout(html);bindNumberInputs();if(error)msg(error.message);
  const form=document.getElementById('bruAreaForm');
  if(form)form.onsubmit=async ev=>{
    ev.preventDefault();const fd=new FormData(form),amount=normalizeInputID(fd.get('tariff_amount')),name=String(fd.get('area_name')||'').trim();
    if(!name||!amount||amount<=0)return msg('Nama wilayah dan tarif harus diisi.');
    const payload={area_name:name,tariff_code:String(fd.get('tariff_code')||'').trim()||null,tariff_amount:amount,active:true,updated_at:new Date().toISOString()};
    const result=editArea?await db.from('expedisi_bru_areas').update(payload).eq('id',editArea.id):await db.from('expedisi_bru_areas').insert(payload);
    if(result.error)return msg(result.error.message);
    window.__bruAreaEdit='';await financeExpeditionBruMasterPage();msg('Master tarif wilayah BRU tersimpan.',true);
  };
  document.getElementById('bruAreaCancel')?.addEventListener('click',async()=>{window.__bruAreaEdit='';await financeExpeditionBruMasterPage();});
  document.querySelectorAll('[data-bru-area-edit]').forEach(b=>b.onclick=async()=>{window.__bruAreaEdit=b.dataset.bruAreaEdit;await financeExpeditionBruMasterPage();});
  document.querySelectorAll('[data-bru-area-delete]').forEach(b=>b.onclick=async()=>{
    const id=b.dataset.bruAreaDelete;
    if(!await appConfirm('Hapus wilayah tarif ini? Wilayah yang sudah dipakai transaksi tidak dapat dihapus.'))return;
    const {error}=await db.from('expedisi_bru_areas').delete().eq('id',id);
    if(error)return msg(error.message);
    await financeExpeditionBruMasterPage();msg('Wilayah tarif dihapus.',true);
  });
}

async function financeExpeditionBruPage(){
  const role=profile?.role||'';
  const canOps=['ADMIN','LOGISTIK'].includes(role);
  const canFinance=['ADMIN','KEUANGAN'].includes(role);
  const canMaster=role==='ADMIN';
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const invoiceReadAllowed=['ADMIN','KEUANGAN','OWNER'].includes(role);
  const [ar,dr,vr,cr,tr,ir,pr,iir]=await Promise.all([
    db.from('expedisi_bru_areas').select('*').order('area_name'),
    db.from('expedition_drivers').select('id,code,name,active').eq('active',true).order('name'),
    db.from('expedition_vehicles').select('id,plate_number,vehicle_type,active').eq('active',true).order('plate_number'),
    db.from('expedisi_bru_cargos').select('*').eq('active',true).order('cargo_name'),
    db.from('expedisi_bru_trips').select('*').order('trip_date',{ascending:false}).order('created_at',{ascending:false}),
    invoiceReadAllowed?db.from('expedisi_bru_invoices').select('*').order('invoice_date',{ascending:false}).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
    invoiceReadAllowed?db.from('expedisi_bru_payments').select('*').order('paid_on',{ascending:false}).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
    invoiceReadAllowed?db.from('expedisi_bru_invoice_items').select('*'):Promise.resolve({data:[],error:null}),
  ]);
  const areas=ar.data||[],drivers=dr.data||[],vehicles=vr.data||[],cargos=cr.data||[],trips=tr.data||[],invoices=ir.data||[],payments=pr.data||[],invoiceItems=iir.data||[];
  const err=[ar,dr,vr,cr,tr,ir,pr,iir].find(x=>x.error)?.error;
  const n=v=>{const x=normalizeInputID(v);return x==null?0:Number(x)||0;};
  const money=v=>'Rp '+prodFmt(v||0,0);
  const areaFor=id=>areas.find(x=>x.id===id);
  const itemsFor=id=>invoiceItems.filter(x=>x.invoice_id===id);
  const paidFor=id=>payments.filter(x=>x.invoice_id===id).reduce((s,x)=>s+prodNum(x.amount),0);
  const taxFor=id=>payments.filter(x=>x.invoice_id===id).reduce((s,x)=>s+prodNum(x.tax_deduction),0);
  const invoiceForTrip=id=>invoiceItems.find(x=>x.trip_id===id)?.invoice_id||'';
  const isBilled=t=>invoiceReadAllowed?!!invoiceForTrip(t.id):t.status==='SUDAH_INV';
  const totalFor=t=>prodNum(t.tariff_amount_snapshot);
  const outstanding=i=>Math.max(0,prodNum(i.total_amount)-paidFor(i.id)-taxFor(i.id));
  const editId=window.__bruTripEdit||'';
  const editTrip=trips.find(x=>x.id===editId&&!isBilled(x))||null;
  const editAreaId=window.__bruAreaEdit||'';
  const editArea=areas.find(x=>x.id===editAreaId)||null;
  const invoiceEditId=window.__bruInvoiceEdit||'';
  const editInvoice=invoices.find(x=>x.id===invoiceEditId)||null;
  const editInvoiceTripIds=new Set(editInvoice?itemsFor(editInvoice.id).map(x=>x.trip_id):[]);
  const editInvoiceLocked=!!editInvoice&&payments.some(x=>x.invoice_id===editInvoice.id);
  const selectedIds=window.__bruSelectedTrips instanceof Set?window.__bruSelectedTrips:new Set();
  window.__bruSelectedTrips=selectedIds;
  const unbilled=trips.filter(t=>!isBilled(t)&&t.status!=='BATAL');
  const invoiceTrips=editInvoice?trips.filter(t=>t.status!=='BATAL'&&(!isBilled(t)||editInvoiceTripIds.has(t.id))):unbilled;
  const formatDate=s=>s?prodDateId(s):'-';
  const nextBruInvoiceNumber=invoiceDate=>{
    let max=0;
    for(const inv of invoices){const m=String(inv.invoice_number||'').match(/^(\d+)\/BMS\/\d{4}\/\d{2}\/\d{2}$/);if(m)max=Math.max(max,Number(m[1])||0);}
    const p=String(invoiceDate||today).split('-');
    return String(max+1).padStart(3,'0')+'/BMS/'+p[0]+'/'+p[1]+'/'+p[2];
  };
  const option=(items,value,label)=>'<option value="'+esc(value)+'">'+esc(label)+'</option>';
  let html='<section class="panel"><h3>Ekspedisi BRU Majalengka</h3><p class="muted">Alur BRU mengikuti BMS Express: tarif per wilayah dalam Rp/kg, tarif efektif menyesuaikan minimum PKS 8.000 kg untuk muatan di bawah 8 ton, dan beberapa SJ dapat digabung dalam satu INV. Master kendaraan dan sopir memakai data BMS Mitra Mobile.</p><div class="rhpp-summary-cards">'+
    '<div class="rhpp-summary-card"><span>Jumlah SJ</span><strong>'+trips.length+'</strong></div>'+
    '<div class="rhpp-summary-card"><span>Belum INV</span><strong>'+unbilled.length+'</strong></div>'+
    '<div class="rhpp-summary-card"><span>Total INV</span><strong>'+money(invoices.reduce((s,x)=>s+prodNum(x.total_amount),0))+'</strong></div>'+
    '<div class="rhpp-summary-card"><span>Sisa Piutang</span><strong>'+money(invoices.reduce((s,x)=>s+outstanding(x),0))+'</strong></div>'+
    '</div></section>';
  if(canOps){
    html+='<section class="panel"><h3>'+(editTrip?'Edit Surat Jalan BRU':'Input Surat Jalan BRU')+'</h3><form id="bruTripForm" class="form-vertical">'+
      '<label>Tanggal<input type="date" name="trip_date" value="'+esc(editTrip?.trip_date||today)+'" required></label>'+
      '<label>Nomor Surat Jalan<input name="sj_number" value="'+esc(editTrip?.sj_number||'')+'" required></label>'+
      '<label>Sopir<select name="driver_name" required><option value="">Pilih Sopir</option>'+drivers.map(d=>'<option value="'+esc(d.name)+'" '+(editTrip?.driver_name===d.name?'selected':'')+'>'+esc(d.code+' · '+d.name)+'</option>').join('')+'</select></label>'+
      '<label>No. Polisi<select name="vehicle_id" required><option value="">Pilih Kendaraan</option>'+vehicles.map(v=>'<option value="'+esc(v.id)+'" '+(editTrip?.vehicle_id===v.id?'selected':'')+'>'+esc(v.plate_number+(v.vehicle_type?' · '+v.vehicle_type:''))+'</option>').join('')+'</select></label>'+
      '<label>Muatan<input name="cargo_name" list="bruCargoList" value="'+esc(editTrip?.cargo_name||'')+'" required></label><datalist id="bruCargoList">'+cargos.map(c=>'<option value="'+esc(c.cargo_name)+'"></option>').join('')+'</datalist>'+
      '<label>Tonase (ton)<input name="quantity" type="text" inputmode="decimal" data-number="1" value="'+(editTrip?fmtNumber(editTrip.quantity):'')+'" required></label>'+
      '<label>Area Terakhir<select name="last_area_id" id="bruAreaSelect" required><option value="">Pilih wilayah</option>'+areas.filter(a=>a.active).map(a=>'<option value="'+esc(a.id)+'" '+(editTrip?.last_area_id===a.id?'selected':'')+'>'+esc(a.area_name+' · '+money(a.tariff_amount)+'/kg')+'</option>').join('')+'</select></label>'+
      '<label>Tarif Dasar (Rp/kg)<input id="bruBaseRate" readonly value="'+(editTrip?fmtNumber(editTrip.tariff_amount_snapshot&&editTrip.quantity?Math.round(prodNum(editTrip.tariff_amount_snapshot)/Math.max(1,prodNum(editTrip.quantity)*1000)):0):'')+'"></label>'+
      '<label>Berat Aktual (kg)<input id="bruActualKg" readonly></label><label>Berat Muatan (kg)<input id="bruBillableKg" readonly></label><label>Tarif Efektif (Rp/kg)<input id="bruEffectiveRate" readonly></label>'+
      '<label>Total Tagihan<input id="bruTotal" readonly></label><label>Catatan<textarea name="notes">'+esc(editTrip?.notes||'')+'</textarea></label>'+
      '<div class="inline-actions"><button type="submit">'+(editTrip?'Simpan Perubahan':'Simpan Surat Jalan')+'</button>'+(editTrip?'<button type="button" id="bruTripCancel">Batal</button>':'')+'</div></form></section>';
  }
  html+='<section class="panel"><h3>Data Surat Jalan BRU</h3><div class="tablewrap"><table id="bruTripTable"><thead><tr><th>Tanggal</th><th>No. SJ</th><th>Sopir</th><th>No. Polisi</th><th>Muatan</th><th>Tonase</th><th>Wilayah</th><th>Tarif/kg</th><th>Berat Muatan</th><th>Total</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+
    trips.map(t=>'<tr><td>'+formatDate(t.trip_date)+'</td><td>'+esc(t.sj_number)+'</td><td>'+esc(t.driver_name||'-')+'</td><td>'+esc(t.vehicle_number||vehicles.find(v=>v.id===t.vehicle_id)?.plate_number||'-')+'</td><td>'+esc(t.cargo_name||'-')+'</td><td>'+prodFmt(t.quantity||0,3)+' ton</td><td>'+esc(t.area_name_snapshot)+'</td><td>'+money(t.tariff_per_kg_snapshot||0)+'</td><td>'+prodFmt(prodNum(t.quantity||0)*1000,0)+' kg</td><td><strong>'+money(totalFor(t))+'</strong></td><td>'+(isBilled(t)?'SUDAH INV':t.status==='BATAL'?'BATAL':'BELUM INV')+'</td><td>'+(canOps&&!isBilled(t)?'<div class="inline-actions"><button type="button" data-bru-trip-edit="'+esc(t.id)+'">Edit</button><button type="button" class="btn-danger" data-bru-trip-delete="'+esc(t.id)+'">Hapus</button></div>':'-')+'</td></tr>').join('')+
    '</tbody></table></div>'+(trips.length?'':'<p class="muted">Belum ada Surat Jalan BRU.</p>')+'</section>';
  if(canFinance){
    html+='<section class="panel"><h3>'+(editInvoice?'Edit INV BRU':'Buat INV BRU')+'</h3><p class="muted">'+(editInvoice?'Ubah data INV dan daftar SJ sebelum ada pembayaran.':'Pilih beberapa SJ yang belum masuk INV. Nomor INV dibuat otomatis.')+'</p><form id="bruInvoiceForm" class="form-vertical"><label>Nomor INV<input name="invoice_number" value="'+esc(editInvoice?.invoice_number||'')+'" '+(editInvoice?'required':'readonly')+'></label><label>Tanggal INV<input type="date" name="invoice_date" value="'+esc(editInvoice?.invoice_date||today)+'" required></label><label>Jatuh Tempo<input type="date" name="due_date" value="'+esc(editInvoice?.due_date||'')+'"></label><label>Catatan<textarea name="notes">'+esc(editInvoice?.notes||'')+'</textarea></label><fieldset><legend>Pilih Surat Jalan</legend><div class="fx-trip-list">'+invoiceTrips.map(t=>'<label class="fx-trip-option"><input type="checkbox" name="trip_ids" value="'+esc(t.id)+'" '+((editInvoice?editInvoiceTripIds.has(t.id):selectedIds.has(t.id))?'checked':'')+' '+(editInvoiceLocked?'disabled':'')+'><span class="fx-trip-checkmark"></span><span class="fx-trip-text"><strong>'+esc(formatDate(t.trip_date)+' · SJ '+t.sj_number)+'</strong><small>'+esc(t.area_name_snapshot+' · '+money(totalFor(t)))+'</small></span></label>').join('')+'</div></fieldset>'+(editInvoiceLocked?'<p class="muted">INV ini sudah memiliki pembayaran sehingga tidak dapat diedit.</p>':'')+'<div class="inline-actions"><button type="submit" '+(!invoiceTrips.length||editInvoiceLocked?'disabled':'')+'>'+(editInvoice?'Simpan Perubahan INV':'Terbitkan INV BRU')+'</button>'+(editInvoice?'<button type="button" id="bruInvoiceCancel">Batal</button>':'')+'</div></form></section>';
  }
  html+='<section class="panel"><h3>Daftar INV BRU</h3><div class="tablewrap"><table id="bruInvoiceTable"><thead><tr><th>No. INV</th><th>Tanggal</th><th>Jumlah SJ</th><th>Total</th><th>Dibayar</th><th>Potongan Pajak</th><th>Sisa</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+
    invoices.map(i=>{const locked=payments.some(p=>p.invoice_id===i.id);return '<tr><td><strong>'+esc(i.invoice_number)+'</strong></td><td>'+formatDate(i.invoice_date)+'</td><td>'+itemsFor(i.id).length+'</td><td>'+money(i.total_amount)+'</td><td>'+money(paidFor(i.id))+'</td><td>'+money(taxFor(i.id))+'</td><td>'+money(outstanding(i))+'</td><td>'+esc(i.status)+'</td><td><div class="inline-actions"><button type="button" data-bru-invoice-print="'+esc(i.id)+'">Cetak</button>'+(locked||!canFinance?'<span class="muted">'+(locked?'Terkunci pembayaran':'Lihat saja')+'</span>':'<button type="button" data-bru-invoice-edit="'+esc(i.id)+'">Edit</button><button type="button" class="btn-danger" data-bru-invoice-delete="'+esc(i.id)+'">Hapus</button>')+'</div></td></tr>';}).join('')+
    '</tbody></table></div>'+(invoices.length?'':'<p class="muted">Belum ada INV BRU.</p>')+'</section>';
  layout(html);bindNumberInputs();if(err)msg(err.message);
  const tripForm=document.getElementById('bruTripForm'),areaSelect=document.getElementById('bruAreaSelect');
  const calc=()=>{
    if(!tripForm)return;
    const fd=new FormData(tripForm),area=areaFor(String(fd.get('last_area_id')||'')),tons=n(fd.get('quantity')),kg=Math.round(tons*1000),base=prodNum(area?.tariff_amount||0);
    const billable=kg>0&&kg<8000?8000:kg,rate=kg>0&&kg<8000?Math.floor(base*8000/kg):base,total=kg*rate;
    document.getElementById('bruBaseRate').value=base?fmtNumber(base):'';
    document.getElementById('bruActualKg').value=kg?prodFmt(kg,0):'';
    document.getElementById('bruBillableKg').value=billable?prodFmt(billable,0):'';
    document.getElementById('bruEffectiveRate').value=rate?fmtNumber(rate):'';
    document.getElementById('bruTotal').value=total?money(total):'';
  };
  if(tripForm){tripForm.querySelectorAll('input,select').forEach(x=>x.addEventListener('input',calc));if(areaSelect)areaSelect.addEventListener('change',calc);calc();}
  if(tripForm)tripForm.onsubmit=async ev=>{
    ev.preventDefault();const fd=new FormData(tripForm),tons=n(fd.get('quantity')),kg=Math.round(tons*1000),area=areaFor(String(fd.get('last_area_id')||'')),vehicle=vehicles.find(v=>v.id===String(fd.get('vehicle_id')||'')),base=prodNum(area?.tariff_amount||0);
    if(!area||!vehicle||!String(fd.get('driver_name')||'').trim()||tons<=0||base<=0)return msg('Lengkapi tanggal, SJ, sopir, kendaraan, tonase, dan wilayah dengan tarif aktif.');
    const billable=kg>0&&kg<8000?8000:kg,rate=kg>0&&kg<8000?Math.floor(base*8000/kg):base,total=kg*rate;
    const payload={trip_date:String(fd.get('trip_date')),sj_number:String(fd.get('sj_number')).trim(),driver_name:String(fd.get('driver_name')).trim(),vehicle_id:vehicle.id,vehicle_number:vehicle.plate_number,cargo_name:String(fd.get('cargo_name')||'').trim(),quantity:tons,last_area_id:area.id,area_name_snapshot:area.area_name,tariff_code_snapshot:area.tariff_code||null,tariff_amount_snapshot:total,base_tariff_per_kg_snapshot:base,tariff_per_kg_snapshot:rate,billable_weight_kg_snapshot:billable,destination_names_snapshot:area.area_name,notes:String(fd.get('notes')||'').trim()||null};
    const result=editTrip?await db.from('expedisi_bru_trips').update(payload).eq('id',editTrip.id):await db.from('expedisi_bru_trips').insert(payload);
    if(result.error)return msg(result.error.message);
    window.__bruTripEdit='';await financeExpeditionBruPage();msg(editTrip?'Surat Jalan BRU diperbarui.':'Surat Jalan BRU tersimpan.',true);
  };
  document.getElementById('bruTripCancel')?.addEventListener('click',async()=>{window.__bruTripEdit='';await financeExpeditionBruPage();});
  document.querySelectorAll('[data-bru-trip-edit]').forEach(b=>b.onclick=async()=>{window.__bruTripEdit=b.dataset.bruTripEdit;await financeExpeditionBruPage();});
  document.querySelectorAll('[data-bru-trip-delete]').forEach(b=>b.onclick=async()=>{const id=b.dataset.bruTripDelete;if(!await appConfirm('Hapus Surat Jalan BRU ini?'))return;const {error}=await db.from('expedisi_bru_trips').delete().eq('id',id);if(error)return msg(error.message);await financeExpeditionBruPage();msg('Surat Jalan BRU dihapus.',true);});
  const areaForm=document.getElementById('bruAreaForm');
  if(areaForm)areaForm.onsubmit=async ev=>{
    ev.preventDefault();const fd=new FormData(areaForm),amount=n(fd.get('tariff_amount')),name=String(fd.get('area_name')||'').trim();
    if(!name||amount<=0)return msg('Nama wilayah dan tarif harus diisi.');
    const payload={area_name:name,tariff_code:String(fd.get('tariff_code')||'').trim()||null,tariff_amount:amount,active:true,updated_at:new Date().toISOString()};
    const result=editArea?await db.from('expedisi_bru_areas').update(payload).eq('id',editArea.id):await db.from('expedisi_bru_areas').insert(payload);
    if(result.error)return msg(result.error.message);window.__bruAreaEdit='';await financeExpeditionBruPage();msg('Master tarif wilayah BRU tersimpan.',true);
  };
  document.getElementById('bruAreaCancel')?.addEventListener('click',async()=>{window.__bruAreaEdit='';await financeExpeditionBruPage();});
  document.querySelectorAll('[data-bru-area-edit]').forEach(b=>b.onclick=async()=>{window.__bruAreaEdit=b.dataset.bruAreaEdit;await financeExpeditionBruPage();});
  document.querySelectorAll('[data-bru-area-delete]').forEach(b=>b.onclick=async()=>{const id=b.dataset.bruAreaDelete;if(!await appConfirm('Hapus wilayah tarif ini? Wilayah yang sudah dipakai transaksi tidak dapat dihapus.'))return;const {error}=await db.from('expedisi_bru_areas').delete().eq('id',id);if(error)return msg(error.message);await financeExpeditionBruPage();msg('Wilayah tarif dihapus.',true);});
  const invoiceForm=document.getElementById('bruInvoiceForm');
  if(invoiceForm)invoiceForm.onsubmit=async ev=>{
    ev.preventDefault();
    const fd=new FormData(invoiceForm);
    const ids=fd.getAll('trip_ids').map(String).filter(Boolean);
    if(!ids.length)return msg('Pilih minimal satu Surat Jalan.');
    const invoiceDate=String(fd.get('invoice_date')||'');
    const invoiceNumber=editInvoice?String(fd.get('invoice_number')||'').trim():nextBruInvoiceNumber(invoiceDate);
    if(!invoiceNumber)return msg('Nomor INV wajib diisi.');
    const {error}=await db.rpc('finance_save_bru_invoice_v1',{
      p_invoice_id:editInvoice?.id||null,
      p_invoice_number:invoiceNumber,
      p_invoice_date:invoiceDate,
      p_due_date:String(fd.get('due_date')||'')||null,
      p_trip_ids:ids,
      p_notes:String(fd.get('notes')||'').trim()||null
    });
    if(error)return msg(error.message);
    window.__bruInvoiceEdit='';
    window.__bruSelectedTrips=new Set();
    await financeExpeditionBruPage();
    msg((editInvoice?'INV BRU berhasil diperbarui.':'INV BRU berhasil diterbitkan.')+' '+invoiceNumber,true);
  };
  const invoiceCancel=document.getElementById('bruInvoiceCancel');
  if(invoiceCancel)invoiceCancel.onclick=async()=>{window.__bruInvoiceEdit='';await financeExpeditionBruPage();};
  const paymentForm=document.getElementById('bruPaymentForm');
  if(paymentForm)paymentForm.onsubmit=async ev=>{
    ev.preventDefault();const fd=new FormData(paymentForm),invoiceId=String(fd.get('invoice_id')||''),amount=n(fd.get('amount')),inv=invoices.find(x=>x.id===invoiceId);
    if(!inv||amount<=0||amount>outstanding(inv))return msg('Nominal pembayaran tidak valid atau melebihi sisa piutang.');
    const {error}=await db.from('expedisi_bru_payments').insert({invoice_id:invoiceId,paid_on:String(fd.get('paid_on')),amount,method:String(fd.get('method')||'TRANSFER'),reference:String(fd.get('reference')||'').trim()||null,notes:String(fd.get('notes')||'').trim()||null});
    if(error)return msg(error.message);
    const paid=paidFor(invoiceId)+amount,status=paid>=prodNum(inv.total_amount)?'LUNAS':'TERBIT';
    const up=await db.from('expedisi_bru_invoices').update({status}).eq('id',invoiceId);
    if(up.error)return msg('Pembayaran tersimpan tetapi status INV belum diperbarui: '+up.error.message);
    await financeExpeditionBruPage();msg('Pembayaran BRU tersimpan.',true);
  };
  document.querySelectorAll('[data-bru-invoice-edit]').forEach(b=>b.onclick=async()=>{window.__bruInvoiceEdit=b.dataset.bruInvoiceEdit||'';await financeExpeditionBruPage();document.getElementById('bruInvoiceForm')?.scrollIntoView({behavior:'smooth',block:'start'});});
  document.querySelectorAll('[data-bru-invoice-delete]').forEach(b=>b.onclick=async()=>{
    const id=b.dataset.bruInvoiceDelete||'';
    if(!await appConfirm('Hapus INV BRU ini? Surat Jalan yang tergabung akan kembali ke status BELUM INV. INV yang sudah memiliki pembayaran tidak dapat dihapus.'))return;
    const {error}=await db.rpc('finance_delete_bru_invoice_v1',{p_invoice_id:id});
    if(error)return msg(error.message);
    window.__bruInvoiceEdit='';await financeExpeditionBruPage();msg('INV BRU dihapus dan Surat Jalan dikembalikan ke daftar belum INV.',true);
  });
  document.querySelectorAll('[data-bru-invoice-print]').forEach(b=>{
    b.onclick=()=>{
      const inv=invoices.find(x=>x.id===b.dataset.bruInvoicePrint);if(!inv)return;
      const rows=itemsFor(inv.id).map((item,i)=>{
        const t=trips.find(v=>v.id===item.trip_id);
        const actualKg=prodNum(t?.quantity||0)*1000;
        const baseRate=prodNum(item.base_tariff_per_kg_snapshot||t?.base_tariff_per_kg_snapshot||areaFor(t?.last_area_id)?.tariff_amount||0);
        const effectiveRate=prodNum(item.tariff_per_kg_snapshot||t?.tariff_per_kg_snapshot||0);
        return '<tr><td>'+(i+1)+'</td><td>'+formatDate(t?.trip_date)+'</td><td>'+esc(t?.sj_number||'-')+'</td><td>'+esc(t?.driver_name||'-')+'</td><td>'+esc(t?.vehicle_number||vehicles.find(v=>v.id===t?.vehicle_id)?.plate_number||'-')+'</td><td>'+esc(t?.cargo_name||'-')+'</td><td>'+prodFmt(actualKg,0)+' kg</td><td>'+esc(item.area_name_snapshot||t?.area_name_snapshot||'-')+'</td><td>'+money(baseRate)+'/kg</td><td>'+money(effectiveRate)+'/kg</td><td class="num">'+money(item.amount)+'</td></tr>';
      }).join('');
      const total=itemsFor(inv.id).reduce((sum,x)=>sum+prodNum(x.amount),0);
      const w=window.open('','_blank');if(!w)return msg('Popup cetak diblokir browser. Izinkan pop-up untuk BMS Mitra Mobile.');
      const html='<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Invoice '+esc(inv.invoice_number)+'</title><style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#222;font-size:10px;margin:0}.inv-top{display:grid;grid-template-columns:1fr 1fr;align-items:start;border-bottom:1px solid #aaa;padding-bottom:12px;margin-bottom:14px;min-height:92px}.inv-brand{display:flex;gap:12px;align-items:flex-start}.inv-brand img{width:78px;height:78px;object-fit:contain}.inv-brand h2{font-size:18px;margin:8px 0 5px;color:#172b4d}.inv-brand div{font-size:10px;line-height:1.5}.inv-brand .inv-company-address{font-size:9px;line-height:1.35;margin-top:4px;color:#444}.inv-meta{text-align:right}.inv-meta h1{font-size:28px;margin:4px 0 10px;letter-spacing:1px}.inv-meta div{margin:4px 0;font-size:11px}.inv-bill{margin:10px 0 14px;font-size:11px}.inv-bill strong{display:block;margin-bottom:7px}.inv-bill .name{font-weight:700;margin-bottom:5px}.inv-table{width:100%;border-collapse:collapse;table-layout:auto;border:1px solid #1d5e88}.inv-table thead{display:table-header-group}.inv-table thead th{background:#174f78!important;color:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:8px 5px;font-size:9px;font-weight:800;white-space:nowrap;text-align:left;border:1px solid #fff}.inv-table tbody td{padding:7px 5px;border-bottom:1px solid #cbd5df;font-size:9px;vertical-align:top;color:#172b4d}.inv-table tbody tr:nth-child(even){background:#e8f1f8!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.inv-table tbody tr:nth-child(odd){background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.inv-table .num{text-align:right;white-space:nowrap;font-weight:700}.inv-total{display:flex;justify-content:flex-end;gap:45px;font-weight:700;font-size:16px;padding:16px 8px 18px;border-bottom:1px solid #aaa;break-inside:avoid;page-break-inside:avoid}.inv-foot{display:grid;grid-template-columns:1fr 260px;gap:30px;margin-top:18px;font-size:11px;break-inside:avoid;page-break-inside:avoid}.inv-pay h3,.inv-sign h3{margin:0 0 10px;font-size:12px}.inv-pay div{margin:8px 0}.inv-sign{text-align:left}.inv-sign-image{display:block;width:190px;height:76px;object-fit:contain;object-position:left bottom;margin:0 0 8px}.inv-pagefoot{display:flex;justify-content:space-between;margin-top:25px;font-size:8px;color:#555}@media print{.inv-table tr{break-inside:avoid;page-break-inside:avoid}}</style></head><body><div class="inv-top"><div class="inv-brand"><img src="./assets/bms_express_logo.jpg" alt="Logo BMS Express"><div><h2>BMS EXPRESS</h2><div class="inv-company-address">PT Bagajasindo Mandiri Sindangkasih<br>Jl Utama Desa Tajur No 99 Kadusari<br>Kecamatan Cigasong Kab Majalengka</div></div></div><div class="inv-meta"><h1>INVOICE</h1><div>No: '+esc(inv.invoice_number)+'</div><div>Tanggal: '+formatDate(inv.invoice_date)+'</div>'+(inv.due_date?'<div>Jatuh Tempo: '+formatDate(inv.due_date)+'</div>':'')+'</div></div><div class="inv-bill"><strong>Tagihan Kepada:</strong><div class="name">BRU Majalengka</div></div><table class="inv-table"><thead><tr><th>No</th><th>Tanggal SJ</th><th>Surat Jalan</th><th>Sopir</th><th>No. Polisi</th><th>Muatan</th><th>Berat</th><th>Area Terakhir</th><th>Tarif PKS</th><th>Tarif INV</th><th>Total</th></tr></thead><tbody>'+rows+'</tbody></table><div class="inv-total"><span>TOTAL INVOICE ('+itemsFor(inv.id).length+' SJ)</span><span>'+money(total)+'</span></div><div class="inv-foot"><div class="inv-pay"><h3>PEMBAYARAN</h3><div>No. Rekening: <strong>4181677788</strong></div><div>a.n. PT Bagajasindo Mandiri Sindangkasih</div></div><div class="inv-sign"><h3>Hormat Kami,</h3><img class="inv-sign-image" src="https://raw.githubusercontent.com/bagjasindo/BMS-Mitra-Mobile/main/PNG%20tanda%20tantangan%20INV%20BRU.png" alt="Tanda tangan"><strong>Gunawan</strong></div></div><div class="inv-pagefoot"><span>BMS Express Invoice System</span><span>'+esc(inv.invoice_number)+'</span></div></body></html>';
      w.document.open();w.document.write(html);w.document.close();
      const imgs=[...w.document.images];
      Promise.all(imgs.map(async img=>{if(img.complete&&img.naturalWidth>0)return;try{await img.decode();}catch(_){await new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;});}})).then(()=>{w.focus();setTimeout(()=>w.print(),350);});
    };
  });
}
async function financeExpeditionBruKasJalanPage(){
  if(!['ADMIN','KEUANGAN'].includes(profile?.role))return layout('<section class="panel"><h3>Akses Dikunci</h3><p>Kas Jalan BRU hanya dapat dikelola Keuangan.</p></section>');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const [tr,ar,lr,elr]=await Promise.all([
    db.from('expedisi_bru_trips').select('id,trip_date,sj_number,driver_name,vehicle_number,area_name_snapshot,status').neq('status','BATAL').order('trip_date',{ascending:false}),
    db.from('expedisi_bru_cash_advances').select('*').order('issued_on',{ascending:false}).order('created_at',{ascending:false}),
    db.from('finance_expedition_bop').select('id,incurred_on,category,amount,driver,vehicle,route,reference,notes').like('reference','BRU-KAS-JALAN:%').order('incurred_on',{ascending:false}),
    db.from('expedisi_bru_cash_advance_expenses').select('*').order('created_at',{ascending:false})
  ]);
  const trips=tr.data||[],advances=ar.data||[],legacy=lr.data||[],expenseLines=elr.data||[];
  const err=[tr,ar,lr,elr].find(x=>x.error)?.error;
  const n=v=>{const x=normalizeInputID(v);return x==null?0:Number(x)||0;};
  const money=v=>'Rp '+prodFmt(v||0,0),dateLabel=v=>v?prodDateId(v):'-';
  const editId=window.__bruCashAdvanceEdit||'';
  const edit=advances.find(x=>x.id===editId&&x.status==='OPEN')||null;
  const settleId=window.__bruCashAdvanceSettle||'';
  const settle=advances.find(x=>x.id===settleId&&x.status==='OPEN')||null;
  const openRows=advances.filter(x=>x.status==='OPEN'),settledRows=advances.filter(x=>x.status==='SETTLED');
  const totalIssued=advances.filter(x=>x.status!=='VOID').reduce((s,x)=>s+prodNum(x.amount),0);
  const totalExpenses=settledRows.reduce((s,x)=>s+prodNum(x.expense_total),0);
  const totalReturned=settledRows.reduce((s,x)=>s+prodNum(x.cash_returned),0);
  const tripFor=id=>trips.find(x=>x.id===id),advanceFor=id=>advances.find(x=>x.id===id);
  const options=trips.map(t=>'<option value="'+esc(t.id)+'" '+(edit?.trip_id===t.id?'selected':'')+'>'+esc(dateLabel(t.trip_date)+' · SJ '+t.sj_number+' · '+(t.driver_name||'-')+' · '+(t.vehicle_number||'-')+' · '+(t.area_name_snapshot||'-'))+'</option>').join('');
  let html='<section class="panel"><h3>Kas Jalan BRU · Keuangan</h3><p class="muted">Kas jalan dicatat sebagai uang muka saat benar-benar diberikan kepada sopir. Uang muka masuk Arus Kas sebagai kas keluar, tetapi <strong>bukan beban laba rugi</strong> sebelum ada pertanggungjawaban. Setelah diselesaikan, setiap kategori biaya aktual masuk BOP/Laba Rugi; pengembalian dan tambahan kas dicatat terpisah di Arus Kas agar tidak dihitung dua kali.</p><div class="rhpp-summary-cards">'+
    '<div class="rhpp-summary-card"><span>Total Kas Jalan</span><strong>'+money(totalIssued)+'</strong></div><div class="rhpp-summary-card"><span>Belum Dipertanggungjawabkan</span><strong>'+openRows.length+'</strong></div><div class="rhpp-summary-card"><span>Biaya Aktual Disahkan</span><strong>'+money(totalExpenses)+'</strong></div><div class="rhpp-summary-card"><span>Uang Dikembalikan</span><strong>'+money(totalReturned)+'</strong></div></div></section>'+
    '<section class="panel"><h3>'+(edit?'Edit Kas Jalan BRU':'Input Kas Jalan BRU')+'</h3><form id="bruCashAdvanceForm" class="form-vertical">'+
    '<label>Surat Jalan BRU<select name="trip_id" required><option value="">Pilih SJ BRU</option>'+options+'</select></label>'+
    '<label>Tanggal Pemberian<input type="date" name="issued_on" value="'+esc(edit?.issued_on||today)+'" required></label>'+
    '<label>Nominal Kas Jalan (Rp)<input name="amount" type="text" inputmode="decimal" data-number="1" value="'+(edit?esc(fmtNumber(edit.amount)):'')+'" required></label>'+
    '<label>No. Bukti / Referensi<input name="reference" value="'+esc(edit?.reference||'')+'" placeholder="Nomor bukti transfer / kas"></label>'+
    '<label>Catatan<textarea name="notes">'+esc(edit?.notes||'')+'</textarea></label>'+
    '<div class="inline-actions"><button type="submit">'+(edit?'Simpan Perubahan':'Simpan Kas Jalan')+'</button>'+(edit?'<button type="button" id="bruCashAdvanceCancel">Batal</button>':'')+'</div></form></section>';
  html+='<section class="panel"><h3>Riwayat Kas Jalan BRU</h3><div class="tablewrap"><table><thead><tr><th>Tanggal</th><th>SJ</th><th>Sopir / Truk</th><th>Wilayah</th><th>Kas Diberikan</th><th>Biaya Aktual</th><th>Kembali</th><th>Tambahan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+
    advances.map(a=>{const t=tripFor(a.trip_id);return '<tr><td>'+dateLabel(a.issued_on)+'</td><td>'+esc(t?.sj_number||'-')+'</td><td>'+esc((a.driver||t?.driver_name||'-')+' / '+(a.vehicle||t?.vehicle_number||'-'))+'</td><td>'+esc(a.route||t?.area_name_snapshot||'-')+'</td><td>'+money(a.amount)+'</td><td>'+money(a.expense_total)+'</td><td>'+money(a.cash_returned)+'</td><td>'+money(a.additional_paid)+'</td><td>'+esc(a.status)+'</td><td><div class="inline-actions">'+(a.status==='OPEN'?'<button type="button" data-bru-cash-settle="'+esc(a.id)+'">Pertanggungjawaban</button><button type="button" data-bru-cash-edit="'+esc(a.id)+'">Edit</button><button type="button" class="btn-danger" data-bru-cash-void="'+esc(a.id)+'">Batalkan</button>':'<span class="muted">Terkunci / selesai</span>')+'</div></td></tr>';}).join('')+
    '</tbody></table></div>'+(advances.length?'':'<p class="muted">Belum ada kas jalan BRU.</p>')+'</section>';
  if(settle){
    const expenseRow=()=>'<div class="form-grid bru-cash-expense-line" style="align-items:end;margin:8px 0"><label>Kategori Biaya<select data-bru-expense-category><option value="">Pilih kategori</option>'+['BBM','Tol','Uang Makan','Parkir','Bongkar Muat','Lain-lain'].map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('')+'</select></label><label>Nominal (Rp)<input data-bru-expense-amount type="text" inputmode="decimal" placeholder="0"></label><label>Catatan / Bukti<input data-bru-expense-notes placeholder="Opsional"></label><button type="button" data-bru-expense-remove>Hapus Baris</button></div>';
    html+='<section class="panel"><h3>Pertanggungjawaban Kas Jalan BRU</h3><p class="muted">SJ '+esc(tripFor(settle.trip_id)?.sj_number||'-')+' · Kas diterima '+money(settle.amount)+'. Masukkan setiap jenis biaya sebagai baris terpisah.</p><form id="bruCashSettlementForm" class="form-vertical">'+
      '<label>Tanggal Penyelesaian<input type="date" name="settled_on" value="'+esc(today)+'" required></label>'+
      '<div><strong>Rincian Biaya Aktual</strong><div id="bruCashExpenseLines">'+expenseRow()+'</div><button type="button" id="bruCashAddExpense">Tambah Rincian Biaya</button><p class="muted">Total biaya aktual: <strong id="bruCashExpenseTotal">Rp 0</strong></p></div>'+
      '<label>Uang Dikembalikan (Rp)<input name="cash_returned" type="text" inputmode="decimal" data-number="1" value="0" required></label>'+
      '<label>Tambahan Kas Dibayar (Rp)<input name="additional_paid" type="text" inputmode="decimal" data-number="1" value="0" required></label>'+
      '<label>Catatan Penyelesaian<textarea name="notes"></textarea></label>'+
      '<p class="muted">Rumus wajib seimbang: kas jalan + tambahan = total biaya aktual + uang kembali.</p>'+
      '<div class="inline-actions"><button type="submit">Simpan Pertanggungjawaban</button><button type="button" id="bruCashSettlementCancel">Batal</button></div></form></section>';
  }
  const lineRows=expenseLines.map(x=>{const a=advanceFor(x.advance_id),t=a&&tripFor(a.trip_id);return '<tr><td>'+dateLabel(a?.settled_on)+'</td><td>'+esc(t?.sj_number||'-')+'</td><td>'+esc(x.category)+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.notes||'-')+'</td></tr>';}).join('');
  if(lineRows)html+='<section class="panel"><h3>Rincian Biaya Aktual BRU</h3><div class="tablewrap"><table><thead><tr><th>Tanggal Selesai</th><th>SJ</th><th>Kategori</th><th>Nominal</th><th>Catatan</th></tr></thead><tbody>'+lineRows+'</tbody></table></div></section>';
  if(legacy.length)html+='<section class="panel"><h3>Riwayat Biaya BRU Lama</h3><p class="muted">Catatan sebelum pemisahan uang muka dan biaya aktual. Data lama dipertahankan apa adanya dan tidak diubah otomatis.</p><div class="tablewrap"><table><thead><tr><th>Tanggal</th><th>Kategori</th><th>Sopir / Truk</th><th>Rute</th><th>Nominal</th><th>Referensi</th></tr></thead><tbody>'+legacy.map(x=>'<tr><td>'+dateLabel(x.incurred_on)+'</td><td>'+esc(String(x.category||'').replace(/^BRU · /,''))+'</td><td>'+esc((x.driver||'-')+' / '+(x.vehicle||'-'))+'</td><td>'+esc(x.route||'-')+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.reference||'-')+'</td></tr>').join('')+'</tbody></table></div></section>';
  layout(html);bindNumberInputs();if(err)msg(err.message);
  const form=document.getElementById('bruCashAdvanceForm');
  if(form)form.onsubmit=async ev=>{
    ev.preventDefault();const fd=new FormData(form),amount=n(fd.get('amount'));
    if(amount<=0||!String(fd.get('trip_id')||''))return msg('Pilih SJ dan isi nominal kas jalan lebih dari nol.');
    const {error}=await db.rpc('finance_save_bru_cash_advance_v1',{p_id:edit?.id||null,p_trip_id:String(fd.get('trip_id')),p_issued_on:String(fd.get('issued_on')),p_amount:amount,p_reference:String(fd.get('reference')||'').trim()||null,p_notes:String(fd.get('notes')||'').trim()||null});
    if(error)return msg(error.message);
    window.__bruCashAdvanceEdit='';await financeExpeditionBruKasJalanPage();msg(edit?'Perubahan Kas Jalan BRU tersimpan.':'Kas Jalan BRU tersimpan dan tercatat di Arus Kas.',true);
  };
  document.getElementById('bruCashAdvanceCancel')?.addEventListener('click',async()=>{window.__bruCashAdvanceEdit='';await financeExpeditionBruKasJalanPage();});
  document.querySelectorAll('[data-bru-cash-edit]').forEach(b=>b.onclick=async()=>{window.__bruCashAdvanceEdit=b.dataset.bruCashEdit;window.__bruCashAdvanceSettle='';await financeExpeditionBruKasJalanPage();document.getElementById('bruCashAdvanceForm')?.scrollIntoView({behavior:'smooth',block:'start'});});
  document.querySelectorAll('[data-bru-cash-settle]').forEach(b=>b.onclick=async()=>{window.__bruCashAdvanceSettle=b.dataset.bruCashSettle;window.__bruCashAdvanceEdit='';await financeExpeditionBruKasJalanPage();document.getElementById('bruCashSettlementForm')?.scrollIntoView({behavior:'smooth',block:'start'});});
  document.querySelectorAll('[data-bru-cash-void]').forEach(b=>b.onclick=async()=>{if(!await appConfirm('Batalkan kas jalan ini? Hanya kas jalan yang belum dipertanggungjawabkan dapat dibatalkan.'))return;const {error}=await db.rpc('finance_void_bru_cash_advance_v1',{p_id:b.dataset.bruCashVoid});if(error)return msg(error.message);window.__bruCashAdvanceEdit='';await financeExpeditionBruKasJalanPage();msg('Kas Jalan BRU dibatalkan; catatan tetap tersimpan sebagai arsip.',true);});
  const settlementForm=document.getElementById('bruCashSettlementForm');
  if(settlementForm){
    const expenseContainer=document.getElementById('bruCashExpenseLines');
    const bindExpenseInput=scope=>scope.querySelectorAll('[data-bru-expense-amount]').forEach(inp=>inp.addEventListener('input',()=>{inp.value=formatInputID(inp.value);syncExpenseTotal();}));
    const syncExpenseTotal=()=>{const total=[...expenseContainer.querySelectorAll('[data-bru-expense-amount]')].reduce((s,x)=>s+n(x.value),0);const label=document.getElementById('bruCashExpenseTotal');if(label)label.textContent=money(total);return total;};
    const addExpenseRow=()=>{const row=document.createElement('div');row.className='form-grid bru-cash-expense-line';row.style.cssText='align-items:end;margin:8px 0';row.innerHTML='<label>Kategori Biaya<select data-bru-expense-category><option value="">Pilih kategori</option>'+['BBM','Tol','Uang Makan','Parkir','Bongkar Muat','Lain-lain'].map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('')+'</select></label><label>Nominal (Rp)<input data-bru-expense-amount type="text" inputmode="decimal" placeholder="0"></label><label>Catatan / Bukti<input data-bru-expense-notes placeholder="Opsional"></label><button type="button" data-bru-expense-remove>Hapus Baris</button>';expenseContainer.appendChild(row);bindExpenseInput(row);};
    bindExpenseInput(expenseContainer);
    document.getElementById('bruCashAddExpense')?.addEventListener('click',addExpenseRow);
    expenseContainer?.addEventListener('click',ev=>{const btn=ev.target.closest('[data-bru-expense-remove]');if(!btn)return;const rows=expenseContainer.querySelectorAll('.bru-cash-expense-line');if(rows.length<=1){const row=btn.closest('.bru-cash-expense-line');row.querySelectorAll('input').forEach(x=>x.value='');row.querySelector('select').value='';}else btn.closest('.bru-cash-expense-line').remove();syncExpenseTotal();});
    expenseContainer?.addEventListener('input',syncExpenseTotal);
    settlementForm.onsubmit=async ev=>{
      ev.preventDefault();const fd=new FormData(settlementForm),returned=n(fd.get('cash_returned')),additional=n(fd.get('additional_paid'));
      const lines=[...expenseContainer.querySelectorAll('.bru-cash-expense-line')].map(row=>({category:row.querySelector('[data-bru-expense-category]')?.value||'',amount:n(row.querySelector('[data-bru-expense-amount]')?.value),notes:row.querySelector('[data-bru-expense-notes]')?.value.trim()||''})).filter(x=>x.amount>0);
      if(lines.some(x=>!x.category))return msg('Pilih kategori untuk setiap baris biaya.');
      const expense=lines.reduce((s,x)=>s+x.amount,0);
      if(returned<0||additional<0||settle.amount+additional!==expense+returned)return msg('Nilai tidak seimbang. Kas jalan + tambahan harus sama dengan total biaya aktual + uang kembali.');
      const {error}=await db.rpc('finance_settle_bru_cash_advance_v2',{p_id:settle.id,p_settled_on:String(fd.get('settled_on')),p_expenses:lines,p_cash_returned:returned,p_additional_paid:additional,p_notes:String(fd.get('notes')||'').trim()||null});
      if(error)return msg(error.message);
      window.__bruCashAdvanceSettle='';await financeExpeditionBruKasJalanPage();msg('Pertanggungjawaban tersimpan. Setiap biaya aktual masuk Laba/Rugi; uang kembali dan tambahan tercatat di Arus Kas tanpa penghitungan ganda.',true);
    };
  }
  document.getElementById('bruCashSettlementCancel')?.addEventListener('click',async()=>{window.__bruCashAdvanceSettle='';await financeExpeditionBruKasJalanPage();});
}
