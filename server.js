'use strict';
// Coffee Corner: zero-dependency Node server (static site + booking API + admin + email alerts)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),tls=require('tls'),zlib=require('zlib');
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public');
const DATA_DIR=process.env.DATA_DIR||path.join(__dirname,'data'),DB=path.join(DATA_DIR,'bookings.json'),CONTENT=path.join(DATA_DIR,'content.json');
const ADMIN_PASSWORD=process.env.ADMIN_PASSWORD||'';
const SECRET=process.env.SESSION_SECRET||crypto.createHash('sha256').update('cc|'+ADMIN_PASSWORD).digest('hex');
const SMTP_USER=process.env.SMTP_USER||'',SMTP_PASS=process.env.SMTP_PASS||'',ALERT_TO=process.env.ALERT_TO||'';
fs.mkdirSync(DATA_DIR,{recursive:true});
let bookings=[];try{bookings=JSON.parse(fs.readFileSync(DB,'utf8'))}catch(e){}
// menu + cafe info the owner edits in the admin page
const DEFAULT_CONTENT={items:[
 {en:'Espresso',ar:'إسبريسو',img:'espresso',cat:'hot',price:45,available:true},
 {en:'Cappuccino',ar:'كابتشينو',img:'cappuccino',cat:'hot',price:65,available:true},
 {en:'Latte',ar:'لاتيه',img:'latte',cat:'hot',price:70,available:true},
 {en:'Mint Tea',ar:'شاي بالنعناع',img:'tea',cat:'hot',price:35,available:true},
 {en:'Iced Coffee',ar:'آيس كوفي',img:'icedcoffee',cat:'cold',price:75,available:true},
 {en:'Fresh Orange Juice',ar:'عصير برتقال فريش',img:'juice',cat:'cold',price:55,available:true},
 {en:'Strawberry Smoothie',ar:'سموذي فراولة',img:'juice',cat:'cold',price:70,available:true},
 {en:'Chocolate Cake',ar:'كيكة شوكولاتة',img:'cake',cat:'sweet',price:80,available:true},
 {en:'Cheesecake',ar:'تشيز كيك',img:'cheesecake',cat:'sweet',price:75,available:true},
 {en:'Croissant',ar:'كرواسون',img:'croissant',cat:'sweet',price:45,available:true},
 {en:'Chocolate Chip Cookies',ar:'كوكيز شوكولاتة',img:'cookies',cat:'sweet',price:40,available:true}],
 info:{hours:'Every day 8 AM to midnight',address:'10th of Ramadan',phone:'',note:'All prices in EGP'}};
const IMGS=['espresso','latte','cappuccino','icedcoffee','tea','juice','cake','cheesecake','croissant','cookies',''];
let content=DEFAULT_CONTENT;try{const c=JSON.parse(fs.readFileSync(CONTENT,'utf8'));if(c&&Array.isArray(c.items))content=c}catch(e){}
function saveContent(){const t=CONTENT+'.tmp';fs.writeFileSync(t,JSON.stringify(content,null,1));fs.renameSync(t,CONTENT)}
function cleanContent(input){
  const txt=(v,n)=>String(v==null?'':v).replace(/[\r\n\t]+/g,' ').trim().slice(0,n);
  if(!input||!Array.isArray(input.items))return 'Bad content.';
  if(input.items.length>120)return 'Too many items.';
  const items=[];
  for(const it of input.items){
    const en=txt(it.en,60),ar=txt(it.ar,60),price=Number(it.price);
    if(!en&&!ar)return 'Every item needs a name.';
    if(!Number.isFinite(price)||price<0||price>100000)return 'Bad price for '+(en||ar)+'.';
    if(!['hot','cold','sweet'].includes(it.cat))return 'Bad category for '+(en||ar)+'.';
    const img=IMGS.includes(it.img)?it.img:'';
    items.push({en,ar,img,cat:it.cat,price:Math.round(price*100)/100,available:it.available!==false});
  }
  const i=input.info||{};
  return {items,info:{hours:txt(i.hours,120),address:txt(i.address,120),phone:txt(i.phone,30),note:txt(i.note,160)}};
}
function save(){const t=DB+'.tmp';fs.writeFileSync(t,JSON.stringify(bookings));fs.renameSync(t,DB)}
const TYPES={desk:{name:'Shared-space desk',h:40,max:4},day:{name:'Desk, full day',d:200,max:4},room:{name:'Private room',h:150,max:8}};
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.ico':'image/x-icon'};
const HDR={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Strict-Transport-Security':'max-age=31536000','Permissions-Policy':'camera=(),microphone=(),geolocation=()',
 'Content-Security-Policy':"default-src 'none'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"};
