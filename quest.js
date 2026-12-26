{
const BANK=window.G3BANK;
const GROUPS=BANK.units.map(u=>({id:"u"+u.n,name:"Unit "+u.n+" · "+u.name,note:u.key.join(" · ")})).concat([{id:"custom",name:"Từ của lớp",note:"Từ vựng do thầy cô thêm"}]);
let RNG = Math.random;
const rnd = n => Math.floor(RNG() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (a, n) => shuffle(a).slice(0, n);
const uniq = a => [...new Set(a)];
const norm = s => String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[.!?,]/g, '').replace(/\s+/g, ' ').trim();

// ---------- parse content ----------
const VOCAB=BANK.units.flatMap(u=>u.words.map(w=>({en:w.w,vi:w.vi,extra:w.extra,cat:'u'+u.n,g:'u'+u.n,act:Math.ceil(u.n/7)})));
const SENTENCES=BANK.questions.filter(q=>q.kind==='Xếp câu').map(q=>({en:q.answer,vi:'',wrong:[],g:'u'+q.unit}));
const QAS=[], ERRORS=[], UNIT_QUIZ=BANK.questions;
// ---------- learning memory (spaced repetition-lite) ----------
const MEM = { data: {}, load() { try { this.data = JSON.parse(localStorage.getItem('wq3_mem') || '{}'); } catch (e) { this.data = {}; } },
  save() { try { localStorage.setItem('wq3_mem', JSON.stringify(this.data)); } catch (e) {} },
  rec(key, ok, info) { if (!key) return; const d = this.data[key] || (this.data[key] = { s: 0, w: 0, info }); d.s++; if (!ok) { d.w++; d.last = Date.now(); } else if (d.w > 0 && RNG() < .5) d.w = Math.max(0, d.w - 1); if (info) d.info = info; this.save(); },
  weight(key) { const d = this.data[key]; if (!d) return 1.4; return 1 + d.w * 1.5 + (d.s < 2 ? .4 : 0); } };
MEM.load();
function wpick(items, keyFn) { let tot = 0; const ws = items.map(it => { const w = MEM.weight(keyFn(it)); tot += w; return w; }); let r = RNG() * tot; for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; }

// custom words from teacher
function loadCustom() {
  for (let i = VOCAB.length - 1; i >= 0; i--) if (VOCAB[i].g === 'custom') VOCAB.splice(i, 1);
  for (let i = SENTENCES.length - 1; i >= 0; i--) if (SENTENCES[i].g === 'custom') SENTENCES.splice(i, 1);
  const txt = (typeof SETTINGS !== 'undefined' && SETTINGS.custom) || ''; let nw = 0, ns = 0;
  for (const raw of txt.split('\n')) { const l = raw.trim(); if (!l || l.startsWith('#')) continue;
    if (l.includes('|')) { const [en, vi] = l.split('|').map(x => x.trim()); if (en && vi && en.split(' ').length >= 2 && en.split(' ').length <= 10) { SENTENCES.push({ en, vi, wrong: [], g: 'custom' }); ns++; } }
    else if (l.includes('=')) { const [en, vi] = l.split('=').map(x => x.trim()); if (en && vi && en.length <= 30) { VOCAB.push({ en, vi, cat: 'custom', g: 'custom', act: 1 }); nw++; } } }
  return [nw, ns]; }
// Settings (filter)
const SETTINGS = { groups: Object.fromEntries(GROUPS.map(g => [g.id, true])), diff: 'normal', tts: true, sfx: true, music: false, timer: false, big: true, extra: true, hint: true };
function loadSettings() { try { Object.assign(SETTINGS, JSON.parse(localStorage.getItem('wq3_settings') || '{}')); for (const g of GROUPS) if (!(g.id in SETTINGS.groups)) SETTINGS.groups[g.id] = true; } catch (e) {} }
function saveSettings() { try { localStorage.setItem('wq3_settings', JSON.stringify(SETTINGS)); } catch (e) {} }
loadSettings(); loadCustom();
const gOn = g => SETTINGS.groups[g] !== false;
const anyOn = gs => gs.some(gOn);

function vocabPool(filterFn) { return VOCAB.filter(v => gOn(v.g) && (SETTINGS.extra||!v.extra) && (!filterFn || filterFn(v))); }
function distractVocab(v, field, n = 3) {
  let same = VOCAB.filter(x => x.cat === v.cat && norm(x[field]) !== norm(v[field]) && norm(x.vi) !== norm(v.vi) && norm(x.en) !== norm(v.en));
  if (same.length < n) same = same.concat(VOCAB.filter(x => x.cat !== v.cat && norm(x.vi) !== norm(v.vi) && norm(x.en) !== norm(v.en)));
  return uniq(shuffle(same).map(x => x[field])).filter(t => norm(t) !== norm(v[field])).slice(0, n);
}
function mc(o) { // build multiple choice with shuffled options
  const opts = shuffle(uniq([o.answer, ...o.wrong]).slice(0, (o.n || 4)));
  return Object.assign({ mode: 'mc', options: opts }, o);
}

function clockSVG(h, m) {
  const ma = m * 6, ha = (h % 12) * 30 + m * .5;
  let ticks = ''; for (let i = 0; i < 12; i++) { const a = i * 30 * Math.PI / 180; ticks += `<line x1="${50 + 38 * Math.sin(a)}" y1="${50 - 38 * Math.cos(a)}" x2="${50 + 44 * Math.sin(a)}" y2="${50 - 44 * Math.cos(a)}" stroke="#2b2140" stroke-width="${i % 3 ? 2 : 4}"/>`; }
  let nums = ''; for (let i = 1; i <= 12; i++) { const a = i * 30 * Math.PI / 180; nums += `<text x="${50 + 31 * Math.sin(a)}" y="${53.5 - 31 * Math.cos(a)}" font-size="9" text-anchor="middle" fill="#2b2140" font-weight="700">${i}</text>`; }
  return `<svg class="clock" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="#fff8e7" stroke="#2b2140" stroke-width="4"/>${ticks}${nums}<line x1="50" y1="50" x2="${50 + 22 * Math.sin(ha * Math.PI / 180)}" y2="${50 - 22 * Math.cos(ha * Math.PI / 180)}" stroke="#e2435b" stroke-width="5" stroke-linecap="round"/><line x1="50" y1="50" x2="${50 + 35 * Math.sin(ma * Math.PI / 180)}" y2="${50 - 35 * Math.cos(ma * Math.PI / 180)}" stroke="#2b2140" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="3.5" fill="#2b2140"/></svg>`;
}
const KMAP={'Từ vựng':'vocab','Nghe':'listen','Nhìn hình':'picture','Ngữ pháp':'grammar','Dịch câu':'translate','Xếp câu':'order','Số đếm':'number','Chữ cái':'letter','Đếm hình':'count','Số nhiều':'plural','Thời gian':'time','Ngữ âm':'phonics','Đọc hiểu':'reading'};
const BASE=BANK.questions, BYID=new Map(BASE.map(q=>[q.id,q]));
const RECENT=[];
const pool=()=>BASE.filter(q=>gOn('u'+q.unit)&&(SETTINGS.extra||!q.extra));
const picTag=(word,cls='')=>WQ_QART.tag(word,cls);
const visualWord=v=>!!WQ_QART.words[v.en];
function countArt(word,n){return '<div class="herd">'+Array.from({length:n},()=>'<span class="count-item">'+picTag(word,'tiny')+'</span>').join('')+'</div>';}
function adapted(q,tiles=false){
 const kind=KMAP[q.kind], c=q.context; let html='', visualCount;
 if(c){switch(c.type){case'art':html=picTag(c.word);break;case'count':html=countArt(c.word,c.n);visualCount=c.n;break;case'number':html='<div class="cal"><span>'+esc(c.n)+'</span></div>';break;case'letter':html='<div class="cal"><span>'+esc(c.letter)+'</span></div>';break;case'clock':html=clockSVG(c.h,c.m);break;case'text':html='<div class="reading">'+esc(c.text)+'</div>';break;}}
 const out={kind,mode:'mc',prompt:q.kind,text:q.prompt,answer:q.answer,options:shuffle(q.options),explain:q.hint,html,requiresVisual:!!c,visualCount,key:'g3:'+q.id,groups:['u'+q.unit],info:q.prompt+' → '+q.answer,listen:kind==='listen',speak:q.say||null};
 if(tiles&&kind==='order'){out.mode='order';out.tiles=shuffle(q.answer.split(' '));out.text='Chạm các từ theo đúng thứ tự.';}
 return out;
}
function customQ(v,k){
 const common={kind:k,prompt:QKIND_VI[k]||'Từ vựng',key:'v:'+v.en,groups:[v.g],info:v.en+' = '+v.vi,explain:v.en+' = '+v.vi};
 if(k==='spell')return {...common,mode:'type',text:v.vi,answer:v.en};
 if(k==='missing'){const idx=rnd(v.en.length),a=v.en[idx].toLowerCase();return mc({...common,text:v.en.slice(0,idx)+'_'+v.en.slice(idx+1),answer:a,wrong:sample('abcdefghijklmnopqrstuvwxyz'.split('').filter(x=>x!==a),3)});}
 if(k==='speak')return {...common,mode:'type',text:'Gõ từ tiếng Anh: '+v.vi,answer:v.en};
 if(k==='listenvi')return mc({...common,text:'Nghe và chọn nghĩa.',listen:true,speak:v.en,answer:v.vi,wrong:distractVocab(v,'vi')});
 if(k==='piclisten'){const p=vocabPool(x=>x.en!==v.en&&PIC_WORDS[x.en]);const a=sample(uniq(p.map(x=>x.en)),3);if(a.length===3&&PIC_WORDS[v.en])return mc({...common,text:'Nghe và chọn hình.',listen:true,speak:v.en,answer:v.en,wrong:a,picOpts:true,hideLabels:true});}
 return mc({...common,kind:'vocab',text:v.en,answer:v.vi,wrong:distractVocab(v,'vi')});
}
function genQuestion(kind,ctx={}){
 let p=pool(), vp=vocabPool(ctx.vf), cp=SENTENCES.filter(s=>s.g==='custom'&&gOn(s.g));
 if(!p.length&&!vp.length&&!cp.length){SETTINGS.groups.u1=true; p=pool();vp=vocabPool();}
 let k=kind;
 if(k==='any') {const options=uniq(p.map(q=>KMAP[q.kind])).concat(['spell','missing','match','complete','error','qa','listenvi','piclisten']);k=pick(options);}
 if(k==='easy')k=pick(['vocab','picture','number','letter']);
 if((!SETTINGS.tts||!TTS.ok)&&['listen','listenvi','piclisten'].includes(k))k='vocab';
 let result=null;
 if(k==='match'&&vp.length){let pairs=[];for(const v of shuffle(vp)){if(pairs.every(x=>x[0]!==v.en&&x[1]!==v.vi))pairs.push([v.en,v.vi]);if(pairs.length===4)break;}if(pairs.length>=3)result={kind:k,mode:'match',prompt:'Nối từ với nghĩa',text:'Chạm một từ rồi chọn nghĩa tương ứng.',pairs,answer:pairs.map(x=>x.join(' = ')).join('; '),explain:pairs.map(x=>x.join(' = ')).join(' · '),groups:uniq(vp.filter(v=>pairs.some(x=>x[0]===v.en)).map(v=>v.g))};}
 if(!result&&['spell','missing','listenvi','piclisten','speak'].includes(k)&&vp.length){let vv=vp.filter(v=>k==='missing'?/^[a-z]{3,18}$/i.test(v.en):k==='piclisten'?!!PIC_WORDS[v.en]:true);if(vv.length)result=customQ(wpick(vv,x=>'v:'+x.en),k);}
 if(!result&&k==='order'&&cp.length&&(!p.length||RNG()<.15)){let s=pick(cp);result={kind:k,mode:'order',prompt:'Xếp câu',text:s.vi,answer:s.en,tiles:shuffle(s.en.split(' ')),groups:['custom'],explain:s.en,key:'s:'+s.en,info:s.en+' = '+s.vi};}
 if(!result&&vp.some(v=>v.g==='custom')&&(!p.length||RNG()<.1)&&['vocab','qa','translate'].includes(k))result=customQ(pick(vp.filter(v=>v.g==='custom')),'vocab');
 if(!result&&p.length){
  let selected=p.filter(q=>k==='quest'||k==='qa'?['grammar','reading','count','time','picture'].includes(KMAP[q.kind]):k==='complete'||k==='error'?KMAP[q.kind]==='grammar'&&q.prompt.includes('___'):KMAP[q.kind]===k);
  if(!selected.length)selected=p;
  const fresh=selected.filter(q=>!RECENT.includes(q.id));if(fresh.length)selected=fresh;
  const topical=selected.filter(q=>(ctx.topic||ctx.topics||[]).includes('u'+q.unit));if(topical.length&&RNG()<.6)selected=topical;
  let q=wpick(selected,x=>'g3:'+x.id); RECENT.push(q.id); if(RECENT.length>50)RECENT.shift();
  result=adapted(q,RNG()<.65);
  if((k==='complete'||k==='error')&&q.kind==='Ngữ pháp'&&q.prompt.includes('___')){
   result.kind=k;
   if(k==='complete'){result.mode='type';result.prompt='Điền từ còn thiếu';}
   else {let bad=pick(q.options.filter(o=>o!==q.answer));result.prompt='Tìm cách sửa đúng';result.text=q.prompt.replace('___','【'+bad+'】');}
  }
 }
 if(!result&&vp.length)result=customQ(pick(vp),'vocab');
 if(!result&&cp.length){let s=pick(cp);result={kind:'order',mode:'order',prompt:'Xếp câu',text:s.vi,answer:s.en,tiles:shuffle(s.en.split(' ')),groups:['custom'],explain:s.en};}
 if(!valid(result)){let row=p.find(q=>valid(adapted(q)));if(row)return adapted(row);if(vp.length>=1)return customQ(pick(vp),'vocab');return adapted(BASE[0]);}
 return result;
}
const GEN=[['envi','vocab'],['vien','vocab'],['spell','spell'],['order','order'],['clock','time']].map(([id,kind])=>({id,kind,gen:ctx=>genQuestion(kind,ctx)}));
function visualComplete(q) {
  if (!q) return false;
  if (q.picOpts && (!q.options || q.options.some(o=>!picTag(PIC_WORDS[o],'option-art')))) return false;
  if (Number.isInteger(q.visualCount)) return (String(q.html || '').match(/class="count-item"/g)||[]).length === q.visualCount && q.visualCount>0;
  const needs = q.requiresVisual || /^(Đây là gì\?|Nhìn hình|Nhìn lá cờ|Đếm số con vật|Đọc thời khóa biểu|Đọc bưu thiếp|Đọc hiểu:|Xem lịch|Đọc lịch|What time is it\?)/i.test(q.prompt || '');
  return !needs || /class="(?:question-art|px qflag|clock|cal|reading|sched|herd)\b/.test(q.html || '');
}
function valid(q) {
  if (!visualComplete(q)) return false;
  if (q.mode === 'mc') { if (!q.options || q.options.length < 2) return false; if (!q.options.includes(q.answer)) return false; if (new Set(q.options).size !== q.options.length) return false; return true; }
  if (q.mode === 'order') return q.tiles.join(' ') === q.answer || q.tiles.slice().sort().join('|') === q.answer.split(' ').sort().join('|');
  if (q.mode === 'pick') return q.tiles.includes(q.answer);
  if (q.mode === 'type') return !!q.answer;
  if (q.mode === 'speak') return !!q.answer;
  if (q.mode === 'match') return q.pairs.length >= 3 && new Set(q.pairs.map(p => p[0])).size === q.pairs.length && new Set(q.pairs.map(p => p[1])).size === q.pairs.length;
  return false;
}
function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
function speechMatch(target, heard) { const t = norm(target).replace(/'/g, ''), h = norm(heard).replace(/'/g, ''); if (!h) return false; if (h.includes(t)) return true;
  if (t.split(' ').length <= 2) return h.split(' ').some((_, i, A) => { const w = A.slice(i, i + t.split(' ').length).join(' '); return 1 - lev(w, t) / Math.max(w.length, t.length) >= .75; });
  const tw = t.split(' '), hw = new Set(h.split(' ')); return tw.filter(w => hw.has(w)).length / tw.length >= .75; }
function checkAnswer(q, given) {
  if (q.mode === 'speak') return speechMatch(q.answer, given || '');
  if (q.mode === 'match') return given <= 1;
  if (q.mode === 'type') return (q.accept || [q.answer]).some(a => norm(a) === norm(given));
  if (q.mode === 'order') return norm(given) === norm(q.answer);
  return given === q.answer;
}

// ===== PIXEL SPRITES =====
const PAL = { k: '#1a1423', w: '#ffffff', W: '#efe8da', g: '#9a98ac', G: '#54526a', r: '#e2435b', R: '#9c1f3a', o: '#f28c28', y: '#ffd23f', Y: '#c99a10', l: '#8fe388', n: '#2f9e44', N: '#1d5e2c', c: '#6fe7f5', b: '#3b82f6', B: '#1e3a8a', p: '#b56cf0', P: '#5b2a86', m: '#ff8fc7', M: '#d14f95', s: '#f8cfa4', S: '#d9965b', h: '#8a5a32', H: '#4a2a16', u: '#c9f3ff', z: '#2a1a3a', t: '#3fb6a8', T: '#1f6f66', x: '#ff5a1f', v: '#ffe9a8' };
const SPR = {
hero: `
................
.....kkkkkk.....
....kHHHHHHk....
...kHHHHHHHHk...
...kHHHHHHHHk...
...kHssssssHk...
...kskksskksk...
...kssssssssk...
....kssmmssk....
.....kkkkkk.....
....kwrrrrwk....
...kwwkrrkwwk...
...kswwwwwwsk...
....kbbkkbbk....
....kbbkkbbk....
....kkk..kkk....`,
monitor: `
................
....kkkkkkkk....
...kyyyyyyyyk...
...kHHHHHHHHk...
...kHHHHHHHHk...
...kHssssssHk...
...kskksskksk...
...kssssssssk...
....ksskkssk....
.....kkkkkk.....
....kwrrrrwk....
...kwyykkwwwk...
...kswyywwwsk...
....kbbkkbbk....
....kbbkkbbk....
....kkk..kkk....`,
runner: `
................
......kkkkk.....
.....krrrrrk....
....krrrrrrrkk..
....kHHHHHHHrrk.
....kHssssssk...
....kskksskk....
....kssssssk....
.....kssssk.....
....kkkkkkkk....
...kwwnnnnwwk...
..ksk.wwww.ksk..
.....kbbbbk.....
....kbbkkbbk....
...kwwk..kwwk...
...kkk....kkk...`,
teacher: `
................
.....kkkkkk.....
....kGGGGGGk....
...kGGGGGGGGk...
...kGsssssGGk...
...kskkskksSk...
...kwkwwkwkSk...
...kskkskksSk...
...kssshhsssk...
....kshhhhsk....
....kkkkkkkk....
...kbbwrrwbbk...
..kbbbwrrwbbbk..
..ksbbwwwwbbsk..
...kGGGkkGGGk...
...kkkk..kkkk...`,
chick: `
................
................
.......kk.......
......krrk......
.....kyyyyk.....
....kyyyyyyk....
....kykyykyk....
...okyyyyyyk....
..oooykyyyyk....
...okyyyyyyyk...
....kyyyyyyyk...
....kyyyyyyyk...
.....kyyyyyk....
......kkkkk.....
......o...o.....
.....oo..oo.....`,
pig: `
................
................
...kk......kk...
..kmMk....kMmk..
..kmmmkkkkmmmk..
..kmmmmmmmmmmk..
.kmmkkmmmmkkmmk.
.kmmmmmmmmmmmmk.
.kmmmmkkkkmmmmk.
.kmmmkMkkMkmmmk.
.kmmmmkkkkmmmmk.
.kmmmmmmmmmmmmk.
..kmmmmmmmmmmk..
...kMkkkkkkMk...
...kMk....kMk...
...kkk....kkk...`,
cow: `
................
..kk........kk..
..kWk.kkkk.kWk..
...kkkWWWWkkk...
..kWWWWkkWWWWk..
.kWWkkWWWWkkWWk.
.kWWkWWkkWWkWWk.
.kWWWWWWWWWWWWk.
..kWkkkWWkkkWk..
..kmmmmmmmmmmk..
..kmkmmmmmmkmk..
..kmmmmmmmmmmk..
...kkkkkkkkkk...
...kWk....kWk...
...kGk....kGk...
...kkk....kkk...`,
turtle: `
................
................
................
................
.....kkkkkk.....
....kNnNnNnk....
...knNnNnNnNk...
..knNnNnNnNnNkkk
..kNnNnNnNnNnkll
.kkkkkkkkkkkkklk
.kllkllllllkllkk
..kk.kllk.kk.k..
.....kkkk.......
................
................
................`,
ghost: `
................
.....kkkkkk.....
....kwwwwwwk....
...kwwwwwwwwk...
..kwwwwwwwwwwk..
..kwwkkwwkkwwk..
..kwwkkwwkkwwk..
..kwwwwwwwwwwk..
..kwwwwkkwwwwk..
..kwwwkuukwwwk..
..kwwwwkkwwwwk..
..kwwwwwwwwwwk..
..kwwwwwwwwwwk..
..kwwkwwwkwwwk..
..kwk.kwk.kwk...
..kk...k...kk...`,
ant: `
................
................
...k.......k....
....k.....k.....
.....kkkkk......
....kRRRRRk.....
....kRwRwRk.kkk.
....kRRRRRkkRRRk
.....kkkkkkRRRRk
....kkRRRRkRRRRk
...k.kRRRRk.kkk.
..k.k.kkkk.k....
.....k....k.k...
....k......k....
................
................`,
gorilla: `
................
.....kkkkkk.....
....kGGGGGGk....
...kGGGGGGGGk...
...kGgggggggGk..
...kGgkggkggGk..
...kGggggggGGk..
..kkGgkkkkgGGkk.
.kGGGgggggggGGGk
kGGGkGGGGGGkGGGk
kGGk.kGGGGk.kGGk
kGGk.kGGGGk.kGGk
kgggkkGGGGkkgggk
.kkkkGGkkGGkkkk.
....kGGk.kGGk...
....kkkk.kkkk...`,
chilli: `
................
.........nn.....
........nNNn....
.......knnk.....
......krrrrk....
.....krrrrrrk...
....krrwrrwrrk..
....krrkrrkrrk..
....krrrrrrrrk..
....krrkkkkrrk..
.....krrrrrrk...
.....krrrrrk....
......krrrk.....
......krrk......
.......kk.......
................`,
shark: `
................
................
.......kk.......
......kbbk......
.....kbbbk......
...kkbbbbbkkk...
..kbbbbbbbbbbkk.
.kbbkbbbbbbbbbbk
kbbbbbbbbbbbbbkk
kwkwkwkwbbbbbk.k
.kwwwwwwwbbbbbk.
..kwkwkwwwbbbbbk
...kkkkkkkkkkkk.
................
................
................`,
durian: `
................
.......nn.......
......kNNk......
...k.kkkkkk.k...
..kYkyyyyyykYk..
..kyyYyyyyYyyk..
.kYyykyyyykyyYk.
.kyyykyyyykyyyk.
.kYyyyyyyyyyyYk.
.kyyyykkkkyyyyk.
.kYyyyyyyyyyyYk.
..kyyYyyyyYyyk..
..kYkyyyyyykYk..
...k.kkkkkk.k...
................
................`,
lava: `
................
................
................
.......kk.......
......kxxk......
.....kxyyxk.....
....kxxyyxxk....
...kxxwxxwxxk...
...kxxkxxkxxk...
..kxxxxxxxxxxk..
..kxxxxkkxxxxk..
.kRxxxxxxxxxxRk.
.kRRxxxxxxxxRRk.
kRRRRRRRRRRRRRRk
kkkkkkkkkkkkkkkk
................`,
chips: `
................
...kkkkkkkkkk...
...krkrkrkrkk...
...krrrrrrrrk...
...kryyyyyyrk...
...kyykyykyyk...
...kyyyyyyyyk...
...kyyykkyyyk...
...kyyyyyyyyk...
...krrrrrrrrk...
...krwwrrwwrk...
...krrrrrrrrk...
...kkkkkkkkkk...
....kk....kk....
....kk....kk....
................`,
robot: `
................
.......kk.......
.......ky.......
....kkkkkkkk....
...kggggggggk...
...kgccggccgk...
...kgccggccgk...
...kggggggggk...
...kgkkkkkkgk...
....kkkkkkkk....
..kkgggggggkkk..
.kgkgggrrgggkgk.
.kgkggggggggkgk.
..k.kggggggk.k..
....kgk..kgk....
....kkk..kkk....`,
tsunami: `
................
.........kkkk...
.......kkbbbbk..
......kbbccccbk.
.....kbbcwwkcbk.
....kbbcwk..kk..
...kbbbcwk......
..kbbbbbcwk.....
..kbbkbbbcwk....
.kbbbbbbbbccwk..
.kbbbkkkbbbbcwk.
kbbbbbbbbbbbbbcw
kBBBBBBBBBBBBBBk
kkkkkkkkkkkkkkkk
................
................`,
meteor: `
................
............kk..
..........kooo..
........kooyk...
.......koyok....
.....kkkkok.....
....kGGGGk......
...kGgGGGGk.....
..kGGGGGgGGk....
..kGkkGGkkGk....
..kGGGGGGGGk....
..kGGgkkkGGk....
...kGGGGGGk.....
....kkkkkk......
................
................`,
alien: `
................
.....k....k.....
......k..k......
.....kllllk.....
....kllllllk....
...kllllllllk...
..kllkkllkkllk..
..klkkkllkkkllk.
..kllkkllkkllk..
...kllllllllk...
....kllkkllk....
.....kllllk.....
....kpppppppk...
...kpkpppppkpk..
....k.kp.pk.k...
......kk.kk.....`,
neutron: `
................
.......kk.......
....c..kk..c....
.....kkkkkk.....
....kuuuuuuk....
...kuwwccwwuk...
.kkuwcbbbbcwukk.
kccucbBBBBbcuccc
.kkuwcbbbbcwukk.
...kuwwccwwuk...
....kuuuuuuk....
.....kkkkkk.....
....c..kk..c....
.......kk.......
................
................`,
saturn: `
................
................
......kkkk......
....kkyyyykk....
...kyyoyyyyyk...
.kkkkkkkkkkkkkk.
kvvvvvvvvvvvvvvk
.kkkYyyyyyyyykk.
...kYoyyyyyoyk..
...kyyykkyyyyk..
....kkyyyyykk...
......kkkk......
................
................
................
................`,
sun: `
................
...y...yy...y...
....y..yy..y....
.....kkkkkk.....
..y.kyyyyyyk.y..
...kyyyyyyyyk...
yykyykyyyykyykyy
yykyykyyyykyykyy
...kyyyyyyyyk...
...kyyrkkryyk...
..y.kyyyyyyk.y..
.....kkkkkk.....
....y..yy..y....
...y...yy...y...
................
................`,
mini_hole: `
................
.....pp..pp.....
...pp.kkkk.pp...
..p..kzzzzk..p..
....kzPPPPzk....
.p.kzPkkkkPzk.p.
..kzPkkkkkkPzk..
.pkzPkkkkkkPzkp.
..kzPkkkkkkPzk..
.p.kzPkkkkPzk.p.
....kzPPPPzk....
..p..kzzzzk..p..
...pp.kkkk.pp...
.....pp..pp.....
................
................`,
buffalo: `
................
.W............W.
.WW..........WW.
..WW.kkkkkk.WW..
...WkGGGGGGkW...
...kGGGGGGGGk...
..kGGkkGGkkGGk..
..kGGrkGGkrGGk..
..kGGGGGGGGGGk..
...kGGggggGGk...
...kGgkggkgGk...
...kGggggggGk...
...kGGGGGGGGk...
..kGGGGGGGGGGk..
..kGGk....kGGk..
..kkkk....kkkk..`,
core: `
................
.......kk.......
....kkkccckk....
...kccccccccck..
..kcGGcccccGGck.
..kcGkkcccGkkck.
.kccGkcwwcGkcck.
.kcccccwwccccck.
.kccccccccccccck
.kcccckkkkcccck.
..kcccccccccck..
..kcGcccccccGk..
...kcccccccck...
....kkkcckkk....
.......kk.......
................`,
blackhole: `
................
..pp...pp...pp..
.p..ppkkkkpp..p.
...pkkzzzzkkp...
..pkzzPPPPzzkp..
.pkzPPmmmmPPzkp.
.kzPmmkkkkmmPzk.
pkzPmkkkkkkmPzkp
pkzPmkwkkwkmPzkp
.kzPmkkkkkkmPzk.
.pkzPmmkkmmPzkp.
..pkzzPPPPzzkp..
...pkkzzzzkkp...
.p..ppkkkkpp..p.
..pp...pp...pp..
................`,
};
// map node + misc icons (12x12)
const ICO = {
battle: `
..........kk
.........kWk
........kWk.
..kk...kWk..
..kgk.kWk...
...kgkWk....
....kgk.....
...kkhgk....
..khk.kgk...
.khk...kk...
kkk.........
............`,
elite: `
...kkkkkk...
..kwwwwwwk..
.kwwwwwwwwk.
.kwkkwwkkwk.
.kwkkwwkkwk.
.kwwwkkwwwk.
..kwwwwwwk..
...kwkwkk...
...kkkkkk...
.kr......rk.
..kr....rk..
............`,
shop: `
....kkkk....
...k....k...
...k....k...
.kkkkkkkkkk.
.kyyyyyyyyk.
.kyyykkyyyk.
.kyykyykyyk.
.kyyykkkyyk.
.kyykyykyyk.
.kyyykkyyyk.
.kkkkkkkkkk.
............`,
rest: `
.....k......
....kok.....
....kok.k...
...koyokok..
..koyyyoyok.
..koyyyyyok.
...kooyook..
..khkkkkkhk.
.khhhkkhhhk.
..kkkkkkkk..
............
............`,
event: `
...kkkkkk...
..kccccccck.
..kckkkkcck.
..kkk..kcck.
......kcck..
.....kcck...
.....kcck...
.....kkkk...
.....kcck...
.....kcck...
.....kkkk...
............`,
treasure: `
............
..kkkkkkkk..
.khhhhhhhhk.
.khhhhhhhhk.
.kkkkyykkkk.
.khhhkyhhhk.
.khhhhhhhhk.
.khhhhhhhhk.
.kkkkkkkkkk.
............
............
............`,
boss: `
............
.y...y...y..
.yk.kyk.ky..
.yykyyykyy..
.yyyyyyyyy..
.yyryyyryy..
.yyyyyyyyy..
.kkkkkkkkk..
............
............
............
............`,
heart: `
............
.kkk...kkk..
krrrk.krrrk.
krwrrkrrrrk.
krrrrrrrrrk.
krrrrrrrrrk.
.krrrrrrrk..
..krrrrrk...
...krrrk....
....krk.....
.....k......
............`,
coin: `
............
...kkkkk....
..kyyyyyk...
.kyyvyyyyk..
.kyvyyYyyk..
.kyyyyYyyk..
.kyyyyYyyk..
.kyyyyyyyk..
..kyyyyyk...
...kkkkk....
............
............`,
shield: `
............
.kkkkkkkkk..
.kbbbbbbbk..
.kbccbbbbk..
.kbcbbbbbk..
.kbbbbbbbk..
..kbbbbbk...
..kbbbbbk...
...kbbbk....
....kbk.....
.....k......
............`,
bolt: `
............
......kkk...
.....kyyk...
....kyyk....
...kyyykkk..
..kyyyyyyk..
..kkkyyyk...
....kyyk....
...kyyk.....
...kyk......
...kk.......
............`,
};
// render grids to data URLs (cached)
const SPRITE_URL = {};
function gridToURL(str, scale, remap) {
  const rows = str.trim().split('\n'); const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const x = c.getContext('2d');
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const col = PAL[remap && remap[r[i]] || r[i]]; if (col) { x.fillStyle = col; x.fillRect(i * scale, j * scale, scale, scale); } } });
  return c.toDataURL();
}
const SKINS = [{ id: 'base', n: 'Mặc định', need: 0, map: null }, { id: 'gold', n: 'Áo Vàng Hoàng Gia', need: 2, map: { w: 'y', W: 'v' } }, { id: 'ninja', n: 'Ninja Bóng Đêm', need: 4, map: { w: 'G', b: 'k', r: 'P', s: 'S' } }, { id: 'pink', n: 'Tóc Hồng Cá Tính', need: 6, map: { H: 'M', h: 'm', G: 'm' } }, { id: 'hero', n: 'Siêu Anh Hùng', need: 9, map: { w: 'r', b: 'B', r: 'y' } }, { id: 'alien', n: 'Người Sao Hỏa', need: 12, map: { s: 'l', S: 'n', w: 'c' } }];
function skinURL(name, skin) { if (window.WQ_ART && WQ_ART.sprites[name]) return WQ_ART.sprites[name]; const S = SKINS.find(x => x.id === skin); if (!S || !S.map) return spr(name); const k = name + '@' + skin; if (!SPRITE_URL[k]) SPRITE_URL[k] = gridToURL(SPR[name], 8, S.map); return SPRITE_URL[k]; }
function spr(name) { if (window.WQ_ART && WQ_ART.sprites[name]) return WQ_ART.sprites[name]; if (!SPRITE_URL[name]) SPRITE_URL[name] = SPR[name] ? gridToURL(SPR[name], 8) : (typeof PIC !== 'undefined' && PIC[name]) ? gridToURL(PIC[name], 10) : gridToURL(SPR.ghost, 8); return SPRITE_URL[name]; }
function ico(name) { if (window.WQ_ART && WQ_ART.icons[name]) return WQ_ART.icons[name]; const k = 'i:' + name; if (!SPRITE_URL[k]) SPRITE_URL[k] = gridToURL(ICO[name] || ICO.event, 6); return SPRITE_URL[k]; }
// ===== vocabulary pictures (12x12) =====
const PIC = {
apple: `
.....kk.....
.....kh.nn..
...kkkkknnk.
..krrrrrrk..
.krrwrrrrrk.
.krwrrrrrrk.
.krrrrrrrrk.
.krrrrrrrrk.
.krrrrrrrRk.
..krrrrrRk..
...kkRkkk...
............`,
banana: `
............
.........kk.
........kyk.
.......kyyk.
......kyyyk.
....kkyyyk..
..kkyyyyk...
.kyyyyykk...
kyyyyykk....
kYyykk......
.kkk........
............`,
cake: `
.....r......
.....k......
...kkkkkk...
..kmmmmmmk..
..kwwwwwwk..
.kkkkkkkkkk.
.khhhhhhhhk.
.kmmmmmmmmk.
.khhhhhhhhk.
.kkkkkkkkkk.
............
............`,
grapes: `
......nn....
.....kn.....
...kkkkkk...
..kpkppkpk..
..kppkppk...
...kpkppk...
...kppkpk...
....kppk....
....kpk.....
.....k......
............
............`,
icecream: `
....kkkk....
...kmmmmk...
..kmmwmmmk..
..kmmmmmmk..
..kkkkkkkk..
...kYyYyk...
...kyYyYk...
....kYyk....
....kyYk....
.....kk.....
............
............`,
bread: `
............
...kkkkkk...
..kYYYYYYk..
.kYyyyyyyYk.
.kYyvyyyyYk.
.kYyyyyyyYk.
.kYyyyyyvYk.
.kYyyyyyyYk.
.kkkkkkkkkk.
............
............
............`,
fish: `
............
............
....kkkk....
..kkbbbbk..k
.kbbbbbbbkkb
kbwkbbbbbbbk
kbbbbbbbbbkb
.kccbbbbkkkb
..kkcccck..k
....kkkk....
............
............`,
cat: `
............
.k......k...
.kk....kk...
.kokkkkok...
.kooooook...
.kokoookok..
.kooooooook.
.koookkoook.
..koooooook.
..kokkkkok..
..kk....kk..
............`,
dog: `
............
.kk....kk...
khhk..khhk..
khhkkkkhhk..
.khhhhhhk...
.khkhhkhk...
.khhhhhhk...
.khhkkhhk...
..khhhhk....
..khhhhhkk..
..khkkhkhk..
..kk..kk....`,
duck: `
............
....kkk.....
...kyyyk....
...kykyk....
..okyyyk....
.ooky..k....
..kkyyyykk..
..kyyyyyyyk.
..kyyyyyyk..
...kyyyyk...
....kkkk....
....o..o....`,
guitar: `
..........kk
.........kGk
........kGk.
.......khk..
....kkkhk...
...kooohk...
..koookok...
.kookkook...
.kokkkok....
.koooook....
..kkkkk.....
............`,
bike: `
............
............
......kkk...
.....k..k...
..kkkkkkk...
..k..k.k....
.kkk.kkkk...
k.k.kk.k.k..
k.k.kk.k.k..
k...kk...k..
.kkk..kkk...
............`,
book: `
............
.kkkkkkkkkk.
.kbbbbkbbbbk
.kbwwbkbwwbk
.kbbbbkbbbbk
.kbwwbkbwwbk
.kbbbbkbbbbk
.kbbbbkbbbbk
.kkkkkkkkkkk
............
............
............`,
moon: `
....kkk.....
...kyyk.....
..kyyk......
.kyyk.......
.kyyk.......
.kyyk.......
.kyyyk......
..kyyyk..k..
..kyyyykkyk.
...kyyyyyk..
....kkkkk...
............`,
star: `
.....kk.....
.....yy.....
....kyyk....
kkkkyyyykkkk
.kyyyyyyyyk.
..kyyyyyyk..
...kyyyyk...
..kyykkyyk..
..kyk..kyk..
..kk....kk..
............
............`,
house: `
.....kk.....
....krrk....
...krrrrk...
..krrrrrrk..
.krrrrrrrrk.
kkkkkkkkkkkk
.kwwwwwwwwk.
.kwbbwhhwwk.
.kwbbwhhwwk.
.kwwwwhhwwk.
.kkkkkkkkkk.
............`,
tree: `
....kkkk....
..kknnnnkk..
.knnlnnnnnk.
.knnnnnlnnk.
knlnnnnnnnnk
knnnnnlnnnnk
.knnnnnnnnk.
..kkkhhkkk..
....khhk....
....khhk....
...kkkkkk...
............`,
rain: `
............
....kkkk....
..kkggggkk..
.kgggggggk..
kggwgggggkk.
kgggggggggk.
.kkkkkkkkk..
..b..b..b...
.b..b..b....
............
..b..b..b...
............`,
cloud: `
............
............
....kkkk....
..kkwwwwk...
.kwwwwwwwkk.
kwwwwwwwwwwk
kwwwgwwwwwgk
.kggggggggk.
..kkkkkkkk..
............
............
............`,
water: `
............
..kkkkkkkk..
..kuwuuuuk..
..kccccuck..
..kcccccck..
..kcwccccck.
..kccccccck.
..kccccccck.
...kccccck..
...kkkkkkk..
............
............`,
juice: `
.......kk...
......kr....
..kkkkkrkk..
..kwwwwrwk..
..koooooko..
..kooowook..
..koooooook.
..koooooook.
...kooooook.
...kkkkkkkk.
............
............`,
candy: `
............
............
..k......k..
.kyk.kk.kyk.
.kyykrrkyyk.
..kkrwrrkk..
.kyykrrkyyk.
.kyk.kk.kyk.
..k......k..
............
............
............`,
lollipop: `
...kkkk.....
..krmrmk....
.kmrmrmrk...
.krmwmrmk...
.kmrmrmrk...
..krmrmk....
...kkkk.....
....kh......
....kh......
....kh......
....kk......
............`,
pizza: `
............
.kkkkkkkkkk.
.kYYYYYYYYk.
..kyryyyrk..
..kyyyryyk..
...kyryyk...
...kyyyrk...
....kyyk....
....kyk.....
.....k......
............
............`,
chicken: `
............
...kkkk.....
..khhhhk....
.khhhhhhk...
.khhhhhhk...
.khhhhhhk...
..khhhhk....
...kkkwk....
......kwk...
.....kwwk...
.....kkk....
............`,
ball: `
....kkkk....
..kkwwwwkk..
.kwwkkkwwwk.
.kwkkkkkwwk.
kwwkkkwwwwwk
kwwwwwwwkkwk
kwkkwwwkkkwk
kwkkwwwwkwwk
.kwwwkkwwwk.
.kwwkkkwwwk.
..kkwwwwkk..
....kkkk....`,
pencil: `
..........kk
.........kmk
........kyyk
.......kyyk.
......kyyk..
.....kyyk...
....kyyk....
...kyyk.....
..kvvk......
..kkk.......
.kk.........
............`,
piano: `
............
............
.kkkkkkkkkk.
.kwkwkwkwwk.
.kwkwkwkwwk.
.kwkwkwkwwk.
.kwwwwwwwwk.
.kwwwwwwwwk.
.kkkkkkkkkk.
.kk......kk.
............
............`,
clock: `
...kkkkkk...
..kwwwwwwk..
.kwwwkwwwwk.
kwwwwkwwwwwk
kwwwwkwwwwwk
kwwwwkkkkwwk
kwwwwwwwwwwk
kwwwwwwwwwwk
.kwwwwwwwwk.
..kwwwwwwk..
...kkkkkk...
............`,
listen: `
....kkkk....
..kkGGGGkk..
.kGk....kGk.
kGk......kGk
kGk......kGk
kGk......kGk
kkkk....kkkk
krrk....krrk
krrk....krrk
krrk....krrk
kkkk....kkkk
............`,
heal: `
............
......kkk...
.....krrrk..
....krrrrk..
...kwkrrrk..
..kwwwkrk...
.kwwwwwk....
.kwwwwk.....
.kwwwk......
..kkk.......
............
............`,
magnify: `
..kkkk......
.kcuuck.....
kcuwuuck....
kcwuuuck....
kcuuuuck....
.kcuuck.....
..kkkkhk....
......khk...
.......khk..
........khk.
.........kk.
............`,
};
function pic(name) { const k = 'p:' + name; if (!SPRITE_URL[k]) SPRITE_URL[k] = PIC[name] ? gridToURL(PIC[name], 6) : SPR[name] ? gridToURL(SPR[name], 8) : ico(name); return SPRITE_URL[k]; }
function cardArt(st) { const art = window.WQ_ART && (WQ_ART.cards[st.id] || WQ_ART.cards[st.img] || WQ_ART.cards[st.art]); if (art) return `<img class="card-art" src="${art}" alt="" draggable="false">`; if (window.WQ_ART && WQ_ART.sprites[st.img]) return `<img class="card-art" src="${WQ_ART.sprites[st.img]}" alt="" draggable="false">`; return st.img && (PIC[st.img] || SPR[st.img]) ? `<img class="px" src="${pic(st.img)}" alt="" draggable="false">` : icoImg(st.art); }
// vocabulary word -> picture name (PIC or SPR)
const PIC_WORDS = WQ_QART.words;

