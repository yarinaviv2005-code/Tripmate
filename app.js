const TABS={home:'הבית',route:'המסלול',money:'כסף',mine:'האזור שלי',list:'משימות',group:'הקבוצה'};
const DOMAIN='@tripmate-group.app';
const $=id=>document.getElementById(id);
function el(t,props,...kids){const e=document.createElement(t);Object.assign(e,props||{});e.append(...kids.filter(k=>k!=null&&k!==false));return e}
let sb,me,people=[],rows=[],files=[],tab='home',sub='mytask',editing=null,filter='הכל',offline=false,loaded=false;

const nis=n=>(n<-0.5?'−':'')+'₪'+Math.abs(Math.round(n)).toLocaleString('he-IL');
const day=d=>d?d.split('-').reverse().join('/'):'';
const today=()=>new Date().toLocaleDateString('en-CA');
const status=t=>$('status').textContent=t||'';
const nameOf=id=>people.find(p=>p.id===id)?.username||'?';
const all=(kind,key)=>rows.filter(r=>r.kind===kind).sort((a,b)=>String(a.data[key]||'9').localeCompare(String(b.data[key]||'9')));
const mine=kind=>all(kind,'date').filter(r=>!r.shared&&r.owner===me.id);
const sum=l=>l.reduce((s,r)=>s+r.data.ils,0);

const CUR=['ILS','USD','ARS','BRL','PEN','BOB','CLP','COP'];
const MONEY=[['amount','סכום','number',1],['cur','מטבע',CUR],['rate','כמה ₪ שווה יחידה אחת (ריק = שער אוטומטי)','number'],['date','תאריך','date']];
const KINDS={
 gear:{shared:false,title:'פריט ציוד',f:()=>[['text','מה','text',1],['note','הערות','area']]},
 mytask:{shared:false,title:'משימה אישית',f:()=>[['text','מה','text',1],['date','עד מתי','date'],['note','הערות','area']]},
 budget:{shared:false,title:'תקציב הטיול',f:()=>[['total','תקציב כולל בש"ח','number',1],['reserve','רזרבה שלא נוגעים בה (ש"ח)','number'],['from','מתאריך','date',1],['to','עד תאריך','date',1]]},
 vax:{shared:false,title:'חיסון',f:()=>[['text','חיסון','text',1],['date','תאריך (בוצע או מתוכנן)','date'],['note','הערות','area']]},
 wish:{shared:false,title:'מקום שאני רוצה לראות',f:()=>[['text','מקום','text',1],['country','מדינה',Object.keys(COST)],['note','הערות','area']]},
 sos:{shared:false,title:'פרט לחירום',f:()=>[['text','מה (איש קשר, ביטוח, אלרגיה, סוג דם)','text',1],['note','הפרטים','area',1]]},
 diary:{shared:false,title:'דף ביומן',f:()=>[['date','תאריך','date',1],['text','כותרת','text',1],['note','מה קרה היום','area']]},
 cash:{shared:false,title:'כסף שיש לי',f:()=>[['what','איפה (מזומן, כרטיס, חיסכון)','text',1],...MONEY]},
 myexp:{shared:false,title:'הוצאה אישית',f:()=>[['what','על מה','text',1],['type','סוג',['יומיומית','חד-פעמית (טיסה, ציוד)']],...MONEY]},
 stop:{shared:true,title:'תחנה',f:()=>[['place','מקום','text',1],['country','מדינה',['ארגנטינה','ברזיל','פרו','אקוודור','בוליביה','צ\'ילה','קולומביה','גלפגוס','אחר']],['from','מתאריך','date'],['to','עד תאריך','date'],['status','מצב',['סגור','רעיון']],['who','מי משתתף','multi'],['note','הערות','area']]},
 stay:{shared:true,title:'לינה',f:()=>[['name','שם המקום','text',1],['type','סוג',['הוסטל','דירה','מלון','אחר']],['from','צ\'ק-אין','date',1],['to','צ\'ק-אאוט','date',1],['address','כתובת','text'],['code','מספר הזמנה','text'],['link','קישור (https)','text'],['note','הערות (קוד לדלת, שעות, מחיר)','area']]},
 move:{shared:true,title:'מעבר',f:()=>[['type','סוג',Object.keys(MOVE)],['who','מי משתתף','multi'],['fromPlace','מאיפה','place',1],['toPlace','לאן','place',1],['date','תאריך יציאה','date',1],['time','שעת יציאה','time'],['arrDate','תאריך הגעה (אם שונה)','date'],['arrTime','שעת הגעה','time'],['company','חברה ומספר טיסה/קו','text'],['code','אסמכתה','text'],['station','שדה תעופה / תחנה','text'],['link','קישור (https)','text'],['note','הערות','area']]},
 item:{shared:true,title:'משימה',f:()=>[['text','מה','text',1],['type','סוג',['לפני הטיסה','אריזה','קניות']],['who','אחראי',people.map(p=>[p.id,p.username])],['note','הערות','area']]},
 post:{shared:true,title:'עדכון לחברים',f:()=>[['text','מה חדש?','area',1]]}
};

