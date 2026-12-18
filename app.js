// Seoul Winter Guide · Hotel Midcity Myeongdong
// All text and events live in data.js (edit it with admin.html). This file only draws the page.
const $=(s,root=document)=>root.querySelector(s),$$=(s,root=document)=>[...root.querySelectorAll(s)];
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines=value=>esc(value).replace(/\n/g,'<br>');
const icon=name=>`<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const googleMap=query=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query);
const naverMap=query=>'https://map.naver.com/p/search/'+encodeURIComponent(query);

const LANGS=['ko','en','ja','zh-Hans','zh-Hant'];
const STORAGE_KEY='midcity-winter-language';
let site=window.SITE_DATA;
// admin.html "미리보기": show the unsaved draft from this browser only.
if(new URLSearchParams(location.search).has('preview')){try{const draft=JSON.parse(localStorage.getItem('midcity-admin-draft'));if(draft)site=draft;}catch{}}
let language='en',currentFilter='all',openEvent=null,lastFocused=null,toastTimer;

function pickLanguage(){
  const fromUrl=new URLSearchParams(location.search).get('lang');
  const normalise=value=>{
    if(!value)return null;
    const v=value.toLowerCase();
    if(v.startsWith('ko'))return 'ko';
    if(v.startsWith('ja'))return 'ja';
    if(v==='zh-hant'||v.startsWith('zh-tw')||v.startsWith('zh-hk')||v.startsWith('zh-mo')||v.includes('hant'))return 'zh-Hant';
    if(v.startsWith('zh'))return 'zh-Hans';
    if(v.startsWith('en'))return 'en';
    return null;
  };
  let saved=null;try{saved=localStorage.getItem(STORAGE_KEY);}catch{}
  return normalise(fromUrl)||(LANGS.includes(saved)?saved:null)||[...(navigator.languages||[navigator.language])].map(normalise).find(Boolean)||'en';
}

// Text for the current language, falling back to English, then Korean.
const words=()=>({...site.translations.ko,...site.translations.en,...site.translations[language]});
const textOf=item=>({...item.ko,...item.en,...item[language]});
const allItems=()=>[...site.events,site.bosingak,...site.countdowns];

function renderEvents(){
  const list=site.events.filter(e=>e.visible&&(currentFilter==='all'||e.category===currentFilter)),w=words();
  $('#result-count').textContent=w.count.replace('{n}',list.length);
  $('#event-grid').innerHTML=list.map((e,i)=>{const c=textOf(e);return `<article class="event-card" style="--card-bg:${esc(e.bg)};animation-delay:${i*35}ms"><div class="card-visual ${e.photo?'photo':''}"><span class="visual-label">${esc(c.tag)}</span><img class="poster" src="${esc(e.image)}" alt="${esc(e.photo?c.title:w.posterAlt+c.title)}" width="${e.photo?900:391}" height="${e.photo?600:554}" loading="lazy" onerror="this.remove()">${e.photo?'':'<svg class="icon poster-star" aria-hidden="true"><use href="#i-star"/></svg><svg class="icon poster-star tiny" aria-hidden="true"><use href="#i-star"/></svg>'}</div><div class="card-body"><p class="card-area">${esc(c.area)}</p><h3>${esc(c.title)}</h3><p class="card-description">${lines(c.description)}</p><div class="card-facts"><p>${icon('calendar')}<span>${lines(c.date)}</span></p><p>${icon('clock')}<span>${lines(c.time)}</span></p></div><div class="card-actions"><button class="details-button" type="button" data-event="${esc(e.id)}" aria-label="${esc(c.title+' · '+w.details)}">${esc(w.details)}</button></div></div></article>`;}).join('')||`<p class="empty-state">${esc(w.empty)}</p>`;
}

function googleDirections(hotel,event){
  const params=new URLSearchParams({api:'1',origin:hotel.mapQuery,destination:event.query,travelmode:'transit'});
  return 'https://www.google.com/maps/dir/?'+params;
}
function naverWaypoint(coordinates,name){
  // Naver web directions use Web Mercator metres for both endpoints.
  const [latitude,longitude]=coordinates.split(',').map(Number);
  const radius=6378137;
  const x=radius*longitude*Math.PI/180;
  const y=radius*Math.log(Math.tan(Math.PI/4+latitude*Math.PI/360));
  return [x.toFixed(3),y.toFixed(3),encodeURIComponent(name),'','SIMPLE_POI'].join(',');
}

function crowdUrl(e){
  return 'https://data.seoul.go.kr/SeoulRtd/map?'+new URLSearchParams({hotspotNm:e.crowdSpot,x:e.crowdX,y:e.crowdY});
}
function renderDialog(e){
  const c=textOf(e),w=words(),hotel=site.hotel;
  const venue=e.korean.split(' · ')[0];
  const naverUrl=hotel.coordinates&&e.coordinates
    ?'https://map.naver.com/p/directions/'+naverWaypoint(hotel.coordinates,hotel.nameKo)+'/'+naverWaypoint(e.coordinates,venue)+'/-/walk'
    :naverMap(venue);
  const localAddress=language==='ko'?'':(e.addressEn||'');
  $('#dialog-content').innerHTML=`<div class="dialog-content-inner">${e.category==='newyear'&&e.image?`<img class="dialog-poster" src="${esc(e.image)}" alt="${esc(w.posterAlt+c.title)}" width="391" height="553">`:''}<p class="eyebrow">${esc(c.area)}</p><h2 id="dialog-title">${esc(c.title)}</h2><p class="dialog-description">${lines(c.description)}</p><dl class="detail-table">${[['dates','fullDate'],['hours','fullTime'],['place','venue'],['admission','fee']].map(([a,b])=>`<div><dt>${esc(w[a])}</dt><dd>${lines(c[b])}</dd></div>`).join('')}</dl><div class="detail-tip">${icon('info')}<p>${lines(c.tip)}</p></div><p class="map-heading">${esc(w.mapTitle)}</p><p class="map-description">${esc(w.mapDescription)}</p><div class="detail-map-actions" aria-label="${esc(w.maps)}"><a class="button button-primary" href="${esc(googleDirections(hotel,e))}" target="_blank" rel="noopener noreferrer">${icon('pin')}Google Maps</a><a class="button button-outline" href="${esc(naverUrl)}" target="_blank" rel="noopener noreferrer">${icon('pin')}Naver Map</a></div>${e.crowdSpot?`<a class="button button-outline crowd-here" href="${esc(crowdUrl(e))}" target="_blank" rel="noopener noreferrer">${icon('globe')}${esc(w.crowdHere)}</a><p class="map-description">${esc(w.crowdHereNote)}</p>`:''}<div class="detail-korean"><div class="address-lines"><span class="address-label">${esc(w.addressLabel)}</span><span lang="ko">${esc(e.korean)}</span>${localAddress?`<span class="address-local" lang="en">${esc(localAddress)}</span>`:''}</div><button type="button" data-copy="${esc(e.korean)}" aria-label="${esc(w.copyAddress)}">${icon('copy')}<span>${esc(w.copy)}</span></button></div><a class="official-link" href="${esc(e.source)}" target="_blank" rel="noopener noreferrer">${icon('globe')}<span>${esc(w.official)}</span></a><p class="detail-confirmed">${esc(w.confirmed)}</p><p id="dialog-status" role="status" aria-live="polite"></p></div>`;
}

function renderCountdowns(){
  const w=words(),venues=[site.bosingak,...site.countdowns].filter(v=>v.visible);
  $('#countdown-venues').innerHTML=venues.map(v=>{const info=textOf(v);return `<button type="button" class="countdown-venue" data-event="${esc(v.id)}" aria-label="${esc(info.title+' · '+w.details)}"><span>${esc(info.title)}</span><span class="countdown-time">${esc(info.fullTime)}</span>${icon('chevron')}</button>`;}).join('');
  $('.nye-art-date').textContent=textOf(site.bosingak).fullDate;
}

function applyHotel(){
  const h=site.hotel,w=words();
  $('.hotel-card h3').textContent=h.name;
  $('.hotel-korean').textContent=h.nameKo;
  $('.hotel-card address').innerHTML=`<span lang="ko">${esc(h.addressKo)}</span><br>${esc(h.addressEn)}`;
  $('.phone-link').href='tel:'+h.phone.replace(/[^+0-9]/g,'');
  $('.phone-link span').textContent=h.phone;
  $('#hotel-map').href=googleMap(h.mapQuery);
  $('.naver-hotel').href=naverMap(h.nameKo);
  $('.hotel-card [data-copy]').dataset.copy=h.nameKo+', '+h.addressKo;
  $('.official-hotel').href=h.website;
  $('#crowd-link').href=site.links.crowd;
  $('#traffic-link').href=site.links.traffic;
  $('#stamp-link').href=site.links.stamp;
  $('#source-list').innerHTML=site.sources.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(w[s.label]||s.label)}</a></li>`).join('');
}

