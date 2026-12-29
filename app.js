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
const CATS=[['אוכל','🍽️'],['לינה','🛏️'],['תחבורה','🚌'],['אטרקציות','🎟️'],['בילויים','🍻'],['קניות','🛍️'],['אחר','➕']];
const KINDS={
 gear:{shared:false,title:'פריט ציוד',f:()=>[['text','מה','text',1],['gcat','קטגוריה',gearCats().map(c=>c[0])],['note','הערות','area']]},
 mytask:{shared:false,title:'משימה אישית',f:()=>[['text','מה','text',1],['date','עד מתי','date'],['note','הערות','area']]},
 budget:{shared:false,title:'תקציב הטיול',f:()=>[['total','תקציב כולל בש"ח','number',1],['reserve','רזרבה שלא נוגעים בה (ש"ח)','number'],['from','מתאריך','date',1],['to','עד תאריך','date',1]]},
 vax:{shared:false,title:'חיסון',f:()=>[['text','חיסון','text',1],['date','תאריך (בוצע או מתוכנן)','date'],['note','הערות','area']]},
 wish:{shared:false,title:'מקום שאני רוצה לראות',f:()=>[['text','מקום','text',1],['country','מדינה',Object.keys(COST)],['note','הערות','area']]},
 sos:{shared:false,title:'פרט לחירום',f:()=>[['text','מה (איש קשר, ביטוח, אלרגיה, סוג דם)','text',1],['note','הפרטים','area',1]]},
 diary:{shared:false,title:'דף ביומן',f:()=>[['date','תאריך','date',1],['text','כותרת','text',1],['note','מה קרה היום','area']]},
 cash:{shared:false,title:'כסף שיש לי',f:()=>[['what','איפה (מזומן, כרטיס, חיסכון)','text',1],...MONEY]},
 myexp:{shared:false,title:'הוצאה אישית',f:()=>[['what','על מה','text',1],['cat','קטגוריה',CATS.map(c=>c[0])],['type','סוג',['יומיומית','חד-פעמית (טיסה, ציוד)']],...MONEY]},
 stop:{shared:true,title:'תחנה',f:()=>[['place','מקום','text',1],['country','מדינה',['ארגנטינה','ברזיל','פרו','אקוודור','בוליביה','צ\'ילה','קולומביה','גלפגוס','אחר']],['from','מתאריך','date'],['to','עד תאריך','date'],['status','מצב',['סגור','רעיון']],['who','מי משתתף','multi'],['note','הערות','area']]},
 stay:{shared:true,title:'לינה',f:()=>[['name','שם המקום','text',1],['type','סוג',['הוסטל','דירה','מלון','אחר']],['from','צ\'ק-אין','date',1],['to','צ\'ק-אאוט','date',1],['address','כתובת','text'],['code','מספר הזמנה','text'],['link','קישור (https)','text'],['note','הערות (קוד לדלת, שעות, מחיר)','area']]},
 move:{shared:true,title:'מעבר',f:()=>[['type','סוג',Object.keys(MOVE)],['who','מי משתתף','multi'],['fromPlace','מאיפה','place',1],['toPlace','לאן','place',1],['date','תאריך יציאה','date',1],['time','שעת יציאה','time'],['arrDate','תאריך הגעה (אם שונה)','date'],['arrTime','שעת הגעה','time'],['company','חברה ומספר טיסה/קו','text'],['code','אסמכתה','text'],['station','שדה תעופה / תחנה','text'],['link','קישור (https)','text'],['note','הערות','area']]},
 item:{shared:true,title:'משימה',f:()=>[['text','מה','text',1],['type','סוג',['לפני הטיסה','אריזה','קניות']],['who','אחראי',people.map(p=>[p.id,p.username])],['note','הערות','area']]},
 post:{shared:true,title:'עדכון לחברים',f:()=>[['text','מה חדש?','area',1]]}
};

// הוצאות נשמרות קודם בטלפון ועולות לשרת כשיש קליטה.
const qKey=()=>'tm-queue-'+me.id;
const getQ=()=>{try{return JSON.parse(localStorage.getItem(qKey()))||[]}catch{return []}};
const setQ=q=>localStorage.setItem(qKey(),JSON.stringify(q));
const queued=id=>getQ().some(x=>x.id===id);
const withQ=list=>[...list,...getQ().filter(x=>!list.some(r=>r.id===x.id))];
const newId=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
function addExpense(data){
 const rec={id:newId(),kind:'myexp',shared:false,owner:me.id,data};
 try{setQ([...getQ(),rec])}catch{return false}
 rows=withQ(rows);render();flush();return true;
}
let flushing=false;
async function flush(){
 if(flushing||!me)return;flushing=true;let sent=0;const user=me.id;
 try{for(const item of getQ()){
  const {error}=await sb.from('records').insert(item);
  if(me?.id!==user)break;
  if(error&&error.code!=='23505')break;
  setQ(getQ().filter(x=>x.id!==item.id));sent++}}catch{}
 flushing=false;if(sent)load();
}
const storedUser=()=>{try{return JSON.parse(localStorage.getItem('sb-'+new URL(CONFIG.url).hostname.split('.')[0]+'-auth-token'))?.user||null}catch{return null}};
const timeout=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);
function edit(kind,rec){
 if(offline&&!(kind==='myexp'&&(!rec||queued(rec.id)))){status('אין חיבור, אפשר רק לצפות.');return}
 editing={kind,id:rec?.id};const v=rec?.data||{},f=$('form');f.textContent='';f.append(el('h2',{textContent:KINDS[kind].title}));
 for(const [k,label,type='text',req] of KINDS[kind].f()){
  if(type==='multi'){const box=el('div',{},el('div',{className:'mut',textContent:label}));
   for(const x of people)box.append(el('label',{className:'row',style:'justify-content:flex-start'},el('input',{type:'checkbox',name:'who',value:x.id,checked:!v.who||v.who.includes(x.id)}),x.username));f.append(box);continue}
  let i;
  if(Array.isArray(type))i=el('select',{},...type.map(o=>Array.isArray(o)?el('option',{value:o[0],textContent:o[1]}):el('option',{value:o,textContent:o})));
  else if(type==='place'){i=el('input',{type:'text'});i.setAttribute('list','places');if(!$('places'))f.append(el('datalist',{id:'places'},...all('stop','from').map(x=>el('option',{value:x.data.place}))))}
  else if(type==='area')i=el('textarea',{rows:3});else i=el('input',{type,step:'any'});
  i.name=k;i.required=!!req;
  if(v[k]!=null)i.value=v[k];else if(k==='cat')i.value='אחר';else if(k==='date'&&(kind==='myexp'||kind==='diary'))i.value=today();else if(kind==='budget'&&k==='from')i.value=CONFIG.start||today();else if(kind==='budget'&&k==='to')i.value=addDays(CONFIG.start||today(),182);else if(k==='who')i.value=me.id;
  const here=kind==='stay'&&stopId&&rows.find(r=>r.id===stopId);if(here&&v[k]==null&&(k==='from'||k==='to'))i.value=here.data[k]||'';
  f.append(el('label',{},label,i))}
 const err=el('div',{className:'mut',id:'err'});
 const bar=el('div',{className:'row'},el('button',{className:'p',textContent:'שמירה'}),el('button',{type:'button',textContent:'ביטול',onclick:()=>$('dlg').close()}));
 if(rec){let sure=false;bar.append(el('button',{type:'button',textContent:'מחיקה',onclick:async e=>{if(!sure){sure=true;e.target.textContent='בטוח? לחצו שוב';return}
  if(queued(rec.id)){setQ(getQ().filter(x=>x.id!==rec.id));rows=rows.filter(r=>r.id!==rec.id);$('dlg').close();render();return}
  const {error}=await sb.from('records').delete().eq('id',rec.id);if(error){err.textContent='המחיקה נכשלה.';return}$('dlg').close();load()}}))}
 f.append(err,bar);$('dlg').showModal();
}
async function save(e){
 e.preventDefault();const {kind,id}=editing,fd=new FormData(e.target),data=Object.fromEntries(fd);
 if(['cash','myexp'].includes(kind)){data.amount=Number(data.amount);const old=rows.find(r=>r.id===id)?.data,kept=old&&old.cur===data.cur&&old.amount>0&&old.ils/old.amount;
  const rate=data.cur==='ILS'?1:Number(data.rate)||kept||rates[data.cur];
  if(!(data.amount>0)||!(rate>0)){$('err').textContent='צריך סכום חיובי, ולמטבע זר גם שער המרה.';return}data.ils=data.amount*rate}
 if(kind==='stay'){data.stop=rows.find(r=>r.id===id)?.data.stop||stopId;if(data.to<=data.from){$('err').textContent='הצ\'ק-אאוט צריך להיות אחרי הצ\'ק-אין.';return}}
 if(kind==='stop'&&data.from&&data.to&&data.to<data.from){$('err').textContent='תאריך הסיום לפני ההתחלה.';return}
 if(kind==='stop'||kind==='move'){const w=fd.getAll('who');if(!w.length){$('err').textContent='בחרו לפחות משתתף אחד.';return}if(w.length<people.length)data.who=w;else delete data.who}
 if(kind==='budget'){data.total=Number(data.total);data.reserve=Number(data.reserve)||0;if(!(data.total>data.reserve)||data.to<data.from){$('err').textContent='בדקו את הסכומים והתאריכים.';return}}
 if(['gear','item','mytask','vax','wish'].includes(kind)){const old=rows.find(r=>r.id===id);if(old)data.done=old.data.done}
 if(kind==='myexp'&&!id){if(!addExpense(data)){$('err').textContent='אין מקום לשמור בטלפון.';return}$('dlg').close();budgetAlert(data);return}
 if(id&&queued(id)){setQ(getQ().map(x=>x.id===id?{...x,data}:x));rows=rows.map(r=>r.id===id?{...r,data}:r);$('dlg').close();render();flush();return}
 const q=id?sb.from('records').update({data}).eq('id',id):sb.from('records').insert({kind,data,shared:KINDS[kind].shared,owner:me.id});
 const {error}=await q;if(error){$('err').textContent='השמירה נכשלה. בדקו את החיבור.';return}$('dlg').close();await load();if(kind==='myexp')budgetAlert(data);
}

