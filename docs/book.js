const IMG={workspace:'img/workspace.jpg',room:'img/room.jpg'};

const D=CC.dict;
Object.assign(D,{b_h:['احجز روم أو ترابيزة','Book a room or desk'],b_p:['واي فاي سريع، شواحن، وهدوء. اختار نوع الحجز وابعت الطلب.','Fast Wi-Fi, power outlets and quiet. Pick a booking type and send your request.'],
p1:['📶 واي فاي سريع','📶 Fast Wi-Fi'],p2:['🔌 شواحن','🔌 Power outlets'],p3:['🤫 منطقة هادية','🤫 Quiet zone'],p4:['🖨️ طباعة','🖨️ Printing'],
f_name:['الاسم','Name'],f_phone:['رقم الموبايل','Mobile number'],f_date:['التاريخ','Date'],f_time:['وقت البداية','Start time'],f_hours:['عدد الساعات','Hours'],f_people:['عدد الأشخاص','People'],
total:['الإجمالي','Total'],send:['ابعت طلب الحجز على واتساب','Send booking request'],
note:['الطلب بيتبعت للكافيه على واتساب والتأكيد بيوصلك هناك. الدفع في الكافيه.','Send your request and the cafe will confirm it. Pay at the cafe.']});
const TYPES={desk:{ar:'ترابيزة في المساحة المشتركة',en:'Shared-space desk',da:'مكان فردي، هدوء، شاحن وواي فاي · 40 ج/ساعة',de:'Single seat, quiet, power and Wi-Fi · 40 EGP/h',img:'workspace',h:40,max:4},
 day:{ar:'ترابيزة يوم كامل',en:'Desk, full day',da:'200 ج لليوم كله',de:'200 EGP for the whole day',img:'workspace',d:200,max:4},
 room:{ar:'روم خاص (حتى 8)',en:'Private room (up to 8)',da:'شاشة، سبورة، تكييف · 150 ج/ساعة',de:'Screen, whiteboard, A/C · 150 EGP/h',img:'room',h:150,max:8}};
let type='room';
const E={name:['اكتب اسمك','Enter your name'],phone:['رقم موبايل مصري غير صحيح','Invalid Egyptian mobile number'],date:['اختار تاريخ الحجز','Please choose a booking date'],past:['التاريخ ده عدّى، اختار النهاردة أو بعده','That date has passed, pick today or later'],time:['الكافيه مفتوح من 8 ص لـ 12 م','Open 8 AM to midnight'],cap:['الحد الأقصى 8 أشخاص للروم، و4 للترابيزة','Max 8 people for a room, 4 for a desk']};
function renderRooms(){
  const r=CC.$('rooms');r.textContent='';
  for(const k in TYPES){const t=TYPES[k];const b=CC.el('button','opt'+(k===type?' sel':''));b.type='button';
    const i=CC.el('img');i.src=IMG[t.img];i.alt='';b.appendChild(i);const c=CC.el('div','cb');c.appendChild(CC.el('h3','',CC.lang?t.en:t.ar));c.appendChild(CC.el('p','',CC.lang?t.de:t.da));b.appendChild(c);
    b.onclick=()=>{type=k;renderRooms();calc()};r.appendChild(b)}
}
function calc(){
  const h=Math.max(1,Math.min(12,parseInt(CC.$('hours').value)||1)),t=TYPES[type];
  CC.$('hoursL').style.display=type==='day'?'none':'';CC.$('people').max=t.max;
  CC.$('totalv').textContent=type==='day'?t.d:t.h*h;
}
CC.onLang.push(()=>{renderRooms();calc()});
CC.$('hours').addEventListener('input',calc);
const d=new Date();const TODAY=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');CC.$('date').min=TODAY;CC.$('date').value=TODAY;
function err(k){CC.$('err').textContent=E[k][CC.lang];return false}
CC.$('bookForm').addEventListener('submit',e=>{
  e.preventDefault();CC.$('err').textContent='';
  const name=CC.$('name').value.trim().replace(/[\r\n]+/g,' '),phone=CC.$('phone').value.replace(/[\s-]/g,''),date=CC.$('date').value,time=CC.$('time').value;
  const people=parseInt(CC.$('people').value)||0,hours=type==='day'?0:(parseInt(CC.$('hours').value)||0),t=TYPES[type];
  if(name.length<2)return err('name');
  if(!/^(\+20|0020|0)?1[0125]\d{8}$/.test(phone))return err('phone');
  if(!date)return err('date');if(date<TODAY)return err('past');
  if(!time||time<'08:00'||time>'22:00')return err('time');
  if(people<1||people>t.max)return err('cap');
  if(type!=='day'&&(hours<1||hours>12))return err('time');
  const btn=CC.$('bookForm').querySelector('button[type=submit]');btn.disabled=true;
  if(!window.CC_API){btn.disabled=false;CC.$('err').textContent='Booking is not connected yet.';return}
  fetch(window.CC_API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({type,name,phone,date,time,hours,people,website:''})})
   .then(r=>r.json())
   .then(j=>{btn.disabled=false;if(!j.ok){CC.$('err').textContent=j.error||'Something went wrong, please try again.';return}
     showDone(j.booking)})
   .catch(()=>{btn.disabled=false;CC.$('err').textContent='Could not reach the server. Please try again.'});
});
CC.init();

function showDone(bk){
  const f=CC.$('bookForm');f.textContent='';
  f.appendChild(CC.el('h3','','Request received ✔'));
  f.appendChild(CC.el('p','','Booking code: '+bk.id));
  f.appendChild(CC.el('p','',bk.typeName+' · '+bk.date+' '+bk.time+(bk.hours?' · '+bk.hours+' h':'')+' · '+bk.people+' people'));
  f.appendChild(CC.el('p','total','Total: '+bk.total+' EGP (pay at the cafe)'));
  f.appendChild(CC.el('p','note','The cafe will confirm your booking. Keep your code.'));
  const a=CC.el('a','btn','Back to home');a.href='index.html';f.appendChild(a);
  scrollTo({top:f.offsetTop-80,behavior:'smooth'});
}
