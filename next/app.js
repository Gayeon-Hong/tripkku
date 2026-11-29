/**
 * TRIPKKU · 함께 꾸미는 여행 플래너 (next build) — 설치 없이 브라우저에서 도는 PWA.
 *
 * 파일 안 순서
 *   1) 설정·유틸      CONFIG, 포맷터, 국가/통화, 여행 문서(doc) 정규화
 *   2) 로그인·목록    카카오/구글 로그인, 초대 참여, 여행 삭제·숨기기
 *   3) 여행 화면      일정·할 일·예산·장소·교통예약·번역·챗봇
 *   4) AI 연동        aiCall() → Supabase Edge Function 'tripkku-ai' (Gemini)
 *   5) 관리자         피드백·여행 조회(읽기 전용)
 *
 * 다른 앱에 그대로 옮겨 쓸 수 있는 부품은 docs/TRIPKKU_STARTER_KIT.md 참고.
 * 공개 키는 브라우저에 있어도 안전하지만, service_role·Gemini 키는 절대 여기에 넣지 않는다.
 */
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.8/+esm';
import {COUNTRIES,BY_COUNTRY,LANGUAGES,suggestCountry,countryInfo,languageLabel,renderCountryFlag} from './countries.js';

// Public URL and publishable key are safe in the browser; never put GEMINI_API_KEY here.
const CONFIG={url:'https://aachvbbblwycutggzdpp.supabase.co',publishable:'sb_publishable_VeMIoHqNqCTnxZSMCqLHVg_FLQTW6Pq'};
const client=createClient(CONFIG.url,CONFIG.publishable,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const DEMO=new URLSearchParams(location.search).has('demo')||window.TRIPKKU_LOCAL_ONLY===true; // 토스판 등: 로그인 없이 이 기기에만 저장
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uuid=()=>crypto.randomUUID();
const clone=o=>JSON.parse(JSON.stringify(o));
const dateRE=/^\d{4}-\d\d-\d\d$/;
const timeRE=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const MONEY=['KRW','JPY','USD','EUR','THB','TWD','VND','GBP','CNY','HKD','AUD','CAD','SGD','CHF','IDR','PHP','MYR','AED','TRY','INR'];
const MY_UID='demo-user';
const userName=()=>user?.user_metadata?.full_name||user?.user_metadata?.name||'나';
const status=s=>{$('syncBadge').textContent=s;};
function toast(message){const el=$('toast');el.textContent=String(message);el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),3300);}
function mapUrl(place){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place||trip?.destination||'');}
const isGoogleMapLink=url=>{try{const u=new URL(url);return u.protocol==='https:'&&(['google.com','www.google.com','maps.google.com','maps.app.goo.gl','goo.gl'].includes(u.hostname)||u.hostname.endsWith('.google.com')&&u.pathname.startsWith('/maps'));}catch{return false;}};
const displayMapUrl=(item)=>isGoogleMapLink(item?.mapUrl)?item.mapUrl:mapUrl(item?.name||item?.place||'');

const isTossPlatform=()=>document.documentElement.classList.contains('toss')||window.TRIPKKU_PLATFORM==='toss'||window.TRIPKKU_TOSS===true;

/**
 * 트립꾸 여행 제휴 마케팅 (아고다, 클룩, 스카이스캐너, 트립닷컴)
 * 제휴 파트너스 가입 후 CID/AID를 입력하면 클릭 시 커미션이 자동 적립됩니다.
 * 미입력 상태에서도 해당 도시 최저가 검색 페이지로 정상 연결됩니다.
 */
export const AFFILIATE_CONFIG={
 agodaCid:'8126459', // 아고다 파트너스 CID (Tripkku 정산 연동 완료)
 klookAid:'143307', // 클룩 어필리에이트 AID (Tripkku 정산 연동 완료)
 skyscannerRef:'', // 스카이스캐너 레퍼럴
 tripAid:'' // 트립닷컴 AID
};

// 아고다는 도시 이름이 아니라 고유 번호로만 검색된다(2026-11-14 아고다 검색 자동완성에서 확인한 값).
// shortcut: 표에 없는 도시는 아고다 첫 화면으로 보낸다, 자주 가는 도시가 빠져 있으면 여기에 번호를 추가
const AGODA_CITY={도쿄:5085,오사카:9590,후쿠오카:16527,교토:1784,삿포로:3435,오키나와:717899,나고야:13740,유후인:106058,벳푸:144,오이타:107890,구마모토:1568,고베:5235,나라:13313,요코하마:4590,하코다테:88743,가고시마:6263,나가사키:193,히로시마:10554,가나자와:18826,
 타이베이:4951,가오슝:756,타이중:12080,홍콩:16808,마카오:21397,상하이:3987,베이징:1569,칭다오:12411,방콕:9395,치앙마이:7401,푸켓:16056,파타야:8584,다낭:16440,호치민:13170,하노이:2758,나트랑:2679,푸꾸옥:17188,호이안:16552,달랏:15932,
 싱가포르:4064,쿠알라룸푸르:14524,코타키나발루:5070,발리:17193,세부:4001,보라카이:15903,마닐라:1622,괌:6126,사이판:16932,호놀룰루:10921,뉴욕:318,로스앤젤레스:12772,라스베이거스:17072,샌프란시스코:13801,밴쿠버:9023,토론토:4495,칸쿤:5954,
 파리:15470,니스:5277,런던:233,로마:16594,베니스:17164,피렌체:16573,밀라노:16585,바르셀로나:2002,마드리드:5531,리스본:16364,프라하:15977,비엔나:16582,잘츠부르크:11876,부다페스트:10647,암스테르담:13868,취리히:16462,인터라켄:5323,뮌헨:16017,베를린:2366,프랑크푸르트:15847,드레스덴:11323,바르샤바:16587,크라쿠프:15790,
 이스탄불:14932,두바이:2994,시드니:14370,멜버른:10372,울란바토르:79630,제주:16901,서울:14690,부산:17172};
const AGODA_ALIAS={동경:'도쿄',타이페이:'타이베이',푸껫:'푸켓',호찌민:'호치민',나짱:'나트랑',하와이:'호놀룰루',LA:'로스앤젤레스',라스베가스:'라스베이거스',베네치아:'베니스',빈:'비엔나',상해:'상하이',북경:'베이징'};

// 여행지 글에서 가장 먼저 나오는 아는 도시를 찾고, 없으면 구분 기호 앞 첫 덩어리를 쓴다("Da Nang"처럼 띄어 쓴 이름은 자르지 않는다).
function getPrimaryCity(dest){
 const s=String(dest||'').trim();let best='',at=Infinity;
 for(const k of [...Object.keys(AGODA_CITY),...Object.keys(AGODA_ALIAS)]){const i=s.indexOf(k);if(i>=0&&(i<at||(i===at&&k.length>best.length))){at=i;best=k;}}
 if(best)return AGODA_ALIAS[best]||best;
 return s.split(/\s*(?:->|[\/,→·>]|\s-\s)\s*/)[0].trim()||s;
}

function buildAffiliateLinks(dest,startDate,endDate){
 const city=getPrimaryCity(dest),enc=encodeURIComponent(city),id=AGODA_CITY[city];
 const cid=AFFILIATE_CONFIG.agodaCid?`&cid=${AFFILIATE_CONFIG.agodaCid}`:'',aid=AFFILIATE_CONFIG.klookAid?`&aid=${AFFILIATE_CONFIG.klookAid}`:'';
 let agoda=`https://www.agoda.com/ko-kr/?pcs=1${cid}`;
 if(id){ // 아고다 공식 제휴 검색 주소: 도시 번호 + 체크인 + 숙박 일수
  agoda=`https://www.agoda.com/partners/partnersearch.aspx?pcs=1${cid}&hl=ko-kr&city=${id}`;
  const nights=Math.round((new Date(endDate)-new Date(startDate))/864e5);
  if(nights>=1&&nights<=30)agoda+=`&checkIn=${startDate}&los=${nights}`;
 }
 const kq=q=>`https://www.klook.com/ko/search/?query=${encodeURIComponent(q)}${aid}`;
 return {city,agoda,klook:kq(city),klookEsim:kq(city+' eSIM'),klookPass:kq(city+' 교통패스'),
  skyscanner:'https://www.skyscanner.co.kr/transport/flights/icn/',
  tripcom:`https://kr.trip.com/global-search/searchlist/search?keyword=${enc}`};
}
const AFF_NOTE='※ 제휴 링크예요. 이 링크로 예약하면 이용자 추가 비용 없이 트립꾸가 수수료를 받을 수 있어요.';

function renderAffiliateWidgets(){
 const transCard=$('transportAffiliateCard'),schedCard=$('scheduleAffiliateCard'),notesCard=$('notesAffiliateCard');
 if(!trip||isTossPlatform()){
  if(transCard)transCard.hidden=true;
  if(schedCard)schedCard.hidden=true;
  if(notesCard)notesCard.hidden=true;
  return;
 }
 const dest=trip.destination||trip.title||'';
 if(!dest){
  if(transCard)transCard.hidden=true;
  if(schedCard)schedCard.hidden=true;
  if(notesCard)notesCard.hidden=true;
  return;
 }
 const l=buildAffiliateLinks(dest,trip.start_date,trip.end_date);
 if(transCard){
  transCard.hidden=false;
  transCard.innerHTML=`
   <div class="card-title"><h3>✈️ ${esc(l.city)} 여행 예약 파트너</h3><span class="tag">제휴 링크</span></div>
   <p class="muted">여행지에 맞춰 숙소·투어·항공 검색 화면을 바로 열어 드려요.</p>
   <div class="affiliate-grid">
    <a href="${esc(l.agoda)}" target="_blank" rel="noopener noreferrer" class="affiliate-item">
     <span class="affiliate-icon">🏨</span>
     <div class="affiliate-info"><strong>아고다 ${esc(l.city)} 호텔</strong><small>여행 날짜에 맞춘 숙소 검색</small></div>
     <span class="affiliate-arrow">↗</span>
    </a>
    <a href="${esc(l.klook)}" target="_blank" rel="noopener noreferrer" class="affiliate-item">
     <span class="affiliate-icon">🎟️</span>
     <div class="affiliate-info"><strong>클룩 ${esc(l.city)} 투어·패스·eSIM</strong><small>교통 패스 · 입장권 · eSIM</small></div>
     <span class="affiliate-arrow">↗</span>
    </a>
    <a href="${esc(l.skyscanner)}" target="_blank" rel="noopener noreferrer" class="affiliate-item">
     <span class="affiliate-icon">✈️</span>
     <div class="affiliate-info"><strong>스카이스캐너 항공권</strong><small>인천 출발 항공권 비교</small></div>
     <span class="affiliate-arrow">↗</span>
    </a>
    <a href="${esc(l.tripcom)}" target="_blank" rel="noopener noreferrer" class="affiliate-item">
     <span class="affiliate-icon">🚆</span>
     <div class="affiliate-info"><strong>트립닷컴 ${esc(l.city)}</strong><small>호텔 · 열차 · 투어 검색</small></div>
     <span class="affiliate-arrow">↗</span>
    </a>
   </div>
   <p class="tiny muted" style="margin-top:10px">${AFF_NOTE}</p>
  `;
 }
 if(schedCard){
  schedCard.hidden=false;
  schedCard.innerHTML=`
   <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
    <strong style="font-size:13px">🏨 ${esc(l.city)} 숙소·투어 예약</strong>
    <span class="tag" style="font-size:10px">제휴 링크</span>
   </div>
   <div class="schedule-affiliate-links">
    <a href="${esc(l.agoda)}" target="_blank" rel="noopener noreferrer" class="btn small subtle">🏨 아고다 호텔 ↗</a>
    <a href="${esc(l.klook)}" target="_blank" rel="noopener noreferrer" class="btn small subtle">🎟️ 클룩 투어/입장권/eSIM ↗</a>
    <a href="${esc(l.skyscanner)}" target="_blank" rel="noopener noreferrer" class="btn small subtle">✈️ 항공권 비교 ↗</a>
   </div>
   <p class="tiny muted" style="margin:8px 0 0">${AFF_NOTE}</p>
  `;
 }
 if(notesCard){ // 출발 전 할 일(유심·보험) 바로 아래: 준비물을 살 마음이 가장 큰 자리
  notesCard.hidden=false;
  notesCard.innerHTML=`
   <div class="card-title"><h3>🎒 ${esc(l.city)} 출발 전 챙기기</h3><span class="tag">제휴 링크</span></div>
   <div class="schedule-affiliate-links">
    <a href="${esc(l.klookEsim)}" target="_blank" rel="noopener noreferrer" class="btn small subtle">📶 eSIM·유심 ↗</a>
    <a href="${esc(l.klookPass)}" target="_blank" rel="noopener noreferrer" class="btn small subtle">🚆 교통패스 ↗</a>
    <a href="${esc(l.klook)}" target="_blank" rel="noopener noreferrer" class="btn small subtle">🎟️ 투어·입장권 ↗</a>
    <a href="${esc(l.agoda)}" target="_blank" rel="noopener noreferrer" class="btn small subtle">🏨 숙소 ↗</a>
   </div>
   <p class="tiny muted" style="margin:8px 0 0">${AFF_NOTE}</p>
  `;
 }
}

// 종류가 없거나 '방문'으로 저장된 이동 일정도 글자를 보고 ✈️/🚆 아이콘을 붙인다(예: 인천출발바르샤바도착).
const looksTravel=t=>/출발.*도착|→|->|➜|에서\s*\S+(?:으로|로)\s|행\s?(?:비행|항공)|\b[A-Z]{3}\s*[-–\/]\s*[A-Z]{3}\b/.test(String(t||''));
const eventEmoji=(e)=>e.emoji||((!e.kind||e.kind==='visit'||e.kind==='other')&&looksTravel(e.title)?(/기차|열차|버스|ICE|플릭스|트램|train|bus/i.test(e.title)?'🚆':/항공|비행|공항|인천|김포|✈|flight|\b[A-Z]{3}\s*[-–\/]\s*[A-Z]{3}\b|[A-Z]{2}\s?\d{2,4}/i.test(e.title)?'✈️':'🧭'):null)||({food:'🍜',move:'🚆',flight:'✈️',hotel:'🏨',visit:'📍',other:'✨'})[e.kind]||'📍';
const compactCountry=(code)=>countryInfo(code)?.name||code;
function directionsUrl(start,end){return 'https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(start)+'&destination='+encodeURIComponent(end);}
function safeUrl(url){try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}}
function showScreen(screen){for(const name of ['auth','home','trip','feedback'])$(name+'Screen').hidden=name!==screen;if(screen!=='home'&&$('newTripDialog')?.open)$('newTripDialog').close();}
function isoDay(d){return new Date(d).toISOString().slice(0,10);}
function daysBetween(start,end){if(!dateRE.test(start)||!dateRE.test(end))return [];
 const a=Date.parse(start+'T00:00:00Z'),b=Date.parse(end+'T00:00:00Z');if(!Number.isFinite(a)||!Number.isFinite(b)||b<a||b-a>=14*86400000)return [];
 return Array.from({length:Math.round((b-a)/86400000)+1},(_,i)=>new Date(a+i*86400000).toISOString().slice(0,10));}
function fmtDate(s){if(!s)return '';const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)?new Intl.DateTimeFormat('ko-KR',{timeZone:'UTC',month:'short',day:'numeric',weekday:'short'}).format(d):s;}
function money(n,c){try{return new Intl.NumberFormat('ko-KR',{style:'currency',currency:c,maximumFractionDigits:['KRW','JPY','VND','IDR'].includes(c)?0:2}).format(n);}catch{return Number(n).toLocaleString('ko-KR')+' '+c;}}
const emptyMessage=(message)=>`<div class="empty-state">${esc(message)}</div>`;
// 어느 나라든 시작할 수 있게: 여행에 기록된 국가 → 문서의 국가 → 마지막 안전값 순서로 찾는다.
const FALLBACK_COUNTRY='KR';
function tripCountryCode(){return trip?.country_code||activeDoc().meta?.countryCode||activeDoc().meta?.countries?.[0]||FALLBACK_COUNTRY;}
function currentCountry(){const day=activeDoc().days?.find(d=>d.date===activeDate);return countryInfo(day?.countryCode||tripCountryCode());}
function inferDayCountryCode(row, fallbackCode){
 if(row?.countryCode && BY_COUNTRY[row.countryCode]) return row.countryCode;
 const text = `${row?.title||''} ${(row?.events||[]).map(e=>(e.title||'')+' '+(e.place||'')+' '+(e.note||'')).join(' ')}`;
 if(/프라하|체코|블타바|카를교|바츨라프|prague|praha|czech/i.test(text)) return 'CZ';
 if(/독일|베를린|드레스덴|라이프치히|할레|포츠담|브란덴부르크|germany|berlin|dresden|leipzig|halle/i.test(text)) return 'DE';
 if(/폴란드|바르샤바|쇼팽|warsaw|warszawa|poland/i.test(text)) return 'PL';
 if(/일본|도쿄|오사카|오이타|후쿠오카|japan|tokyo/i.test(text)) return 'JP';
 return fallbackCode || tripCountryCode();
}

function withInfo(t){const i=t?.data?.meta?.info;if(!i)return t;if(i.title)t.title=i.title;if(i.destination)t.destination=i.destination;if(dateRE.test(i.start||''))t.start_date=i.start;if(dateRE.test(i.end||''))t.end_date=i.end;
 const c=t.data.meta.countries?.[0];if(c&&BY_COUNTRY[c])t.country_code=c;return t;}
function tripDates(){return daysBetween(trip?.start_date||'',trip?.end_date||'');}
// 여행 중이면 일정을 열 때 오늘(이 기기 날짜) 일차를 바로 보여 준다. 여행 전·후면 null → 첫날
function todayInTrip(){const n=new Date(),t=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;return tripDates().includes(t)?t:null;}
let scrollDayTab=false;
function activeDoc(){return trip?.data||{};}
// 영상 저장 쿠폰(서버가 관리). 서버 함수가 아직 없으면(SQL 실행 전) 막지 않는다.
const couponMissing=e=>e&&(e.code==='PGRST202'||/could not find the function|does not exist/i.test(e.message||''));
const coupon={async balance(){if(DEMO||!user)return null;const {data,error}=await client.rpc('tripkku_coupon_balance');return error?null:data;},
 async unlock(key){if(DEMO||!user||!trip)return {ok:true,why:'local'};const {data,error}=await client.rpc('tripkku_video_unlock',{p_trip:trip.id,p_key:key});
  if(error)return couponMissing(error)?{ok:true,why:'unset'}:{ok:false,why:'error',message:error.message};return data;}};
/*PAY-START: 토스 미니앱 빌드(sync-from-web.mjs)에서는 이 구간을 통째로 뺀다. 미니앱에는 외부 결제 SDK 를 넣을 수 없다. */
// 쿠폰 결제(토스페이먼츠 결제창). 클라이언트 키는 공개해도 되는 값이고, 시크릿 키는 Supabase Edge Function 비밀 값에만 둔다.
// 키가 비어 있으면 결제 버튼이 보이지 않는다. 테스트 키(test_ck_…)로 먼저 확인한 뒤 라이브 키(live_ck_…)로 바꾼다.
const PAY={clientKey:''}; // 비어 있으면 구매 버튼이 숨는다. 테스트 키(test_ck)를 넣으면 가짜 카드로 쿠폰이 무료 지급되니 공개 앱에 넣지 말 것. // 토스페이먼츠 클라이언트 키(공개 값). 지금은 테스트 키 — 가맹 심사 통과 후 live_ck 로 바꿀 것
coupon.canBuy=()=>!!PAY.clientKey&&!DEMO&&!!user;
coupon.buy=async(product='coupon1')=>{if(!coupon.canBuy())return;
 const {data:order,error}=await client.rpc('tripkku_order_create',{p_product:product});if(error||!order?.orderId){toast('주문을 만들지 못했어요. '+(error?.message||''));return;}
 if(!window.TossPayments)await new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='https://js.tosspayments.com/v2/standard';sc.onload=ok;sc.onerror=()=>no(new Error('결제 모듈을 불러오지 못했어요.'));document.head.append(sc);});
 const base=location.origin+location.pathname;
 await window.TossPayments(PAY.clientKey).payment({customerKey:user.id}).requestPayment({method:'CARD',amount:{currency:'KRW',value:order.amount},orderId:order.orderId,orderName:order.orderName,successUrl:base+'?pay=success',failUrl:base+'?pay=fail'});};
