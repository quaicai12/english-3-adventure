(function(){
'use strict';
var B=window.G3BANK, app=document.getElementById('app'), quest=document.body.dataset.mode==='quest', A='assets/quest/', state=null, hero='hero', action='attack', config={unit:'all',kind:'all',n:'20',extra:true,hint:true}, params=new URLSearchParams(location.search);
if(+params.get('unit')>=1&&+params.get('unit')<=20)config.unit=params.get('unit');
function addReview(B){
 const Q=[], add=(unit,kind,prompt,options,hint,passage,say)=>Q.push({id:'hk1-v1-'+Q.length,unit,kind,prompt,options,answer:options[0],hint,context:passage?{type:'text',text:passage}:null,say:say||null,extra:false,term1:true});
 const rows=[
 ["Good morning, Kim!","Good morning, Tom!","Good night, Tom!","I'm eight.","Buổi sáng dùng Good morning.","How ___ you today?","are","am","is","You đi với are."],
 ["How old are you, Ben?","I'm nine.","I'm Ben.","It's Ben.","How old hỏi tuổi.","What is ___ name, Lucy?","your","you","I","Trước name dùng từ chỉ sở hữu."],
 ["Is that Nam over there?","Yes, it is.","Yes, I am.","Yes, they are.","Trả lời Is that…? bằng it is.","This ___ my friend, Hoa.","is","are","am","This chỉ một người."],
 ["What are these? (hai bàn tay)","They're hands.","It's a hand.","They're feet.","Hai bàn tay dùng hands.","Touch ___ nose, Leo.","your","you","yours","Your nose là mũi của em."],
 ["What's your hobby, Lily?","I like drawing.","I'm fine.","She's eight.","Hỏi sở thích của chính người nghe.","I like ___ pictures.","drawing","draws","am drawing","Sau like có thể dùng động từ thêm -ing."],
 ["Let's go to the gym!","OK, let's go!","Yes, it is.","I'm in class 3B.","Let's dùng để rủ bạn.","Is this ___ art room?","an","a","are","Art bắt đầu bằng âm nguyên âm."],
 ["May I come in? (đồng ý)","Yes, you can.","No, you can't.","Yes, I do.","Cho phép bạn làm gì dùng Yes, you can.","May I ___ my book?","open","opens","opening","Sau May I dùng động từ nguyên mẫu."],
 ["Do you have a pencil case?","Yes, I do.","Yes, it is.","Yes, I am.","Do you…? đi với Yes, I do.","Linh ___ two new pens.","has","have","having","Tên một người đi với has."],
 ["What colour are your rulers?","They're green.","It's green.","Two rulers.","Rulers là số nhiều.","What colour ___ your bag?","is","are","am","Một chiếc cặp dùng is."],
 ["What do you do at break time?","I play chess.","It's a chess set.","It's ten o'clock.","What do you do hỏi hoạt động.","We ___ word puzzles at break time.","do","play","are","Dùng do với word puzzles."]
 ];
 rows.forEach((r,i)=>{add(i+1,'Hội thoại',r[0],r.slice(1,4),r[4]);add(i+1,'Điền từ',r[5],r.slice(6,9),r[9])});
 const groups=[
 ['lời chào khi gặp nhau','hello','hi','good morning','good afternoon'],
 ['số đếm','three','five','seven','eight','nine','ten'],
 ['từ chỉ người','teacher','friend','pupil','boy','girl','classmate'],
 ['bộ phận cơ thể','eye','ear','nose','hand','mouth','head','leg','arm'],
 ['sở thích dạng -ing','dancing','swimming','painting','singing','cooking','running','drawing','walking'],
 ['địa điểm ở trường','gym','library','playground','computer room','music room','art room','classroom'],
 ['mệnh lệnh','stand up','sit down','come in','go out','be quiet','raise your hand'],
 ['đồ dùng học tập','pen','pencil','ruler','eraser','notebook','school bag','pencil case','book'],
 ['màu sắc','red','blue','pink','black','brown','yellow','orange','green','white'],
 ['trò chơi và môn thể thao','chess','football','basketball','badminton','table tennis','volleyball']
 ];
 groups.forEach(([label,...a],i)=>a.forEach((w,j)=>{
 const at=n=>a[(j+n)%a.length],other=groups[(i+3+j%5)%10][1+j%4];
 add(i+1,'Khác nhóm','Từ hoặc cụm nào khác nhóm?', [other,w,at(1),at(2)],'Ba lựa chọn còn lại đều thuộc nhóm '+label+'.');
 let pos=w.search(/[aeiou]/i);if(pos<0)pos=1;
 const c=w[pos], letters=[c,...Array.from('aeiou').filter(x=>x!==c).slice(0,3)];
 add(i+1,'Chính tả','Điền một chữ cái · '+((B.units[i].words.find(x=>x.w===w)||{}).vi||label)+': '+w.slice(0,pos)+'_'+w.slice(pos+1),letters,'Cách viết đúng là '+w+'.');
 }));
 const names=['Ben','Lucy','Jack','Mary','Tom','Anna','Sam','Kim'];
 const ages=['eight','nine','seven','ten','six','five','four','three'];
 const cycle=(a,i)=>[0,1,2,3].map(k=>a[(i+k)%a.length]);
 names.forEach((n,i)=>{
 const f=names[(i+1)%8],g=names[(i+2)%8],age=cycle(ages,i),col=cycle(groups[8].slice(1),i),obj=cycle(groups[7].slice(1),i),sport=cycle(groups[9].slice(1),i),h=cycle(groups[4].slice(1),i),room=cycle(groups[5].slice(1),i),body=cycle(groups[3].slice(1),i);
 const read=(u,p,a,t,why)=>add(u,'Đọc đoạn văn',p,a,why,t);
 const hear=(u,p,a,t)=>add(u,'Nghe hiểu',p,a,'Em vừa nghe “'+t+'”',null,t);
 let t="Hi! I'm "+n+". I'm "+age[0]+". My friend "+f+" is "+age[1]+". We like "+h[0]+".";
 read(2,'How old is '+f+'?',age.slice(1),t,'Tìm số tuổi ngay sau tên '+f+'.');
 read(5,'What do both friends like?',h,t,'We like nói về sở thích chung của hai bạn.');
 hear(3,'Ai là bạn mới của '+n+'?',[g,n,f],"Hello, I'm "+n+". This is "+f+". That's my new friend "+g+".");
 hear(2,'Bạn '+n+' bao nhiêu tuổi?',age,"My name is "+n+". I'm "+age[0]+" years old.");
 hear(4,'Bộ phận nào được nhắc đến trước?',body,'Touch your '+body[0]+'. Now touch your '+body[1]+'.');
 hear(7,'Bạn nào được yêu cầu đứng lên?',[f,n,g],n+', sit down, please. '+f+', stand up. '+g+', come in.');
 hear(6,'Các bạn rủ nhau đến đâu?',room,n+', this is the '+room[1]+". Let's go to the "+room[0]+'.');
 t=n+' has a '+col[0]+' '+obj[0]+' and a '+col[1]+' '+obj[1]+'. '+f+' has a '+col[2]+' '+obj[2]+'.';
 t=t.replace(/ a orange/g,' an orange');
 read(8,'Which thing belongs to '+f+'?',obj.slice(2).concat(obj[0]),t,'Đọc câu có tên '+f+'.');
 read(9,'What colour is the '+obj[0]+'?',col,t,'Tìm từ chỉ màu ngay trước '+obj[0]+'.');
 hear(9,'Nghe và chọn màu của '+obj[1]+'.',col.slice(1),t);
 t='At break time, '+n+' and '+g+' play '+sport[0]+'. '+f+' plays '+sport[1]+'. They all like '+h[2]+'.';
 read(10,'What does '+g+' play?',sport,t,'Hai bạn ở câu đầu cùng chơi một môn.');
 add(10,'Đúng hay sai',f+' plays '+(i%2?sport[1]:sport[0])+' at break time.',i%2?['True','False']:['False','True'],f+' chơi '+sport[1]+'.',t);
 hear(5,'Sở thích của '+f+' là gì?',h.slice(1),n+' likes '+h[0]+', but '+f+' likes '+h[1]+'.');
 });
 const phrases=[
 ['Good morning, Miss Lan.','Nice to meet you.','See you later, Nam.'],
 ['How old are you?','What is your name?','My name is Tony.'],
 ['That is my teacher.','Is this your friend?','This is my classmate.'],
 ['Touch your left ear.','Open your mouth, please.','This is my nose.'],
 ['I like drawing pictures.','What is your hobby?','My hobby is swimming.'],
 ['Is this our playground?',"Let's go to the library.",'That is our classroom.'],
 ['May I go out?','Please close your book.','Put your hand down.'],
 ['I have two notebooks.','Do you have a ruler?','This is my pencil case.'],
 ['What colour are they?','My school bag is red.','These pens are blue.'],
 ['I play table tennis.','We chat with friends.','I do word puzzles.']
 ];
 phrases.forEach((a,i)=>a.forEach(s=>{
 const words=s.slice(0,-1).split(' '),rev=words.slice().reverse(),mix=words.slice();
 [mix[1],mix[2]]=[mix[2],mix[1]];
 add(i+1,'Chọn thứ tự đúng','Sắp xếp: '+words.slice(2).concat(words.slice(0,2)).join(' / '),[s,mix.join(' ')+s.slice(-1),rev.join(' ')+s.slice(-1)],'Đọc theo cụm: '+words.slice(0,2).join(' ')+' / '+words.slice(2).join(' ')+s.slice(-1));
 }));
 Q.forEach(q=>{B.questions.push(q);B.summary.unit[q.unit]++;B.summary.types[q.kind]=(B.summary.types[q.kind]||0)+1});
 B.summary.total=B.questions.length;
}
addReview(B);
if(params.get('term')==='1')config.unit='review';
var heroes=[['hero','Kiếm sĩ'],['runner','Ninja'],['monitor','Robot'],['teacher','Pháp sư']], monsters=['robot','alien','ghost','gorilla','shark','lava','meteor','blackhole'];
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}
function shuffle(x){x=x.slice();for(var i=x.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),v=x[i];x[i]=x[j];x[j]=v}return x}
function getStats(){try{return JSON.parse(localStorage.getItem('g3-adventure-progress')||'{}')}catch(e){return {}}}
function save(q,ok){try{var p=getStats();p[q.id]={ok:(p[q.id]?p[q.id].ok:0)+(ok?1:0),wrong:(p[q.id]?p[q.id].wrong:0)+(ok?0:1)};localStorage.setItem('g3-adventure-progress',JSON.stringify(p))}catch(e){}}
var audioEl=new Audio(),pack=null,index=null,blobURL=null, speechTimer=null;
if(window.fetch)Promise.all([fetch('audio.json').then(function(r){if(!r.ok)throw Error();return r.json()}),fetch('audio.mp3').then(function(r){if(!r.ok)throw Error();return r.arrayBuffer()})]).then(function(p){index=p[0];pack=p[1]}).catch(function(){});
function hash(t){t=String(t||'').replace(/[↗↘]/g,'').replace(/\s*\([^)]*[^\x00-\x7f][^)]*\)/g,'').replace(/_+/g,', ,').replace(/\s+/g,' ').trim();var h=0x811c9dc5;for(var c of t){h^=c.codePointAt(0);h=Math.imul(h,0x01000193)>>>0}return ('0000000'+h.toString(16)).slice(-8)}
function speech(t,fail){try{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)throw Error();window.speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t);u.lang='en-US';u.rate=.82;u.onerror=fail;window.speechSynthesis.speak(u)}catch(e){fail()}}
function say(t,fail){fail=fail||function(){alert('Thiết bị chưa hỗ trợ phát âm. Hãy thử mở bằng Safari hoặc Chrome.')};try{audioEl.pause();if(window.speechSynthesis)window.speechSynthesis.cancel();var a=index&&index[hash(t)];if(a&&pack){if(blobURL)URL.revokeObjectURL(blobURL);blobURL=URL.createObjectURL(new Blob([pack.slice(a[0],a[0]+a[1])],{type:'audio/mpeg'}));audioEl.src=blobURL;var p=audioEl.play();if(p&&p.catch)p.catch(function(){speech(t,fail)});return}}catch(e){}speech(t,fail)}
function opts(arr,val){return arr.map(function(a){return '<option value="'+esc(a[0])+'" '+(String(a[0])===String(val)?'selected':'')+'>'+esc(a[1])+'</option>'}).join('')}
function eligible(){var stats=getStats();return B.questions.filter(function(q){return (config.unit==='all'||(config.unit==='review'&&q.term1)||(config.unit==='hk1'&&q.unit<=10)||q.unit===+config.unit)&&(config.kind==='all'||config.kind==='mistakes'&&stats[q.id]&&stats[q.id].wrong>0||q.kind===config.kind)&&(config.extra||!q.extra)})}
function update(){config.unit=document.getElementById('unit').value;config.kind=document.getElementById('kind').value;config.n=document.getElementById('length').value;config.extra=document.getElementById('extra').checked;config.hint=document.getElementById('hint').checked;var sources=document.getElementById('references');if(sources)sources.hidden=false;var total=eligible().length;document.getElementById('available').textContent=total.toLocaleString('vi-VN')+' câu phù hợp';document.getElementById('start').disabled=total===0}
function setup(){app.className='';state=null;var kinds=[['all','Tất cả dạng bài'],['mistakes','Ôn câu từng làm sai']].concat(Object.keys(B.summary.types).map(function(k){return [k,k]}));app.innerHTML='<section class="setup"><p class="eyebrow">'+(quest?'CUỘC CHIẾN TỪ VỰNG':'HỌC & ÔN TẬP')+'</p><h1>'+(quest?'Chọn anh hùng của bạn':'Luyện tập mở rộng')+'</h1><p>'+B.summary.total.toLocaleString('vi-VN')+' câu hỏi · '+B.summary.uniqueVocab+' từ và cụm từ · 20 Units. '+(quest?'Trả lời đúng để tấn công, phòng thủ và hồi máu.':'Chọn bài và dạng câu hỏi, mỗi lượt được xáo trộn.')+'</p>'+(quest?'<div class="heroes">'+heroes.map(function(h){return '<button class="hero-choice '+(h[0]===hero?'selected':'')+'" data-hero="'+h[0]+'"><img src="'+A+'action/'+h[0]+'-idle-a.png" alt="">'+h[1]+'</button>'}).join('')+'</div>':'')+'<div class="setup-grid"><label class="field">Bài học<select id="unit">'+opts([['all','Tất cả 20 Units'],['review','Ôn học kỳ I · 290 câu mới'],['hk1','Học kỳ I · Tất cả Unit 1–10']].concat(B.units.map(function(u){return [u.n,'Unit '+u.n+' · '+u.name]})),config.unit)+'</select></label><label class="field">Dạng bài<select id="kind">'+opts(kinds,config.kind)+'</select></label><label class="field">Số câu mỗi lượt<select id="length">'+opts([['10','10 câu'],['20','20 câu'],['40','40 câu'],['80','80 câu']],config.n)+'</select></label><div class="field">Ngân hàng<span id="available" class="muted"></span></div></div><label class="check"><input id="extra" type="checkbox" '+(config.extra?'checked':'')+'> Bao gồm từ vựng và ngữ pháp mở rộng của thầy Phong</label><label class="check"><input id="hint" type="checkbox" '+(config.hint?'checked':'')+'> Giải thích và gợi ý ngay khi trả lời sai</label><div class="actions"><button id="start" class="primary">'+(quest?'⚔ Bắt đầu trận':'Bắt đầu luyện')+'</button><button id="learn" class="secondary">Xem từ vựng & mẫu câu</button></div></section>';['unit','kind','length','extra','hint'].forEach(function(id){document.getElementById(id).onchange=update});Array.prototype.forEach.call(app.querySelectorAll('[data-hero]'),function(b){b.onclick=function(){hero=b.dataset.hero;Array.prototype.forEach.call(app.querySelectorAll('[data-hero]'),function(x){x.classList.toggle('selected',x===b)})}});document.getElementById('start').onclick=start;document.getElementById('learn').onclick=learn;update()}
function learn(){app.className='';var units=B.units.filter(function(u){return config.unit==='all'||(['review','hk1'].includes(config.unit)&&u.n<=10)||u.n===+config.unit});app.innerHTML='<section class="setup"><button class="secondary" id="back">← Quay lại</button><h1>Từ vựng & mẫu câu</h1>'+units.map(function(u){return '<h2>Unit '+u.n+' · '+esc(u.name)+'</h2><div class="grammar-note">'+u.key.map(esc).join('<br>')+'</div><div class="word-list">'+u.words.filter(function(w){return config.extra||!w.extra}).map(function(w){return '<div class="word-tile"><button data-say="'+esc(w.w)+'" aria-label="Nghe">🔊</button><b>'+esc(w.w)+'</b><small>'+esc(w.vi)+'</small></div>'}).join('')+'</div>'}).join('')+'</section>';document.getElementById('back').onclick=setup;Array.prototype.forEach.call(app.querySelectorAll('[data-say]'),function(b){b.onclick=function(){say(b.dataset.say)}})}
function start(){var sources=document.getElementById("references");if(sources)sources.hidden=true;var pool=eligible(), groups={};pool.forEach(function(q){(groups[q.unit+'|'+q.kind]||(groups[q.unit+'|'+q.kind]=[])).push(q)});var buckets=shuffle(Object.keys(groups)).map(function(k){return shuffle(groups[k])}), qs=[], n=Math.min(pool.length,+config.n);while(qs.length<n){for(var i=0;i<buckets.length&&qs.length<n;i++)if(buckets[i].length)qs.push(buckets[i].pop())}state={questions:shuffle(qs),i:0,correct:0,wrong:0,hp:100,enemy:100,wave:0,xp:0,locked:false,missed:[],choices:null};action='attack';render()}
function photo(w){var m=B.art[w];if(!m)return '';if(m[0]==='color')return '<span class="swatch" style="background:'+m[1]+'"></span>';return '<span class="photo" role="img" aria-label="Hình minh họa" style="background-image:url(\''+A+'questions/'+m[0]+'.jpg\');background-position:'+((m[1]%4)*100/3)+'% '+(Math.floor(m[1]/4)*100/3)+'%"></span>'}
function context(c){if(!c)return '';var body='';if(c.type==='art')body=photo(c.word);if(c.type==='count'){for(var i=0;i<c.n;i++)body+=photo(c.word)}if(c.type==='number'||c.type==='letter')body='<span class="big-glyph">'+esc(c.n==null?c.letter:c.n)+'</span>';if(c.type==='text')body='<div class="passage">'+esc(c.text)+'</div>';if(c.type==='clock'){body='<div class="clock" role="img" aria-label="Đồng hồ">';for(var j=1;j<=12;j++)body+='<span style="left:'+(50+40*Math.sin(j*Math.PI/6))+'%;top:'+(50-40*Math.cos(j*Math.PI/6))+'%">'+j+'</span>';body+='<i class="hand" style="height:32%;transform:translateX(-50%) rotate('+(c.h*30+c.m/2)+'deg)"></i><i class="hand" style="height:40%;width:3px;transform:translateX(-50%) rotate('+(c.m*6)+'deg)"></i></div>'}return '<div class="context '+(c.type==='count'?'count':'')+'">'+body+'</div>'}
function arena(){var s=state,m=monsters[s.wave%monsters.length];return '<div class="arena" id="arena"><div class="fighter" id="player"><span class="fighter-name">'+heroes.find(function(h){return h[0]===hero})[1]+' · '+s.hp+' HP</span><div class="meter"><i id="hp" style="width:'+s.hp+'%"></i></div><img id="sprite" src="'+A+'action/'+hero+'-idle-a.png" alt=""></div><div class="fighter enemy" id="enemy"><span class="fighter-name">Quái '+(s.wave+1)+' · '+s.enemy+' HP</span><div class="meter"><i id="ehp" style="width:'+s.enemy+'%"></i></div><img src="'+A+m+'.png" alt=""></div></div><div class="cards">'+[['attack','Tấn công','punch'],['guard','Phòng thủ','guard'],['heal','Hồi máu','star']].map(function(x){return '<button class="card-btn '+(action===x[0]?'selected':'')+'" data-action="'+x[0]+'"><img src="'+A+'card-'+x[2]+'.png" alt="">'+x[1]+'</button>'}).join('')+'</div>'}
var idle=null;function clearIdle(){if(idle)clearInterval(idle);idle=null}
function render(){app.className=quest?'battle-layout':'';clearIdle();var s=state;if(s.i>=s.questions.length||s.hp<=0){finish();return}var q=s.questions[s.i];s.locked=false;s.choices=shuffle(q.options);app.innerHTML='<div class="battle-top"><button id="quit" class="secondary">← Thoát</button><span>Unit '+q.unit+' · '+(s.i+1)+' / '+s.questions.length+'</span><span>⭐ '+s.correct+' đúng'+(quest?' · XP '+s.xp:'')+'</span></div>'+(quest?arena():'')+'<section class="question"><div class="question-header"><span class="kind">'+esc(q.kind)+'</span><span class="qnumber">'+(q.extra?'Mở rộng':'Cơ bản')+'</span></div><div class="prompt">'+esc(q.prompt)+'</div>'+context(q.context)+(q.say?'<div class="context"><button class="listen" id="listen">🔊 Nghe</button><button class="secondary" id="audio-skip">Bỏ qua nếu không nghe được</button></div><div class="audio-msg" id="audio-msg" role="status"></div>':'')+'<div class="choices">'+s.choices.map(function(x,i){return '<button class="choice" data-index="'+i+'"><span class="letter">'+(i+1)+'</span><span>'+esc(x)+'</span></button>'}).join('')+'</div><div id="feedback" role="status" aria-live="polite"></div></section>';
document.getElementById('quit').onclick=function(){if(confirm('Thoát lượt này? Tiến độ các câu đã trả lời vẫn được giữ.')){clearIdle();setup()}};
if(q.say)document.getElementById('audio-skip').onclick=function(){if(!s.locked){s.i++;render()}};if(q.say)document.getElementById('listen').onclick=function(){document.getElementById('audio-msg').textContent='';say(q.say,function(){var t=document.getElementById('audio-msg');if(t)t.textContent='Không phát được âm thanh. Em có thể bỏ qua câu này.';var f=document.getElementById('feedback');if(f&&!s.locked)f.innerHTML='<button class="primary" id="skip">Bỏ qua</button>',document.getElementById('skip').onclick=function(){s.i++;render()}})};
Array.prototype.forEach.call(app.querySelectorAll('[data-index]'),function(b){b.onclick=function(){answer(+b.dataset.index)}});
if(quest){Array.prototype.forEach.call(app.querySelectorAll('[data-action]'),function(b){b.onclick=function(){if(s.locked)return;action=b.dataset.action;Array.prototype.forEach.call(app.querySelectorAll('[data-action]'),function(x){x.classList.toggle('selected',x===b)})}});var frames=['idle-a','idle-b','blink','idle-a'], f=0;idle=setInterval(function(){var sprite=document.getElementById('sprite');if(sprite&&!s.locked)sprite.src=A+'action/'+hero+'-'+frames[(++f)%frames.length]+'.png'},550)}
}
function animate(ok){var sprite=document.getElementById('sprite'),a=document.getElementById('arena'),enemy=document.getElementById('enemy');if(!sprite||!a)return;var fx=document.createElement('img');fx.className='fx';fx.src=A+'action/fx-'+(ok?action==='heal'?'heal':action==='guard'?'shield':'slash':'impact')+'.png';if(!ok||action==='heal'||action==='guard')fx.style.left='8%';a.appendChild(fx);sprite.src=A+'action/'+hero+'-'+(ok?action==='attack'?'windup':action==='guard'?'guard':'follow':'hurt')+'.png';if(ok&&action==='attack'){setTimeout(function(){if(sprite.isConnected)sprite.src=A+'action/'+hero+'-attack.png'},120);enemy.classList.add('hit')}else if(!ok)document.getElementById('player').classList.add('hit');setTimeout(function(){if(sprite.isConnected)sprite.src=A+'action/'+hero+'-'+(ok?'victory':'idle-a')+'.png';if(fx.parentNode)fx.parentNode.removeChild(fx)},720)}
function answer(i){var s=state;if(!s||s.locked)return;s.locked=true;var skipAudio=document.getElementById('audio-skip');if(skipAudio)skipAudio.disabled=true;var q=s.questions[s.i],ok=s.choices[i]===q.answer;save(q,ok);if(ok){s.correct++;s.xp+=10;if(quest){s.enemy=Math.max(0,s.enemy-(action==='attack'?34:action==='guard'?20:15));if(action==='heal')s.hp=Math.min(100,s.hp+24);if(action==='guard')s.hp=Math.min(100,s.hp+8)}}else{s.wrong++;s.missed.push(q);if(quest)s.hp=Math.max(0,s.hp-(action==='guard'?5:14))}Array.prototype.forEach.call(app.querySelectorAll('[data-index]'),function(b,j){b.disabled=true;if(j===i)b.classList.add(ok?'correct':'wrong');if(config.hint&&s.choices[j]===q.answer)b.classList.add('correct')});if(quest){animate(ok);document.getElementById('hp').style.width=s.hp+'%';document.getElementById('ehp').style.width=s.enemy+'%';document.querySelector('#player .fighter-name').textContent=heroes.find(function(h){return h[0]===hero})[1]+' · '+s.hp+' HP';document.querySelector('#enemy .fighter-name').textContent='Quái '+(s.wave+1)+' · '+s.enemy+' HP'}
var msg=ok?'✓ Chính xác!':'Chưa chính xác!';if(quest&&s.enemy<=0)msg+=' Đã hạ quái vật!';if(config.hint)msg+='\n'+q.hint+(ok?'':'\nĐáp án: '+q.answer);document.getElementById('feedback').innerHTML='<div class="feedback '+(ok?'':'bad')+'">'+esc(msg)+'</div><button class="primary" id="next">'+(s.i===s.questions.length-1||s.hp<=0?'Xem kết quả':'Câu tiếp theo →')+'</button>';document.getElementById('next').onclick=function(){s.i++;if(s.enemy<=0){s.wave++;s.enemy=100;s.hp=Math.min(100,s.hp+12)}render()};if(window.innerWidth<=660)document.getElementById('feedback').scrollIntoView({block:'nearest',behavior:'smooth'})}
function finish(){app.className='';clearIdle();var s=state;app.innerHTML='<section class="setup"><p class="eyebrow">'+(quest?'KẾT QUẢ TRẬN ĐẤU':'KẾT QUẢ LUYỆN TẬP')+'</p><h1>'+(s.hp<=0?'Hãy thử lại nhé!':s.correct>=s.questions.length*.8?'Tuyệt vời!':'Hoàn thành lượt học!')+'</h1><div class="stats"><div><b>'+s.correct+'</b>Đúng</div><div><b>'+s.wrong+'</b>Sai</div><div><b>'+Math.round(100*s.correct/Math.max(1,s.correct+s.wrong))+'%</b>Chính xác</div></div>'+(quest?'<p>Đánh bại '+s.wave+' quái vật · '+s.xp+' XP</p>':'')+'<div class="actions"><button class="primary" id="again">Luyện lượt mới</button>'+(s.missed.length?'<button class="secondary" id="retry">Làm lại câu sai</button>':'')+'<button class="secondary" id="back">Đổi bài học</button></div></section>';document.getElementById('again').onclick=start;document.getElementById('back').onclick=setup;var btn=document.getElementById('retry');if(btn)btn.onclick=function(){state={questions:shuffle(s.missed),i:0,correct:0,wrong:0,hp:100,enemy:100,wave:0,xp:0,locked:false,missed:[]};render()}}
document.addEventListener('keydown',function(e){if(!state||state.locked||e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;if(/^[1-4]$/.test(e.key)){var b=app.querySelector('[data-index="'+(+e.key-1)+'"]');if(b)b.click()}});
setup();
})();