function edit(kind,rec){
 if(offline){status('אין חיבור, אפשר רק לצפות.');return}
 editing={kind,id:rec?.id};const v=rec?.data||{},f=$('form');f.textContent='';f.append(el('h2',{textContent:KINDS[kind].title}));
 for(const [k,label,type='text',req] of KINDS[kind].f()){
  if(type==='multi'){const box=el('div',{},el('div',{className:'mut',textContent:label}));
   for(const x of people)box.append(el('label',{className:'row',style:'justify-content:flex-start'},el('input',{type:'checkbox',name:'who',value:x.id,checked:!v.who||v.who.includes(x.id)}),x.username));f.append(box);continue}
  let i;
  if(Array.isArray(type))i=el('select',{},...type.map(o=>Array.isArray(o)?el('option',{value:o[0],textContent:o[1]}):el('option',{value:o,textContent:o})));
  else if(type==='place'){i=el('input',{type:'text'});i.setAttribute('list','places');if(!$('places'))f.append(el('datalist',{id:'places'},...all('stop','from').map(x=>el('option',{value:x.data.place}))))}
  else if(type==='area')i=el('textarea',{rows:3});else i=el('input',{type,step:'any'});
  i.name=k;i.required=!!req;
  if(v[k]!=null)i.value=v[k];else if(k==='date'&&(kind==='myexp'||kind==='diary'))i.value=today();else if(kind==='budget'&&k==='from')i.value=CONFIG.start||today();else if(kind==='budget'&&k==='to')i.value=addDays(CONFIG.start||today(),182);else if(k==='who')i.value=me.id;
  const here=kind==='stay'&&stopId&&rows.find(r=>r.id===stopId);if(here&&v[k]==null&&(k==='from'||k==='to'))i.value=here.data[k]||'';
  f.append(el('label',{},label,i))}
 const err=el('div',{className:'mut',id:'err'});
 const bar=el('div',{className:'row'},el('button',{className:'p',textContent:'שמירה'}),el('button',{type:'button',textContent:'ביטול',onclick:()=>$('dlg').close()}));
 if(rec){let sure=false;bar.append(el('button',{type:'button',textContent:'מחיקה',onclick:async e=>{if(!sure){sure=true;e.target.textContent='בטוח? לחצו שוב';return}
  const {error}=await sb.from('records').delete().eq('id',rec.id);if(error){err.textContent='המחיקה נכשלה.';return}$('dlg').close();load()}}))}
 f.append(err,bar);$('dlg').showModal();
}
async function save(e){
 e.preventDefault();const {kind,id}=editing,fd=new FormData(e.target),data=Object.fromEntries(fd);
 if(['cash','myexp'].includes(kind)){data.amount=Number(data.amount);const rate=data.cur==='ILS'?1:Number(data.rate)||rates[data.cur];
  if(!(data.amount>0)||!(rate>0)){$('err').textContent='צריך סכום חיובי, ולמטבע זר גם שער המרה.';return}data.ils=data.amount*rate}
 if(kind==='stay'){data.stop=rows.find(r=>r.id===id)?.data.stop||stopId;if(data.to<=data.from){$('err').textContent='הצ\'ק-אאוט צריך להיות אחרי הצ\'ק-אין.';return}}
 if(kind==='stop'&&data.from&&data.to&&data.to<data.from){$('err').textContent='תאריך הסיום לפני ההתחלה.';return}
 if(kind==='stop'||kind==='move'){const w=fd.getAll('who');if(!w.length){$('err').textContent='בחרו לפחות משתתף אחד.';return}if(w.length<people.length)data.who=w;else delete data.who}
 if(kind==='budget'){data.total=Number(data.total);data.reserve=Number(data.reserve)||0;if(!(data.total>data.reserve)||data.to<data.from){$('err').textContent='בדקו את הסכומים והתאריכים.';return}}
 if(['gear','item','mytask','vax','wish'].includes(kind)){const old=rows.find(r=>r.id===id);if(old)data.done=old.data.done}
 const q=id?sb.from('records').update({data}).eq('id',id):sb.from('records').insert({kind,data,shared:KINDS[kind].shared,owner:me.id});
 const {error}=await q;if(error){$('err').textContent='השמירה נכשלה. בדקו את החיבור.';return}$('dlg').close();load();
}

const add=(kind,t)=>el('button',{className:'p',textContent:'+ '+t,onclick:()=>edit(kind)});
const empty=t=>el('div',{className:'card mut',textContent:t});
function card(r,title,line,extra){return el('div',{className:'card'},el('div',{className:'row'},el('div',{},el('strong',{textContent:title}),el('div',{className:'mut',textContent:line||''})),el('button',{textContent:'עריכה',onclick:()=>edit(r.kind,r)})),extra)}
function check(r){return el('label',{className:'ck'},el('input',{type:'checkbox',checked:!!r.data.done,disabled:offline,onchange:async e=>{const {error}=await sb.from('records').update({data:{...r.data,done:e.target.checked}}).eq('id',r.id);if(error)status('השמירה נכשלה.');load()}}),'בוצע')}
const SUBS={mytask:'משימות',gear:'ציוד',vax:'חיסונים',wish:'לראות',docs:'מסמכים שלי',sdocs:'מסמכים משותפים',sos:'חירום',diary:'יומן'};
const MINE={
 gear(v){v.append(add('gear','ציוד'));const l=mine('gear');if(!l.length)v.append(empty('רשימת הציוד שלך ריקה.'));l.forEach(r=>v.append(card(r,r.data.text,r.data.note,check(r))))},
 vax(v){v.append(el('p',{className:'mut',textContent:'אילו חיסונים צריך קובעים במרפאת מטיילים. כאן רק עוקבים.'}),add('vax','חיסון'));const l=mine('vax');if(!l.length)v.append(empty('אין עדיין חיסונים ברשימה.'));l.forEach(r=>v.append(card(r,r.data.text,[day(r.data.date),r.data.note].filter(Boolean).join(' · '),check(r))))},
 wish(v){v.append(add('wish','מקום'));const l=all('wish','country').filter(r=>r.owner===me.id);if(!l.length)v.append(empty('איפה אתם חולמים להיות?'));l.forEach(r=>v.append(card(r,r.data.text,[r.data.country,r.data.note].filter(Boolean).join(' · '),check(r))))},
 docs(v){docsView(v,false)},
 sdocs(v){docsView(v,true)},
 mytask(v){v.append(add('mytask','משימה'));const l=all('mytask','date').filter(r=>r.owner===me.id);if(!l.length)v.append(empty('אין לך משימות אישיות.'));l.forEach(r=>v.append(card(r,r.data.text,[r.data.date&&'עד '+day(r.data.date),r.data.note].filter(Boolean).join(' · '),check(r))))},
 sos(v){v.append(add('sos','פרט לחירום'));const l=mine('sos');if(!l.length)v.append(empty('כדאי להוסיף: איש קשר בארץ, חברת ביטוח ומספר מוקד, אלרגיות ותרופות.'));l.forEach(r=>v.append(card(r,r.data.text,'',el('div',{textContent:r.data.note}))))},
 diary(v){v.append(add('diary','דף ביומן'));const l=mine('diary').reverse();if(!l.length)v.append(empty('היומן מחכה ליום הראשון.'));l.forEach(r=>v.append(card(r,r.data.text,day(r.data.date),el('div',{textContent:r.data.note||''}))))}
};