let payReturnDone=false;
async function handlePayReturn(){if(payReturnDone||DEMO||!user)return;const q=new URLSearchParams(location.search),state=q.get('pay');if(!state)return;payReturnDone=true;
 const clean=()=>history.replaceState(null,'',location.pathname);
 if(state!=='success'){clean();toast('결제가 취소되었거나 실패했어요.'+(q.get('message')?' ('+q.get('message')+')':''));return;}
 const body={paymentKey:q.get('paymentKey'),orderId:q.get('orderId'),amount:Number(q.get('amount'))};clean();
 if(!body.paymentKey||!body.orderId)return;toast('결제를 확인하는 중…');
 try{const {data,error}=await client.functions.invoke('tripkku-pay-confirm',{body});
  if(error||!data?.ok)toast('결제 확인에 실패했어요. 돈이 빠져나갔다면 자동으로 취소돼요. 계속되면 문의해 주세요.');
  else toast('쿠폰 '+data.coupons+'장이 들어왔어요! 지금 '+data.balance+'장 있어요.');}catch(e){toast('결제 확인 실패: '+e.message);}}
/*PAY-END*/
// 푸시 알림. 공개 키(VAPID)는 공개해도 되는 값이고, 비밀 키는 Supabase Edge Function 비밀 값에만 둔다. 비어 있으면 알림 버튼이 보이지 않는다.
const PUSH={publicKey:'BL4H5GJK2fY374w2MZcKv6_pmz4qTXypAs9cPFsi1Mlw32v3d50jCTzMnq9ddVGP1Zs64j-Ke3i2k8ikviF_ygw'};
const pushReady=()=>!!PUSH.publicKey&&!DEMO&&!!user&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const b64ToBytes=v=>{const t=(v+'='.repeat((4-v.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/'),raw=atob(t);return Uint8Array.from(raw,c=>c.charCodeAt(0));};
const bytesToB64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function pushState(){if(!pushReady())return 'off';const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();return sub&&Notification.permission==='granted'?'on':'can';}
async function paintPush(){const b=$('pushToggle');if(!b)return;if(!pushReady()){b.hidden=true;return;}b.hidden=false;const on=(await pushState().catch(()=>'can'))==='on';b.setAttribute('aria-pressed',String(on));b.textContent=on?'🔔 알림 받는 중':'🔕 알림 받기';}
async function togglePush(){if(!pushReady())return;const reg=await navigator.serviceWorker.ready,cur=await reg.pushManager.getSubscription();
 try{if(cur&&Notification.permission==='granted'){await client.rpc('tripkku_push_unsubscribe',{p_endpoint:cur.endpoint});await cur.unsubscribe();toast('이 기기의 알림을 껐어요.');}
  else{const perm=await Notification.requestPermission();if(perm!=='granted'){toast('알림이 차단되어 있어요. 브라우저·기기 설정에서 알림을 허용해 주세요.');return;}
   const sub=cur||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToBytes(PUSH.publicKey)}),j=sub.toJSON();
   const {error}=await client.rpc('tripkku_push_subscribe',{p_endpoint:sub.endpoint,p_p256dh:j.keys?.p256dh||bytesToB64(sub.getKey('p256dh')),p_auth:j.keys?.auth||bytesToB64(sub.getKey('auth'))});
   if(error){await sub.unsubscribe().catch(()=>{});throw error;}toast('이 기기로 알림을 보내 드릴게요.');}}
 catch(e){toast('알림 설정 실패: '+(e?.message||e));}finally{void paintPush();}}
// 일이 생겼다고 서버에 알린다(누구에게 무슨 글을 보낼지는 서버가 정함). 실패해도 앱 동작에는 영향 없음.
const notifyAt=new Map();
function notify(kind,tripId=trip?.id){if(!PUSH.publicKey||DEMO||!user||!tripId)return;const k=kind+':'+tripId,now=Date.now();if(kind==='trip_update'&&now-(notifyAt.get(k)||0)<10*60e3)return;notifyAt.set(k,now);
 client.functions.invoke('tripkku-push',{body:{kind,tripId}}).catch(()=>{});}
window.__tripkku = { notify, coupon, saveTrip, activeDoc, getTrip: () => trip, renderSchedule, getMembers: () => members, getMyId: () => DEMO ? MY_UID : user?.id, getActiveDate: () => activeDate, activeDayEvents, toast, fmtDate, eventEmoji, getTrips: () => trips, isAdmin: () => isBetaAdmin, isOwner: () => isTripOwner(), canManage: () => canManageTrip(), ownerId: () => trip?.owner_id, isDemo: () => DEMO, removeMember: id => removeTripMember(id), leaveTrip: btn => trip && removeTripFromHome(trip.id, trip.owner_id === user?.id ? 'delete' : 'leave', btn), dayCountry: day => inferDayCountryCode(day, tripCountryCode()) };
function normalizeDoc(d){d.meta??={};d.meta.countries??=[tripCountryCode()];d.meta.countries=[...new Set(d.meta.countries.filter(x=>BY_COUNTRY[x]))];d.meta.countries.length||d.meta.countries.push(tripCountryCode());d.days??=[];d.todos??=[];d.notes??='';d.savedPlaces??=[];d.reels??=[];d.expenses??=[];d.bookings??=[];return d;}
function newDoc(meta){return normalizeDoc({meta,days:daysBetween(meta.startDate,meta.endDate).map(date=>({date,title:'자유 일정',events:[]})),todos:[{id:uuid(),title:'항공편과 여권·출입국 서류 확인',done:false},{id:uuid(),title:'현지 인터넷·교통·숙소 예약 확인',done:false}],notes:'',savedPlaces:[],reels:[],expenses:[],bookings:[]});}
const DEFAULT_DEMO_KEY='tripkku-next-demo-v1';
let feedbackReturnScreen='home',isBetaAdmin=false,feedbackEntries=[],adminTripIndex=[];
let budgetFxRates={KRW:1},budgetFxDate='',budgetFxLast=0,budgetFxFetching=false,budgetFxError='';
let tripActionBusy=false;
let hiddenTripIds=new Set();
let pendingInviteJoining=false;
const DEMO_HIDDEN_KEY='tripkku-next-hidden-demo-v1';
let user=null, trips=[],trip=null,revision=0,members=[],personalExpenses=[],privateFiles=[],activeTab='schedule',activeDate='',pendingPlan=null,pendingChatActions=[],chatHistory=[],editingEventId=null,saveQueue=Promise.resolve(),subscription=null,pendingConflict=null,recognition=null,lastTranslatedLang='',pendingEventMapUrl='',selectedBookingFile=null,bookingPendingForEvent=null;
function demoTrips(){try{return JSON.parse(localStorage.getItem(DEFAULT_DEMO_KEY)||'[]');}catch{return [];}}
function setDemoTrips(rows){localStorage.setItem(DEFAULT_DEMO_KEY,JSON.stringify(rows));}
function setBusy(el,busy,label){if(!el)return;el.disabled=busy;if(label)el.textContent=busy?'처리 중…':label;}
function latestMeta(row){return row?.data?.meta||{};}
function updateLocaleHint(){const input=$('newDestination').value.trim();const selected=$('newCountry').value;const guess=suggestCountry(input);
 if(!selected&&guess){$('newCountry').value=guess;$('newCountry').dataset.autoSuggested='yes';}
 if($('newCountry').dataset.autoSuggested==='yes'&&selected&&selected!==guess&&guess){/* never overwrite a manual selection */}
 const code=$('newCountry').value,info=BY_COUNTRY[code];
 $('localeHint').textContent=info?`${info.flag} ${info.name} · ${languageLabel(info.language)} 번역 · ${info.currency} · 여러 국가를 함께 입력하면 일정·언어·통화에 추가됩니다.`:'도시를 입력하면 국가를 추천합니다. 다른 나라가 있으면 쉼표로 함께 적어 주세요.';
}
async function suggestCountryFromAI(){if(DEMO||!user||$('newCountry').value||$('newDestination').value.trim().length<2)return;
 const city=$('newDestination').value.trim();$('localeHint').textContent='🌐 여행 국가를 확인하는 중…';
 try{const {data,error}=await client.functions.invoke('tripkku-ai',{body:{kind:'detect-country',destination:city}});
  if(error||!BY_COUNTRY[data?.countryCode])throw new Error('직접 선택이 필요합니다.');
  if($('newCountry').value||$('newDestination').value.trim()!==city)return;
  $('newCountry').value=data.countryCode;$('newCountry').dataset.autoSuggested='yes';updateLocaleHint();
 }catch{$('localeHint').textContent='국가 자동 판별이 어려워요. 목록에서 국가를 선택해 주세요.';}}
function initCountryPicker(){const opts=COUNTRIES.map(c=>`<option value="${c.code}">${c.flag} ${esc(c.name)}</option>`).join('');$('newCountry').insertAdjacentHTML('beforeend',opts);
 $('newDestination').addEventListener('input',()=>{if($('newCountry').dataset.autoSuggested==='yes')$('newCountry').value='';updateLocaleHint();});
 $('newCountry').addEventListener('change',()=>{$('newCountry').dataset.autoSuggested='no';updateLocaleHint();});
 $('newDestination').addEventListener('blur',()=>void suggestCountryFromAI());
 const today=new Date();today.setDate(today.getDate()+14);const end=new Date(today);end.setDate(end.getDate()+3);
 $('tripStart').value=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 $('tripEnd').value=[end.getFullYear(),String(end.getMonth()+1).padStart(2,'0'),String(end.getDate()).padStart(2,'0')].join('-');
}
const COUNTRY_ALIASES={Italy:'IT',France:'FR',Germany:'DE',Switzerland:'CH',Austria:'AT',Spain:'ES',UK:'GB',England:'GB',Japan:'JP',Korea:'KR',USA:'US',Netherlands:'NL',Belgium:'BE',Portugal:'PT',Czechia:'CZ'};
function parseExtraCountries(raw,primary){const inputs=String(raw||'').split(/[,\n、;]+/).map(s=>s.trim()).filter(Boolean);const result=[primary],unknown=[];
 for(const name of inputs){const lc=name.toLowerCase(),found=COUNTRIES.find(c=>c.name===name||c.code.toLowerCase()===lc||countryAliasMatch(name,c.code));if(found&&!result.includes(found.code))result.push(found.code);else if(!found)unknown.push(name);}
 return {countries:result,unknown};}
function countryAliasMatch(raw,code){return Object.entries(COUNTRY_ALIASES).some(([key,id])=>id===code&&key.toLowerCase()===raw.toLowerCase());}
function itineraryCountries(){return (activeDoc().meta?.countries||[tripCountryCode()]).filter(c=>BY_COUNTRY[c]);}
function countriesText(){return itineraryCountries().map(c=>countryInfo(c).flag+' '+countryInfo(c).name).join(' · ');}
const MOODS=[['happy','😊'],['love','🥰'],['sleepy','😴'],['angry','😡']];
function applyTheme(){const night=localStorage.getItem('tripkku-next-night')==='yes';document.body.classList.toggle('night',night);
 const mood=MOODS.find(x=>x[0]===localStorage.getItem('tripkku-next-mood'))||MOODS[0];
 $('themeToggle').textContent=night?'☀':'☾';$('moodToggle').textContent=mood[1];
 document.querySelectorAll('.hero-earth,.trip-earth').forEach(img=>img.src=`../assets/earth-icon-${night?'dark':'light'}-${mood[0]}-192.png`);}

function oauthReturnError(){
 const params=new URLSearchParams(location.search), hash=new URLSearchParams(location.hash.slice(1));
 const error=params.get('error_description')||hash.get('error_description')||params.get('error')||hash.get('error');
 if(error){if(/Unable to exchange external code/i.test(error))return '구글 로그인 인증코드 교환 실패: Supabase Google Provider의 Client ID / Client Secret과 Google Cloud OAuth callback URI를 확인해 주세요. 인증 상세 원인은 Auth Logs를 확인해 주세요.';return '로그인 오류: '+error.slice(0,160);}
 try{const t=Number(sessionStorage.getItem('tripkku-oauth-pending')||0);if(t&&Date.now()-t<15*60*1000)return 'Google 로그인 후 인증 세션이 없습니다. Supabase Auth Redirect URLs에 /tripkku/next/를 추가하고 브라우저의 사이트 데이터 허용 여부를 확인해 주세요.';}catch(_){}
 return '';
}
async function init(){initCountryPicker();applyTheme();bindHandlers();
 if(DEMO){user={id:MY_UID,user_metadata:{full_name:'체험 사용자'}};$('logoutBtn').hidden=true;$('feedbackTop').hidden=false;$('authError').textContent='';await loadTrips();return;}
 client.auth.onAuthStateChange((event,session)=>{if(session?.user){try{sessionStorage.removeItem('tripkku-oauth-pending');}catch(_){} const changed=user?.id!==session.user.id;user=session.user;$('logoutBtn').hidden=false;$('feedbackTop').hidden=false;if(changed)queueMicrotask(()=>loadTrips());}
  else{user=null;trip=null;trips=[];isBetaAdmin=false;$('logoutBtn').hidden=true;$('feedbackTop').hidden=true;$('adminFeedbackBtn').hidden=true;showScreen('auth');}});
 const {data,error}=await client.auth.getSession();if(error)console.warn('TRIPKKU auth',error.message);
 if(data.session?.user){try{sessionStorage.removeItem('tripkku-oauth-pending');}catch(_){} user=data.session.user;$('logoutBtn').hidden=false;$('feedbackTop').hidden=false;await loadTrips();}else{showScreen('auth');$('authError').textContent=oauthReturnError()||(error?'인증 확인 실패: '+error.message:'');}
}
async function login(provider='google'){try{const redirectTo=new URL('./',location.href).href;try{const invite=new URLSearchParams(location.search).get('invite');if(invite)sessionStorage.setItem('tripkku-next-pending-invite',invite);sessionStorage.setItem('tripkku-oauth-pending',String(Date.now()));}catch(_){} const {error}=await client.auth.signInWithOAuth({provider,options:{redirectTo}});if(error)throw error;}catch(e){$('authError').textContent='로그인 실패: '+e.message;}}
async function loadTrips(){if(!user)return;status(DEMO?'체험 모드':'여행 목록 동기화 중');showScreen('home');try{
 if(DEMO){trips=demoTrips();try{hiddenTripIds=new Set(JSON.parse(localStorage.getItem(DEMO_HIDDEN_KEY)||'[]'));}catch{hiddenTripIds=new Set();}}
 else{
  // Only owned/joined trips appear on the ordinary home screen. Admin-only trips have their own read-only panel.
  const {data:mine,error:memberError}=await client.from('tripkku_trip_members').select('trip_id').eq('user_id',user.id).limit(500);
  if(memberError)throw memberError;
  const ids=[...new Set((mine||[]).map(m=>m.trip_id).filter(Boolean))];
  if(!ids.length)trips=[];
  else{const {data,error}=await client.from('tripkku_trips').select('id,owner_id,invite_code,title,destination,country_code,start_date,end_date,data,revision,updated_at').in('id',ids).order('updated_at',{ascending:false}).limit(100);if(error)throw error;trips=data||[];}
  if(ids.length){
   const {data:rows,error:prefError}=await client.from('tripkku_trip_preferences').select('trip_id').eq('user_id',user.id).in('trip_id',ids).limit(500);
   if(prefError){console.warn('숨긴 여행 정보 조회 실패: SQL 09 적용 필요',prefError);hiddenTripIds=new Set();}
   else hiddenTripIds=new Set((rows||[]).map(row=>row.trip_id));
  }else hiddenTripIds=new Set();
 }
 renderTripList();status(DEMO?'체험 모드 · 서버 저장 안 됨':'여행 목록 준비 완료');void handlePayReturn();void paintPush();await refreshBetaAdminRole();
 let inv=new URLSearchParams(location.search).get('invite');try{inv=inv||sessionStorage.getItem('tripkku-next-pending-invite');}catch(_){} if(inv&&!DEMO&&!pendingInviteJoining){pendingInviteJoining=true;try{try{sessionStorage.setItem('tripkku-next-pending-invite',inv);}catch(_){}history.replaceState({},'',location.pathname);await joinTrip(inv);}finally{pendingInviteJoining=false;}}
 }catch(e){status('Supabase 설정 확인');$('tripList').innerHTML=emptyMessage('새 여행 테이블을 불러올 수 없어요. setup.sql을 SQL Editor에서 실행했는지 확인해 주세요. ('+e.message+')');}
}
// 홈: 최근에 연 여행이 위로. 연 시각은 이 기기에만 기억한다.
const OPENED_KEY='tripkku-next-opened';
function openedMap(){try{return JSON.parse(localStorage.getItem(OPENED_KEY)||'{}')||{};}catch{return {};}}
function markOpened(id){try{const m=openedMap();m[id]=Date.now();localStorage.setItem(OPENED_KEY,JSON.stringify(m));}catch{}}
function localToday(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function tripPhase(t){const today=localToday(),day=s=>Date.parse(s+'T00:00:00Z'),live=window.tripkkuLive;
 if(!dateRE.test(t.start_date||'')||!dateRE.test(t.end_date||''))return {cls:'',label:''};
 if(today<t.start_date){const n=Math.round((day(t.start_date)-day(today))/86400000);return {cls:'soon',label:n===0?'오늘 출발':'D-'+n};}
 if(today>t.end_date)return {cls:'done',label:'다녀온 여행'};
 const n=Math.round((day(today)-day(t.start_date))/86400000)+1;
 return {cls:'now',label:(live?.country&&live.country===t.country_code?'📍 지금 여기 · ':'여행 중 · ')+n+'일 차'};}
function renderTripCard(t,hidden=false){
 const c=countryInfo(t.country_code),mine=t.owner_id===user?.id,phase=tripPhase(t);
 const actions=hidden?`<button class="btn small" type="button" data-unhide-trip="${esc(t.id)}">↩ 다시 표시</button>${mine?`<button class="btn danger small" type="button" data-delete-trip="${esc(t.id)}" aria-label="${esc(t.title)} 여행 영구 삭제">영구 삭제</button>`:`<button class="btn danger small" type="button" data-leave-trip="${esc(t.id)}" aria-label="${esc(t.title)} 여행 나가기">나가기</button>`}`:`${mine?`<button class="btn small subtle" type="button" data-share-trip="${esc(t.id)}">🔗 초대</button>`:''}<button class="btn small subtle" type="button" data-hide-trip="${esc(t.id)}" aria-label="${esc(t.title)} 숨기기">숨기기</button>${mine?'':`<button class="btn small subtle" type="button" data-leave-trip="${esc(t.id)}" aria-label="${esc(t.title)} 여행 나가기">나가기</button>`}`;
 const flagHtml=renderCountryFlag(t.country_code,c.flag);
 const body=`<strong>${flagHtml} ${esc(t.title)}</strong><small>${esc(t.destination)} · ${esc(fmtDate(t.start_date))}~${esc(fmtDate(t.end_date))}</small><small>${phase.label?`<span class="trip-phase ${phase.cls}">${esc(phase.label)}</span> `:''}${mine?'내가 만든 여행':'초대받은 여행'}</small>`;
 return `<div class="trip-card ${hidden?'':'phase-'+(phase.cls||'none')}" data-trip-id="${esc(t.id)}"><div class="trip-card-info">${hidden?body:`<button class="trip-open" type="button" data-open-trip="${esc(t.id)}">${body}</button>`}</div><div class="trip-card-actions">${actions}</div></div>`;
}
function renderTripList(){
 trips.forEach(withInfo);const opened=openedMap(),rank=t=>Math.max(Number(opened[t.id])||0,Date.parse(t.updated_at||'')||0);
 const visible=trips.filter(t=>!hiddenTripIds.has(t.id)).sort((a,b)=>rank(b)-rank(a)),hidden=trips.filter(t=>hiddenTripIds.has(t.id));
 $('tripList').innerHTML=visible.length?visible.map(t=>renderTripCard(t)).join(''):emptyMessage(trips.length?'모든 여행을 숨겼어요. 아래 숨긴 여행 목록에서 다시 표시할 수 있어요.':'아직 여행이 없어요. 위의 ‘＋ 새 여행 만들기’로 첫 여행을 시작해 보세요.');
 $('hiddenTripCount').textContent=String(hidden.length);$('hiddenTripPanel').hidden=!hidden.length;
 $('hiddenTripList').innerHTML=hidden.length?hidden.map(t=>renderTripCard(t,true)).join(''):emptyMessage('숨겨 둔 여행이 없어요.');
 void renderHomeFx();const name=userName();$('homeGreeting').textContent=(name&&name!=='나'?name+'님, ':'')+'어디로 떠나볼까요?';renderHomeLive();
}
// 홈 환율 계산기: 현지 금액을 넣으면 바로 원화로. 통화는 지금 위치 → 여행 중인 여행 → 가장 최근 여행 순으로 고르고, 직접 바꿀 수도 있다.
const homeFx={rates:new Map(),manual:false,rev:(()=>{try{return localStorage.getItem('tripkku-fx-rev')==='1';}catch{return false;}})()}; // rev: 원화를 넣으면 현지 돈으로
function homeFxDefault(){const live=window.tripkkuLive;if(live?.cur&&MONEY.includes(live.cur)&&live.cur!=='KRW')return live.cur;
 const today=localToday(),shown=trips.filter(t=>!hiddenTripIds.has(t.id)),opened=openedMap();
 const pick=shown.find(t=>t.start_date<=today&&today<=t.end_date)||shown.sort((a,b)=>(Number(opened[b.id])||0)-(Number(opened[a.id])||0))[0];
 const cur=pick&&BY_COUNTRY[pick.country_code]?.currency;return cur&&cur!=='KRW'&&MONEY.includes(cur)?cur:'USD';}
async function homeFxRate(code){const live=window.tripkkuLive;if(live?.cur===code&&live.rate>0)return live.rate;
 const hit=homeFx.rates.get(code);if(hit&&Date.now()-hit.when<6*3600*1000)return hit.rate;
 const r=await fetch('https://api.frankfurter.dev/v2/rate/krw/'+code.toLowerCase(),{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);
 const rate=Number((await r.json()).rate);if(!(rate>0))throw new Error('rate');homeFx.rates.set(code,{rate,when:Date.now()});return rate;}
async function renderHomeFx(){const sel=$('fxCurrency'),out=$('fxResult');if(!sel)return;
 if(!sel.options.length)sel.innerHTML=MONEY.filter(c=>c!=='KRW').map(c=>`<option>${c}</option>`).join('');
 if(!homeFx.manual)sel.value=homeFxDefault();
 const code=sel.value,amount=Number(String($('fxAmount').value).replace(/,/g,''));
 const rev=homeFx.rev,box=sel.closest('.home-fx');box?.classList.toggle('rev',rev);$('fxWon').hidden=!rev;
 $('fxAmount').placeholder=rev?'원화 금액':'금액';$('fxAmount').setAttribute('aria-label',rev?'원화 금액':'현지 통화 금액');
 $('fxSwap').setAttribute('aria-label',rev?'현지 통화로 입력하기로 바꾸기':'원화로 입력하기로 바꾸기');
 if(!$('fxAmount').value.trim()){out.textContent=rev?'= ? '+code:'= ? 원';return;}
 if(!Number.isFinite(amount)||amount<0){out.textContent='숫자만 입력해 주세요';return;}
 try{const rate=await homeFxRate(code);if(sel.value!==code||homeFx.rev!==rev)return;
  out.textContent=rev?'≈ '+(amount*rate).toLocaleString('ko-KR',{maximumFractionDigits:amount*rate>=100?0:2})+' '+code:'≈ '+Math.round(amount/rate).toLocaleString('ko-KR')+'원';}
 catch{out.textContent='환율을 불러오지 못했어요';}}
// 홈 인사 카드: 위치를 켰으면 지금 있는 곳·날씨·환율을, 아니면 켜는 버튼을 보여 준다(위치는 이 기기에서만 쓰고 저장하지 않는다).
function renderHomeLive(){const el=$('homeLive'),live=window.tripkkuLive;if(!el)return;
 if(live?.country){let place=live.country;try{place=new Intl.DisplayNames(['ko'],{type:'region'}).of(live.country)||place;}catch{}
  el.textContent='📍 지금 '+place+(live.city?' · '+live.city:'')+[live.temp,live.fx].filter(Boolean).map(x=>'  ·  '+x).join('');el.classList.add('on');}
 else{el.textContent=live?.pending?'📍 위치 확인 중…':'📍 내 위치를 켜면 지금 있는 곳의 날씨·환율을 보여 줘요';el.classList.remove('on');}}
async function setTripHidden(id,hide,button){
 if(!user||!trips.some(t=>t.id===id))return;
 setBusy(button,true);const snapshot=new Set(hiddenTripIds);
 try{
  if(DEMO){hide?hiddenTripIds.add(id):hiddenTripIds.delete(id);localStorage.setItem(DEMO_HIDDEN_KEY,JSON.stringify([...hiddenTripIds]));}
  else if(hide){const {error}=await client.from('tripkku_trip_preferences').upsert({trip_id:id,user_id:user.id},{onConflict:'user_id,trip_id'});if(error)throw error;hiddenTripIds.add(id);}
  else{const {error}=await client.from('tripkku_trip_preferences').delete().eq('trip_id',id).eq('user_id',user.id);if(error)throw error;hiddenTripIds.delete(id);}
  renderTripList();toast(hide?'여행을 숨겼어요. 원본은 그대로예요.':'여행을 다시 목록에 표시했어요.');
 }catch(e){hiddenTripIds=snapshot;toast('숨기기/복원 실패: '+e.message+' · Supabase SQL 09 적용을 확인해 주세요.');}
 finally{if(button?.isConnected)setBusy(button,false);}
}
// 확인은 딱 한 번. 예전처럼 제목을 다시 타이핑하게 하지 않는다.
function confirmTripRemoval(t,owner){
 return owner
  ? confirm(`'${t.title}' 여행을 삭제할까요?\n\n일정·공용 기록·내 개인 예약파일/지출이 함께 삭제되며 복구할 수 없습니다.`)
  : confirm(`'${t.title}' 여행에서 나갈까요?\n\n여행 원본과 친구들의 일정은 그대로 남고, 내 접근 권한만 해제됩니다.`);
}
// 서버 쪽 삭제·나가기. 모두 RLS 안에서 동작한다:
//  · 만든 사람은 자기 여행만, 참여자는 자기 멤버 행만 지울 수 있다.
//  · 새 RPC가 아직 없으면(배포 전 환경) 테이블 직접 삭제로 한 번 더 시도한다.
async function deleteOwnedTrip(id){
 const viaRpc=await client.rpc('tripkku_delete_trip',{p_trip:id});
 if(!viaRpc.error)return 'rpc';
 const missing=/could not find the function|does not exist|PGRST202/i.test(viaRpc.error.message||'');
 if(!missing)throw new Error(viaRpc.error.message);
 const {data,error}=await client.from('tripkku_trips').delete().eq('id',id).select('id');
 if(error)throw new Error(error.message);
 if(!data?.length)throw new Error('DELETE_NOT_PERMITTED');
 return 'table';
}
async function leaveSharedTrip(id){
 const viaRpc=await client.rpc('tripkku_leave_trip',{p_trip:id});
 if(!viaRpc.error)return 'rpc';
 if(!/could not find the function|does not exist|PGRST202/i.test(viaRpc.error.message||''))throw new Error(viaRpc.error.message);
 const fallback=await client.rpc('tripkku_remove_member',{p_trip_id:id,p_member_id:user.id});
 if(!fallback.error)return 'member';
 const {data,error}=await client.from('tripkku_trip_members').delete().eq('trip_id',id).eq('user_id',user.id).select('trip_id');
 if(error)throw new Error(error.message);
 if(!data?.length)throw new Error('LEAVE_NOT_PERMITTED');
 return 'table';
}
async function hideTripQuiet(id){
 if(DEMO){hiddenTripIds.add(id);localStorage.setItem(DEMO_HIDDEN_KEY,JSON.stringify([...hiddenTripIds]));renderTripList();return;}
 const {error}=await client.from('tripkku_trip_preferences').upsert({trip_id:id,user_id:user.id},{onConflict:'user_id,trip_id'});
 if(error)throw error;
 hiddenTripIds.add(id);renderTripList();
}
async function removeTripFromHome(id,action,button){
 const t=trips.find(x=>x.id===id);if(!t||tripActionBusy)return;
 const isOwner=t.owner_id===user?.id;
 if((action==='delete')!==isOwner){toast('내가 만든 여행만 삭제할 수 있어요.');return;}
 if(!confirmTripRemoval(t,isOwner))return;
 tripActionBusy=true;setBusy(button,true,isOwner?'삭제':'나가기');status(isOwner?'여행을 삭제하는 중…':'여행에서 나가는 중…');
 try{
  if(DEMO){if(!isOwner)throw new Error('체험 모드에서는 여행 나가기를 지원하지 않아요.');setDemoTrips(demoTrips().filter(x=>x.id!==id));}
  else if(isOwner)await deleteOwnedTrip(id);
  else await leaveSharedTrip(id);
  hiddenTripIds.delete(id);
  if(DEMO)localStorage.setItem(DEMO_HIDDEN_KEY,JSON.stringify([...hiddenTripIds]));
  if(trip?.id===id){trip=null;if(subscription){void client.removeChannel(subscription);subscription=null;}}
  await loadTrips();toast(isOwner?'여행을 삭제했습니다.':'여행에서 나왔습니다.');
 }catch(e){
  const blocked=/NOT_PERMITTED/.test(e.message||'');
  if(blocked){
   // 서버가 행 삭제를 막는 환경(권한 SQL 미적용)에서도 목록에서는 사라지게 하고, 이유를 그대로 알린다.
   try{await hideTripQuiet(id);}catch(_){}
   toast(isOwner?'목록에서 숨겼어요. 서버 원본까지 지우려면 Supabase에 sql/2026-11-11_trip_delete.sql을 한 번 실행해 주세요.':'나갈 권한이 없어 목록에서만 숨겼어요.');
  }else toast((isOwner?'삭제':'나가기')+' 실패: '+e.message);
  status('작업 실패 · 다시 시도해 주세요.');
 }finally{tripActionBusy=false;if(button?.isConnected)setBusy(button,false,isOwner?'삭제':'나가기');}
}

async function createTripFromForm(e){e.preventDefault();if(!user)return toast('먼저 로그인해 주세요.');const f=e.currentTarget;const d=new FormData(f);
 const destination=String(d.get('destination')||'').trim(),country=String(d.get('country')||'');
 const start=String(d.get('start')||''),end=String(d.get('end')||''),dates=daysBetween(start,end);
 if(destination.length<2||!BY_COUNTRY[country])return toast('여행지와 국가를 확인해 주세요.');
 if(!dates.length)return toast('여행 기간은 1~14일 사이로 설정해 주세요.');
 const other=parseExtraCountries(d.get('additionalCountries'),country);if(other.unknown.length)return toast('국가 이름을 확인해 주세요: '+other.unknown.join(', '));
 const meta={countryCode:country,countries:other.countries,travelRoute:String(d.get('travelRoute')||'').slice(0,350),destination,startDate:start,endDate:end,travelers:Number(d.get('travelers'))||2,style:String(d.get('style')),pace:String(d.get('pace')),
 budget:String(d.get('budget')||'').slice(0,60),mustVisit:String(d.get('mustVisit')||'').slice(0,900),constraints:String(d.get('constraints')||'').slice(0,1100),language:countryInfo(country).language};
 const title=destination+' '+dates.length+'일 여행',doc=newDoc(meta),btn=$('newTripSubmit');setBusy(btn,true);
 try{let id;
 if(DEMO){id=uuid();trips.unshift({id,owner_id:MY_UID,invite_code:'demo-only',title,country_code:country,destination,start_date:start,end_date:end,data:doc,revision:0,updated_at:new Date().toISOString()});setDemoTrips(trips);}
 else{const {data,error}=await client.rpc('tripkku_create_trip',{p_title:title,p_country:country,p_destination:destination,p_start:start,p_end:end,p_data:doc});if(error)throw error;id=data;await loadTrips();notify('new_trip',id);}
 await openTrip(id);toast('여행이 생성되었습니다. 일정 추천을 시작합니다.');await generatePlan(true);
 }catch(err){toast('여행 생성 실패: '+err.message);}finally{setBusy(btn,false,'✨ 여행 만들고 추천 일정 받기');}}
function inviteTokenFromInput(raw){
 const value=String(raw||'').trim();
 try{const url=new URL(value);return String(url.searchParams.get('invite')||'').toLowerCase();}
 catch{return value.toLowerCase();}
}
async function joinTrip(raw){
 const token=inviteTokenFromInput(raw);
 if(!/^[0-9a-f]{32}$/.test(token)){try{sessionStorage.removeItem('tripkku-next-pending-invite');}catch(_){}toast('초대 링크 또는 32자리 초대 코드를 확인해 주세요.');return false;}
 if(DEMO){toast('체험 모드에서는 초대에 참여할 수 없어요.');return false;}
 const nickname=String($('joinNickname')?.value||'').trim().slice(0,30);
 try{
  const {data:id,error}=await client.rpc('tripkku_accept_share_link',{p_token:token,p_name:nickname||null});
  if(error)throw error;
  try{sessionStorage.removeItem('tripkku-next-pending-invite');}catch(_){}
  toast('🎉 초대받은 여행에 참여했어요!');await loadTrips();if(id){await openTrip(id);notify('member_joined',id);}
  return true;
 }catch(e){try{sessionStorage.removeItem('tripkku-next-pending-invite');}catch(_){}toast('초대 참여 실패: '+e.message+' · 새 링크를 요청하거나 카카오 로그인을 확인해 주세요.');return false;}
}

async function openTrip(id){if(!user)return;status('여행 데이터 불러오는 중');if(subscription){await client.removeChannel(subscription);subscription=null;}
 try{if(DEMO){trip=demoTrips().find(t=>t.id===id);if(!trip)throw new Error('여행을 찾을 수 없습니다.');members=[{user_id:MY_UID,display_name:'나'}];privateFiles=[];personalExpenses=[];}
 else{const {data,error}=await client.from('tripkku_trips').select('*').eq('id',id).single();if(error)throw error;trip=data;
  const [m,p,f]=await Promise.all([client.from('tripkku_trip_members').select('user_id,display_name').eq('trip_id',id),
   client.from('tripkku_private_expenses').select('*').eq('trip_id',id).order('created_at',{ascending:false}),
   client.from('tripkku_private_files').select('*').eq('trip_id',id).order('created_at',{ascending:false})]);
  members=m.data||[];personalExpenses=p.data||[];privateFiles=f.data||[];
  subscription=client.channel('tripkku-next-'+id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'tripkku_trips'},evt=>{
   if(evt.new?.id===trip?.id&&evt.new.revision>revision)void refreshTripFromCloud();}).subscribe();}
 if(!trip)throw new Error('여행을 찾을 수 없습니다.');normalizeDoc(trip.data);revision=trip.revision||0;
 withInfo(trip);activeDate=todayInTrip()||tripDates()[0]||'';scrollDayTab=true;window.tripkkuSetTravelCurrency?.(countryInfo(trip.country_code)?.currency||'USD');activeTab='schedule';pendingPlan=null;pendingChatActions=[];chatHistory=[];selectedBookingFile=null;bookingPendingForEvent=null;showScreen('trip');renderAll();chooseTab('schedule');
 localStorage.setItem('tripkku-next-last-trip',id);markOpened(id);window.scrollTo({top:0,behavior:'auto'});status(DEMO?'체험 모드':'친구와 저장 연결됨 ✓');
 }catch(e){toast('여행 열기 실패: '+e.message);showScreen('home');}}
async function refreshTripFromCloud(){if(!trip||DEMO)return;
 const {data,error}=await client.from('tripkku_trips').select('*').eq('id',trip.id).single();
 if(!data&&(error?.code==='PGRST116'||error?.code==='42501'||error?.status===403)){
  toast('이 여행의 접근 권한이 해제되었습니다.');goHome();return;
 }
 if(error||!data||data.revision<=revision)return;
 trip=data;revision=data.revision;normalizeDoc(trip.data);renderAll();status('공동 데이터 갱신됨 ✓');}
async function saveTrip(update,success='저장 완료'){if(!trip)throw new Error('활성 여행 없음');
 const task=async()=>{status(DEMO?'체험 내용 저장 중':'공동 저장 중…');
  for(let retry=0;retry<5;retry++){
   const draft=clone(trip.data);normalizeDoc(draft);update(draft);
   if(JSON.stringify(draft).length>300000)throw new Error('여행 데이터가 너무 큽니다. 파일을 첨부함으로 옮기세요.');
   if(DEMO){trip.data=draft;trip.revision=(trip.revision||0)+1;revision=trip.revision;trip.updated_at=new Date().toISOString();const list=demoTrips().map(x=>x.id===trip.id?trip:x);setDemoTrips(list);renderAll();status('체험 저장됨');toast(success);return;}
   const {data:newRev,error}=await client.rpc('tripkku_save_trip',{p_id:trip.id,p_data:draft,p_revision:revision});
   if(!error){trip.data=draft;revision=Number(newRev);trip.revision=revision;renderAll();status('공동 저장 완료 ✓');toast(success);if(members.length>1)notify('trip_update');return;}
   if((error.message||'').includes('TRIPKKU_VERSION_CONFLICT')){
    // 다른 사람(또는 다른 탭)이 먼저 저장했다: 최신본을 다시 읽고 내 변경만 다시 적용한다.
    await new Promise(r=>setTimeout(r,90*(retry+1)));
    const {data:latest,error:readError}=await client.from('tripkku_trips').select('*').eq('id',trip.id).single();
    if(readError)throw readError;trip=latest;revision=latest.revision;continue;
   }
   throw error;
  }
  throw new Error('다른 기기에서 동시에 수정 중이에요. 잠시 후 다시 시도해 주세요.');
 };
 const p=saveQueue.then(task);saveQueue=p.catch(e=>{status('저장 오류');toast('저장 실패: '+e.message);console.error(e);});return p;}
// ---------- 여행 정보 수정 ----------
let editCountries=[];
function paintEditCountries(){$('tripEditCountries').innerHTML=editCountries.map((c,i)=>`<span class="chip country-chip">${renderCountryFlag(c,countryInfo(c).flag)} ${esc(countryInfo(c).name)}${i===0?' <small>기본</small>':''}${editCountries.length>1?`<button type="button" data-remove-country="${esc(c)}" aria-label="${esc(countryInfo(c).name)} 빼기">×</button>`:''}${i>0?`<button type="button" data-first-country="${esc(c)}" aria-label="${esc(countryInfo(c).name)}를 기본으로">↑</button>`:''}</span>`).join('');
 $('tripEditAdd').innerHTML='<option value="">추가할 국가 선택</option>'+COUNTRIES.filter(c=>!editCountries.includes(c.code)).map(c=>`<option value="${c.code}">${c.flag} ${esc(c.name)}</option>`).join('');}
function openTripEdit(){if(!trip)return;const f=$('tripEditForm'),m=activeDoc().meta||{};
 f.elements.title.value=trip.title||'';f.elements.destination.value=trip.destination||'';f.elements.start.value=trip.start_date||'';f.elements.end.value=trip.end_date||'';
 f.elements.travelRoute.value=m.travelRoute||'';f.elements.mustVisit.value=m.mustVisit||'';f.elements.constraints.value=m.constraints||'';
 editCountries=[...itineraryCountries()];paintEditCountries();$('tripEditDialog').showModal();}
async function saveTripEdit(e){e.preventDefault();const f=e.currentTarget,title=f.elements.title.value.trim(),destination=f.elements.destination.value.trim(),start=f.elements.start.value,end=f.elements.end.value,dates=daysBetween(start,end);
 if(!title||destination.length<2)return toast('여행 이름과 여행지를 확인해 주세요.');if(!dates.length)return toast('여행 기간은 1~14일 사이로 설정해 주세요.');if(!editCountries.length)return toast('방문 국가를 하나 이상 골라 주세요.');
 const lost=(activeDoc().days||[]).filter(d=>!dates.includes(d.date)&&(activeDayEvents(d).length||d.events?.length));
 if(lost.length&&!confirm(`기간에서 빠지는 ${lost.length}일(${lost.map(d=>fmtDate(d.date)).join(', ')})의 일정이 삭제돼요. 계속할까요?`))return;
 const btn=$('tripEditSave');setBusy(btn,true,'저장');
 try{await saveTrip(d=>{d.meta.info={title:title.slice(0,80),destination:destination.slice(0,120),start,end};d.meta.destination=destination;d.meta.startDate=start;d.meta.endDate=end;
   const old=d.meta.countries?.[0];d.meta.countries=[...editCountries];d.meta.countryCode=editCountries[0];if(old!==editCountries[0])d.meta.language=countryInfo(editCountries[0]).language;
   d.meta.travelRoute=f.elements.travelRoute.value.trim().slice(0,350);d.meta.mustVisit=f.elements.mustVisit.value.trim().slice(0,900);d.meta.constraints=f.elements.constraints.value.trim().slice(0,1100);
   d.days=dates.map(date=>d.days.find(x=>x.date===date)||{date,title:'자유 일정',events:[]});},'여행 정보를 수정했어요.');
  $('tripEditDialog').close();if(!tripDates().includes(activeDate))activeDate=tripDates()[0]||'';renderAll();}
 catch(err){toast('수정 실패: '+err.message);}finally{setBusy(btn,false,'저장');}}
function renderIntro(){const c=currentCountry(),d=activeDoc(),lang=d.meta?.language||c.language;
 $('activeTripTitle').textContent=trip.title;$('activeTripSummary').textContent=trip.destination+' · '+fmtDate(trip.start_date)+' ~ '+fmtDate(trip.end_date)+' · '+tripDates().length+'일';
 $('activeCountry').textContent=countriesText();$('activeLanguage').textContent='번역: '+languageLabel(lang);$('activeCurrency').textContent='통화: '+[...new Set(itineraryCountries().map(code=>BY_COUNTRY[code].currency))].join(' · ');
 $('inviteTop').hidden=!canManageTrip();}
function chooseTab(tab){activeTab=tab;document.querySelectorAll('#mainNav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
 document.querySelectorAll('.workspace-page').forEach(x=>x.hidden=x.id!==tab+'Page');if(tab==='assistant')renderTranslatorConfig();if(tab==='budget')void ensureBudgetFxRates();}
function renderAll(){if(!trip)return;withInfo(trip);renderIntro();renderSchedule();renderTodos();renderBudget();renderPlaces();renderBookings();renderTranslatorConfig();renderChat();renderAffiliateWidgets();}
function goHome(){if(trip){trip=null;pendingPlan=null;}if(subscription){void client.removeChannel(subscription);subscription=null;}
 $('inviteTop').hidden=true;showScreen(user?'home':'auth');if(user)void loadTrips();window.scrollTo({top:0,behavior:'smooth'});}
function isTripOwner(){return Boolean(!DEMO&&user&&trip&&trip.owner_id===user.id);}
// 트립꾸 관리자(tripkku_beta_admins)는 모든 여행에서 만든 사람과 같은 권한을 가진다.
function canManageTrip(){return isTripOwner()||Boolean(!DEMO&&user&&trip&&isBetaAdmin);}
async function copyTextSafe(value){
 try{await navigator.clipboard.writeText(value);return true;}
 catch(_){prompt('이 링크를 복사하세요',value);return false;}
}
async function copyInvite(){
 if(!isTripOwner())return toast('여행을 만든 사람만 초대할 수 있어요.');
 $('inviteCreatedBox').hidden=true;$('inviteStatus').textContent='초대 링크 준비 중…';
 renderInviteMembers();$('inviteDialog').showModal();
 await createShareInvite(null,false);
}
function renderInviteMembers(){
 const box=$('inviteMemberList');
 box.innerHTML=members.length?members.map(m=>`<div class="invite-member-row"><div><strong>${esc(m.display_name||'여행자')} ${m.user_id===trip?.owner_id?'👑 (여행 만든 사람)':''}</strong><p class="tiny">${m.user_id===user?.id?'나 · ':''}공동 수정 가능</p></div>${isTripOwner()&&m.user_id!==trip.owner_id?`<button type="button" class="btn danger small" data-remove-member="${esc(m.user_id)}">참여 제외</button>`:''}</div>`).join(''):emptyMessage('아직 참여한 친구가 없어요.');
}
async function createShareInvite(event,rotate=false){
 event?.preventDefault();if(!isTripOwner())return;
 if(rotate&&!confirm('이전 초대 링크를 무효화하고 새 링크를 만들까요? 이미 참여한 친구는 계속 이용할 수 있어요.'))return;
 const btn=rotate?$('inviteRotateBtn'):$('inviteCreateBtn');setBusy(btn,true);
 try{
  if(DEMO)throw new Error('실제 로그인 후 사용할 수 있습니다.');
  const {data:token,error}=await client.rpc('tripkku_create_share_link',{p_trip_id:trip.id,p_rotate:rotate});
  if(error)throw error;
  if(!/^[0-9a-f]{32}$/.test(token||''))throw new Error('초대 코드 생성에 실패했습니다.');
  const link=new URL('./',location.href);link.searchParams.set('invite',token);
  $('inviteCreatedLink').value=link.href;$('inviteCreatedBox').hidden=false;
  const copied=await copyTextSafe(link.href);
  $('inviteStatus').textContent=(copied?'✅ 링크가 복사됐어요. 카카오톡으로 보내주세요.':'🔗 링크를 길게 눌러 복사해 주세요.')+' · 30일 유효';
 }catch(e){$('inviteStatus').textContent='초대 링크 생성 실패: '+e.message+' · SQL 09 적용을 확인해 주세요.';}
 finally{if(btn?.isConnected)setBusy(btn,false);}
}
async function removeTripMember(target){
 if(!canManageTrip()||target===user.id||target===trip.owner_id)return;
 const person=members.find(x=>x.user_id===target);
 if(!person||!confirm((person.display_name||'친구')+'의 이 여행 접근·수정 권한을 없앨까요?'))return;
 const {error}=isTripOwner()?await client.rpc('tripkku_remove_member',{p_trip_id:trip.id,p_member_id:target}):await client.rpc('tripkku_admin_remove_member',{p_trip:trip.id,p_member:target});
 if(error)return toast('참여자 제외 실패: '+error.message);
 members=members.filter(m=>m.user_id!==target);renderInviteMembers();renderIntro();toast('해당 참여자의 접근·수정 권한을 해제했습니다.');
}

async function aiCall(kind,payload={}){if(DEMO)throw new Error('체험 모드에서는 실시간 AI가 제공되지 않습니다. 로그인 후 이용해 주세요.');
 const {data,error}=await client.functions.invoke('tripkku-ai',{body:{kind,tripId:trip.id,...payload}});
 if(error){const detail=typeof data?.error==='string'?data.error:'Edge Function이 준비되지 않았습니다. tripkku-ai 배포를 확인하세요.';throw new Error(detail);}
 if(data?.error)throw new Error(data.error);return data;}
const AI_STAGES=['🧭 1/3 여행지·날짜 정보를 분석하는 중…','🗺 2/3 동선과 식사·휴식 시간을 배치하는 중…','📋 3/3 일정표를 정리하는 중…'];
// 오래 걸리는 AI 호출에서 화면이 멈춘 것처럼 보이지 않게 단계 안내를 돌려준다.
function startAiStages(doneLabel){
 const btn=$('regeneratePlan');let i=0;
 const paint=()=>{const text=AI_STAGES[Math.min(i,AI_STAGES.length-1)];status(text);if(btn?.isConnected)btn.textContent=text;i++;};
 if(btn?.isConnected)btn.textContent=AI_STAGES[0];else status(AI_STAGES[0]);
 const id=setInterval(paint,8000);
 return ()=>{clearInterval(id);if(btn?.isConnected)btn.textContent=doneLabel;};
}
function withTimeout(promise,ms,message){
 let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms);});
 return Promise.race([promise,timeout]).finally(()=>clearTimeout(timer));
}
// 로그인 없는 화면(웹 체험·토스 미니앱): 손님용 함수(tripkku-plan-guest, 횟수 제한 있음)에서 실제 AI 동선을 받는다. 여행이 서버에 없어서 여행 정보를 같이 보낸다.
async function guestPlan(){const m=activeDoc().meta||{};
 const r=await fetch(CONFIG.url+'/functions/v1/tripkku-plan-guest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({destination:trip.destination,country:trip.country_code,start:trip.start_date,end:trip.end_date,
  meta:{travelers:m.travelers,style:m.style,pace:m.pace,budget:m.budget,mustVisit:m.mustVisit,constraints:m.constraints,travelRoute:m.travelRoute,countries:m.countries}})});
 const d=await r.json().catch(()=>null);if(!r.ok||!d?.plan)throw new Error(d?.error||'guest plan '+r.status);return d.plan;}
