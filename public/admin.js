'use strict';
const $=id=>document.getElementById(id);let all=[],flt='all',content=null;
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
async function api(p,o){const r=await fetch(p,Object.assign({credentials:'same-origin',headers:{'Content-Type':'application/json'}},o));let j={};try{j=await r.json()}catch(e){}return{ok:r.ok,status:r.status,j}}
function show(on){$('login').hidden=on;$('panel').hidden=!on;$('out').hidden=!on}

/* tabs */
$('tabs').addEventListener('click',e=>{
  const b=e.target.closest('button[data-t]');if(!b)return;
  for(const x of $('tabs').children)x.classList.toggle('on',x===b);
  for(const p of document.querySelectorAll('.tabpane'))p.classList.toggle('on',p.id==='tab-'+b.dataset.t);
});

/* bookings */
async function loadBookings(){const r=await api('/api/admin/bookings');if(!r.ok){show(false);return}show(true);all=r.j.bookings;renderBookings()}
function renderBookings(){
  const f=$('flt');f.textContent='';
  for(const k of ['all','new','confirmed','cancelled']){const n=k==='all'?all.length:all.filter(b=>b.status===k).length;const b=el('button',k===flt?'on':'',k+' ('+n+')');b.type='button';b.onclick=()=>{flt=k;renderBookings()};f.appendChild(b)}
  const L=$('list');L.textContent='';const rows=all.filter(b=>flt==='all'||b.status===flt);$('empty').hidden=rows.length>0;
  for(const b of rows){
    const c=el('div','bk');const h=el('div','h');h.appendChild(el('b','',b.id+' · '+b.typeName));h.appendChild(el('span','st '+b.status,b.status));c.appendChild(h);
    c.appendChild(el('div','',b.date+' '+b.time+(b.hours?' · '+b.hours+' h':'')+' · '+b.people+' people · '+b.total+' EGP'));
    const p=el('div','',b.name+' · ');const a=el('a','',b.phone);a.href='tel:'+b.phone;p.appendChild(a);
    const w=el('a','', '  WhatsApp');w.href='https://wa.me/'+b.phone.replace(/^0/,'20').replace(/^\+/,'');w.target='_blank';w.rel='noopener noreferrer';p.appendChild(w);c.appendChild(p);
    c.appendChild(el('div','note','Received '+new Date(b.createdAt).toLocaleString()));
    const ac=el('div','acts');for(const s of ['confirmed','cancelled','new']){if(s===b.status)continue;const x=el('button','btn sm'+(s==='cancelled'?' ghost':''),s==='new'?'Mark new':s==='confirmed'?'Confirm':'Cancel');x.type='button';
      x.onclick=async()=>{x.disabled=true;const r=await api('/api/admin/bookings/'+encodeURIComponent(b.id)+'/status',{method:'POST',body:JSON.stringify({status:s})});if(r.ok){b.status=s;renderBookings()}else{x.disabled=false}};ac.appendChild(x)}
    c.appendChild(ac);L.appendChild(c)}
}

/* menu + info */
async function loadContent(){const r=await api('/api/admin/content');if(!r.ok)return;content=r.j;renderMenu();renderInfo()}
const CATS=[['hot','Hot'],['cold','Cold'],['sweet','Desserts']];
const IMGS=['espresso','latte','cappuccino','icedcoffee','tea','juice','cake','cheesecake','croissant','cookies'];
function renderMenu(){
  const L=$('items');L.textContent='';
  content.items.forEach((it,i)=>{
    const row=el('div','bk mi');
    const name=el('div','two');
    const en=el('input');en.type='text';en.value=it.en||'';en.placeholder='English name';en.maxLength=60;en.oninput=()=>{it.en=en.value};
    const ar=el('input');ar.type='text';ar.value=it.ar||'';ar.placeholder='الاسم بالعربي';ar.maxLength=60;ar.oninput=()=>{it.ar=ar.value};
    name.appendChild(en);name.appendChild(ar);row.appendChild(name);
    const row2=el('div','three');
    const price=el('input');price.type='number';price.min='0';price.step='1';price.value=it.price;price.oninput=()=>{it.price=price.value};
    const cat=el('select');for(const [v,l] of CATS){const o=el('option','',l);o.value=v;cat.appendChild(o)}cat.value=it.cat;cat.onchange=()=>{it.cat=cat.value};
    const img=el('select');for(const v of IMGS){const o=el('option','',v||'no photo');o.value=v;img.appendChild(o)}img.value=it.img||'';img.onchange=()=>{it.img=img.value};
    row2.appendChild(price);row2.appendChild(cat);row2.appendChild(img);row.appendChild(row2);
    const row3=el('div','acts');
    const av=el('label','chk');const cb=el('input');cb.type='checkbox';cb.checked=it.available!==false;cb.onchange=()=>{it.available=cb.checked};av.appendChild(cb);av.appendChild(document.createTextNode(' Shown on the menu'));
    row3.appendChild(av);
    const del=el('button','btn sm ghost','Remove');del.type='button';del.onclick=()=>{content.items.splice(i,1);renderMenu()};row3.appendChild(del);
    row.appendChild(row3);L.appendChild(row);
  });
  $('merr').textContent='';
}
function renderInfo(){
  $('iHours').value=content.info.hours||'';$('iAddress').value=content.info.address||'';
  $('iPhone').value=content.info.phone||'';$('iNote').value=content.info.note||'';
}
$('addItem').onclick=()=>{content.items.push({en:'',ar:'',img:'',cat:'hot',price:0,available:true});renderMenu()};
$('saveMenu').onclick=async()=>{
  $('merr').textContent='';
  const r=await api('/api/admin/content',{method:'PUT',body:JSON.stringify(content)});
  if(r.ok){content=r.j;renderMenu();$('merr').textContent='Saved. The menu page shows this now.'}
  else $('merr').textContent=r.j.error||'Could not save.';
};
$('infoForm').addEventListener('submit',async e=>{
  e.preventDefault();$('ierr').textContent='';
  content.info={hours:$('iHours').value,address:$('iAddress').value,phone:$('iPhone').value,note:$('iNote').value};
  const r=await api('/api/admin/content',{method:'PUT',body:JSON.stringify(content)});
  if(r.ok){content=r.j;renderInfo();$('ierr').textContent='Saved.'}else $('ierr').textContent=r.j.error||'Could not save.';
});

$('login').addEventListener('submit',async e=>{e.preventDefault();$('lerr').textContent='';const r=await api('/api/admin/login',{method:'POST',body:JSON.stringify({password:$('pw').value})});$('pw').value='';
  if(r.ok){await loadBookings();await loadContent()}else $('lerr').textContent=r.status===429?'Too many attempts. Try again later.':'Wrong password.'});
$('out').onclick=async()=>{await api('/api/admin/logout',{method:'POST'});show(false)};
loadBookings().then(()=>{if(!$('panel').hidden)loadContent()});