const ICON={money:'M12 2v20M17 6H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6',home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',route:'M12 21s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',mine:'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4zM4 7V5l12-2v4M16 13h2',list:'M2 12l5 5L18 6M12 16l1 1L23 7',group:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 7M18 15c3 1 4 3 4 6'};
function icon(k){const n='http://www.w3.org/2000/svg',s=document.createElementNS(n,'svg'),p=document.createElementNS(n,'path');for(const [a,v] of Object.entries({width:22,height:22,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linejoin':'round'}))s.setAttribute(a,v);p.setAttribute('d',ICON[k]);s.append(p);return s}
const avatar=id=>el('span',{className:'av c'+Math.max(0,people.findIndex(p=>p.id===id))%4,textContent:nameOf(id).slice(0,2)});
const go=t=>{stopId=null;pick=null;tab=t;render();scrollTo(0,0)};
const head=(k,t,line)=>[el('div',{className:'kicker',textContent:k}),el('h1',{textContent:t}),el('p',{className:'mut',textContent:line})];
const SCENE='<svg viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6f91"/><stop offset="1" stop-color="#f2c98a"/></linearGradient></defs><rect width="400" height="420" fill="url(#sk)"/><circle cx="90" cy="170" r="26" fill="#ffe3a8"/><path d="M0 250 60 205l55 40 70-20 40 25 45-110q18-30 36 2l28 90 66-30v90H0z" fill="#2c5560"/><path d="M0 260h400v160H0z" fill="#1d4f66"/><path d="M0 330q70-55 150-20t130 50l120-25v85H0z" fill="#153a2c"/><path d="M0 385q120-40 240-5t160-10v50H0z" fill="#0d2e21"/></svg>';
const taskCard=r=>el('div',{className:'card row'+(r.data.done?' done':'')},el('div',{},el('strong',{textContent:r.data.text}),el('div',{className:'mut',textContent:r.data.type}),check(r)),el('div',{},avatar(r.data.who),el('button',{textContent:'עריכה',onclick:()=>edit('item',r)})));
function progress(){const l=all('item','type'),d=l.filter(r=>r.data.done).length,pc=l.length?Math.round(d/l.length*100):0;
 const bar=el('span');bar.style.width=pc+'%';return el('div',{className:'card'},el('div',{className:'row'},el('div',{},el('strong',{textContent:'ההכנות שלנו'}),el('div',{className:'mut',textContent:`${d} מתוך ${l.length} משימות מאחורינו`})),el('div',{className:'num',textContent:pc+'%'})),el('div',{className:'bar'},bar))}

function expiry(d){if(!d)return'';const n=Math.round((new Date(d)-new Date(today()))/864e5);return n<0?'⚠️ פג תוקף':n<=240?`⚠️ תוקף עד ${day(d)}`:`תוקף עד ${day(d)}`}
function docsView(v,shared){
 v.append(el('p',{className:'mut',textContent:shared?'כל חברי הקבוצה רואים ויכולים למחוק.':'באפליקציה רק אתם רואים את אלה.'}));
 if(!offline){const until=el('input',{type:'date'});
  const input=el('input',{type:'file',accept:'image/*,application/pdf',onchange:async e=>{const file=e.target.files[0];if(file&&await upload(file,'',until.value,shared))load()}});
  v.append(el('div',{className:'card'},el('label',{},'תוקף (לא חובה: דרכון, ביטוח). בוחרים לפני הקובץ',until),el('label',{},'הוספת תמונה או PDF',input)));}
 const l=shared?all('sdoc','until'):all('doc','until').filter(r=>r.owner===me.id);if(!l.length)v.append(empty('אין עדיין מסמכים.'));
 l.forEach(r=>{let sure=false;const saved=el('div',{className:'mut'});cached(r.data.path).then(x=>saved.textContent=x?'✓ זמין בלי קליטה':'עוד לא שמור בטלפון');
  v.append(el('div',{className:'card row'},el('div',{},el('strong',{textContent:r.data.label}),el('div',{className:'mut',textContent:[shared&&nameOf(r.owner),expiry(r.data.until)].filter(Boolean).join(' · ')}),saved),el('div',{},
  el('button',{textContent:'פתיחה',onclick:()=>openDoc(r)}),' ',
  el('button',{textContent:'מחיקה',onclick:async e=>{if(offline){status('מחיקה רק עם קליטה.');return}if(!sure){sure=true;e.target.textContent='בטוח?';return}const {error}=await sb.storage.from('docs').remove([r.data.path]);if(error){status('המחיקה נכשלה.');return}try{(await caches.open(DOCS)).delete(docKey(r.data.path))}catch{}await sb.from('records').delete().eq('id',r.id);load()}}))))});
}
// הוצאה יומית טיפוסית לתרמילאי בדולרים, ומטבע מקומי. הערכה גסה, אפשר לשנות.
const COST={'ארגנטינה':[50,'ARS'],'ברזיל':[50,'BRL'],'פרו':[40,'PEN'],'אקוודור':[40,'USD'],'גלפגוס':[100,'USD'],'בוליביה':[30,'BOB'],"צ'ילה":[55,'CLP'],'קולומביה':[42,'COP'],'אחר':[45,'USD']};
let rates={};try{rates=JSON.parse(localStorage.getItem('trip-rates'))||{}}catch{}
async function loadRates(){try{const j=await(await fetch('https://open.er-api.com/v6/latest/ILS')).json();if(j.result!=='success')return;for(const c of CUR)if(j.rates[c])rates[c]=1/j.rates[c];try{localStorage.setItem('trip-rates',JSON.stringify(rates))}catch{}if(tab==='money'&&!$('dlg').open)render()}catch{}}
const addDays=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
function plan(){
 const b=mine('budget')[0]?.data;if(!b)return null;
 const t=today(),start=t>b.from?t:b.from,month=start.slice(0,7),stops=all('stop','from').filter(inMe);
 const countryOn=d=>[...stops].reverse().find(s=>s.data.from&&s.data.from<=d&&d<=(s.data.to||s.data.from))?.data.country;
 const exp=mine('myexp'),daily=exp.filter(r=>r.data.type!=='חד-פעמית (טיסה, ציוד)');
 const spentToday=sum(daily.filter(r=>r.data.date===t)),left=b.total-b.reserve-sum(exp)+spentToday;
 let all_=0,first=0,inMonth=0;
 for(let d=start,i=0;d<=b.to&&i<800;d=addDays(d,1),i++){const w=(COST[countryOn(d)]||COST['אחר'])[0];all_+=w;if(!i)first=w;if(d.startsWith(month))inMonth+=w}
 if(!all_)return null;
 const country=countryOn(start),[usd,cur]=COST[country]||COST['אחר'];
 const day_=Math.max(0,left*first/all_),monthSpent=sum(daily.filter(r=>r.data.date?.startsWith(month)&&r.data.date<t));
 return {b,country,cur,usd,day:day_,spentToday,month:monthSpent+Math.max(0,left*inMonth/all_),monthSpent:monthSpent+(t.startsWith(month)?spentToday:0),left:b.total-sum(exp)};
}
const meter=(title,used,max)=>{const bar=el('span');bar.style.width=Math.min(100,max>0?used/max*100:used?100:0)+'%';if(used>max)bar.style.background='#b3412e';
 return el('div',{className:'card'},el('div',{className:'row'},el('strong',{textContent:title}),el('div',{className:'num',textContent:nis(max)})),el('div',{className:'mut',textContent:`הוצאתי ${nis(used)} · ${used>max?'חריגה של '+nis(used-max):'נשאר '+nis(max-used)}`}),el('div',{className:'bar'},bar))};
let money='budget';
const MONEYTABS={budget:'תקציב',myexp:'הוצאות',cash:'הכסף שלי',fx:'המרה'};
const MONEYVIEW={
 budget(v){const p=plan(),old=mine('budget')[0];
  if(!p){v.append(empty(old?'תקופת הטיול בתקציב הסתיימה או לא תקינה.':'הגדירו את תקציב הטיול כדי לקבל המלצה יומית וחודשית.'))}
  else{const r=rates[p.cur];
   v.append(el('div',{className:'card dark'},el('div',{className:'mut',textContent:`מומלץ להוציא ביום · ${p.country||'יעד לא מוגדר'}`}),el('div',{className:'num',textContent:nis(p.day)}),el('div',{textContent:r&&p.cur!=='ILS'?`בערך ${Math.round(p.day/r).toLocaleString('he-IL')} ${p.cur}`:''})));
   const usual=rates.USD?p.usd*rates.USD:0;if(usual&&p.day<usual)v.append(el('div',{className:'card',textContent:`⚠️ תרמילאי מוציא ביעד הזה בערך ${nis(usual)} ביום. לפי התקציב שלכם יהיה צפוף.`}));
   v.append(meter('היום',p.spentToday,p.day),meter(today()<p.b.from?'החודש הראשון בטיול':'החודש',p.monthSpent,p.month),el('div',{className:'card row'},el('span',{textContent:'נשאר לכל הטיול (כולל רזרבה)'}),el('strong',{textContent:nis(p.left)})))}
  v.append(el('button',{className:'p',textContent:old?'עדכון תקציב הטיול':'+ הגדרת תקציב',onclick:()=>edit('budget',old)}))},
 myexp(v){v.append(add('myexp','הוצאה'));const l=mine('myexp').reverse();if(!l.length)v.append(empty('אין עדיין הוצאות.'));else v.append(el('h2',{textContent:'סה"כ '+nis(sum(l))}));
  l.forEach(r=>v.append(card(r,`${r.data.what} · ${nis(r.data.ils)}`,`${r.data.amount} ${r.data.cur} · ${day(r.data.date)}`)))},
 cash(v){const has=sum(mine('cash'));v.append(el('p',{className:'mut',textContent:'כמה יש לכם ואיפה.'}),el('div',{className:'card'},el('div',{className:'mut',textContent:'נשאר לי'}),el('div',{className:'num',textContent:nis(has-sum(mine('myexp')))})),add('cash','כסף'));
  mine('cash').forEach(r=>v.append(card(r,`${r.data.what} · ${nis(r.data.ils)}`,`${r.data.amount} ${r.data.cur}`)))},
 fx(v){const amount=el('input',{type:'number',step:'any',inputMode:'decimal'}),cur=el('select',{},...CUR.filter(c=>c!=='ILS').map(c=>el('option',{value:c,textContent:c}))),out=el('div',{className:'num'});
  const calc=()=>{const r=rates[cur.value];out.textContent=!r?'אין שער כרגע':amount.value?nis(amount.value*r):''};amount.oninput=calc;cur.onchange=calc;
  v.append(el('div',{className:'card'},el('label',{},'סכום',amount),el('label',{},'מטבע',cur),out),el('p',{className:'mut',textContent:'שער משוער, מתעדכן פעם ביום. השער בפועל יכול להיות שונה.'}),el('a',{href:'https://www.exchangerate-api.com',target:'_blank',rel:'noopener',textContent:'Rates By Exchange Rate API'}));calc()}
};
// מסמכים בלי קליטה: עותק נשמר בטלפון
const DOCS='trip-docs',docKey=p=>'https://docs.local/'+p;
async function cached(path){try{return await(await caches.open(DOCS)).match(docKey(path))}catch{return null}}
async function keep(path,blob){try{await(await caches.open(DOCS)).put(docKey(path),new Response(blob,{headers:{'content-type':blob.type}}))}catch{}}
const myDocs=()=>rows.filter(r=>(r.kind==='doc'&&r.owner===me.id)||r.kind==='sdoc');
let syncing=false;
async function syncDocs(){if(syncing||offline)return;syncing=true;try{for(const r of myDocs()){if(await cached(r.data.path))continue;const {data}=await sb.storage.from('docs').download(r.data.path);if(data)await keep(r.data.path,data)}}catch{}syncing=false;if(!$('dlg').open&&(sub==='docs'||sub==='sdocs')&&tab==='mine')render()}
async function openDoc(r){
 let res=await cached(r.data.path),blob=res&&await res.blob();
 if(!blob&&!offline){const {data}=await sb.storage.from('docs').download(r.data.path);if(data){blob=data;await keep(r.data.path,data)}}
 if(!blob){status('המסמך לא שמור בטלפון. פתחו אותו פעם אחת עם קליטה.');return}
 const url=URL.createObjectURL(blob),f=$('form');editing=null;f.textContent='';
 const close=el('button',{type:'button',className:'p',textContent:'סגירה',onclick:()=>{$('dlg').close();URL.revokeObjectURL(url)}});
 f.append(el('h2',{textContent:r.data.label}),blob.type.startsWith('image/')?el('img',{src:url,style:'max-width:100%'}):el('a',{href:url,target:'_blank',download:r.data.label+'.pdf',textContent:'פתיחת ה-PDF'}),el('div',{},close));$('dlg').showModal();
}
async function upload(file,label,until,shared,ref){
 if(file.size>10*1048576){status('הקובץ גדול מ-10MB.');return false}
 status('מעלה…');const ext=(file.name.match(/\.\w{1,5}$/)||[''])[0],path=`${shared?'shared':me.id}/${crypto.randomUUID()}${ext}`;
 const up=await sb.storage.from('docs').upload(path,file);if(up.error){status('ההעלאה נכשלה.');return false}
 const ins=await sb.from('records').insert({kind:shared?'sdoc':'doc',shared,owner:me.id,data:{label:label||file.name.slice(0,file.name.length-ext.length),path,until,ref}});
 if(ins.error){status('השמירה נכשלה.');return false}
 await keep(path,file);status('');return true;
}
function backup(){
 const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify({date:today(),people,rows},null,1)],{type:'application/json'})),download:'tripmate-backup-'+today()+'.json'});document.body.append(a);a.click();a.remove();
}