const add=(kind,t)=>el('button',{className:'p',textContent:'+ '+t,onclick:()=>edit(kind)});
const empty=t=>el('div',{className:'card mut',textContent:t});
function card(r,title,line,extra){return el('div',{className:'card'},el('div',{className:'row'},el('div',{},el('strong',{textContent:title}),el('div',{className:'mut',textContent:line||''})),el('button',{textContent:'עריכה',onclick:()=>edit(r.kind,r)})),extra)}
function check(r){return el('label',{className:'ck'},el('input',{type:'checkbox',checked:!!r.data.done,disabled:offline,onchange:async e=>{const {error}=await sb.from('records').update({data:{...r.data,done:e.target.checked}}).eq('id',r.id);if(error)status('השמירה נכשלה.');load()}}),'בוצע')}
const SUBS={mytask:'משימות',gear:'ציוד',vax:'חיסונים',wish:'לראות',docs:'מסמכים שלי',sdocs:'מסמכים משותפים',sos:'חירום',diary:'יומן'};
const GEAR_CATS=[['ביגוד וציוד לטיולים','🥾'],['ביגוד כללי','👕'],['נעליים','👟'],['תיקים ואביזרים','🎒'],['כלי רחצה וטיפוח','🧴'],['תרופות ועזרה ראשונה','💊'],['ציוד טיסה וכללי','✈️'],['אקססוריז','💍']];
const GEAR_GUESS={'תרמיל':'תיקים ואביזרים','מנעול קטן':'תיקים ואביזרים','שק שינה':'ביגוד וציוד לטיולים','מעיל גשם':'ביגוד וציוד לטיולים','פנס ראש':'ביגוד וציוד לטיולים','נעלי הליכה':'נעליים','מתאם חשמל':'ציוד טיסה וכללי','ערכת עזרה ראשונה':'תרופות ועזרה ראשונה'};
const OTHER='ללא קטגוריה';
const gearCats=()=>[...GEAR_CATS,...mine('gearcat').map(r=>[r.data.name,'📦',r.id]),[OTHER,'❔']];
const gearCatOf=r=>{const c=r.data.gcat||GEAR_GUESS[r.data.text];return gearCats().some(x=>x[0]===c)?c:OTHER};
const openCats=new Set;let focusCat=null;
async function gearDone(r,done){
 const old=r.data;r.data={...old,done};render();
 const {error}=await sb.from('records').update({data:r.data}).eq('id',r.id);
 if(error){r.data=old;render();status('השמירה נכשלה.')}
}
function gearView(v){
 const l=mine('gear'),packed=l.filter(r=>r.data.done).length;
 if(l.length){const bar=el('span');bar.style.width=packed/l.length*100+'%';v.append(el('div',{className:'card'},el('strong',{textContent:`ארוז ${packed} מתוך ${l.length}`}),el('div',{className:'bar'},bar)))}
 for(const [name,emoji,catId] of gearCats()){
  const items=l.filter(r=>gearCatOf(r)===name),open=openCats.has(name);
  if(name===OTHER&&!items.length)continue;
  const box=el('div',{className:'card gcat'},el('button',{className:'ghead',ariaExpanded:String(open),onclick:()=>{open?openCats.delete(name):openCats.add(name);render()}},
   el('span',{className:'gem',textContent:emoji}),el('span',{className:'gname'},el('strong',{textContent:name}),el('small',{textContent:items.length?`${items.filter(r=>r.data.done).length} מתוך ${items.length} ארוזים`:'אין פריטים'})),el('span',{className:'mut',textContent:open?'▲':'▼'})));
  if(open){
   for(const r of items){const ck=el('input',{type:'checkbox',checked:!!r.data.done,disabled:offline,onchange:e=>gearDone(r,e.target.checked)});
    box.append(el('div',{className:'gitem'+(r.data.done?' done':'')},el('label',{},ck,el('span',{},el('strong',{textContent:r.data.text}),el('small',{textContent:r.data.note||''}))),el('button',{textContent:'עריכה',onclick:()=>edit('gear',{...r,data:{...r.data,gcat:name}})})))}
   if(name!==OTHER&&!offline){const input=el('input',{type:'text',placeholder:'פריט חדש',enterKeyHint:'done'});
    box.append(el('form',{className:'gadd',onsubmit:async e=>{e.preventDefault();const text=input.value.trim();if(!text)return;input.value='';
     const {error}=await sb.from('records').insert({kind:'gear',shared:false,owner:me.id,data:{text,gcat:name}});
     if(error){input.value=text;status('השמירה נכשלה.');return}focusCat=name;await load()}},input,el('button',{className:'p',textContent:'הוספה'})));
    if(focusCat===name){focusCat=null;setTimeout(()=>input.focus(),0)}}
   if(catId&&!offline)box.append(el('button',{className:'gdel',textContent:'מחיקת הקטגוריה',onclick:async()=>{
    if(!confirm('למחוק את הקטגוריה "'+name+'"?'+(items.length?' הפריטים יעברו ל"'+OTHER+'".':'')))return;
    const {error}=await sb.from('records').delete().eq('id',catId);if(error)status('המחיקה נכשלה.');openCats.delete(name);load()}}));
  }
  v.append(box);
 }
 if(!offline)v.append(el('button',{className:'p wide',textContent:'+ קטגוריה חדשה',onclick:async()=>{
  const name=(prompt('שם הקטגוריה:')||'').trim().slice(0,40);if(!name)return;
  if(gearCats().some(c=>c[0]===name)){status('כבר יש קטגוריה בשם הזה.');return}
  const {error}=await sb.from('records').insert({kind:'gearcat',shared:false,owner:me.id,data:{name}});
  if(error){status('השמירה נכשלה.');return}openCats.add(name);await load()}}));
}
const MINE={
 gear(v){gearView(v)},
 vax(v){v.append(el('p',{className:'mut',textContent:'אילו חיסונים צריך קובעים במרפאת מטיילים. כאן רק עוקבים.'}),add('vax','חיסון'));const l=mine('vax');if(!l.length)v.append(empty('אין עדיין חיסונים ברשימה.'));l.forEach(r=>v.append(card(r,r.data.text,[day(r.data.date),r.data.note].filter(Boolean).join(' · '),check(r))))},
 wish(v){v.append(add('wish','מקום'));const l=all('wish','country').filter(r=>r.owner===me.id);if(!l.length)v.append(empty('איפה אתם חולמים להיות?'));l.forEach(r=>v.append(card(r,r.data.text,[r.data.country,r.data.note].filter(Boolean).join(' · '),check(r))))},
 docs(v){docsView(v,false)},
 sdocs(v){docsView(v,true)},
 mytask(v){v.append(add('mytask','משימה'));const l=all('mytask','date').filter(r=>r.owner===me.id);if(!l.length)v.append(empty('אין לך משימות אישיות.'));l.forEach(r=>v.append(card(r,r.data.text,[r.data.date&&'עד '+day(r.data.date),r.data.note].filter(Boolean).join(' · '),check(r))))},
 sos(v){v.append(add('sos','פרט לחירום'));const l=mine('sos');if(!l.length)v.append(empty('כדאי להוסיף: איש קשר בארץ, חברת ביטוח ומספר מוקד, אלרגיות ותרופות.'));l.forEach(r=>v.append(card(r,r.data.text,'',el('div',{textContent:r.data.note}))))},
 diary(v){v.append(add('diary','דף ביומן'));const l=mine('diary').reverse();if(!l.length)v.append(empty('היומן מחכה ליום הראשון.'));l.forEach(r=>v.append(card(r,r.data.text,day(r.data.date),el('div',{textContent:r.data.note||''}))))}
};

