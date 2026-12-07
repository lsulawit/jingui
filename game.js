(() => {
'use strict';
const chapters=window.JIN_GUI;
const all=chapters.flatMap(c=>c.passages);
const byId=new Map(all.map(p=>[p.id,p]));
const byN=new Map(chapters.map(c=>[c.n,c]));
const ranges=[[1,2,3,5],[6,7,8,9],[10,11,12,14]];
const regions=['เกาะวสันต์','ผามังกร','หอตะวัน'];
const docLink='https://www.gxtcmu.edu.cn/upload/jwc/contentmanage/article/file/2023/11/20/全国中医经典等级考试试点联考等级考试指南二级.pdf#page=62';
const key='JinGui.Moxie.23.v1';
const prefNames=['readPy','readTh','promptPy','promptTh','optPy','optTh'];
const defaults={readPy:true,readTh:true,promptPy:false,promptTh:false,optPy:false,optTh:false};
const main=document.getElementById('main'),sheet=document.getElementById('sheet');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>`<svg class="ico" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const href=(name,id)=>'#/'+name+(id?'/'+String(id).replace('-','/'):'');
const asset=name=>window.JIN_ASSETS?.[name]||'assets/'+name+'.webp';
const btn=(url,label,kind='ghost',glyph='')=>`<a class="btn ${kind}" href="${url}">${glyph?icon(glyph):''}${esc(label)}</a>`;
const button=(act,label,kind='smallbtn',value='',glyph='')=>`<button type="button" class="${kind}" data-act="${act}" data-value="${esc(value)}">${glyph?icon(glyph):''}${esc(label)}</button>`;
const tri=(item,mode='read')=>`<div class="tri ${mode}"><div class="cn" lang="zh-Hans">${esc(item[0]).replaceAll('＿＿','<span class="gap">＿＿</span>')}</div><div class="py" lang="zh-Latn">${esc(item[1])}</div><div class="translation">${esc(item[2])}</div></div>`;
const tag=(p)=>'บท '+p.n+' · ข้อ '+p.v;
const srcbtn=(n)=>button('source',n===11?'ที่มาของข้อความ':'เทียบภาพต้นฉบับ','smallbtn sourcebtn',n,'scroll');
const theme={home:'หน้าสำนัก',map:'แผนที่',vault:'คลังทบทวน'};
const toggles=(mode,label='')=>`<div class="languagebar">${label?'<span class="groupname">'+esc(label)+'</span>':''}${['Py','Th'].map((s,i)=>`<button class="switch" data-pref="${mode+s}" aria-pressed="${state.prefs[mode+s]}" aria-label="${['พินอิน','คำแปลไทย'][i]}${label?' '+esc(label):''}">${['พินอิน','แปลไทย'][i]}</button>`).join('')}</div>`;
const meter=(value,total)=>`<div class="meter" role="progressbar" aria-label="ความคืบหน้า" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${value}"><i style="width:${total?100*value/total:0}%"></i></div>`;
const sectionLabel=s=>`<span class="eyebrow" lang="en">${esc(s)}</span>`;
function restored(){
  let d={};try{d=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
  const list=x=>Array.isArray(x)?[...new Set(x.filter(id=>byId.has(id)))]:[];
  const prefs={...defaults};for(const k of prefNames)if(typeof d.prefs?.[k]==='boolean')prefs[k]=d.prefs[k];
  let game=d.game;
  if(!game||!['boss','exam','review'].includes(game.kind)||!Array.isArray(game.ids)||!game.ids.length||!game.ids.every(id=>byId.has(id))||!Number.isInteger(game.i)||game.i<0||game.i>=game.ids.length||typeof game.correct!=='number'||typeof game.lives!=='number'||!Array.isArray(game.missed))game=null;
  return {prefs,done:list(d.done),stars:list(d.stars),quizMiss:list(d.quizMiss),writeMiss:list(d.writeMiss),quizSeen:list(d.quizSeen),last:byId.has(d.last)?d.last:all[0].id,wlast:byId.has(d.wlast)?d.wlast:null,readParts:d.readParts&&typeof d.readParts==='object'?d.readParts:{},drafts:d.drafts&&typeof d.drafts==='object'?d.drafts:{},method:d.method==='pen'?'pen':'type',game};
}
const state=restored();
let persistWarning=false,tid=0,dispose=null,view={},reveal=null,inkInput=null,journalPage='miss',writeHint=false,playOptions=[];
function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('on');clearTimeout(tid);tid=setTimeout(()=>el.classList.remove('on'),2100)}
function save(){
 try{localStorage.setItem(key,JSON.stringify(state));persistWarning=false}
 catch{if(!persistWarning){persistWarning=true;toast('เบราว์เซอร์บันทึกในเครื่องไม่ได้ ความคืบหน้ายังอยู่จนกว่าจะปิดหน้านี้')}}
}
function add(name,id,yes=true){const list=state[name];if(yes&&!list.includes(id))list.push(id);else if(!yes&&list.includes(id))list.splice(list.indexOf(id),1)}
const xp=()=>state.done.length*40+state.quizSeen.length*10;
function applyPrefs(){for(const p of prefNames)document.body.classList.toggle(p,state.prefs[p]);document.querySelectorAll('[data-pref]').forEach(b=>b.setAttribute('aria-pressed',state.prefs[b.dataset.pref]))}
function header(){
 const page=view.name==='read'?'map':view.name;
 document.getElementById('top').innerHTML=`<div class="wrap header-row"><a class="brand" href="#/home" aria-label="JinGui Quest หน้าสำนัก"><span class="sigil">${icon('temple')}</span><span><span class="brandname">JinGui <em>Quest</em></span><span class="brandsub">CRYSTAL ACADEMY</span></span></a><nav class="topnav" aria-label="เมนูหลัก">${Object.entries(theme).map(([key,name],i)=>`<a class="navlink" href="${href(key)}" ${key===page?'aria-current="page"':''}>${icon(['home','map','book'][i])}${name}</a>`).join('')}</nav><a class="purse" href="#/vault" aria-label="ประสบการณ์ ${xp()} XP">${icon('gem')} <span>${xp()} XP</span></a></div>`
}
function ground(){return `<footer class="ground"><span><b class="brandname">JinGui <em>Quest</em></b> &nbsp;·&nbsp; สำนักเมฆคราม</span><span>${icon('scroll')} &nbsp;12 บท · 23 ข้อความคัมภีร์</span></footer>`}
function page(content){return `<div class="wrap page">${content}${ground()}</div>`}
function gate(cl,url,name,sub,ic){return `<a class="gate" href="${url}"><div class="gatepic gate${cl}"></div><div class="gatedata"><span class="tileicon">${icon(ic)}</span><div><h3>${name}</h3><p>${sub}</p></div></div></a>`}
function home(){
 const next=state.wlast||all.find(p=>!state.done.includes(p.id))?.id||all[0].id;
 return `<section class="hero"><div class="hero-art"></div><div class="glints" aria-hidden="true">${[11,25,35,47,52,61,68,74,82,88,93].map((x,i)=>`<i style="left:${x}%;top:${20+(i*19)%65}%;animation-delay:-${i*.61}s"></i>`).join('')}</div><div class="wrap">${sectionLabel('The Cloud Academy')}<h1 lang="en">JinGui <i>Quest</i></h1><p class="hero-lead">ฝึกเขียนคัมภีร์จินกุ้ยจากความจำ</p><p class="hero-meta"><span class="cn" lang="zh-Hans">金匮要略 · 默写条文</span> &nbsp;|&nbsp; 12 บท · 23 ข้อความตามชีท</p><div class="actions">${btn(href('write',next),state.wlast?'ฝึกเขียนต่อ':'เข้าหอฝึกเขียน','goldbtn','brush')}${btn('#/map','สำรวจแผนที่','ghost','map')}</div></div></section><div class="wrap home-section"><div class="home-heading"><div>${sectionLabel('Quest Hall')}<h2>ลานภารกิจ</h2></div><a href="#/vault" class="progress-brief">${icon('shield')} เขียนผ่าน ${state.done.length}/23</a></div><div class="gates">${gate('map','#/map','แผนที่คัมภีร์','เลือกบท อ่านต้นฉบับและความหมาย','map')}${gate('dragon','#/arena','ประลองมังกร','เติมคำที่หายไปเพื่อผ่านด่าน','swords')}${gate('archive',href('write',next),'หอฝึกอักษร','พิมพ์หรือเขียนด้วยปากกาจากความจำ','brush')}</div>${ground()}</div>`
}
function pageTitle(en,title,sub,control=''){return `<div class="page-title"><div>${sectionLabel(en)}<h1>${esc(title)}</h1>${sub?'<p>'+esc(sub)+'</p>':''}</div>${control}</div>`}
function chapterCard(c){const done=c.passages.filter(p=>state.done.includes(p.id)).length;return `<a class="chapter-row" href="${href('read',c.passages[0].id)}"><span class="chapter-no">${String(c.n).padStart(2,'0')}</span><div><strong class="cn" lang="zh-Hans">${c.short}</strong><small>${esc(c.th)}</small><small>ข้อ ${c.passages.map(p=>p.v).join(' · ')}</small></div><span class="row-end">${done}/${c.passages.length} ผ่าน</span></a>`}
function world(){
 const r=view.region;
 return page(pageTitle('World Map','แผนที่คัมภีร์','แตะเกาะเพื่อเลือกกลุ่มบท แล้วเปิดม้วนที่ต้องการทบทวน',button('source','ขอบเขตสอบ','smallbtn',0,'scroll'))+`<div class="maptheater"><canvas id="worldmap" role="img" aria-label="แผนที่เกาะลอยสามมิติ สามารถเลือกเกาะด้วยปุ่มด้านล่างได้"></canvas></div><div class="region-tabs" aria-label="เลือกเกาะ">${regions.map((name,i)=>`<a class="chip ${r===i?'on':''}" ${r===i?'aria-current="page"':''} href="#/map/${i+1}">${name} · บท ${ranges[i][0]}–${ranges[i].at(-1)}</a>`).join('')}</div><div class="blockhead"><h2>${regions[r]}</h2><span class="badge">${icon('scroll')} 4 บท</span></div><div class="chapter-list">${ranges[r].map(n=>chapterCard(byN.get(n))).join('')}</div>`)
}
function entries(c,active,mode){return `<div class="entry-list">${c.passages.map(p=>`<a class="entry ${p.id===active?'active':''}" href="${href(mode,p.id)}" ${p.id===active?'aria-current="page"':''}><span>ข้อ ${p.v}</span><span class="cn" lang="zh-Hans">${p.title[0]}</span>${state.done.includes(p.id)?icon('check'):''}</a>`).join('')}</div>`}
function bookmark(p){return `<button class="smallbtn ${state.stars.includes(p.id)?'on':''}" data-act="star" data-value="${p.id}" aria-pressed="${state.stars.includes(p.id)}">${icon('star')}${state.stars.includes(p.id)?'ติดดาวแล้ว':'ติดดาว'}</button>`}
function summary(c){return `<details class="surface chapter-overview" open><summary>ภาพรวมบทและเหตุผลที่รวมเรื่องไว้ด้วยกัน</summary><div class="tri read ch-full"><div class="cn" lang="zh-Hans">《${esc(c.name)}》</div><div class="py" lang="zh-Latn">${esc(c.namePy)}</div></div><div class="overbits"><section><h3>概述 · ภาพรวม</h3>${tri(c.overview)}</section><section><h3>合篇意义 · เหตุผลที่จัดรวมบท</h3>${tri(c.combined)}</section></div></details>`}
function read(){
 const {c,p}=view;state.last=p.id;save();
 return page(pageTitle('Scroll Atlas · Chapter '+String(c.n).padStart(2,'0'),'บท '+c.n+' · '+c.short,c.th,srcbtn(c.n))+toggles('read','บทอ่านและภาพรวม')+summary(c)+`<div class="split"><article class="surface"><div class="passagehead"><div>${sectionLabel('Original Passage')}<h2>ข้อ ${p.v} · <span class="cn" lang="zh-Hans">${p.title[0]}</span></h2><span class="tri read"><span class="py">${p.title[1]}</span><span class="translation">${p.title[2]}</span></span></div>${bookmark(p)}</div><div>${p.lines.map(line=>'<div class="verse">'+tri(line)+'</div>').join('')}</div><div class="callout"><strong>จับประเด็น</strong><p>${esc(p.note)}</p></div><div class="callout"><strong>หลักจำ</strong><p>${esc(p.tip)}</p></div>${p.variant?'<p class="sourcelink" style="margin-top:12px">'+esc(p.variant)+'</p>':''}<div class="panel-actions">${btn(href('write',p.id),'ฝึกเขียนข้อนี้','goldbtn','brush')}${srcbtn(c.n)}</div></article><aside class="side"><section class="surface"><h2 class="pane-title">${icon('scroll')} ข้อในบท ${c.n}</h2>${entries(c,p.id,'read')}</section><a class="smallbtn" href="#/map/${ranges.findIndex(r=>r.includes(c.n))+1}">${icon('map')} กลับแผนที่บทเรียน</a></aside></div>`)
}
function source(n){
 const c=byN.get(Number(n));const scope=!c;
 const label=scope?'ขอบเขตสอบจากชีททั้งสองภาพ':'ต้นฉบับ · บท '+c.n;
 let body;
 if(scope) body=`<img class="scopeimg" src="${asset('scope')}" alt="ตารางเลขบทและเลขข้อสอบที่ผู้ใช้ส่งมา"><p>รวม ${chapters.length} บท ${all.length} ข้อความ แต่ละบทมีภาพรวมและเหตุผลที่รวมเรื่องไว้ด้วยกัน</p>`;
 else if(c.n===11)body=`<p>ชีทกำหนดข้อ 7 และ 16 ข้อความจีนทั้งสองข้อเทียบกับคู่มือสอบ หน้า 58 ของเล่ม (หน้า 62 ของ PDF)</p><a class="btn ghost" href="${docLink}" target="_blank" rel="noopener">เปิดคู่มือสอบฉบับอ้างอิง</a>`;
 else body=c.scans.map((img,i)=>`<img loading="lazy" src="${asset(img)}" alt="ภาพข้อความต้นฉบับ บท ${c.n} ส่วนที่ ${i+1}">`).join('');
 document.getElementById('sheetbody').innerHTML=`<div class="dialogtop"><h2 id="sheetlabel">${label}</h2>${button('close','ปิด','smallbtn','','close')}</div><div class="dialogbody">${body}</div>`;sheet.setAttribute('aria-labelledby','sheetlabel');sheet.showModal();sheet.scrollTop=0
}
function go(url){if(location.hash===url)render(false);else location.hash=url}
function shuffle(arr){const result=arr.slice();for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}return result}

const formulaSets=[
 ['6-8','6-13','6-15','6-16','6-17'],['7-6','12-16','11-16','8-2'],
 ['9-4','9-5','11-7','8-2'],['2-22','5-10','6-17','3-5','3-10'],['3-5','3-10','2-22','6-13']
];
function choices(p){
 const right={words:p.answer,why:p.note,correct:true};
 if(p.alternatives.length)return shuffle([right,...p.alternatives]);
 const close=formulaSets.filter(g=>g.includes(p.id)).flat();
 const pool=[...new Set([...shuffle(close),...shuffle(all.filter(x=>!x.alternatives.length).map(x=>x.id))])].filter(id=>id!==p.id).slice(0,3);
 return shuffle([right,...pool.map(id=>{const x=byId.get(id);return {words:x.answer,why:tag(x)+' · '+x.note}})])
}
function arena(){
 const s=state.game;
 return page(`<section class="scene-banner duel"><div>${sectionLabel('Dragon Court')}<h1>ประลองมังกร</h1><p>เลือกวลีที่หายไปจากข้อความในชีท แล้วตรวจเหตุผลหลังตอบแต่ละข้อ</p></div></section>${s&&!s.done?`<div class="surface" style="margin-bottom:15px"><b>รอบที่ค้างไว้ · ข้อ ${s.i+1}/${s.ids.length}</b><div class="panel-actions">${btn('#/battle','เล่นรอบเดิมต่อ','goldbtn','swords')}</div></div>`:''}<div class="cards2"><section class="modecard"><span class="tileicon">${icon('swords')}</span><h2>ด่านมังกร 5 ข้อ</h2><p>สุ่มวลีจาก 5 ม้วน มีพลังใจ 3 ดวง ผ่านด่านเมื่อแก้ครบก่อนพลังใจหมด</p>${button('begin','เข้าประลอง','btn goldbtn','boss','swords')}</section><section class="modecard"><span class="tileicon">${icon('scroll')}</span><h2>ท้าครบ 23 ข้อ</h2><p>ทำทุกข้อความตามลำดับบท พร้อมย้อนอ่านคำอธิบายของแต่ละตัวเลือก</p>${button('begin','เริ่มชุดครบ','btn ghost','exam','scroll')}</section></div>`)
}
function newRound(kind){
 let ids=kind==='review'?[...new Set([...state.quizMiss,...state.writeMiss])]:all.map(p=>p.id);
 if(!ids.length){toast('ยังไม่มีข้อที่ต้องแก้มือ');return}
 if(kind==='boss')ids=shuffle(ids).slice(0,5);
 state.game={kind,ids,i:0,lives:3,correct:0,picked:null,options:null,missed:[],done:false};save();go('#/battle')
}
function roundName(kind){return {boss:'ด่านมังกร',exam:'ท้าครบทุกข้อ',review:'รอบแก้มือ'}[kind]}
function hearts(lives){return `<span class="life" aria-label="พลังใจ ${lives} จาก 3">${[0,1,2].map(i=>`<span class="${i<lives?'':'lost'}">${icon('heart')}</span>`).join('')}</span>`}
function nextQuestion(){
 const s=state.game;if(!s||s.picked==null)return;
 if(s.i===s.ids.length-1||(s.kind==='boss'&&s.lives===0))s.done=true;
 else {s.i++;s.picked=null;s.options=null}
 save();render(false);main.scrollIntoView({block:'start',behavior:'instant'})
}
function recordChoice(i){
 const s=state.game;if(!s||s.done||s.picked!==null||!Number.isInteger(i)||!s.options?.[i])return;
 const id=s.ids[s.i];s.picked=i;
 if(s.options[i].correct){s.correct++;add('quizSeen',id);add('quizMiss',id,false)}
 else{s.missed.push(id);if(s.kind==='boss')s.lives--;add('quizMiss',id)}
 save();render(false);const f=document.getElementById('quiz-feedback');if(f){f.focus({preventScroll:true});f.scrollIntoView({behavior:'instant',block:'nearest'})}
}
function battle(){
 const s=state.game;if(!s)return arena();
 if(s.done){const lost=s.kind==='boss'&&s.lives===0;const title=s.kind==='boss'?(lost?'มังกรยังเฝ้าประตูอยู่':'พิชิตด่านมังกรแล้ว'):'ทบทวนจบรอบแล้ว';
  return page(`<div class="surface resultcard"><span class="tileicon">${icon(lost?'swords':'shield')}</span>${sectionLabel('Quest Result')}<h1 class="result-title">${title}</h1><div class="resultnum">${s.correct} / ${s.i+1}</div><p>ตอบถูกจากข้อที่เล่น · รอบนี้มี ${s.ids.length} ข้อ</p><div class="actions">${s.missed.length?button('begin','แก้มือข้อที่พลาด','btn goldbtn','review','swords'):btn('#/map','เลือกบททบทวน','goldbtn','map')}${btn('#/arena','เลือกรอบใหม่','ghost','swords')}${btn('#/vault','ดูคลังทบทวน','ghost','book')}</div></div>${s.missed.length?'<div class="surface"><h2 class="pane-title">ข้อที่พลาดในรอบนี้</h2><div class="vault-list">'+s.missed.map(id=>vaultRow(byId.get(id))).join('')+'</div></div>':''}`)}
 const p=byId.get(s.ids[s.i]);if(!s.options?.length){s.options=choices(p);save()}
 const answered=s.picked!==null; const picked=answered?s.options[s.picked]:null;
 return page(`<section class="scene-banner battle"><div>${sectionLabel('Dragon Court')}<h1>${roundName(s.kind)}</h1></div></section><div class="statline"><strong>ข้อ ${s.i+1} จาก ${s.ids.length}</strong>${s.kind==='boss'?hearts(s.lives):'<span class="badge">'+icon('check')+' ตอบถูก '+s.correct+'</span>'}</div>${meter(s.i+(answered?1:0),s.ids.length)}<article class="surface qcard"><div class="statline"><span class="badge">${icon('scroll')} ${tag(p)}</span><span class="muted">เติมวลีที่หายไป</span></div>${toggles('prompt','โจทย์')}<div class="question">${tri(p.cue,'prompt')}</div>${toggles('opt','ตัวเลือก')}<div class="optionlist">${s.options.map((o,i)=>`<button type="button" class="optbutton ${answered?(o.correct?'right':s.picked===i?'wrong':''):''}" data-act="choose" data-value="${i}" ${answered?'disabled':''}><span class="letter">${answered&&o.correct?icon('check'):String.fromCharCode(65+i)}</span>${tri(o.words,'opt')}</button>`).join('')}</div>${answered?`<div class="feedback ${picked.correct?'':'miss'}" id="quiz-feedback" tabindex="-1" role="region" aria-label="เฉลย"><strong class="status ${picked.correct?'':'no'}">${picked.correct?'ตอบถูก':'ลองจำวลีนี้อีกครั้ง'}</strong>${tri(p.answer,'opt')}<p>${esc(p.note)}</p>${picked.correct?'':'<p><b>ตัวเลือกที่คุณเลือก</b> · '+esc(picked.words[0])+' — '+esc(picked.why)+'</p>'}<p><b>หลักจำ</b> · ${esc(p.tip)}</p><details class="why"><summary>ดูเหตุผลของทุกตัวเลือก</summary>${s.options.map(o=>`<p><b class="cn" lang="zh-Hans">${esc(o.words[0])}</b> · ${o.correct?'คำตอบของข้อนี้ · ':''}${esc(o.why)}</p>`).join('')}</details><div class="panel-actions">${button('nextq',s.i===s.ids.length-1||(s.kind==='boss'&&s.lives===0)?'ดูผลรอบนี้':'ข้อถัดไป','btn goldbtn')}${btn(href('read',p.id),'เปิดต้นฉบับ','ghost','book')}</div></div>`:''}</article>`)
}
function draft(id){
 const prev=state.drafts[id];if(prev&&typeof prev==='object'&&!Array.isArray(prev))return prev;
 return state.drafts[id]={part:-1,sheets:{}}
}
function leaf(p){
 const d=draft(p.id);
 if(!Number.isInteger(d.part)||d.part< -1||d.part>=p.lines.length)d.part=-1;
 if(!d.sheets||typeof d.sheets!=='object')d.sheets={};
 const k=String(d.part);let sheet=d.sheets[k];
 if(!sheet||typeof sheet!=='object')sheet=d.sheets[k]={text:'',ink:[]};
 if(typeof sheet.text!=='string')sheet.text='';if(!Array.isArray(sheet.ink))sheet.ink=[];
 return sheet
}
function norm(s){return Array.from(s.normalize('NFKC')).map(ch=>window.JIN_FORMS[ch]||ch).join('').replace(/[\p{P}\p{Z}\s]/gu,'').replace(/黄芪/g,'黄耆').replace(/栝[蒌蔞樓]/g,'栝楼').replace(/脏腑/g,'藏府').replace(/五脏/g,'五藏').replace(/入于脏/g,'入于藏').replace(/余脏/g,'余藏')}
function targetLines(p){const pos=draft(p.id).part;return pos===-1?p.lines:[p.lines[pos]]}
function expected(p){return targetLines(p).map(l=>l[0]).join('')}
function stamp(ok){
 const p=view.p;const pos=draft(p.id).part;
 if(ok){
  let parts=state.readParts[p.id];if(!Array.isArray(parts))parts=state.readParts[p.id]=[];
  if(pos!==-1&&!parts.includes(pos))parts.push(pos);
  if(pos===-1||parts.length===p.lines.length){add('done',p.id);add('writeMiss',p.id,false)}
 }else add('writeMiss',p.id);
 save()
}
function checkTyped(){
 const p=view.p;const answer=norm(leaf(p).text);if(!answer){toast('พิมพ์ข้อความที่จำได้ก่อนตรวจ');return}
 const target=norm(expected(p));let i=0;while(i<answer.length&&i<target.length&&answer[i]===target[i])i++;
 const ok=answer===target;reveal={ok,checked:true,method:'type',i,answer,target};
 stamp(ok);render(false);focusResult()
}
function checkInk(){if(!leaf(view.p).ink.length){toast('เขียนคำตอบบนกระดานก่อนเทียบ');return}reveal={ok:null,checked:false,method:'pen'};render(false);focusResult()}
function focusResult(){const f=document.getElementById('write-result');if(f){f.focus({preventScroll:true});f.scrollIntoView({behavior:'instant',block:'nearest'})}}
function rateInk(ok){if(reveal?.method!=='pen'||reveal.checked)return;reveal={ok,checked:true,method:'pen'};stamp(ok);render(false);focusResult()}
function writingResult(p){
 if(!reveal)return '';
 const r=reveal, pos=draft(p.id).part, first=pos!==-1&&pos<p.lines.length-1;
 const next=all[all.indexOf(p)+1];
 let msg='';
 if(r.method==='type'&&!r.ok){const before=r.target.slice(Math.max(0,r.i-5),r.i),after=r.target.slice(r.i,r.i+9);msg=`<p>ต่างครั้งแรกที่อักษรลำดับ ${r.i+1} · ${after?'ต้นฉบับตรงนี้ <b lang="zh-Hans">'+esc(before)+'<u>'+esc(after.charAt(0))+'</u>'+esc(after.slice(1))+'</b>':'ต้นฉบับจบแล้ว'}${r.answer[r.i]?' · คุณพิมพ์ <b lang="zh-Hans">'+esc(r.answer[r.i])+'</b>':' · คำตอบของคุณจบก่อน'}</p>`}
 const title=r.checked?(r.ok?(state.done.includes(p.id)?'เขียนผ่านทั้งข้อแล้ว':'เขียนผ่านช่วงนี้แล้ว'):'บันทึกข้อนี้ไว้สำหรับแก้มือแล้ว'):'เทียบลายมือกับต้นฉบับ';
 return `<section id="write-result" role="region" aria-label="ผลการฝึกเขียน" tabindex="-1" class="feedback ${r.checked&&!r.ok?'miss':''}"><strong class="status ${r.checked&&!r.ok?'no':''}">${title}</strong>${msg}${toggles('read','เฉลย')}${targetLines(p).map(x=>'<div class="verse">'+tri(x)+'</div>').join('')}<div class="callout"><strong>หลักจำ</strong><p>${esc(p.tip)}</p></div><div class="panel-actions">${!r.checked?button('rate','เขียนตรงต้นฉบับ','btn goldbtn','1','check')+button('rate','ยังมีจุดต้องทวน','btn ghost','0'):button('retry','ลองเขียนอีกครั้ง','btn ghost','','brush')+(r.ok?(first?button('nextpart','ฝึกช่วงถัดไป','btn goldbtn'):next?btn(href('write',next.id),'ฝึกข้อถัดไป','goldbtn','brush'):btn('#/vault','ดูความคืบหน้า','goldbtn','shield')):'')} </div></section>`
}
function write(){
 const {p,c}=view;state.wlast=p.id;state.last=p.id;const l=leaf(p),d=draft(p.id);save();const text=expected(p);const pen=state.method==='pen';
 const options=(array,val)=>array.map(([k,label])=>`<option value="${esc(k)}" ${String(k)===String(val)?'selected':''}>${esc(label)}</option>`).join('');
 const parts=[[-1,'ทั้งข้อ · '+norm(p.lines.map(a=>a[0]).join('')).length+' ตัวอักษร'],...p.lines.map((x,i)=>[i,'ช่วงที่ '+(i+1)+' · '+norm(x[0]).length+' ตัวอักษร'+(state.readParts[p.id]?.includes(i)?' ✓':'')])];
 return page(`<section class="scene-banner"><div>${sectionLabel('Scribe’s Hall')}<h1>หอฝึกอักษร</h1><p>เขียนข้อความคัมภีร์จากความจำ แล้วเทียบทีละวรรค</p></div></section><div class="split"><article class="surface"><div class="fields"><label class="field">เลือกบท<select class="selector" id="wchapter">${options(chapters.map(ch=>[ch.n,'บท '+ch.n+' · '+ch.short]),c.n)}</select></label><label class="field">เลือกข้อ<select class="selector" id="wpass">${options(c.passages.map(a=>[a.id,'ข้อ '+a.v+' · '+a.title[0]]),p.id)}</select></label></div><div class="passagehead"><div>${sectionLabel('Memory Practice')}<h2 class="cn" lang="zh-Hans">${esc(p.title[0])}</h2></div>${bookmark(p)}</div>${toggles('prompt','หัวข้อฝึก')}<div class="tri prompt"><div class="py">${p.title[1]}</div><div class="translation">${p.title[2]}</div></div><div class="fields"><label class="field">ขอบเขตที่เขียน<select class="selector" id="wpart">${options(p.lines.length>1?parts:parts.slice(0,1),d.part)}</select></label></div><div class="write-tools" aria-label="วิธีเขียน">${button('method','พิมพ์อักษร','chip '+(!pen?'on':''),'type','keyboard')}${button('method','กระดานปากกา','chip '+(pen?'on':''),'pen','brush')}</div>${pen?`<div class="paperpad"><canvas id="penpad" aria-label="กระดานเขียนด้วยปากกาหรือนิ้ว"></canvas></div><div class="padactions"><span class="inputnote">เขียนได้ด้วย Apple Pencil หรือนิ้ว</span>${button('undo','ย้อนเส้นล่าสุด','smallbtn')}${button('clearink','ล้างกระดาน','smallbtn')}</div>`:`<textarea id="inktext" aria-label="พิมพ์ข้อความจากความจำ" placeholder="พิมพ์ข้อความภาษาจีนที่จำได้…" autocomplete="off" autocorrect="off" spellcheck="false">${esc(l.text)}</textarea><p class="inputnote">ตรวจเฉพาะตัวอักษร เว้นวรรคและเครื่องหมายวรรคตอนได้ตามสะดวก</p>`}<div class="panel-actions">${button(pen?'checkink':'checktext',pen?'เทียบกับต้นฉบับ':'ตรวจข้อความ','btn goldbtn','',pen?'eye':'check')}${button('hint',writeHint?'ซ่อนคำใบ้':'ขออักษรใบ้','btn ghost','','leaf')}</div>${writeHint?`<p class="hint">อักษรแรก <b class="cn">${esc(norm(text)[0])}</b> · เขียน ${norm(text).length} ตัวอักษร</p>`:''}${writingResult(p)}</article><aside class="side"><section class="surface"><h2 class="pane-title">${icon('scroll')} ข้อในบท ${c.n}</h2>${entries(c,p.id,'write')}<div class="panel-actions">${btn(href('read',p.id),'อ่านข้อนี้ก่อน','ghost','book')}</div></section></aside></div>`)
}

function penBoard(canvas,p){
 const l=leaf(p),ctx=canvas.getContext('2d');if(!ctx)return ()=>{};
 let w=1,h=1,current=null,activePointer=null,dirty=false;
 function draw(){
  if(!w||!h)return;ctx.clearRect(0,0,w,h);ctx.strokeStyle=ctx.fillStyle='#163c3d';ctx.lineWidth=2.6;ctx.lineCap=ctx.lineJoin='round';
  for(const line of l.ink){if(!line?.length)continue;const first=line[0];ctx.beginPath();ctx.moveTo(first[0]*w,first[1]*h);for(const [x,y] of line.slice(1))ctx.lineTo(x*w,y*h);ctx.stroke();if(line.length===1){ctx.beginPath();ctx.arc(first[0]*w,first[1]*h,1.4,0,2*Math.PI);ctx.fill()}}
 }
 function size(){const r=canvas.getBoundingClientRect();w=r.width;h=r.height;const ratio=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);draw()}
 function point(e){const r=canvas.getBoundingClientRect();const normCoord=(v,d)=>Math.round(Math.max(0,Math.min(1,v/d))*1000)/1000;return [normCoord(e.clientX-r.left,w),normCoord(e.clientY-r.top,h)]}
 function down(e){if(activePointer!==null||e.button!==0||reveal?.method==='pen')return;e.preventDefault();activePointer=e.pointerId;canvas.setPointerCapture(e.pointerId);current=[point(e)];l.ink.push(current);dirty=true;draw()}
 function move(e){if(e.pointerId!==activePointer||!current)return;e.preventDefault();const pnt=point(e),last=current.at(-1);if(pnt[0]===last[0]&&pnt[1]===last[1])return;current.push(pnt);draw()}
 function end(e){if(e.pointerId!==activePointer)return;activePointer=null;current=null;dirty=false;save()}
 const obs=typeof ResizeObserver==='function'?new ResizeObserver(size):null;obs?.observe(canvas);window.addEventListener('resize',size);
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);size();
 inkInput={draw};
 return ()=>{if(dirty)save();inkInput=null;obs?.disconnect();window.removeEventListener('resize',size);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',end);canvas.removeEventListener('pointercancel',end);canvas.removeEventListener('lostpointercapture',end)}
}
function vaultRow(p){return `<a class="vault-row" href="${href('read',p.id)}"><span class="tileicon">${icon(state.done.includes(p.id)?'shield':'scroll')}</span><div><small>${tag(p)}</small><strong class="cn" lang="zh-Hans">${p.title[0]}</strong></div></a>`}
function vault(){
 const wrong=[...new Set([...state.quizMiss,...state.writeMiss])];
 const lists={miss:wrong,stars:state.stars,done:state.done,all:all.map(p=>p.id)};
 const labels={miss:'ต้องทวน',stars:'ติดดาว',done:'เขียนผ่าน',all:'ทุกข้อ'};
 const metrics=[['shield',state.done.length+'/23','เขียนผ่านทั้งข้อ'],['star',state.stars.length,'ม้วนติดดาว'],['gem',xp(),'คะแนน XP']];
 return page(pageTitle('Scroll Archive','คลังทบทวน','เลือกม้วนที่ติดดาว ข้อที่พลาด หรือกลับไปเขียนบทเดิม')+`<div class="statuschips">${metrics.map(([i,n,s])=>`<div class="metric">${icon(i)}<div><b>${n}</b><span>${s}</span></div></div>`).join('')}</div><div class="surface"><div class="blockhead"><h2>สมุดของฉัน</h2>${button('source','ดูชีทกำหนดสอบ','smallbtn',0,'scroll')}</div><div class="tabs">${Object.keys(lists).map(k=>button('tab',labels[k]+' · '+lists[k].length,'chip '+(k===journalPage?'on':''),k)).join('')}</div>${lists[journalPage].length?'<div class="vault-list">'+lists[journalPage].map(id=>vaultRow(byId.get(id))).join('')+'</div>':'<div class="empty">'+({miss:'เมื่อเขียนหรือตอบพลาด ม้วนนั้นจะมาอยู่ตรงนี้ให้กลับมาฝึกซ้ำ',stars:'แตะดาวบนหน้าบทอ่านหรือหอฝึกอักษรเพื่อเก็บม้วนที่อยากกลับมาอ่าน',done:'เมื่อเขียนถูกทั้งข้อ หรือผ่านครบทุกช่วง ม้วนนั้นจะมาอยู่ที่นี่'}[journalPage]||'')+'</div>'}${journalPage==='miss'&&wrong.length?'<div class="panel-actions">'+button('begin','ทำชุดแก้มือ','btn goldbtn','review','swords')+btn(href('write',state.writeMiss[0]||wrong[0]),'ฝึกเขียนข้อที่ต้องทวน','ghost','brush')+'</div>':''}</div><div class="actions">${btn(href('read',state.last),'กลับไปอ่านข้อล่าสุด','ghost','book')}${btn('#/map','เลือกจากแผนที่','ghost','map')}</div>`)
}
function readRoute(){
 const [name='home',a,b]=(location.hash.replace(/^#\/?/,'')||'home').split('/');
 if(name==='read'||name==='write'){
  const c=byN.get(Number(a));const p=byId.get(a+'-'+b)||c?.passages[0]||byId.get(name==='write'?(state.wlast||state.last):state.last);
  return {name,c:byN.get(p.n),p}
 }
 return {name:['home','map','vault','arena','battle'].includes(name)?name:'home',region:Math.max(0,Math.min(2,(parseInt(a,10)||1)-1))}
}
function setWorld(){
 const cv=document.getElementById('worldmap');if(!cv||!window.mountJadeMap)return;
 dispose=window.mountJadeMap(cv,{active:view.region,onPick:i=>go('#/map/'+(i+1))})
}
function setHero(){
 const hero=document.querySelector('.hero'),art=hero?.querySelector('.hero-art');
 if(!hero||!art||!matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches)return;
 const update=e=>{const r=hero.getBoundingClientRect();art.style.setProperty('--x',((e.clientX-r.left)/r.width-.5)*9+'px');art.style.setProperty('--y',((e.clientY-r.top)/r.height-.5)*7+'px')};
 const reset=()=>{art.style.setProperty('--x','0px');art.style.setProperty('--y','0px')};hero.addEventListener('pointermove',update);hero.addEventListener('pointerleave',reset);dispose=()=>{hero.removeEventListener('pointermove',update);hero.removeEventListener('pointerleave',reset)}
}
function render(moved=true){
 if(dispose){dispose();dispose=null}
 const prev=view;view=readRoute();if(moved){reveal=null;writeHint=false}
 const docTitle={home:'สำนักเมฆคราม',map:'แผนที่คัมภีร์',read:'บทอ่าน',write:'หอฝึกอักษร',arena:'ประลองมังกร',battle:'ด่านประลอง',vault:'คลังทบทวน'};
 document.title='JinGui Quest · '+docTitle[view.name];header();
 main.innerHTML=({home,map:world,read,write,arena,battle,vault}[view.name])();applyPrefs();
 if(view.name==='map')setWorld();if(view.name==='home')setHero();
 if(view.name==='write'&&state.method==='pen'){const cv=document.getElementById('penpad');dispose=penBoard(cv,view.p)}
 if(moved){if(prev.name==='map'&&view.name==='map')return;window.scrollTo({top:0,behavior:'instant'});if(prev.name)main.focus({preventScroll:true})}
}
function setPart(n){const p=view.p;if(!Number.isInteger(n)||n< -1||n>=p.lines.length)return;draft(p.id).part=n;reveal=null;writeHint=false;save();render(false)}
function act(kind,val,el){
 switch(kind){
  case 'source':source(val);break;
  case 'close':sheet.close();break;
  case 'star':{if(!byId.has(val))break;const yes=!state.stars.includes(val);add('stars',val,yes);save();el.classList.toggle('on',yes);el.setAttribute('aria-pressed',yes);el.innerHTML=icon('star')+(yes?'ติดดาวแล้ว':'ติดดาว');toast(yes?'เก็บม้วนไว้ในคลังแล้ว':'นำม้วนออกจากรายการติดดาวแล้ว');break}
  case 'begin':if(['boss','exam','review'].includes(val))newRound(val);break;
  case 'choose':recordChoice(Number(val));break;
  case 'nextq':nextQuestion();break;
  case 'tab':if(['miss','stars','done','all'].includes(val)){journalPage=val;render(false)}break;
  case 'method':if(val!==state.method&&['type','pen'].includes(val)){state.method=val;reveal=null;save();render(false)}break;
  case 'checktext':checkTyped();break;
  case 'checkink':checkInk();break;
  case 'rate':rateInk(val==='1');break;
  case 'hint':writeHint=!writeHint;render(false);break;
  case 'retry':{const l=leaf(view.p);if(state.method==='pen')l.ink=[];else l.text='';writeHint=false;reveal=null;save();render(false);document.getElementById('inktext')?.focus();break}
  case 'undo':case 'clearink':{const l=leaf(view.p);if(!l.ink.length)break;reveal=null;if(kind==='undo')l.ink.pop();else l.ink=[];save();render(false);break}
  case 'nextpart':setPart(draft(view.p.id).part+1);break;
 }
}
document.addEventListener('click',e=>{
 const pref=e.target.closest('[data-pref]');if(pref){const k=pref.dataset.pref;if(prefNames.includes(k)){state.prefs[k]=!state.prefs[k];applyPrefs();save()}return}
 const el=e.target.closest('[data-act]');if(el){act(el.dataset.act,el.dataset.value,el);return}
 if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()}
 if(e.target.closest('.skip')){e.preventDefault();main.focus();main.scrollIntoView()}
});
document.addEventListener('change',e=>{const v=e.target.value;if(e.target.id==='wchapter'&&byN.has(Number(v)))go(href('write',byN.get(Number(v)).passages[0].id));if(e.target.id==='wpass'&&byId.has(v))go(href('write',v));if(e.target.id==='wpart')setPart(Number(v))});
document.addEventListener('input',e=>{if(e.target.id==='inktext'&&view.p){leaf(view.p).text=e.target.value;if(reveal){reveal=null;document.getElementById('write-result')?.remove()}save()}});
window.addEventListener('hashchange',()=>{if(sheet.open)sheet.close();render(true)});
window.addEventListener('pagehide',save);
render();
})();