// דרישות כניסה: קישורים למקורות, בלי לקבוע כללים בתוך האפליקציה
function info(v){
 const link=(href,t)=>el('div',{},el('a',{href,target:'_blank',rel:'noopener',textContent:t}));
 v.append(el('h2',{textContent:'דרישות כניסה'}),el('div',{className:'card'},el('div',{className:'mut',textContent:'הכללים משתנים. בדקו לכל מדינה לפני הטיסה ושוב לפני כל גבול.'}),
  link('https://www.gov.il/BlobFolder/reports/examption_visa-israeli-heb/en/ISR_Visa_Abroad_Eng.pdf','טבלת הוויזות לישראלים (gov.il)'),link('https://www.iata.org/en/travel-centre/','דרכון, ויזה ובריאות לפי מסלול (IATA)'),
  el('div',{textContent:'גלפגוס: לפי מקור תיירות (יוני 2026) יש דמי כניסה לפארק של 200$ וכרטיס מעבר של 20$. ודאו לפני הנסיעה.'})));
 v.append(el('h2',{textContent:'משפטים שימושיים'}),...PHRASES.map(([he,es,pt])=>el('div',{className:'card'},el('strong',{textContent:he}),el('div',{dir:'ltr',textContent:'ES: '+es}),el('div',{dir:'ltr',textContent:'PT: '+pt}))));
}
const PHRASES=[['שלום, תודה','Hola, gracias','Olá, obrigado / obrigada'],['כמה זה עולה?','¿Cuánto cuesta?','Quanto custa?'],['איפה השירותים?','¿Dónde está el baño?','Onde fica o banheiro?'],['יש מיטה פנויה הלילה?','¿Hay una cama libre esta noche?','Tem uma cama livre hoje?'],['לכאן, בבקשה (מונית)','A esta dirección, por favor','Para este endereço, por favor'],['תפעיל מונה','Ponga el taxímetro, por favor','Ligue o taxímetro, por favor'],['אני צריך/ה רופא','Necesito un médico','Preciso de um médico'],['עזרה! תקראו למשטרה','¡Ayuda! Llamen a la policía','Socorro! Chamem a polícia'],['יש לי אלרגיה ל…','Tengo alergia a…','Tenho alergia a…']];