const ICON={more:'M4 7h16M4 12h16M4 17h16',next:'M15 5l-7 7 7 7',prev:'M9 5l7 7-7 7',plus:'M12 5v14M5 12h14',map:'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',sos:'M12 3 2 20h20zM12 10v4M12 17v.5',here:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM16 8l-2.5 5.5L8 16l2.5-5.5z',fx:'M4 8h15l-4-4M20 16H5l4 4',info:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v6M12 7v.5',bag:'M5 8h14v13H5zM9 8V5a3 3 0 0 1 6 0v3',doc:'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h6',book:'M4 4h6a2 2 0 0 1 2 2v14a3 3 0 0 0-3-2H4zM20 4h-6a2 2 0 0 0-2 2v14a3 3 0 0 1 3-2h5z',heart:'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z',shield:'M12 2l8 3v6c0 6-4 9-8 11-4-2-8-5-8-11V5zM9 12l2 2 4-4',bell:'M6 17V10a6 6 0 0 1 12 0v7l2 2H4zM10 22h4',down:'M12 3v13M6 11l6 6 6-6M4 21h16',form:'M5 4h14v17H5zM9 2h6v4H9zM9 12h6M9 16h4',out:'M10 4H4v16h6M16 8l4 4-4 4M20 12H9',money:'M12 2v20M17 6H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6',home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',route:'M12 21s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',mine:'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4zM4 7V5l12-2v4M16 13h2',list:'M2 12l5 5L18 6M12 16l1 1L23 7',group:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 7M18 15c3 1 4 3 4 6'};
function icon(k){const n='http://www.w3.org/2000/svg',s=document.createElementNS(n,'svg'),p=document.createElementNS(n,'path');for(const [a,v] of Object.entries({width:22,height:22,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linejoin':'round'}))s.setAttribute(a,v);p.setAttribute('d',ICON[k]);s.append(p);return s}
const avatar=id=>el('span',{className:'av c'+Math.max(0,people.findIndex(p=>p.id===id))%4,textContent:nameOf(id).slice(0,2)});
const go=t=>{stopId=null;hereStop=null;pick=null;tab=t;render();scrollTo(0,0)};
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
const MONEYTABS={budget:'תקציב',myexp:'הוצאות',stats:'סיכומים',cash:'הכסף שלי',fx:'המרה'};
const stopOn=d=>[...all('stop','from').filter(inMe)].reverse().find(s=>s.data.from&&s.data.from<=d&&d<=(s.data.to||s.data.from));
const daily=r=>r.data.type!=='חד-פעמית (טיסה, ציוד)';
function quick(){
 editing=null;const f=$('form');f.textContent='';let cat='אוכל',busy=false;
 let cur;try{cur=localStorage.getItem('trip-cur')}catch{}
 const here=stopOn(today());cur=here?(COST[here.data.country]||COST['אחר'])[1]:cur||'ILS';
 const amount=el('input',{type:'number',step:'any',min:'0',inputMode:'decimal',required:true,placeholder:'0',style:'font-size:34px;font-weight:800;text-align:center'});
 const sel=el('select',{},...CUR.map(c=>el('option',{value:c,textContent:c})));sel.value=cur;
 const what=el('input',{type:'text',placeholder:'לא חובה'}),conv=el('div',{className:'mut',style:'text-align:center;min-height:21px'}),err=el('div',{className:'mut'});
 const calc=()=>{const r=sel.value==='ILS'?1:rates[sel.value];conv.textContent=sel.value==='ILS'?'':!r?'אין שער כרגע':amount.value?'≈ '+nis(amount.value*r):''};amount.oninput=calc;sel.onchange=calc;
 const chips=el('div',{className:'chips'},...CATS.map(([c,i])=>el('button',{type:'button',textContent:i+' '+c,ariaPressed:String(c===cat),onclick:e=>{cat=c;for(const b of chips.children)b.ariaPressed=String(b===e.currentTarget)}})));
 const ok=el('button',{type:'button',className:'p',textContent:'שמירה',onclick:async()=>{
  const n=Number(amount.value),rate=sel.value==='ILS'?1:rates[sel.value];
  if(!(n>0)){err.textContent='צריך להקליד סכום.';return}
  if(!(rate>0)){err.textContent='אין שער למטבע הזה. בחרו ILS או הוסיפו מלשונית ההוצאות.';return}
  if(busy)return;busy=true;
  const data={what:what.value.trim()||cat,cat,type:'יומיומית',amount:n,cur:sel.value,rate:'',ils:n*rate,date:today()};
  if(!addExpense(data)){busy=false;err.textContent='אין מקום לשמור בטלפון.';return}
  try{localStorage.setItem('trip-cur',sel.value)}catch{}$('dlg').close();budgetAlert(data)}});
 amount.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ok.click()}};
 f.append(el('h2',{textContent:'הוצאה מהירה'}),amount,conv,el('label',{},'מטבע',sel),chips,el('label',{},'על מה',what),err,el('div',{className:'row'},ok,el('button',{type:'button',textContent:'ביטול',onclick:()=>$('dlg').close()})));
 $('dlg').showModal();amount.focus();
}
function bars(title,pairs){
 const max=Math.max(...pairs.map(p=>p[1]),1),total=pairs.reduce((s,p)=>s+p[1],0);
 return [el('h2',{textContent:title}),el('div',{className:'card'},...pairs.map(([k,n])=>{const b=el('span');b.style.width=n/max*100+'%';return el('div',{style:'margin:8px 0'},el('div',{className:'row'},el('span',{textContent:k}),el('strong',{textContent:`${nis(n)} · ${total?Math.round(n/total*100):0}%`})),el('div',{className:'bar'},b))}))];
}
function groupSum(l,key){const m=new Map;for(const r of l){const k=key(r);m.set(k,(m.get(k)||0)+r.data.ils)}return [...m].sort((a,b)=>b[1]-a[1])}
function stats(v){
 const l=mine('myexp');if(!l.length){v.append(empty('אחרי ההוצאה הראשונה יופיעו כאן גרפים.'),el('button',{className:'p',textContent:'+ הוצאה מהירה',onclick:quick}));return}
 const t=today(),d=l.filter(r=>daily(r)&&r.data.date&&r.data.date<=t),first=d.map(r=>r.data.date).sort()[0];
 const from=first&&CONFIG.start&&CONFIG.start<=t&&CONFIG.start<first?CONFIG.start:first;
 const days=first?nights(from,t)+1:0,avg=days?sum(d)/days:0,p=plan();
 v.append(el('div',{className:'card dark'},el('div',{className:'mut',textContent:'הוצאתי עד עכשיו'}),el('div',{className:'num',textContent:nis(sum(l))}),el('div',{className:'mut',textContent:days?`ממוצע יומי ${nis(avg)} (בלי טיסות וציוד)`:''})));
 if(p&&t>=p.b.from&&avg>0&&days>=3){const left=p.b.total-p.b.reserve-sum(l),end=left>0?addDays(t,Math.floor(left/avg)):t;
  v.append(el('div',{className:'card',textContent:left<=0?'⚠️ התקציב (בלי הרזרבה) נגמר.':end>=p.b.to?`✅ בקצב הזה התקציב מספיק עד סוף הטיול, ויישארו בערך ${nis(left-avg*nights(t,p.b.to))}.`:`⚠️ בקצב הזה התקציב ייגמר בסביבות ${day(end)}, לפני סוף הטיול (${day(p.b.to)}).`}))}
 const last=Array.from({length:14},(_,i)=>addDays(t,i-13)),vals=last.map(x=>sum(d.filter(r=>r.data.date===x))),target=p?p.day:0,max=Math.max(...vals,target,1);
 v.append(el('h2',{textContent:'14 הימים האחרונים'}),el('div',{className:'card'},el('div',{className:'cols'},...last.map((x,i)=>{const b=el('i',{className:target&&vals[i]>target?'over':''});b.style.height=vals[i]/max*100+'%';return el('div',{title:`${day(x)}: ${nis(vals[i])}`},el('span',{},b),el('small',{textContent:Number(x.slice(8))}))})),el('div',{className:'mut',textContent:target?`אדום: מעל ההמלצה של היום (${nis(target)})`:''})));
 v.append(...bars('לפי קטגוריה',groupSum(l,r=>r.data.cat||'אחר')),...bars('לפי מדינה',groupSum(l,r=>daily(r)?stopOn(r.data.date)?.data.country||'בלי יעד':'טיסות וציוד')));
}
const MONEYVIEW={
 stats,
 budget(v){const p=plan(),old=mine('budget')[0];
  if(!p){v.append(empty(old?'תקופת הטיול בתקציב הסתיימה או לא תקינה.':'הגדירו את תקציב הטיול כדי לקבל המלצה יומית וחודשית.'))}
  else{const r=rates[p.cur];
   v.append(el('div',{className:'card dark'},el('div',{className:'mut',textContent:`מומלץ להוציא ביום · ${p.country||'יעד לא מוגדר'}`}),el('div',{className:'num',textContent:nis(p.day)}),el('div',{textContent:r&&p.cur!=='ILS'?`בערך ${Math.round(p.day/r).toLocaleString('he-IL')} ${p.cur}`:''})));
   const usual=rates.USD?p.usd*rates.USD:0;if(usual&&p.day<usual)v.append(el('div',{className:'card',textContent:`⚠️ תרמילאי מוציא ביעד הזה בערך ${nis(usual)} ביום. לפי התקציב שלכם יהיה צפוף.`}));
   v.append(meter('היום',p.spentToday,p.day),meter(today()<p.b.from?'החודש הראשון בטיול':'החודש',p.monthSpent,p.month),el('div',{className:'card row'},el('span',{textContent:'נשאר לכל הטיול (כולל רזרבה)'}),el('strong',{textContent:nis(p.left)})))}
  v.append(el('button',{className:'p',textContent:old?'עדכון תקציב הטיול':'+ הגדרת תקציב',onclick:()=>edit('budget',old)}))},
 myexp(v){v.append(walletCard(),el('div',{className:'row',style:'justify-content:flex-start'},el('button',{className:'p',textContent:'⚡ הוצאה מהירה',onclick:quick}),el('button',{textContent:'+ הוצאה מפורטת',onclick:()=>edit('myexp')})));const l=mine('myexp').reverse();if(!l.length)v.append(empty('אין עדיין הוצאות.'));else v.append(el('h2',{textContent:'סה"כ '+nis(sum(l))}));
  l.forEach(r=>v.append(card(r,`${r.data.what} · ${nis(r.data.ils)}`,[r.data.cat,`${r.data.amount} ${r.data.cur}`,day(r.data.date)].filter(Boolean).join(' · '))))},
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
}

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
  el('button',{className:'p wide',textContent:'📍 אטרקציות ומשפטים ליעד הזה',onclick:()=>{cityPick=findCity(s.data.place)?.[0]||null;hereStop=s.id;routeView='here';stopId=null;render();scrollTo(0,0)}}),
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
  el('div',{className:'chips'},...[['cal','לוח שנה'],['list','לוח זמנים'],['map','מפה'],['here','כאן ועכשיו'],['sos','🆘 חירום'],['info','מידע']].map(([k,t])=>el('button',{textContent:t,ariaPressed:String(k===routeView),onclick:()=>{routeView=k;render()}}))));
 if(routeView==='cal'||routeView==='list'||routeView==='map')v.append(el('label',{className:'row',style:'justify-content:flex-start;color:var(--ink)'},el('input',{type:'checkbox',checked:onlyMine,onchange:e=>{onlyMine=e.target.checked;pick=null;render()}}),'רק המסלול שלי'));
 if(routeView==='cal')calendar(v);else if(routeView==='list')schedule(v);else if(routeView==='here')hereView(v);else if(routeView==='map')mapView(v);else if(routeView==='sos')sosView(v);else info(v);
 const ids=new Set(rows.filter(r=>r.kind==='stop').map(r=>r.id)),lost=all('stay','from').filter(r=>!ids.has(r.data.stop));
 if(lost.length){v.append(el('h2',{textContent:'לינות בלי יעד'}));lost.forEach(r=>v.append(stayCard(r)))}
}