// Accurate, deliberate diagrammatic flags (not pixel art or generated guesses).
const FLAG = Object.fromEntries(['Japan','Viet Nam','Thailand','France','Italy','Germany','Russia','America','Singapore','Britain','Australia','China','Malaysia'].map(c=>[c,true]));
function flagURL(c) {
 const rect=(x,y,w,h,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
 const circle=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
 const star=(x,y,r,n=5,f='#fff',rot=-90,inner=.4)=>`<polygon fill="${f}" points="${Array.from({length:n*2},(_,i)=>{const a=(rot+i*180/n)*Math.PI/180;const z=r*(i%2?inner:1);return (x+z*Math.cos(a))+','+(y+z*Math.sin(a))}).join(' ')}"/>`;
 const uk=`<svg width="60" height="40" viewBox="0 0 60 40"><rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="white" stroke-width="10"/><path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="white" stroke-width="14"/><path d="M30 0V40M0 20H60" stroke="#C8102E" stroke-width="8"/></svg>`;
 const w=120,h=80;let body='';
 const bands=(colors,vertical=false)=>colors.map((f,i)=>vertical?rect(i*w/colors.length,0,w/colors.length,h,f):rect(0,i*h/colors.length,w,h/colors.length,f)).join('');
 switch(c){
 case 'Japan':body=rect(0,0,w,h,'white')+circle(60,40,22,'#bc002d');break;
 case 'Viet Nam':body=rect(0,0,w,h,'#da251d')+star(60,40,24,5,'#ff0');break;
 case 'Thailand':body=rect(0,0,w,80,'#A51931')+rect(0,13.33,w,53.34,'white')+rect(0,26.66,w,26.68,'#2D2A4A');break;
 case 'France':body=bands(['#0055A4','white','#EF4135'],true);break;
 case 'Italy':body=bands(['#009246','white','#CE2B37'],true);break;
 case 'Germany':body=bands(['#000','#DD0000','#FFCE00']);break;
 case 'Russia':body=bands(['white','#0039A6','#D52B1E']);break;
 case 'Britain':body=`<g transform="scale(2)">${uk}</g>`;break;
 case 'America':body=bands(Array.from({length:13},(_,i)=>i%2?'white':'#B31942'))+rect(0,0,48,80*7/13,'#0A3161');for(let j=0;j<9;j++)for(let i=0;i<(j%2?5:6);i++)body+=star(4+i*8+(j%2?4:0),3+j*4.6,1.8);break;
 case 'Singapore':body=bands(['#EF3340','white'])+circle(22,20,14,'white')+circle(27,20,12,'#EF3340');for(let i=0;i<5;i++)body+=star(33+8*Math.cos((-90+i*72)*Math.PI/180),20+8*Math.sin((-90+i*72)*Math.PI/180),3.7);break;
 case 'Australia':body=rect(0,0,w,h,'#012169')+uk+star(30,60,10,7)+star(93,15,5,7)+star(77,38,6,7)+star(108,31,6,7)+star(96,65,6,7)+star(99,45,3,5);break;
 case 'China':body=rect(0,0,w,h,'#DE2910')+star(20,20,12,5,'#FFDE00')+[[39,8],[48,17],[48,30],[39,39]].map(([x,y])=>star(x,y,4.2,5,'#FFDE00',Math.atan2(20-y,20-x)*180/Math.PI)).join('');break;
 case 'Malaysia':body=bands(Array.from({length:14},(_,i)=>i%2?'white':'#CC0001'))+rect(0,0,60,80*8/14,'#010066')+circle(24,23,17,'#FFCC00')+circle(30,23,14,'#010066')+star(43,23,13,14,'#FFCC00',-90,.47);break;
 }
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`);
}
// ===== HERO ANIMATION FRAMES (row overrides on the 16x16 base) =====
const HERO_FRAMES = {
  hero: { blink: { 6: '...kssssssssk...' }, hurt: { 6: '...kssssssssk...', 8: '....ksskkssk....' },
    atk: { 8: '....ksskkssk....', 10: '....kwrrrrwk.yyk', 11: '...kwwkrrkwwwssk', 12: '...kswwwwwwk....' },
    win: { 9: '..s..kkkkkk..s..', 10: '..kskwrrrrwksk..', 12: '....kwwwwwwk....' } },
  monitor: { blink: { 6: '...kssssssssk...' }, hurt: { 6: '...kssssssssk...', 8: '....ksskkssk....' },
    atk: { 8: '....ksskkssk....', 10: '....kwrrrrwk.bbk', 11: '...kwyykkwwwssk.', 12: '...kswyywwwk....' },
    win: { 9: '..s..kkkkkk..s..', 10: '..kskwrrrrwksk..', 12: '....kwyywwwk....' } },
  runner: { blink: { 6: '....kssssssk....' }, hurt: { 6: '....kssssssk....', 8: '.....kskksk.....' },
    atk: { 8: '.....kskksk.....', 10: '...kwwnnnnwwkssk', 11: '..ksk.wwww......' },
    win: { 9: '..s.kkkkkkkk.s..', 10: '..kskwnnnnwksk..', 11: '......wwww......' } },
  teacher: { blink: { 6: '...kwwwwwwwSk...' }, hurt: { 6: '...kwwwwwwwSk...', 8: '...ksskkksssk...' },
    atk: { 8: '...ksskkksssk...', 10: '....kkkkkkkk..yy', 11: '...kbbwrrwbbk.y.', 12: '..kbbbwrrwbbbkss', 13: '..ksbbwwwwbbk...' },
    win: { 10: '.s..kkkkkkkk..s.', 11: '.kskbwrrwbbksk..', 12: '..kbbbwrrwbbbk..', 13: '..kbbbwwwwbbbk..' } },
};
function heroSrc(frame = 'idle') { const name = CHARS[RUN.char].spr, skin = RUN.skin || 'base'; if (window.WQ_ART && WQ_ART.sprites[name]) {
  const action = window.WQ_ACTION, key = ({idle:'idle-a',blink:'blink',atk:'attack',hurt:'hurt',win:'victory',guard:'guard',windup:'windup',follow:'follow'})[frame] || frame;
  return (action && action.frame(name,key)) || skinURL(name,skin);
} const F = HERO_FRAMES[name] && HERO_FRAMES[name][frame]; if (!F) return skinURL(name, skin);
  const k = `${name}@${skin}#${frame}`; if (!SPRITE_URL[k]) { const rows = SPR[name].trim().split('\n'); for (const [i, r] of Object.entries(F)) rows[+i] = r; const S = SKINS.find(x => x.id === skin); SPRITE_URL[k] = gridToURL(rows.join('\n'), 8, S && S.map); } return SPRITE_URL[k]; }

// ===== BACKGROUND SCENES (SVG) =====
const SCENE_URL = {};
function sceneSVG(act) {
  const r = mulberry32(act * 977 + 13); const R = (a, b) => a + r() * (b - a); const W = 800, H = 600; let s = '';
  if (act === 1) {
    s += `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#173b3a"/><stop offset=".55" stop-color="#3f7a5c"/><stop offset="1" stop-color="#f0b46a"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#sk)"/>`;
    s += `<circle cx="610" cy="250" r="46" fill="#ffe08a" opacity=".9"/>`;
    for (let i = 0; i < 40; i++) s += `<rect x="${R(0, W)}" y="${R(0, 200)}" width="2" height="2" fill="#fff" opacity="${R(.2, .7)}"/>`;
    s += `<path d="M0 360 L90 250 L170 320 L260 220 L360 330 L460 240 L560 320 L660 230 L800 340 L800 600 L0 600Z" fill="#244f3c"/>`;
    s += `<path d="M0 410 Q120 340 240 400 T480 390 T800 380 L800 600 L0 600Z" fill="#2f6b45"/>`;
    for (let i = 0; i < 7; i++) { const x = 40 + i * 115 + R(-20, 20), y = 410 + R(-15, 10), w = R(40, 60); s += `<rect x="${x}" y="${y}" width="${w}" height="${w * .7}" fill="#e9d6b0"/><path d="M${x - 8} ${y} L${x + w / 2} ${y - w * .55} L${x + w + 8} ${y}Z" fill="#9c3a2a"/><rect x="${x + w * .4}" y="${y + w * .3}" width="${w * .22}" height="${w * .4}" fill="#5a3a20"/>`; if (r() < .6) s += `<rect x="${x + w * .1}" y="${y + w * .15}" width="${w * .18}" height="${w * .18}" fill="#ffd23f"/>`; }
    for (let i = 0; i < 9; i++) { const x = R(0, W), y = R(440, 480); s += `<rect x="${x - 3}" y="${y}" width="6" height="22" fill="#4a2a16"/><circle cx="${x}" cy="${y - 4}" r="${R(14, 20)}" fill="#1d5e2c"/>`; }
    s += `<rect y="490" width="${W}" height="110" fill="#3d7a3a"/><rect y="490" width="${W}" height="6" fill="#5aa04a"/>`;
  } else if (act === 2) {
    s += `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140c24"/><stop offset=".7" stop-color="#3a1d48"/><stop offset="1" stop-color="#b8456a"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#sk)"/>`;
    for (let i = 0; i < 60; i++) s += `<rect x="${R(0, W)}" y="${R(0, 260)}" width="2" height="2" fill="#fff" opacity="${R(.2, .8)}"/>`;
    s += `<circle cx="140" cy="110" r="38" fill="#f4ecc8"/><circle cx="156" cy="100" r="34" fill="#1c1030" opacity=".9"/>`;
    let x = -10; while (x < W) { const w = R(50, 110), h = R(120, 300); s += `<rect x="${x}" y="${500 - h}" width="${w}" height="${h}" fill="#241536"/>`; for (let wy = 500 - h + 14; wy < 480; wy += 22) for (let wx = x + 8; wx < x + w - 12; wx += 16) if (r() < .45) s += `<rect x="${wx}" y="${wy}" width="8" height="10" fill="${r() < .8 ? '#ffcf5a' : '#6fe7f5'}" opacity="${R(.5, 1)}"/>`; x += w + R(4, 14); }
    x = -20; while (x < W) { const w = R(70, 140), h = R(60, 150); s += `<rect x="${x}" y="${510 - h}" width="${w}" height="${h}" fill="#170d24"/>`; x += w + R(0, 10); }
    s += `<rect y="505" width="${W}" height="95" fill="#2a2030"/><rect y="505" width="${W}" height="5" fill="#ff8c42" opacity=".6"/>`; for (let i = 0; i < 10; i++) s += `<rect x="${i * 90 + 20}" y="548" width="44" height="6" fill="#ffd23f" opacity=".5"/>`;
  } else if (act === 3) {
    s += `<rect width="${W}" height="${H}" fill="#06061a"/>`;
    s += `<circle cx="200" cy="180" r="220" fill="#3b1a6a" opacity=".35"/><circle cx="620" cy="380" r="260" fill="#0f4a6a" opacity=".3"/>`;
    for (let i = 0; i < 160; i++) { const z = R(1, 3); s += `<rect x="${R(0, W)}" y="${R(0, H)}" width="${z}" height="${z}" fill="${r() < .85 ? '#fff' : '#6fe7f5'}" opacity="${R(.3, 1)}"/>`; }
    s += `<circle cx="640" cy="130" r="54" fill="#e0a85a"/><ellipse cx="640" cy="130" rx="96" ry="16" fill="none" stroke="#f6dca0" stroke-width="7" transform="rotate(-14 640 130)"/>`;
    s += `<circle cx="110" cy="420" r="30" fill="#c9443a"/><circle cx="100" cy="412" r="6" fill="#9c2a22"/>`;
    s += `<ellipse cx="400" cy="640" rx="560" ry="150" fill="#2a2a44"/><ellipse cx="400" cy="640" rx="560" ry="150" fill="none" stroke="#4a4a6a" stroke-width="4"/>`; for (let i = 0; i < 8; i++) s += `<ellipse cx="${R(60, 740)}" cy="${R(520, 580)}" rx="${R(16, 34)}" ry="${R(5, 9)}" fill="#1c1c30"/>`;
  } else {
    s += `<rect width="${W}" height="${H}" fill="#cdb894"/><rect y="0" width="${W}" height="120" fill="#bca682"/><rect y="505" width="${W}" height="95" fill="#5a3a26"/><rect y="505" width="${W}" height="6" fill="#7a5236"/>`;
    s += `<rect x="150" y="250" width="500" height="210" fill="#1f4a33" stroke="#7a4a2a" stroke-width="12"/><text x="400" y="310" fill="#f4f4e8" font-family="Pixelify Sans,monospace" font-size="38" text-anchor="middle" opacity=".9">FINAL EXAM</text><text x="400" y="360" fill="#f4f4e8" font-family="Be Vietnam Pro,sans-serif" font-size="21" text-anchor="middle" opacity=".75">S1 + be + adj-er + than + S2</text><text x="400" y="405" fill="#ffd23f" font-family="Be Vietnam Pro,sans-serif" font-size="20" text-anchor="middle" opacity=".7">eat → ate · run → ran · swim → swam</text><rect x="170" y="452" width="80" height="8" fill="#eee" opacity=".6"/>`;
    s += `<rect x="40" y="300" width="70" height="95" fill="#fff" opacity=".75"/><rect x="48" y="312" width="54" height="6" fill="#e2435b" opacity=".7"/><rect x="48" y="326" width="40" height="5" fill="#2b2140" opacity=".4"/><rect x="48" y="338" width="48" height="5" fill="#2b2140" opacity=".4"/>`;
    s += `<circle cx="730" cy="320" r="34" fill="#fff" stroke="#2b2140" stroke-width="5"/><line x1="730" y1="320" x2="730" y2="296" stroke="#2b2140" stroke-width="4"/><line x1="730" y1="320" x2="748" y2="326" stroke="#e2435b" stroke-width="4"/>`;
    for (let i = 0; i < 5; i++) s += `<rect x="${i * 170 + 20}" y="520" width="120" height="14" fill="#8a5a32"/><rect x="${i * 170 + 30}" y="534" width="8" height="50" fill="#4a2a16"/><rect x="${i * 170 + 122}" y="534" width="8" height="50" fill="#4a2a16"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${s}</svg>`;
}
function sceneURL(act) { if (window.WQ_ART && WQ_ART.scenes[act]) return WQ_ART.scenes[act]; if (!SCENE_URL[act]) SCENE_URL[act] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sceneSVG(act)); return SCENE_URL[act]; }

// ===== CARDS / RELICS / POTIONS / ENEMIES / CHARACTERS =====
// q: loại câu hỏi. Hiệu ứng: dmg, hits, block, heal, draw, energy, str, weak, vuln, burn, aoe, exhaust, comboDmg
const CARDS = {
  punch:   { n: 'Đấm Từ Vựng', c: 1, t: 'atk', q: 'vocab', dmg: 6, up: { dmg: 9 }, r: 0, art: 'battle', img: 'punch' },
  guard:   { n: 'Khiên Ngữ Pháp', c: 1, t: 'def', q: 'grammar', block: 5, up: { block: 8 }, r: 0, art: 'shield', img: 'guard' },
  listen:  { n: 'Tai Thính', c: 1, t: 'atk', q: 'listen', dmg: 8, up: { dmg: 11 }, r: 0, art: 'battle', img: 'listen' },
  order:   { n: 'Xếp Câu Thần Chưởng', c: 2, t: 'atk', q: 'order', dmg: 12, block: 5, up: { dmg: 15, block: 7 }, r: 0, art: 'bolt', img: 'tree' },
  twin:    { n: 'Song Quyền', c: 1, t: 'atk', q: 'vocab', dmg: 4, hits: 2, up: { dmg: 6 }, r: 1, art: 'battle', img: 'ball' },
  bash:    { n: 'Cú Húc Của Trâu', c: 2, t: 'atk', q: 'grammar', dmg: 12, vuln: 2, up: { dmg: 15, vuln: 3 }, r: 1, art: 'battle', img: 'buffalo' },
  clock:   { n: 'Đồng Hồ Báo Thức', c: 1, t: 'atk', q: 'time', dmg: 6, draw: 1, up: { dmg: 9 }, r: 1, art: 'bolt', img: 'clock' },
  milktea: { n: 'Trà Sữa Trân Châu', c: 1, t: 'skill', q: 'vocab', heal: 5, exhaust: 1, up: { heal: 8 }, r: 1, art: 'heart', img: 'juice' },
  spell:   { n: 'Chính Tả Kiếm', c: 2, t: 'atk', q: 'spell', dmg: 17, up: { dmg: 23 }, r: 1, art: 'battle', img: 'pencil' },
  qa:      { n: 'Hỏi Nhanh Đáp Gọn', c: 1, t: 'atk', q: 'qa', dmg: 7, up: { dmg: 10 }, r: 1, art: 'battle', img: 'ghost' },
  magnify: { n: 'Kính Lúp Bắt Lỗi', c: 1, t: 'atk', q: 'error', dmg: 4, weak: 2, up: { dmg: 7, weak: 3 }, r: 1, art: 'event', img: 'magnify' },
  translate:{ n: 'Phiên Dịch Viên', c: 1, t: 'def', q: 'translate', block: 6, draw: 1, up: { block: 9 }, r: 1, art: 'shield', img: 'book' },
  lemon:   { n: 'Nước Chanh', c: 0, t: 'skill', q: 'easy', energy: 1, exhaust: 1, up: { energy: 2 }, r: 1, art: 'bolt', img: 'water' },
  shell:   { n: 'Mai Rùa', c: 1, t: 'def', q: 'vocab', block: 8, up: { block: 11 }, r: 1, art: 'shield', img: 'turtle' },
  chilli:  { n: 'Ớt Tử Thần', c: 1, t: 'atk', q: 'vocab', burn: 5, up: { burn: 8 }, r: 2, art: 'rest', img: 'chilli' },
  compare: { n: 'Sức Mạnh Số Nhiều', c: 1, t: 'skill', q: 'plural', str: 2, up: { str: 3 }, r: 2, art: 'bolt', img: 'gorilla' },
  timemac: { n: 'Cỗ Máy Thời Gian', c: 2, t: 'atk', q: 'time', dmg: 11, comboX2: 3, up: { dmg: 14 }, r: 2, art: 'bolt', img: 'clock' },
  tsunami: { n: 'Sóng Thần', c: 2, t: 'atk', q: 'qa', dmg: 9, aoe: 1, up: { dmg: 13 }, r: 2, art: 'battle', img: 'tsunami' },
  wall:    { n: 'Tường Thành Chính Tả', c: 2, t: 'def', q: 'spell', block: 15, up: { block: 20 }, r: 2, art: 'shield', img: 'house' },
  combo:   { n: 'Combo Phá Đảo', c: 1, t: 'atk', q: 'any', comboDmg: 4, up: { comboDmg: 6 }, r: 2, art: 'bolt', img: 'star' },
  panadol: { n: 'Lọ Hồi Phục', c: 1, t: 'skill', q: 'translate', heal: 9, exhaust: 1, up: { heal: 13 }, r: 2, art: 'heart', img: 'heal' },
  book:    { n: 'Mở Sách Giáo Khoa', c: 1, t: 'skill', q: 'easy', draw: 3, up: { c: 0 }, r: 2, art: 'event', img: 'book' },
  dodge:   { n: 'Lộn Nhào', c: 1, t: 'def', q: 'qa', block: 6, weak: 1, up: { block: 9 }, r: 2, art: 'shield', img: 'cat' },
  blackhole:{ n: 'Hố Đen Mini', c: 3, t: 'atk', q: 'spell', dmg: 32, up: { dmg: 42 }, r: 3, art: 'bolt', img: 'mini_hole' },
  whip:    { n: 'Roi Thần', c: 2, t: 'atk', q: 'grammar', dmg: 4, hits: 4, up: { hits: 5 }, r: 3, art: 'battle', img: 'pencil' },
  cows:    { n: 'Đàn Bò Hộ Vệ', c: 2, t: 'skill', q: 'order', heal: 6, str: 3, exhaust: 1, up: { str: 4 }, r: 3, art: 'heart', img: 'cow' },
  invade:  { n: 'Xâm Chiếm Mặt Trời', c: 2, t: 'atk', q: 'translate', dmg: 20, aoe: 1, exhaust: 1, up: { dmg: 28 }, r: 3, art: 'rest', img: 'sun' },
  lava:    { n: 'Năng Lượng Dung Nham', c: 1, t: 'skill', q: 'any', str: 3, selfDmg: 4, up: { str: 4 }, r: 3, art: 'rest', img: 'lava' },
  matchc:  { n: 'Nối Từ Liên Hoàn', c: 1, t: 'atk', q: 'match', dmg: 5, hits: 2, up: { dmg: 7 }, r: 1, art: 'bolt', img: 'grapes' },
  matchd:  { n: 'Lá Chắn Ghép Đôi', c: 1, t: 'def', q: 'match', block: 10, up: { block: 14 }, r: 2, art: 'shield', img: 'candy' },
  shout:   { n: 'Hét To Tiếng Anh', c: 1, t: 'atk', q: 'speak', dmg: 11, up: { dmg: 15 }, r: 2, art: 'bolt', img: 'listen' },
  wind:    { n: 'Nhanh Hơn Gió', c: 0, t: 'atk', q: 'vocab', dmg: 5, draw: 1, up: { dmg: 8 }, r: 3, art: 'bolt', img: 'runner' },
};
Object.assign(CARDS,{
  vision:{n:'Mắt Thần',c:1,t:'atk',q:'picture',dmg:9,up:{dmg:13},r:1,art:'battle',img:'punch'},
  herd:{n:'Triệu Hồi Linh Thú',c:2,t:'atk',q:'count',dmg:5,hits:3,up:{dmg:7},r:2,art:'battle',img:'bash'},
  digits:{n:'Lá Chắn Con Số',c:1,t:'def',q:'number',block:9,up:{block:13},r:1,art:'battle',img:'guard'},
  alphabet:{n:'Phong Ấn Chữ Cái',c:1,t:'skill',q:'letter',draw:2,energy:1,exhaust:1,up:{draw:3},r:2,art:'battle',img:'book'},
  phonics:{n:'Sóng Âm Ma Pháp',c:1,t:'atk',q:'phonics',dmg:8,weak:1,up:{dmg:11,weak:2},r:1,art:'battle',img:'listen'},
  plural:{n:'Phân Thân',c:2,t:'atk',q:'plural',dmg:4,hits:3,up:{dmg:6},r:2,art:'battle',img:'twin'},
  reading:{n:'Sách Cổ Huyền Bí',c:2,t:'def',q:'reading',block:13,draw:1,up:{block:17},r:2,art:'battle',img:'translate'},
  missing:{n:'Mảnh Ghép Tia Chớp',c:1,t:'atk',q:'missing',dmg:8,draw:1,up:{dmg:11},r:1,art:'battle',img:'spell'},
  listenvi:{n:'Vọng Âm',c:1,t:'skill',q:'listenvi',heal:6,exhaust:1,up:{heal:9},r:1,art:'battle',img:'milktea'},
  piclisten:{n:'Mắt Tai Liên Kết',c:1,t:'atk',q:'piclisten',dmg:10,vuln:1,up:{dmg:14},r:2,art:'battle',img:'listen'},
  complete:{n:'Kiếm Câu Hoàn Chỉnh',c:2,t:'atk',q:'complete',dmg:15,up:{dmg:21},r:2,art:'battle',img:'spell'},
  rune:{n:'Cổ Ngữ Hồi Sinh',c:2,t:'skill',q:'reading',heal:12,exhaust:1,up:{heal:16},r:3,art:'battle',img:'panadol'},
  numberstorm:{n:'Bão Số',c:2,t:'atk',q:'number',dmg:14,aoe:1,up:{dmg:19},r:3,art:'battle',img:'tsunami'},
  mirror:{n:'Khiên Hình Ảnh',c:1,t:'def',q:'picture',block:10,draw:1,up:{block:14},r:2,art:'battle',img:'guard'},
});
const RARITY = ['Khởi đầu', 'Thường', 'Hiếm', 'Huyền thoại'];
const QKIND_VI = { picture:'Nhìn hình',count:'Đếm hình',number:'Số đếm',letter:'Chữ cái',phonics:'Ngữ âm',plural:'Số nhiều',reading:'Đọc hiểu',missing:'Điền chữ',listenvi:'Nghe chọn nghĩa',piclisten:'Nghe chọn hình',complete:'Điền từ', vocab: 'Từ vựng', listen: 'Nghe', spell: 'Chính tả', grammar: 'Ngữ pháp', qa: 'Hỏi–đáp', order: 'Xếp câu', translate: 'Dịch câu', time: 'Xem giờ', error: 'Tìm lỗi', any: 'Ngẫu nhiên', easy: 'Dễ', match: 'Nối từ', speak: 'Nói' };
function cardStat(id, up) { const b = CARDS[id]; return Object.assign({ id }, b, up ? b.up : {}); }
function cardDesc(id, up) {
  const s = cardStat(id, up), p = [];
  if (s.dmg) p.push(`Gây <b>${s.dmg}</b>${s.hits ? ` × ${s.hits}` : ''} sát thương${s.aoe ? ' lên <b>TẤT CẢ</b>' : ''}`);
  if (s.comboDmg) p.push(`Gây <b>${s.comboDmg}</b> × Combo sát thương`);
  if (s.block) p.push(`+<b>${s.block}</b> Khiên`);
  if (s.heal) p.push(`Hồi <b>${s.heal}</b> máu`);
  if (s.str) p.push(`+<b>${s.str}</b> Sức mạnh`);
  if (s.vuln) p.push(`Địch <b>Yếu Đuối</b> ${s.vuln} lượt`);
  if (s.weak) p.push(`Địch <b>Run Rẩy</b> ${s.weak} lượt`);
  if (s.burn) p.push(`Đốt <b>${s.burn}</b> (cay!)`);
  if (s.draw) p.push(`Rút <b>${s.draw}</b> lá`);
  if (s.energy) p.push(`+<b>${s.energy}</b> Năng lượng`);
  if (s.comboX2) p.push(`Combo ≥ ${s.comboX2}: x2 sát thương`);
  if (s.selfDmg) p.push(`Mất ${s.selfDmg} máu`);
  if (s.exhaust) p.push('<i>Dùng 1 lần/trận</i>');
  return p.join('. ') + '.';
}

function cardShort(id, up) { const s = cardStat(id, up), p = [];
  if (s.dmg) p.push(`⚔${s.dmg}${s.hits ? '×' + s.hits : ''}${s.aoe ? ' tất cả' : ''}`); if (s.comboDmg) p.push(`⚔${s.comboDmg}×combo`); if (s.block) p.push(`🛡${s.block}`); if (s.heal) p.push(`❤${s.heal}`); if (s.str) p.push(`💪${s.str}`);
  if (s.burn) p.push(`🔥${s.burn}`); if (s.weak) p.push(`😰${s.weak}`); if (s.vuln) p.push(`💔${s.vuln}`); if (s.draw) p.push(`🃏+${s.draw}`); if (s.energy) p.push(`⚡+${s.energy}`); return p.join(' '); }
const RELICS = {
  scarf:    { n: 'Khăn Quàng Đỏ', d: 'Đầu mỗi trận: +6 Khiên.', r: 0, ic: '🧣' },
  notebook: { n: 'Sổ Đầu Bài', d: 'Mỗi câu trả lời đúng: +1 Khiên.', r: 0, ic: '📒' },
  shoes:    { n: 'Giày Chạy 70km', d: 'Thưởng "Nhanh" x2. Lượt đầu rút thêm 1 lá.', r: 0, ic: '👟' },
  whipR:    { n: 'Thước Gỗ Của Thầy', d: 'Mỗi khi Combo đạt 5, 10, 15...: +1 Sức mạnh.', r: 0, ic: '📏' },
  milktea:  { n: 'Ly Trà Sữa Lớn', d: 'Thắng trận: hồi 5 máu.', r: 1, ic: '🥤' },
  ruler:    { n: 'Thước Kẻ Của Phúc', d: 'Đầu mỗi trận: +1 Sức mạnh.', r: 1, ic: '📐' },
  conan:    { n: 'Kính Lúp Conan', d: 'Câu trắc nghiệm: tự loại 1 đáp án sai.', r: 1, ic: '🔍' },
  eraser:   { n: 'Cục Tẩy Thần Kì', d: 'Câu sai đầu tiên mỗi trận: được làm lại.', r: 1, ic: '✨' },
  hourglass:{ n: 'Đồng Hồ Cát', d: '+8 giây cho mỗi câu hỏi.', r: 1, ic: '⏳' },
  cake:     { n: 'Bánh Sinh Nhật', d: 'Nhặt: +10 máu tối đa.', r: 1, ic: '🎂' },
  mexchilli:{ n: 'Ớt Mexico', d: 'Đòn tấn công đầu tiên mỗi trận x2 sát thương.', r: 1, ic: '🌶' },
  lemonade: { n: 'Bình Nước Chanh', d: 'Lượt đầu mỗi trận: +1 Năng lượng.', r: 1, ic: '🍋' },
  piggy:    { n: 'Heo Đất', d: 'Thắng trận: +12 vàng.', r: 1, ic: '🐷' },
  bag:      { n: 'Cặp Sách Mới', d: 'Lượt đầu mỗi trận: rút thêm 2 lá.', r: 1, ic: '🎒' },
  flash:    { n: 'Thẻ Ghi Nhớ', d: 'Trả lời đúng câu về từ bạn TỪNG SAI (trong Sổ tay): x2 sát thương/khiên.', r: 1, ic: '🃏' },
  panadolR: { n: 'Vỉ Panadol', d: 'Khi sắp gục: hồi 40% máu (1 lần).', r: 2, ic: '💊' },
  headset:  { n: 'Tai Nghe Xịn', d: 'Thẻ Nghe & Hỏi–đáp: +4 sát thương.', r: 2, ic: '🎧' },
  pencil:   { n: 'Bút Chì Vàng', d: 'Thẻ Chính tả & Xếp câu: +6 sát thương/khiên.', r: 2, ic: '✏' },
  ring:     { n: 'Vòng Sao Thổ', d: 'Đầu mỗi lượt: +3 Khiên.', r: 2, ic: '💫' },
  atom:     { n: 'Nguyên Tử Bền Vững', d: 'Trả lời sai chỉ làm Combo giảm một nửa.', r: 2, ic: '⚛' },
  gamepad:  { n: 'Tay Cầm Game', d: 'Mỗi lượt rút thêm 1 lá.', r: 3, ic: '🎮' },
  neutron:  { n: 'Sao Neutron', d: '+1 Năng lượng mỗi lượt.', r: 3, ic: '✴' },
  crown:    { n: 'Vương Miện Lớp Trưởng', d: '+1 Năng lượng mỗi lượt. Bớt 5 giây mỗi câu.', r: 3, ic: '👑' },
  durianR:  { n: 'Sầu Riêng Thơm', d: 'Đầu mỗi trận: Đốt 6 lên tất cả kẻ địch.', r: 3, ic: '🍈' },
};
const POTIONS = {
  heal:   { n: 'Nước Chanh Mát Lạnh', d: 'Hồi 15 máu.', ic: '🍹' },
  energy: { n: 'Cốc Trà Sữa', d: '+2 Năng lượng.', ic: '🥤' },
  block:  { n: 'Hộp Cơm Trưa', d: '+12 Khiên.', ic: '🍱' },
  fire:   { n: 'Lọ Ớt Tử Thần', d: '12 sát thương lên tất cả kẻ địch.', ic: '🌶' },
  str:    { n: 'Hộp Sữa Bò', d: '+3 Sức mạnh trong trận.', ic: '🥛' },
  draw:   { n: 'Sách Bài Tập', d: 'Rút 3 lá.', ic: '📘' },
  cheat:  { n: 'Phao Cứu Sinh', d: 'Câu hỏi tiếp theo sẽ được gợi ý đáp án.', ic: '📜' },
};

const CHARS = {
  student: { sk: ['✋ Giơ tay', 'Câu hỏi tiếp theo: loại bớt 2 đáp án sai (hoặc được gợi ý)'], n: 'Học Sinh Mới', spr: 'hero', hp: 68, relic: 'scarf', deck: ['punch', 'punch', 'vision', 'phonics', 'guard', 'guard', 'digits', 'guard', 'listen', 'order'], d: 'Cân bằng. Khăn quàng đỏ: +6 Khiên đầu trận.' },
  monitor: { sk: ['📢 Giữ trật tự', '+12 Khiên ngay lập tức'], n: 'Lớp Trưởng', spr: 'monitor', hp: 74, relic: 'notebook', deck: ['punch', 'punch', 'vision', 'guard', 'guard', 'digits', 'mirror', 'translate', 'magnify', 'order'], d: 'Phòng thủ chắc. Mỗi câu đúng +1 Khiên.' },
  runner:  { sk: ['💨 Tăng tốc', '+1 Năng lượng và rút 1 lá'], n: 'Vua Tốc Độ', spr: 'runner', hp: 60, relic: 'shoes', deck: ['punch', 'missing', 'vision', 'twin', 'guard', 'guard', 'digits', 'listen', 'clock', 'wind'], d: 'Trả lời càng nhanh đánh càng đau (thưởng Nhanh x2).' },
  teacher: { sk: ['📏 Gõ thước', '10 sát thương lên tất cả kẻ địch'], n: 'Thầy Phong', spr: 'teacher', hp: 80, relic: 'whipR', deck: ['punch', 'punch', 'punch', 'guard', 'guard', 'guard', 'whip', 'spell', 'magnify', 'compare'], d: 'Mở khóa khi phá đảo. Combo 5 → +1 Sức mạnh.', lock: true },
};

// Enemy moves: atk{v,hits}, def{v}, buff{str}, weak/vuln/rush{v turns}, burn{v}, heal{v}, quiz{n,v}, summon{id}, steal (remove card from hand), charge, boom
const ENEMIES = {
  chick:   { n: 'Gà Con Cáu Kỉnh', s: 'chick', hp: [13, 17], line: 'Chiếp! Chiếp!', moves: [['atk', 5], ['atk', 3, 2], ['def', 5]] },
  pig:     { n: 'Lợn Ham Ăn', s: 'pig', hp: [22, 26], line: 'I want some candy!', moves: [['atk', 7], ['def', 7], ['atk', 9]] },
  cow:     { n: 'Bò Bị Ăn Hụt', s: 'cow', hp: [26, 30], line: 'I ate ten cows... à nhầm!', moves: [['atk', 8], ['buff', 2], ['atk', 6, 2]] },
  turtle:  { n: 'Rùa Chậm Hơn Thầy', s: 'turtle', hp: [20, 24], line: 'Slower... than... turtles...', moves: [['def', 11], ['atk', 6], ['def', 8], ['atk', 10]] },
  ant:     { n: 'Kiến Thông Minh', s: 'ant', hp: [10, 13], line: 'Ants are smarter than humans!', moves: [['atk', 3, 2], ['weak', 1], ['atk', 5]] },
  alarm:   { face: [46, 50], n: 'Đồng Hồ Báo Thức', s: 'clock', hp: [18, 22], topic: ['u2'], line: 'What time is it? Dậy đi học!', moves: [['rush', 1], ['atk', 6], ['atk', 3, 2]] },
  corgi:   { n: 'Chó Corgi Chân Ngắn', s: 'dog', hp: [20, 24], tint: 'hue-rotate(-15deg) saturate(1.4)', line: 'My favourite dog is corgi!', moves: [['atk', 7], ['atk', 4, 2], ['buff', 1]] },
  duck:    { n: 'Vịt Lắm Mồm', s: 'duck', hp: [14, 17], line: 'Quack! Nam talked too much!', moves: [['atk', 4], ['weak', 1], ['atk', 3, 2]] },
  goldpig: { n: 'HEO ĐẤT VÀNG', s: 'pig', hp: [30, 30], tint: 'sepia(1) saturate(4) hue-rotate(5deg) brightness(1.1)', line: 'Bắt được ta thì có nhiều vàng! Ta chạy đây!', moves: [['def', 6]], script: [['def', 6], ['def', 8], ['flee']] },
  ghost:   { topic: ['gprep', 'u6', 'gmisc'], n: 'Ma Nghĩa Trang', s: 'ghost', hp: [44, 48], elite: 1, line: 'Where are the ghosts? At the graveyard!', moves: [['atk', 9], ['quiz', 2, 6], ['rush', 2], ['atk', 5, 2]] },
  gorilla: { n: 'Khỉ Đột Hung Hăng', s: 'gorilla', hp: [52, 58], elite: 1, line: 'Can Khanh fight a gorilla? No, he can\'t!', moves: [['atk', 13], ['buff', 3], ['atk', 7, 2], ['def', 10]] },
  buffalo: { topic: ['gbe', 'u1', 'u2', 'u3', 'gnum'], n: 'TRÂU KHỔNG LỒ', s: 'buffalo', hp: [112, 112], boss: 1, line: 'Tao là con trâu to nhất làng!', phase: { line: 'Trâu nổi điên! Húc mạnh hơn!', str: 3 }, script: [['atk', 10], ['buff', 3], ['quiz', 3, 6], ['atk', 6, 3], ['def', 14], ['atk', 18]] },
  book:    { face: [42, 50], n: 'Sách Bài Tập Biết Cắn', s: 'book', hp: [30, 34], topic: ['u7', 'u8'], line: 'Do your homework!', moves: [['atk', 9], ['quiz', 1, 8], ['def', 8]] },
  cakemon: { face: [50, 50], n: 'Bánh Sinh Nhật Giận Dữ', s: 'cake', hp: [26, 30], topic: ['u4'], line: 'When\'s your birthday?', moves: [['atk', 8], ['burn', 3], ['atk', 5, 2]] },
  piano:   { face: [44, 50], n: 'Đàn Piano Ma', s: 'piano', hp: [32, 36], topic: ['u5'], line: 'Can you play the piano?', moves: [['atk', 4, 3], ['def', 9], ['vuln', 1]] },
  chilli:  { n: 'Ớt Tử Thần', s: 'chilli', hp: [28, 32], line: 'Hoang Anh can\'t eat Mexico chilli!', moves: [['burn', 4], ['atk', 9], ['atk', 5, 2]] },
  shark:   { n: 'Cá Mập Đói', s: 'shark', hp: [34, 38], line: 'She is feeding the shark!', moves: [['atk', 11], ['atk', 6, 2], ['def', 8]] },
  durian:  { n: 'Sầu Riêng Bốc Mùi', s: 'durian', hp: [32, 36], line: 'She doesn\'t like eating durian!', moves: [['burn', 3], ['def', 9], ['atk', 10], ['weak', 2]] },
  chips:   { n: 'Gói Bim Bim Giận Dữ', s: 'chips', hp: [24, 28], line: 'I want some chips!', moves: [['atk', 7], ['def', 6], ['atk', 4, 3]] },
  robot:   { n: 'Rô-bốt Khối Vuông', s: 'robot', hp: [36, 40], line: 'BEEP. I can play the piano.', moves: [['atk', 6, 2], ['def', 10], ['vuln', 2], ['atk', 12]] },
  lava:    { n: 'Bãi Dung Nham', s: 'lava', hp: [30, 34], line: 'He can drink lava!', moves: [['atk', 10], ['burn', 4], ['vuln', 2]] },
  tsunami: { topic: ['u9', 'u10', 'gpast'], n: 'SÓNG THẦN', s: 'tsunami', hp: [82, 88], elite: 1, line: 'Sóng thần đến rồi!', moves: [['atk', 16], ['def', 14], ['atk', 8, 2], ['rush', 2], ['quiz', 2, 8]] },
  durianK: { n: 'Vua Sầu Riêng', s: 'durian', hp: [78, 84], elite: 1, tint: 'hue-rotate(80deg) saturate(1.6)', line: 'Thơm quá đi mất!', moves: [['burn', 6], ['atk', 14], ['def', 12], ['buff', 3]] },
  core:    { topic: ['u4', 'u5', 'u7', 'u8'], n: 'LÕI QUỶ', s: 'core', hp: [160, 160], boss: 1, line: 'Bíp... bíp... sắp nổ đó!', phase: { line: 'CẢNH BÁO: Lõi quá nhiệt!', charge: 1, block: 15 }, script: [['charge'], ['atk', 8, 2], ['quiz', 3, 7], ['charge'], ['def', 16], ['boom', 20]] },
  starmon: { face: [50, 50], n: 'Ngôi Sao Lấp Lánh', s: 'star', hp: [38, 42], line: 'I am brighter than the sun!', moves: [['atk', 11], ['weak', 2], ['atk', 6, 2]] },
  moonmon: { face: [40, 32], n: 'Mặt Trăng Buồn Ngủ', s: 'moon', hp: [44, 48], line: 'Zzz... I was tired yesterday.', moves: [['def', 14], ['atk', 13], ['buff', 2]] },
  meteor:  { n: 'Thiên Thạch Lạc', s: 'meteor', hp: [40, 44], line: 'Tôi nhanh hơn gió!', moves: [['atk', 12], ['atk', 6, 2], ['buff', 2]] },
  alien:   { topic: ['gpast', 'u10'], n: 'Người Ngoài Hành Tinh', s: 'alien', hp: [42, 46], line: 'We were on Mars last summer.', moves: [['weak', 2], ['atk', 11], ['quiz', 1, 9], ['atk', 6, 2]] },
  neutron: { n: 'Sao Neutron', s: 'neutron', hp: [38, 42], line: 'Heavier than a buffalo!', moves: [['atk', 8, 2], ['def', 12], ['atk', 15]] },
  saturn:  { n: 'Sao Thổ Của Phúc', s: 'saturn', hp: [48, 52], line: 'That is Phuc\'s Saturn!', moves: [['def', 15], ['atk', 12], ['buff', 3], ['atk', 9]] },
  sun:     { n: 'Mặt Trời Nóng Nảy', s: 'sun', hp: [50, 54], line: 'The sun is hotter than the moon!', moves: [['burn', 5], ['atk', 13], ['vuln', 2], ['atk', 8, 2]] },
  minihole:{ n: 'Hố Đen Tí Hon', s: 'mini_hole', hp: [34, 38], line: 'Hút hết từ vựng!', moves: [['steal'], ['atk', 10], ['atk', 6, 2]] },
  alienK:  { topic: ['gpast', 'u10', 'gcomp'], n: 'ĐẠI ĐẾ NGOÀI HÀNH TINH', s: 'alien', hp: [120, 128], elite: 1, tint: 'hue-rotate(200deg) saturate(1.4)', line: 'They can invade the sun!', moves: [['atk', 18], ['quiz', 3, 7], ['weak', 2], ['atk', 9, 2], ['buff', 4]] },
  sunK:    { n: 'MẶT TRỜI ĐỎ', s: 'sun', hp: [112, 120], elite: 1, tint: 'hue-rotate(-30deg) saturate(2)', line: 'Hotter than lava!', moves: [['burn', 8], ['atk', 17], ['def', 16], ['vuln', 2]] },
  blackhole:{ topic: ['gcomp', 'gpast', 'u10'], n: 'HỐ ĐEN VŨ TRỤ', s: 'blackhole', hp: [210, 210], boss: 1, line: 'Ta đã nuốt hết từ vựng của trường!', phase: { line: 'Hố đen mở rộng! Hút mạnh hơn!', str: 2, block: 20 }, script: [['steal'], ['atk', 13], ['quiz', 3, 7], ['summon', 'minihole'], ['atk', 8, 2], ['buff', 3], ['def', 18], ['atk', 20]] },
  teacher: { n: 'THẦY PHONG', s: 'teacher', hp: [300, 300], boss: 1, final: 1, line: 'Teacher Phong is fatter than black holes! Kiểm tra miệng nào!', phase: { line: 'Thầy Phong rút cây thước thần! “Who is talking too much?”', str: 4, block: 30 }, script: [['quiz', 3, 9], ['atk', 7, 3], ['rush', 2], ['quiz', 4, 9], ['buff', 4], ['atk', 26], ['def', 25], ['quiz', 5, 10]] },
};
const ENC = {
  1: { easy: [['chick'], ['pig'], ['ant', 'ant'], ['turtle'], ['chick', 'chick'], ['alarm'], ['duck', 'duck']], normal: [['cow'], ['pig', 'chick'], ['ant', 'ant', 'ant'], ['turtle', 'chick'], ['cow', 'ant'], ['corgi', 'duck'], ['alarm', 'chick'], ['corgi']], elite: [['ghost'], ['gorilla']], boss: ['buffalo'] },
  2: { easy: [['chips'], ['chilli'], ['shark'], ['cakemon'], ['book']], normal: [['durian', 'chips'], ['robot'], ['lava', 'chilli'], ['shark', 'chips'], ['robot', 'chilli'], ['piano', 'cakemon'], ['book', 'chips']], elite: [['tsunami'], ['durianK']], boss: ['core'] },
  3: { easy: [['meteor'], ['neutron'], ['minihole'], ['starmon']], normal: [['alien', 'meteor'], ['saturn', 'minihole'], ['sun', 'neutron'], ['alien', 'minihole'], ['meteor', 'neutron'], ['moonmon', 'starmon']], elite: [['alienK'], ['sunK'], ['minihole', 'minihole', 'saturn']], boss: ['blackhole'] },
};
const ACT_INFO = {
  1: { n: 'Màn 1 · Bản Làng', sub: 'Bạn bè · Sinh hoạt · Khả năng', topics: ['u1','u2','u3','u4','u5','u6','u7'] },
  2: { n: 'Màn 2 · Thành Phố', sub: 'Trường học · Gia đình · Nghề nghiệp', topics: ['u8','u9','u10','u11','u12','u13','u14'] },
  3: { n: 'Màn 3 · Vũ Trụ', sub: 'Ngoại hình · Thế giới · Trại hè', topics: ['u15','u16','u17','u18','u19','u20'] },
  4: { n: 'Trận Chung Kết', sub: 'Lớp học của Thầy Phong', topics: [] },
};

const ASC = [
  'Bình thường',
  'Quái có thêm 10% máu',
  'Tinh anh gây thêm 25% sát thương',
  'Sau mỗi trùm chỉ hồi 70% máu',
  'Thời gian trả lời ít hơn 20%',
  'Quái gây thêm 10% sát thương',
  'Bắt đầu với ít hơn 8 máu',
  'Trả lời sai bị mất 2 máu',
  'Cửa hàng đắt hơn 20%',
  'Trùm có thêm 15% máu',
];

// ===== CORE: utils, audio, tts, state =====
const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms * (window.__fast ? 0.02 : 1)));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DIFF = { easy: { n: 'Dễ', hp: .78, dmg: .72, php: 1.2, timer: 0 }, normal: { n: 'Thường', hp: 1, dmg: 1, php: 1, timer: 1 }, hard: { n: 'Khó', hp: 1.2, dmg: 1.2, php: .95, timer: .8 } };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- AUDIO ----------
const AU = { ctx: null, master: null, musicGain: null, timer: null, step: 0, track: null,
  init() { if (this.ctx) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ctx.createGain(); this.master.gain.value = .5; this.master.connect(this.ctx.destination); this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = .14; this.musicGain.connect(this.master); } catch (e) { this.ctx = null; } },
  tone(f, d = .12, type = 'square', v = .18, slide = 0, delay = 0, dest) { if (!this.ctx || (!SETTINGS.sfx && !dest)) return; const t = this.ctx.currentTime + delay; const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + d + .02); },
  noise(d = .15, v = .2, delay = 0) { if (!this.ctx || !SETTINGS.sfx) return; const t = this.ctx.currentTime + delay; const b = this.ctx.createBuffer(1, this.ctx.sampleRate * d, this.ctx.sampleRate); const a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(this.master); s.start(t); },
  sfx(n) { if (!this.ctx) return; const T = this.tone.bind(this);
    switch (n) {
      case 'click': T(660, .05, 'square', .08); break;
      case 'ok': { const k = Math.pow(2, Math.min(12, (typeof CB !== 'undefined' && CB ? CB.combo : 0)) / 12); T(523 * k, .09, 'square', .14); T(659 * k, .09, 'square', .14, 0, .08); T(784 * k, .16, 'square', .14, 0, .16); break; }
      case 'bad': T(220, .25, 'sawtooth', .14, -120); T(150, .3, 'square', .08, -60, .1); break;
      case 'hit': this.noise(.12, .3); T(140, .14, 'square', .2, -80); break;
      case 'bighit': this.noise(.3, .4); T(90, .35, 'sawtooth', .25, -50); break;
      case 'block': T(900, .06, 'triangle', .16); T(1300, .12, 'triangle', .1, 0, .04); break;
      case 'heal': [523, 659, 784, 1047].forEach((f, i) => T(f, .12, 'triangle', .14, 0, i * .06)); break;
      case 'coin': T(988, .07, 'square', .1); T(1319, .18, 'square', .1, 0, .07); break;
      case 'buff': T(330, .25, 'square', .1, 400); break;
      case 'debuff': T(500, .3, 'sawtooth', .08, -300); break;
      case 'card': T(1200, .04, 'triangle', .06, -300); break;
      case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => T(f, .18, 'square', .12, 0, i * .11)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => T(f, .3, 'triangle', .14, 0, i * .22)); break;
      case 'fast': T(1500, .05, 'square', .08); T(2000, .08, 'square', .08, 0, .05); break;
      case 'tick': T(1000, .03, 'square', .05); break;
    } },
  // tiny chiptune sequencer
  TRACKS: {
    1: { bpm: 132, scale: [0, 2, 4, 7, 9, 12, 14, 16], root: 60, lead: [0, 2, 4, 2, 5, 4, 2, -1, 0, 2, 4, 5, 7, 5, 4, -1, 4, 5, 7, 5, 4, 2, 0, -1, 2, 4, 2, 1, 0, -1, -1, -1], bass: [0, 0, 4, 4, 3, 3, 4, 4] },
    2: { bpm: 118, scale: [0, 3, 5, 7, 10, 12, 15, 17], root: 57, lead: [4, -1, 3, 2, 3, -1, 1, 0, 2, -1, 3, 4, 5, -1, 4, -1, 4, -1, 3, 2, 1, -1, 0, 1, 2, 1, 0, -1, -1, 1, 0, -1], bass: [0, 0, 5, 5, 3, 3, 4, 4] },
    3: { bpm: 100, scale: [0, 2, 3, 7, 8, 12, 14, 15], root: 62, lead: [0, -1, 3, -1, 2, -1, 4, -1, 5, -1, 4, 3, 2, -1, -1, -1, 0, -1, 3, -1, 6, -1, 5, 4, 3, -1, 2, -1, 0, -1, -1, -1], bass: [0, 0, 4, 4, 3, 3, 1, 1] },
    boss: { bpm: 150, scale: [0, 1, 3, 5, 7, 8, 11, 12], root: 57, lead: [0, 0, 7, 0, 6, 0, 5, 4, 0, 0, 7, 0, 5, 4, 3, 1, 0, 0, 7, 0, 6, 0, 5, 4, 3, 4, 5, 6, 7, -1, 7, -1], bass: [0, 0, 0, 0, 1, 1, 5, 4] },
    title: { bpm: 112, scale: [0, 2, 4, 5, 7, 9, 11, 12], root: 60, lead: [4, -1, 4, 5, 7, -1, 5, 4, 2, -1, 0, 2, 4, -1, 2, -1, 4, -1, 4, 5, 7, -1, 9, 7, 5, 4, 2, 4, 0, -1, -1, -1], bass: [0, 0, 5, 5, 3, 3, 4, 4] },
  },
  play(name) { if (this.track === name && this.timer) return; this.stop(); this.track = name; if (!this.ctx || !SETTINGS.music) return; const tr = this.TRACKS[name]; if (!tr) return; this.step = 0; const dt = 60 / tr.bpm / 2; const mf = s => 440 * Math.pow(2, (s - 69) / 12);
    this.timer = setInterval(() => { if (!SETTINGS.music) return; const i = this.step % 32; const L = tr.lead[i]; if (L >= 0) this.tone(mf(tr.root + 12 + tr.scale[L % tr.scale.length]), dt * .9, 'square', .25, 0, 0, this.musicGain);
      if (i % 4 === 0) { const B = tr.bass[(i / 4) % 8]; this.tone(mf(tr.root - 12 + tr.scale[B]), dt * 3.6, 'triangle', .5, 0, 0, this.musicGain); }
      if (i % 2 === 1) this.hat(.05); if (i % 8 === 4) this.hat(.12, .09);
      this.step++; }, dt * 1000); },
  hat(v = .05, d = .03) { if (!this.ctx) return; const t = this.ctx.currentTime; const n = Math.floor(this.ctx.sampleRate * d); const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate); const a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = d > .05 ? 1200 : 6000; s.buffer = b; g.gain.value = v * 6; s.connect(f); f.connect(g); g.connect(this.musicGain); s.start(t); },
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; },
};
// ---------- TTS ----------
let pack3=null,index3=null,audio3=typeof Audio==='function'?new Audio():null,blob3=null;
if(audio3&&typeof fetch==='function')Promise.all([fetch('audio.json').then(r=>r.json()),fetch('audio.mp3').then(r=>r.arrayBuffer())]).then(p=>{index3=p[0];pack3=p[1]}).catch(()=>{});
function hash3(t){t=String(t||'').replace(/[↗↘]/g,'').replace(/\s*\([^)]*[^\x00-\x7f][^)]*\)/g,'').replace(/_+/g,', ,').replace(/\s+/g,' ').trim();let h=0x811c9dc5;for(const c of t){h^=c.codePointAt(0);h=Math.imul(h,0x01000193)>>>0}return ('00000000'+h.toString(16)).slice(-8);}
const TTS = { voice: null, ok: 'speechSynthesis' in window || !!audio3,
  pickVoice() { if (!this.ok) return; const vs = speechSynthesis.getVoices(); this.voice = vs.find(v => /en[-_]US/i.test(v.lang) && /Google|Samantha|Aria|Jenny|Natural/i.test(v.name)) || vs.find(v => /en[-_](US|GB)/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; },
  say(t, rate = .88) { if (!this.ok || !SETTINGS.tts || !t) return; try { if(audio3){audio3.pause();const a=index3&&index3[hash3(t)];if(a&&pack3){if(blob3)URL.revokeObjectURL(blob3);blob3=URL.createObjectURL(new Blob([pack3.slice(a[0],a[0]+a[1])],{type:'audio/mpeg'}));audio3.src=blob3;audio3.play().catch(()=>{});return;}} speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/___/g, 'blank')); u.lang = 'en-US'; if (this.voice) u.voice = this.voice; u.rate = rate; speechSynthesis.speak(u); } catch (e) {} } };