// שאלון כניסה
let step=null,answers={};
const stepKey=()=>'trip-step-'+me.id;
function startWizard(){let n=0;try{n=Number(localStorage.getItem(stepKey()))||0;answers=JSON.parse(localStorage.getItem(stepKey()+'a'))||{}}catch{}step=n;render()}
async function put(kind,data,match){const old=mine(kind).find(r=>!match||r.data.text===match);const q=old?sb.from('records').update({data}).eq('id',old.id):sb.from('records').insert({kind,data,shared:false,owner:me.id});const {error}=await q;if(error)throw error}
const F=(name,label,type='text',extra)=>el('label',{},label,el(type==='area'?'textarea':'input',Object.assign({name},type==='area'?{rows:3}:{type},extra)));
const fileStep=(title,label,withDate)=>({title,note:'הקובץ נשמר באזור שלכם ובטלפון. מנהל השרת יכול טכנית לראות אותו.',fields:()=>[...(withDate?[F('until','בתוקף עד','date')]:[]),F('file','תמונה או PDF','file',{accept:'image/*,application/pdf'})],
 save:async fd=>{const f=fd.get('file');if(f&&f.size){if(!await upload(f,label,fd.get('until')||'',false))throw 1}}});
const GEAR=['תרמיל','שק שינה','מעיל גשם','נעלי הליכה','מתאם חשמל','מנעול קטן','ערכת עזרה ראשונה','פנס ראש'];
const STEPS=[
 {title:'כמה זמן הטיול?',fields:()=>[F('from','תאריך טיסה','date',{value:answers.from||CONFIG.start,required:true}),F('months','כמה חודשים','number',{value:answers.months||6,min:1,max:24,required:true})],
  save:async fd=>{answers.from=fd.get('from');answers.months=Number(fd.get('months'))}},
 {title:'מה התקציב שלכם?',fields:()=>[F('total','תקציב כולל בש"ח','number',{required:true,min:1}),F('reserve','מתוכו רזרבה לחירום (לא חובה)','number',{min:0})],
  save:async fd=>{const total=Number(fd.get('total')),reserve=Number(fd.get('reserve'))||0;if(reserve>=total)throw 'הרזרבה צריכה להיות קטנה מהתקציב.';const from=answers.from||CONFIG.start;await put('budget',{total,reserve,from,to:addDays(from,Math.round((answers.months||6)*30.4))})}},
 {title:'כמה כסף כבר יש?',fields:()=>[F('what','איפה (מזומן, כרטיס, חיסכון)'),F('amount','סכום בש"ח','number',{min:0})],
  save:async fd=>{const n=Number(fd.get('amount'));if(n>0){const what=fd.get('what')||'חיסכון';const {error}=await sb.from('records').insert({kind:'cash',shared:false,owner:me.id,data:{what,amount:n,cur:'ILS',rate:'',ils:n,date:today()}});if(error)throw error}}},
 fileStep('העלו דרכון','דרכון',true),
 fileStep('העלו פנקס חיסונים','פנקס חיסונים',false),
 {...fileStep('ביטוח נסיעות','ביטוח נסיעות',true),fields:()=>[F('phone','חברה ומספר מוקד חירום'),F('until','בתוקף עד','date'),F('file','פוליסה (תמונה או PDF)','file',{accept:'image/*,application/pdf'})],
  save:async fd=>{if(fd.get('phone'))await put('sos',{text:'ביטוח',note:fd.get('phone')},'ביטוח');await fileStep('','ביטוח נסיעות').save(fd)}},
 {title:'למקרה חירום',fields:()=>[F('contact','איש קשר בארץ: שם וטלפון'),F('health','אלרגיות ותרופות','area'),F('blood','סוג דם')],
  save:async fd=>{for(const [k,t] of [['contact','איש קשר'],['health','אלרגיות ותרופות'],['blood','סוג דם']])if(fd.get(k))await put('sos',{text:t,note:fd.get(k)},t)}},
 {title:'מה כבר ברשימת הציוד?',fields:()=>GEAR.map(g=>el('label',{className:'row',style:'justify-content:flex-start'},el('input',{type:'checkbox',name:'g',value:g,checked:true}),g)),
  save:async fd=>{const have=mine('gear').map(r=>r.data.text),l=fd.getAll('g').filter(g=>!have.includes(g)).map(text=>({kind:'gear',shared:false,owner:me.id,data:{text}}));for(const x of l){const {error}=await sb.from('records').insert(x);if(error)throw error}}}
];
async function finish(){
 if(!all('onboard','date').some(r=>r.owner===me.id)){const {error}=await sb.from('records').insert({kind:'onboard',shared:false,owner:me.id,data:{date:today()}});if(error){status('אין חיבור, נסו שוב.');return}}
 try{localStorage.removeItem(stepKey());localStorage.removeItem(stepKey()+'a')}catch{}step=null;tab='home';status('');await load();
}
function wizard(v){
 if(v.dataset.step===String(step))return;v.textContent='';v.dataset.step=step;
 const st=STEPS[step],bar=el('span');bar.style.width=Math.round(step/STEPS.length*100)+'%';
 const next=async()=>{step++;try{localStorage.setItem(stepKey(),step);localStorage.setItem(stepKey()+'a',JSON.stringify(answers))}catch{}if(step>=STEPS.length)await finish();else{await load();render()}scrollTo(0,0)};
 if(!st){finish();return}
 const btn=el('button',{className:'p',textContent:step===STEPS.length-1?'סיום':'המשך'}),err=el('div',{className:'mut'});
 v.append(el('div',{className:'mut',textContent:`שלב ${step+1} מתוך ${STEPS.length}`}),el('div',{className:'bar'},bar),el('h1',{textContent:st.title}),el('p',{className:'mut',textContent:st.note||''}),
  el('form',{className:'card',onsubmit:async e=>{e.preventDefault();btn.disabled=true;err.textContent='';try{await st.save(new FormData(e.target));await next()}catch(x){btn.disabled=false;err.textContent=typeof x==='string'?x:'השמירה נכשלה. בדקו את החיבור.'}}},...st.fields(),err,
   el('div',{className:'row'},btn,el('button',{type:'button',textContent:'דלג',onclick:next}))),
  el('button',{textContent:'אמלא אחר כך',onclick:finish}));
}

