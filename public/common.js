'use strict';
const CC={lang:1,dict:{},onLang:[]};
CC.el=function(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
CC.$=id=>document.getElementById(id);
Object.assign(CC.dict,{brand:['كوفي كورنر','Coffee Corner'],nav_home:['الرئيسية','Home'],nav_menu:['المنيو','Menu'],nav_book:['الحجز','Booking'],
foot:['© كوفي كورنر. كل الأسعار بالجنيه المصري.','© Coffee Corner. All prices in EGP.'],egp:['جنيه','EGP'],
addr:['📍 10th of Ramadan','📍 10th of Ramadan'],hours:['🕗 كل يوم من 8 صباحًا لـ 12 منتصف الليل','🕗 Every day 8 AM to midnight']});
CC.apply=function(){
  document.documentElement.lang=CC.lang?'en':'ar';document.documentElement.dir=CC.lang?'ltr':'rtl';
  const lb=CC.$('lang');if(lb)lb.remove();
  document.title=CC.dict.brand[CC.lang]+(document.body.dataset.t?' | '+CC.dict[document.body.dataset.t][CC.lang]:'');
  document.querySelectorAll('[data-i18n]').forEach(n=>{const v=CC.dict[n.dataset.i18n];if(v)n.textContent=v[CC.lang]});
  CC.onLang.forEach(f=>f());
};
CC.init=function(){
  
  addEventListener('pointermove',e=>{document.body.style.setProperty('--mx',e.clientX+'px');document.body.style.setProperty('--my',e.clientY+'px')});
  const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}}),{threshold:.1});
  CC.reveal=()=>document.querySelectorAll('.rv:not(.in)').forEach(n=>io.observe(n));
  CC.apply();CC.reveal();
};
CC.tilt=function(card){
  card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    card.style.transform='rotateY('+((x-.5)*14)+'deg) rotateX('+((.5-y)*14)+'deg) translateZ(8px)';card.style.setProperty('--gx',x*100+'%');card.style.setProperty('--gy',y*100+'%')});
  card.addEventListener('pointerleave',()=>{card.style.transform=''});
};
CC.lightbox=function(src,txt){
  const lb=CC.el('div','lb');const i=CC.el('img');i.src=src;i.alt=txt;lb.appendChild(i);lb.appendChild(CC.el('p','',txt));
  const close=()=>{lb.remove();removeEventListener('keydown',k)};const k=e=>{if(e.key==='Escape')close()};
  lb.onclick=close;addEventListener('keydown',k);document.body.appendChild(lb);
};
