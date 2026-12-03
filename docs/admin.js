'use strict';
const $=id=>document.getElementById(id);let all=[],flt='all';
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
async function api(body){try{const r=await fetch(window.CC_API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)});return await r.json()}catch(e){return{ok:false,error:'Could not reach the server.'}}}
let TOKEN=sessionStorage.getItem('cc_t')||'';
function view(v){for(const k of ['setup1','setup2','login'])$(k).hidden=k!==v;$('panel').hidden=v!=='panel';$('out').hidden=v!=='panel'}
async function load(){const r=await api({action:'list',token:TOKEN});if(!r.ok){TOKEN='';sessionStorage.removeItem('cc_t');start();return}view('panel');all=r.bookings;render()}
async function start(){if(!window.CC_API){view('login');$('lerr').textContent='Not connected yet.';return}
  if(TOKEN){load();return}const s=await api({action:'state'});if(!s.ok){view('login');$('lerr').textContent=s.error||'Error';return}view(s.configured?'login':'setup1')}
function render(){
  const f=$('flt');f.textContent='';
  for(const k of ['all','new','confirmed','cancelled']){const n=k==='all'?all.length:all.filter(b=>b.status===k).length;const b=el('button',k===flt?'on':'',k+' ('+n+')');b.type='button';b.onclick=()=>{flt=k;render()};f.appendChild(b)}
  const L=$('list');L.textContent='';const rows=all.filter(b=>flt==='all'||b.status===flt);$('empty').hidden=rows.length>0;
  for(const b of rows){
    const c=el('div','bk');const h=el('div','h');h.appendChild(el('b','',b.id+' · '+b.typeName));h.appendChild(el('span','st '+b.status,b.status));c.appendChild(h);
    c.appendChild(el('div','',b.date+' '+b.time+(b.hours?' · '+b.hours+' h':'')+' · '+b.people+' people · '+b.total+' EGP'));
    const p=el('div','',b.name+' · ');const a=el('a','',b.phone);a.href='tel:'+b.phone;p.appendChild(a);
    const w=el('a','', '  WhatsApp');w.href='https://wa.me/'+b.phone.replace(/^0/,'20').replace(/^\+/,'');w.target='_blank';w.rel='noopener noreferrer';p.appendChild(w);c.appendChild(p);
    c.appendChild(el('div','note','Received '+b.createdAt));
    const ac=el('div','acts');for(const s of ['confirmed','cancelled','new']){if(s===b.status)continue;const x=el('button','btn sm'+(s==='cancelled'?' ghost':''),s==='new'?'Mark new':s==='confirmed'?'Confirm':'Cancel');x.type='button';
      x.onclick=async()=>{x.disabled=true;const r=await api({action:'status',token:TOKEN,id:b.id,status:s});if(r.ok){b.status=s;render()}else{x.disabled=false}};ac.appendChild(x)}
    c.appendChild(ac);L.appendChild(c)}
}
function done(r){TOKEN=r.token;sessionStorage.setItem('cc_t',TOKEN);load()}
$('login').addEventListener('submit',async e=>{e.preventDefault();$('lerr').textContent='';const r=await api({action:'login',password:$('pw').value});$('pw').value='';if(r.ok)done(r);else $('lerr').textContent=r.error||'Wrong password.'});
$('setup1').addEventListener('submit',async e=>{e.preventDefault();$('s1err').textContent='';const r=await api({action:'setup_request'});if(r.ok)view('setup2');else $('s1err').textContent=r.error||'Error'});
$('setup2').addEventListener('submit',async e=>{e.preventDefault();$('s2err').textContent='';const r=await api({action:'setup',code:$('code').value,password:$('npw').value});$('npw').value='';if(r.ok)done(r);else $('s2err').textContent=r.error||'Error'});
$('out').onclick=()=>{TOKEN='';sessionStorage.removeItem('cc_t');start()};
start();