async function generatePlan(afterCreate=false){if(!trip)return;const btn=$('regeneratePlan');setBusy(btn,true);
 const stopStages=startAiStages('✨ AI 동선 다시 추천');
 try{if(DEMO){pendingPlan=await withTimeout(guestPlan(),70000,'AI 응답 시간 초과').catch(()=>null);if(!pendingPlan){const raw=activeDoc().meta.mustVisit.split(/[,\n、]/).map(x=>x.trim()).filter(Boolean).slice(0,12);
  const dates=tripDates(),city=String(trip.destination||'').split(/[,/→]/)[0].trim()||'여행지';
  pendingPlan={summary:window.TRIPKKU_PLATFORM==='toss'?'예시 일정이에요. 가고 싶은 곳을 추가하거나 바꿔서 나만의 일정으로 만들어 보세요.':'체험용 예시 일정이에요. 로그인하면 AI가 여행지에 맞춰 실제 동선을 짜 줘요.',tips:['실제 이동시간·영업시간은 Google 지도에서 확인하세요.'],days:dates.map((date,i)=>{const mine=raw.slice(i*2,i*2+2);
   return {date,title:(i+1)+'일 차 · 예시 일정',events:(mine.length?mine.map(n=>[n,n,'visit']):[[city+' 구경',city,'visit'],[city+' 맛집',city,'food']]).map(([title,place,kind],j)=>({start:j?'13:00':'10:00',end:j?'14:00':'11:30',title,place,note:'예시 일정이에요. 실제 이동시간을 확인하세요.',kind}))};})};}}
  else{const {plan}=await withTimeout(aiCall('plan',{request:(activeDoc().meta.constraints||'')+'\n꼭 가고 싶은 곳: '+(activeDoc().meta.mustVisit||'')}),70000,'AI 응답이 70초를 넘어 멈췄어요. 잠시 후 다시 시도해 주세요.');pendingPlan=plan;}
  renderPlanPreview();if(!afterCreate)toast('AI 추천 일정이 준비됐어요. 적용 전에 확인해 주세요.');chooseTab('schedule');
 }catch(e){toast('AI 추천 오류: '+e.message);if(afterCreate)toast('여행은 저장됐어요. AI 추천은 나중에 다시 실행할 수 있어요.');}
 finally{stopStages();setBusy(btn,false,'✨ AI 동선 다시 추천');}}