// ===== אזור המסלול =====
let onlyMine=false,routeView='cal',stopId=null,month=null,pick=null;
const MOVE={'טיסה':'✈️','אוטובוס':'🚌','רכבת':'🚆','מעבורת / סירה':'⛴️','רכב / טרמפ':'🚗','הליכה / טרק':'🥾','אחר':'➡️'};
const inMe=r=>!r.data.who||r.data.who.includes(me.id);
const names=r=>r.data.who?'👥 '+r.data.who.map(nameOf).join(', '):'';
const shown=(kind,key)=>all(kind,key).filter(r=>!onlyMine||inMe(r));
const nights=(a,b)=>a&&b?Math.max(0,Math.round((new Date(b)-new Date(a))/864e5)):0;
const firm=s=>s.data.status!=='רעיון';
const staysOf=s=>all('stay','from').filter(r=>r.data.stop===s.id);
const same=(a,b)=>String(a||'').trim()===String(b||'').trim();
const arrives=(m,s)=>same(m.data.toPlace,s.data.place)||(!m.data.toPlace&&(m.data.arrDate||m.data.date)===s.data.from);
const leaves=(m,s)=>same(m.data.fromPlace,s.data.place)||(!m.data.fromPlace&&m.data.date===s.data.to);
const covered=(d,s)=>staysOf(s).some(r=>r.data.from<=d&&d<r.data.to);
function missing(s){let n=0;if(!s.data.from||!s.data.to)return 0;for(let d=s.data.from;d<s.data.to&&n<400;d=addDays(d,1))if(!covered(d,s))n++;return n}
const webLink=u=>/^https:\/\//.test(u||'')&&el('a',{href:u,target:'_blank',rel:'noopener',textContent:'פתיחת הקישור'});
const line=t=>t?el('div',{textContent:t}):'';

function attach(rec){
 const box=el('div',{style:'border-top:1px solid var(--line);margin-top:10px;padding-top:8px'});
 for(const d of rows.filter(r=>(r.kind==='sdoc'||(r.kind==='doc'&&r.owner===me.id))&&r.data.ref===rec.id))
  box.append(el('div',{className:'row'},el('span',{textContent:'📄 '+d.data.label+(d.kind==='doc'?' (רק אני)':'')}),el('button',{textContent:'פתיחה',onclick:()=>openDoc(d)})));
 if(offline)return box;
 const own=el('input',{type:'checkbox'});
 const input=el('input',{type:'file',accept:'image/*,application/pdf',hidden:true,onchange:async e=>{const f=e.target.files[0];if(f&&await upload(f,'',"",!own.checked,rec.id))load()}});
 box.append(el('div',{className:'row'},el('button',{textContent:'📎 צירוף מסמך',onclick:()=>input.click()}),el('label',{className:'row',style:'margin:0'},own,'רק אני'),input));
 return box;
}
const stayCard=r=>card(r,`🛏 ${r.data.name}`,`${r.data.type} · ${day(r.data.from)} – ${day(r.data.to)} · ${nights(r.data.from,r.data.to)} לילות`,el('div',{},line(r.data.address&&'📍 '+r.data.address),line(r.data.code&&'מספר הזמנה: '+r.data.code),line(r.data.note),webLink(r.data.link),attach(r)));
const moveCard=r=>card(r,`${MOVE[r.data.type]||'➡️'} ${r.data.fromPlace||'?'} ← ${r.data.toPlace||'?'}`,`${r.data.type} · ${day(r.data.date)} ${r.data.time||''}${r.data.arrTime?' · הגעה '+(r.data.arrDate&&r.data.arrDate!==r.data.date?day(r.data.arrDate)+' ':'')+r.data.arrTime:''}`,
 el('div',{},line(names(r)),line([r.data.company,r.data.code&&'אסמכתה: '+r.data.code].filter(Boolean).join(' · ')),line(r.data.station&&'📍 '+r.data.station),line(r.data.note),webLink(r.data.link),attach(r)));