if(TTS.ok){try{TTS.pickVoice();speechSynthesis.onvoiceschanged=()=>{try{TTS.pickVoice()}catch(e){}}}catch(e){}}

// ---------- PLATFORM (artifact viewer capabilities) ----------
let DICT = null;

// ---------- META ----------
let META = { runs: 0, wins: 0, best: 0, correct: 0, wrong: 0, unlocked: {}, ach: {}, daily: {} };
function loadMeta() { try { Object.assign(META, JSON.parse(localStorage.getItem('wq3_meta') || '{}')); } catch (e) {} }
function saveMeta() { try { localStorage.setItem('wq3_meta', JSON.stringify(META)); } catch (e) {} }
loadMeta();
let RUN = null;
function saveRun() { try { if (RUN) localStorage.setItem('wq3_run', JSON.stringify(RUN)); else localStorage.removeItem('wq3_run'); } catch (e) {} }
function loadRun() { try { const r = JSON.parse(localStorage.getItem('wq3_run') || 'null'); return r && r.v === 1 ? r : null; } catch (e) { return null; } }

const ACH = {
  first: ['Bước Đầu Tiên', 'Thắng trận đầu tiên'], combo10: ['Combo 10!', 'Trả lời đúng 10 câu liên tiếp'], combo25: ['Siêu Trí Nhớ', 'Combo 25'],
  buffalo: ['Đánh Bại Trâu', 'Hạ Trâu Khổng Lồ'], core: ['Gỡ Bom', 'Hạ Lõi Quỷ'], hole: ['Thoát Hố Đen', 'Hạ Hố Đen Vũ Trụ'], teacher: ['Trò Giỏi Hơn Thầy', 'Hạ Thầy Phong'],
  rich: ['Đại Gia', 'Có 300 vàng'], perfect: ['Hoàn Hảo', 'Thắng 1 trận không sai câu nào'], words100: ['Mọt Sách', 'Trả lời đúng tổng 100 câu'], words500: ['Giáo Sư Nhí', 'Trả lời đúng tổng 500 câu'], speed: ['Tia Chớp', 'Trả lời đúng trong 2 giây'], hard: ['Không Sợ Khó', 'Thắng chế độ Khó'],
};
function ach(id) { if (META.ach[id]) return; META.ach[id] = Date.now(); saveMeta(); toast(`🏆 Thành tựu: <b>${ACH[id][0]}</b><br><span class="small">${ACH[id][1]}</span>`, 3200); AU.sfx('win'); }

// ---------- generic UI helpers ----------
function toast(html, ms = 2000) { const box = $('#toasts'); while (box.children.length >= 2) box.firstChild.remove(); const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = html; box.appendChild(d); setTimeout(() => d.classList.add('out'), ms); setTimeout(() => d.remove(), ms + 500); }
function floatText(el, text, cls = '') { if (!el) return; const r = el.getBoundingClientRect(); const d = document.createElement('div'); d.className = 'float ' + cls; d.textContent = text; d.style.left = (r.left + r.width / 2 + (Math.random() * 30 - 15)) + 'px'; d.style.setProperty('--dx', (Math.random() * 50 - 25) + 'px'); d.style.top = (r.top + r.height * .3) + 'px'; $('#fx').appendChild(d); setTimeout(() => d.remove(), 1200); }
function anim(el, name, ms = 400) { if (!el) return; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = `${name} ${ms}ms ease`; }
function screenShake() { anim($('#app'), 'shake', 350); }
function burst(el, color = '#ffd23f', n = 12) { if (!el) return; const r = el.getBoundingClientRect(); for (let i = 0; i < n; i++) { const p = document.createElement('div'); p.className = 'pt'; p.style.background = color; p.style.left = r.left + r.width / 2 + 'px'; p.style.top = r.top + r.height / 2 + 'px'; const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70; p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px'); $('#fx').appendChild(p); setTimeout(() => p.remove(), 700); } }
function modal(html, cls = '') { const m = $('#modal'); m.className = 'show ' + cls; m.innerHTML = `<div class="mbox">${html}</div>`; return m; }
function closeModal() { const m = $('#modal'); m.className = ''; m.innerHTML = ''; }
function confirmBox(text, yes = 'Đồng ý', no = 'Thôi') { return new Promise(res => { modal(`<p style="font-size:18px">${text}</p><div class="row" style="justify-content:center"><button class="btn" id="cbNo">${no}</button><button class="btn pri" id="cbYes">${yes}</button></div>`); $('#cbYes').onclick = () => { closeModal(); res(true); }; $('#cbNo').onclick = () => { closeModal(); res(false); }; }); }
function infoBox(html, btn = 'OK') { return new Promise(res => { modal(`${html}<div class="row" style="justify-content:center;margin-top:12px"><button class="btn pri" id="ibOk">${btn}</button></div>`); $('#ibOk').onclick = () => { AU.sfx('click'); closeModal(); res(); }; }); }
const hasRelic = id => RUN && RUN.relics.includes(id);
function sprImg(name, cls = '', style = '') { return `<img class="px ${cls}" src="${spr(name)}" alt="" style="${style}" draggable="false">`; }
function heroImg(cls = '') { const battle = cls === 'hsp';
  if (battle && window.WQ_ACTION) WQ_ACTION.warmHero(CHARS[RUN.char].spr);
  return `<img class="px ${cls}${battle ? ' wq-framed' : ''}" data-skin="${RUN.skin || 'base'}" ${battle ? `data-pose="${currentHeroPose()}"` : ''} src="${battle ? heroSrc(currentHeroFrame()) : skinURL(CHARS[RUN.char].spr, RUN.skin)}" alt="" draggable="false">`; }
function icoImg(name, cls = '') { return `<img class="px ${cls}" src="${ico(name)}" alt="" draggable="false">`; }

async function runFx(fn) { try { await fn(); } catch (e) { console.warn('fx', e && e.message); } }
// ===== VISUAL EFFECTS & ANIMATIONS =====
const RM = () => window.__fast || (matchMedia('(pointer: coarse)').matches && matchMedia('(max-width: 540px)').matches) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const center = el => { if (Array.isArray(el)) return [el[0], el[1], { left: el[0] - 30, top: el[1] - 30, width: 60, height: 60, bottom: el[1] + 30, right: el[0] + 30 }]; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
function fxEl(cls, x, y, style = '') { const d = document.createElement('div'); d.className = cls; d.style.cssText = `left:${x}px;top:${y}px;${style}`; $('#fx').appendChild(d); return d; }
// projectile from hero to target
function fxProjectile(from, to, color = '#ffd23f', size = 22) {
  if (RM() || !from || !to) return Promise.resolve();
  const [x1, y1] = center(from), [x2, y2] = center(to); const o = fxEl("orb", x1, y1, `--c:${color};width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px`);
  const midY = Math.min(y1, y2) - 70 - Math.random() * 40; const steps = 14, kf = [];
  for (let i = 0; i <= steps; i++) { const t = i / steps, x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2, y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2; kf.push({ transform: `translate(${x - x1}px,${y - y1}px) scale(${1 + Math.sin(t * Math.PI) * .5})` }); }
  // trail sparks
  let n = 0; const tr = setInterval(() => { const r = o.getBoundingClientRect(); const s = fxEl('spark', r.left + r.width / 2, r.top + r.height / 2, `--c:${color}`); setTimeout(() => s.remove(), 450); if (++n > 10) clearInterval(tr); }, 24);
  return new Promise(res => { const a = o.animate(kf, { duration: 280, easing: 'ease-in' }); a.onfinish = () => { clearInterval(tr); o.remove(); fxRing(to, color); res(); }; });
}
function wqArtFx(name, el, options) { return !window.__fast && !matchMedia('(prefers-reduced-motion: reduce)').matches && window.WQ_ACTION && WQ_ACTION.effect(name,el,options); }
function fxRing(el, color = '#fff', big) { if (RM() || !el) return; const [x, y] = center(el); if (big && window.WQ_ACTION) WQ_ACTION.particles(el,color,11,1); const r = fxEl('ring' + (big ? ' big' : ''), x, y, `--c:${color}`); setTimeout(() => r.remove(), 500); }
function fxCoins(el, n = 6) { if (RM() || !el) return; const tgt = document.querySelectorAll('.tstat')[1]; if (!tgt) return; const [x1, y1] = center(el), [x2, y2] = center(tgt);
  for (let i = 0; i < n; i++) { const c = fxEl('coinfx', x1 + (Math.random() * 40 - 20), y1 + (Math.random() * 30 - 15), `background-image:url(${ico('coin')})`); const dx = x2 - x1, dy = y2 - y1;
    const a = c.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 80}px,${-40 - Math.random() * 50}px) scale(1.1)`, opacity: 1, offset: .35 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .9 }], { duration: 750 + i * 60, easing: 'ease-in', delay: i * 40 });
    a.onfinish = () => { c.remove(); if (i === n - 1) { anim(tgt, 'pop', 300); } }; } }
function fxHeal(el) { if (!el) return; wqArtFx('heal',el,{scale:1.42,ms:850}); if(RM()) return; const [x, y, r] = center(el); for (let i = 0; i < 9; i++) { const p = fxEl('plus', x + (Math.random() - .5) * r.width * .9, y + r.height * .3 - Math.random() * 20, `animation-delay:${i * 60}ms`); setTimeout(() => p.remove(), 1100); } }
function fxShield(el) { if (!el) return; if(wqArtFx('shield',el,{scale:1.55,ms:700})) return; if(RM()) return; const [x, y, r] = center(el); const s = fxEl('shieldfx', x, y, `width:${r.width * 1.5}px;height:${r.width * 1.5}px`); setTimeout(() => s.remove(), 700); }
function fxAura(el, color = '#ff8c42') { if (!el) return; wqArtFx('rune',el,{scale:1.55,ms:780}); if(RM()) return; const [x, y, r] = center(el); const s = fxEl('aura', x, y, `--c:${color};width:${r.width * 1.4}px;height:${r.height * 1.4}px`); setTimeout(() => s.remove(), 800); }
function fxConfetti(x, y, n = 40, spread = 1) { if (RM()) return; const cols = ['#ffd23f', '#e2435b', '#4aa3ff', '#5fd38a', '#b56cf0', '#ff8c42'];
  for (let i = 0; i < n; i++) { const c = fxEl('conf', x, y, `background:${cols[i % cols.length]};width:${6 + Math.random() * 6}px;height:${4 + Math.random() * 4}px`); const ang = Math.random() * Math.PI * 2, sp = (120 + Math.random() * 220) * spread;
    const a = c.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * sp}px,${Math.sin(ang) * sp - 60}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: .5 }, { transform: `translate(${Math.cos(ang) * sp * 1.2}px,${Math.sin(ang) * sp + 260}px) rotate(${Math.random() * 1080}deg)`, opacity: 0 }], { duration: 1400 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)' }); a.onfinish = () => c.remove(); } }
function fxConfettiRain(ms = 2500) { if (RM()) return; const end = Date.now() + ms; const cols = ['#ffd23f', '#e2435b', '#4aa3ff', '#5fd38a', '#b56cf0'];
  const t = setInterval(() => { if (Date.now() > end) return clearInterval(t); for (let i = 0; i < 3; i++) { const c = fxEl('conf', Math.random() * innerWidth, -10, `background:${pick(cols)};width:8px;height:5px`); const a = c.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${(Math.random() - .5) * 160}px,${innerHeight + 30}px) rotate(${Math.random() * 900}deg)` }], { duration: 2200 + Math.random() * 1500, easing: 'linear' }); a.onfinish = () => c.remove(); } }, 70); }