function renderPlanPreview(){const box=$('planPreview');if(!pendingPlan){box.hidden=true;return;}box.hidden=false;
 const planned=(pendingPlan.days||[]).map(x=>{const es=Array.isArray(x.events)?x.events:[];
 const waypoints=es.filter(e=>e.place&&e.kind!=='move').map(e=>e.place);const route=routeForStops(waypoints);
 return `<article class="plan-day"><div class="plan-day-head"><strong>🗓 ${esc(fmtDate(x.date))} · ${esc(x.title)}</strong>${route?`<a target="_blank" rel="noopener noreferrer" href="${esc(route)}">🗺 Google 지도 경로 ↗</a>`:''}</div><div class="plan-day-events">${es.map(e=>`<div class="plan-stop"><span class="plan-time">${esc(e.start)}</span><span class="plan-emoji">${esc(eventEmoji(e))}</span><div><b>${esc(e.title)}</b><p>${esc(e.note||'간단한 방문 추천')}</p>${e.place?`<a target="_blank" rel="noopener noreferrer" href="${esc(mapUrl(e.place))}">📍 ${esc(e.place)} · 지도 보기 ↗</a>`:''}</div></div>`).join('')}</div></article>`;}).join('');
 box.innerHTML=`<h3>✨ AI 추천 동선 · 미리보기</h3><p class="muted">${esc(pendingPlan.summary||'일정 추천')}</p><div class="plan-day-list">${planned}</div><p class="tiny">${esc((pendingPlan.tips||[]).join(' · '))}</p><div class="draft-actions"><button class="btn primary" id="applyPlan">이 일정 적용</button><button class="btn" id="dismissPlan">나중에 적용</button></div>`;
 $('applyPlan').addEventListener('click',()=>void applyPlan());$('dismissPlan').addEventListener('click',()=>{pendingPlan=null;renderPlanPreview();});}
async function applyPlan(){if(!pendingPlan)return;
 const old=activeDoc().days||[];const oldRegular=old.some(d=>d.events?.some(e=>!e.bookingId));
 if(oldRegular&&!confirm('기존 일반 일정을 AI 추천으로 교체할까요? 항공·열차 등 예약 일정은 유지됩니다.'))return;
 const days=clone(pendingPlan.days).map(d=>{const fixed=old.find(x=>x.date===d.date)?.events?.filter(e=>e.bookingId)||[];
  const recommendations=d.events.filter(e=>!fixed.some(b=>e.start<b.end&&e.end>b.start));
  return {...d,events:[...fixed,...recommendations.map(e=>({id:uuid(),...e}))].sort((a,b)=>a.start.localeCompare(b.start))};});
 const skipped=(pendingPlan.days||[]).reduce((a,d)=>a+d.events.length,0)-days.reduce((a,d)=>a+d.events.length,0)+old.reduce((a,d)=>a+(d.events?.filter(e=>e.bookingId).length||0),0);
 await saveTrip(d=>{d.days=days;},skipped>0?`예약 시간과 겹치는 추천 ${skipped}개를 제외하고 적용했습니다.`:'AI 추천 일정을 적용했습니다.');pendingPlan=null;renderPlanPreview();}
function routeForStops(rawStops){const stops=[...new Set(rawStops.filter(Boolean).map(x=>String(x).trim()))].slice(0,5);
 if(stops.length<2)return stops.length===1?mapUrl(stops[0]):'';
 return 'https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(stops[0])+'&destination='+encodeURIComponent(stops.at(-1))+(stops.length>2?'&waypoints='+stops.slice(1,-1).map(encodeURIComponent).join('%7C'):'');}
function routeForDay(events){return routeForStops(events.filter(e=>e.place&&e.kind!=='move').map(e=>e.place));}
function activeDayEvents(day){
 if(!day)return [];
 if(Array.isArray(day.plans)&&day.plans.length>0){
  const idx=Math.min(Math.max(0,Number(day.activePlan)||0),day.plans.length-1);
  return day.plans[idx]?.events||day.plans[0]?.events||day.events||[];
 }
 return day.events||[];
}

function renderSchedule(){const dates=tripDates();if(!dates.includes(activeDate))activeDate=dates[0];
 $('dayTabs').innerHTML=dates.map((date,i)=>{const row=activeDoc().days.find(d=>d.date===date);const dayCode=inferDayCountryCode(row,tripCountryCode());const flagHtml=renderCountryFlag(dayCode,countryInfo(dayCode).flag);return `<button data-day="${date}" class="${date===activeDate?'active':''}">${flagHtml} ${esc(fmtDate(date))}<br><small>${i+1}일 차</small></button>`;}).join('');
 $('dayTabs').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{activeDate=b.dataset.day;renderSchedule();renderTranslatorConfig();renderIntro();}));
 if(scrollDayTab){scrollDayTab=false;const a=$('dayTabs').querySelector('button.active');if(a)requestAnimationFrame(()=>a.scrollIntoView({block:'nearest',inline:'center'}));} // 오늘 일차 탭이 화면에 보이게
 const day=activeDoc().days.find(d=>d.date===activeDate);
 const planArea=$('planPickerArea');
 if(planArea){
  // 하루 일정 여러 안(1안/2안…): 누구나 '＋ 새 안'으로 지금 일정을 복사해 다른 안을 만들고 전환할 수 있다.
  if(day){
   const plans=Array.isArray(day.plans)&&day.plans.length?day.plans:[{title:'1안',hint:'',events:day.events||[]}];
   const currentIdx=Math.min(Math.max(0,Number(day.activePlan)||0),plans.length-1);
   planArea.innerHTML=`<div class="plan-picker" id="planPicker" aria-label="${esc(day.title||'')} 일정 선택"><div class="plan-buttons" role="group" aria-label="일정 안 선택">${plans.map((p,idx)=>`<button class="plan-button ${idx===currentIdx?'active':''}" type="button" data-plan-idx="${idx}" aria-pressed="${idx===currentIdx}"><b>${esc(p.title||`${idx+1}안`)}</b><small>${esc(p.hint||`일정 ${(p.events||[]).length}개`)}</small></button>`).join('')}${plans.length<4?`<button class="plan-button plan-add" type="button" data-plan-add><b>＋ 새 안 만들기</b><small>지금 일정을 복사해 ${plans.length+1}안으로</small></button>`:''}</div>${plans.length>1?`<div class="plan-tools"><button type="button" class="btn small subtle" data-plan-rename>✏️ 이름 바꾸기</button><button type="button" class="btn small subtle" data-plan-remove>🗑 이 안 삭제</button></div>`:''}</div>`;
   const withDay=fn=>d=>{const t=d.days.find(x=>x.date===activeDate);if(!t)return;if(!Array.isArray(t.plans)||!t.plans.length)t.plans=[{title:'1안',hint:'',events:clone(t.events||[])}];t.activePlan=Math.min(Math.max(0,Number(t.activePlan)||0),t.plans.length-1);fn(t);t.events=clone(t.plans[t.activePlan].events||[]);};
   planArea.querySelectorAll('[data-plan-idx]').forEach(b=>b.addEventListener('click',()=>{
    const idx=Number(b.dataset.planIdx);if(idx===currentIdx)return;
    void saveTrip(withDay(t=>{t.activePlan=idx;}),`${plans[idx]?.title||idx+1+'안'} 일정으로 전환했습니다.`).then(()=>renderSchedule());
   }));
   planArea.querySelector('[data-plan-add]')?.addEventListener('click',()=>{
    void saveTrip(withDay(t=>{const n=t.plans.length+1;t.plans.push({title:`${n}안`,hint:'',events:clone(t.plans[t.activePlan].events||[]).map(e=>({...e,id:uuid()}))});t.activePlan=t.plans.length-1;}),`${plans.length+1}안을 만들었어요. 일정을 자유롭게 고쳐 보세요.`).then(()=>renderSchedule());
   });
   planArea.querySelector('[data-plan-rename]')?.addEventListener('click',async()=>{
    const cur=plans[currentIdx];const name=(await Promise.resolve(prompt('이 안의 이름 (예: 비 오는 날 안)',cur?.title||'')))?.trim();if(!name)return;
    void saveTrip(withDay(t=>{t.plans[t.activePlan].title=name.slice(0,20);}),'이름을 바꿨어요.').then(()=>renderSchedule());
   });
   planArea.querySelector('[data-plan-remove]')?.addEventListener('click',()=>{
    if(!confirm(`'${plans[currentIdx]?.title||'이 안'}'을(를) 삭제할까요? 이 안의 일정도 함께 지워져요.`))return;
    void saveTrip(withDay(t=>{t.plans.splice(t.activePlan,1);t.activePlan=0;}),'안을 삭제했어요.').then(()=>renderSchedule());
   });
  }else{
   planArea.innerHTML='';
  }
 }
 const events=[...(activeDayEvents(day)||[])].sort((a,b)=>a.start.localeCompare(b.start));
 const route=routeForDay(events);$('dayRoute').innerHTML=route?`<a href="${esc(route)}" target="_blank" rel="noopener noreferrer" class="btn small">🗺 오늘의 추천 동선 Google 지도에서 확인 ↗</a>`:'';
 $('timeline').innerHTML=events.length?events.map(e=>`<article class="event-card"><div class="event-time">${esc(e.start)}–${esc(e.end)}</div><div><div class="event-title">${esc(eventEmoji(e))} ${esc(e.title)}</div><p class="event-note">${esc(e.place||'')} ${e.place?' · ':''}${esc(e.note||'')}</p><div class="event-tools">${e.place||e.mapUrl?`<a href="${esc(displayMapUrl(e))}" target="_blank" rel="noopener noreferrer">📍 Google 지도 열기</a>`:''}<button data-edit-event="${esc(e.id)}">수정</button><button data-delete-event="${esc(e.id)}">삭제</button></div></div></article>`).join(''):emptyMessage('아직 일정이 없어요. AI 추천을 적용하거나 + 일정 추가를 눌러 주세요.');
 $('timeline').querySelectorAll('[data-edit-event]').forEach(b=>b.addEventListener('click',()=>openEventDialog(b.dataset.editEvent)));
 $('timeline').querySelectorAll('[data-delete-event]').forEach(b=>b.addEventListener('click',()=>void deleteEvent(b.dataset.deleteEvent)));
 renderPlanPreview();}