function stopCard(s){
 const gap=firm(s)?missing(s):0;
 return el('div',{className:'card',onclick:()=>{stopId=s.id;tab='route';render();scrollTo(0,0)},style:'cursor:pointer'+(firm(s)?'':';border-style:dashed')},
  el('div',{className:'row'},el('div',{},el('strong',{textContent:s.data.place}),el('div',{className:'mut',textContent:[s.data.country,day(s.data.from),day(s.data.to)].filter(Boolean).join(' · ')})),el('span',{className:'tag',textContent:firm(s)?'סגור':'רעיון'})),
  el('div',{className:'mut',textContent:`${nights(s.data.from,s.data.to)} לילות${gap?` · ⚠️ חסרה לינה ל-${gap}`:''} ›`}),line(names(s)));
}
function stopPage(v,s){
 const t=today(),total=nights(s.data.from,s.data.to),when=t<s.data.from?`בעוד ${nights(t,s.data.from)} ימים`:t<=s.data.to?`אתם שם עכשיו · נשארו ${nights(t,s.data.to)} לילות`:'כבר הייתם';
 v.append(el('button',{textContent:'› חזרה למסלול',onclick:()=>{stopId=null;render()}}),el('h1',{textContent:s.data.place}),
  el('div',{className:'card dark'},el('div',{className:'mut',textContent:`${s.data.country} · ${firm(s)?'סגור':'רעיון'}`}),el('div',{className:'num',textContent:total+' לילות'}),el('div',{textContent:`${day(s.data.from)} – ${day(s.data.to)}`}),el('div',{className:'mut',textContent:s.data.from?when:''})),
  line(names(s)),line(s.data.note),el('button',{textContent:'עריכת היעד',onclick:()=>edit('stop',s)}));
 v.append(el('h2',{textContent:'איפה ישנים'}),add('stay','לינה'));const st=staysOf(s);if(!st.length)v.append(empty('עוד לא נסגרה לינה.'));st.forEach(r=>v.append(stayCard(r)));
 if(missing(s)&&st.length)v.append(empty(`⚠️ חסרה לינה ל-${missing(s)} לילות.`));
 const m=all('move','date');
 for(const [title,l] of [['איך מגיעים',m.filter(x=>arrives(x,s))],['איך ממשיכים',m.filter(x=>leaves(x,s))]]){v.append(el('h2',{textContent:title}));if(!l.length)v.append(empty('אין עדיין פרטים.'));l.forEach(r=>v.append(moveCard(r)))}
 v.append(add('move','מעבר'),el('h2',{textContent:'מסמכים של היעד'}),el('div',{className:'card'},attach(s)));
}
function calendar(v){
 const stops=shown('stop','from'),moves=shown('move','date'),t=today();
 if(!month){const n=stops.find(s=>(s.data.to||'9')>=t);month=(n?.data.from||(t>CONFIG.start?t:CONFIG.start)).slice(0,7)}
 const shift=n=>{const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);month=d.toISOString().slice(0,7);pick=null;render()};
 const first=month+'-01',pad=new Date(first+'T00:00:00Z').getUTCDay();
 const grid=el('div',{className:'cal'},...['א','ב','ג','ד','ה','ו','ש'].map(x=>el('div',{className:'mut',textContent:x})),...Array.from({length:pad},()=>el('div')));
 for(let d=first;d.startsWith(month);d=addDays(d,1)){
  const here=stops.filter(s=>s.data.from<=d&&d<=(s.data.to||s.data.from));
  const cell=el('button',{className:(d===pick?'sel ':'')+(d===t?'now':''),ariaLabel:day(d),onclick:()=>{pick=d;render()}},el('b',{textContent:Number(d.slice(8))}),
   el('span',{className:'ic',textContent:moves.filter(m=>m.data.date===d).map(m=>MOVE[m.data.type]).join('').slice(0,4)}),
   el('span',{className:'bands'},...here.map(s=>{const i=el('i',{className:'c'+stops.indexOf(s)%4+(firm(s)?'':' idea')});return i})));
  grid.append(cell);
 }
 const name=new Date(first+'T00:00:00Z').toLocaleDateString('he-IL',{month:'long',year:'numeric',timeZone:'UTC'});
 v.append(el('div',{className:'card'},el('div',{className:'row'},el('button',{textContent:'›',ariaLabel:'חודש קודם',onclick:()=>shift(-1)}),el('strong',{textContent:name}),el('button',{textContent:'‹',ariaLabel:'חודש הבא',onclick:()=>shift(1)})),grid));
 if(pick){
  v.append(el('h2',{textContent:day(pick)}));
  const here=stops.filter(s=>s.data.from<=pick&&pick<=(s.data.to||s.data.from)),mv=moves.filter(m=>m.data.date===pick||m.data.arrDate===pick);
  if(!here.length&&!mv.length)v.append(empty('אין תוכניות ליום הזה.'));
  here.forEach(s=>{v.append(stopCard(s));staysOf(s).filter(r=>r.data.from<=pick&&pick<r.data.to).forEach(r=>v.append(stayCard(r)))});
  mv.forEach(r=>v.append(moveCard(r)));
 }else{
  const inMonth=stops.filter(s=>s.data.from?.slice(0,7)<=month&&(s.data.to||s.data.from)?.slice(0,7)>=month);
  v.append(el('h2',{textContent:'היעדים בחודש הזה'}));if(!inMonth.length)v.append(empty('אין יעדים בחודש הזה.'));inMonth.forEach(s=>v.append(stopCard(s)));
 }
}
function schedule(v){
 const items=[...shown('move','date').map(r=>({d:r.data.date,o:0,n:moveCard(r)})),...shown('stop','from').map(s=>({d:s.data.from,o:1,n:stopCard(s)}))].sort((a,b)=>String(a.d||'9').localeCompare(String(b.d||'9'))||a.o-b.o);
 if(!items.length)v.append(empty('הלוח ריק. הוסיפו יעד או מעבר.'));
 let last;for(const x of items){if(x.d!==last){v.append(el('h2',{textContent:x.d?day(x.d):'בלי תאריך'}));last=x.d}v.append(x.n)}
}
function routePage(v){
 const s=stopId&&rows.find(r=>r.id===stopId&&r.kind==='stop');
 if(s)return stopPage(v,s);
 stopId=null;
 v.append(...head('ONE TRIP. ENDLESS POSSIBILITIES','הדרך שלנו','סוגרים יעד, והכל מסתדר בלוח.'),el('div',{className:'row'},add('stop','יעד'),add('move','מעבר')),
  el('div',{className:'chips'},...[['cal','לוח שנה'],['list','לוח זמנים'],['info','מידע']].map(([k,t])=>el('button',{textContent:t,ariaPressed:String(k===routeView),onclick:()=>{routeView=k;render()}}))));
 if(routeView!=='info')v.append(el('label',{className:'row',style:'justify-content:flex-start;color:var(--ink)'},el('input',{type:'checkbox',checked:onlyMine,onchange:e=>{onlyMine=e.target.checked;pick=null;render()}}),'רק המסלול שלי'));
 if(routeView==='cal')calendar(v);else if(routeView==='list')schedule(v);else info(v);
 const ids=new Set(rows.filter(r=>r.kind==='stop').map(r=>r.id)),lost=all('stay','from').filter(r=>!ids.has(r.data.stop));
 if(lost.length){v.append(el('h2',{textContent:'לינות בלי יעד'}));lost.forEach(r=>v.append(stayCard(r)))}
}

