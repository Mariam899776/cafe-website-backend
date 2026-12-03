'use strict';
const $=id=>document.getElementById(id);let all=[],flt='all';
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
async function api(p,o){const r=await fetch(p,Object.assign({credentials:'same-origin',headers:{'Content-Type':'application/json'}},o));let j={};try{j=await r.json()}catch(e){}return{ok:r.ok,status:r.status,j}}
function show(on){$('login').hidden=on;$('panel').hidden=!on;$('out').hidden=!on}
async function load(){const r=await api('/api/admin/bookings');if(!r.ok){show(false);return}show(true);all=r.j.bookings;render()}
function render(){
  const f=$('flt');f.textContent='';
  for(const k of ['all','new','confirmed','cancelled']){const n=k==='all'?all.length:all.filter(b=>b.status===k).length;const b=el('button',k===flt?'on':'',k+' ('+n+')');b.type='button';b.onclick=()=>{flt=k;render()};f.appendChild(b)}
  const L=$('list');L.textContent='';const rows=all.filter(b=>flt==='all'||b.status===flt);$('empty').hidden=rows.length>0;
  for(const b of rows){
    const c=el('div','bk');const h=el('div','h');h.appendChild(el('b','',b.id+' · '+b.typeName));h.appendChild(el('span','st '+b.status,b.status));c.appendChild(h);
    c.appendChild(el('div','',b.date+' '+b.time+(b.hours?' · '+b.hours+' h':'')+' · '+b.people+' people · '+b.total+' EGP'));
    const p=el('div','',b.name+' · ');const a=el('a','',b.phone);a.href='tel:'+b.phone;p.appendChild(a);
    const w=el('a','', '  WhatsApp');w.href='https://wa.me/'+b.phone.replace(/^0/,'20').replace(/^\+/,'');w.target='_blank';w.rel='noopener noreferrer';p.appendChild(w);c.appendChild(p);
    c.appendChild(el('div','note','Received '+new Date(b.createdAt).toLocaleString()));
    const ac=el('div','acts');for(const s of ['confirmed','cancelled','new']){if(s===b.status)continue;const x=el('button','btn sm'+(s==='cancelled'?' ghost':''),s==='new'?'Mark new':s==='confirmed'?'Confirm':'Cancel');x.type='button';
      x.onclick=async()=>{x.disabled=true;const r=await api('/api/admin/bookings/'+encodeURIComponent(b.id)+'/status',{method:'POST',body:JSON.stringify({status:s})});if(r.ok){b.status=s;render()}else{x.disabled=false}};ac.appendChild(x)}
    c.appendChild(ac);L.appendChild(c)}
}
$('login').addEventListener('submit',async e=>{e.preventDefault();$('lerr').textContent='';const r=await api('/api/admin/login',{method:'POST',body:JSON.stringify({password:$('pw').value})});$('pw').value='';
  if(r.ok)load();else $('lerr').textContent=r.status===429?'Too many attempts. Try again later.':'Wrong password.'});
$('out').onclick=async()=>{await api('/api/admin/logout',{method:'POST'});show(false)};
load();