function findEvent(id){for(const day of activeDoc().days){const list=activeDayEvents(day);const event=list.find(e=>e.id===id);if(event)return {...event,date:day.date};}return null;}
function openEventDialog(eventId=null,placeName='',placeUrl=''){if(!trip)return;editingEventId=eventId;pendingEventMapUrl=isGoogleMapLink(placeUrl)?placeUrl:'';const existing=eventId?findEvent(eventId):null;
 $('eventDialogTitle').textContent=existing?'일정 수정':'일정 추가';$('eventDate').innerHTML=tripDates().map(date=>`<option value="${date}">${esc(fmtDate(date))}</option>`).join('');
 const f=$('eventForm');f.elements.date.value=existing?.date||activeDate;f.elements.start.value=existing?.start||'10:00';f.elements.end.value=existing?.end||'11:00';
 f.elements.title.value=existing?.title||placeName;f.elements.place.value=existing?.place||placeName;f.elements.note.value=existing?.note||'';
 $('eventDialog').showModal();}
function conflictsFor(candidate,oldId){return(activeDoc().days.find(d=>d.date===candidate.date)?.events||[]).filter(e=>e.id!==oldId&&candidate.start<e.end&&candidate.end>e.start);}
function eventFromForm(f){return {id:editingEventId||uuid(),date:f.elements.date.value,start:f.elements.start.value,end:f.elements.end.value,
 title:f.elements.title.value.trim(),place:f.elements.place.value.trim(),note:f.elements.note.value.trim(),kind:editingEventId?findEvent(editingEventId)?.kind||'visit':'visit',mapUrl:editingEventId?findEvent(editingEventId)?.mapUrl||'':pendingEventMapUrl};}
async function submitEvent(e){e.preventDefault();const entry=eventFromForm(e.currentTarget);if(bookingPendingForEvent){entry.bookingId=bookingPendingForEvent.id;entry.kind=bookingPendingForEvent.kind==='항공'?'flight':'move';entry.emoji=({항공:'✈️',열차:'🚆',버스:'🚌',렌터카:'🚗',차량:'🚗',숙소:'🏨'})[bookingPendingForEvent.kind]||'🧾';}if(!tripDates().includes(entry.date)||!timeRE.test(entry.start)||!timeRE.test(entry.end)||entry.start>=entry.end||!entry.title)return toast('날짜와 시작·종료 시간을 확인해 주세요.');
 const conflicts=conflictsFor(entry,editingEventId);$('eventDialog').close();
 if(conflicts.length){pendingConflict={candidate:entry,oldId:editingEventId,conflicts,booking:bookingPendingForEvent};$('conflictDetails').textContent=conflicts.map(x=>`${x.start}~${x.end} · ${x.title}`).join('\n');$('conflictDialog').showModal();return;}
 await saveEvent(entry,editingEventId,[],bookingPendingForEvent);}
async function saveEvent(entry,oldId,removeIds=[],bookingEntry=null){await saveTrip(doc=>{
  if(bookingEntry&&!doc.bookings.some(x=>x.id===bookingEntry.id))doc.bookings.push(bookingEntry);
  for(const day of doc.days){
   const filterFn=e=>e.id!==oldId&&!removeIds.includes(e.id);
   day.events=(day.events||[]).filter(filterFn);
   if(Array.isArray(day.plans)){
    for(const p of day.plans)p.events=(p.events||[]).filter(filterFn);
   }
  }
  let target=doc.days.find(d=>d.date===entry.date);if(!target){target={date:entry.date,title:'자유 일정',events:[]};doc.days.push(target);}
  const {date,...payload}=entry;
  if(Array.isArray(target.plans)&&target.plans.length>0){
   const idx=Math.min(Math.max(0,Number(target.activePlan)||0),target.plans.length-1);
   const activeP=target.plans[idx]||target.plans[0];
   activeP.events=(activeP.events||[]).filter(e=>e.id!==payload.id);
   activeP.events.push(payload);
   activeP.events.sort((a,b)=>a.start.localeCompare(b.start));
   target.events=clone(activeP.events);
  }else{
   target.events.push(payload);
   target.events.sort((a,b)=>a.start.localeCompare(b.start));
  }
 },bookingEntry?'예약과 일정을 저장했습니다.':'일정을 저장했습니다.');bookingPendingForEvent=null;activeDate=entry.date;renderSchedule();}