// ===== כאן ועכשיו: אטרקציות ומשפטים. מובנה בקוד, עובד גם בלי קליטה =====
// [שם, מדינה, כינויים, קו רוחב, קו אורך, [[אטרקציה בעברית, שם לחיפוש, תיאור]]]
const CITIES=[
['בואנוס איירס','ארגנטינה',['buenos aires','בואנוס'],-34.6,-58.38,[['לה בוקה וקמיניטו','Caminito La Boca','רחוב צבעוני וטנגו. ללכת ביום'],['שוק סן טלמו','Feria de San Telmo','הכי שווה ביום ראשון'],['בית הקברות רקולטה','Cementerio de la Recoleta','מאוזוליאומים מרשימים'],['מופע טנגו / מילונגה','Milonga Buenos Aires','ערב ארגנטינאי קלאסי']]],
['אושואיה','ארגנטינה',['ushuaia','אושוואיה'],-54.8,-68.3,[['הפארק הלאומי טיירה דל פואגו','Parque Nacional Tierra del Fuego','טרקים בסוף העולם'],['שייט בתעלת ביגל','Canal Beagle excursion Ushuaia','אריות ים וקורמורנים'],['לגונה אסמרלדה','Laguna Esmeralda','טרק יום קל לאגם טורקיז'],['קרחון מרטיאל','Glaciar Martial','תצפית על העיר']]],
['אל קלפטה','ארגנטינה',['calafate','קלפטה'],-50.34,-72.27,[['קרחון פריטו מורנו','Glaciar Perito Moreno','החובה של פטגוניה'],['הליכה על הקרחון','Perito Moreno ice trekking','עם חברה מורשית, להזמין מראש'],['לגונה נימז','Laguna Nimez','ציפורים ופלמינגו ליד העיר']]],
['אל צ\'אלטן','ארגנטינה',['chalten','צאלטן','צ\'לטן'],-49.33,-72.89,[['לגונה דה לוס טרס','Laguna de los Tres','הטרק המפורסם לפיץ רוי'],['לגונה טורה','Laguna Torre','טרק יום נוח יותר'],['לומה דל פליגה טומבאדו','Loma del Pliegue Tumbado','תצפית פנורמית']]],
['ברילוצ\'ה','ארגנטינה',['bariloche','ברילוצה','ברילוצ׳ה'],-41.13,-71.31,[['סרו קמפנאריו','Cerro Campanario','רכבל ונוף אגמים'],['סירקוויטו צ\'יקו','Circuito Chico Bariloche','מסלול אופניים קלאסי'],['רפוחיו פריי','Refugio Frey','טרק עם לינה בהרים']]],
['מנדוזה','ארגנטינה',['mendoza'],-32.89,-68.84,[['סיור יקבים במאיפו','Maipu bodegas bike tour','יקבים על אופניים'],['תצפית על אקונקגואה','Parque Provincial Aconcagua','ההר הגבוה ביבשת'],['ראפטינג בנהר מנדוזה','Rafting Potrerillos','יום אקסטרים']]],
['מפלי איגואסו','ארגנטינה',['iguazu','iguaçu','איגואסו','foz'],-25.69,-54.44,[['הצד הארגנטינאי','Parque Nacional Iguazu','שבילים קרובים למפלים'],['גרון השטן','Garganta del Diablo','הנקודה העוצמתית ביותר'],['הצד הברזילאי','Parque Nacional do Iguaçu','הנוף הפנורמי']]],
['סלטה','ארגנטינה',['salta','סאלטה'],-24.79,-65.41,[['ההר בשבעת הצבעים','Cerro de los Siete Colores Purmamarca','טיול יום צפונה'],['קפאיאטה','Quebrada de las Conchas Cafayate','קניון אדום ויקבים'],['רכבל סרו סן ברנרדו','Teleferico San Bernardo Salta','תצפית על העיר']]],
['ריו דה ז\'ניירו','ברזיל',['rio','ריו'],-22.91,-43.17,[['הפסל של ישו','Cristo Redentor','עדיף בבוקר ביום בהיר'],['הר הסוכר','Pao de Acucar','שקיעה מהרכבל'],['מדרגות סלרון ולאפה','Escadaria Selaron','אמנות וחיי לילה'],['חופי איפנמה וקופקבנה','Praia de Ipanema','לא להביא דברי ערך לים']]],
['פלוריאנופוליס','ברזיל',['florianopolis','floripa','פלוריפה','פלוריאנופוליס'],-27.6,-48.55,[['לגואה דה קונסיסאו','Lagoa da Conceicao','בסיס המטיילים והמסיבות'],['חוף ז\'ואקינה','Praia da Joaquina','גלישה ודיונות'],['לגוניניה דו לסטה','Lagoinha do Leste','טרק לחוף בתולי'],['קרנבל','Carnaval Florianopolis','לינה להזמין הרבה מראש']]],
['פאראטי','ברזיל',['paraty','פרטי','פאראצ\'י'],-23.22,-44.72,[['העיר העתיקה','Centro Historico de Paraty','סמטאות קולוניאליות'],['שייט בין איים','Passeio de escuna Paraty','יום רחצה'],['טרינדאדה','Trindade Paraty','חופים ובריכה טבעית']]],
['סלבדור','ברזיל',['salvador','סאלוודור'],-12.97,-38.5,[['פלוריניו','Pelourinho','העיר העתיקה ומוזיקה'],['מורו דה סאו פאולו','Morro de Sao Paulo','אי ללא מכוניות'],['מגדלור בארה','Farol da Barra','שקיעה']]],
['סאו פאולו','ברזיל',['sao paulo'],-23.55,-46.63,[['שדרות פאוליסטה','Avenida Paulista','ביום ראשון להולכי רגל'],['סמטת באטמן','Beco do Batman','גרפיטי'],['השוק העירוני','Mercadao Municipal','אוכל מקומי']]],
['לימה','פרו',['lima'],-12.05,-77.04,[['מירפלורס והמלקון','Malecon de Miraflores','טיילת מעל האוקיינוס'],['ברנקו','Barranco Lima','אמנות וברים'],['המרכז ההיסטורי','Plaza de Armas Lima','כיכרות וכנסיות'],['סביצ\'ה','cevicheria Miraflores','המנה הלאומית']]],
['קוסקו','פרו',['cusco','cuzco','קוזקו'],-13.53,-71.97,[['מאצ\'ו פיצ\'ו','Machu Picchu','כרטיסים להזמין מראש'],['הר הצבעים','Vinicunca','גובה רב, קודם להתאקלם'],['לגונה הומנטאי','Laguna Humantay','טרק יום יפהפה'],['העמק הקדוש','Valle Sagrado Pisac Ollantaytambo','חורבות ושווקים']]],
['ארקיפה','פרו',['arequipa','ארקיפה'],-16.41,-71.54,[['קניון קולקה','Canon del Colca','טרק ותצפית קונדורים'],['מנזר סנטה קתלינה','Monasterio de Santa Catalina','עיר בתוך עיר'],['ראפטינג בצ\'ילי','Rafting rio Chili','חצי יום']]],
['הוואראז','פרו',['huaraz','ואראז','הואראס','חוואראס'],-9.53,-77.53,[['לגונה 69','Laguna 69','טרק יום קשה ושווה'],['טרק סנטה קרוז','Santa Cruz trek','כמה ימים בהרים'],['קרחון פסטורורי','Nevado Pastoruri','טיול יום']]],
['איקה / הוואקצ\'ינה','פרו',['ica','huacachina','הואקצינה','וואקצ\'ינה'],-14.09,-75.76,[['באגי וסנדבורד','Huacachina dune buggy','שקיעה בדיונות'],['איי בייסטס','Islas Ballestas Paracas','חיות ים'],['קווי נאסקה','Lineas de Nazca','מטוס קטן או מגדל תצפית']]],
['פונו / טיטיקקה','פרו',['puno','פונו'],-15.84,-70.02,[['האיים הצפים אורוס','Islas Uros','איים מקני סוף'],['האי טאקילה','Isla Taquile','תרבות מקומית'],['סיוסטאני','Sillustani','מגדלי קבורה']]],
['קיטו','אקוודור',['quito'],-0.18,-78.47,[['העיר העתיקה','Centro Historico Quito','מהיפות ביבשת'],['טלפריקו','TeleferiQo Quito','עלייה לגובה ונוף'],['קו המשווה','Mitad del Mundo','תמונה על האמצע'],['לגונה קילוטואה','Laguna Quilotoa','אגם בלוע הר געש']]],
['באניוס','אקוודור',['banos','baños','בניוס'],-1.4,-78.42,[['נדנדת קצה העולם','Casa del Arbol Banos','נדנדה מעל העמק'],['מסלול המפלים','Ruta de las Cascadas Banos','על אופניים'],['פאילון דל דיאבלו','Pailon del Diablo','המפל הגדול'],['ראפטינג וקניונינג','Rafting Banos','בירת האקסטרים']]],
['מונטניטה','אקוודור',['montanita','montañita','מונטנייטה'],-1.83,-80.75,[['גלישה','Montanita surf','שיעורים על החוף'],['פארק לוס פריילס','Playa Los Frailes','חוף שמור'],['אי לה פלטה','Isla de la Plata','טיול יום לחיות בר']]],
['גלפגוס','גלפגוס',['galapagos','santa cruz','isabela','san cristobal','גלאפגוס'],-0.74,-90.31,[['טורטוגה ביי','Tortuga Bay','חוף ואיגואנות, בלי עלות'],['תחנת דארווין','Charles Darwin Research Station','צבי ענק'],['לוס טונלס','Los Tuneles Isabela','שנורקלינג'],['לה לובריה','La Loberia San Cristobal','לשחות ליד אריות ים']]],
['לה פאס','בוליביה',['la paz','לה פז'],-16.5,-68.15,[['דרך המוות באופניים','Death Road bike tour','רק עם חברה אמינה וביטוח אקסטרים'],['רכבל העיר','Mi Teleferico','נוף על כל העיר'],['שוק המכשפות','Mercado de las Brujas','מזכרות ומוזרויות'],['עמק הירח','Valle de la Luna La Paz','נוף סלעים']]],
['אויוני','בוליביה',['uyuni','אוייוני'],-20.46,-66.83,[['מדבר המלח','Salar de Uyuni','טיור של 1–3 ימים'],['בית קברות הרכבות','Cementerio de trenes Uyuni','תחנה קצרה'],['לגונה קולורדה','Laguna Colorada','פלמינגו, קר מאוד בלילה']]],
['סוקרה','בוליביה',['sucre','סוקרה'],-19.03,-65.26,[['העיר הלבנה','Plaza 25 de Mayo Sucre','אווירה רגועה'],['עקבות דינוזאורים','Parque Cretacico Sucre','קיר עקבות ענק'],['שוק טרבוקו','Mercado de Tarabuco','ביום ראשון']]],
['קופקבנה','בוליביה',['copacabana','קופאקבנה'],-16.17,-69.09,[['איסלה דל סול','Isla del Sol','טרק על אי בטיטיקקה'],['סרו קלווריו','Cerro Calvario','שקיעה על האגם']]],
['רורנבקה','בוליביה',['rurrenabaque','רורנאבקה'],-14.44,-67.53,[['טיור פמפס','Pampas tour Rurrenabaque','הרבה חיות'],['טיור ג\'ונגל','Parque Nacional Madidi','לילה ביער הגשם']]],
['סנטיאגו','צ\'ילה',['santiago','סנטיאגו'],-33.45,-70.67,[['סרו סן כריסטובל','Cerro San Cristobal','תצפית על האנדים'],['השוק המרכזי','Mercado Central Santiago','מאכלי ים'],['קחון דל מאיפו','Cajon del Maipo','טיול יום להרים']]],
['ולפראיסו','צ\'ילה',['valparaiso','ואלפראיסו','ולפרייסו'],-33.05,-71.61,[['סרו אלגרה וקונספסיון','Cerro Alegre Valparaiso','גרפיטי וסמטאות'],['המעליות ההיסטוריות','Ascensores de Valparaiso','נסיעה בגבעות'],['ויניה דל מאר','Vina del Mar','יום חוף']]],
['סן פדרו דה אטקמה','צ\'ילה',['atacama','san pedro','אטקמה'],-22.91,-68.2,[['עמק הירח','Valle de la Luna Atacama','שקיעה'],['צפייה בכוכבים','Stargazing tour San Pedro de Atacama','מהשמיים הנקיים בעולם'],['גייזרים אל טאטיו','Geyser del Tatio','יוצאים לפני הזריחה'],['לגונה סחאר','Laguna Cejar','לצוף במי מלח']]],
['פוארטו נטאלס','צ\'ילה',['natales','torres del paine','טורס','נטאלס'],-51.73,-72.51,[['טורס דל פיינה: W','W trek Torres del Paine','מחנות להזמין הרבה מראש'],['תצפית הבסיס למגדלים','Mirador Base Las Torres','טרק יום ארוך'],['מערת המילודון','Cueva del Milodon','טיול קצר']]],
['פוקון','צ\'ילה',['pucon','פוקון'],-39.28,-71.98,[['טיפוס להר הגעש ויאריקה','Volcan Villarrica ascent','עם מדריך, תלוי מצב ההר'],['מעיינות חמים','Termas Geometricas','בתוך היער'],['ראפטינג בטרנקורה','Rafting Trancura','חצי יום']]],
['בוגוטה','קולומביה',['bogota','בוגוטא'],4.71,-74.07,[['לה קנדלריה וגרפיטי טור','La Candelaria graffiti tour','העיר העתיקה'],['מונסראטה','Cerro de Monserrate','תצפית מעל העיר'],['מוזיאון הזהב','Museo del Oro Bogota','מהמרשימים ביבשת']]],
['מדיין','קולומביה',['medellin','מדלין','מדג\'ין'],6.24,-75.58,[['קומונה 13','Comuna 13','אמנות רחוב ומדרגות נעות'],['גואטפה','Guatape Piedra del Penol','טיול יום ומדרגות לנוף'],['פארק ארבי','Parque Arvi','מגיעים ברכבל']]],
['קרטחנה','קולומביה',['cartagena','קרתחנה','קרטג\'נה'],10.39,-75.51,[['העיר המוקפת חומה','Ciudad Amurallada','הכי יפה בערב'],['גטסמני','Getsemani','אוכל רחוב ומוזיקה'],['איי רוסריו','Islas del Rosario','יום בים']]],
['סנטה מרתה','קולומביה',['santa marta','tayrona','טיירונה','מינקה','minca'],11.24,-74.2,[['פארק טיירונה','Parque Tayrona','ג\'ונגל וחופים'],['העיר האבודה','Ciudad Perdida trek','טרק של כמה ימים'],['מינקה','Minca','מפלים וערסלים']]],
['סלנטו','קולומביה',['salento','סאלנטו'],4.64,-75.57,[['עמק קוקורה','Valle de Cocora','דקלי השעווה הענקיים'],['חוות קפה','Finca cafetera Salento','סיור וטעימות']]]
];
const findCity=t=>{t=String(t||'').toLowerCase();return t&&CITIES.find(c=>[c[0],...c[2]].some(a=>a.length<4?t===a.toLowerCase():t.includes(a.toLowerCase())))};
// [עברית, ספרדית, הגייה, פורטוגזית, הגייה]
const PHRASES={
'בסיסי':[['שלום, מה נשמע?','Hola, ¿qué tal?','אוֹלה, קֶה טָאל','Oi, tudo bem?','אוֹי, טוּדוּ בֵּיין'],['תודה רבה','Muchas gracias','מוּצ\'אס גְרָאסְיאס','Muito obrigado','מוּאינְטוּ אוֹבְּרִיגָדוּ'],['בבקשה','Por favor','פּוֹר פָבוֹר','Por favor','פּוֹר פָבוֹר'],['אני לא מבין','No entiendo','נוֹ אֶנְטְיֶינְדוֹ','Não entendo','נָאוּ אֶנְטֶנְדוּ'],['אפשר לאט יותר?','¿Más despacio, por favor?','מָס דֶספָּאסְיוֹ, פּוֹר פָבוֹר','Mais devagar, por favor','מָאִיס דֶוָוגָר, פּוֹר פָבוֹר']],
'לינה':[['יש מיטה פנויה הלילה?','¿Hay una cama libre esta noche?','אַיי אוּנָה קָאמָה לִיבְּרֶה אֶסְטָה נוֹצֶ\'ה','Tem uma cama livre hoje?','טֵיין אוּמָה קָאמָה לִיבְרִי אוֹז\'י'],['כמה עולה לילה?','¿Cuánto cuesta la noche?','קוּאָנְטוֹ קוּאֶסְטָה לָה נוֹצֶ\'ה','Quanto custa a diária?','קוּאָנְטוּ קוּסְטָה אָה דְזִ\'יָארְיָה'],['מה הסיסמה של הוויי-פיי?','¿Cuál es la clave del wifi?','קוּאָל אֶס לָה קְלָאבֶה דֶל וִויפִי','Qual é a senha do wifi?','קוּאָל אֶה אָה סֶנְיָה דוּ וָואיפַיי'],['אפשר להשאיר את התיק?','¿Puedo dejar mi mochila?','פּוּאֶדוֹ דֶחָאר מִי מוֹצִ\'ילָה','Posso deixar minha mochila?','פּוֹסוּ דֵיישָאר מִינְיָה מוֹשִׁילָה']],
'תחבורה':[['איפה תחנת האוטובוס?','¿Dónde está la terminal de buses?','דוֹנְדֶה אֶסְטָה לָה טֶרְמִינָל דֶה בּוּסֶס','Onde fica a rodoviária?','אוֹנְדְזִ\'י פִיקָה אָה הוֹדוֹבְיָארְיָה'],['מתי יוצא האוטובוס ל…?','¿A qué hora sale el bus a…?','אָה קֶה אוֹרָה סָאלֶה אֶל בּוּס אָה','Que horas sai o ônibus para…?','קִי אוֹרָאס סָאִי אוּ אוֹנִיבּוּס פָּארָה'],['תפעיל מונה, בבקשה','Ponga el taxímetro, por favor','פּוֹנְגָה אֶל טָקְסִימֶטְרוֹ, פּוֹר פָבוֹר','Ligue o taxímetro, por favor','לִיגִי אוּ טָקְסִימֶטְרוּ, פּוֹר פָבוֹר'],['לכתובת הזאת, בבקשה','A esta dirección, por favor','אָה אֶסְטָה דִירֶקְסְיוֹן, פּוֹר פָבוֹר','Para este endereço, por favor','פָּארָה אֶסְצִ\'י אֶנְדֶרֶסוּ, פּוֹר פָבוֹר']],
'אוכל':[['חשבון, בבקשה','La cuenta, por favor','לָה קוּאֶנְטָה, פּוֹר פָבוֹר','A conta, por favor','אָה קוֹנְטָה, פּוֹר פָבוֹר'],['בלי בשר','Sin carne','סִין קָארְנֶה','Sem carne','סֵיין קָארְנִי'],['מים בבקבוק','Agua embotellada','אָגוּאָה אֶמְבּוֹטֶיָאדָה','Água mineral','אָגוּאָה מִינֶרָאוּ'],['זה חריף?','¿Es picante?','אֶס פִּיקָאנְטֶה','É apimentado?','אֶה אָפִּימֶנְטָדוּ']],
'כסף':[['כמה זה עולה?','¿Cuánto cuesta?','קוּאָנְטוֹ קוּאֶסְטָה','Quanto custa?','קוּאָנְטוּ קוּסְטָה'],['יקר מדי, יש הנחה?','Es muy caro, ¿hay descuento?','אֶס מוּי קָארוֹ, אַיי דֶסְקוּאֶנְטוֹ','Está caro, tem desconto?','אֶסְטָה קָארוּ, טֵיין דֶסְקוֹנְטוּ'],['אפשר בכרטיס?','¿Puedo pagar con tarjeta?','פּוּאֶדוֹ פָּגָאר קוֹן טָארְחֶטָה','Posso pagar com cartão?','פּוֹסוּ פָּגָאר קוֹן קָרְטָאוּ'],['איפה יש כספומט?','¿Dónde hay un cajero?','דוֹנְדֶה אַיי אוּן קָחֶרוֹ','Onde tem um caixa eletrônico?','אוֹנְדְזִ\'י טֵיין אוּן קָאִישָה אֶלֶטְרוֹנִיקוּ']],
'חירום':[['עזרה!','¡Ayuda!','אָיוּדָה','Socorro!','סוֹקוֹהוּ'],['אני צריך רופא','Necesito un médico','נֶסֶסִיטוֹ אוּן מֶדִיקוֹ','Preciso de um médico','פְּרֶסִיזוּ דְזִ\'י אוּן מֶדְזִ\'יקוּ'],['תקראו למשטרה','Llamen a la policía','יָאמֶן אָה לָה פּוֹלִיסִיָה','Chamem a polícia','שָאמֵיין אָה פּוֹלִיסְיָה'],['יש לי אלרגיה ל…','Tengo alergia a…','טֶנְגוֹ אָלֶרְחְיָה אָה','Tenho alergia a…','טֶנְיוּ אָלֶרְז\'ִיָה אָה'],['גנבו לי את הדרכון','Me robaron el pasaporte','מֶה רוֹבָּארוֹן אֶל פָּסָפּוֹרְטֶה','Roubaram meu passaporte','הוֹבָּארָאוּ מֵאוּ פָּסָפּוֹרְצִ\'י']]
};
let cityPick=null,hereStop=null,phraseCat='בסיסי',gps='';
const maps=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const ext=(href,t)=>el('a',{className:'btn',href,target:'_blank',rel:'noopener',textContent:t});
function speak(text,lang){try{const u=new SpeechSynthesisUtterance(text.replace('…',''));u.lang=lang;u.rate=.85;speechSynthesis.cancel();speechSynthesis.speak(u)}catch{status('ההשמעה לא זמינה בטלפון הזה.')}}
function locate(){
 if(!navigator.geolocation){gps='הטלפון לא מאפשר מיקום.';render();return}
 gps='מאתר…';render();
 navigator.geolocation.getCurrentPosition(p=>{const {latitude:a,longitude:o}=p.coords;
  const km=c=>111*Math.hypot(c[3]-a,(c[4]-o)*Math.cos(a*Math.PI/180));
  const c=[...CITIES].sort((x,y)=>km(x)-km(y))[0];
  if(km(c)<=150){cityPick=c[0];gps=`לפי המיקום: ${c[0]} (כ-${Math.round(km(c))} ק"מ)`}else gps='אין ברשימה יעד קרוב אליכם. השתמשו בכפתורי "לידי" במפות.';
  render()},()=>{gps='לא קיבלתי מיקום. בדקו שאישרתם גישה למיקום, או בחרו יעד ברשימה.';render()},{timeout:10000,maximumAge:600000});
}
function hereView(v){
 const t=today(),stops=all('stop','from').filter(inMe);
 const stop=(hereStop&&stops.find(s=>s.id===hereStop))||stopOn(t)||stops.find(s=>(s.data.to||s.data.from||'9')>=t);
 const city=cityPick?CITIES.find(c=>c[0]===cityPick):findCity(stop?.data.place);
 const name=city?city[0]:stop?.data.place,country=city?city[1]:stop?.data.country;
 const sel=el('select',{onchange:e=>{cityPick=e.target.value||null;hereStop=null;gps='';render()}},el('option',{value:'',textContent:'לפי המסלול שלי'}),...CITIES.map(c=>el('option',{value:c[0],textContent:`${c[1]} · ${c[0]}`})));
 sel.value=cityPick||'';
 v.append(el('div',{className:'card'},el('label',{},'איפה אתם?',sel),el('button',{textContent:'📍 זיהוי לפי המיקום שלי',onclick:locate}),el('div',{className:'mut',textContent:gps})));
 v.append(el('h2',{textContent:'לידי עכשיו'}),el('div',{className:'card'},el('div',{className:'mut',textContent:'נפתח במפות, עם דירוגים ושעות. צריך קליטה.'}),el('div',{style:'display:flex;flex-wrap:wrap;gap:8px;margin-top:8px'},...[['🎟️ אטרקציות','tourist attractions'],['🍽️ אוכל','restaurants'],['🛏️ הוסטלים','hostel'],['🏧 כספומט','ATM'],['💊 בית מרקחת','pharmacy'],['🏥 בית חולים','hospital']].map(([a,q])=>ext(maps(q+' near me'),a)))));
 v.append(el('h2',{textContent:name?'שווה לעשות ב'+name:'שווה לעשות'}));
 if(city){const have=new Set(mine('wish').map(r=>r.data.text));
  for(const [he,q,d] of city[5])v.append(el('div',{className:'card'},el('strong',{textContent:he}),el('div',{className:'mut',textContent:d}),el('div',{style:'display:flex;gap:8px;margin-top:8px'},ext(maps(q),'מפה'),
   el('button',{textContent:have.has(he)?'✓ שמור אצלי':'♡ שמירה',disabled:have.has(he)||offline,onclick:async e=>{e.target.disabled=true;const {error}=await sb.from('records').insert({kind:'wish',shared:false,owner:me.id,data:{text:he,country:city[1],note:d}});if(error){status('השמירה נכשלה.');e.target.disabled=false;return}load()}}))));
  v.append(el('p',{className:'mut',textContent:'המלצות כלליות. לפני שיוצאים בדקו שעות, מחירים ובטיחות.'}))
 }else if(name)v.append(el('div',{className:'card'},el('div',{className:'mut',textContent:'אין לי רשימה מוכנה ליעד הזה.'}),ext(maps('tourist attractions in '+name),'אטרקציות ב'+name+' במפות')));
 else v.append(empty('בחרו יעד למעלה, או הוסיפו יעד למסלול.'));
 const pt=country==='ברזיל';
 v.append(el('h2',{textContent:'משפטים ב'+(pt?'פורטוגזית':'ספרדית')}),el('div',{className:'chips'},...Object.keys(PHRASES).map(k=>el('button',{textContent:k,ariaPressed:String(k===phraseCat),onclick:()=>{phraseCat=k;render()}}))));
 for(const [he,es,esp,por,porp] of PHRASES[phraseCat]){const text=pt?por:es;v.append(el('div',{className:'card row'},el('div',{},el('div',{className:'mut',textContent:he}),el('strong',{dir:'ltr',textContent:text,style:'display:block;text-align:right'}),el('div',{textContent:pt?porp:esp})),el('button',{textContent:'🔊',ariaLabel:'השמעה',onclick:()=>speak(text,pt?'pt-BR':'es-ES')})))}
}