function setLanguage(value,save=true){
  language=LANGS.includes(value)?value:'en';
  const w=words();
  document.documentElement.lang=language;
  document.body.classList.toggle('ko',language==='ko');
  document.body.classList.toggle('cjk',language!=='en');
  $$('[data-i18n]').forEach(el=>{const str=w[el.dataset.i18n];if(str!==undefined)el.innerHTML=lines(str);});
  $$('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===language)));
  $('.dialog-close').setAttribute('aria-label',w.close);
  $('.hero-photo').alt=w.heroAlt;
  document.title=w.pageTitle;
  const bell=site.bosingak.visible||site.countdowns.some(c=>c.visible);
  $('#newyear').hidden=!bell;$$('a[href="#newyear"]').forEach(a=>a.hidden=!bell);
  renderCountdowns();applyHotel();renderEvents();
  if(openEvent)renderDialog(openEvent);
  if(save)try{localStorage.setItem(STORAGE_KEY,language);}catch{}
}

function showEvent(id,trigger){
  const e=allItems().find(e=>e.id===id&&e.visible);if(!e)return;
  openEvent=e;lastFocused=trigger;renderDialog(e);
  $('#event-dialog').showModal();$('#event-dialog').scrollTop=0;
  document.body.classList.add('modal-open');$('.dialog-close').focus();
}
$('#event-dialog').addEventListener('close',()=>{document.body.classList.remove('modal-open');openEvent=null;if(lastFocused?.isConnected)lastFocused.focus({preventScroll:true});});
$('#event-dialog').addEventListener('click',e=>{if(e.target!==$('#event-dialog'))return;const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close();});

function showToast(msg){
  if($('#event-dialog').open&&$('#dialog-status')){$('#dialog-status').textContent=msg;return;}
  clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').classList.add('show');
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200);
}
async function copyText(value){try{await navigator.clipboard.writeText(value);showToast(words().copied);}catch{showToast(words().copyFailed);}}

