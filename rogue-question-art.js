(function(){
const art=window.G3BANK.art, words=Object.fromEntries(Object.keys(art).map(k=>[k,k]));
window.WQ_QART={words,tag(word,cls='qpic'){
 const m=art[word];if(!m)return '';
 const c='question-art '+(cls||'qpic');
 if(m[0]==='color')return '<span class="'+c+'" role="img" aria-label="Hình minh họa" style="background:'+m[1]+'"></span>';
 return '<span class="'+c+'" role="img" aria-label="Hình minh họa" style="background-image:url(./assets/quest/questions/'+m[0]+'.jpg);background-position:'+((m[1]%4)*100/3)+'% '+(Math.floor(m[1]/4)*100/3)+'%"></span>';
}};
})();