// ===== מפת מסלול =====
const PLACES_KEY='trip-places';
let places={};try{places=JSON.parse(localStorage.getItem(PLACES_KEY))||{}}catch{}
let mapObj=null,leafletLoading=null,geocoding=false;
function loadLeaflet(){
 if(window.L)return Promise.resolve();
 if(!leafletLoading)leafletLoading=new Promise((ok,no)=>{const base='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.';
  document.head.append(el('link',{rel:'stylesheet',href:base+'css',crossOrigin:'anonymous'}));
  document.head.append(el('script',{src:base+'js',crossOrigin:'anonymous',onload:ok,onerror:()=>{leafletLoading=null;no()}}))});
 return leafletLoading;
}
const coords=s=>{const c=findCity(s.data.place);if(c)return[c[3],c[4]];const p=places[s.data.place];return p||null};
async function geocode(list){
 if(geocoding)return;geocoding=true;let found=false;
 for(const s of list){const name=s.data.place;if(coords(s)||name in places)continue;
  try{const j=await(await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=he&countrycodes=ar,br,pe,ec,bo,cl,co&q='+encodeURIComponent(name))).json();
   places[name]=j[0]?[Number(j[0].lat),Number(j[0].lon)]:0;found=true;try{localStorage.setItem(PLACES_KEY,JSON.stringify(places))}catch{}}catch{break}
  await new Promise(r=>setTimeout(r,1100))}
 geocoding=false;if(found&&tab==='route'&&routeView==='map'&&!$('dlg').open)render();
}
function mapView(v){
 const stops=shown('stop','from'),located=stops.filter(coords),lost=stops.filter(s=>!coords(s));
 if(!stops.length){v.append(empty('הוסיפו יעדים, והם יופיעו כאן על המפה.'));return}
 const box=el('div',{className:'map'}),note=el('div',{className:'mut',textContent:'טוען מפה…'});v.append(box,note);
 geocode(lost);
 loadLeaflet().then(()=>{
  if(!box.isConnected)return;
  if(mapObj){mapObj.remove();mapObj=null}
  const L=window.L;mapObj=L.map(box).setView([-20,-65],3);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(mapObj);
  const pts=located.map(coords);
  for(let i=1;i<located.length;i++)L.polyline([pts[i-1],pts[i]],{color:'#0d2e21',weight:3,dashArray:firm(located[i])&&firm(located[i-1])?null:'6 8'}).addTo(mapObj);
  located.forEach((s,i)=>{const pop=el('div',{dir:'rtl'},el('strong',{textContent:`${i+1}. ${s.data.place}`}),el('div',{textContent:[day(s.data.from),day(s.data.to)].filter(Boolean).join(' – ')}),el('button',{textContent:'לדף היעד',onclick:()=>{stopId=s.id;render();scrollTo(0,0)}}));
   L.marker(pts[i],{icon:L.divIcon({className:'pin'+(firm(s)?'':' idea'),html:String(i+1),iconSize:[28,28]})}).addTo(mapObj).bindPopup(pop)});
  if(pts.length)mapObj.fitBounds(pts,{padding:[30,30],maxZoom:8});
  note.textContent='קו מקווקו = יעד שעוד לא סגור. המפה עצמה צריכה קליטה.';
 }).catch(()=>{note.textContent='לא הצלחתי לטעון את המפה. בדקו את החיבור.'});
 located.forEach((s,i)=>v.append(el('div',{className:'card row'},el('strong',{textContent:`${i+1}. ${s.data.place}`}),el('span',{className:'mut',textContent:day(s.data.from)}))));
 if(lost.length)v.append(empty('לא מצאתי על המפה: '+lost.map(s=>s.data.place).join(', ')+'. נסו לכתוב את שם העיר באנגלית.'));
}

// ===== כרטיס חירום: מובנה בקוד, זמין בלי קליטה =====
const MFA=['חדר מצב, משרד החוץ (ירושלים)','+97225303155'];
const SOS={
'ארגנטינה':{local:[['משטרה','911'],['אמבולנס','107'],['כיבוי אש','100']],emb:'שגרירות ישראל, בואנוס איירס',addr:'Av. de Mayo 701, Buenos Aires',tel:[['חירום','+5491139501427'],['מרכזייה','+541137244500']]},
'ברזיל':{local:[['משטרה','190'],['אמבולנס','192'],['כיבוי אש','193']],emb:'שגרירות ברזיליה וקונסוליה בסאו פאולו',addr:'R. James Joule 92, São Paulo',tel:[['חירום סאו פאולו (גם וואטסאפ)','+5511972008091'],['חירום ברזיליה (גם וואטסאפ)','+5561996974271']]},
'פרו':{local:[['משטרה','105'],['אמבולנס','106'],['כיבוי אש','116']],emb:'שגרירות ישראל, לימה',addr:'Ca. Coronel Andrés Reyes 437, San Isidro, Lima',tel:[['חירום','+51920120114'],['מרכזייה','+5114180500']]},
'אקוודור':{local:[['חירום כללי','911']],emb:'שגרירות ישראל, קיטו',addr:'Av. La Coruña E25-48 y San Ignacio, Quito',tel:[['חירום','+59323971500']]},
'גלפגוס':{local:[['חירום כללי','911']],emb:'שגרירות ישראל, קיטו',addr:'Av. La Coruña E25-48 y San Ignacio, Quito',tel:[['חירום','+59323971500']]},
'בוליביה':{local:[['משטרה','110'],['אמבולנס','118'],['כיבוי אש','119']],emb:'מטופלת מהשגרירות בלימה, פרו',addr:'',tel:[['חירום (לימה)','+51920120114'],['מרכזייה (לימה)','+5114180500']],note:'תוכננה שגרירות בלה פאס. לפני ההגעה בדקו אם כבר נפתחה.'},
"צ'ילה":{local:[['משטרה','133'],['אמבולנס','131'],['כיבוי אש','132']],emb:'שגרירות ישראל, סנטיאגו',addr:'Alonso de Córdova 5320, Las Condes, Santiago',tel:[['חירום','+56932444276'],['מרכזייה','+56227500500']]},
'קולומביה':{local:[['חירום כללי','123']],emb:'שגרירות ישראל, בוגוטה',addr:'Ac. 26 #57-83, Bogotá',tel:[['מרכזייה','+576013277519']],note:'לא מצאתי מספר חירום נפרד. מחוץ לשעות הפעילות התקשרו לחדר המצב.'}
};
let sosCountry=null;
const call=([label,num])=>el('a',{className:'call',href:'tel:'+num},el('span',{textContent:label}),el('b',{dir:'ltr',textContent:'📞 '+num}));
function sosView(v){
 const t=today(),here=stopOn(t)||all('stop','from').filter(inMe).find(s=>(s.data.to||s.data.from||'9')>=t);
 const country=sosCountry||(SOS[here?.data.country]?here.data.country:'ארגנטינה'),s=SOS[country];
 const sel=el('select',{onchange:e=>{sosCountry=e.target.value;render()}},...Object.keys(SOS).map(c=>el('option',{value:c,textContent:c})));sel.value=country;
 v.append(el('div',{className:'card'},el('label',{},'מדינה',sel)),el('h2',{textContent:'חירום מקומי'}),el('div',{className:'card'},...s.local.map(call)),
  el('h2',{textContent:'ישראל'}),el('div',{className:'card'},el('strong',{textContent:s.emb}),el('div',{className:'mut',dir:'ltr',style:'text-align:right',textContent:s.addr}),...s.tel.map(call),call(MFA),s.note?el('div',{className:'mut',textContent:s.note}):''));
 const own=mine('sos');v.append(el('h2',{textContent:'הפרטים שלי'}));
 if(!own.length)v.append(empty('הוסיפו ביטוח, איש קשר, אלרגיות וסוג דם.'));own.forEach(r=>v.append(el('div',{className:'card'},el('strong',{textContent:r.data.text}),el('div',{textContent:r.data.note}))));
 v.append(el('button',{textContent:'+ פרט לחירום',onclick:()=>edit('sos')}),el('p',{className:'mut',textContent:'המספרים נבדקו ב-24/12/2026. מספרים משתנים, אז בדקו שוב לפני הטיסה. מחוץ לארץ חייגו עם ה-+.'}),el('a',{href:'https://embassies.gov.il',target:'_blank',rel:'noopener',textContent:'אתר הנציגויות של ישראל'}));
}

// ===== מד יומי =====
const WARN=0.7;
// התקציב המומלץ ליום d: מה שנשאר (בלי ההוצאות היומיות מאותו יום והלאה), מחולק לפי יוקר היעדים
function dayBudget(d){
 const b=mine('budget')[0]?.data;if(!b||d>b.to)return 0;
 const exp=mine('myexp'),left=b.total-b.reserve-sum(exp.filter(r=>!daily(r)||r.data.date<d));
 let all_=0,first=0;
 for(let x=d,i=0;x<=b.to&&i<800;x=addDays(x,1),i++){const w=(COST[stopOn(x)?.data.country]||COST['אחר'])[0];all_+=w;if(!i)first=w}
 return all_?Math.max(0,left*first/all_):0;
}
function today_(){
 const p=plan();if(!p)return null;
 const used=p.spentToday,max=p.day,level=used>max+0.5?'bad':used>0&&used>=max*WARN?'warn':'ok';
 return {p,used,max,level,left:max-used};
}
// מאזן החודש עד אתמול, מהיום הראשון שנרשמה בו הוצאה
function monthBalance(b){
 const t=today(),first=mine('myexp').filter(r=>daily(r)&&r.data.date).map(r=>r.data.date).sort()[0];
 if(!first)return null;
 let d=[t.slice(0,7)+'-01',b.from,first].sort().pop(),n=0,total=0;
 for(;d<t&&d<=b.to;d=addDays(d,1),n++)total+=dayBudget(d)-sum(mine('myexp').filter(r=>daily(r)&&r.data.date===d));
 return n?total:null;
}
function dailyCard(){
 const x=today_();
 if(!x){const has=mine('budget')[0];return el('div',{className:'card'},el('strong',{textContent:'המד היומי'}),el('div',{className:'mut',textContent:has?'תקופת התקציב הסתיימה או לא תקינה.':'הגדירו תקציב טיול כדי לראות כמה נשאר לכם להיום.'}),el('button',{className:'p',textContent:has?'עדכון תקציב':'+ הגדרת תקציב',onclick:()=>edit('budget',has)}))}
 const {p,used,max,level,left}=x,early=today()<p.b.from,bal=early?null:monthBalance(p.b);
 const bar=el('span');bar.style.width=Math.min(100,max>0?used/max*100:used?100:0)+'%';
 return el('div',{className:'card meter '+level},
  el('div',{textContent:level==='bad'?'🔴 חריגה היום':level==='warn'?`🟡 ניצלת ${Math.round(used/max*100)}% מהתקציב היומי`:'🟢 נשאר לך היום'}),
  el('div',{className:'num',textContent:nis(Math.abs(left))}),
  el('div',{textContent:`הוצאתי ${nis(used)} מתוך ${nis(max)}`}),el('div',{className:'bar'},bar),
  level==='bad'?el('div',{textContent:`החריגה מתפרסת על שאר הטיול. מחר: ${nis(dayBudget(addDays(today(),1)))}`}):'',
  bal!=null?el('div',{style:'margin-top:8px;font-weight:700',textContent:Math.abs(bal)<1?'החודש אתה מאוזן':`החודש (עד אתמול) אתה ${bal>0?'בפלוס':'במינוס'} ${nis(Math.abs(bal))}`}):'',
  early?el('div',{className:'mut',textContent:`תצוגה מוקדמת: הטיול בתקציב מתחיל ב-${day(p.b.from)}.`}):'');
}
let toastTimer;
function toast(text,level){
 let t=$('toast');if(!t){t=el('div',{id:'toast',role:'alert'});t.onclick=()=>t.remove();document.body.append(t)}
 t.className=level||'ok';t.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.remove(),level&&level!=='ok'?8000:4000);
}
function budgetAlert(data){
 const added=`נוסף: ${data.what} · ${nis(data.ils)}`,x=today_();
 if(!x||data.date!==today()||data.type==='חד-פעמית (טיסה, ציוד)')return toast(added);
 toast(added+'\n'+(x.level==='bad'?`🔴 חרגת ב-${nis(-x.left)}. החריגה מתפרסת על שאר הטיול. מחר: ${nis(dayBudget(addDays(today(),1)))}`:x.level==='warn'?`🟡 זהירות, ניצלת ${Math.round(x.used/x.max*100)}%. נשארו ${nis(x.left)} להיום`:`🟢 נשארו לך ${nis(x.left)} להיום`),x.level);
}

