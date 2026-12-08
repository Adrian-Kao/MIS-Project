const ui = [
 ['地方探險故事','永安秘境探索','跟著蚱蜢，一起發現山林裡的秘密','開始探索','回到首頁','返回地圖','在地口述・原音','選擇景點','選擇語言','永安秘境互動地圖'],
 ['Local stories','Explore Yongan','Follow the grasshopper into the hills of Yongan.','Start exploring','Home','Back to map','Local narration · Original audio','Choose a place','Language','Interactive map of Yongan'],
 ['地域の物語','永安の秘境探検','バッタと一緒に、山の秘密を探しに行こう。','探検を始める','ホーム','地図に戻る','地元の語り・原音','スポットを選ぶ','言語','永安の探検マップ']
];
const findEl = s => document.querySelector(s);
const languageBox=findEl('#language'), reader=findEl('#reader'), placeBox=findEl('#place'), voice=findEl('#voice');
const languages=['zh','en','ja'];
for(const [code,label,strings] of packs){
 languages.push(code);ui.push(strings);languageBox.add(new Option(label,code));
}
const query=new URLSearchParams(location.search);
let savedLanguage;
try { savedLanguage=localStorage.getItem('yongan-language'); } catch {}
let locale=languages.indexOf([query.get('lang'),savedLanguage,...navigator.languages.map(tag=>/^zh-(CN|SG|Hans)/i.test(tag)?'zh-Hans':tag.split('-')[0]),'zh'].find(l=>languages.includes(l)));
const placeKey = spot => spot.name==='wall'?'Wall':spot.name;
function applyLanguage(){
 const t=ui[locale];
 languageBox.value=languages[locale];
 document.documentElement.lang=locale===0?'zh-Hant':languages[locale];
 document.documentElement.dir=["ar","fa","he","ur","ps","sd","ug","yi"].includes(languages[locale])?"rtl":"ltr";
 document.title=t[1];
 ['.eyebrow','#home-title','.tagline','#start-button','#home-button span:last-child','#return-map','#voice-label'].forEach((selector,i)=>findEl(selector).textContent=t[i]);
 placeBox.setAttribute('aria-label',t[7]);
 languageBox.setAttribute('aria-label',t[8]);
 homeButton.setAttribute('aria-label',t[4]);
 exploreScreen.setAttribute('aria-label',t[9]);
 for(const s of spots) s.label=places[placeKey(s)].names[locale];
 if(!reader.hidden) renderStory(scrollAnim.spot);
}
function updateAddress(spot){
 const url=new URL(location.href);
 url.searchParams.delete('guide');
 if(spot) url.searchParams.set('spot',placeKey(spot)); else url.searchParams.delete('spot');
 if(url.searchParams.has('lang')) url.searchParams.set('lang',languages[locale]);
 if(location.protocol!=='file:') history.replaceState(null,'',url);
}
function renderStory(spot){
 const id=placeKey(spot);
 const lines=places[id].texts[locale].split(/\n/).map(x=>x.trim()).filter(Boolean);
 document.title=spot.label+' ｜ '+ui[locale][1];
 placeBox.replaceChildren(...spots.map(s=>new Option(s.label,placeKey(s),false,s===spot)));
 findEl('#story-title').textContent=lines.shift();
 findEl('#paragraphs').replaceChildren(...lines.map(line=>{
   const p=document.createElement('p');p.textContent=line;return p;
 }));
 if(voice.dataset.place!==id){
   voice.pause();voice.removeAttribute('src');voice.dataset.place=id;
   findEl('#narration').hidden=['Trees','Bridge'].includes(id);
   voice.hidden=true;findEl('#voice-label').hidden=false;
   voice.load();
 }
 if(rig) noLoop();
 document.body.append(homeButton);
 reader.hidden=false;
 findEl('#paper').scrollTop=0;
 updateAddress(spot);
}
findEl('#voice-label').onclick=()=>{
 voice.hidden=false;findEl('#voice-label').hidden=true;
 voice.src='audio/'+voice.dataset.place.toLowerCase()+'.m4a';
 voice.play().catch(()=>{});
};
function openDirect(spot){
 showExplore(false);
 spot.unlocked=true;pendingSpot=null;unlockAnim.playing=false;
 scrollAnim.playing=false;scrollAnim.spot=spot;mode='story';
 renderStory(spot);
}
function hideStory(){
 voice.pause();voice.removeAttribute('src');voice.load();delete voice.dataset.place;
 exploreScreen.append(homeButton);
 reader.hidden=true;document.title=ui[locale][1];updateAddress(null);
}
let generation=0,statusTimer;
function showStatus(msg){
 clearTimeout(statusTimer);findEl('#notice').textContent=msg;
 if(msg) statusTimer=setTimeout(()=>findEl('#notice').textContent='',6000);
}
languageBox.onchange=async()=>{
 const token=++generation, code=languageBox.value;
 showStatus('');
 if(!languages.includes(code)){
   languageBox.value=languages[locale];
   try{await translatePack(code,token)}catch{
    if(token===generation) showStatus('Translation unavailable · 翻譯暫時無法使用');
    return;
   }
   if(token!==generation)return;
   languageBox.value=code;
 }
 locale=languages.indexOf(languageBox.value);
 try{localStorage.setItem('yongan-language',languageBox.value)}catch{}
 applyLanguage();updateAddress(mode==='story'?scrollAnim.spot:null);
};
placeBox.onchange=()=>openDirect(spots.find(s=>placeKey(s)===placeBox.value));
function closeReader(){hideStory();mode='map';scrollAnim.spot=null;showExplore();}
findEl('#return-map').onclick=closeReader;
homeButton.addEventListener('click',()=>{
 hideStory();mode='map';pendingSpot=null;scrollAnim.spot=null;scrollAnim.playing=false;unlockAnim.playing=false;
});
applyLanguage();
const requested=spots.find(s=>placeKey(s).toLowerCase()===query.get('spot')?.toLowerCase());
if(requested) openDirect(requested);else document.documentElement.classList.remove('direct');