async function deleteEvent(id){
 const old=findEvent(id);if(!old)return;
 if(!confirm(`'${old.title}' 일정을 삭제할까요?`))return;
 const btn=document.querySelector(`[data-delete-event="${CSS.escape(String(id))}"]`);
 if(btn?.disabled)return;                       // 두 번 눌러 두 번 저장되는 일을 막는다
 if(btn)btn.disabled=true;
 try{
  await saveTrip(d=>{
   for(const day of d.days){
    day.events=(day.events||[]).filter(e=>e.id!==id);
    if(Array.isArray(day.plans)){
     for(const p of day.plans)p.events=(p.events||[]).filter(e=>e.id!==id);
    }
   }
  },'일정을 삭제했습니다.');
  renderSchedule();                             // 동기화로 새로 그려졌어도 지운 항목이 남지 않게 다시 그린다
 }catch(e){
  toast('일정 삭제 실패: '+e.message);
 }finally{
  if(btn?.isConnected)btn.disabled=false;
 }
}
function timeMinutes(s){const [h,m]=s.split(':').map(Number);return h*60+m;}
function minutesTime(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
function suggestSlot(entry,oldId){const duration=timeMinutes(entry.end)-timeMinutes(entry.start);
 const items=(activeDoc().days.find(d=>d.date===entry.date)?.events||[]).filter(e=>e.id!==oldId).sort((a,b)=>a.start.localeCompare(b.start));
 let start=Math.max(timeMinutes(entry.start),8*60);
 for(const e of items){const s=timeMinutes(e.start),en=timeMinutes(e.end);if(start+duration<=s)break;if(start<en)start=en;}
 if(start+duration>23*60)return null;return {...entry,start:minutesTime(start),end:minutesTime(start+duration)};}
async function conflictAction(kind){const p=pendingConflict;if(!p)return;$('conflictDialog').close();pendingConflict=null;
 if(kind==='cancel'){bookingPendingForEvent=null;return;}
 if(kind==='adjust'){
  const next=suggestSlot(p.candidate,p.oldId);editingEventId=p.oldId;openEventDialog(p.oldId);
  const f=$('eventForm');f.elements.date.value=p.candidate.date;f.elements.title.value=p.candidate.title;f.elements.place.value=p.candidate.place;f.elements.note.value=p.candidate.note;bookingPendingForEvent=p.booking||null;
  f.elements.start.value=next?.start||p.candidate.start;f.elements.end.value=next?.end||p.candidate.end;
  toast(next?`비어 있는 ${next.start}부터로 조정했어요. 확인 후 저장하세요.`:'오늘은 빈 시간이 부족해요. 시간을 직접 선택해 주세요.');return;
 }
 if(kind==='replace')await saveEvent(p.candidate,p.oldId,p.conflicts.map(e=>e.id),p.booking||null);}
function renderTodos(){const d=activeDoc(),total=d.todos.length,done=d.todos.filter(t=>t.done).length;
 $('todoProgress').textContent=`${done}/${total} 완료`;$('sharedNotes').value=d.notes||'';
 $('todoList').innerHTML=total?d.todos.map(t=>`<div class="list-row"><label class="todo-line"><input type="checkbox" data-check-todo="${esc(t.id)}" ${t.done?'checked':''}><span class="${t.done?'done':''}">${esc(t.title)}</span></label><div class="list-tools"><button class="btn" data-edit-todo="${esc(t.id)}">수정</button><button class="btn" data-remove-todo="${esc(t.id)}">삭제</button></div></div>`).join(''):emptyMessage('추가한 할 일이 없습니다.');
 $('todoList').querySelectorAll('[data-check-todo]').forEach(x=>x.addEventListener('change',()=>void saveTrip(d=>{const todo=d.todos.find(t=>t.id===x.dataset.checkTodo);if(todo)todo.done=x.checked;},'완료 상태를 저장했습니다.')));
 $('todoList').querySelectorAll('[data-edit-todo]').forEach(x=>x.addEventListener('click',()=>{const t=d.todos.find(t=>t.id===x.dataset.editTodo);if(!t)return;const name=prompt('할 일 수정',t.title);if(!name?.trim())return;void saveTrip(x=>{const found=x.todos.find(a=>a.id===t.id);if(found)found.title=name.trim().slice(0,160);},'할 일을 수정했습니다.');}));
 $('todoList').querySelectorAll('[data-remove-todo]').forEach(x=>x.addEventListener('click',()=>{if(!confirm('할 일을 삭제할까요?'))return;void saveTrip(d=>{d.todos=d.todos.filter(t=>t.id!==x.dataset.removeTodo);},'할 일을 삭제했습니다.');}));
 renderFiles();}
async function addTodo(e){e.preventDefault();const f=e.currentTarget,title=f.elements.title.value.trim();if(!title)return;
 await saveTrip(d=>d.todos.push({id:uuid(),title,done:false}),'할 일을 추가했습니다.');f.reset();}
async function saveNotes(){const value=$('sharedNotes').value;
 await saveTrip(d=>{d.notes=value;},'공용 메모를 저장했습니다.');}
function renderFiles(){$('privateFileList').innerHTML=DEMO?emptyMessage('데모 모드에서는 파일 보관 기능이 비활성화됩니다.'):
 privateFiles.length?privateFiles.map(f=>`<div class="list-row"><div><strong>📎 ${esc(f.display_name)}</strong><small>${new Date(f.created_at).toLocaleDateString('ko-KR')} · ${(f.size_bytes/1048576).toFixed(1)} MB · 본인 전용</small></div><div class="list-tools"><button class="btn" data-file-open="${f.id}">보기</button><button class="btn" data-file-rename="${f.id}">이름 수정</button><button class="btn" data-file-delete="${f.id}">삭제</button></div></div>`).join(''):emptyMessage('아직 저장한 예약 PDF나 QR 이미지가 없습니다.');
 $('privateFileList').querySelectorAll('[data-file-open]').forEach(b=>b.addEventListener('click',()=>void openPrivateFile(b.dataset.fileOpen)));
 $('privateFileList').querySelectorAll('[data-file-rename]').forEach(b=>b.addEventListener('click',()=>void renamePrivateFile(b.dataset.fileRename)));
 $('privateFileList').querySelectorAll('[data-file-delete]').forEach(b=>b.addEventListener('click',()=>void deletePrivateFile(b.dataset.fileDelete)));}
async function uploadPrivateFiles(e){if(DEMO)return toast('파일 업로드는 로그인 후 가능합니다.');
 const files=Array.from(e.target.files||[]);if(!files.length)return;
 const types=new Set(['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif']);
 const extList={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',heif:'image/heif'};
 for(const file of files){const ext=file.name.split('.').at(-1).toLowerCase();const mime=types.has(file.type)?file.type:extList[ext];
  if(!mime||!Object.hasOwn(extList,ext)||file.size>15728640||file.size===0){toast('지원 파일: PDF·JPG·PNG·WEBP·HEIC, 각 15MB 이하');continue;}
  const path=`${user.id}/${trip.id}/${uuid()}.${ext}`;status('개인 파일 업로드 중');
  const {error:uploadError}=await client.storage.from('tripkku-next-files').upload(path,file,{contentType:mime,upsert:false});
  if(uploadError){toast('업로드 실패: '+uploadError.message);continue;}
  const {data, error}=await client.from('tripkku_private_files').insert({trip_id:trip.id,user_id:user.id,path,display_name:file.name.slice(0,160),mime_type:mime,size_bytes:file.size}).select('*').single();
  if(error){await client.storage.from('tripkku-next-files').remove([path]);toast('파일 목록 저장 실패: '+error.message);continue;}
  privateFiles.unshift(data);renderFiles();toast('파일을 비공개로 저장했습니다.');
 }
 e.target.value='';status('파일 보관함 동기화 완료');}
async function openPrivateFile(id){const f=privateFiles.find(f=>f.id===id);if(!f)return;
 const {data,error}=await client.storage.from('tripkku-next-files').createSignedUrl(f.path,90);
 if(error){toast('파일 열기 실패: '+error.message);return;}
 window.open(data.signedUrl,'_blank','noopener,noreferrer');}
async function renamePrivateFile(id){const f=privateFiles.find(f=>f.id===id);if(!f)return;
 const next=prompt('목록에 표시할 파일 이름 수정 (원본 파일은 유지)',f.display_name)?.trim();if(!next||next===f.display_name)return;
 const {data,error}=await client.from('tripkku_private_files').update({display_name:next.slice(0,160)}).eq('id',id).select('*').single();
 if(error)return toast('이름 변경 실패: '+error.message);privateFiles=privateFiles.map(x=>x.id===id?data:x);renderFiles();toast('파일 표시 이름을 변경했습니다.');}
async function deletePrivateFile(id){const f=privateFiles.find(f=>f.id===id);if(!f||!confirm(`'${f.display_name}' 파일을 영구 삭제할까요?`))return;
 const {error:storageError}=await client.storage.from('tripkku-next-files').remove([f.path]);
 if(storageError)return toast('저장소 삭제 실패: '+storageError.message);
 const {error}=await client.from('tripkku_private_files').delete().eq('id',id);
 if(error)return toast('파일은 삭제되었지만 목록 정리에 실패했습니다. 관리자에게 알려 주세요.');
 privateFiles=privateFiles.filter(x=>x.id!==id);renderFiles();toast('파일이 삭제됐습니다.');}
function currencyOptions(){const home=itineraryCountries().map(code=>countryInfo(code).currency);return [...new Set([...home,'KRW',...MONEY])];}

// Budget overview: cash I actually paid (shared I paid + my private items) vs equal-share final burden.
// Never add different currencies directly. Exchange rates are daily reference rates, not actual card settlement rates.
function budgetCurrencies(){const d=activeDoc();return [...new Set([...(d.expenses||[]),...(personalExpenses||[])].map(x=>x.currency).filter(Boolean))];}
function budgetNumbers(currency){const d=activeDoc(),shared=(d.expenses||[]).filter(x=>x.currency===currency),personal=(personalExpenses||[]).filter(x=>x.currency===currency);
 const count=Math.max(d.meta?.legacyOitaRoomId?2:1,members.length),paid=shared.filter(x=>legacyExpensePayer(x)===user?.id).reduce((n,x)=>n+Number(x.amount||0),0);
 const total=shared.reduce((n,x)=>n+Number(x.amount||0),0),mine=personal.reduce((n,x)=>n+Number(x.amount||0),0);
 return {cashPaid:paid+mine,finalBurden:mine+total/count,settlement:paid-total/count,paid,personal:mine,sharedTotal:total};}
function updateBudgetKrwOverview(){const box=$('budgetKrwOverview');if(!box||!trip)return;
 const currencies=budgetCurrencies(),missing=currencies.filter(c=>c!=='KRW'&&!(Number(budgetFxRates[c])>0));
 const convert=(v,c)=>c==='KRW'?v:v/Number(budgetFxRates[c]);
 const disclaimer='현재 기준 환율로 계산한 예상 원화입니다. 실제 카드 승인·결제 환율은 다를 수 있어요.';
 if(missing.length){box.innerHTML=`<div class="card budget-overview"><h3>💳 내 여행 지출 한눈에</h3><p class="muted">${esc(budgetFxFetching?'외화 환율을 확인하는 중…':budgetFxError?'환율 조회 실패: '+budgetFxError:'환율 확인이 필요해요: '+missing.join(', '))}</p><p class="tiny">원화와 외화를 임의로 더하지 않으며 아래 통화별 합계는 계속 확인할 수 있어요.</p></div>`;return;}
 const totals=currencies.reduce((out,c)=>{const x=budgetNumbers(c);out.cashPaid+=convert(x.cashPaid,c);out.finalBurden+=convert(x.finalBurden,c);out.settlement+=convert(x.settlement,c);return out;},{cashPaid:0,finalBurden:0,settlement:0});
 const settlementText=totals.settlement>0?'돌려받을 예상 금액':totals.settlement<0?'보내야 할 예상 금액':'공동 정산 차액';
 box.innerHTML=`<div class="budget-overview-head"><h3>💳 내 여행 지출 한눈에</h3><span class="tiny">${esc(budgetFxDate||'원화 기준')} · 환산</span></div><div class="summary-grid"><div class="summary-item budget-highlight"><small>내가 실제 결제한 총액</small><strong>${esc(money(Math.round(totals.cashPaid),'KRW'))}</strong></div><div class="summary-item"><small>내 최종 부담 예상액</small><strong>${esc(money(Math.round(totals.finalBurden),'KRW'))}</strong></div><div class="summary-item"><small>${esc(settlementText)}</small><strong>${esc(money(Math.round(Math.abs(totals.settlement)),'KRW'))}</strong></div></div><p class="tiny">${disclaimer}</p>`;
}
async function ensureBudgetFxRates(){if(!trip||DEMO||budgetFxFetching||Date.now()-budgetFxLast<3600000)return;
 if(budgetCurrencies().every(c=>c==='KRW')){updateBudgetKrwOverview();return;}
 budgetFxFetching=true;budgetFxLast=Date.now();updateBudgetKrwOverview();
 try{const response=await fetch('https://api.frankfurter.dev/v1/latest?base=KRW',{method:'GET',cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);
 const d=await response.json();if(!d||typeof d.rates!=='object')throw new Error('환율 응답 확인 필요');budgetFxRates={KRW:1,...d.rates};budgetFxDate=d.date||'';budgetFxError='';}
 catch(e){budgetFxError=e.message||'네트워크 오류';}finally{budgetFxFetching=false;updateBudgetKrwOverview();}
}
function renderBudget(){const d=activeDoc(),c=currentCountry(),home=c.currency,shared=d.expenses||[],personal=personalExpenses||[],count=Math.max(d.meta?.legacyOitaRoomId?2:1,members.length),uid=user?.id;
 const payerOptions=members.length?members:[{user_id:uid,display_name:'나'}];
 $('expensePayer').innerHTML=payerOptions.map(m=>`<option value="${esc(m.user_id)}">${m.user_id===uid?'나':esc(m.display_name)}</option>`).join('');
 $('expenseCurrency').innerHTML=currencyOptions().map(code=>`<option value="${code}">${code}${code===home?' · 현지 통화':''}</option>`).join('');
 $('expenseCurrency').value=home;$('expenseDate').value=activeDate||trip.start_date;
 const currencies=[...new Set([...shared,...personal].map(x=>x.currency))];for(const code of itineraryCountries()){const currency=BY_COUNTRY[code].currency;if(!currencies.includes(currency))currencies.push(currency);}if(!currencies.includes(home))currencies.unshift(home);
 $('budgetSummary').innerHTML=currencies.map(currency=>{
  const paid=shared.filter(x=>x.currency===currency&&legacyExpensePayer(x)===uid).reduce((a,x)=>a+Number(x.amount),0);
  const total=shared.filter(x=>x.currency===currency).reduce((a,x)=>a+Number(x.amount),0);
  const mine=personal.filter(x=>x.currency===currency).reduce((a,x)=>a+Number(x.amount),0);
  return `<div class="summary-item"><small>${currency} · 내가 결제한 금액 (공동+개인)</small><strong>${esc(money(paid+mine,currency))}</strong></div>
  <div class="summary-item"><small>${currency} · 내 최종 부담액 (${count}명 균등)</small><strong>${esc(money(mine+total/count,currency))}</strong></div>
  <div class="summary-item"><small>${currency} · 공동 지출 총액</small><strong>${esc(money(total,currency))}</strong></div>`;
 }).join('');
 updateBudgetKrwOverview();
 const items=[...shared.map(x=>({...x,scope:'shared'})),...personal.map(x=>({...x,scope:'personal'}))];
 $('expenseList').innerHTML=items.length?items.map(x=>`<div class="list-row"><div><strong>${x.scope==='shared'?'🤝':'👤'} ${esc(x.title)}</strong><small>${esc(x.category)} · ${esc(x.expense_date||x.date||'')} · ${x.scope==='shared'?'공동':'개인'}</small></div><div class="list-tools"><strong>${esc(money(Number(x.amount),x.currency))}</strong><button class="btn" data-edit-expense="${esc(x.id)}" data-scope="${x.scope}">수정</button><button class="btn" data-remove-expense="${esc(x.id)}" data-scope="${x.scope}">삭제</button></div></div>`).join(''):emptyMessage('아직 지출 기록이 없습니다.');
 $('expenseList').querySelectorAll('[data-remove-expense]').forEach(b=>b.addEventListener('click',()=>void removeExpense(b.dataset.removeExpense,b.dataset.scope)));
 $('expenseList').querySelectorAll('[data-edit-expense]').forEach(b=>b.addEventListener('click',()=>void editExpense(b.dataset.editExpense,b.dataset.scope)));}
async function addExpense(e){e.preventDefault();const f=e.currentTarget,d=new FormData(f),scope=d.get('scope'),entry={id:uuid(),title:String(d.get('title')||'').trim().slice(0,100),amount:Number(d.get('amount')),
 currency:String(d.get('currency')||''),category:String(d.get('category')||'기타'),date:String(d.get('date')||'')||trip.start_date,payer:String(d.get('payer')||user.id)};
 if(!entry.title||!Number.isFinite(entry.amount)||entry.amount<=0||entry.amount>100000000000||!currencyOptions().includes(entry.currency))return toast('지출 내용을 확인해 주세요.');
 if(scope==='personal'){
  if(DEMO){personalExpenses.unshift({...entry,expense_date:entry.date});renderBudget();toast('체험 개인 지출 기록 완료 (화면에서만 표시)');}
  else{const {data,error}=await client.from('tripkku_private_expenses').insert({trip_id:trip.id,user_id:user.id,title:entry.title,amount:entry.amount,currency:entry.currency,category:entry.category,expense_date:entry.date}).select('*').single();
   if(error)return toast('개인 지출 저장 실패: '+error.message);personalExpenses.unshift(data);renderBudget();toast('나만 보는 개인 지출을 저장했습니다.');}
 }else await saveTrip(doc=>doc.expenses.push(entry),'공동 지출을 저장했습니다.');
 f.reset();}
async function editExpense(id,scope){const current=scope==='shared'?activeDoc().expenses.find(x=>x.id===id):personalExpenses.find(x=>x.id===id);
 if(!current)return;
 const title=prompt('지출 이름 수정',current.title)?.trim();if(!title)return;
 const raw=prompt('금액 수정',String(current.amount));if(raw===null)return;
 const amount=Number(raw);if(!Number.isFinite(amount)||amount<=0||amount>100000000000)return toast('금액을 확인해 주세요.');
 if(scope==='shared')await saveTrip(d=>{const x=d.expenses.find(e=>e.id===id);if(x){x.title=title.slice(0,100);x.amount=amount;}},'공동 지출을 수정했습니다.');
 else if(DEMO){current.title=title.slice(0,100);current.amount=amount;renderBudget();toast('개인 지출을 수정했습니다.');}
 else{const {data,error}=await client.from('tripkku_private_expenses').update({title:title.slice(0,100),amount}).eq('id',id).select('*').single();
  if(error)return toast('수정 실패: '+error.message);personalExpenses=personalExpenses.map(x=>x.id===id?data:x);renderBudget();toast('개인 지출을 수정했습니다.');}
}
async function removeExpense(id,scope){if(!confirm('이 지출 기록을 삭제할까요?'))return;
 if(scope==='shared')await saveTrip(d=>{d.expenses=d.expenses.filter(x=>x.id!==id);},'공동 지출을 삭제했습니다.');
 else if(DEMO){personalExpenses=personalExpenses.filter(x=>x.id!==id);renderBudget();}
 else{const {error}=await client.from('tripkku_private_expenses').delete().eq('id',id);if(error)return toast(error.message);personalExpenses=personalExpenses.filter(x=>x.id!==id);renderBudget();toast('개인 지출을 삭제했습니다.');}}
function decodeMapName(url){try{const u=new URL(url);if(!isGoogleMapLink(url))return '';
 const parts=u.pathname.split('/').filter(Boolean);const ix=parts.indexOf('place');if(ix>=0&&parts[ix+1])return decodeURIComponent(parts[ix+1].replace(/\+/g,' ')).slice(0,160);
 const q=u.searchParams.get('query')||u.searchParams.get('q')||u.searchParams.get('destination');if(q&&q.length>=2)return q.slice(0,160);
 const path=parts.filter(p=>!['maps','search','dir','place'].includes(p)).find(p=>/[가-힣]|[A-Za-z]{3}/.test(p));return path&&!/^[a-zA-Z0-9_-]{12,}$/.test(path)?decodeURIComponent(path.replace(/\+/g,' ')).slice(0,160):'';
 }catch{return '';}}
async function getPlaceCandidate(raw,source='map',hint=''){
 const value=String(raw||'').trim();if(!/^https?:\/\//i.test(value))return {name:value.slice(0,160),mapUrl:mapUrl(value)};
 const url=safeUrl(value);if(!url)throw new Error('올바른 링크를 입력해 주세요.');
 if(source==='map'&&!isGoogleMapLink(url))throw new Error('Google 지도 링크만 장소란에 입력해 주세요.');
 const decoded=source==='map'?decodeMapName(url):'';
 if(decoded)return {name:decoded,mapUrl:url,sourceUrl:url};
 const data=await aiCall('resolve-link',{url,source,hint});
 return {name:String(data.name||'').trim().slice(0,160),mapUrl:isGoogleMapLink(data.mapUrl)?data.mapUrl:(source==='map'?url:mapUrl(data.name||hint)),sourceUrl:url,confidence:data.confidence||'unknown'};
}
function renderPlaces(){const d=activeDoc();$('placeList').innerHTML=d.savedPlaces.length?d.savedPlaces.map(p=>`<div class="list-row"><div><strong>❤️ <a target="_blank" rel="noopener noreferrer" href="${esc(displayMapUrl(p))}">${esc(p.name)}</a></strong><small>${esc(p.countryCode?compactCountry(p.countryCode):'')} · 이름을 누르면 Google 지도</small></div><div class="list-tools"><button class="btn" data-place-add="${esc(p.id)}">＋ 일정 추가</button><button class="btn" data-place-remove="${esc(p.id)}">삭제</button></div></div>`).join(''):emptyMessage('아직 찜한 장소가 없습니다.');
 $('placeList').querySelectorAll('[data-place-add]').forEach(b=>b.addEventListener('click',()=>{const p=d.savedPlaces.find(p=>p.id===b.dataset.placeAdd);if(p)openEventDialog(null,p.name,displayMapUrl(p));}));
 $('placeList').querySelectorAll('[data-place-remove]').forEach(b=>b.addEventListener('click',()=>{if(!confirm('저장 장소를 삭제할까요?'))return;void saveTrip(d=>d.savedPlaces=d.savedPlaces.filter(p=>p.id!==b.dataset.placeRemove));}));
 $('reelList').innerHTML=d.reels.length?d.reels.map(x=>`<div class="list-row"><div><strong>📷 <a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a></strong><small>${esc(x.placeName?'❤️ '+x.placeName+' · ':'')}${esc(x.url)}</small></div><button class="btn" data-remove-reel="${esc(x.id)}">삭제</button></div>`).join(''):emptyMessage('아직 저장한 영상 링크가 없습니다.');
 $('reelList').querySelectorAll('[data-remove-reel]').forEach(b=>b.addEventListener('click',()=>{if(!confirm('영상 링크를 삭제할까요?'))return;void saveTrip(d=>d.reels=d.reels.filter(x=>x.id!==b.dataset.removeReel));}));}
async function addPlace(e){e.preventDefault();const f=e.currentTarget,raw=f.elements.name.value.trim();if(raw.length<2)return;const btn=f.querySelector('button[type=submit]');setBusy(btn,true);
 try{const got=await getPlaceCandidate(raw,'map');let name=got.name;
  if(!name||got.confidence==='low'||got.confidence==='unknown'&&/^https?:/i.test(raw))name=prompt('지도에서 확인한 정확한 장소 이름을 입력해 주세요.',name||'')?.trim();
  if(!name)return toast('장소를 저장하지 않았습니다.');
  if(activeDoc().savedPlaces.some(x=>x.name.toLowerCase()===name.toLowerCase())){toast('이미 저장한 장소입니다.');if($('placeOpenSchedule').checked){chooseTab('schedule');openEventDialog(null,name,got.mapUrl);}return;}
  await saveTrip(d=>d.savedPlaces.push({id:uuid(),name,mapUrl:got.mapUrl,sourceUrl:got.sourceUrl||'',countryCode:trip.country_code}),'❤️ 저장 장소에 추가했습니다.');f.reset();$('placeStatus').textContent=`저장 완료: ${name} · Google 지도로 열거나 일정을 추가할 수 있습니다.`;if($('placeOpenSchedule').checked){chooseTab('schedule');openEventDialog(null,name,got.mapUrl);}
 }catch(err){$('placeStatus').textContent='링크 자동 분석 실패: '+err.message;toast('장소 이름을 입력해 다시 시도하세요.');}finally{setBusy(btn,false,'＋ 장소 저장');}}
async function addReel(e){e.preventDefault();const f=e.currentTarget,url=safeUrl(f.elements.url.value.trim()),title=f.elements.title.value.trim(),given=f.elements.place.value.trim();
 if(!url||!['instagram.com','www.instagram.com','tiktok.com','www.tiktok.com','youtube.com','www.youtube.com','m.youtube.com','youtu.be','threads.net','www.threads.net'].includes(new URL(url).hostname))return toast('인스타그램·틱톡·유튜브 등 허용된 영상 링크를 입력하세요.');const btn=f.querySelector('button[type=submit]');setBusy(btn,true);$('reelStatus').textContent='장소 후보를 확인하고 있어요…';
 try{let placeName=given;let inferredTitle=title;let confidence='manual';
  if(!placeName){try{const found=await getPlaceCandidate(url,'reel',title);placeName=found.name;inferredTitle=inferredTitle||found.title||'';confidence=found.confidence||'unknown';}catch(err){console.warn('Reel metadata unavailable:',err.message);}}
  if(placeName&&confidence!=='high'&&confidence!=='manual')placeName=prompt('영상 속 장소가 맞는지 확인하고 이름을 수정해 주세요.',placeName)?.trim()||'';
  if(!placeName)placeName=prompt('릴스에서 장소를 자동 확인하지 못했어요. 장소 이름을 입력하면 함께 저장됩니다. (건너뛰려면 취소)')?.trim()||'';
  if(!inferredTitle)inferredTitle=placeName||'저장한 여행 영상';
  const exists=activeDoc().reels.some(x=>x.url===url);if(exists)return toast('이미 저장한 영상입니다.');
  await saveTrip(d=>{d.reels.push({id:uuid(),url,title:inferredTitle,placeName});if(placeName&&!d.savedPlaces.some(x=>x.name.toLowerCase()===placeName.toLowerCase()))d.savedPlaces.push({id:uuid(),name:placeName,mapUrl:mapUrl(placeName),sourceUrl:url,countryCode:trip.country_code});},placeName?'영상과 ❤️ 저장 장소를 추가했습니다.':'영상만 저장했습니다.');
  $('reelStatus').textContent=placeName?`❤️ ${placeName} → 저장 장소에 등록됨. 이제 일정에 추가할 수 있어요.`:'장소를 찾지 못해 영상만 저장했어요. 나중에 장소 이름을 등록해 주세요.';f.reset();if(placeName&&$('reelOpenSchedule').checked){chooseTab('schedule');openEventDialog(null,placeName,mapUrl(placeName));}
 }catch(err){$('reelStatus').textContent='등록 오류: '+err.message;}finally{setBusy(btn,false,'🔎 영상 저장 · 장소 찾기');}}
function renderBookings(){renderAffiliateWidgets();const d=activeDoc();$('bookingList').innerHTML=d.bookings.length?d.bookings.map(x=>`<div class="list-row"><div><strong>${esc(({항공:'✈️',열차:'🚆',버스:'🚌',렌터카:'🚗',차량:'🚗',숙소:'🏨'})[x.kind]||'🧾')} ${esc(x.kind)} · ${esc(x.title)}</strong><small>${esc(x.date||'')} ${esc(x.time||'')} → ${esc(x.arrivalDate||x.date||'')} ${esc(x.arrivalTime||'')} · ${esc(x.origin||'')} ${x.destination?'→ '+esc(x.destination):''}</small><small>${esc(x.note||'')}${x.fileId?' · 📎 비공개 예약서 보관됨':''}</small></div><button class="btn" data-booking-delete="${esc(x.id)}">삭제</button></div>`).join(''):emptyMessage('아직 등록한 교통·숙소 예약이 없습니다.');
 $('bookingDate').value=activeDate||trip.start_date;$('bookingArrivalDate').value=activeDate||trip.start_date;
 $('bookingList').querySelectorAll('[data-booking-delete]').forEach(b=>b.addEventListener('click',()=>{if(!confirm('예약 정보를 삭제할까요? 해당 일정도 함께 삭제할까요?'))return;void saveTrip(d=>{d.bookings=d.bookings.filter(x=>x.id!==b.dataset.bookingDelete);for(const day of d.days)day.events=day.events.filter(x=>x.bookingId!==b.dataset.bookingDelete);},'예약과 연결된 일정을 삭제했습니다.');}));}
function selectedBookingFilename(){return selectedBookingFile?`${selectedBookingFile.name} · ${(selectedBookingFile.size/1048576).toFixed(1)}MB`:'파일 미선택 · 분석은 4MB 이하';}
function bookingFileChanged(e){selectedBookingFile=e.target.files?.[0]||null;$('bookingFileLabel').textContent=selectedBookingFilename();$('bookingAnalyzeStatus').textContent=selectedBookingFile?'AI 추출 버튼을 누르면 문서가 Gemini에 전송됩니다.':'파일을 선택해 주세요.';}
async function toBase64(file){const buf=await file.arrayBuffer();let binary='';const a=new Uint8Array(buf);for(let i=0;i<a.length;i+=32768)binary+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(binary);}
async function analyzeBooking(){if(!selectedBookingFile)return toast('예약 사진 또는 PDF를 먼저 선택해 주세요.');
 const file=selectedBookingFile,types=['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'];let mime=file.type||({'pdf':'application/pdf','jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png','webp':'image/webp','heic':'image/heic','heif':'image/heif'})[file.name.split('.').at(-1).toLowerCase()];
 if(!types.includes(mime)||file.size>4*1024*1024||file.size<1)return toast('분석은 PDF/JPG/PNG/WEBP/HEIC/HEIF 4MB 이하만 지원합니다.');
 if(!confirm('예약 이미지·PDF를 Gemini AI에 전송하여 교통편 정보만 추출할까요? 예약번호 등 민감한 내용이 포함될 수 있습니다.'))return;
 const btn=$('bookingAnalyze');setBusy(btn,true);$('bookingAnalyzeStatus').textContent='🔎 예약 문서에서 출발·도착 정보를 읽는 중…';
 try{const base64=await toBase64(file);const data=await aiCall('extract-booking',{fileBase64:base64,mimeType:mime});
  const f=$('bookingForm');for(const key of ['kind','title','date','time','arrivalDate','arrivalTime','origin','destination','note'])if(data[key]&&f.elements[key])f.elements[key].value=data[key];
  $('bookingAnalyzeStatus').textContent=`추출 완료 · ${data.confidence==='low'?'정확도가 낮으니 반드시 확인하세요.':'날짜·현지 시각을 확인하고 저장하세요.'} 개인정보나 예약번호는 입력칸에 옮기지 않았습니다.`;
 }catch(err){$('bookingAnalyzeStatus').textContent='추출 실패: '+err.message+' · 직접 입력해 주세요.';}finally{setBusy(btn,false,'✨ 선택 파일 분석');}}
async function saveBookingFile(file){if(DEMO||!file||!user)return null;const ext=file.name.split('.').at(-1).toLowerCase();const mimes={'pdf':'application/pdf','jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png','webp':'image/webp','heic':'image/heic','heif':'image/heif'};
 if(!mimes[ext]||file.size>15728640)return null;
 const path=`${user.id}/${trip.id}/${uuid()}.${ext}`;const {error:up}=await client.storage.from('tripkku-next-files').upload(path,file,{contentType:mimes[ext],upsert:false});if(up)throw up;
 const {data,error}=await client.from('tripkku_private_files').insert({trip_id:trip.id,user_id:user.id,path,display_name:file.name.slice(0,160),mime_type:mimes[ext],size_bytes:file.size}).select('*').single();if(error){await client.storage.from('tripkku-next-files').remove([path]);throw error;}
 privateFiles.unshift(data);renderFiles();return data.id;}
async function addBooking(e){e.preventDefault();const f=e.currentTarget,d=new FormData(f);const entry={id:uuid(),kind:String(d.get('kind')),title:String(d.get('title')||'').trim().slice(0,120),date:String(d.get('date')),time:String(d.get('time')),arrivalDate:String(d.get('arrivalDate')),arrivalTime:String(d.get('arrivalTime')),origin:String(d.get('origin')||'').trim().slice(0,160),destination:String(d.get('destination')||'').trim().slice(0,160),note:String(d.get('note')||'').slice(0,300)};
 if(!entry.title||!dateRE.test(entry.date)||!dateRE.test(entry.arrivalDate)||!timeRE.test(entry.time)||!timeRE.test(entry.arrivalTime)||entry.arrivalDate<entry.date)return toast('예약 날짜와 출발·도착 시각을 확인해 주세요.');
 if(entry.arrivalDate===entry.date&&entry.arrivalTime<=entry.time)return toast('같은 날짜라면 도착 시각은 출발보다 늦어야 합니다. 시차 또는 날짜를 다시 확인해 주세요.');
 const button=f.querySelector('button[type=submit]');setBusy(button,true);
 try{if(selectedBookingFile&&$('bookingKeepFile').checked){try{entry.fileId=await saveBookingFile(selectedBookingFile);}catch(err){toast('예약 원본 파일 업로드 실패: '+err.message+' · 예약 정보는 계속 저장합니다.');}}
 const auto=$('bookingAutoSchedule').checked,within=tripDates().includes(entry.date);
 if(!auto||!within){await saveTrip(x=>x.bookings.push(entry),within?'예약을 저장했습니다.':'여행 기간 밖 예약으로 기록만 저장했어요.');f.reset();selectedBookingFile=null;$('bookingFileLabel').textContent=selectedBookingFilename();return;}
 const isMultiDay=entry.arrivalDate!==entry.date;const end=isMultiDay?'23:59':entry.arrivalTime;
 const note=[entry.origin&&entry.destination?`${entry.origin} → ${entry.destination}`:'',isMultiDay?`도착 ${entry.arrivalDate} ${entry.arrivalTime} (현지 시간)`:'',entry.note].filter(Boolean).join(' · ');
 const candidate={id:uuid(),date:entry.date,start:entry.time,end,title:entry.title,place:entry.origin||entry.destination||'',note,kind:entry.kind==='항공'?'flight':'move',bookingId:entry.id,emoji:({항공:'✈️',열차:'🚆',버스:'🚌',렌터카:'🚗',차량:'🚗',숙소:'🏨'})[entry.kind]||'🧾'};
 const overlaps=conflictsFor(candidate,null);if(overlaps.length){pendingConflict={candidate,oldId:null,conflicts:overlaps,booking:entry};$('conflictDetails').textContent=overlaps.map(x=>`${x.start}~${x.end} · ${x.title}`).join('\n');$('conflictDialog').showModal();}
 else await saveEvent(candidate,null,[],entry);
 if(!overlaps){f.reset();selectedBookingFile=null;$('bookingFileLabel').textContent=selectedBookingFilename();}
 }catch(err){toast('예약 저장 실패: '+err.message);}finally{setBusy(button,false,'＋ 예약 및 일정 저장');}}

function localeForLanguage(code){return LANGUAGES[code]?.[1]||'en-US';}
function renderTranslatorConfig(){if(!trip)return;const c=currentCountry();const d=activeDoc(); const chosen=d.meta?.translatorOverride?d.meta.language:c.language;
 const box=$('localLanguage'),before=box.value;
 const visits=itineraryCountries().flatMap(code=>countryInfo(code).languages);
 const choices=[...new Set([...visits,...Object.keys(LANGUAGES)])];
 box.innerHTML=choices.map(l=>`<option value="${esc(l)}">${esc(languageLabel(l))}${visits.includes(l)?' · 방문 국가':''}</option>`).join('');
 box.value=LANGUAGES[chosen]?chosen:c.language;
 $('translationTitle').textContent=`🌏 한국어 ↔ ${languageLabel(box.value)} 바로 번역`;
 $('translateCountryHint').textContent=`방문 국가: ${countriesText()} · 필요하면 번역 언어를 변경하세요.`;
 $('translateExternal').href=translateExternalUrl();updateTranslationSwapLabel();$('papagoExternal').hidden=!['ja','en','zh-CN','zh-TW','vi','th'].includes(box.value);
}
function translateExternalUrl(){const lang=$('localLanguage').value||currentCountry().language,dir=$('translationDirection').value,text=$('translateInput').value||'';
 return 'https://translate.google.com/?sl='+encodeURIComponent(dir==='to-local'?'ko':dir==='to-ko'?lang:'auto')+'&tl='+encodeURIComponent(dir==='to-ko'?'ko':lang)+'&text='+encodeURIComponent(text.slice(0,600))+'&op=translate';}
function setTranslateStatus(text){$('translateStatus').textContent=text;}
async function translateText(){if(!trip)return;const text=$('translateInput').value.trim(),language=$('localLanguage').value,direction=$('translationDirection').value;
 if(!text)return setTranslateStatus('번역할 문장을 입력해 주세요.');
 const btn=$('translateRun');setBusy(btn,true);
 try{const result=await aiCall('translate',{text,language,direction});$('translateOutput').value=result.translation;
  lastTranslatedLang=result.targetLang||language;setTranslateStatus('번역을 완료했습니다.');}
 catch(e){setTranslateStatus('번역이 안 되면 아래 외부 번역기를 이용해 주세요. '+e.message);}
 finally{setBusy(btn,false,'번역');$('translateExternal').href=translateExternalUrl();}}
function speak(text,lang){if(!text.trim())return setTranslateStatus('읽어줄 문장이 없습니다.');
 if(!('speechSynthesis' in window))return setTranslateStatus('이 브라우저에서 음성 듣기를 지원하지 않습니다.');
 const utterance=new SpeechSynthesisUtterance(text);utterance.lang=localeForLanguage(lang);utterance.rate=0.93;
 const voices=speechSynthesis.getVoices();const wanted=voices.find(v=>v.lang.toLowerCase()===utterance.lang.toLowerCase())||voices.find(v=>v.lang.toLowerCase().startsWith(lang.toLowerCase().slice(0,2)));
 if(wanted)utterance.voice=wanted;window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);setTranslateStatus('음성을 재생하고 있어요.');}
function startSpeech(){const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){setTranslateStatus('이 아이폰/브라우저는 웹 음성 인식이 제한돼요. 키보드의 🎙 받아쓰기를 이용해 주세요.');return;}
 if(recognition){recognition.stop();recognition=null;setTranslateStatus('음성 입력 중지');return;}
 const dir=$('translationDirection').value,lang=$('localLanguage').value;
 recognition=new Speech();recognition.lang=dir==='to-ko'?localeForLanguage(lang):'ko-KR';recognition.interimResults=false;recognition.maxAlternatives=1;
 recognition.onresult=e=>{$('translateInput').value=e.results[0][0].transcript;setTranslateStatus('음성을 인식했습니다. 번역 중…');void translateText();};
 recognition.onerror=()=>setTranslateStatus('음성 인식이 되지 않았습니다. 아이폰 키보드 받아쓰기를 이용해 주세요.');
 recognition.onend=()=>{recognition=null;$('translateMic').textContent='🎙 말하기';};
 try{recognition.start();$('translateMic').textContent='■ 녹음 중지';setTranslateStatus('말씀해 주세요.');}catch(e){recognition=null;setTranslateStatus('마이크 권한과 브라우저 지원 여부를 확인해 주세요.');}}
function updateTranslationSwapLabel(){
 const select=$('translationDirection'),button=$('translateSwitch');if(!select||!button)return;
 const current=select.value;
 const guide=current==='to-ko'?'\u21c4 '+languageLabel($('localLanguage').value)+' \u2192 \ud55c\uad6d\uc5b4':current==='to-local'?'\u21c4 \ud55c\uad6d\uc5b4 \u2192 '+languageLabel($('localLanguage').value):'\u21c4 \ubc88\uc5ed \ubc29\ud5a5 \ubc14\uafb8\uae30';
 button.textContent=guide;button.setAttribute('aria-label','\ubc88\uc5ed \ubc29\ud5a5 \ubc14\uafb8\uae30: '+guide);
}
function swapTranslate(){
 const direction=$('translationDirection'),before=$('translateInput').value,after=$('translateOutput').value;
 if(after&&lastTranslatedLang){direction.value=lastTranslatedLang==='ko'?'to-local':'to-ko';}
 else if(direction.value==='auto'){direction.value=/[\uac00-\ud7a3]/.test(before)?'to-ko':'to-local';}
 else{direction.value=direction.value==='to-ko'?'to-local':'to-ko';}
 if(after){$('translateInput').value=after;$('translateOutput').value=before;}else{$('translateOutput').value='';}
 lastTranslatedLang='';$('translateExternal').href=translateExternalUrl();updateTranslationSwapLabel();
 setTranslateStatus('\ubc88\uc5ed \ubc29\ud5a5\uc744 \ubc14\uafb8\uc5c8\uc5b4\uc694. \ubc88\uc5ed\ud558\uae30\ub97c \ub20c\ub7ec \ub2e4\uc2dc \ud655\uc778\ud574 \uc8fc\uc138\uc694.');
}
function renderChat(){if(!trip)return;
 $('chatMessages').innerHTML=chatHistory.length?chatHistory.map(m=>`<p class="${m.role==='user'?'chat-user':'chat-bot'}">${esc(m.text)}</p>`).join(''):
 '<p class="chat-bot">여행·맛집·교통·일상 질문까지 편하게 물어보세요. 일정 변경은 확인 후에만 적용됩니다.</p>';
 const box=$('chatProposals');box.innerHTML=pendingChatActions.map((a,i)=>`<div class="chat-proposal"><p><strong>${a.op==='delete_event'?'일정 삭제':a.op==='update_event'?'일정 변경':'일정 추가'} 제안</strong><br>${esc(fmtDate(a.date))}${a.op==='delete_event'?'':` · ${esc(a.start)}~${esc(a.end)}`}<br>${esc(a.title||findEvent(a.id)?.title||'선택 일정')}</p><button class="btn primary" data-accept-ai="${i}">확인 후 적용</button> <button class="btn" data-reject-ai="${i}">거절</button></div>`).join('');
 box.querySelectorAll('[data-accept-ai]').forEach(b=>b.addEventListener('click',()=>void applyChatAction(Number(b.dataset.acceptAi))));
 box.querySelectorAll('[data-reject-ai]').forEach(b=>b.addEventListener('click',()=>{pendingChatActions.splice(Number(b.dataset.rejectAi),1);renderChat();}));
 $('chatMessages').scrollTop=$('chatMessages').scrollHeight;}
async function sendChat(e){e.preventDefault();if(!trip)return;const f=e.currentTarget,message=f.elements.message.value.trim();if(!message)return;
 const btn=f.querySelector('button[type=submit]');const history=chatHistory.slice(-8).map(m=>({role:m.role==='bot'?'assistant':'user',text:String(m.text||'').slice(0,850)}));chatHistory.push({role:'user',text:message});renderChat();f.reset();setBusy(btn,true);
 try{const res=await aiCall('chat',{message,history});chatHistory.push({role:'bot',text:res.reply||'다시 시도해 주세요.'});
  pendingChatActions=Array.isArray(res.actions)?res.actions:[];
 }catch(e){chatHistory.push({role:'bot',text:'답변을 가져오지 못했습니다. '+e.message});}
 finally{setBusy(btn,false,'보내기');renderChat();}}
async function applyChatAction(index){const a=pendingChatActions[index];if(!a)return;
 const existing=a.op==='add_event'?null:findEvent(a.id);
 if(a.op!=='add_event'&&!existing){toast('수정 대상 일정을 찾지 못했습니다.');return;}
 if(a.op==='delete_event'){
  if(!confirm(`'${existing.title}' 일정을 삭제할까요?`))return;
  await saveTrip(d=>{for(const day of d.days)day.events=day.events.filter(e=>e.id!==a.id);},'AI 제안에 따라 일정을 삭제했습니다.');
 }else{
  const candidate={id:existing?.id||uuid(),date:a.date,start:a.start,end:a.end,title:a.title,place:a.place||'',note:a.note||'',kind:'visit'};
  const overlap=conflictsFor(candidate,existing?.id||null);
  if(overlap.length){pendingConflict={candidate,oldId:existing?.id||null,conflicts:overlap};$('conflictDetails').textContent=overlap.map(e=>`${e.start}~${e.end} ${e.title}`).join('\n');$('conflictDialog').showModal();}
  else await saveEvent(candidate,existing?.id||null,[]);
 }
 pendingChatActions.splice(index,1);renderChat();}
// Feedback: a signed-in user can submit/view own records; DB RLS grants all-record and status control to SQL-provisioned admins only.
const feedbackStatusNames={new:'접수됨',reviewing:'검토 중',resolved:'처리 완료'};
const feedbackCategoryNames={bug:'🐛 오류·불편',idea:'💡 개선·기능 제안',other:'💬 기타'};

// Administrator travel oversight: never renders editing controls and never calls tripkku_save_trip.
// Data is protected by SQL RLS and the admin-only summary RPC, not by hidden DOM elements.
async function loadAdminTripIndex(){if(!isBetaAdmin||DEMO||!user)return;
 const list=$('adminTripList');if(!list)return;list.innerHTML='<p class="muted">다른 사용자의 여행을 불러오는 중…</p>';
 const {data,error}=await client.rpc('tripkku_admin_trip_index');
 if(error){adminTripIndex=[];list.innerHTML=emptyMessage('관리자 여행 목록을 읽을 수 없어요. 관리자 조회 SQL 적용 여부를 확인해 주세요. ('+esc(error.message)+')');return;}
 adminTripIndex=(data||[]).filter(x=>x.owner_id!==user.id);renderAdminTripList();void renderAdminNews();}
// 관리자 알림: 지난번 확인 뒤 새로 생긴 여행 + 전용 3D가 아직 없는 장소(다음에 만들 것)
const ADMIN_SEEN='tripkku-admin-seen-trips';let adminDetailCount=0;
function adminSeen(){try{const v=JSON.parse(localStorage.getItem(ADMIN_SEEN)||'null');return Array.isArray(v)?new Set(v):null;}catch{return null;}}
function adminNewTrips(){const seen=adminSeen();return seen?adminTripIndex.filter(t=>!seen.has(t.id)):[];}
function paintAdminBadge(){const b=$('adminFeedbackBtn');if(!b)return;b.querySelector('.admin-badge')?.remove();const n=adminNewTrips().length+adminDetailCount;if(n){const s=document.createElement('span');s.className='admin-badge';s.textContent=String(n);s.setAttribute('aria-label','새 여행·디테일 요청 '+n+'건');b.append(s);}}
async function renderAdminNews(){const list=$('adminTripList');if(!list)return;let box=$('adminNews');if(!box){box=document.createElement('div');box.id='adminNews';box.className='admin-news';list.before(box);}
 if(!adminSeen()){try{localStorage.setItem(ADMIN_SEEN,JSON.stringify(adminTripIndex.map(t=>t.id)));}catch{}} // 처음에는 지금 목록을 기준으로 삼는다
 const fresh=adminNewTrips();paintAdminBadge();
 let places=[],reqs=[];try{const ids=adminTripIndex.slice(0,60).map(t=>t.id);if(ids.length&&window.__tripkkuPlaces){const {data}=await client.from('tripkku_trips').select('id,data').in('id',ids);places=window.__tripkkuPlaces((data||[]).map(x=>x.data)).slice(0,30);
   // 디테일 제작 요청: 아직 전용 3D가 없는 장소가 남은 여행
   for(const row of data||[]){const st=window.__tripkkuDetail?.(row.data);if(st?.state==='pending'){const t=adminTripIndex.find(x=>x.id===row.id);reqs.push({title:t?.title||'여행',owner:t?.owner_name||'사용자',at:String(st.req.at||'').slice(0,10),left:st.left});}}}}catch{}
 adminDetailCount=reqs.length;paintAdminBadge();
 const reqHtml=`<h4>✨ 디테일 제작 요청 ${reqs.length}건</h4>${reqs.length?'<p class="tiny">아래 장소의 3D를 만들어 올리면 그 사용자의 버튼이 자동으로 "디테일 영상 받기"로 바뀌어요.</p><ul>'+reqs.map(r=>`<li><b>${esc(r.owner)} · ${esc(r.title)}</b> <small>(${esc(r.at)} 요청)</small><br>${r.left.map(esc).join(', ')}</li>`).join('')+'</ul><button class="btn small" type="button" id="adminReqCopy">요청 장소 복사</button>':'<p class="tiny">기다리는 요청이 없어요.</p>'}<div style="height:12px"></div>`;
 box.innerHTML=reqHtml+`<h4>🆕 새로 등록된 여행 ${fresh.length}개</h4>${fresh.length?'<ul>'+fresh.map(t=>`<li>${esc(t.owner_name||'사용자')} · ${esc(t.title)} <small>(${esc(t.destination)} · ${esc(t.start_date)})</small></li>`).join('')+'</ul><button class="btn small" type="button" id="adminNewsSeen">확인했어요</button>':'<p class="tiny">지난번 확인 뒤 새로 생긴 여행이 없어요.</p>'}
  <h4 style="margin-top:12px">🏗 전용 3D가 아직 없는 장소 ${places.length}곳</h4>${places.length?'<p class="tiny">지금은 도시·나라 대표 건물로 대신 나와요. 만들고 싶은 곳을 Claude에게 알려 주세요.</p><ul>'+places.map(x=>`<li>${esc(x.name)}${x.count>1?' ×'+x.count:''}</li>`).join('')+'</ul><button class="btn small" type="button" id="adminNewsCopy">목록 복사</button>':'<p class="tiny">모든 장소에 전용 3D가 있어요.</p>'}`;
 $('adminNewsSeen')?.addEventListener('click',()=>{try{localStorage.setItem(ADMIN_SEEN,JSON.stringify(adminTripIndex.map(t=>t.id)));}catch{}void renderAdminNews();});
 $('adminReqCopy')?.addEventListener('click',()=>void copyTextSafe(reqs.map(r=>'['+r.owner+' · '+r.title+']\n'+r.left.join('\n')).join('\n\n')).then(ok=>ok&&toast('요청 장소를 복사했어요.')));
 $('adminNewsCopy')?.addEventListener('click',()=>void copyTextSafe(places.map(x=>x.name).join('\n')).then(ok=>ok&&toast('장소 목록을 복사했어요.')));}
function renderAdminTripList(){const list=$('adminTripList');if(!list)return;
 list.innerHTML=adminTripIndex.length?adminTripIndex.map(t=>`<div class="trip-card"><div><strong>🧳 ${esc(t.owner_name||'사용자')}의 여행 · ${esc(t.title)}</strong><small>${esc(t.destination)} · ${esc(t.start_date)} ~ ${esc(t.end_date)}</small></div><button class="btn small" type="button" data-admin-view-trip="${esc(t.id)}">👁 읽기 전용 보기</button></div>`).join(''):emptyMessage('현재 다른 사용자의 여행이 없습니다.');}
async function openAdminTripPreview(id){if(!user||!isBetaAdmin||DEMO)return;
 const item=adminTripIndex.find(t=>t.id===id),box=$('adminTripPreview');if(!item||!box)return;
 box.hidden=false;box.innerHTML='<p class="muted">여행 일정 불러오는 중…</p>';
 const {data,error}=await client.from('tripkku_trips').select('id,owner_id,title,destination,start_date,end_date,data').eq('id',id).maybeSingle();
 if(error||!data){box.innerHTML=emptyMessage('조회 권한이나 여행 데이터 확인이 필요합니다. '+esc(error?.message||''));return;}
 if(data.owner_id===user.id){box.innerHTML=emptyMessage('본인 여행은 내 여행 목록에서 편집할 수 있어요.');return;}
 const doc=data.data||{},days=Array.isArray(doc.days)?doc.days:[];
 const dayHtml=days.map((d,i)=>{const events=Array.isArray(d.events)?[...d.events].sort((a,b)=>String(a.start||'').localeCompare(String(b.start||''))):[];
  return `<div class="admin-day"><h4>📅 ${esc(d.date||'')} · ${i+1}일 차</h4>${events.length?events.map(e=>`<div class="admin-event"><span>${esc((e.start||'')+'~'+(e.end||''))}</span><strong>${esc(eventEmoji(e)+' '+(e.title||'일정'))}</strong><small>${esc(e.place||'')}${e.note?' · '+esc(String(e.note).slice(0,240)):''}</small></div>`).join(''):'<p class="tiny">등록된 일정 없음</p>'}</div>`;}).join('');
 const expenses=Array.isArray(doc.expenses)?doc.expenses:[];
 const totals=[...new Set(expenses.map(e=>e.currency).filter(Boolean))].map(currency=>`${currency} ${money(expenses.filter(e=>e.currency===currency).reduce((sum,e)=>sum+Number(e.amount||0),0),currency)}`).join(' · ');
 box.innerHTML=`<div class="admin-preview-header"><div><h3>👁 ${esc(item.owner_name||'사용자')}의 여행 · ${esc(data.title)}</h3><p class="muted">${esc(data.destination)} · ${esc(data.start_date)} ~ ${esc(data.end_date)}</p></div><span class="tag">읽기 전용</span></div><p class="tiny">관리자 조회 화면에서는 일정·메모·예산을 변경할 수 없습니다. 개인 예약 PDF·QR과 개인 지출은 표시하지 않습니다.</p><h4>일정</h4>${dayHtml||'<p class="tiny">일정 없음</p>'}<h4>공동 예산</h4><p>${esc(totals||'등록된 지출 없음')}</p><h4>공용 메모</h4><p class="admin-shared-note">${esc(String(doc.notes||'없음').slice(0,3000))}</p>`;
 box.scrollIntoView({behavior:'smooth',block:'start'});
}
async function refreshBetaAdminRole(){
 if(DEMO||!user){isBetaAdmin=false;$('adminFeedbackBtn').hidden=true;$('adminTripPanel').hidden=true;return;}
 const {data,error}=await client.from('tripkku_beta_admins').select('user_id').eq('user_id',user.id).maybeSingle();
 isBetaAdmin=!error&&!!data;$('adminFeedbackBtn').hidden=!isBetaAdmin;$('adminTripPanel').hidden=!isBetaAdmin;if(isBetaAdmin)void loadAdminTripIndex(); // 로그인하자마자 새 여행 알림 배지를 띄운다
 if(error)console.warn('TRIPKKU admin role could not be verified:',error.message);
}
function feedbackFormTrips(){const select=$('feedbackTripSelect');const selected=select.value;
 select.innerHTML='<option value="">전체 서비스</option>'+trips.map(t=>`<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('');
 select.value=(trip?.id||selected||'');if(!select.value)select.selectedIndex=0;
}
async function openFeedback(admin=false){
 if(!user)return toast('피드백은 로그인 후 사용할 수 있습니다.');
 feedbackReturnScreen=trip?'trip':'home';showScreen('feedback');feedbackFormTrips();
 $('feedbackAdminPanel').hidden=!isBetaAdmin;$('adminTripPanel').hidden=!isBetaAdmin;
 if(isBetaAdmin)await loadAdminTripIndex();
 $('feedbackNotice').textContent=DEMO?'체험 모드에서는 실제 피드백을 제출할 수 없습니다. Google 계정으로 로그인해 주세요.':'작성한 의견은 관리자에게만 전달됩니다.';
 if(DEMO){$('myFeedbackList').innerHTML=emptyMessage('데모 모드에서는 피드백 저장이 제공되지 않습니다.');return;}
 await refreshFeedback();
 if(admin&&isBetaAdmin)$('feedbackAdminPanel').scrollIntoView({behavior:'smooth',block:'start'});
 else window.scrollTo({top:0,behavior:'smooth'});
}
function closeFeedback(){showScreen(feedbackReturnScreen==='trip'&&trip?'trip':'home');window.scrollTo({top:0,behavior:'smooth'});}
function feedbackStamp(value){if(!value)return '';const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):String(value);}
function renderFeedback(){
 const own=feedbackEntries.filter(x=>x.user_id===user?.id);
 $('myFeedbackList').innerHTML=own.length?own.map(x=>`<article class="feedback-entry"><div class="feedback-entry-head"><strong>${esc(feedbackCategoryNames[x.category]||'💬 기타')}</strong><span class="feedback-state">${esc(feedbackStatusNames[x.status]||x.status)}</span></div><p>${esc(x.message)}</p><small>${esc(feedbackStamp(x.created_at))}</small>${x.admin_note?`<div class="feedback-reply"><strong>관리자 답변</strong><p>${esc(x.admin_note)}</p></div>`:''}</article>`).join(''):emptyMessage('아직 남긴 피드백이 없어요.');
 $('feedbackAdminPanel').hidden=!isBetaAdmin;
 if(!isBetaAdmin)return;
 const filter=$('feedbackFilter').value,all=feedbackEntries.filter(x=>filter==='all'||x.status===filter);
 $('feedbackAdminCount').textContent=feedbackEntries.length+'건';
 $('feedbackAdminList').innerHTML=all.length?all.map(x=>`<article class="feedback-entry" data-feedback-id="${esc(x.id)}"><div class="feedback-entry-head"><strong>${esc(feedbackCategoryNames[x.category]||'💬 기타')}</strong><small>${esc(feedbackStamp(x.created_at))}</small></div><p>${esc(x.message)}</p><small>작성자 ID: ${esc(String(x.user_id).slice(0,8))}…${x.trip_id?' · 관련 여행: '+esc(String(x.trip_id).slice(0,8))+'…':''}</small><div class="feedback-admin-fields"><label>처리 상태<select data-fb-status><option value="new"${x.status==='new'?' selected':''}>접수됨</option><option value="reviewing"${x.status==='reviewing'?' selected':''}>검토 중</option><option value="resolved"${x.status==='resolved'?' selected':''}>처리 완료</option></select></label><label>관리자 답변<textarea rows="2" maxlength="2000" data-fb-note placeholder="작성자에게 보일 답변">${esc(x.admin_note||'')}</textarea></label><button class="btn primary small" data-fb-save="${esc(x.id)}" type="button">상태·답변 저장</button></div></article>`).join(''):emptyMessage('해당 상태의 피드백이 없습니다.');
}
async function refreshFeedback(){if(DEMO||!user)return;
 $('feedbackNotice').textContent='피드백을 불러오는 중…';
 const {data,error}=await client.from('tripkku_beta_feedback')
  .select('id,user_id,trip_id,category,message,status,admin_note,created_at,updated_at')
  .order('created_at',{ascending:false}).limit(200);
 if(error){$('feedbackNotice').textContent='피드백을 불러올 수 없어요. Supabase SQL Editor에서 02-beta-feedback.sql을 실행했는지 확인해 주세요. ('+error.message+')';return;}
 feedbackEntries=data||[];$('feedbackNotice').textContent='의견은 작성자 본인과 관리자만 열람할 수 있습니다.';renderFeedback();
}
async function submitFeedback(e){e.preventDefault();if(DEMO)return toast('데모에서는 제출할 수 없습니다. 로그인해 주세요.');
 if(!user)return toast('먼저 로그인해 주세요.');
 const form=e.currentTarget,category=form.elements.category.value,message=form.elements.message.value.trim(),tripId=form.elements.tripId.value;
 if(!['bug','idea','other'].includes(category)||message.length<5||message.length>2000)return toast('의견은 5~2000자로 작성해 주세요.');
 const button=$('feedbackSendBtn');setBusy(button,true,'관리자에게 보내기');
 try{const row={category,message,trip_id:tripId||null};
  const {error}=await client.from('tripkku_beta_feedback').insert(row);if(error)throw error;
  form.elements.message.value='';$('feedbackNotice').textContent='피드백이 접수됐습니다. 감사합니다!';toast('피드백을 보냈습니다.');await refreshFeedback();
 }catch(err){$('feedbackNotice').textContent='전송 실패: '+err.message;}finally{setBusy(button,false,'관리자에게 보내기');}
}
async function updateAdminFeedback(id){if(!isBetaAdmin||DEMO)return;
 const entry=[...document.querySelectorAll('[data-feedback-id]')].find(e=>e.dataset.feedbackId===id);if(!entry)return;
 const status=entry.querySelector('[data-fb-status]').value,admin_note=entry.querySelector('[data-fb-note]').value.trim();
 if(!['new','reviewing','resolved'].includes(status)||admin_note.length>2000)return toast('처리 상태와 답변을 확인해 주세요.');
 const btn=entry.querySelector('[data-fb-save]');setBusy(btn,true,'상태·답변 저장');
 try{const {data,error}=await client.from('tripkku_beta_feedback').update({status,admin_note}).eq('id',id).select('id');
  if(error)throw error;if(!data?.length)throw new Error('관리자 권한을 확인해 주세요.');toast('처리 상태와 답변이 저장됐습니다.');await refreshFeedback();
 }catch(err){toast('관리자 저장 실패: '+err.message);}finally{setBusy(btn,false,'상태·답변 저장');}
}
// Admin-only legacy navigation and COPY into a new NEXT travel plan.
// Admin flag comes solely from Supabase RLS-verified tripkku_beta_admins (not localStorage or account email).
function legacyExpensePayer(entry){
 if(entry.payer!=='legacy-oita-friend')return entry.payer;
 const oldOwner=activeDoc().meta?.legacyOitaOwnerId;
 return members.find(x=>x.user_id!==oldOwner)?.user_id||entry.payer;
}

function bindHandlers(){
 $('goHome').addEventListener('click',goHome);$('backHome').addEventListener('click',goHome);
 window.__tripkkuBack=()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();if(d){d.close();return true;}if(!$('tripScreen').hidden){goHome();return true;}return false;}; // 토스 미니앱: 토스 뒤로가기 버튼이 부른다(toss-ads.js)
 $('editTrip').addEventListener('click',openTripEdit);$('tripEditForm').addEventListener('submit',e=>void saveTripEdit(e));
 $('tripEditAddBtn').addEventListener('click',()=>{const c=$('tripEditAdd').value;if(c&&BY_COUNTRY[c]&&!editCountries.includes(c)){editCountries.push(c);paintEditCountries();}});
 $('tripEditCountries').addEventListener('click',e=>{const r=e.target.closest('[data-remove-country]'),u=e.target.closest('[data-first-country]');
  if(r){editCountries=editCountries.filter(c=>c!==r.dataset.removeCountry);paintEditCountries();}
  if(u){editCountries=[u.dataset.firstCountry,...editCountries.filter(c=>c!==u.dataset.firstCountry)];paintEditCountries();}});
 $('themeToggle').addEventListener('click',()=>{localStorage.setItem('tripkku-next-night',document.body.classList.contains('night')?'no':'yes');applyTheme();});
 $('moodToggle').addEventListener('click',()=>{const old=localStorage.getItem('tripkku-next-mood')||'happy';const next=MOODS[(MOODS.findIndex(x=>x[0]===old)+1)%MOODS.length][0];localStorage.setItem('tripkku-next-mood',next);applyTheme();dispatchEvent(new CustomEvent('tripkku-mood',{detail:next}));});
 // 이메일 로그인: 결제 심사 담당자·테스트용 계정(운영자가 Supabase에서 만든 계정만 가능, 여기서 가입은 받지 않는다)
 $('pushToggle')?.addEventListener('click',()=>void togglePush());
 $('emailLoginForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),btn=e.currentTarget.querySelector('button');setBusy(btn,true);
  try{const {error}=await client.auth.signInWithPassword({email:String(f.get('email')||'').trim(),password:String(f.get('password')||'')});if(error)$('authError').textContent='이메일 또는 비밀번호가 맞지 않아요.';}
  catch(err){$('authError').textContent='로그인하지 못했어요. '+err.message;}finally{setBusy(btn,false);}});
 $('loginBtn').addEventListener('click',()=>void login('google'));$('kakaoLoginBtn').addEventListener('click',()=>void login('kakao'));$('logoutBtn').addEventListener('click',async()=>{if(DEMO){goHome();return;}await client.auth.signOut();user=null;trip=null;isBetaAdmin=false;$('feedbackTop').hidden=true;$('adminFeedbackBtn').hidden=true;$('adminTripPanel').hidden=true;showScreen('auth');});
 $('newTripForm').addEventListener('submit',e=>void createTripFromForm(e));$('refreshTrips').addEventListener('click',()=>void loadTrips());
 $('joinBtn').addEventListener('click',()=>void joinTrip($('joinCode').value));$('inviteTop').addEventListener('click',()=>void copyInvite());
 $('inviteDialogClose').addEventListener('click',()=>$('inviteDialog').close());$('inviteShareForm').addEventListener('submit',e=>void createShareInvite(e,false));$('inviteRotateBtn').addEventListener('click',()=>void createShareInvite(null,true));
 $('inviteLinkCopyBtn').addEventListener('click',()=>void copyTextSafe($('inviteCreatedLink').value));
 $('inviteMemberList').addEventListener('click',e=>{const b=e.target.closest('[data-remove-member]');if(b)void removeTripMember(b.dataset.removeMember);});
 $('adminTripRefresh').addEventListener('click',()=>void loadAdminTripIndex());
 $('adminTripList').addEventListener('click',e=>{const b=e.target.closest('[data-admin-view-trip]');if(b)void openAdminTripPreview(b.dataset.adminViewTrip);});
 const homeListAction=e=>{
  const target=e.target.closest('button');if(!target)return;
  if(target.dataset.shareTrip){void (async()=>{await openTrip(target.dataset.shareTrip);if(isTripOwner())await copyInvite();})();return;}
  if(target.dataset.hideTrip){void setTripHidden(target.dataset.hideTrip,true,target);return;}
  if(target.dataset.unhideTrip){void setTripHidden(target.dataset.unhideTrip,false,target);return;}
  if(target.dataset.deleteTrip){void removeTripFromHome(target.dataset.deleteTrip,'delete',target);return;}
  if(target.dataset.leaveTrip){void removeTripFromHome(target.dataset.leaveTrip,'leave',target);return;}
  if(target.dataset.openTrip)void openTrip(target.dataset.openTrip);
 };
 $('tripList').addEventListener('click',homeListAction);
 $('openNewTrip').addEventListener('click',()=>{$('newTripDialog').showModal();});
 $('homeLive').addEventListener('click',()=>{if(!window.tripkkuLive?.country)document.querySelector('.tripkku-live-toggle')?.click();});
 // 서비스 워커: 다시 열 때 빠르게 + 오프라인에서도 화면이 뜨게(데이터는 캐시하지 않음)
 if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){
  // 새 버전이 올라오면 알아서 한 번 새로고침해 최신 화면을 보여 준다(영상 만드는 중에는 기다림)
  const had=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had||reloaded)return;const go=()=>{if(reloaded)return;if(document.querySelector('#journeyDialog[open]'))return setTimeout(go,5000);reloaded=true;location.reload();};go();});
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
   const check=()=>reg.update().catch(()=>{});document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});setInterval(check,30*60*1000);}).catch(()=>{}));}
 // 홈 화면 바로가기 '새 여행 만들기'
 if(new URLSearchParams(location.search).get('new')==='1')setTimeout(()=>{if(user||DEMO)$('openNewTrip')?.click();},1200);
 $('fxAmount').addEventListener('input',()=>void renderHomeFx());$('fxCurrency').addEventListener('change',()=>{homeFx.manual=true;void renderHomeFx();});
 $('fxSwap').addEventListener('click',async()=>{const inp=$('fxAmount'),v=Number(String(inp.value).replace(/,/g,''));homeFx.rev=!homeFx.rev;try{localStorage.setItem('tripkku-fx-rev',homeFx.rev?'1':'0');}catch{}
  // 방금 계산한 결과를 새 입력값으로 넘겨 바로 반대로 볼 수 있게
  if(inp.value.trim()&&Number.isFinite(v)){try{const r=await homeFxRate($('fxCurrency').value);inp.value=String(homeFx.rev?Math.round(v/r):+(v*r).toFixed(2));}catch{}}
  void renderHomeFx();});
 document.addEventListener('tripkku-live',()=>{if(!$('homeScreen').hidden)renderTripList();else renderHomeLive();});
 $('hiddenTripList').addEventListener('click',homeListAction);
 document.querySelectorAll('#mainNav button').forEach(b=>b.addEventListener('click',()=>{chooseTab(b.dataset.tab);window.scrollTo({top:0,behavior:'smooth'});}));
 $('regeneratePlan').addEventListener('click',()=>void generatePlan());$('addEvent').addEventListener('click',()=>openEventDialog());
 $('eventForm').addEventListener('submit',e=>void submitEvent(e));
 document.querySelectorAll('[data-close-dialog]').forEach(b=>b.addEventListener('click',() => $(b.dataset.closeDialog).close()));
 $('conflictCancel').addEventListener('click',()=>void conflictAction('cancel'));
 $('conflictAdjust').addEventListener('click',()=>void conflictAction('adjust'));
 $('conflictReplace').addEventListener('click',()=>void conflictAction('replace'));
 $('todoForm').addEventListener('submit',e=>void addTodo(e));$('saveNotes').addEventListener('click',()=>void saveNotes());
 $('fileUpload').addEventListener('change',e=>void uploadPrivateFiles(e));
 $('expenseForm').addEventListener('submit',e=>void addExpense(e));
 $('placeForm').addEventListener('submit',e=>void addPlace(e));$('reelForm').addEventListener('submit',e=>void addReel(e));
 $('bookingForm').addEventListener('submit',e=>void addBooking(e));$('bookingUpload').addEventListener('change',bookingFileChanged);$('bookingAnalyze').addEventListener('click',()=>void analyzeBooking());
 $('localLanguage').addEventListener('change',()=>{
  const lang=$('localLanguage').value;void saveTrip(d=>{d.meta.language=lang;d.meta.translatorOverride=true;},languageLabel(lang)+' 번역 언어로 변경했습니다.');
 });
 $('translationDirection').addEventListener('change',()=>{$('translateExternal').href=translateExternalUrl();updateTranslationSwapLabel();});
 $('translateRun').addEventListener('click',()=>void translateText());$('translateMic').addEventListener('click',startSpeech);
 $('translateSourceSpeak').addEventListener('click',()=>speak($('translateInput').value,$('translationDirection').value==='to-ko'?$('localLanguage').value:'ko'));
 $('translateSpeak').addEventListener('click',()=>speak($('translateOutput').value,lastTranslatedLang||$('localLanguage').value));
 $('translateCopy').addEventListener('click',async()=>{const t=$('translateOutput').value;if(!t)return;try{await navigator.clipboard.writeText(t);setTranslateStatus('번역 결과를 복사했습니다.');}catch{setTranslateStatus('복사가 제한됐어요. 결과를 길게 눌러 복사해 주세요.');}});
 $('translateSwitch').addEventListener('click',swapTranslate);
 $('translateInput').addEventListener('input',()=>{$('translateExternal').href=translateExternalUrl();});
 $('chatForm').addEventListener('submit',e=>void sendChat(e));
 $('feedbackTop').addEventListener('click',()=>void openFeedback(false));
 $('adminFeedbackBtn').addEventListener('click',()=>void openFeedback(true));
 $('feedbackBack').addEventListener('click',closeFeedback);
 $('feedbackForm').addEventListener('submit',e=>void submitFeedback(e));
 $('feedbackRefresh').addEventListener('click',()=>void refreshFeedback());
 $('feedbackFilter').addEventListener('change',renderFeedback);
 $('feedbackAdminList').addEventListener('click',e=>{const b=e.target.closest('[data-fb-save]');if(b)void updateAdminFeedback(b.dataset.fbSave);});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&trip&&!DEMO)void refreshTripFromCloud();});
 window.addEventListener('focus',()=>{if(trip&&!DEMO)void refreshTripFromCloud();});
 setInterval(()=>{if(trip&&!DEMO&&!document.hidden)void refreshTripFromCloud();},120000);
}
void init();
