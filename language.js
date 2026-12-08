const ui = [
 ['地方探險故事','永安秘境探索','跟著蚱蜢，一起發現山林裡的秘密','開始探索','回到首頁','返回地圖','在地口述・原音','選擇景點','選擇語言','永安秘境互動地圖'],
 ['Local stories','Explore Yongan','Follow the grasshopper into the hills of Yongan.','Start exploring','Home','Back to map','Local narration · Original audio','Choose a place','Language','Interactive map of Yongan'],
 ['地域の物語','永安の秘境探検','バッタと一緒に、山の秘密を探しに行こう。','探検を始める','ホーム','地図に戻る','地元の語り・原音','スポットを選ぶ','言語','永安の探検マップ']
];
const findEl = s => document.querySelector(s);
const languageBox=findEl('#language'), reader=findEl('#reader'), placeBox=findEl('#place'), voice=findEl('#voice');
const languages=['zh','en','ja'];
const query=new URLSearchParams(location.search);
let savedLanguage;
try { savedLanguage=localStorage.getItem('yongan-language'); } catch {}
let locale=languages.indexOf([query.get('lang'),savedLanguage,'zh'].find(l=>languages.includes(l)));
const placeKey = spot => spot.name==='wall'?'Wall':spot.name;
function applyLanguage(){
 const t=ui[locale];
 languageBox.value=languages[locale];
 document.documentElement.lang=['zh-Hant','en','ja'][locale];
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
   if(!findEl('#narration').hidden) voice.src='audio/'+id.toLowerCase()+'.m4a';
   voice.load();
 }
 reader.hidden=false;
 findEl('#paper').scrollTop=0;
 updateAddress(spot);
}
function openDirect(spot){
 showExplore();
 spot.unlocked=true;pendingSpot=null;unlockAnim.playing=false;
 scrollAnim.playing=false;scrollAnim.spot=spot;mode='story';
 renderStory(spot);
}
function hideStory(){
 voice.pause();voice.removeAttribute('src');voice.load();delete voice.dataset.place;
 reader.hidden=true;document.title=ui[locale][1];updateAddress(null);
}
languageBox.onchange=()=>{
 locale=languages.indexOf(languageBox.value);
 try{localStorage.setItem('yongan-language',languageBox.value)}catch{}
 applyLanguage();updateAddress(mode==='story'?scrollAnim.spot:null);
};
placeBox.onchange=()=>openDirect(spots.find(s=>placeKey(s)===placeBox.value));
findEl('#return-map').onclick=()=>{hideStory();mode='map';scrollAnim.spot=null;homeButton.focus()};
homeButton.addEventListener('click',()=>{
 hideStory();mode='map';pendingSpot=null;scrollAnim.spot=null;scrollAnim.playing=false;unlockAnim.playing=false;
});
applyLanguage();
const requested=spots.find(s=>placeKey(s).toLowerCase()===query.get('spot')?.toLowerCase());
if(requested) openDirect(requested);