// Only show language pairs supported by the current device.
const pairs=targetLanguage=>({sourceLanguage:'en',targetLanguage});
const cacheKey=code=>'yongan-b7-v1-'+code;
function installPack(code,pack){
 if(languages.includes(code))return;
 languages.push(code);ui.push(pack.ui);
 Object.values(places).forEach((place,i)=>{
  place.names.push(pack.names[i]);place.texts.push(pack.texts[i]);
 });
}
async function translatePack(code,token){
 showStatus('Preparing translation… · 正在準備翻譯');
 const tr=await Translator.create(pairs(code));
 try {
  const run=async text=>{
   if(token!==generation)throw Error('cancelled');
   return await tr.translate(text);
  };
  const pack={ui:[],names:[],texts:[]};
  for(const item of ui[1])pack.ui.push(await run(item));
  for(const place of Object.values(places)){
   pack.names.push(await run(place.names[1]));
   const out=[];
   for(const line of place.texts[1].split('\n'))out.push(line.trim()?await run(line):'');
   pack.texts.push(out.join('\n'));
  }
  if(token!==generation)return;
  installPack(code,pack);
  try{localStorage.setItem(cacheKey(code),JSON.stringify(pack))}catch{}
  showStatus('');
 }finally{tr.destroy?.()}
}
async function machineOptions(){
 if(!window.Translator?.availability)return;
 const group=document.createElement('optgroup');group.label='裝置翻譯 · On-device translation';
 const codes='af am ar az be bg bn bs ca ceb co cs cy da el eo et eu fa fi fil ga gl gu ha haw he hi hm hmn hr ht hu hy is it ka kk km kn ku ky la lb lo lt lv mg mi mk ml mn mr ms mt my ne nl no ny or pa pl ps pt ro ru sd si sk sl sm sn so sq sr st su sv sw ta te tg th tk tr tt ug uk ur uz xh yi yo zu'.split(' ');
 for(const code of codes){
  try{
   const status=await Translator.availability(pairs(code));
   if(!['available','downloadable','downloading'].includes(status))continue;
   const label=new Intl.DisplayNames([code],{type:'language'}).of(code);
   group.append(new Option(label+(status==='available'?'':' ↓'),code));
   if(!group.parentNode)languageBox.append(group);
   const cache=JSON.parse(localStorage.getItem(cacheKey(code)));
   if(cache && cache.ui?.length===10 && cache.names?.length===7 && cache.texts?.length===7){
    installPack(code,cache);
    if(generation===0 && (query.get('lang')||savedLanguage)===code){
     locale=languages.indexOf(code);applyLanguage();
    }
   }
  }catch{}
 }
}
machineOptions();
document.addEventListener('visibilitychange',()=>{
 if(!rig)return;
 if(document.hidden||!homeScreen.hidden||!reader.hidden)noLoop();else loop();
});