// ambient particles per scene
let AMB = null;
function setAmbient(kind) { const L = $('#amb'); if (!L || AMB === kind) return; AMB = kind; L.innerHTML = ''; L.className = kind || ''; if (!kind || RM()) return;
  const n = { fire: 16, lantern: 14, star: 34, chalk: 14, title: 26 }[kind] || 0;
  for (let i = 0; i < n; i++) { const p = document.createElement('i'); p.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${-Math.random() * 12}s;animation-duration:${7 + Math.random() * 9}s;--s:${.5 + Math.random()}`; L.appendChild(p); }
  if (kind === 'star' || kind === 'title') for (let i = 0; i < 2; i++) { const s = document.createElement('b'); s.style.cssText = `top:${5 + Math.random() * 40}%;left:${30 + Math.random() * 60}%;animation-delay:${i * 4 + Math.random() * 3}s`; L.appendChild(s); } }
function ambientFor(cls) { if (/title/.test(cls)) return 'title'; if (!RUN) return null; return { 1: 'fire', 2: 'lantern', 3: 'star', 4: 'chalk' }[Math.min(4, RUN.act)]; }
// hero marker on map
function mapHeroMarker() { if (!RUN || RUN.at < 0) return; const n = document.querySelector(`.mnode[data-node="${RUN.at}"]`); if (!n) return; const m = document.createElement('img'); m.className = 'px mapme'; m.src = skinURL(CHARS[RUN.char].spr, RUN.skin); m.style.left = n.style.left; m.style.top = n.style.top; n.parentNode.appendChild(m); }
// ===== CHARACTER ANIMATION & SPECIAL MOVES =====
let WQ_POSE = {run:null, type:'idle', start:0, end:0};
function currentHeroPose() {
  if (!RUN || WQ_POSE.run !== RUN || (WQ_POSE.end && Date.now() >= WQ_POSE.end)) return 'idle';
  return WQ_POSE.type;
}
function currentHeroFrame() {
  const pose = currentHeroPose(), t = Date.now() - WQ_POSE.start;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || window.__fast) return pose === 'atk' ? 'atk' : pose;
  if (pose === 'idle') { const idle = Date.now()%2400; return idle>2090 && idle<2260 ? 'blink' : idle>1050 && idle<1810 ? 'idle-b' : 'idle-a'; }
  if (pose === 'atk') return t < 145 ? 'windup' : t < 355 ? 'atk' : t < 620 ? 'follow' : 'idle-a';
  if (pose === 'hurt') return t < 290 ? 'hurt' : 'guard';
  if (pose === 'guard') return 'guard';
  if (pose === 'win') return t<170 ? 'guard' : 'win';
  return pose;
}
function tickHero() {
  if (!RUN) return; const h = $('.hsp'); if (!h) return;
  const frame = currentHeroFrame(), src = heroSrc(frame);
  if (h.getAttribute('src') !== src) h.src = src;
  h.dataset.pose = currentHeroPose();
}
function heroPose(frame, ms = 600) {
  if (!RUN || !$('.hsp')) return;
  WQ_POSE = {run:RUN,type:frame,start:Date.now(),end:ms ? Date.now()+ms : 0};
  tickHero();
}
setInterval(() => { if (!document.hidden) tickHero(); }, 85);
function fxAfterimages(el, n = 3, dx = 40) { if (RM() || !el) return; const r = el.getBoundingClientRect();
  for (let i = 0; i < n; i++) { const g = document.createElement('img'); g.src = el.src; g.className = 'px ghost'; g.style.cssText = `left:${r.left + dx * (i + 1) / n}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;animation-delay:${i * 50}ms`; $('#fx').appendChild(g); setTimeout(() => g.remove(), 500 + i * 50); } }
async function heroAttack(big) { const h = $('.hsp'); if (!h) return; heroPose('atk', 790); if (RM()) return; anim(h, 'windup', 170); await sleep(150); tickHero(); anim(h, big ? 'dashbig' : 'dash', 420); fxAfterimages(h, big ? 4 : 2, big ? 70 : 40); if (RUN.char === 'runner') fxSpeedLines(380); }
function heroHurt() { heroPose('hurt', 450); const h = $('.hsp'); if (h && !RM()) { anim(h, 'knock', 380); } }
async function heroWin() { heroPose('win', 0); const h = $('.hsp'); if (h && !RM()) { h.style.animation = 'cheer .5s ease-in-out 2'; } }
function screenFlash(color = '#fff', ms = 160) { if (RM()) return; const f = fxEl('sflash', 0, 0, `background:${color}`); setTimeout(() => f.remove(), ms + 200); }
async function hitStop(ms = 80) { if (RM()) return; document.body.classList.add('hitstop'); await sleep(ms); document.body.classList.remove('hitstop'); }
function fxSpeedLines(ms = 500) { if (RM()) return; const s = fxEl('speedl', 0, 0); setTimeout(() => s.remove(), ms); }
function fxBigSlash(el, color = '#fff') { if (RM() || !el) return;
  if(wqArtFx('slash',el,{scale:1.55,angle:-18,ms:540})){wqArtFx('slash',el,{scale:1.35,angle:58,delay:95,ms:460}); if(window.WQ_ACTION) WQ_ACTION.particles(el,color,16,1.1); return;}
  const [x, y] = center(el); ['-35deg', '35deg'].forEach((r, i) => { const s = fxEl('bigslash', x, y, `--rot:${r};--c:${color};animation-delay:${i * 90}ms`); setTimeout(() => s.remove(), 600); }); }
function fxFlames(el) { if (!el) return; wqArtFx('fire',el,{scale:1.28,angle:-76,ms:800}); if(RM()) return; const [x, y, r] = center(el); for (let i = 0; i < 18; i++) { const f = fxEl('flame', x + (Math.random() - .5) * r.width * .8, y + r.height * .25, `animation-delay:${i * 35}ms;--s:${.6 + Math.random() * .8}`); setTimeout(() => f.remove(), 1100); } }
function fxVortex(el) { if (RM() || !el) return Promise.resolve(); const [x, y] = center(el); if(wqArtFx('vortex',el,{scale:1.8,ms:750})) return sleep(750); const v = fxEl('vortex', x, y); return new Promise(res => setTimeout(() => { v.remove(); res(); }, 750)); }
function fxWave() { if (RM()) return Promise.resolve(); const f = $('.field'); if (!f) return Promise.resolve(); const r = f.getBoundingClientRect(); const art = wqArtFx('wave',[r.left+r.width*.54,r.top+r.height*.55],{scale:2.6,max:440,ms:640}); if(art){document.querySelectorAll('.enemy:not(.dead)').forEach((e,i)=>wqArtFx('wave',e,{scale:1.35,delay:i*85,ms:600}));return sleep(650)} const w = fxEl('wave', r.left, r.top, `width:${r.width}px;height:${r.height}px`); return new Promise(res => setTimeout(() => { w.remove(); res(); }, 650)); }
function fxMeteors(els) { if (RM()) return Promise.resolve(); return Promise.all(els.filter(Boolean).map((el, i) => new Promise(res => { const [x, y] = center(el); const m = document.createElement('img'); m.src = spr('meteor'); m.className = 'px meteorfx'; m.style.cssText = `left:${x}px;top:${y}px`; $('#fx').appendChild(m);
  const a = m.animate([{ transform: 'translate(220px,-360px) scale(.6) rotate(0)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(-30deg)', opacity: 1 }], { duration: 420, delay: i * 120, easing: 'ease-in', fill: 'backwards' }); a.onfinish = () => { m.remove(); fxRing(el, '#ff8c42', true); fxFlames(el); res(); }; }))); }
function fxCharge(name, from, to) { if (RM() || !from || !to) return Promise.resolve(); const [x1, y1] = center(from), [x2] = center(to); const b = document.createElement('img'); b.src = spr(name); b.className = 'px chargefx'; b.style.cssText = `left:${x1}px;top:${y1}px`; $('#fx').appendChild(b);
  return new Promise(res => { const a = b.animate([{ transform: 'translate(-50%,-50%) scaleX(-1) translateX(40px)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(calc(-50% + ${x2 - x1}px),-50%) scaleX(-1)`, opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.5,0,.9,.5)' }); a.onfinish = () => { b.remove(); fxRing(to, '#fff', true); res(); }; }); }
function fxRulerDrop(el) { if (RM() || !el) return Promise.resolve(); const [x, y, r] = center(el); const k = fxEl('rulerfx', x, y - r.height * .1); return new Promise(res => setTimeout(() => { burst(el, '#c9a36a', 16); fxRing(el, '#ffd23f', true); res(); setTimeout(() => k.remove(), 350); }, 330)); }
function fxBeam(el, color = '#ffd23f') { if (RM() || !el) return; wqArtFx('rune',el,{scale:1.75,ms:900}); const [x, , r] = center(el); const b = fxEl('beam', x, 0, `--c:${color};width:${r.width * 1.3}px;height:${r.bottom}px`); setTimeout(() => b.remove(), 1000); for (let i = 0; i < 14; i++) setTimeout(() => burst(el, i % 2 ? '#fff' : color, 3), i * 50); }
function fxDome(el) { if (RM() || !el) return; wqArtFx('shield',el,{scale:1.8,ms:1100}); const [x, y, r] = center(el); const d = fxEl('dome', x, y, `width:${r.width * 2.2}px;height:${r.width * 2.2}px`); setTimeout(() => d.remove(), 1200); [0, 150, 300].forEach(t => setTimeout(() => fxRing(el, '#8ec5ff', true), t)); }
function fxLightning(el) { if (RM() || !el) return; if(wqArtFx('lightning',el,{scale:1.5,ms:470})) return; const [x, y] = center(el); const l = fxEl('bolt', x, y); setTimeout(() => l.remove(), 450); }
// anime-style cut-in for skills
function fxCutin(title, sub, color = '#ffd23f') { if (RM() || !RUN) return Promise.resolve(); AU.sfx('buff'); [0, 1, 2, 3].forEach(i => setTimeout(() => AU.tone(330 * Math.pow(1.335, i), .14, 'square', .12), i * 70));
  const c = document.createElement('div'); c.className = 'cutin'; c.style.setProperty('--c', color);
  c.innerHTML = `<div class="cband"><div class="clines"></div><img class="px cimg" src="${heroSrc('atk')}" alt=""><div class="ctext"><b class="vnh">${esc(title)}</b><small>${esc(sub)}</small></div></div>`;
  document.body.appendChild(c); return new Promise(res => setTimeout(() => { c.classList.add('out'); setTimeout(() => { c.remove(); res(); }, 260); }, 1050)); }
// ===== MOVE LIBRARY: every card & every enemy gets its own animation =====
const picHTML = (n, w = 56) => `<img class="px" src="${pic(n)}" style="width:${w}px;height:auto" alt="">`;
const sprHTML = (n, w = 64) => `<img class="px" src="${spr(n)}" style="width:${w}px;height:auto" alt="">`;
const actionIcon = (id,w=78) => window.WQ_ART && WQ_ART.cards[id] ? `<img class="px" src="${WQ_ART.cards[id]}" style="width:${w}px;height:${w}px" alt="">` : '';
const txtHTML = (t, c = '#fff', s = 34) => `<span class="ftxt" style="color:${c};font-size:${s}px">${t}</span>`;
function fxThrow(html, from, to, o = {}) { if (RM() || !from || !to) return Promise.resolve();
  const [x1, y1] = Array.isArray(from) ? from : center(from), [x2, y2] = Array.isArray(to) ? to : center(to); const d = document.createElement('div'); d.className = 'thrown'; d.innerHTML = html; d.style.cssText = `left:${x1}px;top:${y1}px`; $('#fx').appendChild(d);
  const arc = o.arc ?? 80, spin = o.spin ?? 0, dur = o.dur || 360, kf = [], N = 12; const my = Math.min(y1, y2) - arc;
  for (let i = 0; i <= N; i++) { const t = i / N, x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * (x1 + x2) / 2 + t * t * x2, y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2; kf.push({ transform: `translate(calc(-50% + ${x - x1}px),calc(-50% + ${y - y1}px)) rotate(${spin * t}deg) scale(${(o.s0 ?? .6) + ((o.s1 ?? 1.2) - (o.s0 ?? .6)) * t})`, opacity: i === 0 ? 0 : 1 }); }
  let tr = 0; if (o.trail) tr = setInterval(() => { const r = d.getBoundingClientRect(); const s = fxEl('spark', r.left + r.width / 2, r.top + r.height / 2, `--c:${o.trail}`); setTimeout(() => s.remove(), 450); }, 28);
  return new Promise(res => { const a = d.animate(kf, { duration: dur, delay: o.delay || 0, easing: o.ease || 'ease-in', fill: 'backwards' }); a.onfinish = () => { clearInterval(tr); d.remove(); if (o.ring !== false) fxRing(to, o.trail || '#fff', o.bigRing); res(); }; }); }
const COMIC = ['POW!', 'BAM!', 'WHAM!', 'BOOM!', 'ZAP!', 'KAPOW!', 'CRASH!', 'BONK!'];
function fxComic(el, text, color) { if (RM() || !el) return; const [x, y, r] = center(el); const c = fxEl('comic', x + (Math.random() - .5) * r.width * .4, y - r.height * .35, `--c:${color || pick(['#ffd23f', '#ff5a7a', '#6fe7f5', '#5fd38a', '#ff8c42'])};--rot:${(Math.random() * 24 - 12).toFixed(0)}deg`); c.innerHTML = `<i></i><b>${esc(text)}</b>`; setTimeout(() => c.remove(), 950); }
function fxSoundRings(from, to) { if (RM() || !from || !to) return Promise.resolve(); const [x1, y1] = center(from), [x2, y2] = center(to); const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  for (let i = 0; i < 5; i++) { const a = fxEl('sarc', x1, y1, `--rot:${ang}deg;animation-delay:${i * 70}ms;--dx:${x2 - x1}px;--dy:${y2 - y1}px`); setTimeout(() => a.remove(), 700 + i * 70); }
  ['♪', '♫', '♪'].forEach((n, i) => fxThrow(txtHTML(n, '#6fe7f5', 30), from, to, { arc: 40 + i * 30, delay: i * 90, dur: 420, ring: false }));
  return sleep(520).then(() => fxRing(to, '#6fe7f5', true)); }
function fxLetters(word, from, to, color = '#ff5a7a') { const w = String(word || 'ABC').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 8) || 'WORD'; return Promise.all([...w].map((ch, i) => fxThrow(`<span class="ltile" style="--c:${color}">${ch}</span>`, from, to, { arc: 60 + (i % 3) * 50, spin: 360, delay: i * 55, dur: 380, ring: i === w.length - 1, trail: i % 2 ? color : null }))); }
function fxAbove(el, html, ms = 700, cls = 'above') { if (RM() || !el) return Promise.resolve(); const [x, , r] = center(el); const d = fxEl(cls, x, r.top - 10); d.innerHTML = html; return new Promise(res => setTimeout(() => { d.remove(); res(); }, ms)); }
function fxDrop(html, el, o = {}) { if (RM() || !el) return Promise.resolve(); const [x, y] = center(el); return fxThrow(html, [x + 30, y - 320], [x, y], { arc: 0, dur: o.dur || 380, spin: o.spin || 0, s0: 1, s1: 1.1, ring: true, trail: o.trail }); }
function fxGrow(el, color = '#ff8c42') { if (RM() || !el) return; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = 'grow .9s cubic-bezier(.3,1.5,.5,1)'; fxAura(el, color); setTimeout(() => fxAura(el, color), 250); }
function fxTornado(el) { if (RM() || !el) return Promise.resolve(); const [x, y] = center(el); const t = fxEl('tornado', x, y); return new Promise(res => setTimeout(() => { t.remove(); res(); }, 650)); }
function fxGeyser(el) { if (RM() || !el) return; const [x, , r] = center(el); const g = fxEl('geyser', x, r.bottom, `width:${r.width}px`); setTimeout(() => g.remove(), 900); fxFlames(el); }
function fxStampede(name, n = 3) { if (RM()) return Promise.resolve(); const f = $('.field'); if (!f) return Promise.resolve(); const r = f.getBoundingClientRect();
  return Promise.all(Array.from({ length: n }, (_, i) => new Promise(res => { const c = document.createElement('img'); c.src = spr(name); c.className = 'px stampede'; c.style.cssText = `left:${r.left - 120}px;top:${r.top + r.height * (.35 + i * .15)}px`; $('#fx').appendChild(c);
    const a = c.animate([{ transform: 'translateX(0) scaleX(-1)' }, { transform: `translateX(${r.width + 240}px) scaleX(-1) translateY(-10px)` }], { duration: 650, delay: i * 120, easing: 'linear', fill: 'backwards' }); a.onfinish = () => { c.remove(); res(); }; }))); }
function fxWall(el, kind = 'hex') { if (RM() || !el) return; if(kind==='hex'&&wqArtFx('shield',el,{scale:1.45,ms:900})) return; const [x, y, r] = center(el); const w = fxEl('wallfx ' + kind, x + r.width * .55, y, `height:${r.height * 1.3}px`); if (kind === 'shell') w.innerHTML = sprHTML('turtle', r.width * 1.1); if (kind === 'book') w.innerHTML = picHTML('book', r.width * .9); setTimeout(() => w.remove(), 900); }
function fxStars(el, n = 6) { if (RM() || !el) return Promise.resolve(); const [x, y] = center(el); return Promise.all(Array.from({ length: Math.min(n, 14) }, (_, i) => fxThrow(picHTML('star', 30), [x + (Math.random() - .5) * 200, y - 300], [x + (Math.random() - .5) * 40, y], { arc: 0, dur: 360, delay: i * 60, spin: 360, ring: i % 3 === 0, trail: '#ffd23f' }))); }
function fxCrosshair(el) { if (RM() || !el) return Promise.resolve(); const [x, y] = center(el); const c = fxEl('xhair', x, y); return new Promise(res => setTimeout(() => { c.remove(); res(); }, 620)); }
function fxToEnergy(from, html) { const en = $('.energy'); if (!en) return Promise.resolve(); return Promise.all([0, 1, 2].map(i => fxThrow(html, from, en, { delay: i * 80, dur: 420, arc: 120, trail: '#ffd23f', ring: i === 2 }))).then(() => anim(en, 'pop', 350)); }
function fxCardsFly(from) { const h = $('.hand'); if (!h || RM()) return Promise.resolve(); return Promise.all([0, 1, 2].map(i => fxThrow('<span class="cardback"></span>', from, h, { delay: i * 90, dur: 420, arc: 140, spin: 360, ring: false }))); }
function fxBolt2(a, b, color = '#ff8fc7') { if (RM() || !a || !b) return; const [x1, y1] = center(a), [x2, y2] = center(b); const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI; const l = fxEl('zap', x1, y1, `width:${len}px;--rot:${ang}deg;--c:${color}`); setTimeout(() => l.remove(), 450); }
function fxShockText(el, text) { if (RM() || !el) return; const [x, y] = center(el); for (let i = 0; i < 3; i++) setTimeout(() => fxRing(el, '#ff5a1f', true), i * 110); const t = fxEl('shout', x, y - 40); t.textContent = text; setTimeout(() => t.remove(), 900); }
// card move table: (ctx, hitIndex) -> promise ; ctx = { hero, tEls, word, st }
const CARD_MOVES = {
  punch: (c) => fxThrow(actionIcon('punch',76)||txtHTML('👊','#fff',56), c.hero, c.tEls[0], { spin: -20, trail: '#ffd23f', s1: 1.6, bigRing: true }),
  twin: (c, h) => fxThrow(actionIcon('twin',64)||txtHTML('👊','#fff',46), c.hero, c.tEls[0], { arc: h ? -30 : 110, spin: h ? 30 : -30, trail: h ? '#6fe7f5' : '#ffd23f', dur: 280 }),
  listen: (c) => fxSoundRings(c.hero, c.tEls[0]),
  order: (c) => fxLetters(c.word, c.hero, c.tEls[0], '#ff5a7a'),
  spell: async (c) => { await fxLetters(c.word, c.hero, c.tEls[0], '#ff8c42'); fxBigSlash(c.tEls[0], '#ff8c42'); },
  clock: async (c) => { await fxAbove(c.tEls[0], `<img class="px spinclock" src="${pic('clock')}" alt="">`, 520); fxComic(c.tEls[0], 'RING RING!', '#ffd23f'); fxLightning(c.tEls[0]); },
  qa: (c) => fxThrow(txtHTML('?', '#5fd38a', 64), c.hero, c.tEls[0], { spin: 720, trail: '#5fd38a', s1: 1.8, bigRing: true }).then(() => fxComic(c.tEls[0], '!!', '#5fd38a')),
  magnify: async (c) => { await fxCrosshair(c.tEls[0]); fxThrow(actionIcon('magnify',66)||picHTML('magnify',50), c.hero, c.tEls[0], { trail: '#6fe7f5', dur: 300 }); await sleep(260); },
  chilli: (c) => fxThrow(sprHTML('chilli', 56), c.hero, c.tEls[0], { spin: 540, trail: '#ff5a1f', bigRing: true }).then(() => fxFlames(c.tEls[0])),
  timemac: async (c) => { fxAfterimages(c.hero, 4, -60); await fxAbove(c.tEls[0], `<img class="px rewind" src="${pic('clock')}" alt="">`, 520); fxThrow(txtHTML('⟲', '#b56cf0', 60), c.hero, c.tEls[0], { spin: -720, trail: '#b56cf0' }); await sleep(330); },
  combo: (c) => fxStars(c.tEls[0], 3 + (CB ? CB.combo : 3)),
  tsunami: async () => { AU.sfx('bighit'); await fxWave(); screenFlash('#6fe7f5'); },
  invade: async (c) => { await fxMeteors(c.tEls); screenFlash('#ff8c42'); },
  blackhole: async (c) => { await fxProjectile(c.hero, c.tEls[0], '#b56cf0', 30); await fxVortex(c.tEls[0]); screenFlash('#b56cf0'); },
  bash: (c) => fxCharge('buffalo', c.hero, c.tEls[0]),
  whip: async (c, h) => { c.tEls.forEach(e => fxBigSlash(e, h % 2 ? '#ffd23f' : '#ff5a7a')); fxComic(c.tEls[0], ['VÚT!', 'CHÁT!', 'BỐP!', 'VÙ!'][h % 4]); await sleep(130); },
  wind: async (c) => { fxSpeedLines(450); await fxTornado(c.tEls[0]); },
  matchc: async (c, h) => { const [x, y] = center(c.hero); await Promise.all([fxThrow('<span class="cardback"></span>', [x, y - 40], c.tEls[0], { arc: 120, spin: 360, dur: 300, ring: false }), fxThrow('<span class="cardback b2"></span>', [x, y + 30], c.tEls[0], { arc: -20, spin: -360, dur: 300, ring: false })]); fxBolt2(c.hero, c.tEls[0]); fxRing(c.tEls[0], '#ff8fc7', true); },
  shout: async (c) => { fxShockText(c.hero, (c.word || 'HELLO').toUpperCase().slice(0, 12) + '!!'); await fxSoundRings(c.hero, c.tEls[0]); },
  invadeDummy: null,
  // non-attack moves
  guard: (c) => { fxWall(c.hero, 'hex'); return sleep(250); },
  shell: (c) => { fxWall(c.hero, 'shell'); return sleep(300); },
  wall: (c) => { fxWall(c.hero, 'brick'); screenShake(); return sleep(350); },
  translate: async (c) => { fxWall(c.hero, 'book'); await fxCardsFly(c.hero); },
  dodge: async (c) => { const h = c.hero; if (h && !RM()) anim(h, 'flip', 600); fxAfterimages(h, 3, -50); await sleep(300); fxWall(h, 'hex'); },
  matchd: async (c) => { fxWall(c.hero, 'hex'); await fxCardsFly(c.hero); },
  milktea: (c) => fxDrop(actionIcon('milktea',76)||picHTML('juice',60), c.hero, { trail: '#ff8fc7' }).then(() => fxHeal(c.hero)),
  panadol: (c) => fxDrop(actionIcon('panadol',76)||picHTML('heal',56), c.hero, { spin: 360, trail: '#e2435b' }),
  lemon: (c) => fxToEnergy(c.hero, txtHTML('🍋', '#fff', 34)),
  book: async (c) => { await fxAbove(c.hero, `<img class="px openbook" src="${pic('book')}" alt="">`, 380); await fxCardsFly(c.hero); },
  compare: async (c) => { fxGrow(c.hero); fxShockText(c.hero, 'STRONGER!'); await sleep(450); },
  cows: async (c) => { await fxStampede('cow', 3); fxComic(c.hero, 'MOO!', '#fff'); },
  lava: async (c) => { fxGeyser(c.hero); fxGrow(c.hero, '#e2435b'); await sleep(500); },
};
CARD_MOVES.vision=CARD_MOVES.punch;
CARD_MOVES.herd=CARD_MOVES.bash;
CARD_MOVES.digits=CARD_MOVES.guard;
CARD_MOVES.alphabet=CARD_MOVES.book;
CARD_MOVES.phonics=CARD_MOVES.listen;
CARD_MOVES.plural=CARD_MOVES.twin;
CARD_MOVES.reading=CARD_MOVES.translate;
CARD_MOVES.missing=CARD_MOVES.spell;
CARD_MOVES.listenvi=CARD_MOVES.milktea;
CARD_MOVES.piclisten=CARD_MOVES.listen;
CARD_MOVES.complete=CARD_MOVES.spell;
CARD_MOVES.rune=CARD_MOVES.panadol;
CARD_MOVES.numberstorm=CARD_MOVES.tsunami;
CARD_MOVES.mirror=CARD_MOVES.guard;

// enemy attack styles
const EATK = { chick: 'peck', duck: 'peck', pig: 'stomp', cow: 'stomp', buffalo: 'stomp', turtle: 'stomp', saturn: 'stomp', gorilla: 'stomp', moon: 'ghost', ant: 'claw', ghost: 'ghost', mini_hole: 'ghost', blackhole: 'vortex', chilli: 'fire', lava: 'fire', sun: 'fire', core: 'fire', cake: 'fire', shark: 'bite', dog: 'bite', durian: 'spit', chips: 'spit', robot: 'laser', alien: 'laser', neutron: 'laser', star: 'laser', clock: 'ring', book: 'page', piano: 'note', meteor: 'meteor', tsunami: 'wave', teacher: 'ruler' };
async function enemyAttackFx(e, el) { if (RM() || !el) return; const hero = $('.hsp'); if (!hero) return; const sp = el.querySelector('.esp') || el; const kind = EATK[e.d.s] || 'claw';
  if (kind === 'stomp') { anim(sp, 'estomp', 420); await sleep(330); fxRing(hero, '#c9a36a', true); screenShake(); }
  else if (kind === 'fire') await fxThrow('<span class="fireball"></span>', sp, hero, { arc: 60, trail: '#ff5a1f', dur: 320 });
  else if (kind === 'laser') { anim(sp, 'elunge', 380); fxBolt2(sp, hero, '#ff3355'); await sleep(200); }
  else if (kind === 'ghost') await fxThrow('<span class="wisp"></span>', sp, hero, { arc: 140, trail: '#b56cf0', dur: 420 });
  else if (kind === 'vortex') { await fxVortex(hero); }
  else if (kind === 'bite') { anim(sp, 'elunge', 380); await sleep(150); const [x, y] = center(hero); const j = fxEl('jaws', x, y); setTimeout(() => j.remove(), 450); await sleep(160); }
  else if (kind === 'peck') { anim(sp, 'elunge', 380); await sleep(140); for (let i = 0; i < 3; i++) setTimeout(() => fxComic(hero, 'MỔ!', '#ffd23f'), i * 80); }
  else if (kind === 'spit') await fxThrow(sprHTML(e.d.s, 30), sp, hero, { spin: 540, arc: 120, trail: '#5fd38a', dur: 380 });
  else if (kind === 'ring') { await fxAbove(el, `<img class="px spinclock" src="${pic('clock')}" alt="">`, 380); fxSoundRings(sp, hero); await sleep(250); }
  else if (kind === 'page') await fxThrow('<span class="cardback b2"></span>', sp, hero, { spin: 720, arc: 90, dur: 320 });
  else if (kind === 'note') { await fxSoundRings(sp, hero); }
  else if (kind === 'meteor') await fxMeteors([hero]);
  else if (kind === 'wave') await fxWave();
  else if (kind === 'ruler') await fxRulerDrop(hero);
  else { anim(sp, 'elunge', 380); await sleep(160); const [x, y] = center(hero); const c = fxEl('claw', x, y); setTimeout(() => c.remove(), 420); } }

