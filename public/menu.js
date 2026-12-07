const IMG=Object.fromEntries('espresso latte cappuccino icedcoffee tea juice cake cheesecake croissant cookies'.split(' ').map(n=>[n,'img/'+n+'.jpg']));

const ITEMS=[['Espresso','إسبريسو','espresso','hot',45],['Cappuccino','كابتشينو','cappuccino','hot',65],['Latte','لاتيه','latte','hot',70],['Mint Tea','شاي بالنعناع','tea','hot',35],
['Iced Coffee','آيس كوفي','icedcoffee','cold',75],['Fresh Orange Juice','عصير برتقال فريش','juice','cold',55],['Strawberry Smoothie','سموذي فراولة','juice','cold',70],
['Chocolate Cake','كيكة شوكولاتة','cake','sweet',80],['Strawberry Cheesecake','تشيز كيك فراولة','cheesecake','sweet',90],['Butter Croissant','كرواسون زبدة','croissant','sweet',50],['Chocolate Chip Cookies','كوكيز شوكولاتة','cookies','sweet',40]];
const CATS={all:['الكل','All'],hot:['ساخن','Hot'],cold:['بارد','Cold'],sweet:['حلويات','Desserts']};let cat='all';
// When the site runs on the Node server, the owner's own menu and prices come from /api/content.
// On a plain static host that request fails and the list above is used, so the page still works.
fetch('api/content',{headers:{'Accept':'application/json'}}).then(r=>r.ok?r.json():null).then(c=>{
  if(!c||!Array.isArray(c.items)||!c.items.length)return;
  ITEMS.length=0;for(const i of c.items)ITEMS.push([i.en||i.ar,i.ar||i.en,i.img||'espresso',i.cat,Math.round(i.price)]);
  render();
}).catch(()=>{});
CC.dict.menu_h=['المنيو','Menu'];CC.dict.menu_p=['دوس على أي صنف تشوفه أكبر.','Tap any item to see it bigger.'];
function render(){
  const f=CC.$('filters');f.textContent='';
  for(const k in CATS){const b=CC.el('button',k===cat?'on':'',CATS[k][CC.lang]);b.type='button';b.onclick=()=>{cat=k;render()};f.appendChild(b)}
  const g=CC.$('grid');g.textContent='';
  for(const [en,ar,img,c,p] of ITEMS){if(cat!=='all'&&c!==cat)continue;
    const a=CC.el('article','card rv');const ph=CC.el('div','ph');const i=CC.el('img');i.src=IMG[img];i.alt=CC.lang?en:ar;ph.appendChild(i);a.appendChild(ph);a.appendChild(CC.el('div','glare'));
    const b=CC.el('div','cb');b.appendChild(CC.el('h3','',CC.lang?en:ar));b.appendChild(CC.el('span','price',p+' '+CC.dict.egp[CC.lang]));a.appendChild(b);
    CC.tilt(a);a.onclick=()=>CC.lightbox(IMG[img],(CC.lang?en:ar)+' · '+p+' '+CC.dict.egp[CC.lang]);g.appendChild(a)}
  CC.reveal();
}
CC.onLang.push(render);CC.init();