// rate limiting
// Rate limiting: a list of hit times per key, and a cleanup every ten minutes so the
// map cannot grow forever. Returns false once the key has used its allowance.
const hits=new Map();function limit(key,max,ms){const n=Date.now(),a=(hits.get(key)||[]).filter(t=>n-t<ms);if(a.length>=max){hits.set(key,a);return false}a.push(n);hits.set(key,a);return true}
setInterval(()=>{const n=Date.now();for(const[k,a]of hits){if(!a.some(t=>n-t<3600e3))hits.delete(k)}},600e3).unref();
// The address the proxy appended. A caller can type anything into x-forwarded-for, and
// the proxy puts the real address at the end, so only the last entry is used.
const ip=r=>{const p=String(r.headers['x-forwarded-for']||'').split(',').map(x=>x.trim()).filter(Boolean);return p.length?p[p.length-1]:(r.socket.remoteAddress||'')};
function send(res,code,obj,extra){const b=JSON.stringify(obj);res.writeHead(code,Object.assign({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'},HDR,extra||{}));res.end(b)}
function body(req){return new Promise((ok,no)=>{let d='';req.on('data',c=>{d+=c;if(d.length>10000){no(new Error('big'));req.destroy()}});req.on('end',()=>{try{ok(JSON.parse(d||'{}'))}catch(e){no(e)}});req.on('error',no)})}
// sessions
function sign(v){return crypto.createHmac('sha256',SECRET).update(v).digest('hex')}
// A session is just the expiry time plus a signature made with the server secret, so
// it cannot be edited in the browser. No session table is needed.
function mkToken(){const exp=Date.now()+12*3600e3;return exp+'.'+sign('s'+exp)}
// Reads the cookie, checks the expiry, and compares the signature in constant time.
function authed(req){const m=/(?:^|;\s*)cc_admin=([^;]+)/.exec(req.headers.cookie||'');if(!m||!ADMIN_PASSWORD)return false;const[e,s]=m[1].split('.');if(!e||!s||+e<Date.now())return false;const x=sign('s'+e);return x.length===s.length&&crypto.timingSafeEqual(Buffer.from(x),Buffer.from(s))}
// The admin password is compared through a hash so the comparison takes the same time
// whatever was typed.
function pwOk(p){if(!ADMIN_PASSWORD||typeof p!=='string')return false;const a=crypto.createHash('sha256').update(p).digest(),b=crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();return crypto.timingSafeEqual(a,b)}
const cookie=(v,age)=>'cc_admin='+v+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+age;
// booking
function pad(n){return String(n).padStart(2,'0')}
// Today in Cairo, whatever timezone the server runs in, so a booking is never judged
// against the wrong day.
function cairoToday(){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return p}
// One function checks every booking field and returns either the clean booking or a
// message to show the customer.
function validate(b){
  const t=TYPES[b.type];if(!t)return'Invalid booking type.';
  const name=String(b.name||'').replace(/[\r\n\t]+/g,' ').trim();if(name.length<2||name.length>60)return'Please enter your name.';
  const phone=String(b.phone||'').replace(/[\s-]/g,'');if(!/^(\+20|0020|0)?1[0125]\d{8}$/.test(phone))return'Invalid Egyptian mobile number.';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(b.date||'')||isNaN(Date.parse(b.date)))return'Please choose a booking date.';
  if(b.date<cairoToday())return'That date has passed, pick today or later.';
  if(!/^\d{2}:\d{2}$/.test(b.time||'')||b.time<'08:00'||b.time>'22:00')return'The cafe is open 8 AM to midnight.';
  const people=Number.parseInt(b.people,10);if(!(people>=1&&people<=t.max))return'Max '+t.max+' people for this booking type.';
  let hours=0,total;if(b.type==='day')total=t.d;else{hours=Number.parseInt(b.hours,10);if(!(hours>=1&&hours<=12))return'Hours must be between 1 and 12.';total=t.h*hours}
  return{type:b.type,typeName:t.name,name,phone,date:b.date,time:b.time,hours,people,total};
}
function newId(){let id;do{id='CC-'+crypto.randomInt(100000,999999)}while(bookings.some(b=>b.id===id));return id}
// SMTP over TLS (465)
function sendMail(to,subject,text){return new Promise((ok,no)=>{
  if(!SMTP_USER||!SMTP_PASS||!to)return no(new Error('smtp not configured'));
  const s=tls.connect(465,'smtp.gmail.com',{servername:'smtp.gmail.com'});s.setTimeout(20000,()=>{s.destroy();no(new Error('timeout'))});
  let buf='',step=0;const b64=x=>Buffer.from(x).toString('base64');
  const msg=['From: Coffee Corner <'+SMTP_USER+'>','To: '+to,'Subject: '+subject,'MIME-Version: 1.0','Content-Type: text/plain; charset=utf-8','',text.replace(/^\./gm,'..'),'.'].join('\r\n');
  const seq=[()=>'EHLO coffee-corner',()=>'AUTH LOGIN',()=>b64(SMTP_USER),()=>b64(SMTP_PASS),()=>'MAIL FROM:<'+SMTP_USER+'>',()=>'RCPT TO:<'+to+'>',()=>'DATA',()=>msg,()=>'QUIT'];
  const want=[220,250,334,334,235,250,250,354,250,221];
  s.on('data',d=>{buf+=d.toString();while(true){const m=/^(\d{3})([ -])(.*)\r?\n/.exec(buf);if(!m)break;buf=buf.slice(m[0].length);if(m[2]==='-')continue;
    const code=+m[1];if(code!==want[step]){s.destroy();return no(new Error('smtp '+code+' at step '+step))}
    if(step===9){s.end();return ok()}s.write(seq[step]()+'\r\n');step++}});
  s.on('error',no)})}
function alertMail(b){
  const text=['New booking '+b.id,'',b.typeName,'Date: '+b.date+' '+b.time,b.hours?'Hours: '+b.hours:'Full day','People: '+b.people,'Total: '+b.total+' EGP (pay at cafe)','','Name: '+b.name,'Phone: '+b.phone,'','Manage it in the admin page.'].join('\n');
  sendMail(ALERT_TO,'New booking '+b.id+' - '+b.typeName+' '+b.date,text).catch(e=>console.error('alert email failed:',e.message));
}
// routes
async function api(req,res,u){
  const m=req.method;
  try{
  if(u==='/api/bookings'&&m==='POST'){
    // Ten booking attempts per address per hour, and only JSON bodies are accepted.
    if(!limit('b'+ip(req),10,3600e3))return send(res,429,{error:'Too many requests, try again later.'});
    if(!/^application\/json/.test(req.headers['content-type']||''))return send(res,415,{error:'Bad request.'});
    const v=validate(await body(req));if(typeof v==='string')return send(res,400,{error:v});
    const bk=Object.assign({id:newId(),status:'new',createdAt:new Date().toISOString()},v);bookings.push(bk);save();alertMail(bk);
    return send(res,201,{booking:{id:bk.id,typeName:bk.typeName,date:bk.date,time:bk.time,hours:bk.hours,people:bk.people,total:bk.total}});
  }
  if(u==='/api/admin/login'&&m==='POST'){
    // Eight attempts per address every fifteen minutes, so a password cannot be guessed.
    if(!limit('l'+ip(req),8,900e3))return send(res,429,{error:'Too many attempts.'});
    if(!/^application\/json/.test(req.headers['content-type']||''))return send(res,415,{error:'Bad request.'});
    const b=await body(req);if(!pwOk(b.password))return send(res,401,{error:'Wrong password.'});
    return send(res,200,{ok:true},{'Set-Cookie':cookie(mkToken(),43200)});
  }
  if(u==='/api/admin/logout'&&m==='POST')return send(res,200,{ok:true},{'Set-Cookie':cookie('',0)});
  if(u==='/api/content'&&m==='GET')return send(res,200,{items:content.items.filter(i=>i.available),info:content.info});
  // Everything under /api/admin needs the cookie before it does anything else.
  if(u.startsWith('/api/admin/')){
    if(!authed(req))return send(res,401,{error:'Not logged in.'});
    if(u==='/api/admin/bookings'&&m==='GET')return send(res,200,{bookings:bookings.slice().reverse()});
    if(u==='/api/admin/content'&&m==='GET')return send(res,200,content);
    if(u==='/api/admin/content'&&m==='PUT'){
      if(!/^application\/json/.test(req.headers['content-type']||''))return send(res,415,{error:'Bad request.'});
      const clean=cleanContent(await body(req));if(typeof clean==='string')return send(res,400,{error:clean});
      content=clean;saveContent();return send(res,200,content);
    }
    const mm=/^\/api\/admin\/bookings\/([A-Za-z0-9-]+)\/status$/.exec(u);
    if(mm&&m==='POST'){if(!/^application\/json/.test(req.headers['content-type']||''))return send(res,415,{error:'Bad request.'});
      const b=await body(req);if(!['new','confirmed','cancelled'].includes(b.status))return send(res,400,{error:'Bad status.'});
      const bk=bookings.find(x=>x.id===mm[1]);if(!bk)return send(res,404,{error:'Not found.'});bk.status=b.status;save();return send(res,200,{ok:true});}
  }
  return send(res,404,{error:'Not found.'});
  }catch(e){return send(res,400,{error:'Bad request.'})}
}
const cache=new Map();
function serve(req,res,u){
  if(u==='/')u='/index.html';if(u==='/admin')u='/admin.html';
  const f=path.normalize(path.join(PUB,u));
  if(!f.startsWith(PUB+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404,Object.assign({'Content-Type':'text/plain'},HDR));return res.end('Not found')}
  const ext=path.extname(f);let c=cache.get(f);const st=fs.statSync(f);
  if(!c||c.m!==st.mtimeMs){const raw=fs.readFileSync(f);c={m:st.mtimeMs,raw,gz:/\.(html|css|js)$/.test(ext)?zlib.gzipSync(raw):null};cache.set(f,c)}
  const h=Object.assign({'Content-Type':MIME[ext]||'application/octet-stream','Cache-Control':ext==='.jpg'?'public, max-age=86400':'no-cache'},HDR);
  if(u==='/admin.html')h['Cache-Control']='no-store';
  if(c.gz&&/gzip/.test(req.headers['accept-encoding']||'')){h['Content-Encoding']='gzip';res.writeHead(200,h);return res.end(c.gz)}
  res.writeHead(200,h);res.end(c.raw);
}
const server=http.createServer((req,res)=>{
  let u;try{u=decodeURIComponent(new URL(req.url,'http://x').pathname)}catch(e){res.writeHead(400);return res.end()}
  if(u.startsWith('/api/'))return api(req,res,u);
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,HDR);return res.end()}
  serve(req,res,u);
});
if(require.main===module)server.listen(PORT,()=>console.log('Coffee Corner on '+PORT+(ADMIN_PASSWORD?'':' (ADMIN_PASSWORD not set: admin disabled)')+(SMTP_USER?'':' (email alerts off)')));
module.exports={server,ip};