// ===== התראות =====
let push={state:'?',key:null};
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const pushSupported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const myPushRow=ep=>rows.find(r=>r.kind==='push'&&r.owner===me.id&&r.data.sub?.endpoint===ep);
const pushData=()=>({tz:Intl.DateTimeFormat().resolvedOptions().timeZone,max:Math.round(today_()?.max||0),start:CONFIG.start||''});
const keyBytes=k=>Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-k.length%4)%4)),c=>c.charCodeAt(0));
async function savePush(sub){
 const old=myPushRow(sub.endpoint),data={...old?.data,...pushData(),sub:sub.toJSON()};
 if(old&&['tz','max','start'].every(k=>old.data[k]===data[k]))return;
 const {error}=old?await sb.from('records').update({data}).eq('id',old.id):await sb.from('records').insert({kind:'push',shared:false,owner:me.id,data});
 if(error)throw error;
 if(old)old.data=data;else rows.push({id:'push-local',kind:'push',owner:me.id,shared:false,data});
}
// רץ אחרי כל טעינה: מעדכן את השרת באזור הזמן ובתקציב היומי
async function syncPush(){
 const before=push.state;
 try{
  if(!pushSupported())push.state='unsupported';
  else if(Notification.permission==='denied')push.state='denied';
  else{
   const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
   if(sub&&Notification.permission==='granted'&&myPushRow(sub.endpoint)){await savePush(sub);push.state='on'}
   else{if(!push.key){const {data}=await sb.functions.invoke('push',{body:{action:'key'}});push.key=data?.key||null}push.state=push.key?'off':'noserver'}
  }
 }catch{push.state='noserver'}
 if(push.state!==before&&tab==='home'&&step===null&&!$('dlg').open)render();
}
async function enablePush(btn){
 btn.disabled=true;
 try{
  // בקשת ההרשאה חייבת לצאת ישר מהלחיצה
  if(await Notification.requestPermission()!=='granted'){push.state=Notification.permission==='denied'?'denied':'off';render();return}
  const reg=await navigator.serviceWorker.ready;
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(push.key)});
  await savePush(sub);push.state='on';await load();await testPush();
 }catch{btn.disabled=false;toast('ההפעלה נכשלה. נסו שוב עם אינטרנט.','bad')}
}
async function testPush(){
 toast('שולח התראת בדיקה…');
 const {data,error}=await sb.functions.invoke('push',{body:{action:'test'}});
 if(error||!data?.sent)toast('ההתראה לא נשלחה. בדקו את הגדרות השרת.','bad');else toast('נשלחה התראת בדיקה. היא אמורה להגיע תוך כמה שניות.');
}
async function disablePush(){
 try{const sub=await(await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();if(!sub)return;
  const old=myPushRow(sub.endpoint);if(old)await sb.from('records').delete().eq('kind','push').eq('data->sub->>endpoint',sub.endpoint);await sub.unsubscribe()}catch{}
}
function pushCard(){
 const s=push.state;if(s==='on'||s==='?')return '';
 const text={off:'תזכורת לעדכן הוצאות, סיכום יום והתראה ערב לפני טיסה או נסיעה. בערך ב-20:00.',
  unsupported:standalone()?'המכשיר לא תומך בהתראות. באייפון צריך iOS 16.4 ומעלה.':'כדי לקבל התראות פותחים את TRIPMATE מהאייקון במסך הבית.',
  denied:'ההתראות חסומות. אפשר לאשר אותן בהגדרות הטלפון > התראות > TRIPMATE.',
  noserver:'שרת ההתראות עדיין לא זמין.'}[s];
 return el('div',{className:'card'},el('strong',{textContent:'🔔 התראות לטלפון'}),el('div',{className:'mut',textContent:text}),
  s==='off'?el('button',{className:'p wide',textContent:'הפעלת התראות',onclick:e=>enablePush(e.target)}):'');
}

// ===== Apple Pay =====
const walletRow=()=>rows.find(r=>r.kind==='wallet'&&r.owner===me.id);
const walletUrl=()=>CONFIG.url+'/functions/v1/push?pay='+walletRow().data.token;
const newToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
async function saveWallet(data){
 const old=walletRow();
 const {error}=old?await sb.from('records').update({data}).eq('id',old.id):await sb.from('records').insert({kind:'wallet',shared:false,owner:me.id,data});
 if(error){toast('השמירה נכשלה. בדקו את החיבור.','bad');return false}
 return true;
}
// השרת צריך את אזור הזמן כדי לרשום את התאריך הנכון
function syncWallet(){const w=walletRow(),tz=Intl.DateTimeFormat().resolvedOptions().timeZone;if(w&&w.data.tz!==tz)saveWallet({...w.data,tz})}
function walletCard(){
 const w=walletRow(),box=el('div',{className:'card'},el('strong',{textContent:'💳 רישום אוטומטי מ-Apple Pay'}),el('div',{className:'mut',textContent:w?'כל תשלום ב-Apple Pay נרשם לבד, אחרי שמגדירים את הקיצור פעם אחת. הכתובת אישית, לא לשתף.':'תשלום ב-Apple Pay יירשם כאן לבד. מזומן וכרטיס פלסטיק מוסיפים ידנית.'}));
 const make=async(msg)=>{if(offline)return toast('צריך אינטרנט.','bad');if(await saveWallet({token:newToken(),tz:Intl.DateTimeFormat().resolvedOptions().timeZone})){await load();toast(msg)}};
 if(!w){box.append(el('button',{className:'p wide',textContent:'הפעלה',onclick:()=>make('נוצרה כתובת אישית.')}));return box}
 box.append(el('button',{className:'p wide',textContent:'העתקת הכתובת שלי',onclick:async()=>{try{await navigator.clipboard.writeText(walletUrl());toast('הכתובת הועתקה.')}catch{prompt('העתיקו את הכתובת:',walletUrl())}}}),
  el('a',{className:'btn',href:'setup-pay.html',target:'_blank',textContent:'הוראות'}),' ',
  el('button',{textContent:'בדיקה',onclick:async e=>{e.target.disabled=true;toast('בודק…');
   try{const j=await(await fetch(walletUrl(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amount:'₪1.00',merchant:'בדיקה'})})).json();await load();toast(j.message||'השרת עדיין לא עודכן.',j.ok?'ok':'bad')}catch{toast('השרת לא עונה.','bad')}e.target.disabled=false}}),' ',
  el('button',{textContent:'החלפת כתובת',onclick:()=>make('נוצרה כתובת חדשה. עדכנו אותה בקיצור.')}));
 return box;
}