const VIEWS={
 money(v){v.append(...head('YOUR MONEY','הכסף שלי','רק אתם רואים את זה באפליקציה.'),el('div',{className:'chips'},...Object.entries(MONEYTABS).map(([k,t])=>el('button',{textContent:t,ariaPressed:String(k===money),onclick:()=>{money=k;render()}}))));MONEYVIEW[money](v)},
 home(v){const d=Math.round((new Date(CONFIG.start||'2027-01-15')-new Date(today()))/864e5),stops=all('stop','from').filter(inMe),next=stops.find(s=>(s.data.to||s.data.from||'9')>=today());
  v.append(...head('YOUR NEXT GREAT STORY',`היי ${nameOf(me.id)}, ההרפתקה מתקרבת ✌️`,'כל התוכניות וכל הרגעים, במקום אחד.'));
  const hero=el('div',{className:'hero'});hero.innerHTML=SCENE;
  if(CONFIG.photo){hero.firstChild.remove();hero.style.backgroundImage=`linear-gradient(#0002,#0007),url("${CONFIG.photo}")`}
  hero.append(el('div',{textContent:'חברים. חופש. דרום אמריקה.'}),el('div',{className:'big'},'עוד רגע,',el('br'),'אנחנו שם.'),el('div',{textContent:next?'📍 '+next.data.place:''}),el('button',{textContent:'למסלול שלנו ↖',onclick:()=>go('route')}),
   el('div',{className:'count row'},el('span',{className:'mut',textContent:d>0?'סופרים לאחור · ימים עד הטיסה':'אנחנו בטיול · יום'}),el('b',{textContent:d>0?d:1-d})));
  v.append(hero,el('div',{className:'card row'},el('div',{style:'display:flex;gap:2px'},...people.map(p=>avatar(p.id))),el('button',{textContent:people.length+' חברים, טיול אחד ↖',onclick:()=>go('group')})));
  v.append(el('h2',{textContent:'פחות סידורים, יותר חוויות'}),el('div',{className:'tiles'},...[['money','c0','הוצאה שלי',()=>{money='myexp';go('money')}],['route','c3','מסלול',()=>go('route')],['list','c2','משימות',()=>go('list')],['group','c1','הקבוצה',()=>go('group')]].map(([i,c,t,f])=>el('button',{onclick:f},el('i',{className:c},icon(i)),t))));
  v.append(el('h2',{textContent:'הדרך שלנו'}),next?stopCard(next):empty('עוד אין יעדים. הוסיפו בלשונית המסלול.'));
  v.append(el('h2',{textContent:'לפני שיוצאים לדרך'}),progress());
  v.append(el('div',{className:'card dark'},el('h2',{textContent:'אוספים רגעים. לא רק יעדים.'}),el('div',{className:'mut',textContent:'הטיול הזה הוא הסיפור שלנו.'})))},
 route(v){routePage(v)},
 mine(v){v.append(...head('JUST FOR YOU','האזור שלי','רק אתם רואים את זה באפליקציה.'),el('div',{className:'chips'},...Object.entries(SUBS).map(([k,t])=>el('button',{textContent:t,ariaPressed:String(k===sub),onclick:()=>{sub=k;render()}}))));MINE[sub](v);v.append(el('div',{className:'row',style:'margin-top:24px'},el('button',{textContent:'מילוי השאלון שוב',onclick:()=>{step=0;answers={};render()}}),el('button',{textContent:'⬇ גיבוי הנתונים',onclick:backup})))},
 list(v){v.append(...head('READY, SET, GO','משימות','מי עושה מה לפני שיוצאים.'),add('item','משימה'),progress(),el('div',{className:'chips'},...['הכל','לפני הטיסה','אריזה','קניות'].map(t=>el('button',{textContent:t,ariaPressed:String(t===filter),onclick:()=>{filter=t;render()}}))));
  const l=all('item','type').filter(r=>filter==='הכל'||r.data.type===filter);if(!l.length)v.append(empty('אין כאן משימות.'));l.forEach(r=>v.append(taskCard(r)))},
 group(v){v.append(...head('BETTER TOGETHER','האנשים שעושים את הטיול','אינסוף סיפורים. צוות אחד.'),el('div',{className:'grid'},...people.map(p=>el('div',{className:'card'},avatar(p.id),el('h2',{textContent:p.username})))));
  v.append(el('h2',{textContent:'מה חדש אצלנו?'}),add('post','עדכון'));[...rows.filter(r=>r.kind==='post')].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))).forEach(r=>v.append(card(r,nameOf(r.owner),'',el('div',{textContent:r.data.text}))))}
};
function render(){
 const v=$('view');if(!(me&&loaded&&step!==null&&v.dataset.step===String(step)))v.textContent='';$('nav').hidden=$('out').hidden=!me;
 if(!me)return loginView(v);
 if(!loaded){v.append(empty('טוען…'));return}
 if(step!==null){$('nav').hidden=true;wizard(v);return}
 delete v.dataset.step;
 VIEWS[tab](v);
 $('nav').replaceChildren(...Object.entries(TABS).map(([k,t])=>el('button',{ariaCurrent:k===tab?'page':'false',onclick:()=>go(k)},icon(k),t)));
}
let signup=false;
function loginView(v){
 const u=el('input',{required:true,autocomplete:'username',autocapitalize:'none',pattern:'[A-Za-z0-9._\\-]{2,20}'}),p=el('input',{type:'password',required:true,minLength:signup?8:1,autocomplete:signup?'new-password':'current-password'}),code=el('input',{required:true,autocapitalize:'none',autocomplete:'off'});
 v.append(el('h1',{textContent:signup?'הרשמה':'כניסה'}),el('form',{className:'card',onsubmit:async e=>{e.preventDefault();status('רגע…');
  const email=u.value.trim().toLowerCase()+DOMAIN;
  const {data,error}=signup?await sb.auth.signUp({email,password:p.value,options:{data:{invite:code.value.trim()}}}):await sb.auth.signInWithPassword({email,password:p.value});
  if(!error&&(!signup||data.session)){status('');return}
  status(!signup?'הכניסה נכשלה. בדקו שם משתמש, סיסמה וחיבור לאינטרנט.':/already/i.test(error?.message)?'שם המשתמש תפוס.':/password/i.test(error?.message)?'הסיסמה חלשה מדי. נסו ארוכה יותר, עם אותיות ומספרים.':'ההרשמה נכשלה. בדקו את קוד ההזמנה והחיבור.')}},
  el('label',{},'שם משתמש (באנגלית)',u),el('label',{},signup?'סיסמה (לפחות 8 תווים)':'סיסמה',p),signup&&el('label',{},'קוד הזמנה של הקבוצה',code),el('button',{className:'p',textContent:signup?'יצירת משתמש':'כניסה'})),
  el('button',{textContent:signup?'יש לי כבר משתמש':'משתמש חדש? הרשמה',onclick:()=>{signup=!signup;status('');render()}}));
}
const cacheKey=()=>'trip-cache-'+me.id;
async function load(){
 const user=me.id;
 const [a,b]=await Promise.all([sb.from('profiles').select('*').order('username'),sb.from('records').select('*').limit(5000)]);
 if(me?.id!==user)return;
 if(a.error||b.error){offline=true;try{const c=JSON.parse(localStorage.getItem(cacheKey()));if(c){people=c.people;rows=c.rows;loaded=true;status('אין חיבור. מוצג המידע האחרון שנשמר.')}else status('אין חיבור.')}catch{status('אין חיבור.')}}
 else{offline=false;people=a.data;rows=b.data;loaded=true;status('');try{localStorage.setItem(cacheKey(),JSON.stringify({people,rows}))}catch{}syncDocs();if(step===null&&!rows.some(r=>r.kind==='onboard'&&r.owner===me.id)){startWizard();return}}
 render();
}
function main(){
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 if(!window.supabase||(CONFIG.url+CONFIG.key).includes('YOUR-')){status(window.supabase?'צריך למלא את config.js לפי ההוראות.':'אין חיבור. פתחו שוב עם אינטרנט.');return}
 sb=window.supabase.createClient(CONFIG.url,CONFIG.key);loadRates();
 $('form').onsubmit=save;
 $('out').onclick=async()=>{try{localStorage.removeItem(cacheKey())}catch{}try{await caches.delete(DOCS)}catch{}await sb.auth.signOut({scope:'local'})};
 sb.auth.onAuthStateChange((_,s)=>setTimeout(()=>{const u=s?.user||null;if(u?.id===me?.id&&(loaded||!u)){if(!u)render();return}
  me=u;loaded=false;step=null;rows=[];people=[];$('dlg').close();render();if(me)load()},0));
 addEventListener('online',()=>me&&load());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&me&&!$('dlg').open)load()});
}
main();