document.addEventListener('click',e=>{
  const lang=e.target.closest('[data-lang]');if(lang){setLanguage(lang.dataset.lang);track('언어변경/'+language,'언어 바꿈: '+LANG_NAMES[language]);return;}
  const filter=e.target.closest('[data-filter]');
  if(filter){currentFilter=filter.dataset.filter;$$('[data-filter]').forEach(b=>{const selected=b.dataset.filter===currentFilter;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});renderEvents();return;}
  const detail=e.target.closest('[data-event]');if(detail){showEvent(detail.dataset.event,detail);track('행사/'+detail.dataset.event,'행사 상세: '+(openEvent?openEvent.ko.title:detail.dataset.event));return;}
  const copy=e.target.closest('[data-copy]');if(copy){copyText(copy.dataset.copy);return;}
  if(e.target.closest('.dialog-close'))$('#event-dialog').close();
});

// Visitor counts (GoatCounter, no cookies). Set "analytics" in data.js to the site code, e.g. "midcity-winter".
const LANG_NAMES={ko:'한국어',en:'English',ja:'日本語','zh-Hans':'简体中文','zh-Hant':'繁體中文'};
function track(path,title){try{if(window.goatcounter&&window.goatcounter.count)window.goatcounter.count({path,title,event:true});}catch{}}
function startAnalytics(firstLanguage){
  const code=(window.SITE_DATA&&window.SITE_DATA.analytics||'').trim();
  if(!code||location.search.includes('preview'))return;
  window.goatcounter={no_onload:true};
  const s=document.createElement('script');
  s.async=true;s.src='https://gc.zgo.at/count.js';
  s.dataset.goatcounter='https://'+code+'.goatcounter.com/count';
  s.onload=()=>{
    try{window.goatcounter.count({path:location.pathname,title:document.title});}catch{}
    track('언어/'+firstLanguage,'처음 열린 언어: '+LANG_NAMES[firstLanguage]);
  };
  document.head.appendChild(s);
}

if(!site){
  const status=$('#content-status');status.hidden=false;
  status.textContent='가이드를 불러오지 못했습니다. / Could not load the guide.';
  $('main').hidden=true;
}else{
  if(site!==window.SITE_DATA){const status=$('#content-status');status.hidden=false;status.textContent='관리자 미리보기 · 아직 손님 화면에는 반영되지 않았어요 (data.js를 GitHub에 올려야 반영돼요)';status.style.background='#f8e5b6';}
  $('.hero-photo').src=site.heroImage;
  $('.newyear-art img').src=site.newyearImage;
  setLanguage(pickLanguage(),false);
  startAnalytics(language);
}