// ===== ניווט ומסך "עוד" =====
const NAV=[['home','הבית'],['route','מסלול'],['add','הוצאה'],['money','כסף'],['more','תפריט']];
const UNDER_MORE=['more','mine','list','group'];
const toRoute=view=>()=>{routeView=view;if(view==='here')cityPick=null;if(view==='sos')sosCountry=null;go('route')};
const toMine=k=>()=>{sub=k;go('mine')};
const toMoney=k=>()=>{money=k;go('money')};
const tiles=list=>el('div',{className:'menu'},...list.map(([i,c,t,f])=>el('button',{onclick:f},el('i',{className:c},icon(i)),el('span',{textContent:t}))));
function moreView(v){
 const row=([i,c,t,f],red)=>el('button',{className:red?'red':'',onclick:f},el('i',{className:c},icon(i)),el('span',{textContent:t}),icon('next'));
 const section=(t,list)=>v.append(el('h3',{className:'sec',textContent:t}),el('div',{className:'list'},...list.map(x=>row(x,x[0]==='out'))));
 v.append(el('h1',{textContent:'תפריט'}),el('div',{className:'profile'},avatar(me.id),el('div',{},el('strong',{textContent:nameOf(me.id)}),el('small',{textContent:people.length>1?people.length+' חברים בטיול':'הטיול הגדול'}))));
 section('בטיול',[['map','c0','מפת המסלול',toRoute('map')],['here','c3','כאן ועכשיו',toRoute('here')],['sos','c1','כרטיס חירום',toRoute('sos')],['info','c2','כניסה למדינות',toRoute('info')],['fx','c0','המרת מטבע',toMoney('fx')]]);
 section('הקבוצה',[['list','c2','משימות קבוצתיות',()=>go('list')],['doc','c3','מסמכים משותפים',toMine('sdocs')],['group','c1','חברים ועדכונים',()=>go('group')]]);
 section('שלי',[['bag','c0','ציוד',toMine('gear')],['doc','c3','מסמכים אישיים',toMine('docs')],['list','c2','משימות שלי',toMine('mytask')],['book','c1','יומן',toMine('diary')],['heart','c1','מקומות לראות',toMine('wish')],['shield','c0','חיסונים',toMine('vax')],['sos','c2','פרטים לחירום',toMine('sos')]]);
 section('הגדרות',[...(push.state==='on'?[['bell','c2','בדיקת התראה',testPush]]:[]),['down','c0','גיבוי הנתונים',backup],['form','c3','מילוי השאלון שוב',()=>{step=0;answers={};render()}],['out','c1','יציאה',()=>$('out').click()]]);
}
function navBar(){
 $('nav').replaceChildren(...NAV.map(([k,t])=>k==='add'?el('button',{className:'plus',ariaLabel:'הוספת הוצאה',onclick:quick},icon('plus')):
  el('button',{ariaCurrent:(k===tab||(k==='more'&&UNDER_MORE.includes(tab)))?'page':'false',onclick:()=>go(k)},icon(k),t)));
 let top=$('meBtn');
 if(!top){top=el('button',{id:'meBtn',ariaLabel:'האזור שלי',onclick:()=>go('more')});document.querySelector('.top').append(top)}
 top.replaceChildren(avatar(me.id));
}