// ===== QUESTION MODAL =====
// ask(q, opts) -> Promise<{ok, fast, time}>
let ASKING = false;
function qTime(q) { const base = (q.text?.includes('\n\n') ? 18 : 0) + (q.mode === 'mc' ? (q.kind === 'translate' ? 28 : q.picOpts ? 16 : 20) : q.mode === 'match' ? 45 : q.mode === 'speak' ? 0 : 40) + (hasRelic('hourglass') ? 8 : 0) - (hasRelic('crown') ? 5 : 0); let t = base * DIFF[(RUN && RUN.diff) || SETTINGS.diff].timer * (RUN && RUN.asc >= 4 ? .8 : 1); if (CB && CB.p.rush > 0) t *= .6; return SETTINGS.timer === false ? 0 : Math.round(t); }
function ask(q, opts = {}) {
  if (!visualComplete(q)) {
    console.warn('Incomplete visual question blocked:', q && q.key);
    q = GEN.find(g=>g.id==='envi').gen({});
  }
  return new Promise(resolve => {
    ASKING = true; const t0 = performance.now(); const limit = opts.noTimer ? 0 : qTime(q); let lastTick = 99, done = false, raf = 0, retry = !!opts.retry, removed = null, cheat = !!opts.cheat;
    if (q.mode === 'mc' && hasRelic('conan') && q.options.length > 2) removed = pick(q.options.filter(o => o !== q.answer));
    let removed2 = null; if (q.mode === 'mc' && opts.fifty) { const w = shuffle(q.options.filter(o => o !== q.answer && o !== removed)); if (q.options.length > 2) { if (!removed) removed = w.shift(); if (q.options.length > 3 && w.length) removed2 = w.shift(); } }
    const title = opts.title || `<span class="qk">${QKIND_VI[q.kind] || ''}</span>`;
    const combo = CB ? `<span class="qcombo ${CB.combo >= 3 ? 'hot' : ''}">Combo ×${CB.combo}</span>` : '';
    let body = '';
    const speakBtn = (q.speak && TTS.ok && SETTINGS.tts) ? `<button class="spk" id="qSpk" aria-label="Nghe">🔊</button>` : '';
    if (q.mode === 'mc' && q.picOpts) body = `<div class="opts picgrid">${q.options.map((o, i) => `<button class="opt picopt ${o === removed || o === removed2 ? 'gone' : ''} ${cheat && o === q.answer ? 'cheat' : ''}" data-o="${i}" ${o === removed || o === removed2 ? 'disabled' : ''}><span class="ok">${i + 1}</span>${picTag(PIC_WORDS[o], 'option-art')}${q.hideLabels ? "" : `<span class="pl">${esc(o)}</span>`}</button>`).join('')}</div>`;
    else if (q.mode === 'mc') body = `<div class="opts ${q.options.some(o => o.length > 22) ? 'long' : ''}">${q.options.map((o, i) => `<button class="opt ${o === removed || o === removed2 ? 'gone' : ''} ${cheat && o === q.answer ? 'cheat' : ''}" data-o="${i}" ${o === removed || o === removed2 ? 'disabled' : ''}><span class="ok">${i + 1}</span>${esc(o)}</button>`).join('')}</div>`;
    else if (q.mode === 'type') body = `<form id="qForm" class="tform" autocomplete="off"><input id="qIn" class="tin" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Gõ tiếng Anh..." enterkeyhint="done"><button class="btn pri" type="submit">Xong</button></form>${cheat ? `<div class="cheattxt">Gợi ý: <b>${esc(q.answer)}</b></div>` : ''}`;
    else if (q.mode === 'order') body = `<div class="built" id="qBuilt"></div><div class="tiles" id="qTiles">${q.tiles.map((t, i) => `<button class="tile" data-t="${i}">${esc(t)}</button>`).join('')}</div><div class="row" style="justify-content:center"><button class="btn" id="qClr">Xóa</button><button class="btn pri" id="qGo" disabled>Xong</button></div>${cheat ? `<div class="cheattxt">Gợi ý: <b>${esc(q.answer)}</b></div>` : ''}`;
    else if (q.mode === 'match') { const L = shuffle(q.pairs.map(p => p[0])), Rr = shuffle(q.pairs.map(p => p[1])); body = `<div class="match"><div class="mcol">${L.map(t => `<button class="tile ml" data-en="${esc(t)}">${esc(t)}</button>`).join('')}</div><div class="mcol">${Rr.map(t => `<button class="tile mr" data-vi="${esc(t)}">${esc(t)}</button>`).join('')}</div></div><div class="small center" id="qMist" style="color:#6a5a8a">Sai: 0 (được sai tối đa 1 lần)</div>`; }
    else if (q.mode === 'speak') body = `<div class="spkbox"><button class="micb" id="qMic">🎤 Bấm rồi nói</button><div class="heard" id="qHeard">Bấm 🔊 để nghe mẫu, rồi bấm 🎤 và đọc to.</div><button class="btn" id="qSkip">Bỏ qua (không có micro)</button></div>`;
    else if (q.mode === 'pick') body = `<div class="tiles pickw">${q.tiles.map((t, i) => `<button class="tile ${cheat && t === q.answer ? 'cheat' : ''}" data-p="${i}">${esc(t)}</button>`).join('')}</div>`;
    const m = modal(`<div class="qhead">${title}${combo}</div>${opts.card ? `<div class="qcard">Lá bài: <b>${opts.card}</b></div>` : ''}${limit ? '<div class="tbar"><i id="qT"></i></div>' : ''}<div class="qprompt">${esc(q.prompt)}</div>${q.html || ''}${q.text ? `<div class="qtext ${q.listen ? 'listen' : ''} ${q.text.length > 40 ? 'long' : ''}">${q.listen ? `<button class="bigspk" id="qSpk2">🔊 Nghe lại</button>` : esc(q.text)} ${q.listen ? '' : speakBtn}</div>` : speakBtn}${body}<div id="qFb"></div>`, 'quiz');
    if (q.speak && (q.listen || opts.autoSpeak)) setTimeout(() => TTS.say(q.speak, q.listen ? .8 : .9), 200);
    const spk = () => { AU.sfx('click'); TTS.say(q.speak, .8); };
    if ($('#qSpk')) $('#qSpk').onclick = spk; if ($('#qSpk2')) $('#qSpk2').onclick = spk;
    // timer
    if (limit) { const tick = () => { if (done) return; const el = (performance.now() - t0) / 1000; const f = 1 - el / limit; const bar = $('#qT'); if (bar) { bar.style.width = Math.max(0, f * 100) + '%'; bar.className = f < .25 ? 'low' : ''; } const left = Math.ceil(limit - el); if (left <= 5 && left !== lastTick) { lastTick = left; AU.sfx('tick'); } if (f <= 0) { finish(null, true); return; } raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
    function finish(given, timeout) {
      if (done) return; const ok = !timeout && checkAnswer(q, given); const time = (performance.now() - t0) / 1000;
      if (!ok && retry && !timeout) { retry = false; AU.sfx('bad'); const fb = $('#qFb'); fb.innerHTML = `<div class="fb retry">✨ Cục Tẩy Thần Kì! Được thử lại một lần.</div>`; if (q.mode === 'mc') { const b = [...m.querySelectorAll('.opt')].find(b => q.options[+b.dataset.o] === given); if (b) { b.disabled = true; b.classList.add('gone'); } } if (q.mode === 'order') clearBuilt(); if (q.mode === 'type') { $('#qIn').value = ''; $('#qIn').focus(); } if (q.mode === 'pick') { const b = [...m.querySelectorAll('.tile')].find(b => q.tiles[+b.dataset.p] === given); if (b) { b.disabled = true; b.classList.add('gone'); } } if (CB) CB.usedEraser = true; return; }
      done = true; cancelAnimationFrame(raf); ASKING = false; if(document.activeElement&&document.activeElement.tagName==='INPUT')document.activeElement.blur();
      const fastLim = q.mode === 'mc' ? 5 : q.mode === 'match' ? 14 : q.mode === 'speak' ? 9 : 12; const fast = ok && time <= fastLim && !opts.noFast;
      const review = !!(q.key && MEM.data[q.key] && MEM.data[q.key].w > 0); MEM.rec(q.key, ok, q.info); if(q.key&&q.key.startsWith('g3:'))try{const p=JSON.parse(localStorage.getItem('g3-adventure-progress')||'{}'), id=q.key.slice(3), d=p[id]||{ok:0,wrong:0};d[ok?'ok':'wrong']++;p[id]=d;localStorage.setItem('g3-adventure-progress',JSON.stringify(p));}catch(e){}
      META.gs = META.gs || {}; for (const gid of uniq(q.groups || [])) { const s = META.gs[gid] || (META.gs[gid] = { c: 0, w: 0 }); s[ok ? 'c' : 'w']++; } META[ok ? 'correct' : 'wrong']++; saveMeta();
      if (!ok && CB && (q.info || q.answer)) { CB.missed = CB.missed || []; const it = q.info || `${q.text || q.prompt} → ${q.answer}`; if (!CB.missed.some(x => x[0] === it)) CB.missed.push([it, q.speakAfter || (q.mode !== 'mc' || /^[\x00-\x7F]+$/.test(q.answer) ? q.answer : '')]); }
      if (RUN) { RUN.stats[ok ? 'correct' : 'wrong']++; if (!ok && q.info) { RUN.stats.missed = RUN.stats.missed || []; if (!RUN.stats.missed.includes(q.info)) RUN.stats.missed.push(q.info); } }
      if (ok && time < 2) ach('speed'); if (META.correct >= 100) ach('words100'); if (META.correct >= 500) ach('words500');
      // visual feedback
      m.querySelectorAll('button').forEach(b => b.disabled = true);
      if (q.mode === 'mc') m.querySelectorAll('.opt').forEach(b => { const o = q.options[+b.dataset.o]; if (o === q.answer) b.classList.add('right'); else if (o === given) b.classList.add('wrong'); });
      if (q.mode === 'pick') m.querySelectorAll('.tile').forEach(b => { const o = q.tiles[+b.dataset.p]; if (o === q.answer) b.classList.add('right'); else if (o === given) b.classList.add('wrong'); });
      const fb = $('#qFb'); if (q.mode === 'match') m.querySelectorAll('.tile').forEach(b => b.disabled = true);
      const mbx = m.querySelector('.mbox'); if (ok && mbx && !RM()) { mbx.classList.add('okglow'); const [cx, cy] = center(mbx); fxConfetti(cx, cy - 60, fast ? 40 : 22, .7); } else if (!ok && mbx) anim(mbx, 'shake', 420);
      if (ok) { AU.sfx('ok'); if (fast) setTimeout(() => AU.sfx('fast'), 250); fb.innerHTML = `<div class="fb good">${pick(['ĐÚNG RỒI!', 'CHUẨN!', 'XUẤT SẮC!', 'GIỎI QUÁ!', 'TUYỆT VỜI!'])}${fast ? ' <span class="fastb">⚡ NHANH!</span>' : ''}</div>`; if (q.speakAfter && SETTINGS.tts && opts.sayAfter !== false) TTS.say(q.speakAfter, .95); setTimeout(() => { closeModal(); resolve({ ok, fast, time, review }); }, window.__fast ? 0 : 750); }
      else { AU.sfx('bad'); fb.innerHTML = `<div class="fb badfb">${timeout ? '⏰ HẾT GIỜ!' : q.mode === 'speak' ? 'CHƯA RÕ LẮM!' : 'CHƯA ĐÚNG!'}</div>${q.mode === 'speak' ? `<div class="center small">Máy nghe được: “${esc(given || '')}”</div>` : ''}<div class="explain"><div>Đáp án: <b>${esc(q.answer)}</b></div><div class="muted">${esc(q.explain || '')}</div></div><div class="row" style="justify-content:center"><button class="btn spkb" id="qSay">🔊 Nghe</button><button class="btn pri" id="qOk">Hiểu rồi!</button></div>`;
        const say = q.speakAfter || q.speak; $('#qSay').disabled = !(say && TTS.ok); $('#qSay').onclick = () => TTS.say(say, .8); $('#qOk').dataset.t = Date.now(); $('#qOk').onclick = () => { AU.sfx('click'); closeModal(); resolve({ ok, fast: false, time }); }; if (window.__fast) { closeModal(); resolve({ ok, fast: false, time }); } else $('#qOk').focus(); }
    }
    // inputs
    if (q.mode === 'mc') m.querySelectorAll('.opt').forEach(b => b.onclick = () => finish(q.options[+b.dataset.o]));
    if (q.mode === 'pick') m.querySelectorAll('.tile').forEach(b => b.onclick = () => finish(q.tiles[+b.dataset.p]));
    if (q.mode === 'speak') { let heard = '', live = '', listening = false, stopT = 0; const H = $('#qHeard'), B = $('#qMic');
      const show = () => { H.textContent = (heard + ' ' + live).trim() ? `Nghe được: “${(heard + ' ' + live).trim()}”` : 'Đang nghe... hãy nói to!'; };
      const end = () => { clearTimeout(stopT); listening = false; B.classList.remove('on'); B.textContent = '🎤 Bấm rồi nói'; const said = (heard + ' ' + live).trim(); if (said) finish(said); else H.textContent = 'Chưa nghe thấy gì. Bấm 🎤 để thử lại.'; };
      if (DICT && !DICT.__wq) { DICT.__wq = 1; }
      B.onclick = () => { if (!DICT) { H.textContent = 'Máy này không dùng được micro trong trò chơi.'; return; } if (listening) { DICT.stop().catch(() => {}); return; }
        heard = ''; live = ''; listening = true; B.classList.add('on'); B.textContent = '⏹ Đang nghe... bấm để dừng';
        DICT.onPartial(({ text }) => { if (!done) { live = text; show(); } }); DICT.onFinal(({ text }) => { if (!done) { heard = (heard + ' ' + text).trim(); live = ''; show(); } });
        DICT.onState(({ state }) => { if (state === 'idle' && listening && !done) end(); });
        DICT.start().catch(err => { listening = false; B.classList.remove('on'); B.textContent = '🎤 Bấm rồi nói'; H.textContent = String(err && err.message || err).includes('not_granted') ? 'Micro chưa được cho phép. Có thể bỏ qua câu này.' : 'Không bật được micro. Thử lại hoặc bỏ qua.'; });
        stopT = setTimeout(() => { if (listening) DICT.stop().catch(() => {}); }, 6000); };
      $('#qSkip').onclick = () => { done = true; cancelAnimationFrame(raf); ASKING = false; closeModal(); resolve({ ok: false, skip: true, time: 0 }); }; }
    if (q.mode === 'match') { let selL = null, selR = null, mist = 0, got = 0; const pairOf = Object.fromEntries(q.pairs);
      const tryPair = () => { if (!selL || !selR) return; const en = selL.dataset.en, vi = selR.dataset.vi; if (pairOf[en] === vi) { selL.classList.add('right'); selR.classList.add('right'); selL.disabled = selR.disabled = true; got++; AU.sfx('coin'); TTS.say(en, .9); if (got === q.pairs.length) setTimeout(() => finish(mist), 300); } else { mist++; AU.sfx('bad'); const a = selL, b = selR; a.classList.add('wrong'); b.classList.add('wrong'); setTimeout(() => { a.classList.remove('wrong'); b.classList.remove('wrong'); }, 450); $('#qMist').textContent = `Sai: ${mist} (được sai tối đa 1 lần)`; if (mist > 1) setTimeout(() => finish(mist), 450); }
        selL.classList.remove('in'); selR.classList.remove('in'); selL = selR = null; };
      m.querySelectorAll('.ml').forEach(b => b.onclick = () => { if (selL) selL.classList.remove('in'); selL = b; b.classList.add('in'); AU.sfx('card'); tryPair(); });
      m.querySelectorAll('.mr').forEach(b => b.onclick = () => { if (selR) selR.classList.remove('in'); selR = b; b.classList.add('in'); AU.sfx('card'); tryPair(); }); }
    if (q.mode === 'type') { const f = $('#qForm'), inp = $('#qIn'); if(!matchMedia('(pointer: coarse)').matches)setTimeout(()=>inp.focus(),50); f.onsubmit = e => { e.preventDefault(); if (inp.value.trim()) finish(inp.value); }; }
    let built = [];
    function clearBuilt() { built = []; m.querySelectorAll('#qTiles .tile').forEach(b => { b.disabled = false; b.classList.remove('used'); }); renderBuilt(); }
    function renderBuilt() { const el = $('#qBuilt'); if (!el) return; el.innerHTML = built.length ? built.map((i, k) => `<button class="tile in" data-k="${k}">${esc(q.tiles[i])}</button>`).join('') : '<span class="muted">Chạm vào các từ bên dưới theo đúng thứ tự</span>'; el.querySelectorAll('.tile').forEach(b => b.onclick = () => { const k = +b.dataset.k; const i = built[k]; built.splice(k, 1); const t = m.querySelector(`#qTiles [data-t="${i}"]`); t.disabled = false; t.classList.remove('used'); AU.sfx('card'); renderBuilt(); }); $('#qGo').disabled = built.length !== q.tiles.length; if (built.length === q.tiles.length && !window.__fast) {} }
    if (q.mode === 'order') { renderBuilt(); m.querySelectorAll('#qTiles .tile').forEach(b => b.onclick = () => { built.push(+b.dataset.t); b.disabled = true; b.classList.add('used'); AU.sfx('card'); renderBuilt(); }); $('#qClr').onclick = clearBuilt; $('#qGo').onclick = () => finish(built.map(i => q.tiles[i]).join(' ')); }
    // keyboard 1-4
    m.onkeydown = e => { if (q.mode === 'mc' && /^[1-4]$/.test(e.key)) { const b = m.querySelector(`.opt[data-o="${+e.key - 1}"]`); if (b && !b.disabled) b.click(); } };
    if (window.__autoAnswer) setTimeout(() => { if (done) return; const ok = window.__autoAnswer(q); let g = q.answer; if (q.mode === 'match') { finish(ok ? 0 : 2); return; } if (!ok) { g = q.mode === 'mc' ? q.options.find(o => o !== q.answer) : q.mode === 'pick' ? q.tiles.find(o => o !== q.answer) : 'zzz'; } finish(g); if (retry === false && !done) finish(q.mode === 'mc' ? q.options.find(o => o !== q.answer && o !== g) || q.answer : 'zzz'); }, 1);
  });
}
document.addEventListener('keydown', e => { const m = $('#modal'); if (m.classList.contains('show') && m.onkeydown) m.onkeydown(e); if (e.key === 'Enter' && $('#qOk') && !$('#qOk').disabled && Date.now() - (+$('#qOk').dataset.t || 0) > 500) { e.preventDefault(); $('#qOk').click(); } });

// ===== GAME: run, map, combat, screens =====
let CB = null; // combat state
let BUSY = false;
const app = () => $('#app');
let LAST_SCR = '';
function setScreen(html, cls = '') { const a = app(); a.className = (RUN ? 'act' + RUN.act : 'act1') + ' ' + cls; a.style.backgroundImage = RUN && !/battlemode|bossbg/.test(cls) ? `linear-gradient(#07101bb8,#07101bea),url("${sceneURL(Math.min(4, RUN.act))}")` : ''; a.innerHTML = html;
  const key = (cls.split(' ')[0] || '') + '|' + ((html.match(/class="scr ([\w-]+)/) || [])[1] || ''); if (key !== LAST_SCR) { LAST_SCR = key; const s = a.querySelector('.scr'); if (s && !RM()) s.classList.add('scr-in'); } setAmbient(ambientFor(cls)); }

// ---------- NEW RUN ----------
function newRun(charId, mode, diff, opt = {}) {
  const ch = CHARS[charId]; const seed = opt.seed || Math.floor(Math.random() * 1e9);
  RNG = mulberry32(seed);
  RUN = { v: 1, seed, char: charId, skin: opt.skin || 'base', mode, diff, asc: opt.asc || 0, act: opt.act || 1, startAct: opt.act || 1, hp: 0, max: Math.round(ch.hp * DIFF[diff].php), gold: 99, deck: ch.deck.map(id => ({ id, up: 0 })), relics: [ch.relic], potions: [], maxPot: 3, map: null, at: -1, floor: 0, battles: 0, removeCost: 60,
    stats: { correct: 0, wrong: 0, kills: 0, maxCombo: 0, floors: 0, missed: [] }, daily: !!opt.daily, t0: Date.now() };
  if (RUN.asc >= 6) RUN.max -= 8; RUN.hp = RUN.max; META.runs++; saveMeta();
  RUN.map = mode === 'endless' ? null : genMap(RUN.act, mode === 'quick' ? 6 : 8); if (mode !== 'endless') newSecret();
  RNG = Math.random; if (opt.daily) RNG = mulberry32(seed + 7);
  saveRun(); AU.play(RUN.act); if (mode === 'endless') showTower(); else if (mode === 'full' && !opt.daily) showStory(); else showActIntro();
}
function showStory() {
  const pages = [
    ['blackhole', 'Một đêm nọ, một <b>HỐ ĐEN</b> khổng lồ xuất hiện trên bầu trời và nuốt mất toàn bộ từ vựng tiếng Anh của trường!'],
    ['ghost', 'Sáng hôm sau, cả lớp không ai nói được tiếng Anh nữa. Quái vật kéo đến khắp nơi: gà con cáu kỉnh, trâu khổng lồ, ma nghĩa trang...'],
    [CHARS[RUN.char].spr, 'Chỉ còn <b>bạn</b> nhớ được tiếng Anh! Mỗi câu trả lời đúng là một đòn đánh. Hãy đi qua Bản Làng, Thành Phố và cả Vũ Trụ để đánh bại Hố Đen!'],
  ];
  let i = 0; const show = () => { const [sp, t] = pages[i]; setScreen(`<div class="scr center story"><div class="storybox panel">${sp === CHARS[RUN.char].spr ? heroImg('big bob') : sprImg(sp, 'big bob')}<p>${t}</p><div class="row" style="justify-content:center"><button class="btn" id="stSkip">Bỏ qua</button><button class="btn pri" id="stNext">${i < pages.length - 1 ? 'Tiếp ▶' : 'Bắt đầu phiêu lưu!'}</button></div><div class="dots">${pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div></div></div>`, 'act3');
    $('#stSkip').onclick = () => { AU.sfx('click'); showActIntro(); }; $('#stNext').onclick = () => { AU.sfx('click'); i++; if (i < pages.length) show(); else showActIntro(); }; };
  show();
}
// ---------- ENDLESS TOWER ----------
function towerNext(f) { if (f % 10 === 0) return 'boss'; if (f % 5 === 0) return 'elite'; if (f % 3 === 0) return 'camp'; return 'battle'; }
function showTower() {
  CB = null; const f = RUN.floor + 1; const nx = towerNext(f); RUN.act = Math.min(3, 1 + Math.floor((f - 1) / 8) % 3); const bossId = ['buffalo', 'core', 'blackhole', 'teacher'][(Math.floor(f / 10) - 1 + 400) % 4];
  const lab = { battle: ['battle', 'Trận đấu'], elite: ['elite', 'Tinh anh'], camp: ['rest', 'Trạm nghỉ (chọn cửa hàng / lửa trại / sự kiện)'], boss: ['boss', 'TRÙM: ' + (ENEMIES[bossId] ? ENEMIES[bossId].n : '')] }[nx];
  const floors = Array.from({ length: 7 }, (_, i) => f + 5 - i).filter(x => x > 0);
  setScreen(`${topBar()}<div class="scr center tower"><h2 class="vnh" style="color:var(--accent)">THÁP VÔ TẬN</h2><p class="muted">Kỷ lục của bạn: tầng <b>${META.endlessBest || 0}</b></p>
  <div class="tstack">${floors.map(x => `<div class="tfl ${x === f ? 'cur' : x < f ? 'done' : ''}"><span class="pxf">${x}</span>${icoImg({ battle: 'battle', elite: 'elite', camp: 'rest', boss: 'boss' }[towerNext(x)])}</div>`).join('')}</div>
  <p>Tầng tiếp theo: ${icoImg(lab[0], 'in')} <b>${lab[1]}</b></p><button class="btn pri" id="tUp">Leo lên tầng ${f} ▲</button></div>`);
  bindTop(); $('#tUp').onclick = () => { AU.sfx('click'); enterTower(); };
}
async function enterTower() {
  RUN.floor++; RUN.stats.floors++; const f = RUN.floor; const nx = towerNext(f); RUN.act = Math.min(3, 1 + Math.floor((f - 1) / 8) % 3);
  if (nx === 'battle') { RUN.pending = 'battle'; saveRun(); return startCombat(pick(ENC[RUN.act][f < 3 ? 'easy' : 'normal']), 'battle'); }
  if (nx === 'elite') { RUN.pending = 'elite'; saveRun(); return startCombat(pick(ENC[RUN.act].elite), 'elite'); }
  if (nx === 'boss') { const id = ['buffalo', 'core', 'blackhole', 'teacher'][(f / 10 - 1) % 4]; RUN.pending = 'tboss'; RUN.tboss = id; saveRun(); if (id === 'teacher') RUN.act = 4; return startCombat([id], 'boss'); }
  const c = await evScreen('robot', `Trạm nghỉ tầng ${f}`, 'Chọn nơi muốn ghé:', [{ l: '🛒 Cửa hàng' }, { l: '🔥 Lửa trại' }, { l: '❓ Sự kiện bí ẩn' }]);
  RUN.pending = ['shop', 'rest', 'event'][c]; saveRun(); [showShop, showRest, showEvent][c]();
}
// ---------- MAP ----------
function genMap(act, rows) {
  const COLS = 5, grid = {}, nodes = [];
  const get = (r, c) => { const k = r + ',' + c; if (!(k in grid)) { grid[k] = nodes.length; nodes.push({ id: nodes.length, row: r, col: c, next: [], type: null, jx: (RNG() - .5) * 8, jy: (RNG() - .5) * 14 }); } return grid[k]; };
  const starts = shuffle([0, 1, 2, 3, 4]);
  for (let p = 0; p < 4; p++) { let c = p < 3 ? starts[p] : rnd(COLS); let prev = get(0, c);
    for (let r = 1; r < rows; r++) { c = clamp(c + pick([-1, 0, 1]), 0, COLS - 1); const n = get(r, c); if (!nodes[prev].next.includes(n)) nodes[prev].next.push(n); prev = n; } }
  const boss = nodes.length; nodes.push({ id: boss, row: rows, col: 2, next: [], type: 'boss', jx: 0, jy: 0 });
  nodes.forEach(n => { if (n.row === rows - 1) n.next = [boss]; });
  const parents = id => nodes.filter(n => n.next.includes(id));
  for (const n of nodes) { if (n.type) continue; const r = n.row;
    if (r === 0) n.type = 'battle'; else if (r === rows - 1) n.type = 'rest'; else if (r === Math.floor(rows / 2)) n.type = 'treasure';
    else { for (let t = 0; t < 6; t++) { const w = [['battle', 44], ['event', 24], ['elite', r >= 2 ? 14 : 0], ['shop', r >= 1 ? 11 : 0], ['rest', r >= 2 && r < rows - 2 ? 8 : 0]]; let tot = w.reduce((a, b) => a + b[1], 0), x = RNG() * tot; let ty = 'battle'; for (const [k, v] of w) { x -= v; if (x <= 0) { ty = k; break; } } n.type = ty; if (ty === 'battle' || ty === 'event' || !parents(n.id).some(p => p.type === ty)) break; } } }
  return { rows, nodes, act };
}
const NODE_INFO = { battle: ['battle', 'Trận đấu'], elite: ['elite', 'Tinh anh (mạnh, có báu vật)'], shop: ['shop', 'Cửa hàng'], rest: ['rest', 'Lửa trại (nghỉ ngơi)'], event: ['event', 'Sự kiện bí ẩn'], treasure: ['treasure', 'Rương báu'], boss: ['boss', 'TRÙM'] };
function reachable() { const m = RUN.map; if (RUN.at < 0) return m.nodes.filter(n => n.row === 0).map(n => n.id); return m.nodes[RUN.at].next; }
function topBar() {
  const hpPct = RUN.hp / RUN.max * 100;
  return `<div class="top"><div class="tstat hp" title="Máu">${icoImg('heart', 'ti')}<b>${RUN.hp}/${RUN.max}</b><i style="width:${hpPct}%"></i></div><div class="tstat" title="Vàng">${icoImg('coin', 'ti')}<b>${RUN.gold}</b></div>
  <div class="pots">${Array.from({ length: RUN.maxPot }, (_, i) => RUN.potions[i] ? `<button class="pot" data-pot="${i}" title="${esc(POTIONS[RUN.potions[i]].n)}">${POTIONS[RUN.potions[i]].ic}</button>` : '<span class="pot empty"></span>').join('')}</div>
  <div class="tfloor pxf">${RUN.mode === 'endless' ? 'FLOOR ' + RUN.floor : (RUN.act > 3 ? 'FINAL' : 'ACT ' + RUN.act) + ' · ' + RUN.floor}</div><button class="tbtn" data-a="mute" title="Bật/tắt âm thanh">${SETTINGS.sfx || SETTINGS.music ? '🔊' : '🔇'}</button>
  <button class="tbtn" data-a="deck" title="Bộ bài">🃏 ${RUN.deck.length}</button><button class="tbtn" data-a="menu" title="Tạm dừng">☰</button></div>
  <div class="relics">${RUN.relics.map(r => `<button class="relic" data-relic="${r}" title="${esc(RELICS[r].n)}: ${esc(RELICS[r].d)}">${RELICS[r].ic}</button>`).join('')}</div>`;
}
function showMap() {
  CB = null; const m = RUN.map, R = reachable(); const rows = m.rows; const H = (rows + 1) * 92 + 120;
  const pos = n => ({ x: (n.col + .5) / 5 * 100 + n.jx, y: H - 70 - n.row * 92 + n.jy });
  let lines = ''; for (const n of m.nodes) for (const t of n.next) { const a = pos(n), b = pos(m.nodes[t]); const done = n.id === RUN.at || (RUN.path || []).includes(n.id) && (RUN.path || []).includes(t); lines += `<line x1="${a.x}%" y1="${a.y}" x2="${b.x}%" y2="${b.y}" class="${done ? 'done' : ''}"/>`; }
  const nodesH = m.nodes.map(n => { const p = pos(n); const st = (RUN.path || []).includes(n.id) ? 'visited' : R.includes(n.id) ? 'can' : ''; const big = n.type === 'boss';
    return `<button class="mnode ${n.type} ${st} ${big ? 'big' : ''} pop" style="left:${p.x}%;top:${p.y}px;--d:${n.row}" data-node="${n.id}" ${st === 'can' ? '' : 'tabindex="-1"'} title="${NODE_INFO[n.type][1]}">${big ? sprImg(ENC[Math.min(3, RUN.act)] ? (RUN.act > 3 ? 'teacher' : ENEMIES[ENC[RUN.act].boss[0]].s) : 'teacher', 'bossimg') : icoImg(NODE_INFO[n.type][0])}</button>`; }).join('');
  const ai = ACT_INFO[RUN.act];
  setScreen(`${topBar()}${RUN.secret ? `<div class="secbar">${secretHTML()}</div>` : ''}<div class="scr mapscr" id="mapScroll"><div class="maphead"><h2>${ai.n}</h2><div class="muted small">${ai.sub} · chọn ô sáng để đi tiếp</div></div><div class="map" style="height:${H}px"><svg class="mlines" width="100%" height="${H}">${lines}</svg>${nodesH}</div>
  <div class="legend">${Object.entries(NODE_INFO).map(([k, v]) => `<span>${icoImg(v[0])}${v[1]}</span>`).join('')}</div></div>`, 'mapmode');
  mapHeroMarker();
  const sc = $('#mapScroll'); const cur = RUN.at >= 0 ? pos(m.nodes[RUN.at]).y : H; sc.scrollTop = Math.max(0, cur - sc.clientHeight * .6);
  bindTop();
  if (!META.mapTut && !window.__fast) { META.mapTut = 1; saveMeta(); setTimeout(() => infoBox(`<h3>Bản đồ</h3><div class="tut">${icoImg('battle')}<p>Chạm vào một <b>ô đang sáng</b> để đi tới. Mỗi ô là một trận đấu, cửa hàng, lửa trại hoặc sự kiện. Đường đi lên trên cùng là <b>TRÙM</b>!</p></div><div class="tut">${icoImg('event')}<p>Ô <b>🔤 Từ bí mật</b> phía trên: mỗi trận thắng mở thêm 1 chữ. Đoán sớm được thưởng lớn!</p></div>`, 'Đã hiểu'), 400); }
  if ($('#secretBtn')) $('#secretBtn').onclick = () => { AU.sfx('click'); secretGuess(); };
  document.querySelectorAll('.mnode.can').forEach(b => b.onclick = () => { AU.init(); AU.sfx('click'); enterNode(+b.dataset.node); });
}
function bindTop() {
  document.querySelectorAll('[data-pot]').forEach(b => b.onclick = () => usePotionMenu(+b.dataset.pot));
  document.querySelectorAll('[data-relic]').forEach(b => b.onclick = () => infoBox(`<h3>${RELICS[b.dataset.relic].ic} ${esc(RELICS[b.dataset.relic].n)}</h3><p>${esc(RELICS[b.dataset.relic].d)}</p>`));
  const d = document.querySelector('[data-a="deck"]'); if (d) d.onclick = () => showDeck();
  const mn = document.querySelector('[data-a="menu"]'); if (mn) mn.onclick = () => pauseMenu();
  const mu = document.querySelector('[data-a="mute"]'); if (mu) mu.onclick = () => { const on = !(SETTINGS.sfx || SETTINGS.music); SETTINGS.sfx = SETTINGS.music = on; saveSettings(); if (on) { const t = AU.track; AU.track = null; AU.play(t || 1); } else AU.stop(); mu.textContent = on ? '🔊' : '🔇'; };
}
function enterNode(id) {
  const n = RUN.map.nodes[id]; RUN.at = id; RUN.path = (RUN.path || []).concat(id); RUN.floor++; RUN.stats.floors++; RUN.pending = n.type; saveRun();
  if (n.type === 'battle') { const pool = ENC[RUN.act][RUN.battles < 2 ? 'easy' : 'normal']; RUN.battles++; startCombat(RUN.battles > 1 && RNG() < .1 ? ['goldpig'] : pick(pool), 'battle'); }
  else if (n.type === 'elite') startCombat(pick(ENC[RUN.act].elite), 'elite');
  else if (n.type === 'boss') bossIntro();
  else if (n.type === 'shop') showShop();
  else if (n.type === 'rest') showRest();
  else if (n.type === 'treasure') showTreasure();
  else if (n.type === 'event') showEvent();
}
function resumeNode() { const t = RUN.pending; if (!t) return RUN.mode === 'endless' ? showTower() : showMap(); if (t === 'tboss') return startCombat([RUN.tboss], 'boss'); const n = RUN.map.nodes[RUN.at];
  if (t === 'battle') startCombat(pick(ENC[RUN.act][RUN.battles < 3 ? 'easy' : 'normal']), 'battle'); else if (t === 'elite') startCombat(pick(ENC[RUN.act].elite), 'elite'); else if (t === 'boss') bossIntro(); else if (t === 'final') startCombat(['teacher'], 'boss');
  else if (t === 'shop') showShop(); else if (t === 'rest') showRest(); else if (t === 'treasure') showTreasure(); else if (t === 'event') showEvent(); else showMap(); }
function nodeDone() { RUN.pending = null; RUN.shop = null; RUN.ev = null; saveRun(); if (RUN.mode === 'endless') showTower(); else showMap(); }

function showActIntro() {
  const ai = ACT_INFO[RUN.act]; const bossId = RUN.act > 3 ? 'teacher' : ENC[RUN.act].boss[0];
  setScreen(`<div class="scr center actintro"><div class="pxf actno">${RUN.act > 3 ? 'FINAL' : 'ACT ' + RUN.act}</div><h1>${ai.n.split('·')[1] || ai.n}</h1><p class="muted">${ai.sub}</p><div class="introspr">${heroImg('big bob')}<span class="vs pxf">VS</span>${sprImg(ENEMIES[bossId].s, 'big bob2')}</div><p>Trùm cuối màn: <b>${ENEMIES[bossId].n}</b></p><div class="row" style="justify-content:center"><button class="btn" id="preview">📖 Ôn nhanh từ vựng</button><button class="btn pri" id="go">Lên đường!</button></div></div>`);
  $('#go').onclick = () => { AU.sfx('click'); showMap(); }; $('#preview').onclick = () => { AU.sfx('click'); previewWords(); };
}

function previewWords() { const topics = ACT_INFO[Math.min(3, RUN.act)].topics; let pool = VOCAB.filter(v => topics.includes(v.g) && gOn(v.g)); if (pool.length < 8) pool = VOCAB.filter(v => gOn(v.g));
  const words = sample(pool, 12);
  modal(`<h3>📖 Từ vựng sẽ gặp trong ${esc(ACT_INFO[Math.min(3, RUN.act)].n)}</h3><p class="small muted">Chạm 🔊 để nghe. Học trước – đánh quái dễ hơn!</p><div class="pvw">${words.map(v => `<button class="pvi" data-say="${esc(v.en)}">${visualWord(v) ? picTag(PIC_WORDS[v.en], 'preview-art') : '<span class="pvs">🔊</span>'}<b>${esc(v.en)}</b><span class="small muted">${esc(v.vi)}</span></button>`).join('')}</div><div class="center"><button class="btn pri" id="pvOk">Sẵn sàng!</button></div>`, 'wide');
  document.querySelectorAll('.pvi').forEach(b => b.onclick = () => TTS.say(b.dataset.say, .8)); $('#pvOk').onclick = closeModal; }
// ---------- SECRET WORD ----------
let newSecretNext = false;
function newSecret() { const topics = ACT_INFO[Math.min(3, RUN.act)].topics; let pool = VOCAB.filter(v => /^[A-Za-z]{4,8}$/.test(v.en) && topics.includes(v.g) && gOn(v.g)); if (pool.length < 5) pool = VOCAB.filter(v => /^[A-Za-z]{4,8}$/.test(v.en));
  const v = pick(pool); RUN.secret = { w: v.en.toLowerCase(), vi: v.vi, shown: [0], tries: 0, done: false }; }
function secretRevealOne() { const S = RUN.secret; if (!S || S.done) return; const hid = [...S.w].map((_, i) => i).filter(i => !S.shown.includes(i)); if (hid.length > 1) { S.shown.push(pick(hid)); toast(`🔤 Mở thêm 1 chữ của <b>Từ bí mật</b>!`); } }
function secretHTML() { const S = RUN.secret; if (!S) return ''; const lets = [...S.w].map((c, i) => S.done || S.shown.includes(i) ? `<b>${c.toUpperCase()}</b>` : '<i>_</i>').join(''); return `<button class="secret ${S.done ? 'done' : ''}" id="secretBtn" title="Từ bí mật">🔤 <span class="slets">${lets}</span>${S.done ? ' ✓' : ` <small>${S.w.length - S.shown.length} chữ ẩn · chạm để đoán</small>`}</button>`; }
async function secretGuess() { const S = RUN.secret; if (!S || S.done) return; const bonus = S.w.length - S.shown.length;
  const q = { kind: 'spell', mode: 'type', prompt: `Đoán từ bí mật (gợi ý nghĩa: “${S.vi}”). Còn ${bonus} chữ ẩn – đoán càng sớm thưởng càng lớn!`, text: [...S.w].map((c, i) => S.shown.includes(i) ? c : '_').join(' '), answer: S.w, accept: [S.w], explain: `Từ bí mật là “${S.w}” = ${S.vi}`, speakAfter: S.w, key: (VOCAB.find(v => v.en.toLowerCase() === S.w) ? 'v:' + VOCAB.find(v => v.en.toLowerCase() === S.w).en : null), groups: [] };
  const r = await ask(q, { noTimer: true, title: '<span class="qk">🔤 Từ bí mật</span>' }); S.tries++;
  if (r.ok) { S.done = true; const g = 15 * bonus + 10; RUN.gold += g; let txt = `+${g} vàng`; if (bonus >= 2) { const id = randRelic([1, 2]); if (id) { gainRelic(id); txt += ` và báu vật ${RELICS[id].ic} <b>${esc(RELICS[id].n)}</b>`; } } AU.sfx('win'); await infoBox(`<h3>🎉 Đúng rồi!</h3><p>Từ bí mật: <b>${S.w.toUpperCase()}</b> = ${esc(S.vi)}<br>${txt}</p>`); }
  else { secretRevealOne(); }
  saveRun(); showMap(); }
// ---------- COMBAT ----------
function mkEnemy(id) { const d = ENEMIES[id]; const k = DIFF[RUN.diff]; const quick = RUN.mode === 'quick' ? .9 : 1; const A = RUN.asc || 0; const EF = RUN.mode === 'endless' ? 1 + Math.max(0, RUN.floor - 8) * .05 : 1; const hp = Math.round(EF * (d.hp[0] + rnd(d.hp[1] - d.hp[0] + 1)) * k.hp * quick * (A >= 1 ? 1.1 : 1) * (A >= 9 && d.boss ? 1.15 : 1));
  return { id, d, uid: Math.random().toString(36).slice(2, 7), hp, max: hp, block: 0, str: 0, weak: 0, vuln: 0, burn: 0, mi: 0, last: null, rep: 0, charge: 0, intent: null }; }
function chooseIntent(e) { const d = e.d; if (d.script) { e.intent = d.script[e.mi % d.script.length]; e.mi++; return; }
  for (let t = 0; t < 10; t++) { const mv = pick(d.moves); if (mv === e.last && (e.rep >= 1 || mv[0] !== 'atk')) continue; if (mv[0] === 'quiz' && CB.turn < 1) continue; e.rep = mv === e.last ? e.rep + 1 : 0; e.last = mv; e.intent = mv; return; } e.intent = d.moves[0]; }
function startCombat(ids, kind) {
  WQ_POSE = {run:null, type:'idle', start:0, end:0};
  META.met = META.met || {}; ids.forEach(id => META.met[id] = 1);
  CB = { kind, enemies: ids.map(mkEnemy), p: { block: 0, str: 0, weak: 0, vuln: 0, rush: 0, burn: 0 }, energy: 0, maxE: 3, draw: shuffle(RUN.deck.map((c, i) => ({ ...c, k: i }))), hand: [], disc: [], exh: [], turn: 0, combo: 0, target: 0, firstAtk: true, usedEraser: false, wrong: 0, cheat: false, log: [] };
  if (hasRelic('neutron')) CB.maxE++; if (hasRelic('crown')) CB.maxE++;
  CB.enemies.forEach(chooseIntent); CB.intro = true;
  if (hasRelic('scarf')) CB.p.block += 6; if (hasRelic('ruler')) CB.p.str += 1; if (hasRelic('durianR')) CB.enemies.forEach(e => e.burn += 6);
  const boss = CB.enemies.some(e => e.d.boss); AU.play(boss ? 'boss' : RUN.act > 3 ? 'boss' : RUN.act);
  startTurn(true);
  setTimeout(() => { if (!CB) return; const e = CB.enemies[0]; bubble(enemyEl(e), e.d.line); if (/^[\x00-\x7F]+$/.test(e.d.line)) TTS.say(e.d.line, .95); }, 350);
  if (!META.tut) { META.tut = 1; saveMeta(); setTimeout(tutorial, 900); }
}
function bubble(el, text, ms = 3200) { if (!el || window.__fast) return; const r = el.getBoundingClientRect(); const d = document.createElement('div'); d.className = 'bubble'; d.textContent = text; d.style.left = Math.min(innerWidth - 120, Math.max(120, r.left + r.width / 2)) + 'px'; d.style.top = Math.max(8, r.top - 8) + 'px'; document.body.appendChild(d); setTimeout(() => d.classList.add('out'), ms); setTimeout(() => d.remove(), ms + 400); }
async function tutorial() { if (window.__fast) return;
  await infoBox(`<h3>Hướng dẫn nhanh (1/3)</h3><div class="tut">${icoImg('battle')}<p>Phía dưới là <b>các lá bài</b>. Chạm vào một lá để dùng. Muốn lá bài có tác dụng, bạn phải <b>trả lời đúng câu hỏi tiếng Anh</b>!</p></div>`, 'Tiếp');
  await infoBox(`<h3>Hướng dẫn nhanh (2/3)</h3><div class="tut">${icoImg('bolt')}<p>Mỗi lá bài tốn <b>năng lượng</b> (số vàng ở góc lá bài). Mỗi lượt bạn có 3 năng lượng. Hết năng lượng thì bấm <b>Kết thúc lượt</b>.</p></div>`, 'Tiếp');
  await infoBox(`<h3>Hướng dẫn nhanh (3/3)</h3><div class="tut">${icoImg('elite')}<p>Biểu tượng trên đầu quái cho biết <b>lượt sau nó định làm gì</b>: ${icoImg('battle', 'in')} tấn công, ${icoImg('shield', 'in')} phòng thủ, ${icoImg('event', 'in')} kiểm tra miệng. Quái sắp đánh mạnh? Dùng ${icoImg('shield', 'in')} Khiên!</p></div>`, 'Chiến thôi!'); }
document.addEventListener('keydown', e => { if (!CB || BUSY || ASKING || $('#modal').classList.contains('show')) return; if (/^[1-9]$/.test(e.key)) { const i = +e.key - 1; if (CB.hand[i]) playCard(i); } else if (e.key === 'e' || e.key === 'E') endTurn(); });
function drawCards(n) { for (let i = 0; i < n; i++) { if (CB.hand.length >= 10) break; if (!CB.draw.length) { if (!CB.disc.length) break; CB.draw = shuffle(CB.disc); CB.disc = []; } const c = CB.draw.pop(); c.fresh = 1; CB.hand.push(c); } }
async function startTurn(first) {
  CB.turn++; CB.energy = CB.maxE + (first && hasRelic('lemonade') ? 1 : 0); if (!first) CB.p.block = 0;
  if (hasRelic('ring')) CB.p.block += 3;
  let n = 5 + (hasRelic('gamepad') ? 1 : 0) + (first && hasRelic('bag') ? 2 : 0) + (first && hasRelic('shoes') ? 1 : 0); drawCards(n);
  renderCombat();
  if (CB.p.burn > 0) { await sleep(300); hurtPlayer(CB.p.burn, true, 'Cay quá!'); CB.p.burn--; renderCombat(); if (RUN.hp <= 0) return playerDead(); }
  if (CB.stealNext) { for (let i = 0; i < CB.stealNext && CB.hand.length; i++) { const k = rnd(CB.hand.length); const c = CB.hand.splice(k, 1)[0]; CB.exh.push(c); toast(`🌀 Hố đen hút mất lá <b>${esc(CARDS[c.id].n)}</b>!`); } CB.stealNext = 0; renderCombat(); }
  if (window.__autoPlay) setTimeout(window.__autoPlay, 5);
}
function aliveE() { return CB.enemies.filter(e => e.hp > 0); }
function enemyEl(e) { return document.querySelector(`[data-eid="${e.uid}"]`); }
function eMult(e) { const A = RUN.asc || 0; return (RUN.mode === 'endless' ? 1 + Math.max(0, RUN.floor - 8) * .025 : 1) * DIFF[RUN.diff].dmg * (A >= 5 ? 1.1 : 1) * (A >= 2 && e.d.elite ? 1.25 : 1); }
function intentText(e) { const [t, v, h] = e.intent || []; const k = eMult(e);
  const dmgOf = x => Math.max(0, Math.floor((x + e.str) * k * (e.weak > 0 ? .75 : 1) * (CB.p.vuln > 0 ? 1.5 : 1)));
  switch (t) { case 'atk': return ['atk', `${dmgOf(v)}${h ? '×' + h : ''}`, `Tấn công ${dmgOf(v)}${h ? ' × ' + h : ''}`]; case 'def': return ['def', v, `Phòng thủ +${v}`]; case 'buff': return ['buff', '+' + v, `Tăng sức mạnh +${v}`];
    case 'weak': return ['debuff', '', `Làm bạn Run Rẩy ${v} lượt (đánh yếu đi)`]; case 'vuln': return ['debuff', '', `Làm bạn Yếu Đuối ${v} lượt (bị đánh đau hơn)`]; case 'rush': return ['debuff', '⏱', `Hối thúc! Thời gian trả lời ngắn lại ${v} lượt`];
    case 'burn': return ['burn', v, `Đốt cay ${v}`]; case 'quiz': return ['quiz', `${v}×${h || ''}`.replace(/×$/, ''), `KIỂM TRA MIỆNG: ${v} câu! Sai mỗi câu mất ${dmgOf(h)} máu, đúng thì phản đòn!`];
    case 'summon': return ['buff', '+', 'Gọi đồng bọn']; case 'flee': return ['debuff', '💨', 'Sắp bỏ chạy! Đánh nhanh lên!']; case 'steal': return ['debuff', '🌀', 'Hút mất 1 lá bài của bạn lượt sau']; case 'charge': return ['buff', '⚡', 'Đang tích năng lượng... (lần nổ sau mạnh hơn)']; case 'boom': return ['atk', dmgOf(v + e.charge * 4), `BÙM! Tấn công ${dmgOf(v + e.charge * 4)}`]; }
  return ['buff', '?', '?']; }
const INT_ICON = { atk: 'battle', def: 'shield', buff: 'bolt', debuff: 'elite', burn: 'rest', quiz: 'event' };
function statusChips(o, isP) { const c = []; if (o.block > 0) c.push(`<span class="chip blk">${icoImg('shield')}${o.block}</span>`); if (o.str > 0) c.push(`<span class="chip str" title="Sức mạnh: +${o.str} sát thương mỗi đòn">💪${o.str}</span>`);
  if (o.weak > 0) c.push(`<span class="chip deb" title="Run Rẩy: gây ít sát thương hơn 25%">😰${o.weak}</span>`); if (o.vuln > 0) c.push(`<span class="chip deb" title="Yếu Đuối: nhận thêm 50% sát thương">💔${o.vuln}</span>`); if (o.burn > 0) c.push(`<span class="chip burn" title="Đốt: mất máu đầu lượt">🔥${o.burn}</span>`); if (o.rush > 0) c.push(`<span class="chip deb" title="Hối thúc: thời gian trả lời ngắn hơn">⏱${o.rush}</span>`); if (o.charge > 0) c.push(`<span class="chip burn">⚡${o.charge}</span>`); return c.join(''); }
function renderCombat() {
  if (!CB) return; const p = CB.p; const al = aliveE(); if (!al.includes(CB.enemies[CB.target])) CB.target = CB.enemies.indexOf(al[0]);
  const enemiesH = CB.enemies.map((e, i) => { if (e.hp <= 0) return `<div class="enemy dead" data-eid="${e.uid}"></div>`; const [ic, num, tip] = intentText(e); const isT = i === CB.target && al.length > 1; const ik = JSON.stringify(e.intent) + num; const ipop = e.lastIk !== ik ? 'ipop' : ''; e.lastIk = ik; const ent = CB.intro || e.fresh ? 'enter' : ''; e.fresh = 0;
    return `<button class="enemy ${isT ? 'tgt' : ''} ${e.d.boss ? 'boss' : ''} ${e.d.elite ? 'elite' : ''} ${ent}" style="--d:${i}" data-ei="${i}" data-eid="${e.uid}"><div class="intent ${ic} ${ipop}" title="${esc(tip)}">${icoImg(INT_ICON[ic])}<b>${num}</b></div><span class="espw">${sprImg(e.d.s, 'esp', e.d.tint ? 'filter:' + e.d.tint : '')}${(e.d.face && !(window.WQ_ART && WQ_ART.sprites[e.d.s])) ? `<svg class="face" style="top:${e.d.face[0]}%;left:${e.d.face[1]}%" viewBox="0 0 40 18"><ellipse cx="10" cy="11" rx="6" ry="6" fill="#fff" stroke="#1a1423" stroke-width="2"/><ellipse cx="30" cy="11" rx="6" ry="6" fill="#fff" stroke="#1a1423" stroke-width="2"/><circle cx="12" cy="12" r="2.6" fill="#1a1423"/><circle cx="28" cy="12" r="2.6" fill="#1a1423"/><path d="M3 3 L16 7 M37 3 L24 7" stroke="#1a1423" stroke-width="3" stroke-linecap="round"/></svg>` : ''}</span><div class="ename">${esc(e.d.n)}</div><div class="hpbar"><i style="width:${e.hp / e.max * 100}%"></i><span>${e.hp}/${e.max}</span></div><div class="chips">${statusChips(e)}</div></button>`; }).join('');
  let nf = 0; const handH = CB.hand.map((c, i) => { const st = cardStat(c.id, c.up); const can = CB.energy >= st.c; const deal = c.fresh ? `deal" style="--d:${nf++}` : ''; c.fresh = 0;
    return `<button class="card t-${st.t} r${st.r} ${can ? '' : 'cant'} ${deal}" data-ci="${i}" title="${esc(st.n)}: ${esc(cardDesc(c.id, c.up).replace(/<[^>]+>/g, ''))}"><div class="ccost">${st.c}</div><div class="cname">${esc(st.n)}${c.up ? '+' : ''}</div><div class="cart">${cardArt(st)}</div><div class="cq">${QKIND_VI[st.q]}</div><div class="cshort">${cardShort(c.id, c.up)}</div><div class="cdesc">${cardDesc(c.id, c.up)}</div></button>`; }).join('');
  const comboMult = 1 + .1 * Math.min(Math.max(0, CB.combo - 1), 10);
  const actN = RUN.act;
  setScreen(`${topBar()}<div class="scr battle"><div class="field field-n${al.length}" style="background-image:linear-gradient(#0000 55%,#0b081499),url('${sceneURL(actN)}')"><div class="hero ${CB.intro ? 'enter' : ''}"><div class="chips">${statusChips(p, 1)}</div>${heroImg('hsp')}<div class="hpbar me"><i style="width:${RUN.hp / RUN.max * 100}%"></i><span>${RUN.hp}/${RUN.max}</span></div></div><div class="enemies n${CB.enemies.length}">${enemiesH}</div></div>
  <div class="combo ${CB.combo >= 3 ? 'hot' : ''} ${CB.combo >= 8 ? 'fire' : ''}"><span class="pxf">COMBO ${CB.combo}</span>${CB.combo > 1 ? `<small>sát thương ×${comboMult.toFixed(1)}</small>` : '<small>trả lời đúng liên tiếp để tăng sát thương</small>'}</div>
  <div class="hand" style="--n:${Math.max(4, CB.hand.length)}">${handH || '<div class="muted small">Hết bài trên tay – bấm Kết thúc lượt</div>'}</div>
  <div class="cbar"><div class="energy ${CB.energy > 0 ? 'has' : ''}" title="Năng lượng">${icoImg('bolt')}<b>${CB.energy}/${CB.maxE}</b></div><button class="skillb ${CB.skillUsed ? 'used' : ''}" id="skB" ${CB.skillUsed || BUSY ? 'disabled' : ''} title="${esc(CHARS[RUN.char].sk[1])}">${CHARS[RUN.char].sk[0]}<small>${CB.skillUsed ? 'đã dùng' : '1 lần/trận'}</small></button><div class="piles small muted">Rút: ${CB.draw.length} · Bỏ: ${CB.disc.length}</div><button class="projector-btn" id="projectorB" aria-pressed="${!!SETTINGS.big}" title="Bật hoặc tắt chữ cực lớn cho máy chiếu">Aa ${SETTINGS.big ? 'Cực lớn' : 'Chữ lớn'}</button><button class="btn pri endt ${!BUSY && !CB.hand.some(c => cardStat(c.id, c.up).c <= CB.energy) ? 'nudge' : ''}" id="endT" ${BUSY ? 'disabled' : ''}>Kết thúc lượt ▶</button></div></div>`, 'battlemode' + (RUN.hp / RUN.max < .3 ? ' lowhp' : '')); CB.intro = false;
  bindTop();
  document.querySelectorAll('.enemy[data-ei]').forEach(b => b.onclick = () => { const i = +b.dataset.ei; const e = CB.enemies[i]; if (CB.target === i || aliveE().length === 1) { const [, , tip] = intentText(e); toast(`<b>${esc(e.d.n)}</b>: ${esc(tip)}`, 2600); } CB.target = i; AU.sfx('click'); renderCombat(); });
  document.querySelectorAll('.card').forEach(b => { let t = 0, long = false; const i = +b.dataset.ci;
    b.onpointerdown = () => { long = false; clearTimeout(t); t = setTimeout(() => { long = true; const c = CB.hand[i]; if (!c) return; AU.sfx('click'); modal(`<div class="center">${cardHTML(c.id, c.up)}<p class="small muted">Thả tay ra rồi chạm nhanh để dùng lá bài.</p><button class="btn pri" id="ciOk">OK</button></div>`); $('#ciOk').onclick = closeModal; }, 450); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearTimeout(t);
    b.oncontextmenu = e => e.preventDefault();
    b.onclick = () => { if (long) { long = false; return; } playCard(i); }; });
  const hs = $('.hero'); if (hs) hs.onclick = () => { const p = CB.p, L = []; if (p.block) L.push(`🛡 Khiên ${p.block}: chặn sát thương lượt này`); if (p.str) L.push(`💪 Sức mạnh ${p.str}: +${p.str} sát thương mỗi đòn`); if (p.weak) L.push(`😰 Run Rẩy ${p.weak} lượt: gây ít sát thương hơn 25%`); if (p.vuln) L.push(`💔 Yếu Đuối ${p.vuln} lượt: bị đánh đau hơn 50%`); if (p.burn) L.push(`🔥 Đốt ${p.burn}: mất máu đầu lượt`); if (p.rush) L.push(`⏱ Hối thúc ${p.rush} lượt: ít thời gian trả lời hơn`); L.push(`Combo ${CB.combo}: sát thương ×${(1 + .1 * Math.min(Math.max(0, CB.combo - 1), 10)).toFixed(1)}`); toast(L.join('<br>'), 3500); };
  $('#endT').onclick = () => { if (!BUSY) endTurn(); };
  $('#skB').onclick = () => useSkill();
  $('#projectorB').onclick = () => { SETTINGS.big = !SETTINGS.big; saveSettings(); applyBig(); const b=$('#projectorB'); b.setAttribute('aria-pressed',String(SETTINGS.big)); b.textContent='Aa '+(SETTINGS.big?'Cực lớn':'Chữ lớn'); };
}
function hurtPlayer(dmg, pierce, label) { let d = dmg; if (!pierce) { const b = Math.min(CB.p.block, d); CB.p.block -= b; d -= b; if (b > 0) { floatText($('.hsp'), `-${b}🛡`, 'blk'); AU.sfx('block'); } }
  if (d > 0) { RUN.hp -= d; heroHurt(); if (d >= 8) fxComic($('.hsp'), pick(['OUCH!', 'ÁI DA!', 'UI!', 'AU!']), '#ff5a7a'); fxRing($('.hsp'), '#e2435b'); floatText($('.hsp'), `-${d}`, 'dmg'); AU.sfx(d >= 15 ? 'bighit' : 'hit'); anim($('.hsp'), 'shake', 350); if (d >= 15) screenShake(); flashRed(); }
  if (label) floatText($('.hsp'), label, 'lbl');
  if (RUN.hp <= 0 && hasRelic('panadolR')) { RUN.relics.splice(RUN.relics.indexOf('panadolR'), 1); RUN.hp = Math.round(RUN.max * .4); toast('💊 Vỉ Panadol cứu bạn! Hồi 40% máu.'); AU.sfx('heal'); } }
function comboBanner(n) { if (window.__fast) return; const d = document.createElement('div'); d.className = 'cbanner'; d.innerHTML = `<span class="pxf">COMBO ×${n}!</span><small>${n >= 15 ? 'KHÔNG THỂ CẢN PHÁ!' : n >= 10 ? 'SIÊU ĐỈNH!' : 'TUYỆT VỜI!'}</small>`; document.body.appendChild(d); [0, 1, 2].forEach(i => setTimeout(() => AU.tone(660 * Math.pow(1.26, i), .12, 'square', .12), i * 90)); setTimeout(() => d.remove(), 1500); }
function slash(el) { if (!el || window.__fast || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if(wqArtFx('impact',el,{scale:1.13,ms:410})){if(!RM() && window.WQ_ACTION) WQ_ACTION.particles(el,'#ffd691',10,.9);return}
  if(RM()) return; const r = el.getBoundingClientRect(); const s = document.createElement('div'); s.className = 'slash'; s.style.left = r.left + r.width / 2 + 'px'; s.style.top = r.top + r.height * .45 + 'px'; s.style.setProperty('--rot', (Math.random() * 60 - 50) + 'deg'); $('#fx').appendChild(s); setTimeout(() => s.remove(), 300); }
function flashRed() { if(RM()) return; const f = document.createElement('div'); f.className = 'redflash'; $('#fx').appendChild(f); setTimeout(() => f.remove(), 400); }
function hurtEnemy(e, dmg, pierce) { let d = dmg; if (!pierce) { const b = Math.min(e.block, d); e.block -= b; d -= b; if (b > 0) floatText(enemyEl(e), `-${b}🛡`, 'blk'); } e.hp = Math.max(0, e.hp - d); const el = enemyEl(e);
  if (d > 0) { slash(el); floatText(el, `-${d}`, d >= 20 ? 'dmg big' : 'dmg'); anim(el && el.querySelector('.esp'), 'hitf', 380); burst(el, '#ffd23f', d >= 20 ? 18 : 8); } if (e.hp <= 0) { burst(el, '#ffd23f', 22); burst(el, '#fff', 10); fxRing(el, '#ffd23f', true); fxCoins(el, e.d.boss ? 12 : e.d.elite ? 8 : 5); if (e.id === 'goldpig' && !e.fled) { CB.goldBonus = (CB.goldBonus || 0) + 70; toast('💰 Bắt được Heo Đất Vàng! +70 vàng'); AU.sfx('coin'); } RUN.stats.kills++; META.seen = META.seen || {}; META.seen[e.id] = (META.seen[e.id] || 0) + 1; if (el) el.classList.add('dying'); AU.sfx('bighit'); }
  else if (e.d.phase && !e.phased && e.hp <= e.max / 2) { e.phased = true; const P = e.d.phase; if (P.str) e.str += P.str; if (P.block) e.block += P.block; if (P.charge) e.charge += P.charge; if (P.summon && CB.enemies.filter(x => x.hp > 0).length < 3) { const ne = mkEnemy(P.summon); chooseIntent(ne); CB.enemies.push(ne); }
    setTimeout(() => { renderCombat(); bubble(enemyEl(e), P.line, 3600); screenShake(); AU.sfx('debuff'); toast(`⚠ <b>${esc(e.d.n)}</b> bước sang giai đoạn 2!`); }, 60); } }
async function playCard(i) {
  if (BUSY || ASKING || !CB || !aliveE().length) return; const c = CB.hand[i]; if (!c) return; const st = cardStat(c.id, c.up);
  if (CB.energy < st.c) { AU.sfx('bad'); anim($('.energy'), 'shake', 300); toast('Không đủ năng lượng ⚡'); return; }
  const cel = document.querySelector(`.card[data-ci="${i}"]`); if (cel && !window.__fast) { const r = cel.getBoundingClientRect(), gh = cel.cloneNode(true); gh.className += ' cardfly'; gh.style.cssText += `;position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:40;pointer-events:none`; document.body.appendChild(gh); setTimeout(() => gh.remove(), 500); }
  BUSY = true; AU.init(); AU.sfx('card'); CB.energy -= st.c; CB.hand.splice(i, 1); renderCombat();
  const target = CB.enemies[CB.target]; const topic = (st.topic) || ACT_INFO[Math.min(3, RUN.act)].topics;
  let kind = st.q; if (kind === 'listen' && !(TTS.ok && SETTINGS.tts)) kind = 'vocab'; if (kind === 'speak' && !DICT) kind = TTS.ok && SETTINGS.tts ? 'listen' : 'vocab';
  const q = genQuestion(kind, { act: Math.min(3, RUN.act), topic });
  const fifty = CB.fifty; CB.fifty = false; const res = await ask(q, { retry: hasRelic('eraser') && !CB.usedEraser, fifty, cheat: CB.cheat || (fifty && q.mode !== 'mc'), autoSpeak: q.kind === 'qa', card: `${esc(st.n)}${c.up ? '+' : ''}: ${cardShort(c.id, c.up)}` });
  if (!CB) { BUSY = false; return; } CB.cheat = false;
  if (res.ok) { CB.combo++; RUN.stats.maxCombo = Math.max(RUN.stats.maxCombo, CB.combo); if (CB.combo === 10) ach('combo10'); if (CB.combo === 25) ach('combo25');
    if (CB.combo % 5 === 0) comboBanner(CB.combo);
    if (hasRelic('whipR') && CB.combo % 5 === 0) { CB.p.str++; toast('📏 Combo ' + CB.combo + '! +1 Sức mạnh'); }
    if (hasRelic('notebook')) CB.p.block += 1;
    if (res.review && hasRelic('flash')) toast('🃏 Thẻ Ghi Nhớ: ôn đúng từ cũ – x2!');
    st.word = (q.key || '').startsWith('v:') ? q.key.slice(2) : (/^[A-Za-z' -]{2,14}$/.test(q.answer) ? q.answer : '');
    await applyCard(st, target, res.fast, res.review && hasRelic('flash'));
    (st.exhaust ? CB.exh : CB.disc).push(c);
  } else if (res.skip) { CB.energy += st.c; CB.hand.splice(i, 0, c); toast('Đã bỏ qua – trả lại lá bài và năng lượng.');
  } else { CB.wrong++; CB.combo = hasRelic('atom') ? Math.floor(CB.combo / 2) : 0; CB.disc.push(c); renderCombat(); floatText($('.hsp'), 'Trượt!', 'lbl'); if (RUN.diff === 'hard' || (RUN.asc || 0) >= 7) { hurtPlayer(2, true); } }
  renderCombat(); if (RUN.hp <= 0) { BUSY = false; return playerDead(); } if (await checkEnd()) { BUSY = false; return; } BUSY = false; renderCombat();
}
async function applyCard(st, target, fast, dbl) {
  const comboMult = 1 + .1 * Math.min(Math.max(0, CB.combo - 1), 10); const fastM = (fast ? (hasRelic('shoes') ? 1.5 : 1.25) : 1) * (dbl ? 2 : 1);
  const bonus = (st.q === 'listen' || st.q === 'qa') && hasRelic('headset') ? 4 : (st.q === 'spell' || st.q === 'order') && hasRelic('pencil') ? 6 : 0;
  const hero = $('.hsp'); const SP = { tsunami: 'wave', invade: 'meteor', blackhole: 'vortex', bash: 'charge', whip: 'slash', spell: 'big', wind: 'speed' }[st.id];
  if (st.dmg || st.comboDmg) await runFx(() => heroAttack(st.c >= 2 || st.aoe || SP));
  if (st.dmg || st.comboDmg) {
    const base = st.comboDmg ? st.comboDmg * Math.max(1, CB.combo) : st.dmg; const hits = st.hits || 1; let mult = comboMult * fastM * (CB.p.weak > 0 ? .75 : 1);
    if (st.comboX2 && CB.combo >= st.comboX2) mult *= 2; if (CB.firstAtk && hasRelic('mexchilli')) { mult *= 2; toast('🌶 Ớt Mexico: x2 sát thương!'); } CB.firstAtk = false;
    const targets = st.aoe ? aliveE() : [target && target.hp > 0 ? target : aliveE()[0]];
    const QC = { vocab: '#ffd23f', listen: '#6fe7f5', spell: '#ff8c42', grammar: '#b56cf0', qa: '#5fd38a', order: '#ff5a7a', translate: '#4aa3ff', time: '#fff', error: '#e2435b', match: '#ff8fc7', speak: '#ff5a1f', any: '#ffd23f', easy: '#ffd23f' };
    const live = () => targets.filter(e => e && e.hp > 0); let big = false;
    const mv = CARD_MOVES[st.id]; if (['blackhole', 'bash', 'spell'].includes(st.id)) big = true;
    for (let h = 0; h < hits; h++) {
      const ctx = { hero, tEls: live().map(enemyEl).filter(Boolean), word: st.word, st };
      if(h>0) heroPose('atk',520);
      const accent = ({order:'rune',listen:'lightning',clock:'lightning',qa:'rune',magnify:'rune',timemac:'rune',combo:'rune',matchc:'lightning',shout:'rune',wind:'lightning'})[st.id];
      if (mv) { if (h === 0 || ['twin', 'whip', 'matchc'].includes(st.id)) await runFx(() => mv(ctx, h)); }
      else await runFx(() => Promise.all(live().map(e => fxProjectile(hero, enemyEl(e), QC[st.q] || '#ffd23f', hits > 1 ? 16 : 24))));
      if(accent) ctx.tEls.forEach(el=>wqArtFx(accent,el,{scale:1.3,ms:570}));
      for (const e of targets) { if (!e || e.hp <= 0) continue; const d = Math.floor((base + CB.p.str + bonus) * mult * (e.vuln > 0 ? 1.5 : 1)); hurtEnemy(e, d); if (d >= 15 || big) { fxBigSlash(enemyEl(e), '#fff'); big = true; } }
      if (h === hits - 1 && ctx.tEls[0]) fxComic(ctx.tEls[0], st.word && st.word.length <= 12 ? st.word.toUpperCase() + '!' : pick(COMIC));
      AU.sfx(st.aoe || big ? 'bighit' : 'hit'); if (big) { screenFlash('#fff', 90); await hitStop(90); screenShake(); } if (hits > 1) await sleep(170); }
    if (st.aoe) screenShake(); await sleep(250);
  }
  if (!st.dmg && !st.comboDmg && CARD_MOVES[st.id]) { if (st.burn || st.weak || st.vuln) await heroAttack(false); else heroPose('guard', 750); await runFx(() => CARD_MOVES[st.id]({ hero, tEls: aliveE().map(enemyEl).filter(Boolean), word: st.word, st }, 0)); }
  if (st.block) { const b = Math.floor((st.block + (st.q === 'spell' || st.q === 'order' ? (hasRelic('pencil') ? 6 : 0) : 0)) * fastM * (CB.combo > 1 ? Math.min(1.5, 1 + .05 * (CB.combo - 1)) : 1)); CB.p.block += b; floatText(hero, `+${b}🛡`, 'blk'); fxShield(hero); AU.sfx('block'); }
  if (st.heal) { const h = Math.min(RUN.max - RUN.hp, st.heal); RUN.hp += h; floatText(hero, `+${h}❤`, 'heal'); fxHeal(hero); AU.sfx('heal'); }
  if (st.str) { CB.p.str += st.str; floatText(hero, `+${st.str}💪`, 'heal'); fxAura(hero); AU.sfx('buff'); }
  if (st.selfDmg) { hurtPlayer(st.selfDmg, true); }
  const tg = target && target.hp > 0 ? target : aliveE()[0];
  if (tg && st.vuln) { tg.vuln += st.vuln; floatText(enemyEl(tg), 'Yếu Đuối!', 'lbl'); }
  if (tg && st.weak) { tg.weak += st.weak; floatText(enemyEl(tg), 'Run Rẩy!', 'lbl'); }
  if (tg && st.burn) { if (!st.dmg && !CARD_MOVES[st.id]) { await heroAttack(false); await fxProjectile(hero, enemyEl(tg), '#ff5a1f', 26); } tg.burn += st.burn; fxFlames(enemyEl(tg)); floatText(enemyEl(tg), `🔥${st.burn}`, 'lbl'); }
  if (st.energy) { CB.energy += st.energy; AU.sfx('buff'); }
  if (st.draw) drawCards(st.draw);
}
async function useSkill() { if (!CB || CB.skillUsed || BUSY || ASKING) return; const id = RUN.char; CB.skillUsed = true; AU.sfx('buff');
  BUSY = true; renderCombat(); const hero = () => $('.hsp');
  if (id === 'student') { await fxCutin('GIƠ TAY PHÁT BIỂU!', 'Câu hỏi tiếp theo sẽ dễ hơn', '#ffd23f'); heroPose('win', 1100); fxBeam(hero(), '#ffd23f'); CB.fifty = true; await sleep(700); toast('✋ Câu hỏi tiếp theo sẽ dễ hơn!'); }
  else if (id === 'monitor') { await fxCutin('GIỮ TRẬT TỰ!', '+12 Khiên – cả lớp im lặng!', '#4aa3ff'); heroPose('guard', 1000); fxDome(hero()); CB.p.block += 12; floatText(hero(), '+12🛡', 'blk'); AU.sfx('block'); await sleep(700); }
  else if (id === 'runner') { await fxCutin('TĂNG TỐC 70 KM/H!', '+1 Năng lượng, rút 1 lá', '#5fd38a'); fxSpeedLines(800); fxAfterimages(hero(), 5, 90); fxLightning(hero()); heroPose('atk', 700); CB.energy += 1; drawCards(1); await sleep(600); }
  else if (id === 'teacher') { await fxCutin('THƯỚC THẦN GIÁNG XUỐNG!', '10 sát thương lên tất cả', '#e2435b'); heroPose('atk', 900); await Promise.all(aliveE().map(e => fxRulerDrop(enemyEl(e)))); screenFlash('#fff', 120); aliveE().forEach(e => hurtEnemy(e, 10)); AU.sfx('bighit'); screenShake(); await sleep(500); }
  BUSY = false; renderCombat(); await checkEnd(); }
async function checkEnd() { if (!CB || aliveE().length) return false; const cb = CB; await sleep(500); if (CB === cb) winCombat(); return true; }
async function endTurn() {
  if (BUSY || !CB || CB.won) return; BUSY = true; AU.sfx('click');
  CB.disc.push(...CB.hand); CB.hand = []; renderCombat(); await sleep(300);
  for (const e of CB.enemies) { if (e.hp <= 0) continue; e.block = 0;
    if (e.burn > 0) { hurtEnemy(e, e.burn, true); floatText(enemyEl(e), '🔥', 'lbl'); e.burn--; renderCombat(); await sleep(350); if (e.hp <= 0) continue; }
    await enemyAct(e); renderCombat(); if (RUN.hp <= 0) { BUSY = false; return playerDead(); } if (!aliveE().length) break; await sleep(380);
    if (e.weak > 0) e.weak--; if (e.vuln > 0) e.vuln--; chooseIntent(e); }
  if (CB.p.weak > 0) CB.p.weak--; if (CB.p.vuln > 0) CB.p.vuln--; if (CB.p.rush > 0) CB.p.rush--;
  BUSY = false; if (await checkEnd()) return; startTurn(false);
}
async function enemyAct(e) {
  const [t, v, h] = e.intent; const el = enemyEl(e); const sp = el && el.querySelector('.esp'); const k = eMult(e);
  const dmgOf = x => Math.max(0, Math.floor((x + e.str) * k * (e.weak > 0 ? .75 : 1) * (CB.p.vuln > 0 ? 1.5 : 1)));
  if (t === 'atk' || t === 'boom') { const hits = t === 'boom' ? 1 : (h || 1); const base = t === 'boom' ? v + e.charge * 4 : v; for (let i = 0; i < hits; i++) { if (i === 0) await runFx(() => enemyAttackFx(e, el)); else { anim(sp, 'elunge', 380); await sleep(160); } slash($('.hero')); hurtPlayer(dmgOf(base)); renderCombat(); await sleep(220); if (RUN.hp <= 0) return; } if (t === 'boom') { e.charge = 0; screenShake(); } }
  else if (t === 'def') { e.block += v; floatText(el, `+${v}🛡`, 'blk'); fxShield(sp); AU.sfx('block'); }
  else if (t === 'buff') { e.str += v; floatText(el, `+${v}💪`, 'lbl'); fxAura(sp, '#e2435b'); AU.sfx('buff'); }
  else if (t === 'weak' || t === 'vuln' || t === 'rush') { CB.p[t] += v; AU.sfx('debuff'); floatText($('.hsp'), { weak: 'Run Rẩy!', vuln: 'Yếu Đuối!', rush: 'Bị hối thúc!' }[t], 'lbl'); }
  else if (t === 'burn') { CB.p.burn += v; AU.sfx('debuff'); floatText($('.hsp'), `🔥${v}`, 'lbl'); }
  else if (t === 'charge') { e.charge++; AU.sfx('buff'); floatText(el, '⚡ Nóng lên!', 'lbl'); }
  else if (t === 'steal') { CB.stealNext = (CB.stealNext || 0) + 1; AU.sfx('debuff'); floatText(el, '🌀 Hút!', 'lbl'); }
  else if (t === 'summon') { if (CB.enemies.filter(x => x.hp > 0).length < 3) { const ne = mkEnemy(v); ne.fresh = 1; chooseIntent(ne); CB.enemies.push(ne); AU.sfx('buff'); toast(`${esc(e.d.n)} gọi <b>${esc(ne.d.n)}</b>!`); } }
  else if (t === 'quiz') { await enemyQuiz(e, v, h); }
  else if (t === 'flee') { e.fled = true; e.hp = 0; floatText(el, '💨 Chạy mất!', 'lbl'); if (el) el.classList.add('dying'); toast(`${esc(e.d.n)} đã chạy mất!`); }
}
async function enemyQuiz(e, n, d) {
  const k = eMult(e); await infoBox(`<div class="center">${sprImg(e.d.s, 'esp big', e.d.tint ? 'filter:' + e.d.tint : '')}<h3>${esc(e.d.n)}: “KIỂM TRA MIỆNG!”</h3><p>${n} câu hỏi. Trả lời <b class="good">đúng</b> → phản đòn ${Math.round(d * 1.2)} sát thương.<br>Trả lời <b class="bad">sai</b> → mất ${Math.floor((d + e.str) * k)} máu.</p></div>`, 'Sẵn sàng!');
  for (let i = 0; i < n; i++) { if (e.hp <= 0 || RUN.hp <= 0) break; const q = genQuestion('any', { act: Math.min(3, RUN.act), topic: e.d.topic || ACT_INFO[Math.min(3, RUN.act)].topics });
    const res = await ask(q, { title: `<span class="qk quizk">Kiểm tra miệng ${i + 1}/${n}</span>`, noFast: true, cheat: CB.cheat }); if (!CB) return; CB.cheat = false; renderCombat();
    if (res.ok) { CB.combo++; RUN.stats.maxCombo = Math.max(RUN.stats.maxCombo, CB.combo); anim($('.hsp'), 'lunge', 380); hurtEnemy(e, Math.round(d * 1.2 + CB.p.str)); }
    else { CB.combo = hasRelic('atom') ? Math.floor(CB.combo / 2) : 0; CB.wrong++; hurtPlayer(Math.floor((d + e.str) * k * (CB.p.vuln > 0 ? 1.5 : 1))); }
    renderCombat(); await sleep(450); }
}
function playerDead() { if (!CB || CB.over) return; CB.over = true; window.__deathBy = CB.enemies.map(e => e.id).join('+'); BUSY = true; AU.stop(); AU.sfx('lose'); setTimeout(() => { BUSY = false; CB = null; gameOver(false); }, 700); }
async function winCombat() {
  if (!CB || CB.won) return; CB.won = true; BUSY = true; heroWin(); if (!window.__fast) await sleep(850);
  const kind = CB.kind; const perfect = CB.wrong === 0; AU.sfx('win'); ach('first'); if (perfect) ach('perfect');
  if (hasRelic('milktea')) RUN.hp = Math.min(RUN.max, RUN.hp + 5);
  const bossId = CB.enemies[0].id; RUN.pending = null; if (RUN.mode !== 'endless') secretRevealOne();
  if (kind === 'boss') { if (bossId === 'buffalo') ach('buffalo'); if (bossId === 'core') ach('core'); if (bossId === 'blackhole') ach('hole'); if (bossId === 'teacher') ach('teacher'); }
  let gold = (kind === 'boss' ? 90 + rnd(20) : kind === 'elite' ? 28 + rnd(12) : 12 + rnd(9)) + (CB.goldBonus || 0); if (hasRelic('piggy')) gold += 12;
  const rew = { gold, cards: cardChoices(kind === 'boss' ? 3 : kind === 'elite' ? 2 : 1), potion: RNG() < (kind === 'battle' ? .38 : .6) ? pick(Object.keys(POTIONS)) : null, relic: kind === 'elite' ? randRelic([1, 1, 2]) : null, bossRelics: kind === 'boss' && !(bossId === 'teacher' || (RUN.mode === 'quick') || bossId === 'blackhole') ? sample(Object.keys(RELICS).filter(r => RELICS[r].r === 3 && !RUN.relics.includes(r)), 3) : null, perfect };
  if (perfect) rew.gold += 10;
  rew.missed = (CB.missed || []).slice(0, 6); BUSY = false; RUN.reward = rew; RUN.afterReward = kind === 'boss' ? bossId : null; CB = null; saveRun(); showReward();
}
function cardChoices(tier) { const out = []; const pool = Object.keys(CARDS).filter(id => CARDS[id].r > 0 && (id !== 'shout' || DICT)); for (let t = 0; out.length < 3 && t < 50; t++) { const x = RNG() * 100; const r = tier >= 3 ? (x < 40 ? 3 : 2) : tier === 2 ? (x < 15 ? 3 : x < 55 ? 2 : 1) : (x < 6 ? 3 : x < 32 ? 2 : 1); const cand = pool.filter(id => CARDS[id].r === r && !out.includes(id)); if (cand.length) out.push(pick(cand)); } return out; }
function randRelic(rs) { const r = pick(rs); let c = Object.keys(RELICS).filter(id => RELICS[id].r === r && !RUN.relics.includes(id)); if (!c.length) c = Object.keys(RELICS).filter(id => RELICS[id].r > 0 && RELICS[id].r < 3 && !RUN.relics.includes(id)); return c.length ? pick(c) : null; }
function gainRelic(id) { if (!id || RUN.relics.includes(id)) return; RUN.relics.push(id); if (id === 'cake') { RUN.max += 10; RUN.hp += 10; } AU.sfx('buff'); toast(`Nhận báu vật: ${RELICS[id].ic} <b>${esc(RELICS[id].n)}</b>`); }
function gainPotion(id) { if (RUN.potions.length >= RUN.maxPot) { toast('Túi thuốc đầy!'); return false; } RUN.potions.push(id); AU.sfx('coin'); return true; }
function showReward() {
  const r = RUN.reward; if (!r) return showMap();
  if (r.gold) { RUN.gold += r.gold; AU.sfx('coin'); r.goldShown = r.gold; r.gold = 0; if (RUN.gold >= 300) ach('rich'); saveRun(); }
  const items = [];
  if (r.goldShown) items.push(`<div class="ritem">${icoImg('coin')} +${r.goldShown} vàng ${r.perfect ? '<span class="tag">Không sai câu nào: +10</span>' : ''}</div>`);
  const full = RUN.potions.length >= RUN.maxPot;
  if (r.potion) items.push(`<button class="ritem btnlike ${full ? 'cant' : ''}" id="rPot">${POTIONS[r.potion].ic} Thuốc: <b>${esc(POTIONS[r.potion].n)}</b> <span class="muted small">${esc(POTIONS[r.potion].d)}${full ? ' · Túi thuốc đầy! Chạm vào lọ thuốc ở trên để dùng/vứt bớt.' : ''}</span></button>`);
  if (r.relic) items.push(`<button class="ritem btnlike" id="rRel">${RELICS[r.relic].ic} Báu vật: <b>${esc(RELICS[r.relic].n)}</b> <span class="muted small">${esc(RELICS[r.relic].d)}</span></button>`);
  const cardsH = r.cards ? `<h3 style="margin-top:14px">Chọn 1 lá bài mới</h3><div class="choices">${r.cards.map((id, i) => cardHTML(id, 0, `data-pc="${i}"`)).join('')}</div><button class="btn" id="rSkip">Bỏ qua</button>` : '';
  const bossH = r.bossRelics && r.bossRelics.length ? `<h3 style="margin-top:14px">Báu vật của Trùm (chọn 1)</h3><div class="brel">${r.bossRelics.map(id => `<button class="ritem btnlike" data-br="${id}">${RELICS[id].ic} <b>${esc(RELICS[id].n)}</b><span class="muted small">${esc(RELICS[id].d)}</span></button>`).join('')}</div>` : '';
  const missH = r.missed && r.missed.length ? `<div class="panel missed rmiss"><h3>📖 Ôn lại câu vừa sai</h3>${r.missed.map(([t, s]) => `<button class="gx" data-say="${esc(s)}">${s ? '🔊 ' : ''}${esc(t)}</button>`).join('')}</div>` : '';
  setScreen(`${topBar()}<div class="scr center reward"><h2 class="pxf win">VICTORY!</h2><p class="muted">Chiến thắng! Nhận phần thưởng:</p><div class="ritems">${items.join('')}</div>${missH}${bossH}${cardsH}<button class="btn pri" id="rGo" style="margin-top:16px">Tiếp tục ▶</button></div>`);
  bindTop(); document.querySelectorAll('.rmiss .gx').forEach(b => b.onclick = () => b.dataset.say && TTS.say(b.dataset.say, .85)); if (!r.fx) { r.fx = 1; setTimeout(() => { const w = $('.win'); if (w) { const [x, y] = center(w); fxConfetti(x, y, 60); } }, 250); }
  if ($('#rPot')) $('#rPot').onclick = () => { if (gainPotion(r.potion)) { r.potion = null; saveRun(); showReward(); } };
  if ($('#rRel')) $('#rRel').onclick = () => { gainRelic(r.relic); r.relic = null; saveRun(); showReward(); };
  document.querySelectorAll('[data-br]').forEach(b => b.onclick = () => { gainRelic(b.dataset.br); r.bossRelics = null; saveRun(); showReward(); });
  document.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { RUN.deck.push({ id: r.cards[+b.dataset.pc], up: 0 }); AU.sfx('card'); toast(`Thêm lá <b>${esc(CARDS[r.cards[+b.dataset.pc]].n)}</b> vào bộ bài`); r.cards = null; saveRun(); showReward(); });
  if ($('#rSkip')) $('#rSkip').onclick = () => { r.cards = null; saveRun(); showReward(); };
  $('#rGo').onclick = () => { AU.sfx('click'); if (r.relic) { gainRelic(r.relic); r.relic = null; } if (r.potion && RUN.potions.length < RUN.maxPot) { gainPotion(r.potion); r.potion = null; } if (r.bossRelics && r.bossRelics.length) { gainRelic(r.bossRelics[0]); r.bossRelics = null; } RUN.reward = null; const b = RUN.afterReward; RUN.afterReward = null; saveRun(); if (b) afterBoss(b); else nodeDone(); };
}
function cardHTML(id, up, attr = '', extra = '') { const st = cardStat(id, up); return `<button class="card big t-${st.t} r${st.r} ${extra}" ${attr}><div class="ccost">${st.c}</div><div class="cname">${esc(st.n)}${up ? '+' : ''}</div><div class="cart">${cardArt(st)}</div><div class="cq">${QKIND_VI[st.q]}</div><div class="cdesc">${cardDesc(id, up)}</div><div class="crar">${RARITY[st.r]}</div></button>`; }
function bossIntro() { const id = RUN.act > 3 ? 'teacher' : ENC[RUN.act].boss[0]; const d = ENEMIES[id]; AU.play('boss');
  setScreen(`<div class="scr center bossintro"><div class="pxf warn">⚠ BOSS ⚠</div>${sprImg(d.s, 'huge bob')}<h1>${esc(d.n)}</h1><p class="bline">“${esc(d.line)}”</p><button class="btn red" id="go">Chiến đấu!</button></div>`, 'bossbg');
  $('#go').onclick = () => { AU.sfx('click'); startCombat([id], 'boss'); }; }
function afterBoss(id) {
  if (RUN.mode === 'endless') { RUN.hp = Math.min(RUN.max, RUN.hp + Math.round(RUN.max * .5)); RUN.pending = null; saveRun(); toast('Hạ trùm! Hồi 50% máu.'); return showTower(); }
  if (id === 'teacher' || RUN.mode === 'quick' || (RUN.act >= 3 && RUN.mode === 'quickboss')) return gameOver(true);
  if (id === 'blackhole') { RUN.act = 4; RUN.hp = (RUN.asc || 0) >= 3 ? Math.max(RUN.hp, Math.round(RUN.max * .7)) : RUN.max; RUN.pending = 'final'; saveRun();
    setScreen(`<div class="scr center bossintro"><p class="story">Hố Đen vũ trụ tan biến... Mọi từ vựng bay trở về trường học.<br>Nhưng bỗng một bóng người to lớn xuất hiện...</p>${sprImg('teacher', 'huge bob')}<h1>THẦY PHONG</h1><p class="bline">“Teacher Phong is fatter than black holes! Muốn tốt nghiệp thì phải qua bài kiểm tra cuối cùng của thầy!”</p><p class="muted">Máu của bạn đã được hồi đầy.</p><button class="btn red" id="go">Vào bài kiểm tra!</button></div>`, 'bossbg act4');
    AU.play('boss'); $('#go').onclick = () => { AU.sfx('click'); startCombat(['teacher'], 'boss'); }; return; }
  newSecretNext = true; RUN.act++; RUN.hp = (RUN.asc || 0) >= 3 ? Math.max(RUN.hp, Math.round(RUN.max * .7)) : RUN.max; RUN.map = genMap(RUN.act, 8); newSecret(); RUN.at = -1; RUN.path = []; RUN.battles = 0; saveRun(); AU.play(RUN.act); showActIntro();
}
// ---------- POTIONS ----------
async function usePotionMenu(i) { const id = RUN.potions[i]; if (!id) return; const P = POTIONS[id]; const inCombat = !!CB && !BUSY && !ASKING; const usable = inCombat || id === 'heal';
  modal(`<h3>${P.ic} ${esc(P.n)}</h3><p>${esc(P.d)}</p><div class="row" style="justify-content:center"><button class="btn" id="pDrop">Vứt bỏ</button><button class="btn" id="pNo">Đóng</button><button class="btn pri" id="pUse" ${usable ? '' : 'disabled'}>Dùng</button></div>${usable ? '' : '<p class="small muted">Chỉ dùng được trong trận đấu.</p>'}`);
  $('#pNo').onclick = closeModal; $('#pDrop').onclick = () => { RUN.potions.splice(i, 1); saveRun(); closeModal(); CB ? renderCombat() : refresh(); };
  $('#pUse').onclick = async () => { closeModal(); RUN.potions.splice(i, 1); AU.sfx('heal');
    if (id === 'heal') RUN.hp = Math.min(RUN.max, RUN.hp + 15); else if (id === 'energy') CB.energy += 2; else if (id === 'block') CB.p.block += 12; else if (id === 'str') CB.p.str += 3; else if (id === 'draw') drawCards(3); else if (id === 'cheat') { CB.cheat = true; toast('📜 Câu hỏi tiếp theo sẽ có gợi ý!'); }
    else if (id === 'fire') { aliveE().forEach(e => hurtEnemy(e, 12)); screenShake(); }
    saveRun(); if (CB) { renderCombat(); await checkEnd(); } else refresh(); }; }
function refresh() { if (CB) renderCombat(); else if (RUN && RUN.reward) showReward(); else if (RUN && RUN.pending === 'shop') showShop(); else if (RUN && RUN.pending === 'rest') showRest(); else if (RUN) showMap(); }
// ---------- DECK VIEW ----------
function showDeck(selectMode, onPick, title) { const list = RUN.deck.map((c, i) => ({ c, i })).sort((a, b) => a.c.id.localeCompare(b.c.id));
  modal(`<h3>${title || `Bộ bài (${RUN.deck.length} lá)`}</h3>${selectMode === 'upgrade' ? '<p class="small muted center">Lá bài hiển thị ở dạng SAU khi nâng cấp.</p>' : ''}<div class="deckgrid">${list.map(({ c, i }) => cardHTML(c.id, selectMode === 'upgrade' ? 1 : c.up, `data-dk="${i}"`, selectMode === 'upgrade' && c.up ? 'cant' : '')).join('')}</div><div class="row" style="justify-content:center"><button class="btn" id="dkClose">${selectMode ? 'Hủy' : 'Đóng'}</button></div>`, 'wide');
  $('#dkClose').onclick = () => { closeModal(); };
  if (selectMode) document.querySelectorAll('[data-dk]').forEach(b => b.onclick = () => { const i = +b.dataset.dk; if (selectMode === 'upgrade' && RUN.deck[i].up) return; closeModal(); onPick(i); }); }
// ---------- SHOP ----------
function showShop() {
  if (!RUN.shop) { const cards = cardChoices(1).concat(cardChoices(2)).slice(0, 5); const pm = (RUN.asc || 0) >= 8 ? 1.2 : 1; RUN.shop = { cards: cards.map(id => ({ id, price: Math.round(([0, 48, 78, 150][CARDS[id].r] + rnd(12)) * pm), sold: 0 })), relics: [randRelic([1, 1, 2]), randRelic([1, 2])].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).map(id => ({ id, price: Math.round((RELICS[id].r === 2 ? 190 + rnd(30) : 135 + rnd(25)) * pm), sold: 0 })), pots: sample(Object.keys(POTIONS), 3).map(id => ({ id, price: Math.round((40 + rnd(20)) * pm), sold: 0 })), removed: 0 }; saveRun(); }
  const S = RUN.shop; const can = p => RUN.gold >= p;
  setScreen(`${topBar()}<div class="scr shopscr"><div class="shophead">${sprImg('pig', 'shopk bob')}<div><h2>Cửa hàng Lợn Ham Ăn</h2><p class="muted">“What do you want to buy?” – tiêu vàng để mạnh hơn!</p></div></div>
  <h3>Lá bài</h3><div class="choices">${S.cards.map((c, i) => c.sold ? '<div class="card big sold">ĐÃ BÁN</div>' : `<div class="sitem">${cardHTML(c.id, 0, `data-sc="${i}"`, can(c.price) ? '' : 'cant')}<div class="price ${can(c.price) ? '' : 'no'}">${icoImg('coin')}${c.price}</div></div>`).join('')}</div>
  <div class="shopcols"><div><h3>Báu vật</h3>${S.relics.map((r, i) => r.sold ? '' : `<button class="ritem btnlike ${can(r.price) ? '' : 'cant'}" data-sr="${i}">${RELICS[r.id].ic} <b>${esc(RELICS[r.id].n)}</b> <span class="muted small">${esc(RELICS[r.id].d)}</span><span class="price">${icoImg('coin')}${r.price}</span></button>`).join('') || '<p class="muted">Hết hàng</p>'}</div>
  <div><h3>Thuốc</h3>${S.pots.map((p, i) => p.sold ? '' : `<button class="ritem btnlike ${can(p.price) ? '' : 'cant'}" data-sp="${i}">${POTIONS[p.id].ic} <b>${esc(POTIONS[p.id].n)}</b> <span class="muted small">${esc(POTIONS[p.id].d)}</span><span class="price">${icoImg('coin')}${p.price}</span></button>`).join('')}
  <h3>Dịch vụ</h3><button class="ritem btnlike ${can(RUN.removeCost) && !S.removed ? '' : 'cant'}" id="sRem">🗑 <b>Bỏ 1 lá bài</b> <span class="muted small">Bộ bài gọn hơn = rút được lá mạnh thường hơn</span><span class="price">${icoImg('coin')}${RUN.removeCost}</span></button></div></div>
  <div class="center" style="padding:16px"><button class="btn pri" id="sGo">Rời cửa hàng ▶</button></div></div>`);
  bindTop();
  const buy = (p, fn) => { if (RUN.gold < p) { AU.sfx('bad'); toast('Không đủ vàng!'); return; } RUN.gold -= p; AU.sfx('coin'); fn(); saveRun(); showShop(); };
  document.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { const c = S.cards[+b.dataset.sc]; buy(c.price, () => { RUN.deck.push({ id: c.id, up: 0 }); c.sold = 1; }); });
  document.querySelectorAll('[data-sr]').forEach(b => b.onclick = () => { const r = S.relics[+b.dataset.sr]; buy(r.price, () => { gainRelic(r.id); r.sold = 1; }); });
  document.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { const p = S.pots[+b.dataset.sp]; if (RUN.potions.length >= RUN.maxPot) { toast('Túi thuốc đầy!'); return; } buy(p.price, () => { RUN.potions.push(p.id); p.sold = 1; }); });
  $('#sRem').onclick = () => { if (S.removed || RUN.gold < RUN.removeCost || RUN.deck.length <= 5) return; showDeck('remove', i => { RUN.gold -= RUN.removeCost; RUN.removeCost += 25; S.removed = 1; const c = RUN.deck.splice(i, 1)[0]; toast(`Đã bỏ lá <b>${esc(CARDS[c.id].n)}</b>`); AU.sfx('coin'); saveRun(); showShop(); }, 'Chọn lá bài muốn bỏ'); };
  $('#sGo').onclick = () => { AU.sfx('click'); nodeDone(); };
}
// ---------- REST ----------
function showRest() {
  const heal = Math.round(RUN.max * .35); const weak = Object.entries(MEM.data).filter(([k, d]) => d.w > 0).length;
  setScreen(`${topBar()}<div class="scr center restscr">${icoImg('rest', 'fire')}<h2>Lửa trại</h2><p class="muted">Nghỉ một chút trước khi đi tiếp.</p><div class="restopts">
  <button class="ritem btnlike" id="rHeal">❤ <b>Ngủ một giấc</b><span class="muted small">Hồi ${heal} máu</span></button>
  <button class="ritem btnlike" id="rUp">⬆ <b>Ôn bài</b><span class="muted small">Nâng cấp 1 lá bài (mạnh hơn)</span></button>
  <button class="ritem btnlike" id="rRev">📖 <b>Ôn từ đã sai</b><span class="muted small">5 câu ôn tập${weak ? ` (${weak} mục cần ôn)` : ''}: mỗi câu đúng +2 máu tối đa</span></button></div></div>`);
  bindTop();
  $('#rHeal').onclick = () => { RUN.hp = Math.min(RUN.max, RUN.hp + heal); AU.sfx('heal'); toast(`+${heal} máu`); nodeDone(); };
  $('#rUp').onclick = () => { if (!RUN.deck.some(c => !c.up)) { toast('Tất cả lá bài đã được nâng cấp!'); return; } showDeck('upgrade', i => { RUN.deck[i].up = 1; AU.sfx('buff'); toast(`Nâng cấp <b>${esc(CARDS[RUN.deck[i].id].n)}+</b>`); nodeDone(); }, 'Chọn lá bài để nâng cấp'); };
  $('#rRev').onclick = async () => { let got = 0; for (let i = 0; i < 5; i++) { const q = reviewQuestion(); const r = await ask(q, { title: `<span class="qk">Ôn tập ${i + 1}/5</span>`, noTimer: true }); if (r.ok) got++; } RUN.max += got * 2; RUN.hp += got * 2; await infoBox(`<h3>Ôn tập xong!</h3><p>Đúng ${got}/5 câu → +${got * 2} máu tối đa.</p>`); nodeDone(); };
}
function reviewQuestion(){const weak=Object.entries(MEM.data).filter(([k,d])=>d.w>0&&k.startsWith('g3:')&&BYID.has(k.slice(3))&&gOn('u'+BYID.get(k.slice(3)).unit)).sort((a,b)=>b[1].w-a[1].w);return weak.length?adapted(BYID.get(pick(weak.slice(0,8))[0].slice(3))):genQuestion('any');}
// ---------- TREASURE ----------
function showTreasure() { const id = randRelic([1, 1, 1, 2]);
  setScreen(`${topBar()}<div class="scr center"><div class="chest">${icoImg('treasure', 'bigico bob')}</div><h2>Rương báu!</h2>${id ? `<button class="ritem btnlike" id="tTake">${RELICS[id].ic} <b>${esc(RELICS[id].n)}</b> <span class="muted small">${esc(RELICS[id].d)}</span></button>` : '<p>Rương trống trơn... +50 vàng an ủi.</p>'}<button class="btn pri" id="tGo" style="margin-top:14px">Tiếp tục ▶</button></div>`);
  bindTop(); if (!id) RUN.gold += 50;
  if ($('#tTake')) $('#tTake').onclick = () => { gainRelic(id); nodeDone(); };
  $('#tGo').onclick = () => { if (id) gainRelic(id); nodeDone(); };
}
// ---------- GAME OVER ----------
function gameOver(won) {
  if (!RUN) return; AU.stop(); saveMeta(); const s = RUN.stats; const acc = s.correct + s.wrong ? Math.round(s.correct / (s.correct + s.wrong) * 100) : 0; const mins = Math.round((Date.now() - RUN.t0) / 60000);
  const score = s.correct * 10 + s.kills * 25 + RUN.floor * 15 + (won ? 1000 : 0) + s.maxCombo * 20;
  if (RUN.mode === 'endless') META.endlessBest = Math.max(META.endlessBest || 0, RUN.floor);
  if (won) { META.wins++; if (RUN.mode === 'full') { META.unlocked.teacher = true; } if (RUN.diff === 'hard' && RUN.mode === 'full') ach('hard'); AU.sfx('win'); }
  if (won && RUN.mode === 'full' && RUN.diff !== 'easy') META.asc = Math.max(META.asc || 0, Math.min(ASC.length - 1, (RUN.asc || 0) + 1));
  META.hist = [{ d: Date.now(), ch: RUN.char, mode: RUN.mode, diff: RUN.diff, asc: RUN.asc || 0, won, score, act: RUN.act, floor: RUN.floor, acc, daily: RUN.daily }].concat(META.hist || []).slice(0, 15);
  META.best = Math.max(META.best || 0, score); if (RUN.daily) { const day = new Date().toDateString(); META.daily[day] = Math.max(META.daily[day] || 0, score); } saveMeta();
  const missed = (s.missed || []).slice(-12);
  const note = RUN_END_NOTE(won); const ch = CHARS[RUN.char]; const heroH = heroImg('big bob'); window.__lastRun = { by: window.__deathBy, act: RUN.act, floor: RUN.floor, max: RUN.max, deck: RUN.deck.length, relics: RUN.relics.length }; RUN = null; saveRun();
  setScreen(`<div class="scr center gover"><h1 class="${won ? 'vnh win' : 'pxf lose'}">${won ? 'PHÁ ĐẢO!' : 'GAME OVER'}</h1>${won ? heroH : sprImg('ghost', 'big bob')}
  ${note}<p>${won ? 'Bạn đã cứu từ vựng của cả trường! 🎉' + (META.unlocked.teacher ? '<br><b>Đã mở khóa nhân vật Thầy Phong!</b>' : '') : 'Đừng buồn! Mỗi lần thua là một lần học thêm từ mới.'}</p>
  <div class="statgrid"><div><b>${score}</b><span>Điểm</span></div><div><b>${s.correct}</b><span>Câu đúng</span></div><div><b>${acc}%</b><span>Chính xác</span></div><div><b>${s.maxCombo}</b><span>Combo cao nhất</span></div><div><b>${s.kills}</b><span>Hạ quái</span></div><div><b>${mins}′</b><span>Thời gian</span></div></div>
  ${missed.length ? `<div class="panel missed"><h3>Cần ôn lại</h3><ul>${missed.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>` : ''}
  <div class="row" style="justify-content:center"><button class="btn" id="gHome">Màn hình chính</button><button class="btn pri" id="gAgain">Chơi lại</button></div></div>`);
  $('#gHome').onclick = () => showTitle(); $('#gAgain').onclick = () => showNewGame();
  if (won) setTimeout(() => fxConfettiRain(3500), 300);
}
const TIPS = ['Quái có biểu tượng kiếm trên đầu? Dùng lá Khiên trước khi kết thúc lượt!', 'Trả lời nhanh trong vài giây đầu để được thưởng ⚡ NHANH.', 'Ở lửa trại, chọn "Ôn từ đã sai" để tăng máu tối đa và nhớ từ lâu hơn.', 'Bỏ bớt lá bài yếu ở cửa hàng giúp bộ bài mạnh hơn.', 'Combo càng cao, sát thương càng lớn – đừng vội, đọc kĩ câu hỏi!', 'Tinh anh khó nhưng luôn rơi báu vật.', 'Sổ tay ghi lại các từ bạn hay sai – hãy ôn trước khi chơi tiếp.', 'Thấy “KIỂM TRA MIỆNG”? Trả lời đúng để phản đòn!'];
function RUN_END_NOTE(won) { if (won && RUN.mode === 'full') return `<div class="panel tip">🎓 Thầy Phong mỉm cười: “Trò giỏi hơn thầy rồi! Từ vựng đã trở về trường. Nhưng nhớ ôn bài mỗi ngày nhé – Hố Đen có thể quay lại bất cứ lúc nào...”</div>`; if (RUN.mode === 'endless') return `<p class="vnh" style="font-size:22px;color:var(--accent)">Leo tới tầng ${RUN.floor}${RUN.floor >= (META.endlessBest || 0) ? ' · KỶ LỤC MỚI!' : ''}</p>`; if (won) return ''; return `<div class="panel tip">💡 ${pick(TIPS)}${RUN.act === 1 && RUN.diff !== 'easy' ? '<br><b>Mới làm quen? Hãy thử độ khó Dễ!</b>' : ''}</div>`; }
// ---------- PAUSE ----------
function pauseMenu() { modal(`<h3>Tạm dừng</h3><div class="col"><button class="btn" id="pmRes">Tiếp tục chơi</button><button class="btn" id="pmSet">Cài đặt</button><button class="btn" id="pmHelp">Hướng dẫn</button><button class="btn" id="pmFull">🖥 Toàn màn hình</button><button class="btn" id="pmHome">Về màn hình chính (lưu lại)</button><button class="btn red" id="pmQuit">Bỏ cuộc</button></div>`);
  $('#pmRes').onclick = closeModal; $('#pmSet').onclick = () => { closeModal(); showSettings(true); }; $('#pmHelp').onclick = () => { closeModal(); showHelp(true); }; $('#pmFull').onclick = () => { closeModal(); toggleFull(); };
  $('#pmHome').onclick = () => { closeModal(); CB = null; BUSY = false; showTitle(); };
  $('#pmQuit').onclick = async () => { closeModal(); if (await confirmBox('Bỏ cuộc lượt chơi này?', 'Bỏ cuộc', 'Không')) { CB = null; BUSY = false; gameOver(false); } }; }

// ===== EVENTS =====
function evScreen(sprName, title, text, choices, tint) {
  return new Promise(res => {
    setScreen(`${topBar()}<div class="scr center eventscr"><div class="evcard panel">${sprName ? sprImg(sprName, 'evspr bob', tint ? 'filter:' + tint : '') : ''}<h2>${title}</h2><div class="evtext">${text}</div><div class="evch">${choices.map((c, i) => `<button class="ritem btnlike ${c.dis ? 'cant' : ''}" data-ch="${i}" ${c.dis ? 'disabled' : ''}><b>${c.l}</b>${c.s ? `<span class="muted small">${c.s}</span>` : ''}</button>`).join('')}</div></div></div>`);
    bindTop(); document.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { AU.init(); AU.sfx('click'); res(+b.dataset.ch); });
  });
}
async function evResult(sprName, title, text) { await evScreen(sprName, title, text, [{ l: 'Tiếp tục ▶' }]); nodeDone(); }
const mcq = (prompt, text, answer, wrong, explain, speak, html = '') => ({ kind: 'qa', mode: 'mc', prompt, text, answer, options: shuffle([answer, ...wrong]), explain, speak: speak || text, speakAfter: answer, html, requiresVisual: !!html, key: 'ev:' + text, info: `${text} → ${answer}` });
const EVENTS = [
  {id:'milktea',acts:[1, 2, 3],run:async()=>{const c=await evScreen('chips','Quán Trà Sữa','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận lọ năng lượng và +8 máu'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('qa',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){RUN.hp=Math.min(RUN.max,RUN.hp+8);gainPotion('energy'); return evResult('chips','Thành công!','Nhận lọ năng lượng và +8 máu');}  return evResult('chips','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  {id:'ghost',acts:[1, 2],run:async()=>{const c=await evScreen('ghost','Bí ẩn bóng ma','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận di vật; sai mất 8 máu'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('qa',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){gainRelic(randRelic([1,2])); return evResult('ghost','Thành công!','Nhận di vật; sai mất 8 máu');} RUN.hp=Math.max(1,RUN.hp-8); return evResult('ghost','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  {id:'oral',acts:[1, 2, 3],run:async()=>{const c=await evScreen('teacher','Thử thách vấn đáp','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận 50 vàng'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('qa',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){RUN.gold+=50; return evResult('teacher','Thành công!','Nhận 50 vàng');}  return evResult('teacher','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  {id:'library',acts:[1, 2, 3],run:async()=>{const c=await evScreen('book','Thư viện bí ẩn','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận lá bài hiếm'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('reading',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){RUN.deck.push({id:pick(cardChoices(2)),up:0}); return evResult('book','Thành công!','Nhận lá bài hiếm');}  return evResult('book','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  {id:'birthday',acts:[1, 2, 3],run:async()=>{const c=await evScreen('cake','Bữa tiệc sinh nhật','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận 40 vàng và hồi máu'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('number',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){RUN.gold+=40;RUN.hp=Math.min(RUN.max,RUN.hp+8); return evResult('cake','Thành công!','Nhận 40 vàng và hồi máu');}  return evResult('cake','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  { id: 'vending', acts: [1, 2, 3], run: async () => {
    const c = await evScreen('robot', 'Máy Bán Hàng Tự Động', 'Một chiếc máy bán hàng kêu “BEEP BEEP”. Bỏ vàng vào để thử vận may!', [{ l: 'Bỏ 30 vàng', s: 'Nhận thuốc ngẫu nhiên', dis: RUN.gold < 30 }, { l: 'Bỏ 80 vàng', s: 'Nhận báu vật ngẫu nhiên', dis: RUN.gold < 80 }, { l: 'Đá cái máy', s: '50%: được 40 vàng. 50%: đau chân mất 6 máu' }, { l: 'Đi tiếp' }]);
    if (c === 0) { RUN.gold -= 30; gainPotion(pick(Object.keys(POTIONS))); return evResult('robot', 'Cạch!', 'Một lọ thuốc rơi ra.'); }
    if (c === 1) { RUN.gold -= 80; const id = randRelic([1, 1, 2]); gainRelic(id); return evResult('robot', 'Cạch cạch!', id ? `Bạn nhận ${RELICS[id].ic} <b>${esc(RELICS[id].n)}</b>.` : 'Máy bị kẹt...'); }
    if (c === 2) { if (RNG() < .5) { RUN.gold += 40; AU.sfx('coin'); return evResult('robot', 'Trúng!', '+40 vàng rơi ra!'); } RUN.hp = Math.max(1, RUN.hp - 6); AU.sfx('hit'); return evResult('robot', 'Ui da!', 'Đau chân quá, mất 6 máu.'); }
    nodeDone(); } },
  {id:'farm',acts:[1, 2, 3],run:async()=>{const c=await evScreen('cow','Trang trại kỳ diệu','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận di vật'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('count',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){gainRelic(randRelic([1,2])); return evResult('cow','Thành công!','Nhận di vật');}  return evResult('cow','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  { id: 'tencows', acts: [1, 2, 3], run: async () => {
    const c = await evScreen('cow', 'Thử thách đàn bò hộ vệ', 'Một nông trại kỳ ảo thách bạn: “Can you help ten cows?”<br>Hoàn thành sẽ <b>+8 máu tối đa</b> nhưng đau bụng <b>mất 7 máu</b>.', [{ l: '“Yes, I can!”', s: '+8 máu tối đa, -7 máu' }, { l: '“No, I can\'t.”', s: 'Bỏ qua' }]);
    if (c === 0) { RUN.max += 8; RUN.hp = Math.max(1, RUN.hp - 7); AU.sfx('buff'); return evResult('cow', 'I helped ten cows!', 'Bạn khỏe hơn nhưng hơi đau bụng.'); } nodeDone(); } },
  {id:'newfriend',acts:[1, 2, 3],run:async()=>{const c=await evScreen('alien','Bạn mới đến lớp','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận một lá bài'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('qa',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){RUN.deck.push({id:pick(cardChoices(2)),up:0}); return evResult('alien','Thành công!','Nhận một lá bài');}  return evResult('alien','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  { id: 'well', acts: [2, 3], run: async () => {
    const c = await evScreen('neutron', 'Giếng Ước Sao Băng', 'Một ngôi sao rơi xuống giếng. Đánh vần đúng một từ tiếng Anh, điều ước sẽ thành sự thật!', [{ l: 'Ước được giàu', s: 'Chính tả đúng: +60 vàng' }, { l: 'Ước khỏe mạnh', s: 'Chính tả đúng: hồi đầy máu' }, { l: 'Không ước gì cả' }]);
    if (c === 2) return nodeDone();
    const q = GEN.find(g => g.id === 'spell').gen({}); const r = await ask(q, { noTimer: true });
    if (r.ok) { if (c === 0) { RUN.gold += 60; AU.sfx('coin'); } else { RUN.hp = RUN.max; AU.sfx('heal'); } return evResult('neutron', 'Điều ước thành sự thật!', c === 0 ? '+60 vàng!' : 'Máu đã hồi đầy!'); }
    return evResult('neutron', 'Ngôi sao tắt mất...', `Từ đúng là <b>${esc(q.answer)}</b>.`); } },
  {id:'timetable',acts:[2, 3],run:async()=>{const c=await evScreen('robot','Thời khóa biểu bí ẩn','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận lọ gợi ý và 20 vàng'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('reading',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){gainPotion('cheat');RUN.gold+=20; return evResult('robot','Thành công!','Nhận lọ gợi ý và 20 vàng');}  return evResult('robot','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  { id: 'lava', acts: [2, 3], run: async () => {
    const c = await evScreen('lava', 'Hồ Dung Nham', 'Một bãi dung nham sủi bọt. Dùng phép thuật thu năng lượng sẽ được lá bài huyền thoại <b>Năng Lượng Dung Nham</b>, nhưng mất 10 máu.', [{ l: 'Uống!', s: '-10 máu, nhận lá Năng Lượng Dung Nham' }, { l: 'Không, cảm ơn' }]);
    if (c === 0) { RUN.hp = Math.max(1, RUN.hp - 10); RUN.deck.push({ id: 'lava', up: 0 }); AU.sfx('bighit'); return evResult('lava', 'NÓNG QUÁ!', 'Bạn nhận được lá <b>Năng Lượng Dung Nham</b>.'); } nodeDone(); } },
  {id:'lostcity',acts:[2, 3],run:async()=>{const c=await evScreen('robot','Lạc đường trong thành phố','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Hồi 10 máu và nhận 25 vàng'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('grammar',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){RUN.hp=Math.min(RUN.max,RUN.hp+10);RUN.gold+=25; return evResult('robot','Thành công!','Hồi 10 máu và nhận 25 vàng');}  return evResult('robot','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  {id:'sportsday',acts:[3],run:async()=>{const c=await evScreen('runner','Ngày hội thể thao','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (3 câu)',s:'Nhận di vật nếu đúng 3 câu'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<3;i++){const r=await ask(genQuestion('any',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===3){gainRelic(RUN.relics.includes('shoes')?randRelic([1,2]):'shoes'); return evResult('runner','Thành công!','Nhận di vật nếu đúng 3 câu');} RUN.gold+=got*15; return evResult('runner','Cố lên!','Bạn trả lời đúng '+got+'/3 câu.');}},
  {id:'postcard',acts:[3],run:async()=>{const c=await evScreen('saturn','Bưu thiếp từ vũ trụ','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Nhận một lá bài'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('reading',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){RUN.deck.push({id:pick(cardChoices(2)),up:0}); return evResult('saturn','Thành công!','Nhận một lá bài');}  return evResult('saturn','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  {id:'weather',acts:[1, 2],run:async()=>{const c=await evScreen('sun','Dự báo thời tiết','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (1 câu)',s:'Hồi 12 máu'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<1;i++){const r=await ask(genQuestion('picture',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===1){RUN.hp=Math.min(RUN.max,RUN.hp+12); return evResult('sun','Thành công!','Hồi 12 máu');}  return evResult('sun','Cố lên!','Bạn trả lời đúng '+got+'/1 câu.');}},
  {id:'clockshop',acts:[1, 2],run:async()=>{const c=await evScreen('clock','Tiệm đồng hồ cổ','Vượt thử thách tiếng Anh theo các Unit đang bật.',[{l:'Thử sức (2 câu)',s:'Nhận đồng hồ cát hoặc 50 vàng'},{l:'Đi tiếp'}]);if(c!==0)return nodeDone();let got=0;for(let i=0;i<2;i++){const r=await ask(genQuestion('time',{act:RUN.act}),{noTimer:true});if(r.ok)got++;}if(got===2){if(RUN.relics.includes('hourglass'))RUN.gold+=50;else gainRelic('hourglass'); return evResult('clock','Thành công!','Nhận đồng hồ cát hoặc 50 vàng');} RUN.gold+=got*15; return evResult('clock','Cố lên!','Bạn trả lời đúng '+got+'/2 câu.');}},
];
async function showEvent() { const pool = EVENTS.filter(e => e.acts.includes(Math.min(3, RUN.act))); let ev = RUN.ev ? EVENTS.find(e => e.id === RUN.ev) : null; if (!ev) { const seen = RUN.seenEv || []; const fresh = pool.filter(e => !seen.includes(e.id)); ev = pick(fresh.length ? fresh : pool); RUN.ev = ev.id; RUN.seenEv = seen.concat(ev.id); saveRun(); } await ev.run(); }

// ===== MENUS: title, new game, settings, help, notebook, practice =====
function showTitle() {
  CB = null; BUSY = false; const saved = loadRun(); RUN = null; const a = app(); a.className = 'act1'; a.style.backgroundImage = ''; LAST_SCR = ''; setAmbient('title');
  
  const acc = META.correct + META.wrong ? Math.round(META.correct / (META.correct + META.wrong) * 100) : 0;
  a.innerHTML = `<div class="scr title quest-title">
  <div class="qtitle-nav"><a class="hub-link" href="./index.html">⌂ Về khu học tập</a><span>TIẾNG ANH LỚP 3</span></div>
  <div class="qtitle-layout">
    <section class="qtitle-story" aria-label="Word Quest">
      <div class="tlogo"><div class="pxf logo">WORD<br>QUEST</div><div class="tsub">Hầm Ngục Tiếng Anh</div></div>
      <div class="qtitle-art"><div class="title-rune"></div><div class="title-ground"></div>
        ${sprImg('buffalo','title-boss')}${sprImg('monitor','title-ally')}${sprImg('runner','title-runner')}${sprImg('hero','title-hero')}${sprImg('ghost','title-ghost')}
      </div><p class="qtitle-desc">Trả lời tiếng Anh, tung chiêu thức và chinh phục hầm ngục!</p>
    </section>
    <section class="qtitle-menu"><h2>Chọn chế độ chơi</h2><p class="small muted">3.177 câu gốc · 46 thẻ · 20 Unit</p><div class="tmenu">${saved ? `<button class="btn pri" id="tCont">▶ Tiếp tục <span class="small">(${esc(CHARS[saved.char].n)} · ${saved.act > 3 ? 'Chung kết' : 'Màn ' + saved.act})</span></button>` : ''}
  <button class="btn ${saved ? '' : 'pri'}" id="tNew">⚔ Chơi mới</button><button class="btn" id="tDaily">📅 Thử thách hôm nay</button><div class="row tsmall"><button class="btn" id="tPrac">📝 Luyện tập</button><button class="btn" id="tTeam">👥 Thi đấu 2 đội</button></div>
  <div class="row tsmall"><button class="btn" id="tBook">📖 Sổ tay</button><button class="btn" id="tRep">📊 Báo cáo</button><button class="btn" id="tAch">🏆 Thành tích</button><button class="btn" id="tDex">📚 Bách khoa</button><button class="btn" id="tFull">🖥 Toàn màn hình</button><button class="btn" id="tSet">⚙ Cài đặt</button><button class="btn" id="tHelp">❓ Cách chơi</button></div></div>
<div class="row tsmall"><a class="btn" href="./quest-classic.html">Bản chơi cổ điển</a><a class="btn" href="./practice.html">Ôn toàn bộ ngân hàng</a></div><div class="title-stats"><div><b>${META.runs}</b><span>Lượt chơi</span></div><div><b>${META.correct}</b><span>Câu đúng</span></div><div><b>${META.best || 0}</b><span>Kỷ lục</span></div><div><b>${acc}%</b><span>Chính xác</span></div></div>
    </section>
  </div></div>`;
  const go = f => () => { AU.init(); AU.sfx('click'); AU.play('title'); f(); };
  if (saved) $('#tCont').onclick = go(() => { RUN = saved; AU.play(RUN.act > 3 ? 'boss' : RUN.act); if (RUN.reward) showReward(); else resumeNode(); });
  $('#tNew').onclick = go(async () => { if (saved && !(await confirmBox('Bắt đầu lượt mới sẽ xóa lượt đang chơi dở. Tiếp tục?'))) return; showNewGame(); });
  $('#tDaily').onclick = go(async () => { if (saved && !(await confirmBox('Bắt đầu thử thách sẽ xóa lượt đang chơi dở. Tiếp tục?'))) return; startDaily(); });
  $('#tPrac').onclick = go(showPractice); $('#tRep').onclick = go(showReport); $('#tTeam').onclick = go(showTeamSetup); $('#tBook').onclick = go(showNotebook); $('#tAch').onclick = go(showAch); $('#tDex').onclick = go(showDex); if(document.documentElement.requestFullscreen){$('#tFull').onclick=()=>toggleFull()}else{$('#tFull').hidden=true;} $('#tSet').onclick = go(() => showSettings()); $('#tHelp').onclick = go(() => showHelp());
}
function startDaily() { const d = new Date(); const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); const chars = ['student', 'monitor', 'runner']; const ch = chars[seed % 3];
  infoBox(`<h3>📅 Thử thách ngày ${d.getDate()}/${d.getMonth() + 1}</h3><p>Cả lớp cùng chơi một bản đồ giống nhau hôm nay!<br>Nhân vật: <b>${CHARS[ch].n}</b> · Chế độ nhanh (1 màn) · Độ khó Thường</p><p class="muted">Điểm cao nhất hôm nay: <b>${META.daily[d.toDateString()] || 0}</b></p>`, 'Bắt đầu!').then(() => { const act = 1 + seed % 3; newRun(ch, 'quick', 'normal', { seed, daily: true, act }); }); }
function showNewGame() {
  const st = { char: 'student', mode: 'full', diff: META.runs ? (SETTINGS.diff || 'normal') : 'easy', act: 1, asc: 0, skin: META.skin || 'base' }; const nAch = Object.keys(META.ach || {}).length;
  const render = () => { const a = app(); a.className = 'act1';
    a.innerHTML = `<div class="scr newgame wq-selection"><h2 class="center" style="margin:14px 0 6px">Chọn nhân vật</h2><div class="chars">${Object.entries(CHARS).map(([id, c]) => { const locked = c.lock && !META.unlocked[id]; return `<button class="charc ${st.char === id ? 'sel' : ''} ${locked ? 'locked' : ''}" data-c="${id}" ${locked ? 'disabled' : ''}>${sprImg(c.spr, 'csp', locked ? 'filter:brightness(0)' : '')}<b>${locked ? '???' : c.n}</b><span class="small muted">${locked ? 'Phá đảo hành trình đầy đủ để mở khóa' : `${c.hp} máu · ${RELICS[c.relic].ic} ${c.d}<br><b>${c.sk[0]}</b>: ${c.sk[1]}`}</span></button>`; }).join('')}</div>
    <h3 class="center">Trang phục <span class="small muted">(mở thêm bằng Thành tích · đang có ${nAch})</span></h3><div class="skins">${SKINS.map(k => { const ok = nAch >= k.need; return `<button class="skin ${st.skin === k.id ? 'sel' : ''}" data-sk="${k.id}" ${ok ? '' : 'disabled'}><img class="px" data-skin="${k.id}" src="${skinURL(CHARS[st.char].spr, k.id)}" alt="" style="${ok ? '' : 'filter:brightness(0) opacity(.4)'}"><span class="small">${ok ? esc(k.n) : '🔒 ' + k.need + ' thành tích'}</span></button>`; }).join('')}</div>
    <h3 class="center">Chế độ</h3><div class="seg">${[['full', 'Hành trình (3 màn + trùm cuối)', '~40–60 phút'], ['quick', 'Chơi nhanh (1 màn)', '~12–20 phút, hợp giờ ra chơi'], ['endless', 'Tháp vô tận', 'Leo càng cao càng giỏi · kỷ lục: tầng ' + (META.endlessBest || 0)]].map(([k, n, s]) => `<button class="${st.mode === k ? 'sel' : ''}" data-m="${k}"><b>${n}</b><span class="small muted">${s}</span></button>`).join('')}</div>
    ${st.mode === 'quick' ? `<div class="seg sm">${[1, 2, 3].map(n => `<button class="${st.act === n ? 'sel' : ''}" data-act="${n}"><b>${ACT_INFO[n].n}</b><span class="small muted">${ACT_INFO[n].sub}</span></button>`).join('')}</div>` : ''}
    <h3 class="center">Độ khó</h3><div class="seg sm">${Object.entries(DIFF).map(([k, d]) => `<button class="${st.diff === k ? 'sel' : ''}" data-d="${k}"><b>${d.n}</b><span class="small muted">${k === 'easy' ? 'Không giới hạn thời gian, quái yếu' : k === 'normal' ? 'Cân bằng' : 'Quái mạnh, ít thời gian, sai bị trừ máu'}</span></button>`).join('')}</div>
    ${META.asc && st.mode === 'full' ? `<h3 class="center">Cấp thử thách</h3><div class="ascrow"><button class="btn" id="aDn">−</button><div class="ascbox"><b class="vnh">CẤP ${st.asc}</b><span class="small">${st.asc ? ASC.slice(1, st.asc + 1).map((x, i) => `${i + 1}. ${x}`).join('<br>') : 'Không có thử thách thêm'}</span></div><button class="btn" id="aUp">+</button></div><p class="center small muted">Phá đảo ở cấp cao nhất để mở cấp tiếp theo (tối đa ${ASC.length - 1}).</p>` : ''}
    <div class="row" style="justify-content:center;padding:16px"><button class="btn" id="nBack">◀ Quay lại</button><button class="btn pri" id="nGo">Bắt đầu!</button></div></div>`;
    if ($('#aUp')) { $('#aUp').onclick = () => { st.asc = Math.min(META.asc, st.asc + 1); AU.sfx('click'); render(); }; $('#aDn').onclick = () => { st.asc = Math.max(0, st.asc - 1); AU.sfx('click'); render(); }; }
    document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { st.char = b.dataset.c; AU.sfx('click'); render(); });
    document.querySelectorAll('[data-sk]').forEach(b => b.onclick = () => { st.skin = b.dataset.sk; META.skin = st.skin; saveMeta(); AU.sfx('click'); render(); });
    document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.mode = b.dataset.m; AU.sfx('click'); render(); });
    document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { st.act = +b.dataset.act; AU.sfx('click'); render(); });
    document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { st.diff = b.dataset.d; AU.sfx('click'); render(); });
    $('#nBack').onclick = () => showTitle(); $('#nGo').onclick = () => { AU.init(); AU.sfx('win'); SETTINGS.diff = st.diff; saveSettings(); newRun(st.char, st.mode, st.diff, { act: st.mode === 'quick' ? st.act : 1, asc: st.mode === 'full' ? st.asc : 0, skin: st.skin }); }; };
  render();
}
function showSettings(inGame) {
  const a = app(); const render = () => { a.innerHTML = `<div class="scr settings"><h2 class="center" style="margin:14px 0">Cài đặt</h2><div class="panel">
  <div class="setrow"><span>Âm thanh hiệu ứng</span><button class="tog ${SETTINGS.sfx ? 'on' : ''}" data-s="sfx"></button></div>
  <div class="setrow"><span>Nhạc nền</span><button class="tog ${SETTINGS.music ? 'on' : ''}" data-s="music"></button></div>
  <div class="setrow"><span>Đọc tiếng Anh (giọng máy)${TTS.ok ? '' : ' <span class="muted small">– trình duyệt không hỗ trợ</span>'}</span><button class="tog ${SETTINGS.tts ? 'on' : ''}" data-s="tts"></button></div>
  <div class="setrow"><span>Giới hạn thời gian trả lời</span><button class="tog ${SETTINGS.timer !== false ? 'on' : ''}" data-s="timer"></button></div>
  <div class="setrow"><span>Từ vựng mở rộng</span><button class="tog ${SETTINGS.extra ? 'on' : ''}" data-s="extra"></button></div><div class="setrow"><span>Chữ to (khi chiếu lên màn hình lớn)</span><button class="tog ${SETTINGS.big ? 'on' : ''}" data-s="big"></button></div></div>
  <div class="panel" style="margin-top:12px"><h3>Chủ đề câu hỏi</h3><p class="muted small">20 Unit · cả hai tập sách. Tắt bớt những bài chưa học. Câu hỏi chỉ lấy từ các chủ đề đang bật.</p><div class="row" style="margin-bottom:8px"><button class="btn" id="gAll">Bật tất cả</button><button class="btn" id="gNone">Tắt tất cả</button></div>
  <div class="groups">${GROUPS.map(g => `<label class="grp"><input type="checkbox" data-g="${g.id}" ${gOn(g.id) ? 'checked' : ''}><span><b>${esc(g.name)}</b><span class="small muted">${esc(g.note)}</span></span></label>`).join('')}</div></div>
  <div class="panel" style="margin-top:12px"><h3>⭐ Từ vựng riêng của lớp</h3><p class="muted small">Mỗi dòng một từ: <code>english = tiếng Việt</code>. Câu để xếp: <code>English sentence | câu tiếng Việt</code>. Các từ này thành chủ đề “Từ của lớp” và xuất hiện trong mọi dạng câu hỏi từ vựng. Gửi đoạn chữ này cho học sinh để dán vào máy của các em.</p>
  <textarea id="custTxt" class="copybox" placeholder="buffalo = con trâu&#10;black hole = hố đen&#10;Teacher Phong is slower than turtles. | Thầy Phong chậm hơn những con rùa.">${esc(SETTINGS.custom || '')}</textarea><div class="row" style="margin-top:8px"><button class="btn pri" id="custSave">Lưu từ vựng</button><button class="btn" id="custEx">Dùng ví dụ từ ghi chú lớp</button><span class="small muted" id="custInfo"></span></div></div>
  <div class="panel" style="margin-top:12px"><h3>Dữ liệu</h3><button class="btn red" id="sReset">Xóa toàn bộ tiến trình</button></div>
  <div class="center" style="padding:16px"><button class="btn pri" id="sBack">${inGame ? 'Quay lại trò chơi' : '◀ Quay lại'}</button></div></div>`;
    document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const k = b.dataset.s; SETTINGS[k] = SETTINGS[k] === false ? true : !SETTINGS[k]; saveSettings(); AU.init(); AU.sfx('click'); applyBig(); if (k === 'music') { if (SETTINGS.music) { const t = AU.track; AU.track = null; AU.play(t || 'title'); } else AU.stop(); } render(); });
    document.querySelectorAll('[data-g]').forEach(c => c.onchange = () => { SETTINGS.groups[c.dataset.g] = c.checked; saveSettings(); });
    $('#gAll').onclick = () => { GROUPS.forEach(g => SETTINGS.groups[g.id] = true); saveSettings(); render(); }; $('#gNone').onclick = () => { GROUPS.forEach(g => SETTINGS.groups[g.id] = false); saveSettings(); render(); };
    $('#custSave').onclick = () => { SETTINGS.custom = $('#custTxt').value.slice(0, 20000); const [nw, ns] = loadCustom(); SETTINGS.groups.custom = nw + ns > 0; saveSettings(); AU.sfx('coin'); $('#custInfo').textContent = `Đã lưu ${nw} từ, ${ns} câu.`; };
    $('#custEx').onclick = () => { $('#custTxt').value = ['phoenix = chim phượng hoàng', 'dragon = con rồng', 'magic = phép thuật', 'pizza = bánh pizza', 'lava = dung nham', 'helium = khí heli', 'reaper chilli = ớt tử thần', 'neutron star = sao neutron', 'teleport = dịch chuyển', 'billion = một tỉ', 'invitation = lời mời', 'medicine = thuốc', 'exam = bài kiểm tra', 'graveyard = nghĩa trang', 'restaurant = nhà hàng', 'I can jump over a mountain. | Tôi có thể nhảy qua một ngọn núi.', 'Ants are smarter than humans. | Kiến thông minh hơn con người.', 'Where are Anne and Lucy? | Anne và Lucy ở đâu?'].join('\n'); };
    $('#sReset').onclick = async () => { if (await confirmBox('Xóa hết tiến trình, sổ tay và thành tựu?', 'Xóa', 'Thôi')) { try { ['wq3_meta', 'wq3_mem', 'wq3_run'].forEach(k => localStorage.removeItem(k)); } catch (e) {} location.reload(); } };
    $('#sBack').onclick = () => { if (!GROUPS.some(g => gOn(g.id))) { GROUPS.forEach(g => SETTINGS.groups[g.id] = true); saveSettings(); toast('Phải bật ít nhất 1 chủ đề – đã bật lại tất cả.'); } inGame && RUN ? refresh() : showTitle(); }; };
  a.className = RUN ? 'act' + RUN.act : 'act1'; render();
}
function showHelp(inGame) {
  const a = app(); a.className = RUN ? 'act' + RUN.act : 'act1';
  a.innerHTML = `<div class="scr help"><h2 class="center" style="margin:14px 0">Cách chơi</h2>
  <div class="panel helpg">
  <div>${icoImg('battle')}<p><b>Đánh bài = trả lời câu hỏi.</b> Mỗi lượt bạn có ${icoImg('bolt', 'in')} 3 năng lượng. Chạm một lá bài, trả lời đúng câu hỏi tiếng Anh thì lá bài mới có tác dụng. Sai thì lá bài bị trượt.</p></div>
  <div>${icoImg('bolt')}<p><b>Combo:</b> trả lời đúng liên tiếp thì sát thương tăng dần (tối đa ×2). Trả lời trong vài giây đầu được thưởng <b>⚡ NHANH</b>.</p></div>
  <div>${icoImg('elite')}<p><b>Xem ý định của quái</b> (biểu tượng trên đầu): kiếm = sắp đánh, khiên = phòng thủ, dấu hỏi = <b>KIỂM TRA MIỆNG</b> – trả lời đúng để phản đòn!</p></div>
  <div>${icoImg('shield')}<p><b>Khiên</b> chặn sát thương trong lượt đó. Hết lượt khiên biến mất.</p></div>
  <div>${icoImg('bolt')}<p><b>Kỹ năng riêng</b> (nút cạnh năng lượng): mỗi nhân vật có 1 kỹ năng, dùng được 1 lần mỗi trận. Giữ lâu một lá bài để xem chi tiết.</p></div>
  <div>${icoImg('event')}<p><b>Từ bí mật:</b> mỗi màn có một từ tiếng Anh bị giấu. Thắng trận sẽ mở thêm chữ. Chạm vào ô Từ bí mật trên bản đồ để đoán – đoán càng sớm thưởng càng lớn!</p></div>
  <div>${icoImg('event')}<p><b>Bản đồ:</b> chọn đường đi. Có trận đấu, tinh anh (khó nhưng có báu vật), cửa hàng, lửa trại, sự kiện bí ẩn và rương báu. Cuối mỗi màn là <b>TRÙM</b>.</p></div>
  <div>${icoImg('treasure')}<p><b>Báu vật</b> giúp bạn mạnh hơn suốt lượt chơi. <b>Thuốc</b> dùng 1 lần, chạm vào ô thuốc trên thanh trên cùng.</p></div>
  <div>${icoImg('heart')}<p><b>Sổ tay</b> ghi lại các từ bạn hay sai. Trò chơi sẽ hỏi lại những từ đó thường xuyên hơn để bạn nhớ lâu.</p></div>
  </div>
  <div class="panel helpg" style="margin-top:12px"><h3>Dành cho thầy cô</h3>
  <div>${icoImg('event')}<p><b>Chọn chủ đề:</b> vào <b>Cài đặt → Chủ đề câu hỏi</b> để chỉ bật các Unit / phần ngữ pháp lớp đã học. Mọi câu hỏi trong trò chơi đều lấy từ các chủ đề đang bật.</p></div>
  <div>${icoImg('elite')}<p><b>Thi đấu 2 đội:</b> chiếu lên màn hình lớn, chia lớp thành 2 đội. Đội trả lời sai thì đội kia được cướp điểm nếu nói đúng đáp án.</p></div>
  <div>${icoImg('boss')}<p><b>Thử thách hôm nay:</b> cả lớp chơi cùng một bản đồ trong ngày – so điểm xem ai cao nhất.</p></div>
  <div>${icoImg('heart')}<p><b>Sổ tay:</b> mỗi máy tự ghi các từ học sinh hay sai, trò chơi sẽ hỏi lại các từ đó nhiều hơn.</p></div>
  <div>${icoImg('shield')}<p><b>Chế độ Dễ:</b> không giới hạn thời gian và quái yếu hơn – hợp với bạn mới làm quen.</p></div></div>
  <p class="center muted small">Mẹo: phím 1–4 để chọn đáp án, phím 1–9 để đánh bài, E để kết thúc lượt, Enter để xác nhận. Bấm 🔊 để nghe phát âm.</p><div class="center" style="padding:10px"><button class="btn pri" id="hBack">${inGame ? 'Quay lại trò chơi' : '◀ Quay lại'}</button></div></div>`;
  $('#hBack').onclick = () => inGame && RUN ? refresh() : showTitle();
}
const GRAMMAR=BANK.grammar.map(g=>[g.t,g.rule.replace(/<[^>]+>/g,''),g.ex.map(x=>x[0])]);
function showGrammar() {
  const a = app(); a.className = 'act1'; a.style.backgroundImage = '';
  a.innerHTML = `<div class="scr book"><h2 class="center" style="margin:14px 0 4px">📘 Sổ tay ngữ pháp</h2><p class="center muted small">Chạm vào câu ví dụ để nghe đọc.</p><div class="gram">${GRAMMAR.map(([t, r, ex]) => `<details class="panel"><summary><b>${esc(t)}</b></summary><p>${esc(r)}</p><div class="gex">${ex.map(e => `<button class="gx" data-say="${esc(e)}">🔊 ${esc(e)}</button>`).join('')}</div></details>`).join('')}</div><div class="center" style="padding:16px"><button class="btn" id="gBack">◀ Quay lại</button></div></div>`;
  document.querySelectorAll('.gx').forEach(b => b.onclick = () => TTS.say(b.dataset.say, .85)); $('#gBack').onclick = showNotebook;
}
function showNotebook() {
  const a = app(); a.className = 'act1'; const items = Object.entries(MEM.data).filter(([k, d]) => d.w > 0 && d.info).sort((x, y) => y[1].w - x[1].w); const learned = Object.values(MEM.data).filter(d => d.s >= 2 && d.w === 0).length;
  a.innerHTML = `<div class="scr book"><h2 class="center" style="margin:14px 0 4px">📖 Sổ tay</h2><p class="center muted">Đã thuộc <b>${learned}</b> mục · Cần ôn <b>${items.length}</b> mục</p><div class="center" style="margin-bottom:10px"><button class="btn" id="bGram">📘 Sổ tay ngữ pháp</button></div>
  ${items.length ? `<div class="center"><button class="btn pri" id="bPrac">Ôn ngay ${Math.min(10, items.length)} câu</button></div><div class="panel notes">${items.slice(0, 80).map(([k, d]) => `<div class="note"><button class="spk" data-say="${esc(d.info.split(/ = | → /)[0])}">🔊</button><span>${esc(d.info)}</span><span class="wcount" title="Số lần sai">✗${d.w}</span></div>`).join('')}</div>` : '<div class="panel center"><p>Chưa có từ nào cần ôn. Chơi thêm để sổ tay tự ghi lại các câu bạn trả lời sai nhé!</p></div>'}
  <div class="center" style="padding:16px"><button class="btn" id="bBack">◀ Quay lại</button></div></div>`;
  document.querySelectorAll('[data-say]').forEach(b => b.onclick = () => TTS.say(b.dataset.say, .8));
  $('#bBack').onclick = showTitle; $('#bGram').onclick = showGrammar;
  if ($('#bPrac')) $('#bPrac').onclick = async () => { let got = 0; const n = Math.min(10, items.length); for (let i = 0; i < n; i++) { const r = await ask(reviewQuestion(), { title: `<span class="qk">Ôn tập ${i + 1}/${n}</span>`, noTimer: true }); if (r.ok) got++; } await infoBox(`<h3>Xong!</h3><p>Đúng ${got}/${n} câu.</p>`); showNotebook(); };
}
function showAch() { const a = app(); a.className = 'act1';
  a.innerHTML = `<div class="scr ach"><h2 class="center" style="margin:14px 0">🏆 Thành tựu (${Object.keys(META.ach).length}/${Object.keys(ACH).length})</h2><div class="achs">${Object.entries(ACH).map(([k, [n, d]]) => `<div class="achc ${META.ach[k] ? 'got' : ''}"><b>${META.ach[k] ? '🏆' : '🔒'} ${n}</b><span class="small muted">${d}</span></div>`).join('')}</div>${(META.hist || []).length ? `<h3 class="center" style="margin:18px 0 8px">Lịch sử chơi gần đây</h3><div class="panel hist">${META.hist.map(h => `<div class="hrow ${h.won ? 'won' : ''}"><span>${new Date(h.d).toLocaleDateString('vi-VN')}</span><span>${esc(CHARS[h.ch] ? CHARS[h.ch].n : h.ch)}</span><span>${h.daily ? 'Thử thách ngày' : h.mode === 'full' ? 'Hành trình' + (h.asc ? ' · cấp ' + h.asc : '') : 'Chơi nhanh'} · ${DIFF[h.diff] ? DIFF[h.diff].n : ''}</span><span>${h.won ? '🏆 Phá đảo' : h.act > 3 ? 'Thua ở trận chung kết' : 'Thua ở màn ' + h.act}</span><span>${h.acc}% đúng</span><b>${h.score}</b></div>`).join('')}</div>` : ''}
  <div class="center" style="padding:16px"><button class="btn" id="aBack">◀ Quay lại</button></div></div>`;
  $('#aBack').onclick = showTitle; }
function showPractice() {
  const a = app(); a.className = 'act2'; const kinds = Object.entries(QKIND_VI).filter(([k])=>!['easy','speak'].includes(k)).sort(([a],[b])=>a==='any'?-1:b==='any'?1:0);
  a.innerHTML = `<div class="scr practice"><h2 class="center" style="margin:14px 0 4px">📝 Luyện tập tự do</h2><p class="center muted">Không có quái, chỉ có câu hỏi. Chọn dạng bài và số câu.<br><span class="small">(Chủ đề lấy theo phần Cài đặt)</span></p>
  <div class="seg sm wrap">${kinds.map(([k, n]) => `<button data-k="${k}" class="${k === 'any' ? 'sel' : ''}"><b>${n}</b></button>`).join('')}</div>
  <div class="seg sm">${[10, 20, 30].map(n => `<button data-n="${n}" class="${n === 10 ? 'sel' : ''}"><b>${n} câu</b></button>`).join('')}</div>
  <div class="row" style="justify-content:center;padding:16px"><button class="btn" id="pBack">◀ Quay lại</button><button class="btn pri" id="pGo">Bắt đầu</button></div>
  <div class="panel testbox"><h3>🃏 Thẻ ghi nhớ</h3><p class="muted small">Lật thẻ để học từ mới: nhìn từ tiếng Anh, đoán nghĩa, lật xem đáp án. Ưu tiên các từ bạn hay sai.</p><button class="btn pri" id="fcGo">Học 15 thẻ</button></div>
  <div class="panel testbox"><h3>📝 Bài kiểm tra (chấm điểm thang 10)</h3><p class="muted small">20 câu ngẫu nhiên theo các chủ đề đang bật, không gợi ý. Làm xong sẽ có kết quả để sao chép gửi thầy cô.</p><div class="row"><input id="tName" class="tinput" placeholder="Họ và tên học sinh" maxlength="40"><button class="btn pri" id="tGo">Làm bài</button></div></div></div>`;
  $('#fcGo').onclick = () => { AU.init(); flashcards(); };
  $('#tGo').onclick = () => { const nm = $('#tName').value.trim(); if (!nm) { toast('Nhập họ tên trước nhé!'); $('#tName').focus(); return; } AU.init(); runTest(nm); };
  let k = 'any', n = 10;
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { k = b.dataset.k; document.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('sel', x === b)); });
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { n = +b.dataset.n; document.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('sel', x === b)); });
  $('#pBack').onclick = showTitle;
  $('#pGo').onclick = async () => { AU.init(); let got = 0, streak = 0, best = 0; for (let i = 0; i < n; i++) { let kk = k; if (kk === 'listen' && !(TTS.ok && SETTINGS.tts)) kk = 'vocab'; const r = await ask(genQuestion(kk, { act: 3 }), { title: `<span class="qk">Câu ${i + 1}/${n} · Đúng ${got}</span>`, noTimer: true }); if (r.ok) { got++; streak++; best = Math.max(best, streak); } else streak = 0; }
    const pct = Math.round(got / n * 100); await infoBox(`<h3>${pct >= 90 ? '🌟 Xuất sắc!' : pct >= 70 ? '👍 Tốt lắm!' : '💪 Cố lên!'}</h3><p>Đúng <b>${got}/${n}</b> câu (${pct}%) · Chuỗi đúng dài nhất: ${best}</p>`); showPractice(); };
}
function showReport() {
  const a = app(); a.className = 'act1'; a.style.backgroundImage = ''; const gs = META.gs || {};
  const rows = GROUPS.map(g => { const s = gs[g.id] || { c: 0, w: 0 }; const n = s.c + s.w; return { g, n, pct: n ? Math.round(s.c / n * 100) : null }; });
  const tot = rows.reduce((x, r) => x + r.n, 0); const weak = rows.filter(r => r.n >= 5).sort((x, y) => x.pct - y.pct).slice(0, 3);
  a.innerHTML = `<div class="scr report"><h2 class="center" style="margin:14px 0 4px">📊 Báo cáo học tập</h2><p class="center muted">Tổng ${tot} câu đã trả lời trên máy này · Đúng ${META.correct} · Sai ${META.wrong}</p>
  ${weak.length ? `<div class="panel weakbox"><b>Nên ôn thêm:</b> ${weak.map(r => `<button class="chipbtn" data-pg="${r.g.id}">${esc(r.g.name)} (${r.pct}%)</button>`).join(' ')}</div>` : '<div class="panel center muted">Chơi thêm vài trận để có báo cáo chi tiết theo từng bài.</div>'}
  <div class="panel bars">${rows.map(r => `<div class="bar"><div class="bl"><b>${esc(r.g.name)}</b><span class="small muted">${esc(r.g.note)}</span></div><div class="bt"><i style="width:${r.pct ?? 0}%;background:${r.pct == null ? '#555' : r.pct >= 80 ? 'var(--green)' : r.pct >= 60 ? 'var(--gold)' : 'var(--red)'}"></i></div><div class="bv">${r.pct == null ? '–' : r.pct + '%'}<span class="small muted"> ${r.n} câu</span></div><button class="btn sm" data-pg="${r.g.id}">Luyện</button></div>`).join('')}</div>
  <div class="center row" style="padding:16px;justify-content:center"><button class="btn" id="rpBack">◀ Quay lại</button><button class="btn" id="rpCopy">📋 Sao chép báo cáo</button></div></div>`;
  $('#rpCopy').onclick = async () => { const txt = `BÁO CÁO HỌC TẬP – Word Quest (${new Date().toLocaleDateString('vi-VN')})\nĐúng ${META.correct} · Sai ${META.wrong}\n` + rows.map(r => `- ${r.g.name}: ${r.pct == null ? 'chưa có dữ liệu' : r.pct + '% (' + r.n + ' câu)'}`).join('\n') + (weak.length ? `\nNên ôn thêm: ${weak.map(r => r.g.name).join(', ')}` : '');
    try { await navigator.clipboard.writeText(txt); toast('Đã sao chép! Dán vào Zalo/Messenger để gửi thầy cô hoặc phụ huynh.'); } catch (e) { modal(`<h3>Sao chép thủ công</h3><textarea class="copybox" readonly>${esc(txt)}</textarea><div class="center"><button class="btn pri" id="cbClose">Đóng</button></div>`); $('#cbClose').onclick = closeModal; } };
  document.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => practiceGroup(b.dataset.pg));
  $('#rpBack').onclick = showTitle;
}
async function practiceGroup(gid) { const saved = { ...SETTINGS.groups }; GROUPS.forEach(g => SETTINGS.groups[g.id] = g.id === gid); let got = 0; const n = 10;
  try { for (let i = 0; i < n; i++) { const q = genQuestion('any', { act: 3, topic: [gid], topicOnly: true }); const r = await ask(q, { title: `<span class="qk">${esc(GROUPS.find(g => g.id === gid).name)} · ${i + 1}/${n}</span>`, noTimer: true }); if (r.ok) got++; } }
  finally { SETTINGS.groups = saved; }
  await infoBox(`<h3>${got >= 9 ? '🌟 Xuất sắc!' : got >= 7 ? '👍 Tốt lắm!' : '💪 Cố lên!'}</h3><p>Đúng <b>${got}/${n}</b> câu.</p>`); showReport(); }
function toggleFull() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Trình duyệt không cho phép toàn màn hình ở đây.')); } catch (e) { toast('Không hỗ trợ toàn màn hình.'); } }
function showDex(tab = 'mon') {
  const a = app(); a.className = 'act3'; a.style.backgroundImage = ''; const seen = META.seen || {}, met = META.met || {};
  const tabs = `<div class="seg sm"><button data-t="mon" class="${tab === 'mon' ? 'sel' : ''}"><b>Quái vật</b></button><button data-t="card" class="${tab === 'card' ? 'sel' : ''}"><b>Lá bài</b></button><button data-t="rel" class="${tab === 'rel' ? 'sel' : ''}"><b>Báu vật</b></button></div>`;
  let body = '';
  if (tab === 'mon') { const ids = Object.keys(ENEMIES); body = `<p class="center muted">Đã gặp ${ids.filter(i => met[i]).length}/${ids.length} loại quái. Chạm để nghe câu nói của chúng!</p><div class="dex">${ids.map(id => { const e = ENEMIES[id], k = !!met[id]; return `<button class="dexc ${k ? '' : 'unk'} ${e.boss ? 'boss' : e.elite ? 'elite' : ''}" data-line="${k ? esc(e.line) : ''}">${sprImg(e.s, '', k ? (e.tint ? 'filter:' + e.tint : '') : 'filter:brightness(0) opacity(.5)')}<b>${k ? esc(e.n) : '???'}</b><span class="small muted">${k ? `“${esc(e.line)}”<br>Đã hạ: ${seen[id] || 0}` : 'Chưa gặp'}</span></button>`; }).join('')}</div>`; }
  else if (tab === 'card') body = `<div class="choices">${Object.keys(CARDS).map(id => cardHTML(id, 0)).join('')}</div>`;
  else body = `<div class="dexr">${Object.entries(RELICS).map(([id, r]) => `<div class="ritem"><span style="font-size:24px">${r.ic}</span><b>${esc(r.n)}</b><span class="muted small">${esc(r.d)}</span></div>`).join('')}</div>`;
  a.innerHTML = `<div class="scr dexscr"><h2 class="center" style="margin:14px 0 6px">📚 Bách khoa</h2>${tabs}${body}<div class="center" style="padding:16px"><button class="btn" id="dBack">◀ Quay lại</button></div></div>`;
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { AU.sfx('click'); showDex(b.dataset.t); });
  document.querySelectorAll('[data-line]').forEach(b => b.onclick = () => { const l = b.dataset.line; if (l) { AU.sfx('click'); if (/^[\x00-\x7F]+$/.test(l)) TTS.say(l, .9); } });
  $('#dBack').onclick = showTitle;
}
// ---------- TEAM BATTLE (lớp học) ----------
function flashcards() {
  let pool = VOCAB.filter(v => gOn(v.g)); if (!pool.length) pool = VOCAB.slice(); const deck = []; const used = new Set();
  while (deck.length < 15) { const remaining=pool.filter(v=>!used.has(v.en)); if(!remaining.length)break; const v=wpick(remaining,x=>'v:'+x.en);used.add(v.en);deck.push(v); }
  let i = 0, known = 0; const a = app();
  const show = (flipped) => { const v = deck[i]; const p = visualWord(v) ? PIC_WORDS[v.en] : null;
    a.innerHTML = `<div class="scr center fcscr"><p class="muted">Thẻ ${i + 1}/${deck.length} · Đã thuộc ${known}</p><button class="fcard ${flipped ? 'flip' : ''}" id="fc"><div class="fface front">${p ? picTag(p, 'flash-art') : ''}<b>${esc(v.en)}</b><span class="small muted">Chạm để lật</span></div><div class="fface back"><b>${esc(v.vi)}</b><span>${esc(v.en)}</span></div></button>
    <div class="row" style="justify-content:center;margin-top:14px">${flipped ? `<button class="btn red" id="fcNo">😅 Chưa thuộc</button><button class="btn green" id="fcYes">😎 Đã thuộc</button>` : `<button class="btn" id="fcSay">🔊 Nghe</button><button class="btn pri" id="fcFlip">Lật thẻ</button>`}</div><button class="btn" id="fcQuit" style="margin-top:16px">Dừng lại</button></div>`;
    if (!flipped) setTimeout(() => TTS.say(v.en, .8), 150);
    const flip = () => { AU.sfx('card'); $('#fc').classList.add('flip'); setTimeout(() => show(true), 420); }; $('#fc').onclick = flipped ? () => TTS.say(v.en, .8) : flip; if ($('#fcFlip')) $('#fcFlip').onclick = flip; if ($('#fcSay')) $('#fcSay').onclick = () => TTS.say(v.en, .8);
    const next = ok => { MEM.rec('v:' + v.en, ok, `${v.en} = ${v.vi}`); if (ok) known++; AU.sfx(ok ? 'coin' : 'click'); i++; if (i < deck.length) show(false); else infoBox(`<h3>Xong ${deck.length} thẻ!</h3><p>Đã thuộc <b>${known}/${deck.length}</b>. Các từ chưa thuộc sẽ được hỏi lại nhiều hơn trong trò chơi.</p>`).then(showPractice); };
    if ($('#fcYes')) { $('#fcYes').onclick = () => next(true); $('#fcNo').onclick = () => next(false); }
    $('#fcQuit').onclick = showPractice; };
  show(false);
}
async function runTest(name) { const N = 20, wrongs = []; let got = 0; const t0 = Date.now();
  for (let i = 0; i < N; i++) { const kind = pick(['vocab', 'vocab', 'grammar', 'grammar', 'qa', 'translate', 'order', 'listen', 'spell', 'time', 'error', 'match']); let kk = kind; if (kk === 'listen' && !(TTS.ok && SETTINGS.tts)) kk = 'vocab';
    const q = genQuestion(kk, { act: 3 }); const r = await ask(q, { title: `<span class="qk">Kiểm tra · câu ${i + 1}/${N}</span>`, noFast: true, sayAfter: false }); if (r.ok) got++; else wrongs.push(q.info || `${q.text || q.prompt} → ${q.answer}`); }
  const score = Math.round(got / N * 100) / 10; const mins = Math.max(1, Math.round((Date.now() - t0) / 60000)); const day = new Date().toLocaleString('vi-VN');
  const txt = `KẾT QUẢ KIỂM TRA – Word Quest Tiếng Anh 3\nHọ tên: ${name}\nThời gian: ${day} (${mins} phút)\nĐiểm: ${score}/10 (${got}/${N} câu đúng)` + (wrongs.length ? `\nCâu sai:\n- ` + wrongs.join('\n- ') : '');
  META.tests = [{ name, score, d: Date.now() }].concat(META.tests || []).slice(0, 20); saveMeta(); AU.sfx(score >= 5 ? 'win' : 'lose');
  const a = app(); a.innerHTML = `<div class="scr center gover"><h1 class="pxf ${score >= 5 ? 'win' : 'lose'}">${score}/10</h1><p style="font-size:20px">${esc(name)} · ${got}/${N} câu đúng</p><p>${score >= 9 ? '🌟 Xuất sắc!' : score >= 7 ? '👍 Khá giỏi!' : score >= 5 ? '🙂 Đạt yêu cầu' : '💪 Cần ôn thêm'}</p><textarea class="copybox" readonly id="tRes">${esc(txt)}</textarea><div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="tHome">Màn hình chính</button><button class="btn pri" id="tCopy">📋 Sao chép kết quả</button></div></div>`;
  $('#tHome').onclick = showTitle; $('#tCopy').onclick = async () => { try { await navigator.clipboard.writeText(txt); toast('Đã sao chép! Dán vào Zalo/Messenger để gửi thầy cô.'); } catch (e) { const t = $('#tRes'); t.select(); toast('Hãy bôi đen và sao chép thủ công.'); } }; }
function showTeamSetup() {
  const a = app(); a.className = 'act2'; a.style.backgroundImage = ''; const st = { A: 'Đội Đỏ', B: 'Đội Xanh', n: 10, k: 'any', t: true };
  const kinds = Object.entries(QKIND_VI).filter(([k])=>!['easy','speak'].includes(k)).sort(([a],[b])=>a==='any'?-1:b==='any'?1:0);
  a.innerHTML = `<div class="scr practice"><h2 class="center" style="margin:14px 0 4px">👥 Thi đấu 2 đội</h2><p class="center muted">Dành cho cả lớp (chiếu lên màn hình). Hai đội lần lượt trả lời. Đúng +1 điểm, nhanh +1 điểm thưởng. Đội sai thì đội kia được quyền cướp điểm!</p>
  <div class="teamin"><label><span class="tdot red"></span><input id="tA" value="${st.A}" maxlength="20"></label><label><span class="tdot blue"></span><input id="tB" value="${st.B}" maxlength="20"></label></div>
  <h3 class="center">Dạng câu hỏi</h3><div class="seg sm wrap">${kinds.map(([k, n]) => `<button data-k="${k}" class="${k === 'any' ? 'sel' : ''}"><b>${n}</b></button>`).join('')}</div>
  <h3 class="center">Số lượt mỗi đội</h3><div class="seg sm">${[5, 10, 15].map(n => `<button data-n="${n}" class="${n === 10 ? 'sel' : ''}"><b>${n} lượt</b></button>`).join('')}</div>
  <div class="row" style="justify-content:center;padding:16px"><button class="btn" id="pBack">◀ Quay lại</button><button class="btn pri" id="pGo">Bắt đầu thi đấu!</button></div></div>`;
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { st.k = b.dataset.k; document.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('sel', x === b)); });
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { st.n = +b.dataset.n; document.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('sel', x === b)); });
  $('#pBack').onclick = showTitle; $('#pGo').onclick = () => { st.A = $('#tA').value.trim() || 'Đội Đỏ'; st.B = $('#tB').value.trim() || 'Đội Xanh'; AU.init(); AU.play('boss'); runTeam(st); };
}
async function runTeam(st) {
  const sc = [0, 0], names = [st.A, st.B], cls = ['red', 'blue'];
  const board = (turn) => `<div class="tboard"><div class="tb red ${turn === 0 ? 'on' : ''}"><b>${esc(names[0])}</b><span class="pxf">${sc[0]}</span></div><div class="tb blue ${turn === 1 ? 'on' : ''}"><b>${esc(names[1])}</b><span class="pxf">${sc[1]}</span></div></div>`;
  const a = app();
  for (let r = 0; r < st.n * 2; r++) { const t = r % 2; a.innerHTML = `<div class="scr center teamscr">${board(t)}<p class="muted">Lượt ${Math.floor(r / 2) + 1}/${st.n}</p></div>`;
    let kk = st.k; if (kk === 'listen' && !(TTS.ok && SETTINGS.tts)) kk = 'vocab';
    const q = genQuestion(kk, { act: 3 });
    const res = await ask(q, { title: `<span class="qk team ${cls[t]}">Lượt của ${esc(names[t])}</span><span class="qcombo">${esc(names[0])} ${sc[0]} – ${sc[1]} ${esc(names[1])}</span>` });
    if (res.ok) { sc[t] += 1 + (res.fast ? 1 : 0); }
    else { const steal = await confirmBox(`<b>${esc(names[1 - t])}</b> có muốn cướp điểm không? (trả lời đúng câu đã giải thích ở trên = +1)`, 'Đội mình nói đúng rồi!', 'Bỏ qua'); if (steal) { sc[1 - t] += 1; AU.sfx('coin'); } }
  }
  AU.stop(); AU.sfx('win'); const w = sc[0] === sc[1] ? -1 : sc[0] > sc[1] ? 0 : 1;
  a.innerHTML = `<div class="scr center teamscr">${board(-1)}<h1 class="vnh win">${w < 0 ? 'HÒA!' : 'CHIẾN THẮNG!'}</h1><p style="font-size:22px">${w < 0 ? 'Hai đội ngang tài ngang sức!' : `🏆 <b>${esc(names[w])}</b> thắng với ${sc[w]} điểm!`}</p><div class="introspr">${sprImg('buffalo', 'big bob')}${sprImg('teacher', 'big bob2')}${sprImg('chick', 'big bob')}</div><div class="row" style="justify-content:center"><button class="btn" id="tmHome">Màn hình chính</button><button class="btn pri" id="tmAgain">Đấu lại</button></div></div>`;
  for (let i = 0; i < 5; i++) setTimeout(() => burst(document.querySelector('.win'), ['#ffd23f', '#e2435b', '#4aa3ff', '#5fd38a'][i % 4], 24), i * 250);
  $('#tmHome').onclick = showTitle; $('#tmAgain').onclick = () => { AU.play('boss'); runTeam(st); };
}
function welcome() { if (META.welcomed) return; META.welcomed = 1; saveMeta();
  infoBox(`<div class="center">${sprImg('hero', 'big bob')}<h3>Chào mừng đến Word Quest! 👋</h3></div><div class="tut"><p><b>Học sinh:</b> bấm <b>⚔ Chơi mới</b>, chọn nhân vật và lên đường. Mỗi lá bài là một câu hỏi tiếng Anh – trả lời đúng để đánh quái!</p></div><div class="tut"><p><b>Thầy cô:</b> vào <b>⚙ Cài đặt</b> để chọn Unit đã học hoặc thêm từ vựng riêng của lớp. <b>👥 Thi đấu 2 đội</b> để chơi cả lớp trên máy chiếu, <b>📝 Luyện tập → Bài kiểm tra</b> để chấm điểm, <b>📊 Báo cáo</b> để xem phần nào cần ôn.</p></div><p class="small muted center">Xem lại bất cứ lúc nào ở ❓ Cách chơi.</p>`, 'Bắt đầu thôi!'); }
// ---------- BOOT ----------
function onDictReady() { const p = document.querySelector('.practice'); if (p && !p.querySelector('[data-k="speak"]')) { if (document.querySelector('#tName')) showPractice(); } }
function applyBig() { document.documentElement.classList.toggle('big', !!SETTINGS.big); }
applyBig();
setTimeout(() => { if (!RUN && document.querySelector('.title') && !window.__fast) welcome(); }, 700);
window.addEventListener('error', e => { console.error('ERR', e.message); });
document.addEventListener('pointerdown', () => AU.init(), { once: true });
showTitle();
addEventListener('pagehide',()=>{try{AU.stop();speechSynthesis.cancel()}catch(e){}});
// test hooks
window.__wq = { __start: ids => startCombat(ids, 'battle'), SETTINGS, EVENTS, __scr: { showShop, showRest, showEvent, showTreasure, showReward, gameOver, showDeck, bossIntro, showNotebook, showAch, showSettings, showHelp, showNewGame }, __ask: (q, o) => ask(q, o || {}), get BUSY() { return BUSY; }, get ASKING() { return ASKING; }, genQuestion, valid, adapted, GEN, VOCAB, SENTENCES, QAS, ERRORS, newRun, get RUN() { return RUN; }, get CB() { return CB; }, playCard, endTurn, enterNode, reachable, showMap, CARDS, ENEMIES };

}