const VIEWS={
 more:moreView,
 money(v){v.append(...head('YOUR MONEY','הכסף שלי','רק אתם רואים את זה באפליקציה.'),el('div',{className:'chips'},...Object.entries(MONEYTABS).map(([k,t])=>el('button',{textContent:t,ariaPressed:String(k===money),onclick:()=>{money=k;render()}}))));MONEYVIEW[money](v)},
 home(v){const d=Math.round((new Date(CONFIG.start||'2027-01-15')-new Date(today()))/864e5),stops=all('stop','from').filter(inMe),next=stops.find(s=>(s.data.to||s.data.from||'9')>=today());
  v.append(el('h1',{className:'hi',textContent:`היי ${nameOf(me.id)} ✌️`}));
  v.append(dailyCard(),pushCard());
  const hero=el('div',{className:'hero'});hero.innerHTML=SCENE;
  if(CONFIG.photo){hero.firstChild.remove();hero.style.backgroundImage=`linear-gradient(#0002,#0007),url("${CONFIG.photo}")`}
  hero.append(el('div',{textContent:'חברים. חופש. דרום אמריקה.'}),el('div',{className:'big',textContent:'עוד רגע, אנחנו שם.'}),
   el('div',{className:'count row'},el('span',{className:'mut',textContent:d>0?'ימים עד הטיסה':'אנחנו בטיול · יום'}),el('b',{textContent:d>0?d:1-d})));
  v.append(hero,el('div',{className:'card'},tiles([['route','c3','מסלול',()=>go('route')],['map','c0','מפה',toRoute('map')],['here','c2','כאן ועכשיו',toRoute('here')],['sos','c1','חירום',toRoute('sos')],['list','c2','משימות',()=>go('list')],['bag','c0','ציוד',toMine('gear')],['doc','c3','מסמכים',toMine('docs')],['group','c1','הקבוצה',()=>go('group')]])));
  v.append(el('h2',{textContent:'התחנה הבאה'}),next?stopCard(next):empty('עוד אין יעדים. הוסיפו בלשונית המסלול.'));
  v.append(el('h2',{textContent:'לפני שיוצאים'}),progress())},
 route(v){routePage(v)},
 mine(v){v.append(el('h1',{textContent:SUBS[sub]}));MINE[sub](v)},
 list(v){v.append(...head('READY, SET, GO','משימות','מי עושה מה לפני שיוצאים.'),add('item','משימה'),progress(),el('div',{className:'chips'},...['הכל','לפני הטיסה','אריזה','קניות'].map(t=>el('button',{textContent:t,ariaPressed:String(t===filter),onclick:()=>{filter=t;render()}}))));
  const l=all('item','type').filter(r=>filter==='הכל'||r.data.type===filter);if(!l.length)v.append(empty('אין כאן משימות.'));l.forEach(r=>v.append(taskCard(r)))},
 group(v){v.append(...head('BETTER TOGETHER','האנשים שעושים את הטיול','אינסוף סיפורים. צוות אחד.'),el('div',{className:'grid'},...people.map(p=>el('div',{className:'card'},avatar(p.id),el('h2',{textContent:p.username})))));
  v.append(el('h2',{textContent:'מה חדש אצלנו?'}),add('post','עדכון'));[...rows.filter(r=>r.kind==='post')].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))).forEach(r=>v.append(card(r,nameOf(r.owner),'',el('div',{textContent:r.data.text}))))}
};
function render(){
 const v=$('view');if(!(me&&loaded&&step!==null&&v.dataset.step===String(step)))v.textContent='';$('nav').hidden=!me;$('out').hidden=true;if($('meBtn'))$('meBtn').hidden=!me;
 if(!me)return loginView(v);
 if(!loaded){v.append(empty('טוען…'));return}
 if(step!==null){$('nav').hidden=true;wizard(v);return}
 delete v.dataset.step;
 VIEWS[tab](v);
 if(['mine','list','group'].includes(tab))v.prepend(el('button',{className:'back',onclick:()=>go('more')},icon('prev'),'תפריט'));
 const waiting=getQ().length;if(waiting)v.prepend(el('div',{className:'card mut',textContent:'⏳ '+(waiting===1?'הוצאה אחת שמורה בטלפון ותעלה':waiting+' הוצאות שמורות בטלפון ויעלו')+' כשתהיה קליטה.'}));
 navBar();
 for(const c of v.querySelectorAll('.chips'))c.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'});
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
let loadSeq=0;
const readCache=()=>{try{const c=JSON.parse(localStorage.getItem(cacheKey()));if(!c)return false;people=c.people;rows=withQ(c.rows);loaded=true;return true}catch{return false}};
async function load(){
 const user=me.id,seq=++loadSeq;
 if(!loaded&&readCache())render();
 let a,b;
 try{[a,b]=await timeout((async()=>{const {data}=await sb.auth.getSession();if(!data.session)throw new Error('no session');
  return Promise.all([sb.from('profiles').select('*').order('username'),sb.from('records').select('*').limit(5000)])})(),10000)}
 catch(error){a={error}}
 if(me?.id!==user||seq!==loadSeq)return;
 if(a.error||b.error){offline=true;status(readCache()?'אין חיבור. מוצג המידע האחרון שנשמר.':'אין חיבור.')}
 else{offline=false;people=a.data;rows=withQ(b.data);loaded=true;status('');try{localStorage.setItem(cacheKey(),JSON.stringify({people,rows:b.data}))}catch{}flush();syncDocs();syncPush();syncWallet();if(step===null&&!rows.some(r=>r.kind==='onboard'&&r.owner===me.id)){startWizard();return}}
 render();
}
function main(){
 document.head.append(el('style',{textContent:'.fab{position:fixed;left:16px;bottom:calc(86px + env(safe-area-inset-bottom));background:var(--lime);color:var(--deep);border:0;border-radius:30px;padding:14px 20px;font-weight:800;box-shadow:0 6px 18px #0004;z-index:5}button.wide{width:100%;margin:10px 0;padding:13px}.cols{display:flex;gap:3px;direction:ltr}.cols>div{flex:1;text-align:center}.cols span{display:flex;align-items:flex-end;height:110px}.cols i{display:block;width:100%;background:var(--deep);border-radius:4px 4px 0 0}.cols i.over{background:#b3412e}.cols small{font-size:10px;color:var(--mut)}a.btn{display:inline-block;text-decoration:none;color:inherit;border:1px solid var(--line);border-radius:11px;padding:8px 12px;background:var(--card)}.map{height:58vh;border-radius:18px;overflow:hidden;border:1px solid var(--line);position:relative;z-index:0;direction:ltr;margin-top:10px}nav{z-index:6}.pin{background:#0d2e21;color:#c8ef72;border:2px solid #fff;border-radius:50%;font:700 13px/24px system-ui;text-align:center;box-shadow:0 2px 6px #0006}.pin.idea{background:#7a857f;color:#fff}.call{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;text-decoration:none;color:inherit;border:1px solid var(--line);border-radius:12px;padding:12px;margin-top:8px;background:var(--bg)}.meter.ok{background:#d6edda;border-color:#9fd1aa}.meter.warn{background:#fde8b0;border-color:#e2b84a}.meter.bad{background:#b3412e;border-color:#b3412e;color:#fff}.meter .mut{color:inherit;opacity:.8}.meter .bar{background:#0002}.meter.bad .bar span{background:#fff}#toast{position:fixed;top:calc(12px + env(safe-area-inset-top));left:12px;right:12px;max-width:496px;margin:auto;z-index:20;white-space:pre-line;font-weight:700;border-radius:16px;padding:14px 16px;box-shadow:0 8px 24px #0004}#toast.ok{background:#0d2e21;color:#fff}#toast.warn{background:#fde8b0;color:#12281f}#toast.bad{background:#b3412e;color:#fff}main{padding-bottom:140px}.top{justify-content:space-between}#meBtn{border:0;background:none;padding:0}#meBtn[hidden]{display:none}h1.hi{font-size:24px;margin:0 0 4px}#view h2{font-size:17px;margin:22px 0 8px}#view .card{border-radius:20px;box-shadow:0 2px 10px #0d2e210d}#view .card.dark{box-shadow:none}#view button{min-height:40px;border-radius:13px}nav{inset-inline:14px;bottom:calc(10px + env(safe-area-inset-bottom));max-width:492px;margin:auto;border:1px solid var(--line);border-radius:30px;padding:7px;background:#fffffff2;box-shadow:0 10px 30px #0d2e2133;align-items:center;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}nav button{border-radius:22px;padding:7px 0;min-width:0}nav button.plus{flex:0 0 50px;height:50px;margin:0 4px;border-radius:50%;background:var(--deep);color:var(--lime);align-items:center;justify-content:center}#view .chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;gap:6px;background:var(--sand);border-radius:18px;padding:5px}#view .chips::-webkit-scrollbar{display:none}#view .chips button{flex:1 0 auto;border:0;background:none;padding:7px 14px}#view .chips button[aria-pressed=true]{background:var(--deep);color:#fff}.menu{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px 4px}#view .menu button{border:0;background:none;padding:0;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;font-weight:700;line-height:1.2;text-align:center}.menu i{width:50px;height:50px;border-radius:17px;display:flex;align-items:center;justify-content:center;font-style:normal}.hero{min-height:250px}.hero .big{font-size:30px}.count b{font-size:28px}#view .back{display:flex;align-items:center;gap:2px;border:0;background:none;padding:0;margin-bottom:10px;font-weight:700}#view h3.sec{font-size:13px;font-weight:700;color:var(--mut);margin:20px 6px 7px}.list{background:var(--card);border:1px solid var(--line);border-radius:20px;overflow:hidden}#view .list button{display:flex;align-items:center;gap:12px;width:100%;border:0;border-radius:0;background:none;padding:10px 14px;min-height:54px;text-align:right;font-weight:500}#view .list button+button{border-top:1px solid var(--line)}.list button>span{flex:1}.list button>svg{width:18px;height:18px;color:var(--mut)}.list i{width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex:none}.list i svg{width:19px;height:19px}#view .list button.red span{color:#b3412e}.profile{display:flex;align-items:center;gap:12px;margin:12px 6px 0}.profile strong,.profile small{display:block}.profile small{color:var(--mut);font-size:13px}.profile .av{width:46px;height:46px}#view .gcat{padding:6px 14px}#view .gcat .ghead{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;padding:8px 0;min-height:56px;text-align:right}.gem{font-size:26px}.gname{flex:1}.gname strong,.gname small,.gitem strong,.gitem small{display:block}.gname small,.gitem small{color:var(--mut);font-size:12px}.gitem{display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);padding:4px 0}.gitem label{flex:1;display:flex;align-items:center;gap:10px;margin:0;color:var(--ink);font-size:16px;padding:8px 0}.gitem strong{font-weight:500}.gadd{display:flex;gap:8px;margin:8px 0}.gadd input{flex:1;min-width:0}#view .gdel{border:0;background:none;color:#b3412e;font-size:13px}'}));
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 if(!window.supabase||(CONFIG.url+CONFIG.key).includes('YOUR-')){status(window.supabase?'צריך למלא את config.js לפי ההוראות.':'אין חיבור. פתחו שוב עם אינטרנט.');return}
 sb=window.supabase.createClient(CONFIG.url,CONFIG.key);loadRates();
 $('form').onsubmit=save;
 $('out').onclick=async()=>{
  if(offline||!navigator.onLine){toast('אפשר לצאת רק כשיש קליטה.','bad');return}
  const n=getQ().length;
  if(!confirm((n?n+' הוצאות עוד לא עלו לשרת. הן יישארו בטלפון עד הכניסה הבאה.\n':'')+'לצאת? המסמכים השמורים יימחקו מהטלפון, וכדי להיכנס שוב צריך אינטרנט.'))return;
  await disablePush();push.state='?';try{localStorage.removeItem(cacheKey())}catch{}try{await caches.delete(DOCS)}catch{}await sb.auth.signOut({scope:'local'})};
 sb.auth.onAuthStateChange((_,s)=>setTimeout(()=>{const u=s?.user||storedUser();if(u?.id===me?.id&&(loaded||!u)){if(!u)render();return}
  me=u;loaded=false;step=null;rows=[];people=[];$('dlg').close();render();if(me)load()},0));
 const known=storedUser();if(known){me=known;render();load()}
 addEventListener('online',()=>me&&load());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&me&&!$('dlg').open)load()});
}
main();
