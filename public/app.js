import {tariffComparison,tariffConditions,responseGuidance,paymentHelp,trackingHelp,recoveryGuidance,customerFaqs} from './customer-guidance.js?v=2';
import {filterTeam,filterPartners,notificationPage,notificationCategory,passwordTarget} from './admin-workspace.js?v=2';
import { clientPageRecords } from './client-filter.js';
import { activeSubscription as isActiveSubscription, displayDate } from './payment-state.js';
import { subscriptionSummary } from './subscription-summary.js?v=2';
import { createRegistrationFlow } from './registration-flow.js?v=2';
import { createPresentation } from './presentation.js';
import { createRequestDrafts, requestDraftContext, sameRequestDraftValues } from './request-drafts.js';
import { checkoutQuotaRows, serviceMatches, createServiceSelection, verifiedContactDetails } from './product-details.js?v=3';
import { staticCyr } from './ui-localization.js?v=2';
import { api, resetApiContext, cancelApiReads } from './api.js?v=5';
import { packageName, packageTiers } from './package-tiers.js';
import { normalizeLogin, normalizePhone } from './auth-input.js';
import { authDestination, callReturn, checkoutReturn, checkoutAuthLink, requestReturn, requestAuthLink } from './auth-navigation.js?v=3';
import { siteContent } from './site-content.js?v=12';
import { paymentMethods, cardPaymentNote, manualPaymentInfo } from './manual-payment.js?v=2';
import { captureLeadSource, readLeadSource } from './lead-source.js?v=1';
import { serviceContent } from './service-content.js?v=3';
import { mobileCategoryGroups, categoryIcons, mobileSectionDescriptions } from './mobile-navigation.js?v=5';
import { requestContact, teamGroups, resetWorkspace, coordinatorChoices, workspaceViewAllowed } from './workspace-roles.js?v=5';
import {requestAccessNotice,requestAccessPolicy} from './request-access.js?v=3';
import { requestStatuses, sectionHelp, copyTranslations } from './interface-copy.js?v=5';
import { notificationCopy } from './notification-copy.js?v=3';
import { notificationChanges } from './notification-alerts.js?v=2';
import { deadlineChanges } from './case-deadline.js';
import { paymentPanel, paymentMoney } from './payments.js?v=5';
import { createWebCalls } from './web-call.js?v=1';
import { returnedPayment, paymentPending } from './payment-return.js';
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app'), desktopDialog = $('#modal');
const modal = createPresentation(desktopDialog, {
 mobile: () => mobileViewport(), mount: mountMobilePresentation,
 closed: () => { releaseFileUrls(); document.body.classList.remove('mobile-page-open'); }
});
let navigationReady=false, renderedHash=null;
let paymentReturnTimer;
const serviceSelection=createServiceSelection();
history.replaceState({...history.state,zarEntry:true},'');
if('scrollRestoration' in history)history.scrollRestoration='manual';
function savedScript(){try{return localStorage.getItem('zar_script')==='cyr'?'cyr':'lat';}catch{return 'lat';}}
const state = { config: null, backendConfigured: null, lastSubmission: null, lastTrack: null, user: null, cases: [], caseOffset: 0, casesHasMore: false, partners: [], clients: [], team: [], packages: [], stats: null, notifications: [], notificationKnownIds: null, notificationUnread: 0, filters: { search: '', status: '', category: '', overdue: false, tab: 'all' }, script: savedScript() };
function savedNotificationSound(){try{return localStorage.getItem('zar_notification_sound')!=='off';}catch{return true;}}
let notificationSoundEnabled=savedNotificationSound(),notificationAudioContext=null,notificationPollRunning=false;
function unlockNotificationSound(){
 if(!notificationSoundEnabled)return;
 const AudioContextType=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextType)return;
 try{notificationAudioContext ||= new AudioContextType();if(notificationAudioContext.state==='suspended')notificationAudioContext.resume().catch(()=>{});}catch{}
}
function playNotificationSound(){
 if(!notificationSoundEnabled)return;
 unlockNotificationSound();
 const context=notificationAudioContext;if(!context)return;
 const play=()=>{const now=context.currentTime;for(let i=0;i<2;i++){const start=now+i*.22,osc=context.createOscillator(),gain=context.createGain();osc.type='sine';osc.frequency.value=i?1046:784;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.16,start+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+.18);osc.connect(gain);gain.connect(context.destination);osc.start(start);osc.stop(start+.19);}};
 if(context.state==='running')play();else context.resume().then(play).catch(()=>{});
}
document.addEventListener('pointerdown',unlockNotificationSound,{passive:true});
const cyrMap = {
  'Assalomu alaykum': 'Ассалому алайкум',
  'So‘nggi murojaatlarim': 'Сўнгги мурожаатларим',
  'Mening xizmatlarim': 'Менинг хизматларим',
  'Huquqiy yordam': 'Ҳуқуқий ёрдам', 'Psixolog': 'Психолог', 'Tibbiy xizmat': 'Тиббий хизмат',
  'Bolalar': 'Болалар', 'Keksalar': 'Кексалар', 'Ayollar': 'Аёллар',
  'Tadbirkorlik': 'Тадбиркорлик', 'Bank / kredit': 'Банк / кредит', 'Hujjatlar': 'Ҳужжатлар',
  'Enaga': 'Энага', 'Qarovchi': 'Қаровчи', 'Klining': 'Клининг', 'Usta': 'Уста', 'Boshqa': 'Бошқа',
  'Qabul qilindi': 'Қабул қилинди', 'O‘rganilmoqda': 'Ўрганилмоқда', 'Hamkor izlanmoqda': 'Ҳамкор изланмоқда',
  'Kelishilmoqda': 'Келишилмоқда', 'Aloqa o‘rnatildi': 'Алоқа ўрнатилди', 'Yakunlandi': 'Якунланди',
  'Bekor qilindi': 'Бекор қилинди', 'Kutilmoqda': 'Кутилмоқда', 'Xizmat ko‘rsatildi': 'Хизмат кўрсатилди',
  'Mijoz': 'Мижоз', 'Koordinator': 'Координатор', 'Direktor': 'Директор', 'Hamkor': 'Ҳамкор',
  'Oddiy': 'Оддий', 'Shoshilinch': 'Шошилинч'
};
const tr = (s) => (state.script === 'cyr' && (copyTranslations[s]||cyrMap[s]||staticCyr[s])) ? (copyTranslations[s]||cyrMap[s]||staticCyr[s]) : s;
const statusNames = Object.fromEntries(Object.entries(requestStatuses).map(([id,copy])=>[id,copy.title[0]]));
// Statuses the coordinator buttons set; 'reviewing' and 'arranging' remain only on older requests.
const flowStatuses = ['received','searching','contacted','completed','cancelled'];
const serviceNames = { pending: 'Kutilmoqda', accepted: 'Qabul qilindi', contacted: 'Aloqa o‘rnatildi', delivered: 'Xizmat ko‘rsatildi', completed: 'Yakunlandi', cancelled: 'Bekor qilindi' };
const roleNames = { client: 'Mijoz', operator: 'Koordinator', director: 'Direktor', partner: 'Hamkor' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => Number(n || 0).toLocaleString('uz-UZ') + (state.script==='cyr'?' сўм':' so‘m');
const date = (d, time = false) => {
 if(!d)return tr('Belgilanmagan');
 const value=new Date(d);if(Number.isNaN(value.getTime()))return tr('Belgilanmagan');
 const pad=n=>String(n).padStart(2,'0');
 return `${pad(value.getDate())}.${pad(value.getMonth()+1)}.${value.getFullYear()}${time?` · ${pad(value.getHours())}:${pad(value.getMinutes())}`:''}`;
};
const staff = () => ['operator', 'director'].includes(state.user?.role);
// Records saved before migration 021 may still carry a retired service; show the service that replaced it.
const retiredCategories = { defectology:'speech', care:'elderly' };
const category = id => tr(state.config?.categories.find(c => c.id === (retiredCategories[id] || id))?.name || id || 'Boshqa');
const terminal = c => ['completed', 'cancelled'].includes(c.status);
const overdue = c => c.dueAt && new Date(c.dueAt) < new Date() && !terminal(c);
const paths = {
 phone:'M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7l.7 3a2 2 0 0 1-.5 2.1L9 11a16 16 0 0 0 4 4l1.2-1.3a2 2 0 0 1 2.1-.5l3 .7a2 2 0 0 1 2.7 2Z',
 arrow:'M4 12h15m-6-6 6 6-6 6', close:'m6 6 12 12M6 18 18 6', check:'m5 12 4 4L19 6', plus:'M12 5v14M5 12h14',
 shield:'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z M8 12l3 3 5-6', user:'M20 21v-2a7 7 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z', clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2', layers:'m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
 home:'m3 10 9-7 9 7v10H3V10Zm6 10v-7h6v7', file:'M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 12h8M8 16h8', users:'M17 21v-2a6 6 0 0 0-12 0v2M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM19 4a4 4 0 0 1 0 7M20 15a5 5 0 0 1 3 5',
 briefcase:'M3 7h18v14H3V7Zm5 0V3h8v4M3 12c6 4 12 4 18 0M10 13h4', chart:'M4 3v18h17M8 16v-4M13 16V7M18 16V3', bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4', logout:'M9 3H4v18h5M9 12h12m-4-4 4 4-4 4', menu:'M4 6h16M4 12h16M4 18h16',
 scale:'M12 3v18M5 21h14M4 7h16M5 7l-4 7h8L5 7Zm14 0-4 7h8l-4-7Z', medical:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z', sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2', tool:'M14 6a5 5 0 0 0-6 6L2 18l4 4 6-6a5 5 0 0 0 6-6l-4 2-2-2 2-4Z', bank:'m2 8 10-5 10 5H2Zm2 12h16M2 23h20M5 10v8M12 10v8M19 10v8',
 puzzle:'M5 7h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H5v-4a2 2 0 1 0 0-4V7Z',
 book:'M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2V5Zm0 15a2 2 0 0 0 2 2h14v-4M8 7h8M8 11h5', drop:'M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11Zm-3 11a3 3 0 0 0 3 3',
 bolt:'M13 2 4 14h7l-1 8 9-12h-7l1-8Z', chef:'M7 14a4 4 0 0 1-.6-7.9 5.5 5.5 0 0 1 11.2 0A4 4 0 0 1 17 14v6H7v-6ZM7 17h10', dish:'M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4M2 21h20', lotus:'M12 18c-4.4 0-8-3-8-7 3.5 0 6.3 2 8 5 1.7-3 4.5-5 8-5 0 4-3.6 7-8 7Zm0-2c-1.8-2.5-1.8-6.5 0-10 1.8 3.5 1.8 7.5 0 10Z',
 message:'M21 3H3v14h4v4l5-4h9V3ZM7 8h10M7 12h6', mic:'M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0V4ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v4M8 23h8', copy:'M8 8h13v13H8V8ZM16 8V3H3v13h5', download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5', star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z'
};
const icon = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.heart}"/></svg>`;
const brand = () => `<a href="#home" class="brand" aria-label="Zaruriyat bosh sahifasi"><img class="brand-mark brand-logo" src="/images/zaruriyat-logo-96.webp" alt="" width="44" height="44"><span><span class="brand-name">ZARURIYAT</span><span class="brand-sub">${state.script==='cyr'?'Ҳар бир муаммога инсоний ечим.':'Har bir muammoga insoniy yechim.'}</span></span></a>`;
const badge = (s, services = false) => `<span class="pill ${s === 'completed' ? 'green' : s === 'cancelled' ? 'red' : s === 'received' || s === 'pending' ? 'blue' : 'amber'}">${esc(tr((services ? serviceNames : statusNames)[s] || s))}</span>`;
const options = (items, chosen = '', empty = '') => `${empty ? `<option value="">${esc(tr(empty))}</option>` : ''}${items.map(i => { const v = typeof i === 'object' ? i.id : i; const n = typeof i === 'object' ? (i.name || i.id) : i; return `<option value="${esc(v)}" ${String(v) === String(chosen) ? 'selected' : ''}>${esc(items===state.partners||items===state.clients||items===state.team?n:tr(n))}</option>`; }).join('')}`;
const empty = (title, description, button = '') => `<div class="empty">${icon('layers')}<h3>${esc(tr(title))}</h3><p>${esc(tr(description))}</p>${button}</div>`;
const translateAttrs=attrs=>attrs.replace(/(placeholder|aria-label)="([^"]*)"/g,(_,name,text)=>`${name}="${esc(tr(text))}"`);
const field = (name, label, type = 'text', value = '', attrs = '', full = false) => `<div class="field${full ? ' full' : ''}"><label for="${name}">${tr(label)}</label><input id="${name}" name="${name}" type="${type}" value="${esc(value)}" ${translateAttrs(attrs)}></div>`;
const selectField = (name, label, opts, attrs = '') => `<div class="field"><label for="${name}">${tr(label)}</label><select id="${name}" name="${name}" ${translateAttrs(attrs)}>${opts}</select></div>`;
const textareaField = (name, label, value = '', attrs = '', full = true) => `<div class="field${full ? ' full' : ''}"><label for="${name}">${tr(label)}</label><textarea name="${name}" id="${name}" ${translateAttrs(attrs)}>${esc(value)}</textarea></div>`;
const formError = '<div class="form-error" role="alert"></div>';
let caseSearchGeneration=0,caseSearchTimer;
let routeVersion = 0, lastFocus = null, toastTimer;
function toast(text) {
 const message=$('#toast');
 message.textContent=tr(text);
 // Popovers remain visible above modal dialogs as well as fixed navigation.
 message.showPopover?.();
 message.classList.add('visible');
 clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>{message.classList.remove('visible');message.hidePopover?.();},Math.max(4200,Math.min(12000,message.textContent.length*60)));
}
function modalOpen(title, subtitle, content) {
 rememberRequestDraft();
 state.lastSubmission=null;state.lastTrack=null;releaseFileUrls();
 if(!modal.open)lastFocus=document.activeElement;
 modal.innerHTML=`<header class="modal-head"><div><h2 id="modal-title">${esc(tr(title))}</h2>${subtitle?`<p>${esc(tr(subtitle))}</p>`:''}</div><button class="icon-btn" data-action="close" aria-label="${pageLabel('Yopish','Ёпиш')}">${icon('close')}</button></header><div class="modal-body">${content}</div>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;const body=$('.modal-body',modal);if(body)body.scrollTop=0;
 syncPresentationTitle();if(modal.isPage)window.scrollTo(0,0);
}
function modalClose(navigate=false) {
 rememberRequestDraft();
 state.lastSubmission=null;const pageOpen=modal.isPage;
 if(navigate&&isMobileFormRoute()){mobileBack();return;}
 modal.close();
 if(pageOpen){const path=location.hash.slice(1).split('?')[0];location.hash=(path.includes('package-')||path.includes('subscription-'))?'cabinet/packages':path.includes('partner-new')?'cabinet/partners':path.includes('user-new')||path.includes('staff-')?'cabinet/team':state.user?'cabinet/overview':'home';}
 lastFocus?.focus({preventScroll:true});
}
desktopDialog.addEventListener('close',()=>releaseFileUrls());
desktopDialog.addEventListener('cancel',event=>{event.preventDefault();modalClose(true);});
desktopDialog.addEventListener('click',e=>{if(e.target===desktopDialog){const r=desktopDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modalClose(true);}});

const contentText = value => typeof value === 'string' ? value.trim() : String(value?.[state.script] || value?.lat || '').trim();
function availabilityNotice() {
 return state.backendConfigured===false ? `<div class="notice availability-notice" role="status">${pageLabel('Onlayn murojaat xizmati vaqtincha mavjud emas. Markazga +998 55 406 77 55 orqali bog‘laning.','Онлайн мурожаат хизмати вақтинча мавжуд эмас. Марказга +998 55 406 77 55 орқали боғланинг.')}</div>` : '';
}
const localPhoto = value => typeof value==='string' && /^\/images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g)$/i.test(value) ? value : '';
const serviceCopy = (id, type='summary') => { const texts=(serviceContent[id]||serviceContent.other)[type]; return pageLabel(...texts); };
function publicContacts() {
 const raw=typeof siteContent.phone==='string'?siteContent.phone.trim():'';
 const phone=raw.replace(/[\s()-]/g,'');
 const address=contentText(siteContent.address);
 const details=verifiedContactDetails(siteContent,state.script);
 return `<div class="public-contacts"><strong>${pageLabel('Qashqadaryo \u00b7 Qarshida murojaat qabul qilamiz','\u049a\u0430\u0448\u049b\u0430\u0434\u0430\u0440\u0451 \u00b7 \u049a\u0430\u0440\u0448\u0438 \u0431\u0443\u0439\u0438\u0447\u0430 \u043c\u0443\u0440\u043e\u0436\u0430\u0430\u0442\u043b\u0430\u0440 \u049b\u0430\u0431\u0443\u043b \u049b\u0438\u043b\u0430\u043c\u0438\u0437')}</strong>${/^\+998\d{9}$/.test(phone)?`<a href="tel:${esc(phone)}">${icon('phone')}${esc(raw)}</a>`:''}<a class="public-call-link" href="#call">${icon('mic')}${pageLabel('Internet orqali qo‘ng‘iroq','Интернет орқали қўнғироқ')}</a>${address?`<span>${icon('home')}${esc(address)}</span>`:''}${details.hours?`<span>${icon('clock')}${pageLabel('Murojaat qabul qilish','Мурожаат қабул қилиш')}: ${esc(details.hours)}</span>`:''}${details.responseTime?`<span>${esc(details.responseTime)}</span>`:''}${details.map?`<a href="${esc(details.map)}" target="_blank" rel="noopener noreferrer">${pageLabel('Xaritada ochish','Харитада очиш')} ${icon('arrow')}</a>`:''}</div>`;
}
function centerCard() {
 const photo=localPhoto(siteContent.center?.image);
 const raw=typeof siteContent.phone==='string'?siteContent.phone.trim():'';
 const phone=raw.replace(/[\s()-]/g,'');
 const address=contentText(siteContent.address);
 const details=verifiedContactDetails(siteContent,state.script);
 return `<figure class="center-card">${photo?`<img src="${esc(photo)}" alt="ZARURIYAT CENTER" width="1254" height="1254" loading="eager" fetchpriority="high">`:''}<figcaption><h2>ZARURIYAT CENTER</h2>${/^\+998\d{9}$/.test(phone)?`<a class="center-phone" href="tel:${esc(phone)}">${icon('phone')}<span>${esc(raw)}</span></a>`:''}${address?`<p class="center-address">${icon('home')}<span>${esc(address)}</span></p>`:''}${details.hours?`<p class="center-address center-hours">${icon('clock')}<span>${pageLabel('Murojaat qabul qilish','Мурожаат қабул қилиш')}: ${esc(details.hours)}</span></p>`:''}${details.map?`<a class="center-map" href="${esc(details.map)}" target="_blank" rel="noopener noreferrer">${pageLabel('Xaritada qidirish','Харитада қидириш')} ${icon('arrow')}</a>`:''}</figcaption></figure>`;
}
function familyCards() {
 const {purchaseDisabled=false}=arguments[0]||{};
 return packageTiers.map((tier,i)=>{
 const unlimited=pageLabel('Cheksiz','Чексиз');
 const monthly=count=>pageLabel(`Oyiga ${count} marta`,`Ойига ${count} марта`);
 const services=[
 ['Koordinatorga murojaat','Координаторга мурожаат',unlimited],
 ['Huquqiy maslahat va yo‘l-yo‘riq','Ҳуқуқий маслаҳат ва йўл-йўриқ',monthly(tier.legalConsultations)],
 ['Psixolog bilan konsultatsiya','Психолог билан консультация',monthly(tier.psychologicalConsultations)],
 ['Tibbiy mutaxassis / klinikaga yo‘naltirish','Тиббий мутахассис / клиникага йўналтириш',unlimited],
 ['Bolalar ta’limi / repetitor bo‘yicha yo‘naltirish','Болалар таълими / репетитор бўйича йўналтириш',unlimited],
 ['Maishiy xizmatlarga yo‘naltirish (tozalash, ustalar va h.k.)','Маиший хизматларга йўналтириш (тозалаш, усталар ва ҳ.к.)',unlimited]
 ];
 if(i===0)services.push(['Hamkorlar bazasidan foydalanish','Ҳамкорлар базасидан фойдаланиш',unlimited]);
 if(i>0)services.push(['Tadbirkorlik bo‘yicha maslahat','Тадбиркорлик бўйича маслаҳат',monthly(tier.businessConsultations)],['Hamkor shartlarini kelishishda yordam','Ҳамкор шартларини келишишда ёрдам',unlimited]);
 if(i===2)services.push(['Shaxsiy oila koordinatori','Шахсий оила координатори',unlimited],['Ustuvor navbat · vaqt kelishiladi','Устувор навбат · вақт келишилади',unlimited],['Hujjat jarayonlarini kuzatish','Ҳужжат жараёнларини кузатиш',unlimited],['Premium hamkorlar imtiyozlari · shartlari kelishiladi','Premium ҳамкорлар имтиёзлари · шартлари келишилади',unlimited]);
 const titles=[['Kundalik yordam','Кундалик ёрдам'],['Oila uchun keng imkoniyatlar','Оила учун кенг имкониятлар'],['Oila uchun shaxsiy yordam tizimi','Оила учун шахсий ёрдам тизими']];
 const summaries=[['Kundalik masalalarda ishonchli ko‘mak va yo‘naltirish.','Кундалик масалаларда ишончли кўмак ва йўналтириш.'],['Siz va oilangiz uchun ko‘proq xizmatlar va qo‘llab-quvvatlash.','Сиз ва оилангиз учун кўпроқ хизматлар ва қўллаб-қувватлаш.'],['Oilangizga maksimal qo‘llab-quvvatlash va shaxsiy yondashuv.','Оилангизга максимал қўллаб-қувватлаш ва шахсий ёндашув.']];
 const renderServices=items=>`<ul class="package-services">${items.map(([lat,cyr,limit])=>`<li><span>${pageLabel(lat,cyr)}</span><b>${limit}</b></li>`).join('')}</ul>`;
 const previewServices=services.slice(0,3),moreServices=services.slice(3);
 const serviceList=`${renderServices(previewServices)}${moreServices.length?`<details class="package-more"${mobileViewport()?'':' open'}><summary>${pageLabel(`Yana ${moreServices.length} ta xizmat`,`Яна ${moreServices.length} та хизмат`)}</summary>${renderServices(moreServices)}</details>`:''}`;
 const price=String(tier.monthlyPrice).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
 return `<article class="package-card package-${tier.name.toLowerCase()} ${i===1?'featured':''}"><span class="label">${pageLabel('Oila paketi','Оила пакети')}</span><h3>${tier.name}</h3><h4>${pageLabel(...titles[i])}</h4><p>${pageLabel(...summaries[i])}</p><div class="package-price"><strong>${price}</strong> <span>${pageLabel('so‘m / oy','сўм / ой')}</span></div><div class="package-members">${icon('users')} ${pageLabel(`Oila a’zolari: ${tier.familyMembers} nafargacha`,`Оила аъзолари: ${tier.familyMembers} нафаргача`)}</div><div class="package-line"></div>${serviceList}${tariffConditions(tier,state.script)}<button class="text-btn" data-action="buy-package" data-package="${tier.name}"${purchaseDisabled?' disabled aria-disabled="true"':''}>${purchaseDisabled?pageLabel('Obuna tugagach tanlash','Обунангиз тугагач танланг'):pageLabel('Paketni tanlash','Пакетни танлаш')} ${purchaseDisabled?'':icon('arrow')}</button></article>`;
 }).join('');
}
function landing() {
 app.dataset.page='public';
 app.innerHTML=`<header class="site-header"><div class="container nav-inner">${brand()}<nav class="nav-links" aria-label="Asosiy navigatsiya"><button class="icon-btn compact-site-menu" data-action="site-menu" aria-label="${pageLabel('Menyuni ochish','Менюни очиш')}">${icon('menu')}</button><a href="#services">${state.script==='cyr'?'Хизматлар':'Xizmatlar'}</a><a href="#how">${state.script==='cyr'?'Қандай ишлайди':'Qanday ishlaydi'}</a><a href="#family">${state.script==='cyr'?'Оила учун':'Oila uchun'}</a><a href="#track" data-action="track">${state.script==='cyr'?'Мурожаатни кузатиш':'Murojaatni kuzatish'}</a><button class="script-toggle" data-action="toggle-script" title="Alifboni o‘zgartirish">${state.script==='cyr'?'O‘zb (Lotin)':'Ўзб (Кирилл)'}</button><button class="btn outline header-login-btn" data-action="${state.user?'cabinet':'login'}">${icon('user')}${state.user?(state.script==='cyr'?'Менинг кабинетим':'Mening kabinetim'):(state.script==='cyr'?'Кабинетга кириш':'Kabinetga kirish')}</button></nav></div></header>
 <main id="main"><div class="container">${availabilityNotice()}<section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="tiny-dot"></span> ${state.script==='cyr'?'Қаршида · Оилангиз учун хизматлар':'Qarshida · Oilangiz uchun xizmatlar'}</div><h1>${state.script==='cyr'?'Муаммоингизни<br>айтинг. <em>Ечимни<br>бирга топамиз.</em>':'Muammoingizni<br>ayting. <em>Yechimni<br>birga topamiz.</em>'}</h1><p>${state.script==='cyr'?'Муаммоингизни ёзиб қолдиринг — координатор сизга қўнғироқ қилади ва керакли мутахассисни топиб беради.':'Muammoingizni yozib qoldiring — koordinator sizga qo‘ng‘iroq qiladi va kerakli mutaxassisni topib beradi.'}</p><div class="hero-actions"><button class="btn glow-btn" data-action="request">${icon('heart')} ${state.script==='cyr'?'Мурожаат қолдириш':'Murojaat qoldirish'} ${icon('arrow')}</button><a class="btn outline hero-call-btn" href="${mobileViewport()?'tel:+998554067755':'#call'}">${icon(mobileViewport()?'phone':'mic')} ${mobileViewport()?(state.script==='cyr'?'Қўнғироқ қилиш':'Qo‘ng‘iroq qilish'):(state.script==='cyr'?'Интернет орқали қўнғироқ':'Internet orqali qo‘ng‘iroq')}</a></div><div class="hero-features"><div class="hf-item">${icon('phone')} <span>${state.script==='cyr'?'Координатор ўзи қўнғироқ қилади':'Koordinator o‘zi qo‘ng‘iroq qiladi'}</span></div><div class="hf-item">${icon('user')} <span>${state.script==='cyr'?'Мутахассисни биз топамиз':'Mutaxassisni biz topamiz'}</span></div><div class="hf-item">${icon('clock')} <span>${state.script==='cyr'?'Мурожаат 24/7 қабул қилинади':'Murojaat 24/7 qabul qilinadi'}</span></div></div></div>
 <div class="hero-showcase has-real-photos center-showcase">${centerCard()}</div></section>
 <section class="section" id="services"><div class="section-heading"><div><div class="eyebrow">01 / ${state.script==='cyr'?'Хизмат йўналишлари':'Xizmat yo‘nalishlari'}</div><h2>${state.script==='cyr'?'Сизга қандай ёрдам керак?':'Sizga qanday yordam kerak?'}</h2></div><p>${state.script==='cyr'?'Қаршида керакли йўналишни танланг. Координатор эҳтиёжингизни аниқлаб, хизматни ташкил қилишда кўмаклашади.':'Qarshida kerakli yo‘nalishni tanlang. Koordinator ehtiyojingizni aniqlab, xizmatni tashkil qilishda ko‘maklashadi.'}</p></div><div class="service-grid">${state.config.categories.filter(c=>c.id!=='other').map(c=>`<button class="service-tile" data-action="request" data-category="${esc(c.id)}"><div class="tile-icon-wrap">${icon(categoryIcons[c.id]||'layers')}</div><div class="tile-info"><span class="tile-title">${esc(tr(c.name))}</span><span class="tile-sub">${esc(serviceCopy(c.id))}</span></div>${icon('arrow','arrow')}</button>`).join('')}<button class="service-tile other" data-action="request" data-category="${esc(state.config.categories.find(c=>c.id==='other')?.id||'other')}"><div class="tile-icon-wrap">${icon('tool')}</div><div class="tile-info"><span class="tile-title">${state.script==='cyr'?'Бошқа йўналишлар':'Boshqa yo‘nalishlar'}</span><span class="tile-sub">${esc(serviceCopy('other'))}</span></div>${icon('arrow','arrow')}</button></div>
 <div class="unknown-banner"><div class="unknown-content"><span class="pill amber"><span class="tiny-dot"></span> ${state.script==='cyr'?'Алоҳида имконият · Хизматни ташкил қилиш':'Alohida imkoniyat · Xizmatni tashkil qilish'}</span><h3>${state.script==='cyr'?'Қаердан бошлаш ёки қайси мутахассис кераклигини билмайсизми?':'Qayerdan boshlash yoki qaysi mutaxassis kerakligini bilmayapsizmi?'}</h3><p>${state.script==='cyr'?'Муаммоингизни оддий ўз сўзингиз билан айтинг. ZARURIYAT координатори барча керакли мутахассисларни аниқлаб, битта мурожаат ичида ҳаммасини ташкиллаштириб беради.':'Muammoingizni oddiy o‘z so‘zingiz bilan ayting. ZARURIYAT koordinatori kerakli mutaxassislarni aniqlab, barcha xizmatlarni bitta murojaat ichida tashkillashtirib beradi.'}</p><div class="unknown-action-row"><button class="btn prominent-help-btn" data-action="request-unknown">${icon('heart')} ${state.script==='cyr'?'Қайси хизмат кераклигини билмайман':'Qaysi xizmat kerakligini bilmayman'} ${icon('arrow')}</button><span class="unknown-hint">${icon('shield')} ${state.script==='cyr'?'Эҳтиёжингизга мос йўналтириш':'Ehtiyojingizga mos yo‘naltirish'}</span></div></div><div class="unknown-media"><img src="/images/services.webp" alt="Zaruriyat xizmatlarni tashkil qilish" class="unknown-img" width="380" height="260" loading="lazy"></div></div></section></div>
 <section class="how-section" id="how"><div class="container section"><div class="section-heading"><div><div class="eyebrow">02 / ${state.script==='cyr'?'Қандай ишлайди':'Qanday ishlaydi'}</div><h2>${state.script==='cyr'?'Мурожаатдан ечимгача.':'Murojaatdan yechimgacha.'}</h2></div><p>${state.script==='cyr'?'Қаршида мурожаат қилиш ва хизматни ташкил этиш учун тўрт қадам.':'Qarshida murojaat qilish va xizmatni tashkil etish uchun to‘rt qadam.'}</p></div><div class="how-split-layout"><div class="how-media-panel"><div class="how-img-container"><img src="/images/how.webp" alt="Qanday ishlaydi" class="how-main-img" width="520" height="420" loading="lazy"><div class="how-glass-badge"><span class="hgb-icon">${icon('heart')}</span><div><b>${state.script==='cyr'?'Битта мурожаат — яхлит ечим':'Bitta murojaat — yaxlit yechim'}</b><p>${state.script==='cyr'?'Мутахассисларни ўзингиз изламайсиз':'Mutaxassislarni o‘zingiz izlamaysiz'}</p></div></div></div></div><div class="steps-timeline"><article class="timeline-step"><span class="step-no">01</span><div class="step-body"><h3>${state.script==='cyr'?'Мурожаат қолдиринг':'Murojaat qoldiring'}</h3><p>${state.script==='cyr'?'Исм, телефон ва муаммоингизни қисқача ёзинг. Бу бир дақиқа вақт олади.':'Ism, telefon va muammoingizni qisqacha yozing. Bu bir daqiqa vaqt oladi.'}</p></div></article><article class="timeline-step"><span class="step-no">02</span><div class="step-body"><h3>${state.script==='cyr'?'Координатор қўнғироқ қилади':'Koordinator qo‘ng‘iroq qiladi'}</h3><p>${state.script==='cyr'?'Координатор сизга телефон қилиб, вазиятни аниқлаштиради.':'Koordinator sizga telefon qilib, vaziyatni aniqlashtiradi.'}</p></div></article><article class="timeline-step"><span class="step-no">03</span><div class="step-body"><h3>${state.script==='cyr'?'Мутахассисни топиб берамиз':'Mutaxassisni topib beramiz'}</h3><p>${state.script==='cyr'?'Координатор мос мутахассис билан ўзи гаплашади. Нарх ва вақт олдиндан сиз билан келишилади.':'Koordinator mos mutaxassis bilan o‘zi gaplashadi. Narx va vaqt oldindan siz bilan kelishiladi.'}</p></div></article><article class="timeline-step"><span class="step-no">04</span><div class="step-body"><h3>${state.script==='cyr'?'Масала ҳал бўлади':'Masala hal bo‘ladi'}</h3><p>${state.script==='cyr'?'Иш тугагач, хизмат сифатини баҳолайсиз. Ҳолатни сайтда ҳам кўриб турасиз.':'Ish tugagach, xizmat sifatini baholaysiz. Holatni saytda ham ko‘rib turasiz.'}</p></div></article></div></div></div></section>
 <div class="container"><section class="section family-section" id="family"><div><div class="eyebrow">03 / ${pageLabel('Oila uchun','Оила учун')}</div><h2>${pageLabel('Oilangiz uchun kerakli xizmatlar — bir joyda!','Оилангиз учун керакли хизматлар — бир жойда!')}</h2><p>${pageLabel('Qarshida ZARURIYAT oila paketi kundalik, huquqiy, ijtimoiy, psixologik va maishiy ehtiyojlarni hal qilishda ko‘maklashadi.','Қаршида ZARURIYAT оила пакети кундалик, ҳуқуқий, ижтимоий, психологик ва маиший эҳтиёжларни ҳал қилишда кўмаклашади.')}</p></div><div>${tariffComparison(packageTiers,state.script)}<div class="package-cards">${familyCards()}</div><div class="notice package-fees">${pageLabel('Tashqi mutaxassislar xizmat haqi paket narxiga kirmaydi va alohida to‘lanishi mumkin. Narxlar bir oylik abonent to‘lovi uchun. Qo‘shimcha xizmatlar va xarajatlar xizmat boshlanishidan oldin siz bilan kelishiladi.','Ташқи мутахассислар хизмат ҳақи пакет нархига кирмайди ва алоҳида тўланиши мумкин. Нархлар бир ойлик абонент тўлови учун. Қўшимча хизматлар ва харажатлар хизмат бошланишидан олдин сиз билан келишилади.')}</div></div></section><section class="section faq-section" id="faq"><div class="section-heading"><div><div class="eyebrow">04 / ${state.script==='cyr'?'Саволлар ва жавоблар':'Savollar va javoblar'}</div><h2>${state.script==='cyr'?'Мурожаатдан олдин билиб олинг.':'Murojaatdan oldin bilib oling.'}</h2></div></div><div class="faq-list">${[
['Хизмат нархи қандай белгиланади?','Xizmat narxi qanday belgilanadi?','Хизмат ҳажми, нархи ва бажариш вақти хизмат бошланишидан олдин сиз билан келишилади. Мурожаат юбориш автоматик тўлов эмас.','Xizmat hajmi, narxi va bajarish vaqti xizmat boshlanishidan oldin siz bilan kelishiladi. Murojaat yuborish avtomatik to‘lov emas.'],
['Оила пакетларига нима киради?','Oila paketlariga nima kiradi?','STANDARD — 99 000 сўм/ой, 4 нафаргача; COMFORT — 199 000 сўм/ой, 5 нафаргача; PREMIUM — 399 000 сўм/ой, 6 нафаргача. Хизматлар ва ойлик маслаҳат лимитлари тариф карточкаларида кўрсатилган.','STANDARD — 99 000 so‘m/oy, 4 nafargacha; COMFORT — 199 000 so‘m/oy, 5 nafargacha; PREMIUM — 399 000 so‘m/oy, 6 nafargacha. Xizmatlar va oylik maslahat limitlari tarif kartochkalarida ko‘rsatilgan.'],
['Мурожаатни қандай кузатаман?','Murojaatni qanday kuzataman?','Мурожаатларингиз ва уларнинг ҳолати шахсий кабинетда кўринади. Telegram ботни уласангиз, ҳолат ўзгарганда ботга хабар келади.','Murojaatlaringiz va ularning holati shaxsiy kabinetda ko‘rinadi. Telegram botni ulasangiz, holat o‘zgarganda botga xabar keladi.'],
['Шошилинч вазиятда ёрдам берасизми?','Shoshilinch vaziyatda yordam berasizmi?','Платформа кундалик хизматларни мувофиқлаштиради. Ҳаёт ёки соғлиққа хавф туғилганда онлайн жавобни кутмасдан тегишли фавқулодда хизматга боғланинг.','Platforma kundalik xizmatlarni muvofiqlashtiradi. Hayot yoki sog‘liqqa xavf tug‘ilganda onlayn javobni kutmasdan tegishli favqulodda xizmatga bog‘laning.']
].map(([cq,lq,ca,la])=>`<details><summary>${state.script==='cyr'?cq:lq}</summary><p>${state.script==='cyr'?ca:la}</p></details>`).join('')}${customerFaqs(state.script)}</div></section><section class="contact-band"><div><h2>${state.script==='cyr'?'Ҳар бир ечим суҳбатдан бошланади.':'Har bir yechim suhbatdan boshlanadi.'}</h2><p>${state.script==='cyr'?'Муаммоингиз катта ёки кичик бўлишидан қатъи назар, бизга айтинг.':'Muammoingiz katta yoki kichik bo‘lishidan qat’i nazar, bizga ayting.'}</p>${publicContacts()}</div><button class="btn prominent-contact-btn" data-action="request">${icon('heart')} ${state.script==='cyr'?'Мурожаат қолдириш':'Murojaat qoldirish'} ${icon('arrow')}</button></section></div></main><footer class="site-footer"><div class="container"><div class="footer-inner">${brand()}<div class="footer-links"><button data-action="privacy">${state.script==='cyr'?'Махфийлик ва розилик':'Maxfiylik va rozilik'}</button><button data-action="track">${state.script==='cyr'?'Мурожаатни кузатиш':'Murojaatni kuzatish'}</button><span>${state.script==='cyr'?'Инсоний ёндашув. Шаффоф жараён.':'Insoniy yondashuv. Shaffof jarayon.'}</span></div></div><p class="footer-bottom">© ${new Date().getFullYear()} ZARURIYAT. ${state.script==='cyr'?'Онлайн хизматларни мувофиқлаштириш платформаси. Давлат хизмати эмас. Шошилинч ёрдам учун тегишли фавқулодда хизматга (102, 103) мурожаат қилинг.':'Onlayn xizmatlarni muvofiqlashtirish platformasi. Davlat xizmati emas. Shoshilinch yordam uchun tegishli favqulodda xizmatga (102, 103) murojaat qiling.'}</p></div></footer>${mobileBottomNav('public')}`;
}
function siteMenuDialog() {
  const isCyr = state.script === 'cyr';
  modalOpen(
    isCyr ? 'Платформа бўлимлари' : 'Platforma bo‘limlari',
    isCyr ? 'Тезкор навигация ва боғланиш' : 'Tezkor navigatsiya va bog‘lanish',
    `<div class="site-menu-list">
      <a href="#services" class="site-menu-item" data-action="close">${icon('layers')} <div><b>${isCyr ? 'Хизмат йўналишлари' : 'Xizmat yo‘nalishlari'}</b><small>${isCyr ? 'Эҳтиёжингизга мос хизматлар' : 'Ehtiyojingizga mos xizmatlar'}</small></div> ${icon('arrow')}</a>
      <a href="#how" class="site-menu-item" data-action="close">${icon('clock')} <div><b>${isCyr ? 'Қандай ишлайди?' : 'Qanday ishlaydi?'}</b><small>${isCyr ? 'Қаршида хизматни ташкил қилиш' : 'Qarshida xizmatni tashkil qilish'}</small></div> ${icon('arrow')}</a>
      <a href="#family" class="site-menu-item" data-action="close">${icon('heart')} <div><b>${isCyr ? 'Оила пакетлари' : 'Oila paketlari'}</b><small>${isCyr ? 'STANDARD, COMFORT, PREMIUM' : 'STANDARD, COMFORT, PREMIUM'}</small></div> ${icon('arrow')}</a>
      <button class="site-menu-item" data-action="track">${icon('clock')} <div><b>${isCyr ? 'Мурожаатни кузатиш' : 'Murojaatni kuzatish'}</b><small>${isCyr ? 'Рақам ва калит билан' : 'Raqam va kalit bilan'}</small></div> ${icon('arrow')}</button>
      <button class="site-menu-item" data-action="${state.user ? 'cabinet' : 'login'}">${icon('user')} <div><b>${state.user ? (isCyr ? 'Менинг кабинетим' : 'Mening kabinetim') : (isCyr ? 'Кабинетга кириш' : 'Kabinetga kirish')}</b><small>${state.user ? esc(state.user.name) : (isCyr ? 'Кириш ёки рўйхатдан ўтиш' : 'Kirish yoki ro‘yxatdan o‘tish')}</small></div> ${icon('arrow')}</button>
      <div class="site-menu-divider"></div>
      <a href="#faq" class="site-menu-item" data-action="close">${icon('message')} <div><b>${pageLabel('Savollar va javoblar','Саволлар ва жавоблар')}</b><small>${pageLabel('Narx, paket va murojaat shartlari','Нарх, пакет ва мурожаат шартлари')}</small></div> ${icon('arrow')}</a>
      ${publicContacts()}<div class="site-menu-actions">
        <button class="btn outline small" data-action="toggle-script" style="width:100%;justify-content:center">${state.script === 'cyr' ? 'Ўзбекча (Lotin)' : 'Ўзбекча (Кирилл)'}</button>
        <button class="btn outline small" data-action="privacy" style="width:100%;justify-content:center">${icon('shield')} ${isCyr ? 'Махфийлик ва хавфсизлик' : 'Maxfiylik va xavfsizlik'}</button>
        <button class="btn small" data-action="request" style="width:100%;justify-content:center">${icon('heart')} ${isCyr ? 'Мурожаат қолдириш' : 'Murojaat qoldirish'}</button>
      </div>
    </div>`
  );
}

const requestDrafts=createRequestDrafts(),requestFormOwners=new WeakMap();
const requestOwner=()=>state.user?.id==null?'guest':`user:${state.user.id}`;
function requestFormValues(form){return {name:form.elements.name.value,phone:form.elements.phone.value,description:form.elements.description.value,consent:form.elements.consent.checked};}
function rememberRequestDraft(form=modal.open?$('#request-form',modal):null){
 requestDrafts.setOwner(requestOwner());
 const meta=form&&requestFormOwners.get(form);
 if(!meta||!form.isConnected||meta.owner!==requestOwner())return null;
 const values=requestFormValues(form);
 if(meta.submitted&&sameRequestDraftValues(meta.submitted.values,values))return null;
 if(sameRequestDraftValues(meta.initial,values)&&!requestDrafts.get(meta.owner,meta.context))return null;
 return requestDrafts.save(meta.owner,meta.context,values);
}
function restoreRequestDraft(form,categoryId,packageName,isUnknown){
 const owner=requestOwner(),context=requestDraftContext(categoryId,packageName,isUnknown);
 requestDrafts.setOwner(owner);
 const initial=requestFormValues(form),draft=requestDrafts.get(owner,context);
 requestFormOwners.set(form,{owner,context,initial,submitted:null});
 if(draft)for(const [name,value] of Object.entries(draft.values)){const input=form.elements[name];if(name==='consent')input.checked=value;else input.value=value;}
}
function completeRequestDraft(form,snapshot){
 if(!snapshot)return;
 // Capture newer edits before the old response decides whether it can clear anything.
 rememberRequestDraft();
 const cleared=requestDrafts.complete(snapshot);
 const meta=requestFormOwners.get(form);if(meta)meta.submitted=snapshot;
 const active=modal.open?$('#request-form',modal):null,activeMeta=active&&requestFormOwners.get(active);
 if(cleared&&activeMeta?.owner===snapshot.owner&&activeMeta.context===snapshot.context&&sameRequestDraftValues(requestFormValues(active),snapshot.values))activeMeta.submitted=snapshot;
}
async function requestAccountChanged(user){
 resetApiContext();cancelApiReads();state.user=user||null;resetWorkspace(state);
 requestDrafts.setOwner(requestOwner());serviceSelection.clear();presentationDraft=null;
 const nextVersion=routeVersion+1;await renderRoute();if(routeVersion!==nextVersion)return;
 const workAccount=['director','operator'].includes(state.user?.role);
 const nextAction=workAccount?`<button type="button" class="btn" data-action="cabinet">${pageLabel('Ish maydoniga o‘tish','Иш майдонига ўтиш')}</button>`:`<button type="button" class="btn" data-action="request">${pageLabel('Yangi forma ochish','Янги форма очиш')}</button>`;
 modalOpen(pageLabel('Hisob o‘zgardi','Ҳисоб ўзгарди'),'',`<div class="notice" role="alert">${pageLabel('Boshqa hisobga kirilgan yoki hisobdan chiqilgan. Eski murojaat yuborilmadi.','Бошқа ҳисобга кирилган ёки ҳисобдан чиқилган. Эски мурожаат юборилмади.')}</div>${nextAction}`);
}
async function submitRequest(form,data,version){
 const owner=requestFormOwners.get(form)?.owner;
 if(!owner)throw new Error(pageLabel('Murojaat formasini qayta oching.','Мурожаат формасини қайта очинг.'));
 const auth=await api('/auth/me');
 if(!form.isConnected||version!==routeVersion)return;
 const actualOwner=auth.user?.id==null?'guest':`user:${auth.user.id}`;
 if(owner!==actualOwner){await requestAccountChanged(auth.user);return;}
 const snapshot=rememberRequestDraft(form);
 try{
  const source=staff()?null:readLeadSource();
  const result=await api('/requests',{...data,requestOwner:owner,...(source?{source}:{})});
  completeRequestDraft(form,snapshot);
  if(form.isConnected&&version===routeVersion)successDialog(result);
 }catch(error){
  if(error.code!=='account_changed')throw error;
  const current=await api('/auth/me');
  if(form.isConnected&&version===routeVersion)await requestAccountChanged(current.user);
 }
}
function focusRequestGate(errorBox){
 const heading=errorBox.querySelector('.request-gate-heading');
 if(heading){heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});}
}
function restartSubmittedRequestLink(link){
 if(!link||link.hash!==location.hash||!state.lastSubmission)return false;
 void renderRoute();return true;
}
let requestIdentityCheckRunning=false;
async function checkRequestIdentity(){
 const form=$('#request-form',modal),meta=form&&requestFormOwners.get(form),version=routeVersion;
 if(!form||!meta||!form.isConnected||form.dataset.saving==='true'||requestIdentityCheckRunning)return;
 requestIdentityCheckRunning=true;
 try{
  const auth=await api('/auth/me'),owner=auth.user?.id==null?'guest':`user:${auth.user.id}`;
  if(form.isConnected&&version===routeVersion&&form.dataset.saving!=='true'&&meta.owner!==owner)await requestAccountChanged(auth.user);
 }catch{}finally{requestIdentityCheckRunning=false;}
}
function requestDialog(categoryId='',packageName='',isUnknown=false) {
 state.lastSubmission=null;
 const isCyr=state.script==='cyr',contact=requestContact(state.user);
 const selectedCategory=state.config.categories.some(c=>c.id===categoryId)?categoryId:'other';
 const selection=(staff()?'':requestAccessPolicy(state.script))+`<div class="notice request-service-selection" id="request-service-selection"><div><small>${pageLabel('Tanlangan xizmat','Танланган хизмат')}</small><strong>${esc(isUnknown?pageLabel('Xizmatni koordinator bilan aniqlash','Хизматни координатор билан аниқлаш'):category(selectedCategory))}</strong></div><button class="text-btn" type="button" data-action="request-service-change">${pageLabel('O‘zgartirish','Ўзгартириш')}</button></div>`;
 modalOpen(isUnknown?pageLabel('Qaysi xizmat kerakligini bilmayman','Қайси хизмат кераклигини билмайман'):pageLabel('Murojaat qoldirish','Мурожаат қолдириш'),pageLabel('Ism va telefoningizni qoldiring — koordinator sizga qo‘ng‘iroq qiladi.','Исм ва телефонингизни қолдиринг — координатор сизга қўнғироқ қилади.'),`<form id="request-form">${formError}${selection}${staff()?`<div class="notice">${pageLabel("Mijoz nomidan murojaat yaratyapsiz. Mijozning ismi va telefonini kiriting. Rahbar yoki koordinator hisobi mijozga aylanmaydi.","Мижоз номидан мурожаат яратяпсиз. Мижознинг исми ва телефонини киритинг. Раҳбар ёки координатор ҳисоби мижозга айланмайди.")}</div>`:''}<input type="hidden" name="region" value="Qashqadaryo"><input type="hidden" name="category" value="${esc(selectedCategory)}"><div class="form-grid">${field('name',staff()?pageLabel('Mijozning ismi','Мижознинг исми'):(isCyr?'Исмингиз':'Ismingiz'),'text',contact.name,'required minlength="2" maxlength="100" autocomplete="name"')}${field('phone',staff()?pageLabel('Mijozning telefon raqami','Мижознинг телефон рақами'):(isCyr?'Телефон рақамингиз':'Telefon raqamingiz'),'tel',contact.phone,'required inputmode="tel" autocomplete="tel" placeholder="+998 90 123 45 67"')}${textareaField('description',isCyr?'Вазиятнинг қисқача баёни':'Vaziyatning qisqacha bayoni',packageName?pageLabel(`${packageName} oila paketi haqida ma’lumot va maslahat kerak.`,`${packageName} оила пакети ҳақида маълумот ва маслаҳат керак.`):'','required minlength="10" maxlength="5000"')}</div><label class="check-label"><input type="checkbox" name="consent" required><span>${staff()?pageLabel('Mijozning murojaati va shaxsiy ma’lumotlarini qayta ishlash uchun uning roziligini oldim.','Мижознинг мурожаати ва шахсий маълумотларини қайта ишлаш учун унинг розилигини олдим.'):pageLabel('Murojaatimni ko‘rib chiqish, men bilan bog‘lanish va zarur ma’lumotlarni xizmatni bajaruvchi hamkorga taqdim etish uchun shaxsiy ma’lumotlarim qayta ishlanishiga roziman.','Мурожаатимни кўриб чиқиш, мен билан боғланиш ва зарур маълумотларни хизматни бажарувчи ҳамкорга тақдим этиш учун шахсий маълумотларим қайта ишланишига розиман.')}</span></label><div class="form-actions"><button type="submit" class="btn">${pageLabel('Murojaatni yuborish','Мурожаатни юбориш')} ${icon('arrow')}</button></div></form>${responseGuidance(state.script)}`);
 const requestForm=$('#request-form',modal);
 restoreRequestDraft(requestForm,selectedCategory,packageName,isUnknown);
 const transferred=serviceSelection.consume(requestOwner());
 if(transferred){for(const [key,value] of Object.entries(transferred.values)){if(key==='consent')requestForm.elements[key].checked=value;else requestForm.elements[key].value=value;}rememberRequestDraft(requestForm);}
}
function successDialog(result) {
 const c=result.case,token=result.trackingToken,isCyr=state.script==='cyr';
 if(staff()){
  modalOpen(pageLabel('Mijoz murojaati qabul qilindi','Мижоз мурожаати қабул қилинди'),'',`<div class="success"><div class="success-icon">${icon('check')}</div><h3>${esc(c.number)}</h3><p>${pageLabel('Murojaat Murojaatlar bo‘limiga tushdi. Mas’ul xodimni belgilang va mijoz bilan bog‘laning.','Мурожаат Мурожаатлар бўлимига тушди. Масъул ходимни белгиланг ва мижоз билан боғланинг.')}</p><div class="notice">${pageLabel('Kuzatish raqami va maxfiy kalitni faqat shu mijozga taqdim eting.','Кузатиш рақами ва махфий калитни фақат шу мижозга тақдим этинг.')}</div><div class="form-actions"><button class="btn outline" data-action="copy" data-text="${esc(`Murojaat: ${c.number} · Maxfiy kalit: ${token}`)}">${pageLabel('Mijoz uchun raqam va kalitni nusxalash','Мижоз учун рақам ва калитни нусхалаш')}</button><button class="btn" data-action="case" data-id="${c.id}">${pageLabel('Murojaatni boshqarish','Мурожаатни бошқариш')}</button></div></div>`);
  state.lastSubmission=result;return;
 }
 modalOpen(isCyr?'Мурожаатингиз қабул қилинди':'Murojaatingiz qabul qilindi','',`<div class="success"><div class="success-icon">${icon('check')}</div><h3>${isCyr?'Координатор сизга қўнғироқ қилади.':'Koordinator sizga qo‘ng‘iroq qiladi.'}</h3><p>${isCyr?'Телефонингиз ёқиқ турсин. Мурожаатингиз кабинетда сақланди — ҳолатини «Мурожаатлар» бўлимида кўрасиз.':'Telefoningiz yoqiq tursin. Murojaatingiz kabinetda saqlandi — holatini «Murojaatlar» bo‘limida ko‘rasiz.'}</p><p>${isCyr?'Шошилинч бўлса, ўзингиз қўнғироқ қилинг:':'Shoshilinch bo‘lsa, o‘zingiz qo‘ng‘iroq qiling:'} <a href="tel:${esc(String(siteContent.phone||'').replace(/[\s()-]/g,''))}" style="white-space:nowrap;font-weight:700">${esc(siteContent.phone||'')}</a></p><div class="token-box"><label>${isCyr?'Мурожаат рақами':'Murojaat raqami'}</label><strong>${esc(c.number)}</strong></div>${token?`<div class="token-box"><label>${isCyr?'Кузатиш калити':'Kuzatish kaliti'}</label><code>${esc(token)}</code><p class="small-text muted">${isCyr?'Кабинетга кирмасдан ҳолатни кўриш учун. Калитни бошқаларга берманг.':'Kabinetga kirmasdan holatni ko‘rish uchun. Kalitni boshqalarga bermang.'}</p><button class="btn outline small" data-action="copy" data-text="${esc(`Murojaat: ${c.number} · Kalit: ${token}`)}">${icon('copy')} ${isCyr?'Нусхалаш':'Nusxalash'}</button></div>`:''}<div class="form-actions"><a class="btn" href="#cabinet/cases">${isCyr?'Мурожаатларим':'Murojaatlarim'} ${icon('arrow')}</a></div></div>`);
 state.lastSubmission=result;
}
function trackingDialog(number='',token='') {
 const isCyr=state.script==='cyr';
 const subtitle=state.user?.role==='client'?pageLabel('Murojaatlaringizni kabinetdan yoki raqam va kalit orqali kuzating.','Мурожаатларингизни кабинетдан ёки рақам ва калит орқали кузатинг.'):pageLabel('Shaxsiy ma’lumotlaringizni himoya qilish uchun raqam va maxfiy kalit talab qilinadi.','Шахсий маълумотларингизни ҳимоя қилиш учун рақам ва махфий калит талаб қилинади.');
 modalOpen(isCyr?'Мурожаатни кузатиш':'Murojaatni kuzatish',subtitle,` ${state.user?.role==='client'?`<div class="notice"><p>${pageLabel('Hisobingizga bog‘langan murojaatlarni kalitsiz ko‘rishingiz mumkin.','Ҳисобингизга боғланган мурожаатларни калитсиз кўришингиз мумкин.')}</p><a class="btn" id="my-cases-link" href="#cabinet/cases">${pageLabel('Murojaatlarim','Мурожаатларим')} ${icon('arrow')}</a></div><h2 class="tracking-secondary-title">${pageLabel('Raqam va kalit bilan kuzatish','Рақам ва калит билан кузатиш')}</h2>`:''}<form id="track-form">${formError}<div class="form-grid">${field('number',isCyr?'Мурожаат рақами':'Murojaat raqami','text',number,'required placeholder="ZAR-000001" autocomplete="off"',true)}${field('token',isCyr?'Махфий кузатиш калити':'Maxfiy kuzatish kaliti','text',token,'required autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="160" placeholder="'+(isCyr?'Масалан: K7P4X9QM':'Masalan: K7P4X9QM')+'"',true)}</div><div class="form-actions"><button class="btn" type="submit">${isCyr?'Ҳолатини кўриш':'Holatini ko‘rish'} ${icon('arrow')}</button></div></form>${trackingHelp(state.script,state.user?.role==='client')}<div id="tracking-result"></div>`);
}
let registrationFlowController;
function getRegistrationFlow(){return registrationFlowController ||= createRegistrationFlow({api,normalizePhone,label:pageLabel,escape:esc});}
function registrationVerification(form,proof){return getRegistrationFlow().showProof(form,proof);}

function loginDialog(register=false) {
 state.lastSubmission=null;
 const isCyr=state.script==='cyr';
 const tab1=isCyr?'Кириш':'Kirish';
 const tab2=isCyr?'Рўйхатдан ўтиш':'Ro‘yxatdan o‘tish';
 const regHtml=`
  <div class="auth-brand-row">
   <div class="auth-logo-icon"><img src="/images/zaruriyat-logo-160.webp" alt="" width="68" height="68"></div>
   <div>
    <div class="auth-logo-name">ZARURIYAT</div>
    <div class="auth-logo-sub">${register?pageLabel('Hisob yarating','Ҳисоб яратинг'):pageLabel('Hisobingizga kiring','Ҳисобингизга киринг')}</div>
   </div>
  </div>
  <p class="auth-intro">${register?pageLabel('Murojaatlaringiz va oila yordami — bitta hisobda.','Мурожаатларингиз ва оилангиз учун ёрдамни бир жойдан бошқаринг.'):pageLabel('Murojaat va xizmatlaringizni bir joydan boshqaring.','Мурожаат ҳолати, хизматлар ва кейинги қадамларни кузатинг.')}</p>${requestReturn(location.hash)?`<p class="notice auth-request-note" role="status">${register?pageLabel('Murojaat yuborish uchun ro‘yxatdan o‘ting — bir daqiqa vaqt oladi. Keyin murojaat formasi o‘zi ochiladi.','Мурожаат юбориш учун рўйхатдан ўтинг — бир дақиқа вақт олади. Кейин мурожаат формаси ўзи очилади.'):pageLabel('Murojaat yuborish uchun hisobingizga kiring. Keyin murojaat formasi o‘zi ochiladi.','Мурожаат юбориш учун ҳисобингизга киринг. Кейин мурожаат формаси ўзи очилади.')}</p>`:''}${callReturn(location.hash)?`<p class="notice auth-request-note" role="status">${register?pageLabel('Internet orqali qo‘ng‘iroq qilish uchun ro‘yxatdan o‘ting. Keyin qo‘ng‘iroq sahifasi o‘zi ochiladi.','Интернет орқали қўнғироқ қилиш учун рўйхатдан ўтинг. Кейин қўнғироқ саҳифаси ўзи очилади.'):pageLabel('Internet orqali qo‘ng‘iroq qilish uchun hisobingizga kiring. Keyin qo‘ng‘iroq sahifasi o‘zi ochiladi.','Интернет орқали қўнғироқ қилиш учун ҳисобингизга киринг. Кейин қўнғироқ саҳифаси ўзи очилади.')}</p>`:''}<div class="auth-tabs" role="group" aria-label="${isCyr?'Кабинетга кириш':'Kabinetga kirish'}">
   <button class="auth-tab${!register?' active':''}" aria-pressed="${!register}" data-action="login" type="button">${tab1}</button>
   <button class="auth-tab${register?' active':''}" aria-pressed="${register}" data-action="register" type="button">${tab2}</button>
   <span class="auth-tab-slider" style="transform:translateX(${register?'100%':'0%'})"></span>
  </div>
  <form id="${register?'register':'login'}-form" class="auth-form">
   ${formError}
   ${register?`
    <div class="auth-field">
     <label>${isCyr?'Исм ва фамилия':'Ism va familiya'}</label>
     <div class="auth-input-wrap">
      <svg viewBox="0 0 24 24" class="auth-field-icon"><circle cx="12" cy="8" r="4"/><path d="M20 21v-1a8 8 0 0 0-16 0v1"/></svg>
      <input name="name" type="text" autocomplete="name" required maxlength="100" placeholder="Sardor Aliyev">
     </div>
    </div>
    <div class="auth-field">
     <label>${isCyr?'Телефон рақами':'Telefon raqami'}</label>
     <div class="auth-input-wrap">
      <svg viewBox="0 0 24 24" class="auth-field-icon"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.14 12 19.79 19.79 0 0 1 1.08 3.38 2 2 0 0 1 3.05 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 21 16z"/></svg>
      <input name="phone" type="tel" autocomplete="tel" required placeholder="+998 90 123 45 67" value="+998" inputmode="tel">
     </div>
    </div>
    <div class="auth-field">
     <label>${tr('Parol')} <small class="auth-label-note">${tr("(kamida 10 belgi)")}</small></label>
     <div class="auth-input-wrap">
      <svg viewBox="0 0 24 24" class="auth-field-icon"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      <input name="password" id="auth-pwd" type="password" autocomplete="new-password" required minlength="10" maxlength="72" placeholder="${tr('Kuchli parol kiriting')}">
      <button type="button" class="auth-eye" id="auth-eye-btn" aria-label="${tr('Ko‘rsatish')}">
       <svg viewBox="0 0 24 24"><path d="M1 12S5 4 12 4s11 8 11 8-4 8-11 8S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/></svg>
      </button>
     </div>
     <div class="auth-strength-bar"><div class="auth-strength-fill" id="auth-strength-fill"></div></div>
     <span class="auth-strength-label" id="auth-strength-label"></span>
    </div>
    <label class="auth-consent">
     <input type="checkbox" name="consent" required>
     <span>${tr("Shaxsiy ma’lumotlarim xizmat ko‘rsatish maqsadida qayta ishlanishiga roziman.")}</span>
    </label><a class="auth-privacy" href="#privacy" target="_blank" rel="noopener">${pageLabel('Maxfiylik shartlarini o‘qish ↗','Махфийлик шартларини ўқиш ↗')}</a>
    <button type="submit" class="auth-submit-btn">${tr('Kabinet yaratish')} <svg viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6"/></svg></button>
   `:`
    <div class="auth-field">
     <label>${isCyr?'Телефон ёки логин':'Telefon yoki login'}</label>
     <div class="auth-input-wrap">
      <svg viewBox="0 0 24 24" class="auth-field-icon"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.14 12 19.79 19.79 0 0 1 1.08 3.38 2 2 0 0 1 3.05 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 21 16z"/></svg>
      <input name="login" type="text" autocomplete="username" required placeholder="+998 90 123 45 67" value="+998">
     </div>
    </div>
    <div class="auth-field">
     <label>${tr('Parol')}</label>
     <div class="auth-input-wrap">
      <svg viewBox="0 0 24 24" class="auth-field-icon"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      <input name="password" id="auth-pwd" type="password" autocomplete="current-password" required placeholder="${tr('Parolingizni kiriting')}">
      <button type="button" class="auth-eye" id="auth-eye-btn" aria-label="${tr('Ko‘rsatish')}">
       <svg viewBox="0 0 24 24"><path d="M1 12S5 4 12 4s11 8 11 8-4 8-11 8S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/></svg>
      </button>
     </div>
    </div>
    <button type="submit" class="auth-submit-btn">${tab1} <svg viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6"/></svg></button>
   `}
  </form>
  ${!register?`<button type="button" class="text-btn auth-recovery" data-action="recovery">${tr('Parolni unutdingizmi?')}</button>`:''}
  <div class="auth-trust-row">
   <div class="auth-trust-item"><svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z"/></svg>${tr("Ma’lumotlaringiz himoyalangan")}</div>
   <div class="auth-trust-item"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M20 21v-1a8 8 0 0 0-16 0v1"/></svg>${tr("Shaxsiy murojaatlar tarixi")}</div>
   <div class="auth-trust-item"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>${tr("Xizmatlar bir joyda")}</div>
  </div>`;
 if(!modal.open)lastFocus=document.activeElement;
 modal.innerHTML=`<div class="modal-body auth-modal-body"><div class="auth-dialog-wrap"><button type="button" class="icon-btn auth-close" data-action="close" aria-label="${isCyr?'Ёпиш':'Yopish'}">${icon('close')}</button>${regHtml}</div></div>`;
 modal.querySelector('.auth-logo-sub').id='modal-title';
 modal.querySelectorAll('.auth-field').forEach((wrapper,index)=>{
  const input=wrapper.querySelector('input'),label=wrapper.querySelector('label');
  if(input&&label){input.id=input.id||`auth-field-${index}`;label.htmlFor=input.id;}
 });
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;syncPresentationTitle();
 if(register)void getRegistrationFlow().mount(modal.querySelector('#register-form'));
 const eyeBtn=modal.querySelector('#auth-eye-btn');
 if(eyeBtn){
  eyeBtn.addEventListener('click',()=>{
   const inp=modal.querySelector('#auth-pwd');
   if(!inp)return;
   const show=inp.type==='password';
   inp.type=show?'text':'password';eyeBtn.setAttribute('aria-label',tr(show?'Yashirish':'Ko‘rsatish'));
   eyeBtn.setAttribute('aria-pressed',String(show));
   eyeBtn.setAttribute('aria-label',show?pageLabel('Parolni yashirish','Паролни яшириш'):pageLabel('Parolni ko‘rsatish','Паролни кўрсатиш'));
  });
 }
 const pwdIn=modal.querySelector('[name="password"]');
 if(pwdIn&&register){
  pwdIn.addEventListener('input',()=>{
   const v=pwdIn.value,l=v.length;
   const bar=modal.querySelector('#auth-strength-fill'),lbl=modal.querySelector('#auth-strength-label');
   if(!bar||!lbl)return;
   const score=(l>=10?1:0)+(l>=14?1:0)+(/[A-Z]/.test(v)?1:0)+(/[0-9]/.test(v)?1:0)+(/[^A-Za-z0-9]/.test(v)?1:0);
   const colors=['#b91c1c','#9a3412','#854d0e','#166534','#0f766e'];
   const labels=['Juda zaif','Zaif','O‘rtacha','Yaxshi','Kuchli'].map(tr);
   bar.style.width=`${Math.max(8,score*20)}%`;
   bar.style.background=colors[Math.min(score,4)];
   lbl.textContent=l>0?labels[Math.min(score,4)]:'';
   lbl.style.color=colors[Math.min(score,4)];
  });
 }
 const phoneIn=modal.querySelector('[name="phone"]');
 if(phoneIn){
  phoneIn.addEventListener('input',()=>{
   let v=phoneIn.value.replace(/[^\d+]/g,'');
   if(/^\d{9}$/.test(v))v='+998'+v;
   else if(/^998\d{9}$/.test(v))v='+'+v;
   if(v==='+')v='+998';
   phoneIn.value=v;
  });
 }
}
async function accountSettings(){
 modalOpen(pageLabel('Profil','Профил'),'',`<div class="loading" role="status">${tr('Ma’lumotlar yuklanmoqda…')}</div>`);
 const loadingBody=modal.querySelector('.modal-body');
 try{const account=await api('/account');if(!modal.open||!loadingBody?.isConnected)return;state.accountDetails=account;renderAccountSettings(account);}
 catch(error){if(modal.open&&loadingBody?.isConnected)modalOpen(pageLabel('Profil','Профил'),'',`<div class="error-box" role="alert">${esc(tr(error.message))}</div><button class="btn outline" data-action="account-settings">${tr('Qayta urinib ko‘rish')}</button>`);}
}
function renderAccountSettings(account){
 const sms=account.stage2Enabled&&account.smsEnabled,tg=account.telegramEnabled;
 const userName=state.user.name||tr('Foydalanuvchi'),initials=userName.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();
 const row=(url,title,ico)=>`<a class="profile-setting" href="${url}">${icon(ico)}<span>${title}</span>${icon('arrow')}</a>`;
 modalOpen(pageLabel('Profil','Профил'),'',`
 <section class="account-profile-summary"><span class="account-profile-avatar" aria-hidden="true">${esc(initials)}</span><div class="account-profile-copy"><strong>${esc(userName)}</strong><span>${esc(tr(roleNames[state.user.role]||'Foydalanuvchi'))}</span><span class="profile-phone">${esc(state.user.phone||'')}</span></div></section>
 ${['operator','director'].includes(state.user.role)?staffProfileGuide():''}
 <section class="profile-panel" aria-label="${pageLabel('Hisob','Ҳисоб')}">
 <button class="profile-setting" data-action="password">${icon('shield')}<span>${tr('Parolni o‘zgartirish')}</span>${icon('arrow')}</button>
 ${sms&&!account.phoneVerified?`<button class="profile-setting" data-action="phone-verify-request">${icon('phone')}<span>${tr('Telefonni tasdiqlash')}</span>${icon('arrow')}</button>`:''}
 ${tg?`<details class="profile-telegram"><summary class="profile-setting">${icon('message')}<span>Telegram</span><small>${tr(account.telegramConnected?'Bog‘langan':'Bog‘lanmagan')}</small>${icon('arrow')}</summary><div class="profile-telegram-actions"><button class="btn outline small" data-action="${account.telegramConnected?'telegram-unlink':'telegram-link'}">${tr(account.telegramConnected?'Bog‘lanishni uzish':'Telegramni bog‘lash')}</button></div></details>`:''}
 </section>
 <nav class="profile-panel" aria-label="${pageLabel('Ma’lumotlar va sozlamalar','Маълумотлар ва созламалар')}">
 ${row('#privacy',pageLabel('Maxfiylik','Махфийлик'),'shield')}
 ${state.user.role==='client'?row('#faq',pageLabel('Savol-javob','Савол-жавоб'),'message')+row('#how',pageLabel('Qanday ishlaydi','Қандай ишлайди'),'file'):row('#cabinet/cases',pageLabel('Murojaatlarni boshqarish','Мурожаатларни бошқариш'),'file')}
 <button class="profile-setting" data-action="toggle-script">${icon('message')}<span>${pageLabel('Alifbo','Алифбо')}</span><small>${state.script==='cyr'?'Кирилл':'Lotin'}</small>${icon('arrow')}</button>
 </nav><button class="btn outline profile-logout" data-action="logout">${tr('Hisobdan chiqish')}</button>`);
}
function staffProfileGuide(){
 const director=state.user.role==='director';
 return `<section class="role-work-guide"><h2>${pageLabel(director?'Ish jarayonini boshqaring':'Murojaatni bajarilishigacha kuzating',director?'Иш жараёнини бошқаринг':'Мурожаатни бажарилишигача кузатинг')}</h2><div class="form-actions"><a class="btn" href="#cabinet/cases?tab=new">${pageLabel('Yangi murojaatlar','Янги мурожаатлар')}</a><a class="btn outline" href="#cabinet/cases?tab=open&assignee=me">${pageLabel('Mening ishlarim','Менинг ишларим')}</a>${director?`<a class="text-btn" href="#cabinet/team">${pageLabel('Xodimlar','Ходимлар')}</a>`:''}</div><p class="small-text">${pageLabel('📲 Yangi murojaat kelishi bilan Telegramga xabar olish uchun pastdagi «Telegram» bo‘limidan botni bog‘lang.','📲 Янги мурожаат келиши билан Telegramга хабар олиш учун пастдаги «Telegram» бўлимидан ботни боғланг.')}</p><details><summary>${pageLabel('Murojaat bilan qanday ishlayman?','Мурожаат билан қандай ишлайман?')}</summary><ol><li>${pageLabel('Yangi murojaatni oching va mijozga qo‘ng‘iroq qiling.','Янги мурожаатни очинг ва мижозга қўнғироқ қилинг.')}</li><li>${pageLabel('Kerakli mutaxassis yoki hamkorga o‘zingiz qo‘ng‘iroq qilib kelishing. Kelishuvni izohga yozing.','Керакли мутахассис ёки ҳамкорга ўзингиз қўнғироқ қилиб келишинг. Келишувни изоҳга ёзинг.')}</li><li>${pageLabel('Masala hal bo‘lgach, «Bajarildi» tugmasini bosing.','Масала ҳал бўлгач, «Бажарилди» тугмасини босинг.')}</li></ol></details></section>`;
}
async function requestPhoneVerification(button){
 if(!state.accountDetails?.stage2Enabled||!state.accountDetails?.smsEnabled)return;
 button.disabled=true;
 try{const {challenge}=await api('/auth/phone/request',{});if(!button.isConnected)return;
  modalOpen(tr('Telefonni tasdiqlash'),tr('Telefoningizga kelgan tasdiqlash kodini kiriting.'),`<form id="phone-verify-form" data-challenge="${esc(challenge)}">${formError}${field('code',tr('Tasdiqlash kodi'),'text','','required inputmode="numeric" autocomplete="one-time-code" minlength="6" maxlength="6" pattern="[0-9]{6}"')}<div class="form-actions"><button class="btn" type="submit">${tr('Tasdiqlash')}</button></div></form>`);
 }finally{if(button.isConnected)button.disabled=false;}
}
async function linkTelegram(button){
 if(!state.accountDetails?.telegramEnabled)return;
 button.disabled=true;
 try{const {url}=await api('/account/telegram/link',{});if(!button.isConnected)return;
  const target=new URL(url);if(target.protocol!=='https:'||!['t.me','telegram.me'].includes(target.hostname))throw new Error(tr('Bog‘lanish havolasini ochib bo‘lmadi.'));
  modalOpen(tr('Telegramni bog‘lash'),tr('Havolani oching va botda bog‘lanishni tasdiqlang. So‘ng bu oynaga qayting.'),`<a class="btn" href="${esc(target.href)}" target="_blank" rel="noopener noreferrer">${tr('Telegramda ochish')} ${icon('arrow')}</a><div class="form-actions"><button class="btn outline" data-action="account-settings">${tr('Bog‘lanishni tekshirish')}</button></div>`);
 }finally{if(button.isConnected)button.disabled=false;}
}
function staffBlockDialog(id){
 if(!state.authOptions?.stage2Enabled)return;
 const user=state.teamUsers?.find(u=>String(u.id)===String(id));if(!user||user.id===state.user.id||user.role==='director')throw new Error(tr('Bu amal uchun ruxsat yo‘q.'));
 modalOpen(tr(user.blocked?'Hisobni faollashtirish':'Hisobni vaqtincha bloklash'),'',`<form id="staff-block-form" data-user="${Number(user.id)}" data-blocked="${user.blocked?'false':'true'}">${formError}<p>${esc(user.name)}</p><div class="notice">${tr(user.blocked?'Xodim hisobiga kirish yana ochiladi.':'Xodim hisobiga kirish to‘xtatiladi va uning faol sessiyalari tugatiladi.')}</div>${field('currentPassword',tr('Joriy parolingiz'),'password','','required autocomplete="current-password" maxlength="72"')}<label class="check-label"><input type="checkbox" required><span>${tr('Tanlangan hisob uchun bu o‘zgarishni tasdiqlayman.')}</span></label><div class="form-actions"><button class="btn" type="submit">${tr('Tasdiqlash')}</button></div></form>`);
}
async function staffPasswordDialog(id){
 if(!/^[1-9]\d*$/.test(String(id||'')))throw new Error(tr('Xodimni tanlang.'));
 const version=routeVersion;modalOpen(tr('Xodim parolini yangilash'),'',`<div class="loading">${tr('Ma’lumotlar yuklanmoqda…')}</div>`);
 const loadingBody=modal.querySelector('.modal-body');
 try{
  const result=await api(`/users/${Number(id)}/profile`);
  if(version!==routeVersion||!modal.open||!loadingBody?.isConnected)return;
  const target=passwordTarget(result.user);if(!target)throw new Error(tr('Bu amal uchun ruxsat yo‘q.'));
  passwordDialog(target.id,target);
 }catch(error){if(version!==routeVersion||!modal.open||!loadingBody?.isConnected)return;loadingBody.innerHTML=`<div class="error-box" role="alert">${esc(tr(error.message))}</div><button class="btn outline" data-action="close">${pageLabel('Yopish','Ёпиш')}</button>`;}
}
function passwordDialog(userId='',target=null){
 modalOpen(tr(userId?'Xodim parolini yangilash':'Parolni o‘zgartirish'),tr('Tasdiqlash uchun o‘z hisobingizning joriy parolini kiriting.'),`<form id="password-form" data-user="${esc(userId)}">${formError}${target?`<div class="notice password-target"><strong>${esc(target.name)}</strong><p>${esc(target.login||target.phone)} · ${esc(tr(roleNames[target.role]))}</p></div>`:''}${field('currentPassword',tr('Joriy parolingiz'),'password','','required autocomplete="current-password" maxlength="72"')}${field('password',tr('Yangi parol'),'password','','required minlength="10" maxlength="72" autocomplete="new-password"')}${field('confirmPassword',tr('Yangi parolni takrorlang'),'password','','required minlength="10" maxlength="72" autocomplete="new-password"')}<p class="field-help">${tr('Parol 10–72 belgidan iborat bo‘lsin. Yangilanganda oldingi sessiyalar tugatiladi.')}</p><div class="form-actions"><button class="btn" type="submit">${tr('Parolni saqlash')}</button></div></form>`);
}
async function recoveryDialog(){
 modalOpen(tr('Parolni tiklash'),'',`<div class="loading" role="status">${tr('Ma’lumotlar yuklanmoqda…')}</div>`);
 const loadingBody=modal.querySelector('.modal-body');
 let auth;try{auth=await api('/auth/options');}catch(error){if(modal.open&&loadingBody?.isConnected)modalOpen(tr('Parolni tiklash'),'',`<div class="error-box" role="alert">${esc(tr(error.message))}</div><button class="btn outline" data-action="recovery">${tr('Qayta urinib ko‘rish')}</button>`);return;}if(!modal.open||!loadingBody?.isConnected)return;
 if(!auth.smsEnabled&&!auth.telegramEnabled){modalOpen(tr('Parolni tiklash'),'',`<div class="notice">${pageLabel('Avtomatik parol tiklash hali yoqilmagan. Xodim hisobini rahbar tiklashi mumkin.','Автоматик парол тиклаш ҳали ёқилмаган. Ходим ҳисобини раҳбар тиклаши мумкин.')}</div><button class="btn outline" data-action="login">${tr('Kirishga qaytish')}</button>`);return;}
 const channels=[...(auth.telegramEnabled?[{id:'telegram',name:'Telegram'}]:[]),...(auth.smsEnabled?[{id:'sms',name:'SMS'}]:[])];
 modalOpen(tr('Parolni tiklash'),pageLabel('Hisobingizning logini yoki telefon raqamini kiriting.','Ҳисобингизнинг логини ёки телефон рақамини киритинг.'),`<form id="recovery-request-form">${formError}${channels.length>1?selectField('channel',pageLabel('Kodni qayerga yuboramiz?','Кодни қаерга юборамиз?'),options(channels,'telegram')):`<input type="hidden" name="channel" value="${channels[0].id}">`}${field('login',pageLabel('Login yoki telefon raqami','Логин ёки телефон рақами'),'text','','required maxlength="100" autocomplete="username" autocapitalize="none"')}${auth.telegramEnabled?recoveryGuidance(state.script):''}${auth.smsEnabled?`<p class="small-text muted">${pageLabel('SMS uchun oldindan tasdiqlangan telefon raqamingizni kiriting.','SMS учун олдиндан тасдиқланган телефон рақамингизни киритинг.')}</p>`:''}<div class="form-actions"><button class="btn" type="submit">${tr('Tasdiqlash kodini so‘rash')}</button></div></form>`);
}
function privacyDialog() {
 const isCyr=state.script==='cyr';
 modalOpen(isCyr?'Махфийлик ва розилик':'Maxfiylik va rozilik',isCyr?'Маълумотларингиз қандай ишлатилишини билишингиз муҳим.':'Ma’lumotlaringiz qanday ishlatilishini bilishingiz muhim.',`<div class="legal-copy"><h3>${isCyr?'Қайси маълумотлар олинади?':'Qaysi ma’lumotlar olinadi?'}</h3><p>${isCyr?'Исм, телефон рақами, танланган хизмат ва вазиятингизнинг қисқача баёни, ихтиёрий юкланган файллар. Ҳисоб учун телефон ва парол: паролнинг ўзи сақланмайди, фақат унинг ҳимояланган нусхаси. Telegram ботни уласангиз — Telegram чат рақамингиз. Реклама ҳаволаси орқали кирсангиз — фақат реклама манбаси номи (масалан, «instagram»). Кузатувчи реклама кодлари (pixel) ишлатилмайди.':'Ism, telefon raqami, tanlangan xizmat va vaziyatingizning qisqacha bayoni, ixtiyoriy yuklangan fayllar. Hisob uchun telefon va parol: parolning o‘zi saqlanmaydi, faqat uning himoyalangan nusxasi. Telegram botni ulasangiz — Telegram chat raqamingiz. Reklama havolasi orqali kirsangiz — faqat reklama manbasi nomi (masalan, «instagram»). Kuzatuvchi reklama kodlari (pixel) ishlatilmaydi.'}</p><h3>${isCyr?'Нима учун ишлатилади?':'Nima uchun ishlatiladi?'}</h3><p>${isCyr?'Координатор сизга қўнғироқ қилиши, вазиятни аниқлаши ва мос мутахассисни топиши учун. Мутахассисга координатор фақат иш учун зарур маълумотни телефон орқали беради. Маълумотлар реклама учун сотилмайди ва бошқаларга берилмайди.':'Koordinator sizga qo‘ng‘iroq qilishi, vaziyatni aniqlashi va mos mutaxassisni topishi uchun. Mutaxassisga koordinator faqat ish uchun zarur ma’lumotni telefon orqali beradi. Ma’lumotlar reklama uchun sotilmaydi va boshqalarga berilmaydi.'}</p><h3>${isCyr?'Ким кўради?':'Kim ko‘radi?'}</h3><p>${isCyr?'Мурожаатингизни фақат ZARURIYAT координаторлари ва раҳбарияти кўради; ички қайдлар фақат ходимларга кўринади. Сиз ўз мурожаатларингизни кабинетда кўрасиз. Координаторларга Telegram орқали борадиган янги мурожаат хабарида телефон рақамингиз ва мурожаат матни бўлмайди. Мурожаат рақами ва махфий калит ҳам тафсилотларни очади — калитни парол каби сақланг.':'Murojaatingizni faqat ZARURIYAT koordinatorlari va rahbariyati ko‘radi; ichki qaydlar faqat xodimlarga ko‘rinadi. Siz o‘z murojaatlaringizni kabinetda ko‘rasiz. Koordinatorlarga Telegram orqali boradigan yangi murojaat xabarida telefon raqamingiz va murojaat matni bo‘lmaydi. Murojaat raqami va maxfiy kalit ham tafsilotlarni ochadi — kalitni parol kabi saqlang.'}</p><h3>${isCyr?'Интернет орқали қўнғироқ':'Internet orqali qo‘ng‘iroq'}</h3><p>${isCyr?'Сайтдан қўнғироқ қилсангиз, овоз сизнинг браузерингиз ва координатор браузери орасида шифрланган ҳолда узатилади. Суҳбат ёзиб олинмайди ва сақланмайди. Фақат қўнғироқ вақти, давомийлиги ва ким жавоб бергани сақланади — координатор жавоб бера олмаса, сизга қайта қўнғироқ қилиши учун. Микрофонга рухсатни браузерингиз сўрайди ва уни истаган пайт ўчириб қўйишингиз мумкин.':'Saytdan qo‘ng‘iroq qilsangiz, ovoz sizning brauzeringiz va koordinator brauzeri orasida shifrlangan holda uzatiladi. Suhbat yozib olinmaydi va saqlanmaydi. Faqat qo‘ng‘iroq vaqti, davomiyligi va kim javob bergani saqlanadi — koordinator javob bera olmasa, sizga qayta qo‘ng‘iroq qilishi uchun. Mikrofonga ruxsatni brauzeringiz so‘raydi va uni istagan payt o‘chirib qo‘yishingiz mumkin.'}</p><h3>${isCyr?'Тўлов':'To‘lov'}</h3><p>${isCyr?'Обуна Payme орқали ёки банк ҳисобига ўтказма билан тўланади. Карта маълумотларингиз бизга келмайди ва сақланмайди.':'Obuna Payme orqali yoki bank hisobiga o‘tkazma bilan to‘lanadi. Karta ma’lumotlaringiz bizga kelmaydi va saqlanmaydi.'}</p><h3>${isCyr?'Маълумотлар учун ким жавоб беради?':'Ma’lumotlar uchun kim javob beradi?'}</h3><p>${isCyr?'Шахсий маълумотларингиз билан '+esc(siteContent.legalName.cyr)+' ишлайди ва улар учун жавоб беради. Манзил: '+esc(siteContent.address.cyr)+'.':'Shaxsiy ma’lumotlaringiz bilan '+esc(siteContent.legalName.lat)+' ishlaydi va ular uchun javob beradi. Manzil: '+esc(siteContent.address.lat)+'.'}</p><h3>${isCyr?'Сизнинг танловингиз':'Sizning tanlovingiz'}</h3><p>${isCyr?'Кераксиз махфий ҳужжатлар, карта реквизитлари ва паролларни юборманг. Маълумотларингизни тузатиш, розиликни қайтариб олиш ёки ўчириш учун '+esc(siteContent.phone)+' рақамига қўнғироқ қилинг ёки координаторга айтинг.':'Keraksiz maxfiy hujjatlar, karta rekvizitlari va parollarni yubormang. Ma’lumotlaringizni tuzatish, rozilikni qaytarib olish yoki o‘chirish uchun '+esc(siteContent.phone)+' raqamiga qo‘ng‘iroq qiling yoki koordinatorga ayting.'}</p><h3>${isCyr?'Хизмат шартлари':'Xizmat shartlari'}</h3><p>${isCyr?'ZARURIYAT давлат хизмати ёки шошилинч ёрдам ўрнини босмайди. Мутахассис, нарх, вақт ва хизмат ҳажми ишдан олдин сиз билан алоҳида келишилади.':'Zaruriyat davlat xizmati yoki shoshilinch yordam o‘rnini bosmaydi. Mutaxassis, narx, vaqt va xizmat hajmi ishdan oldin siz bilan alohida kelishiladi.'}</p></div>`);
}

function feedbackForm(c,token) {
 if(c.feedback) return `<div class="notice">${pageLabel('Sizning bahoyingiz','Сизнинг баҳойингиз')}: <strong>${esc(c.feedback.rating)} / 5</strong>${c.feedback.comment?`<p>${esc(c.feedback.comment)}</p>`:''}</div>`;
 if(c.status!=='completed'||!token)return '';
 return `<section class="detail-section"><h3>${tr("Xizmatdan mamnun bo‘ldingizmi?")}</h3><form id="feedback-form" data-number="${esc(c.number)}" data-token="${esc(token)}">${formError}<div class="field"><label>${tr("Baho bering: 1 — past, 5 — a’lo")}</label><div class="stars" role="radiogroup" aria-label="Xizmat bahosi">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" value="${n}" required aria-label="${n} ball"><span>${n}</span></label>`).join('')}</div></div><div style="margin-top:15px">${textareaField('comment','Fikringiz · ixtiyoriy','','maxlength="2000" placeholder="Nimani yaxshilashimiz mumkin?"')}</div><div class="form-actions"><button type="submit" class="btn small">${tr("Bahoni yuborish")}</button></div></form></section>`;
}
function historyMessage(h){
 if(h.kind==='status')return tr(statusNames[h.message]||h.message);
 if(['assignment','clarification','package'].includes(h.kind))return tr(h.message);
 if(h.kind==='deadline'&&String(h.message).startsWith('Nazorat muddati yangilandi: ')){
  const value=String(h.message).slice('Nazorat muddati yangilandi: '.length);
  return pageLabel('Nazorat muddati yangilandi','Назорат муддати янгиланди')+': '+(value==='-'?tr('Belgilanmagan'):date(value,true));
 }
 if(h.kind!=='service')return h.message;
 return String(h.message).replace(/: (pending|accepted|contacted|delivered|completed|cancelled)$/,(_,status)=>': '+tr(serviceNames[status]));
}

function timeline(c){return `<ul class="timeline">${(c.history||[]).map(h=>`<li><div><p>${esc(historyMessage(h))}</p><small>${date(h.createdAt,true)}${h.actorName?` · ${esc(tr(h.actorName))}`:''}</small></div></li>`).join('')||`<li><div><p>${tr("Murojaat qabul qilindi")}</p><small>`+date(c.createdAt,true)+'</small></div></li>'}</ul>`;}
const fileUrls = new Set();
function releaseFileUrls(){for(const url of fileUrls)URL.revokeObjectURL(url);fileUrls.clear();}
function attachmentButton(file,number='',token=''){
 const audio=file.type?.startsWith('audio/');
 return `<div class="attachment-item"><button class="btn outline small" data-action="file" data-id="${Number(file.id)}" data-number="${esc(number)}" data-token="${esc(token||'')}" data-audio="${audio?'1':'0'}">${icon(audio?'mic':'download')} ${esc(file.name)} <small>(${Math.max(1,Math.round((file.size||0)/1024))} KB)</small></button></div>`;
}
async function openAttachment(button){
 button.disabled=true;
 try{
  const {file}=await api(`/files/${Number(button.dataset.id)}`,button.dataset.token?{number:button.dataset.number,token:button.dataset.token}:undefined);
  if(!button.isConnected)return;
  if(!file?.data)throw new Error('Faylni yuklab bo‘lmadi.');
  const bytes=Uint8Array.from(atob(file.data),c=>c.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([bytes],{type:file.type||'application/octet-stream'}));fileUrls.add(url);
  if(button.dataset.audio==='1'){
   const item=button.closest('.attachment-item');let player=item.querySelector('audio');
   if(!player){player=document.createElement('audio');player.controls=true;player.preload='metadata';item.append(player);}player.src=url;
  }else{const link=document.createElement('a');link.href=url;link.download=file.name||'fayl';link.click();}
 }finally{button.disabled=false;}
}
function caseReadOnly(c,token='') {
 const activeIndex=state.config.statuses.indexOf(c.status);
  const attachHtml = c.attachments?.length ? `<section class="detail-section"><h3>${tr("Biriktirilgan fayllar")}</h3><div class="file-list">${c.attachments.map(f=>attachmentButton(f,c.number,token)).join('')}</div></section>` : '';
  return `<div class="detail-heading"><h3>${esc(c.number)}</h3>${badge(c.status)}</div><div class="case-progress" role="group" aria-label="Murojaat holati: ${esc(statusNames[c.status])}">${state.config.statuses.filter(s=>s!=='cancelled').map((s,i)=>`<span class="${i<=activeIndex&&c.status!=='cancelled'?'done':''}" title="${esc(statusNames[s])}"></span>`).join('')}</div><dl class="detail-grid"><div><dt>${tr("Xizmat yo‘nalishi")}</dt><dd>${esc(category(c.category))}</dd></div><div><dt>${tr("Murojaat sanasi")}</dt><dd>${date(c.createdAt,true)}</dd></div><div><dt>${tr("Hudud")}</dt><dd>${esc(c.region||tr("Ko‘rsatilmagan"))}</dd></div><div><dt>${tr("Koordinator")}</dt><dd>${esc(c.coordinatorName||'Biriktirilmoqda')}</dd></div></dl><div class="description">${esc(c.description)}</div>${terminal(c)?'':`<div class="notice">${esc(clientStatusHint(c.status))} ${pageLabel('Savol bo‘lsa, qo‘ng‘iroq qiling:','Савол бўлса, қўнғироқ қилинг:')} <a href="tel:+998554067755">+998 55 406 77 55</a> ${pageLabel('yoki','ёки')} <a href="#call">${pageLabel('internet orqali gaplashing','интернет орқали гаплашинг')}</a></div>`}${attachHtml}<section class="detail-section"><h3>${tr("Jarayon tarixi")}</h3>${timeline(c)}</section>${feedbackForm(c,token)}`;
}
const mobileViewport=()=>matchMedia('(max-width: 820px)').matches;
const pageLabel=(lat,cyr)=>state.script==='cyr'?cyr:lat;
// Voice calls from the website: the client side rings the centre, the cabinet side answers.
const webCalls=createWebCalls({user:()=>state.user,label:pageLabel,esc,icon,toast,tr,date,phone:()=>typeof siteContent.phone==='string'?siteContent.phone:'',refresh:()=>{if(route()==='calls')renderRoute();}});
function callDialog(){
 modalOpen(pageLabel('Internet orqali qo‘ng‘iroq','Интернет орқали қўнғироқ'),pageLabel('Koordinator bilan ovozli suhbat','Координатор билан овозли суҳбат'),webCalls.callPageHtml());
 webCalls.pageReady();
}
function captureVisibleForms(){return Array.from(document.querySelectorAll('form')).filter(f=>f.closest('dialog')?.open||!f.closest('dialog')).map(f=>({id:f.id,index:Array.from(document.querySelectorAll('form')).indexOf(f),registration:f.id==='register-form'&&f.dataset.verification?{challenge:f.dataset.verification,phone:f.dataset.verificationPhone,url:f.dataset.verificationUrl}:null,controls:Array.from(f.elements).filter(el=>el.name).map(el=>({name:el.name,type:el.type,value:el.value,checked:el.checked,files:el.type==='file'?Array.from(el.files):null}))}));}
function restoreVisibleForms(drafts){for(const draft of drafts){const form=draft.id?document.getElementById(draft.id):document.querySelectorAll('form')[draft.index];if(!form)continue;for(const item of draft.controls){const el=Array.from(form.elements).find(el=>el.name===item.name&&(item.type!=='radio'||el.value===item.value));if(!el)continue;if(item.type==='file'){try{const transfer=new DataTransfer();item.files.forEach(f=>transfer.items.add(f));el.files=transfer.files;}catch{}}else if(['checkbox','radio'].includes(item.type))el.checked=item.checked;else el.value=item.value;}if(draft.id==='user-create-form'){const role=form.elements.role,partner=form.elements.partnerId;if(role&&partner){partner.disabled=role.value!=='partner';partner.required=role.value==='partner';}}if(draft.registration)registrationVerification(form,draft.registration);}}
let presentationDraft=null, presentationRefreshPending=false;
async function refreshPresentation(){
 // Keep the original submitting form connected until its response is handled.
 if(document.querySelector('form[data-saving="true"]')){presentationRefreshPending=true;return;}
 presentationRefreshPending=false;
 const hash=location.hash,submission=modal.open&&state.lastSubmission?state.lastSubmission:null,tracked=modal.open&&$('#track-form')?state.lastTrack:null;
 const draft=presentationDraft||captureVisibleForms();presentationDraft=draft;
 await renderRoute();
 if(location.hash===hash){
  if(submission)successDialog(submission);
  if(tracked&&$('#tracking-result')){$('#tracking-result').innerHTML=`<div class="divider"></div>${caseReadOnly(tracked.case,tracked.token)}`;state.lastTrack=tracked;}
  restoreVisibleForms(draft);
 }
 if(presentationDraft===draft)presentationDraft=null;
}
function isMobileFormRoute(){return /^(request|track|login|register|privacy|recovery|service|checkout|call|cabinet\/(settings|password|case|partner-new|partner-edit|user-new|user-edit|client-edit|package-new|package-edit|package-use|subscription-use|client-subscription|staff-password|staff-block))($|\?)/.test(location.hash.slice(1));}
function syncPresentationTitle(){
 if(!modal.isPage)return;
 const title=$('#modal-title',modal)?.textContent||pageLabel('ZARURIYAT','ZARURIYAT');
 const heading=$('.mobile-page-header h1',app);if(heading)heading.textContent=title;
 document.title=`${title} · ZARURIYAT`;
}
function mobileBrandHeader(){
 return `<header class="mobile-brand-header"><a class="mobile-brand" href="#home" aria-label="ZARURIYAT"><img src="/images/zaruriyat-logo-96.webp" alt="" width="38" height="38"><span>ZARURIYAT<small>${pageLabel('Insoniy yechim.','Инсоний ечим.')}</small></span></a><div class="mobile-header-end"><span class="mobile-location"><span></span>${pageLabel('Qarshi','Қарши')}</span></div></header>`;
}
function mobilePageShell(title,content,{home=false,presentation=false}={}){
 app.dataset.page=presentation?'form':home?'home':location.hash.slice(1).split('?')[0]||'home';
 app.innerHTML=`<div class="mobile-app">${home?mobileBrandHeader():mobileHeader(title)}<main id="main" class="mobile-content ${home?'mobile-home-content':''} ${presentation?'mobile-form-content':''}">${content}</main>${mobileBottomNav()}</div>`;
}
function mountMobilePresentation(){
 const titles={call:['Internet orqali qo‘ng‘iroq','Интернет орқали қўнғироқ'],request:['Murojaat qoldirish','Мурожаат қолдириш'],track:['Murojaatni kuzatish','Мурожаатни кузатиш'],login:['Kirish','Кириш'],register:['Hisob yaratish','Ҳисоб яратиш'],service:['Xizmat','Хизмат'],checkout:['Paketni rasmiylashtirish','Пакетни расмийлаштириш']};
 const path=location.hash.slice(1).split('?')[0];
 mobilePageShell(pageLabel(...(titles[path]||['Yuklanmoqda…','Юкланмоқда…'])), '<section class="mobile-presentation" data-page-presentation></section>',{presentation:true});
 document.body.classList.add('mobile-page-open');
 return $('[data-page-presentation]',app);
}
function renderMobilePublic(){
 // The original public composition and stylesheet are the visual source of truth.
 landing();renderPublicSection();
}

function mobileBack(){
 if(history.state?.zarFrom&&history.state.zarFrom!==location.hash){history.back();return;}
 const path=location.hash.slice(1).split('?')[0];
 const parent=path==='service'?'services'
  :path.startsWith('cabinet/package')||path==='cabinet/subscription-use'?'cabinet/packages'
  :path==='cabinet/case'?'cabinet/cases'
  :path.startsWith('cabinet/partner-')?'cabinet/partners'
  :path==='cabinet/client-edit'||path==='cabinet/client-subscription'?'cabinet/clients'
  :/^cabinet\/(user-new|user-edit|staff-)/.test(path)?'cabinet/team'
  :path.startsWith('cabinet/')?'cabinet/menu':'home';
 // A direct link has no in-app predecessor. Replace it so Back cannot loop.
 history.replaceState({...history.state,zarEntry:true,zarFrom:null},'',`#${parent===path?'home':parent}`);
 renderRoute();
}
function finishPage(){document.body.classList.remove('route-loading');window.scrollTo(0,0);document.documentElement.lang=state.script==='cyr'?'uz-Cyrl':'uz';const heading=modal.isPage?$('.mobile-page-header h1',app):modal.open?$('#modal-title',modal):$('h1',app);if(heading){document.title=`${(heading.innerText||heading.textContent).replace(/\s+/g,' ').trim()} · ZARURIYAT`;heading.tabIndex=-1;heading.focus({preventScroll:true});}document.querySelectorAll('.mobile-bottom-bar .mb-item').forEach(a=>{const route=location.hash.slice(1).split('?')[0];const target=a.hash?.slice(1)||({request:'request',track:'track',login:'login',menu:'cabinet/menu',cabinet:'cabinet/overview'}[a.dataset.action]);const active=target===route||(target==='cabinet/settings'&&['cabinet/password'].includes(route))||(target==='services'&&route==='service')||(target==='cabinet/cases'&&route==='cabinet/case')||(target==='cabinet/packages'&&['checkout','cabinet/package-use','cabinet/subscription-use','cabinet/package-new','cabinet/package-edit'].includes(route))||(target==='cabinet/menu'&&['cabinet/packages','cabinet/package-use','cabinet/subscription-use','cabinet/partners','cabinet/partner-edit','cabinet/user-edit','cabinet/client-edit','cabinet/clients','cabinet/team','cabinet/package-new','cabinet/package-edit','cabinet/user-new','cabinet/partner-new','cabinet/staff-password','cabinet/staff-block'].includes(route))||(target==='login'&&['register','recovery'].includes(route))||(target==='cabinet/overview'&&state.user&&route==='home')||(target==='menu'&&['how','family','faq','privacy'].includes(route));a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}
function mobileHeader(title){return `<header class="mobile-page-header"><button class="icon-btn" data-action="page-back" aria-label="${pageLabel('Orqaga','Орқага')}">${icon('arrow')}</button><h1>${esc(title)}</h1><span class="mobile-header-spacer" aria-hidden="true"></span></header>`;}

function mobileBottomNav(context='auto') {
 const path=location.hash.slice(1).split('?')[0]||'home';
 if(context==='auto')context=path.startsWith('cabinet/')||(state.user&&['request','checkout','track'].includes(path))?'cabinet':'public';
 const cabinet=context==='cabinet'&&state.user;
 const navItems=cabinet?staff()?[['cabinet/overview','chart','Umumiy','Умумий'],['cabinet/cases','file','Murojaatlar','Мурожаатлар'],['cabinet/menu','layers','Bo‘limlar','Бўлимлар'],['cabinet/notifications','bell','Xabarlar','Хабарлар'],['cabinet/settings','user','Profil','Профил']]:[['cabinet/overview','home','Asosiy','Асосий'],['cabinet/cases','file','Murojaatlar','Мурожаатлар'],['request','plus','Yangi','Янги'],['cabinet/packages','users','Obunam','Обунам'],['cabinet/settings','user','Profil','Профил']]:[['home','home','Asosiy','Асосий'],['services','layers','Xizmatlar','Хизматлар'],['request','plus','Murojaat','Мурожаат'],['family','users','Paketlar','Пакетлар'],[state.user?'cabinet/overview':'login','user','Profil','\u041f\u0440\u043e\u0444\u0438\u043b']];
 return `<nav class="mobile-bottom-bar ${cabinet?'workspace-bottom-bar':''}" data-context="${cabinet?'cabinet':'public'}" aria-label="${pageLabel(cabinet?'Kabinet navigatsiyasi':'Asosiy navigatsiya',cabinet?'Кабинет навигацияси':'Асосий навигация')}">${navItems.map(([target,ico,lat,cyr])=>`<a href="#${target}" class="mb-item ${target==='request'?'mb-action':''}" data-nav-section="${target}">${target==='request'?`<span class="mb-action-circle">${icon(ico)}</span>`:icon(ico)}<span>${esc(target==='cabinet/settings'?pageLabel('Profil','Профил'):pageLabel(lat,cyr))}</span>${cabinet&&target==='cabinet/notifications'&&state.notificationUnread?`<span class="notification-badge" aria-label="${state.notificationUnread} ${pageLabel('yangi xabar','янги хабар')}">${state.notificationUnread>99?'99+':state.notificationUnread}</span>`:''}</a>`).join('')}</nav>`;
}
function menuRow(url,label,ico,description='',action='') {
 const attrs=action?`data-action="${action}"`:`href="${esc(url)}"`;
 const tag=action?'button':'a';
 return `<${tag} ${attrs} class="app-menu-row"><span class="menu-row-icon">${icon(ico)}</span><span class="menu-row-copy"><b>${esc(label)}</b>${description?`<small>${esc(description)}</small>`:''}</span>${icon('arrow')}</${tag}>`;
}
function menuSection(title,rows) {return `<section class="mobile-menu-group"><h2>${esc(title)}</h2><nav class="app-menu-list">${rows}</nav></section>`;}
function mobileMenu(cabinet=false) {
 const desc=id=>{
  if(cabinet&&!staff()&&id==='cases')return pageLabel('Murojaatlaringiz holati va natijasi','Мурожаатларингиз ҳолати ва натижаси');
  if(cabinet&&!staff()&&id==='overview')return pageLabel('Hisobingiz va faol xizmatlar','Ҳисобингиз ва фаол хизматлар');
  return pageLabel(...(mobileSectionDescriptions[id]||['','']));
 };
 const sectionRow=(url,label,ico,id)=>menuRow(url,label,ico,desc(id));
 let groups='';
 if(cabinet){
  const items=Array.from(document.querySelectorAll('.side-nav a')).map(a=>({url:a.hash,id:a.hash.split('/').pop(),label:a.textContent.trim()}));
  const icons={overview:'chart',cases:'file',notifications:'bell',calls:'phone',partners:'briefcase',clients:'users',packages:'home',team:'users'};
  const rows=ids=>items.filter(item=>ids.includes(item.id)).map(item=>sectionRow(item.url,item.label,icons[item.id],item.id)).join('');
  groups=menuSection(pageLabel(staff()?'Ish jarayoni':'Mening xizmatlarim',staff()?'Иш жараёни':'Менинг хизматларим'),rows(['overview','cases','notifications','calls'])+(staff()?'':sectionRow('#call',pageLabel('Internet orqali qo‘ng‘iroq','Интернет орқали қўнғироқ'),'mic','call')));
  const directory=rows(['partners','clients','packages','team']);
  if(directory)groups+=menuSection(pageLabel(staff()?'Markaz ma’lumotlari':'Oila uchun',staff()?'Марказ маълумотлари':'Оила учун'),directory);
 }else{
  groups=menuSection(pageLabel('Yordam va xizmatlar','Ёрдам ва хизматлар'),sectionRow('#services',pageLabel('Xizmatlarni tanlash','Хизматларни танлаш'),'layers','services')+sectionRow('#request',pageLabel('Murojaat qoldirish','Мурожаат қолдириш'),'plus','request')+sectionRow('#track',pageLabel('Murojaatni kuzatish','Мурожаатни кузатиш'),'clock','track')+sectionRow('#call',pageLabel('Internet orqali qo‘ng‘iroq','Интернет орқали қўнғироқ'),'mic','call'));
  groups+=menuSection(pageLabel('Markaz haqida','Марказ ҳақида'),sectionRow('#family',pageLabel('Oila paketlari','Оила пакетлари'),'users','family')+sectionRow('#how',pageLabel('Qanday ishlaydi','Қандай ишлайди'),'shield','how')+sectionRow('#faq',pageLabel('Savollar va javoblar','Саволлар ва жавоблар'),'message','faq'));
 }
 const accountRows=(cabinet?sectionRow('#cabinet/settings',pageLabel('Hisob sozlamalari','Ҳисоб созламалари'),'shield','settings')+(state.user.role==='client'?sectionRow('#home',pageLabel('Markazning bosh sahifasi','Марказнинг бош саҳифаси'),'home','home'):''):sectionRow(state.user?'#cabinet/overview':'#login',pageLabel(state.user?'Mening kabinetim':'Kabinetga kirish',state.user?'Менинг кабинетим':'Кабинетга кириш'),'user','login'))+sectionRow('#privacy',pageLabel('Maxfiylik va rozilik','Махфийлик ва розилик'),'shield','privacy')+menuRow('',pageLabel('Alifboni o‘zgartirish','Алифбони ўзгартириш'),'message',state.script==='cyr'?'O‘zb (Lotin)':'Ўзб (Кирилл)','toggle-script')+(cabinet?menuRow('',pageLabel('Hisobdan chiqish','Ҳисобдан чиқиш'),'logout',pageLabel('Sessiyani yakunlash','Сессияни якунлаш'),'logout'):'');
 groups+=menuSection(pageLabel('Hisob va sozlamalar','Ҳисоб ва созламалар'),accountRows);
 return `${cabinet?`<h1 class="mobile-menu-page-title">${pageLabel('Menyu','Меню')}</h1>`:''}<div class="mobile-menu-intro"><span class="menu-profile-icon">${icon(cabinet?'user':'home')}</span><div><p>${esc(cabinet?tr(roleNames[state.user.role]):pageLabel('Qarshidagi markaz','Қаршидаги марказ'))}</p><h2>${esc(cabinet?state.user.name:'ZARURIYAT CENTER')}</h2></div></div>${groups}${cabinet?'':`<section class="mobile-menu-contact">${publicContacts()}</section>`}`;
}
function groupedMobileServices() {
 return `<div class="service-search-controls"><label class="sr-only" for="service-search">${pageLabel('Xizmat qidirish','Хизмат қидириш')}</label><input id="service-search" type="search" placeholder="${pageLabel('Xizmat yoki vaziyat: aliment, kadastr…','Хизмат ёки вазият: алимент, кадастр…')}" autocomplete="off"><button type="button" class="text-btn" id="service-search-reset" data-action="service-search-reset">${pageLabel('Tozalash','Тозалаш')}</button></div><p id="service-search-empty" class="notice" hidden>${pageLabel('Mos xizmat topilmadi. Boshqa so‘z yozing yoki koordinator bilan aniqlang.','Мос хизмат топилмади. Бошқа сўз ёзинг ёки координатор билан аниқланг.')}</p><div class="mobile-service-intro"><p>${pageLabel('Kerakli xizmatni tanlang. Koordinator keyingi qadamni siz bilan kelishadi.','Керакли хизматни танланг. Координатор кейинги қадамни сиз билан келишади.')}</p></div>${mobileCategoryGroups.map(group=>`<section class="mobile-service-group"><header><h2>${pageLabel(...group.title)}</h2><p>${pageLabel(...group.hint)}</p></header><div class="mobile-category-list">${group.ids.map(id=>state.config.categories.find(c=>c.id===id)).filter(Boolean).map(c=>`<button class="service-tile ${c.id==='other'?'other':''}" data-action="service-detail" data-category="${esc(c.id)}"><span class="tile-icon-wrap">${icon(categoryIcons[c.id])}</span><span class="tile-info"><span class="tile-title">${esc(tr(c.name))}</span><span class="tile-sub">${esc(serviceCopy(c.id))}</span></span>${icon('arrow','arrow')}</button>`).join('')}</div></section>`).join('')}<p class="service-unknown-link"><a href="#request?special=1">${pageLabel('Qaysi xizmat kerakligini bilmayman — koordinator bilan aniqlash','Қайси хизмат кераклигини билмайман — координатор билан аниқлаш')}</a></p>`;
}
function filterServiceCatalog(query){
 let total=0;
 document.querySelectorAll('.mobile-service-group').forEach(group=>{let shown=0;group.querySelectorAll('.service-tile').forEach(tile=>{const match=serviceMatches(tile.dataset.category,tile.textContent,serviceCopy(tile.dataset.category,'detail'),query);tile.hidden=!match;if(match)shown++;});group.hidden=shown===0;total+=shown;});
 const empty=$('#service-search-empty');if(empty)empty.hidden=total!==0;
}
function renderPublicSection(){const name=location.hash.slice(1).split('?')[0]||'home';if(['services','how','family','faq'].includes(name)){const section=document.getElementById(name);const content=section?.outerHTML||'';const main=$('main',app);main.innerHTML=`${mobileHeader(pageLabel({services:'Xizmatlar',how:'Qanday ishlaydi',family:'Oila uchun',faq:'Savollar va javoblar'}[name],{services:'Хизматлар',how:'Қандай ишлайди',family:'Оила учун',faq:'Саволлар ва жавоблар'}[name]))}<div class="container dedicated-section">${content}</div>`;app.dataset.page=name;}else if(name==='menu'){const main=$('main',app);main.innerHTML=`${mobileHeader(pageLabel('Menyu','Меню'))}<div class="container dedicated-section">${mobileMenu()}</div>`;app.dataset.page='menu';}else{app.dataset.page='home';if(mobileViewport()){const title=$('.hero h1',app),intro=$('.hero-copy>p',app);if(title)title.innerHTML=pageLabel('Qarshida oilangiz uchun<br><em>kerakli yordam.</em>','Қаршида оилангиз учун<br><em>керакли ёрдам.</em>');if(intro)intro.textContent=pageLabel('Murojaat qoldiring — koordinator sizga qo‘ng‘iroq qilib, kerakli mutaxassisni topib beradi.','Мурожаат қолдиринг — координатор сизга қўнғироқ қилиб, керакли мутахассисни топиб беради.');}$('.hero-copy .hero-actions',app)?.insertAdjacentHTML('afterend',`<section class="mobile-home-shortcuts"><h2>${pageLabel('Bo‘limlar','Бўлимлар')}</h2><nav class="app-menu-list home-shortcut-grid"><a href="#services"><span class="shortcut-icon">${icon('layers')}</span><span>${pageLabel('Barcha xizmatlar','Барча хизматлар')}<small>${pageLabel('Ehtiyojingizga mos yo‘nalish','Эҳтиёжингизга мос йўналиш')}</small></span>${icon('arrow')}</a><a href="#family"><span class="shortcut-icon">${icon('users')}</span><span>${pageLabel('Oila paketlari','Оила пакетлари')}<small>${pageLabel('Narx va imkoniyatlar','Нарх ва имкониятлар')}</small></span>${icon('arrow')}</a><a href="#how"><span class="shortcut-icon">${icon('shield')}</span><span>${pageLabel('Qanday ishlaydi','Қандай ишлайди')}<small>${pageLabel('To‘rtta oddiy qadam','Тўртта оддий қадам')}</small></span>${icon('arrow')}</a><a href="#faq"><span class="shortcut-icon">${icon('message')}</span><span>${pageLabel('Savol-javob','Савол-жавоб')}<small>${pageLabel('Narx va shartlar','Нарх ва шартлар')}</small></span>${icon('arrow')}</a></nav></section>`);}if(name==='services'){const section=$('#services',app);if(mobileViewport()&&section)section.innerHTML=groupedMobileServices();else document.querySelectorAll('.service-tile').forEach(a=>{a.dataset.action='service-detail';});}}
async function renderMobilePage(version){const raw=location.hash.slice(1),[path,query]=raw.split('?'),params=new URLSearchParams(query);const formPaths=['request','track','login','register','privacy','recovery','cabinet/settings','cabinet/password','cabinet/case','cabinet/partner-new','cabinet/partner-edit','cabinet/user-edit','cabinet/client-edit','cabinet/user-new','cabinet/package-new','cabinet/package-edit','cabinet/package-use','cabinet/subscription-use','cabinet/client-subscription','cabinet/staff-password','cabinet/staff-block','service','checkout','call'];if(!formPaths.includes(path))return false;if(path.startsWith('cabinet/')&&!state.user){location.hash='login';return true;}if(path==='request'&&!state.user){location.hash=requestAuthLink('register',raw).slice(1);return true;}if((['cabinet/user-edit','cabinet/client-edit','cabinet/user-new','cabinet/staff-password','cabinet/staff-block'].includes(path)&&state.user?.role!=='director')||(['cabinet/partner-edit','cabinet/partner-new','cabinet/package-new','cabinet/package-edit','cabinet/package-use','cabinet/subscription-use','cabinet/client-subscription'].includes(path)&&!staff())){location.hash='cabinet/menu';return true;}document.body.classList.add('route-loading');if(mobileViewport()){modal.showModal();modal.innerHTML=`<div class="modal-body"><div class="loading" role="status">${pageLabel('Ma’lumotlar yuklanmoqda…','Маълумотлар юкланмоқда…')}</div></div>`;}else if(path.startsWith('cabinet/'))workspaceShell(path.includes('package')?'packages':path.includes('partner')?'partners':path.includes('user')||path.includes('staff')?'team':path.includes('case')?'cases':path.includes('client')?'clients':'overview');else landing();try{if(['cabinet/partner-edit','cabinet/user-edit','cabinet/client-edit','cabinet/package-edit'].includes(path)&&!/^[1-9]\d*$/.test(params.get('id')||''))throw new Error(tr('Tahrirlash uchun yozuvni tanlang.'));if(path==='cabinet/subscription-use')await subscriptionUseDialog(params.get('id'));else if(path==='cabinet/client-subscription')await manualSubscriptionDialog(params.get('client'));else if(path==='checkout')await checkoutDialog(params.get('package')||'COMFORT');else if(path==='request')requestDialog(params.get('category')||'',params.get('package')||'',params.get('special')==='1');else if(path==='track'){trackingDialog(state.trackingPrefill?.number||'',state.trackingPrefill?.token||'');state.trackingPrefill=null;}else if(path==='login'||path==='register')loginDialog(path==='register');else if(path==='privacy')privacyDialog();else if(path==='call')callDialog();else if(path==='recovery')await recoveryDialog();else if(path==='cabinet/settings')await accountSettings();else if(path==='cabinet/password')passwordDialog();else if(path==='cabinet/staff-password')await staffPasswordDialog(params.get('id'));else if(path==='cabinet/staff-block'){const results=await Promise.all([api('/users'),api('/auth/options')]);if(version!==routeVersion)return true;state.teamUsers=results[0].users;state.authOptions=results[1];if(state.authOptions.stage2Enabled)staffBlockDialog(params.get('id'));else modalOpen(tr('Hisob sozlamalari'),'',`<div class="notice">${pageLabel('Bu imkoniyat hali yoqilmagan.','Бу имконият ҳали ёқилмаган.')}</div>`);}else if(path==='cabinet/case')await caseDialog(params.get('id'));else if(path==='cabinet/partner-new')await partnerDialog();else if(path==='cabinet/partner-edit')await partnerDialog(params.get('id'));else if(path==='cabinet/user-edit'||path==='cabinet/client-edit')await profileEditDialog(params.get('id'));else if(path==='cabinet/user-new'){state.partners=(await api('/partners')).partners;if(version!==routeVersion)return true;userDialog();}else if(path==='cabinet/package-new')await packageDialog(null,params.get('client'));else if(path==='cabinet/package-edit')await packageDialog(params.get('id'));else if(path==='cabinet/package-use'){state.packages=(await api('/packages')).packages;if(version!==routeVersion)return true;await packageUseDialog(params.get('id'));}else if(path==='service'){const c=state.config.categories.find(c=>c.id===params.get('category'));modalOpen(c?tr(c.name):pageLabel('Xizmat','Хизмат'),pageLabel('Qarshida xizmatni tashkil qilish','Қаршида хизматни ташкил қилиш'),`<div class="service-detail-icon">${icon(categoryIcons[c?.id]||'layers')}</div><h2>${esc(serviceCopy(c?.id))}</h2><p>${esc(serviceCopy(c?.id,'detail'))}</p><button class="btn" data-action="request" data-category="${esc(c?.id||'other')}">${pageLabel('Murojaat qoldirish','Мурожаат қолдириш')} ${icon('arrow')}</button>${publicContacts()}<div class="notice">${pageLabel('Hamkor yoki mutaxassis mavjudligi aniqlashtiriladi. Xizmat hajmi, narxi va muddati oldindan kelishiladi. Tashqi mutaxassislar haqi paketga kirmaydi va alohida to‘lanishi mumkin.','Ҳамкор ёки мутахассис мавжудлиги аниқлаштирилади. Хизмат ҳажми, нархи ва муддати олдиндан келишилади. Ташқи мутахассислар ҳақи пакетга кирмайди ва алоҳида тўланиши мумкин.')}</div>`);}if(version!==routeVersion){return true;}syncPresentationTitle();finishPage();}catch(error){if(version===routeVersion){document.body.classList.remove('route-loading');modalOpen(pageLabel('Sahifa ochilmadi','Саҳифа очилмади'),'',`<div class="error-box" role="alert">${esc(tr(error.message))}</div><button class="btn outline" data-action="refresh">${tr('Qayta yuklash')}</button>`);finishPage();}}return true;}
function route(){const [prefix,view]=location.hash.slice(1).split('?')[0].split('/');return prefix==='cabinet'?(view||'overview'):null;}
 function workspaceShell(view) {
  app.dataset.page='workspace';
  const isCyr=state.script==='cyr';
  const menu=staff()?[
    ['overview','chart',isCyr?'Умумий кўриниш':'Umumiy ko‘rinish'],
    ['cases','file',isCyr?'Мурожаатлар':'Murojaatlar'],
    ['partners','briefcase',isCyr?'Ҳамкорлар':'Hamkorlar'],
    ['clients','users',isCyr?'Мижозлар':'Mijozlar'],
    ['packages','home',isCyr?'Обуналар':'Obunalar'],
    ['notifications','bell',isCyr?'Хабарлар':'Xabarlar'],
    ['calls','phone',isCyr?'Қўнғироқлар':'Qo‘ng‘iroqlar'],
    ...(state.user.role==='director'?[['team','users',isCyr?'Ходимлар':'Xodimlar']]:[])
  ]:[
    ['overview','home',isCyr?'Менинг кабинетим':'Mening kabinetim'],
    ['cases','file',isCyr?'Мурожаатларим':'Murojaatlarim'],
    ['packages','users',isCyr?'Обунам':'Obunam']
  ];
  const activeItem=menu.find(m=>m[0]===view)||menu[0];
 const title=view==='menu'?pageLabel('Menyu','Меню'):activeItem[2];
  const navLinks=menu.map(([id,ico,text])=>`<a href="#cabinet/${id}" class="${view===id?'active':''}" title="${esc(staff()&&sectionHelp[id]?pageLabel(...sectionHelp[id]):text)}">${icon(ico)}<span>${esc(text)}</span></a>`).join('');
  const wsBottomBar=mobileBottomNav('cabinet');
  app.innerHTML=`<div class="workspace ${view==='overview'?'workspace-overview':''}"><div class="workspace-backdrop" data-action="menu" aria-label="Menyuni yopish"></div><aside class="sidebar"><div class="sidebar-top">${brand()}</div><nav class="sidebar-nav" aria-label="${isCyr?'Кабинет навигацияси':'Kabinet navigatsiyasi'}"><span class="sidebar-label">${esc(tr(roleNames[state.user.role]))} ${isCyr?'кабинети':'kabineti'}</span><div class="side-nav">${navLinks}</div></nav><div class="sidebar-bottom"><button class="script-toggle" data-action="toggle-script" title="Alifboni o‘zgartirish" style="margin-bottom:12px;width:100%;text-align:center">${state.script==='cyr'?'O‘zb (Lotin)':'Ўзб (Кирилл)'}</button>${state.user.role==='client'?`<a href="#call">${icon('mic')} ${isCyr?'Интернет орқали қўнғироқ':'Internet orqali qo‘ng‘iroq'}</a><a href="#home">${icon('arrow')} ${isCyr?'Бош саҳифага қайтиш':'Bosh sahifaga qaytish'}</a>`:''}</div></aside><div class="workspace-main"><header class="workspace-top"><div class="workspace-top-brand"><img class="brand-mark brand-logo" src="/images/zaruriyat-logo-96.webp" alt="" width="30" height="30"><span class="workspace-brand-title">${esc(tr(title))}</span></div><div class="account"><span class="account-avatar">${esc(state.user.name.slice(0,2).toUpperCase())}</span><div class="account-meta"><div class="account-name">${esc(state.user.name)}</div><div class="account-role">${esc(tr(roleNames[state.user.role]))}</div></div>${staff()?`<a class="icon-btn call-indicator" href="#cabinet/calls" aria-label="${pageLabel('Saytdan qo‘ng‘iroqlar','Сайтдан қўнғироқлар')}" title="${pageLabel('Saytdan qo‘ng‘iroqlar','Сайтдан қўнғироқлар')}">${icon('phone')}<span class="call-indicator-dot" aria-hidden="true"></span></a>`:''}<button class="icon-btn" data-action="account-settings" aria-label="${tr('Hisob sozlamalari')}" title="${tr('Hisob sozlamalari')}">${icon('shield')}</button><button class="icon-btn" data-action="logout" aria-label="${isCyr?'Ҳисобдан чиқиш':'Hisobdan chiqish'}" title="${isCyr?'Ҳисобдан чиқиш':'Hisobdan chiqish'}">${icon('logout')}</button></div></header><main id="main" class="workspace-content"><div class="loading" role="status">${isCyr?'Маълумотлар юкланмоқда…':'Ma’lumotlar yuklanmoqda…'}</div></main>${wsBottomBar}</div></div>`;
 }
async function renderRoute() {
 presentationRefreshPending=false;
 renderedHash=location.hash;
 rememberRequestDraft();
 clearTimeout(paymentReturnTimer);
 const version=++routeVersion,view=route();
 cancelApiReads();
 const path=location.hash.slice(1).split('?')[0];if(!['services','request'].includes(path))serviceSelection.clear();else serviceSelection.peek(requestOwner());
 // Staff use their cabinet, while customer pages serve customers.
 if(state.user&&state.user.role!=='client'&&!path.startsWith('cabinet/')&&path!=='privacy'){
  location.hash=path==='call'?'cabinet/calls':'cabinet/overview';return;
 }
 app.classList.toggle('mobile-mode',mobileViewport());
 webCalls.sync();
 if(view==='notifications'){state.notificationUnread=0;updateNotificationBadges();}
 const requestedTab=new URLSearchParams(location.hash.split('?')[1]||'').get('tab')||'all';if(view==='cases'&&state.caseTabRoute!==location.hash&&['all','new','open','overdue','completed','cancelled'].includes(requestedTab))state.filters={search:'',status:'',category:'',overdue:false,tab:requestedTab,assignee:new URLSearchParams(location.hash.split('?')[1]||'').get('assignee')||''};if(view==='cases')state.caseTabRoute=location.hash;
 document.body.classList.remove('route-loading');modal.close();document.body.classList.remove('mobile-page-open');
 const formPage=renderMobilePage(version);
 if(await formPage||version!==routeVersion)return;
 if(!view){if(mobileViewport())renderMobilePublic();else{landing();renderPublicSection();}finishPage();return;}
 if(!state.user){location.hash='login';return;}
 if(!workspaceViewAllowed(state.user.role,view)){location.hash='cabinet/overview';return;}
 workspaceShell(view);
 updateNotificationBadges();
 if(view==='menu'){ $('#main').innerHTML=mobileMenu(true);finishPage();return; }
 if(view==='settings'){await accountSettings();return;}
 try {
  state.caseOffset=0;state.casesHasMore=false;
  clearTimeout(caseSearchTimer);caseSearchGeneration++;
  const all={};if(view==='cases'||view==='overview')all.cases=view==='cases'?caseQuery(0):'/cases?offset=0';
  if(staff()){
    if(view==='overview')all.stats='/stats';
    if(view==='partners')all.partners='/partners';
    if(['clients','packages'].includes(view)){all.clients='/clients';all.packages='/packages';}
    if(view==='notifications'){all.notifications='/notifications';all.authOptions='/auth/options';}
    if(view==='calls')all.calls='/calls/recent';
    if(view==='team'&&state.user.role==='director'){all.teamUsers='/users';all.authOptions='/auth/options';}
  }
  if(view==='packages'||(view==='overview'&&state.user.role==='client'))all.packages='/packages';
  if(view==='packages'||view==='overview'&&state.user.role==='client')all.paymentData='/payments';
  const results=await Promise.all(Object.entries(all).map(async([key,path])=>[key,await api(path)]));if(version!==routeVersion)return;
  results.forEach(([key,result])=>state[key]=key==='stats'?(result.stats||result):key==='teamUsers'?(result.users||[]):['authOptions','paymentData'].includes(key)?result:result[key]);
  if(view==='notifications')syncNotifications(state.notifications);
  const casePage=results.find(([key])=>key==='cases')?.[1];state.caseOffset=state.cases.length;state.casesHasMore=!!casePage?.hasMore;
  let html;
  if(view==='overview')html=staff()?staffOverview():personalOverview();
  else if(view==='cases')html=casesPage();
  else if(view==='partners'&&staff())html=partnersPage();
  else if(view==='clients'&&staff())html=clientsPage();
  else if(view==='packages')html=packagesPage();
  else if(view==='notifications'&&staff())html=notificationsPage();
  else if(view==='calls'&&staff())html=pageHeading(pageLabel('Qo‘ng‘iroqlar','Қўнғироқлар'),pageLabel('Mijozlar saytdan internet orqali qiladigan ovozli qo‘ng‘iroqlar.','Мижозлар сайтдан интернет орқали қиладиган овозли қўнғироқлар.'),`<button class="btn outline small" data-action="refresh">${pageLabel('Yangilash','Янгилаш')}</button>`)+webCalls.callsPageHtml(state.calls||[]);
  else if(view==='team'&&state.user.role==='director')html=teamPage();
  else html=empty('Bu bo‘lim mavjud emas','Menyudan o‘zingizga kerakli bo‘limni tanlang.');
  $('#main').innerHTML=(staff()&&!['clients','packages','cases','partners','overview','notifications'].includes(view)&&sectionHelp[view]?`<div class="notice section-help">${pageLabel(...sectionHelp[view])}</div>`:'')+html;
  finishPage();
  if(view==='packages')watchPaymentReturn(version);
 }catch(error){if(version===routeVersion)$('#main').innerHTML=`<div class="error-box">${esc(tr(error.message))}</div><button class="btn outline" data-action="refresh">${tr("Qayta yuklash")}</button>`;}
}
function pageHeading(title,subtitle,action=''){return `<div class="page-heading"><div><h1>${esc(tr(title))}</h1><p>${esc(tr(subtitle))}</p></div>${action}</div>`;}
const newRequestButton=()=>state.user&&state.user.role!=='client'?'':`<button class="btn" data-action="request">${icon('plus')} ${state.script==='cyr'?'Янги мурожаат':'Yangi murojaat'}</button>`;
function stat(label,value,note,ico,emphasis=false){return `<article class="stat ${emphasis?'emphasis':''}"><div class="stat-label">${esc(tr(label))}${icon(ico)}</div><div class="stat-value">${esc(value)}</div><p class="stat-foot">${esc(tr(note))}</p></article>`;}
function staffOverview(){
 const isDir=state.user.role==='director',s=state.stats,max=Math.max(1,...(s.categories||[]).map(c=>Number(c.count)||0));
 const tile=(title,value,href,note,ico)=>`<a class="admin-stat-link" href="${href}" aria-label="${esc(title)}: ${esc(value)}">${stat(title,value,note,ico)}</a>`;
 return `${pageHeading(pageLabel(isDir?'Rahbar kabineti':'Koordinator ish maydoni',isDir?'Раҳбар кабинети':'Координатор иш майдони'),`${date(new Date().toISOString())} · ${pageLabel('Bugun kelgan','Бугун келган')}: ${s.today??0}`,newRequestButton())}
 <nav class="admin-work-queue daily-work-queue" aria-label="${pageLabel('Kundalik ishlar','Кундалик ишлар')}"><a class="btn" href="#cabinet/cases?tab=new">${pageLabel('1. Yangi murojaatlar','1. Янги мурожаатлар')}</a><a class="btn outline" href="#cabinet/cases?tab=open&assignee=me">${pageLabel('2. Mening ishlarim','2. Менинг ишларим')}</a><a class="btn outline" href="#cabinet/cases?tab=overdue">${pageLabel('Kechikayotgan','Кечикаётган')}</a><a class="text-btn" href="#cabinet/cases?tab=open&assignee=unassigned">${pageLabel('Mas’ul belgilanmagan','Масъул белгиланмаган')}</a></nav>
 <div class="stat-grid">${tile(pageLabel('Jami murojaatlar','Жами мурожаатлар'),s.total,'#cabinet/cases',pageLabel('Barcha murojaatlarni ochish','Барча мурожаатларни очиш'),'layers')}${tile(pageLabel('Ochiq murojaatlar','Очиқ мурожаатлар'),s.open,'#cabinet/cases?tab=open',pageLabel('Ish davom etmoqda','Иш давом этмоқда'),'clock')}${tile(pageLabel('Muddati o‘tgan','Муддати ўтган'),s.overdue??0,'#cabinet/cases?tab=overdue',pageLabel('Avval ko‘rib chiqing','Аввал кўриб чиқинг'),'bell')}${tile(pageLabel('Yakunlangan','Якунланган'),s.completed,'#cabinet/cases?tab=completed',pageLabel('Bajarilgan ishlar','Бажарилган ишлар'),'check')}</div>

 ${overviewQuickLinks()}
 <section class="panel"><header class="panel-head"><h2>${pageLabel('So‘nggi murojaatlar','Сўнгги мурожаатлар')}</h2><a class="text-btn" href="#cabinet/cases">${pageLabel('Barchasi','Барчаси')} ${icon('arrow')}</a></header>${caseTable(state.cases.slice(0,6))}</section>
 <details class="panel admin-report"><summary>${pageLabel('Markaz hisoboti','Марказ ҳисоботи')}</summary><div class="panel-body"><div class="admin-report-totals"><p>${pageLabel('Mijozlar','Мижозлар')}: <strong>${esc(s.clients??'—')}</strong></p><p>${pageLabel('Hamkorlar','Ҳамкорлар')}: <strong>${esc(s.partners??'—')}</strong></p><p>${pageLabel('Faol obunalar','Фаол обуналар')}: <strong>${esc(s.activeSubscriptions??'—')}</strong></p><p>${pageLabel('O‘rtacha baho','Ўртача баҳо')}: <strong>${s.averageRating==null?'—':`${Number(s.averageRating).toFixed(1)} / 5`}</strong></p></div><h3>${pageLabel('Xizmat yo‘nalishlari','Хизмат йўналишлари')}</h3>${(s.categories||[]).filter(c=>c.count>0).map(c=>`<div class="bar-row"><div class="bar-top"><span>${esc(category(c.name||c.id))}</span><b>${esc(c.count)}</b></div><div class="bar-track"><div class="bar-fill" style="width:${Math.max(3,c.count/max*100)}%"></div></div></div>`).join('')||`<p>${pageLabel('Hozircha ma’lumot yo‘q','Ҳозирча маълумот йўқ')}</p>`}</div></details>`;
}

function overviewQuickLinks(){if(!mobileViewport())return '';const routeIcons={cases:'file',partners:'briefcase',clients:'users',packages:'home',notifications:'bell',team:'users'};const bottomRoutes=new Set(Array.from(document.querySelectorAll('.mobile-bottom-bar .mb-item[href]')).map(a=>a.hash.split('?')[0]));const links=Array.from(document.querySelectorAll('.side-nav a')).filter(a=>!a.hash.endsWith('/overview')&&!bottomRoutes.has(a.hash.split('?')[0])).map(a=>{const route=a.hash.split('/').pop();return `<a class="overview-menu-item" href="${esc(a.hash)}"><span class="overview-quick-icon">${icon(routeIcons[route]||'layers')}</span><span>${esc(a.textContent.trim())}</span></a>`;});const extras='';if(!links.length)return '';return `<section class="overview-menu"><h2>${pageLabel('Bo‘limlar','Бўлимлар')}</h2><nav class="overview-quick-links" aria-label="${pageLabel('Bosh sahifa bo‘limlari','Бош саҳифа бўлимлари')}">${links.join('')}${extras}</nav></section>`;}function personalOverview(){const open=state.cases.filter(c=>!terminal(c)).length,sub=state.paymentData?.subscriptions?.find(s=>isActiveSubscription(s)),mobile=mobileViewport();return `<div class="personal-overview">${pageHeading(`${tr('Assalomu alaykum')}, ${state.user.name.split(' ')[0]}.`,tr("Murojaatlaringiz va yaqinlaringiz uchun yordam bir joyda."),mobile?'':newRequestButton())}<div class="stat-grid">${stat('Murojaatlarim',state.cases.length,'','file',true)}${stat('Jarayonda',open,'','clock')}${stat('Yakunlangan',state.cases.filter(c=>c.status==='completed').length,'','check')}${stat(pageLabel('Obunam','Обунам'),sub?.tier||'—',sub?displayDate(sub.expires_at)+' '+pageLabel('gacha','гача'):pageLabel('Faol obuna yo‘q','Фаол обуна йўқ'),'home')}</div>${overviewQuickLinks()}<div class="section-heading"><div><h2 style="font-size:21px">${tr('So‘nggi murojaatlarim')}</h2></div><a href="#cabinet/cases" class="text-btn small-text">${tr("Barchasi")} ${icon('arrow')}</a></div>${caseCards(state.cases.slice(0,mobile?3:6))}${!mobile&&state.packages.length?`<div style="margin-top:28px"><h2 style="font-size:21px;margin-bottom:18px">${tr("Oila paketingiz")}</h2>${packageCards()}</div>`:''}</div>`;}
function clientStatusHint(status){
 const hints={
  received:['Qabul qilindi. Koordinator siz bilan bog‘lanadi.','Қабул қилинди. Мувофиқлаштирувчи сиз билан боғланади.'],
  reviewing:['Koordinator qanday yordam kerakligini aniqlayapti.','Мувофиқлаштирувчи қандай ёрдам кераклигини аниқлаяпти.'],
  searching:['Sizga mos mutaxassis qidirilmoqda.','Сизга мос мутахассис қидириляпти.'],
  arranging:['Xizmat narxi va vaqti kelishilmoqda.','Хизмат нархи ва вақти келишиляпти.'],
  contacted:['Mutaxassis bilan bog‘lanish tashkil qilindi.','Мутахассис билан боғланиш ташкил қилинди.'],
  completed:['Murojaat bo‘yicha ish yakunlandi.','Мурожаат бўйича иш якунланди.'],
  cancelled:['Murojaat bekor qilingan. Tafsilot uchun koordinatorga murojaat qiling.','Мурожаат бекор қилинган. Батафсил маълумот учун мувофиқлаштирувчига мурожаат қилинг.']
 };
 return pageLabel(...(hints[status]||['Holat yangilanganda shu yerda ko‘rinadi.','Ҳолат янгиланганда шу ерда кўринади.']));
}
function clientMobileCaseCards(cases){
 if(!cases.length)return `<div class="client-mobile-empty">${clientEmptyCases()}</div>`;
 return `<div class="case-cards mobile-client-cases">${cases.map(c=>{
  const updated=c.updatedAt&&c.createdAt&&new Date(c.updatedAt).getTime()>new Date(c.createdAt).getTime()+60000;
  const dateLabel=updated?pageLabel('Yangilandi','Янгиланди'):pageLabel('Yuborildi','Юборилди');
  return `<a class="client-case mobile-client-case" href="#cabinet/case?id=${encodeURIComponent(c.id)}" data-action="case" data-id="${esc(c.id)}" data-case-status="${esc(c.status)}"><span class="mobile-case-top"><span class="mobile-case-reference">${pageLabel('Murojaat','Мурожаат')} № ${esc(c.number)}</span>${badge(c.status)}</span><span class="mobile-case-title">${esc(category(c.category))}</span><span class="mobile-case-date">${dateLabel}: ${date(updated?c.updatedAt:c.createdAt)}</span><span class="mobile-case-status-note">${esc(clientStatusHint(c.status))}</span>${c.description?`<span class="mobile-case-description">${esc(c.description)}</span>`:''}<span class="mobile-case-footer"><span>${pageLabel('To‘liq ma’lumot','Тўлиқ маълумот')}</span>${icon('arrow')}</span></a>`;
 }).join('')}</div>`;
}
function responsibleName(c){return c.coordinatorName?`${esc(c.coordinatorName)}${c.coordinatorRole?` · ${esc(tr(roleNames[c.coordinatorRole]||c.coordinatorRole))}`:''}`:esc(tr('Biriktirilmagan'));}
function clientEmptyCases(){if(mobileViewport())return empty(pageLabel('Hozircha murojaat yo\'q','\u04b2\u043e\u0437\u0438\u0440\u0447\u0430 \u043c\u0443\u0440\u043e\u0436\u0430\u0430\u0442 \u0439\u045e\u049b'),pageLabel('Hisobga kirmasdan yuborgan murojaatingizni raqam bilan kuzating. Yangi murojaat pastdagi Yangi tugmasida.','\u04b2\u0438\u0441\u043e\u0431\u0433\u0430 \u043a\u0438\u0440\u043c\u0430\u0441\u0434\u0430\u043d \u044e\u0431\u043e\u0440\u0433\u0430\u043d \u043c\u0443\u0440\u043e\u0436\u0430\u0430\u0442\u0438\u043d\u0433\u0438\u0437\u043d\u0438 \u0440\u0430\u049b\u0430\u043c \u0431\u0438\u043b\u0430\u043d \u043a\u0443\u0437\u0430\u0442\u0438\u043d\u0433. \u042f\u043d\u0433\u0438 \u043c\u0443\u0440\u043e\u0436\u0430\u0430\u0442 \u043f\u0430\u0441\u0442\u0434\u0430\u0433\u0438 \u042f\u043d\u0433\u0438 \u0442\u0443\u0433\u043c\u0430\u0441\u0438\u0434\u0430.'),'<button class=\"btn outline small\" data-action=\"track\">'+pageLabel('Oldingi murojaatni kuzatish','\u041e\u043b\u0434\u0438\u043d\u0433\u0438 \u043c\u0443\u0440\u043e\u0436\u0430\u0430\u0442\u043d\u0438 \u043a\u0443\u0437\u0430\u0442\u0438\u0448')+'</button>');return empty(pageLabel('Bu hisobda murojaat yo‘q','Бу ҳисобда мурожаат йўқ'),pageLabel('Hisobga kirmasdan yuborgan murojaatingizni raqam va maxfiy kalit bilan kuzating. Bu yerda hisobingizga kirib yuborgan murojaatlar ko‘rinadi.','Ҳисобга кирмасдан юборган мурожаатингизни рақам ва махфий калит билан кузатинг. Бу ерда ҳисобингизга кириб юборган мурожаатлар кўринади.'),`<div class="form-actions">${newRequestButton()}<button class="btn outline" data-action="track">${pageLabel('Oldingi murojaatni kuzatish','Олдинги мурожаатни кузатиш')}</button></div>`);}
function caseCards(cases){if(mobileViewport()&&state.user.role==='client')return clientMobileCaseCards(cases);if(!cases.length)return state.user.role==='client'?`<div class="panel">${clientEmptyCases()}</div>`:`<div class="panel">${empty('Hozircha murojaatlar yo‘q',pageLabel('Mijozlardan murojaat kelganda shu yerda ko‘rinadi.','Мижозлардан мурожаат келганда шу ерда кўринади.'),state.user.role==='client'?newRequestButton():'')}</div>`;return `<div class="case-cards">${cases.map(c=>`<article class="client-case" data-case-status="${esc(c.status)}"><div class="client-case-top"><span class="small-text muted">${esc(c.number)}</span>${badge(c.status)}</div><h3>${esc(category(c.category))}</h3><p>${esc(c.description||tr("Xizmat tafsilotlarini ko‘ring."))}</p>${staff()?`<dl class="case-card-metadata"><div class="record-full"><dt>${tr('Mijoz')}</dt><dd>${esc(c.name||'?')}${subscriptionSummary(c.subscription,state.script,true)}</dd></div><div><dt>${pageLabel('Mas’ul xodim','Масъул ходим')}</dt><dd>${responsibleName(c)}</dd></div><div><dt>${tr('Rejalashtirilgan muddat')}</dt><dd>${date(c.dueAt)}${overdue(c)?`<span class="pill red">${tr('Muddati o‘tgan')}</span>`:''}</dd></div></dl>${c.priority==='urgent'?`<span class="pill red">${tr('Shoshilinch')}</span>`:''}`:''}<div class="client-case-bottom"><span>${date(c.createdAt)}</span><button class="text-btn small-text" data-action="case" data-id="${c.id}">${tr("Tafsilotlar")} ${icon('arrow')}</button></div></article>`).join('')}</div>`;}
function caseTable(cases){if(mobileViewport())return caseCards(cases);if(!cases.length)return empty(pageLabel('Hozircha murojaatlar yo‘q','Ҳозирча мурожаатлар йўқ'),pageLabel('Mijozlardan murojaat kelganda shu yerda ko‘rinadi.','Мижозлардан мурожаат келганда шу ерда кўринади.'));return `<div class="table-scroll"><table><thead><tr><th>${tr("Murojaat / mijoz")}</th><th>${tr("Yo‘nalish")}</th><th>${tr("Holat")}</th><th>${pageLabel("Mas’ul xodim","Масъул ходим")}</th><th>${tr("Muddat")}</th><th></th></tr></thead><tbody>${cases.map(c=>`<tr class="clickable" data-action="case" data-id="${c.id}"><td><button class="row-link" data-action="case" data-id="${c.id}">${esc(c.number)}</button><br><small>${esc(c.name)}</small>${staff()?subscriptionSummary(c.subscription,state.script,true):''}</td><td>${esc(category(c.category))}${c.priority==='urgent'?`<br><span class="pill red" style="margin-top:6px">${tr("Shoshilinch")}</span>`:''}</td><td>${badge(c.status)}</td><td>${responsibleName(c)}</td><td>${overdue(c)?`<span class="pill red">${tr("Muddati o‘tgan")}</span><br>`:''}<small>${date(c.dueAt)}</small></td><td>${icon('arrow')}</td></tr>`).join('')}</tbody></table></div>`;}
function filteredCases(){return state.cases;}
function caseQuery(offset=0){const params=new URLSearchParams({offset:String(offset)});if(staff()){const hashParams=new URLSearchParams(location.hash.split('?')[1]||'');for(const key of ['clientId','partnerId']){const value=hashParams.get(key);if(/^\d+$/.test(value||''))params.set(key,value);}}for(const key of ['search','status','category','tab','assignee'])if(state.filters[key])params.set(key,state.filters[key]);if(state.filters.overdue)params.set('overdue','true');return `/cases?${params}`;}
function casesPage(){
 const f=state.filters,isCyr=state.script==='cyr';
 const filteredClient=staff()?new URLSearchParams(location.hash.split('?')[1]||'').get('clientId'):null;
 const filteredPartner=staff()?new URLSearchParams(location.hash.split('?')[1]||'').get('partnerId'):null;
 const partnerName=filteredPartner?state.partners.find(p=>String(p.id)===filteredPartner)?.name:'';
 const clientNotice=filteredClient?`<p class="notice">${pageLabel('Tanlangan mijoz murojaatlari','Танланган мижоз мурожаатлари')} · <a href="#cabinet/cases">${pageLabel('Barchasini ko‘rish','Барчасини кўриш')}</a></p>`:filteredPartner?`<p class="notice">${pageLabel('Hamkor bilan kelishilgan murojaatlar','Ҳамкор билан келишилган мурожаатлар')}${partnerName?`: <b>${esc(partnerName)}</b>`:''} · <a href="#cabinet/cases">${pageLabel('Barchasini ko‘rish','Барчасини кўриш')}</a></p>`:'';
 const tabsHtml=staff()?`<div class="case-tabs">
<button class="case-tab ${f.tab==='all'?'active':''}" data-action="case-tab" data-tab="all">${isCyr?'Барча мурожаатлар':'Barcha murojaatlar'}</button>
<button class="case-tab ${f.tab==='new'?'active':''}" data-action="case-tab" data-tab="new">${isCyr?'Янги мурожаатлар':'Yangi murojaatlar'}</button>
<button class="case-tab ${f.tab==='open'?'active':''}" data-action="case-tab" data-tab="open">${isCyr?'Очиқ мурожаатлар':'Ochiq murojaatlar'}</button>
<button class="case-tab ${f.tab==='overdue'?'active':''}" data-action="case-tab" data-tab="overdue">${isCyr?'Кечикаётган мурожаатлар':'Kechikayotgan murojaatlar'}</button>
<button class="case-tab ${f.tab==='completed'?'active':''}" data-action="case-tab" data-tab="completed">${isCyr?'Якунланган мурожаатлар':'Yakunlangan murojaatlar'}</button>
<button class="case-tab ${f.tab==='cancelled'?'active':''}" data-action="case-tab" data-tab="cancelled">${pageLabel('Bekor qilinganlar','Бекор қилинганлар')}</button>
</div>`:'';
 return `${pageHeading(staff()?(isCyr?'Мурожаатлар':'Murojaatlar'):(isCyr?'Мурожаатларим':'Murojaatlarim'),staff()?(isCyr?'Мурожаатни очинг → мижозга қўнғироқ қилинг → натижани белгиланг.':'Murojaatni oching → mijozga qo‘ng‘iroq qiling → natijani belgilang.'):(isCyr?'Ҳар бир мурожаатнинг ҳолати ва натижаларини кузатинг.':'Har bir murojaatning holati va natijalarini kuzating.'),!(mobileViewport()&&state.user.role==='client')?newRequestButton():'')}${clientNotice}${tabsHtml}<div class="filters"><input type="search" id="case-search" aria-label="${tr('Murojaat qidirish')}" placeholder="${isCyr?'Рақам, исм, телефон ёки калит сўз…':'Raqam, ism, telefon yoki kalit so‘z…'}" value="${esc(f.search)}"><select id="case-status" aria-label="${tr('Holat bo‘yicha filtr')}">${options(flowStatuses.map(id=>({id,name:statusNames[id]})),f.status,isCyr?'Барча ҳолатлар':'Barcha holatlar')}</select><select id="case-category" aria-label="${tr('Yo‘nalish bo‘yicha filtr')}">${options(state.config.categories,f.category,isCyr?'Барча йўналишлар':'Barcha yo‘nalishlar')}</select>${staff()?`<select id="case-assignee" aria-label="${pageLabel('Mas’ul xodim bo‘yicha','Масъул ходим бўйича')}">${options([{id:'me',name:pageLabel('Menga biriktirilgan','Менга бириктирилган')},{id:'unassigned',name:pageLabel('Mas’ul belgilanmagan','Масъул белгиланмаган')}],f.assignee||'',pageLabel('Barcha mas’ullar','Барча масъуллар'))}</select>`:''}</div><div id="case-results" ${staff()?'class="panel"':''}>${state.cases.length?(staff()?caseTable(state.cases):caseCards(state.cases)):emptyCaseResults()}</div><div id="cases-pagination">${casePagination()}</div>${state.user.role==='director'?caseCleanupPanel():''}`;
}
// Director only: remove old requests for good. Today's requests and those that used a
// subscription or package consultation always stay (the server enforces both).
const tashkentToday=()=>new Date(Date.now()+5*3600e3).toISOString().slice(0,10);
function caseCleanupPanel(){
 const today=tashkentToday();
 return `<details class="detail-section case-extra case-cleanup" id="case-cleanup"><summary>${pageLabel('Eski murojaatlarni o‘chirish','Эски мурожаатларни ўчириш')}</summary><form id="case-cleanup-form">${formError}<p class="small-text muted">${pageLabel('Tanlangan kundan oldin kelgan murojaatlar butunlay o‘chiriladi: tarixi, fayllari, qaydlari va hamkor yozuvlari bilan. Qaytarib bo‘lmaydi. Obuna yoki paket maslahati ishlatilgan murojaatlar qoladi.','Танланган кундан олдин келган мурожаатлар бутунлай ўчирилади: тарихи, файллари, қайдлари ва ҳамкор ёзувлари билан. Қайтариб бўлмайди. Обуна ёки пакет маслаҳати ишлатилган мурожаатлар қолади.')}</p>${field('before',pageLabel('Shu kundan oldin kelganlar','Шу кундан олдин келганлар'),'date',today,`required max="${today}"`)}<p class="case-cleanup-preview" id="case-cleanup-preview" aria-live="polite"></p><label class="check-label"><input type="checkbox" name="confirm" required><span>${pageLabel('Qaytarib bo‘lmasligini tushunaman','Қайтариб бўлмаслигини тушунаман')}</span></label><div class="form-actions"><button class="btn danger small" type="submit" disabled>${icon('close')} ${pageLabel('Butunlay o‘chirish','Бутунлай ўчириш')}</button></div></form></details>`;
}
// Shows how many requests the chosen date would remove before anything is deleted.
let cleanupPreviewRun=0;
async function previewCaseCleanup(){
 const form=$('#case-cleanup-form');if(!form)return;
 const out=$('#case-cleanup-preview',form),button=form.querySelector('[type="submit"]'),run=++cleanupPreviewRun;
 out.textContent=pageLabel('Hisoblanmoqda…','Ҳисобланмоқда…');button.disabled=true;
 try{
  const result=await api('/cases/cleanup?before='+encodeURIComponent(form.elements.before.value));
  if(run!==cleanupPreviewRun||!form.isConnected)return;
  out.innerHTML=(result.deletable?`<b>${pageLabel(`${result.deletable} ta murojaat o‘chiriladi.`,`${result.deletable} та мурожаат ўчирилади.`)}</b>`:pageLabel('Bu kundan oldin o‘chiriladigan murojaat yo‘q.','Бу кундан олдин ўчириладиган мурожаат йўқ.'))
   +(result.kept?` ${pageLabel(`${result.kept} tasida obuna ishlatilgan — ular qoladi.`,`${result.kept} тасида обуна ишлатилган — улар қолади.`)}`:'');
  button.disabled=!result.deletable;
 }catch(error){if(run===cleanupPreviewRun&&form.isConnected)out.textContent=error.message;}
}
function emptyCaseResults(){const f=state.filters;return state.user.role==='client'&&!f.search&&!f.status&&!f.category&&!f.overdue&&(!f.tab||f.tab==='all')?clientEmptyCases():empty(tr('Murojaat topilmadi'),tr('Qidiruv yoki filtrlarni o‘zgartiring.'));}
function casePagination(){return `<p class="small-text muted">${tr('Topilgan murojaatlar:')} ${state.cases.length}${state.casesHasMore?' +':''}</p>${state.casesHasMore?`<button class="btn outline" data-action="cases-more">${tr('Yana yuklash')} ${icon('arrow')}</button>`:''}`;}
function renderCaseResults(){const box=$('#case-results');if(!box)return;box.innerHTML=state.cases.length?(staff()?caseTable(state.cases):caseCards(state.cases)):emptyCaseResults();box.removeAttribute('aria-busy');$('#cases-pagination').innerHTML=casePagination();}
async function loadMoreCases(button){
 button.disabled=true;const version=routeVersion,generation=caseSearchGeneration;
 try{const page=await api(caseQuery(state.caseOffset));if(version!==routeVersion||generation!==caseSearchGeneration)return;
  const seen=new Set(state.cases.map(c=>c.id));state.cases.push(...(page.cases||[]).filter(c=>!seen.has(c.id)));
  state.caseOffset+=(page.cases||[]).length;state.casesHasMore=!!page.hasMore;renderCaseResults();
 }finally{if(button.isConnected)button.disabled=false;}
}
function updateCaseFilter(debounce=false){
 if(!$('#case-search'))return;
 state.filters={search:$('#case-search').value.trim(),status:$('#case-status').value,category:$('#case-category').value,overdue:$('#case-overdue')?.checked||false,tab:state.filters.tab||'all',assignee:$('#case-assignee')?.value||''};
 if(staff()){const params=new URLSearchParams(location.hash.split('?')[1]||'');if(state.filters.assignee)params.set('assignee',state.filters.assignee);else params.delete('assignee');const next='#cabinet/cases'+(params.size?'?'+params:'');if(location.hash!==next)history.replaceState({...history.state},'',next);state.caseTabRoute=location.hash;}
 clearTimeout(caseSearchTimer);const generation=++caseSearchGeneration,version=routeVersion;
 const box=$('#case-results');box.setAttribute('aria-busy','true');box.innerHTML=`<div class="loading" role="status">${tr('Qidirilmoqda…')}</div>`;$('#cases-pagination').innerHTML='';
 const search=async()=>{try{const page=await api(caseQuery(0));if(generation!==caseSearchGeneration||version!==routeVersion)return;state.cases=page.cases||[];state.caseOffset=state.cases.length;state.casesHasMore=!!page.hasMore;renderCaseResults();}catch(error){if(generation!==caseSearchGeneration||version!==routeVersion)return;box.removeAttribute('aria-busy');box.innerHTML=`<div class="error-box" role="alert">${esc(tr(error.message))}</div><button class="btn outline" data-action="cases-retry">${tr('Qayta urinib ko‘rish')}</button>`;}};
 if(debounce)caseSearchTimer=setTimeout(search,300);else search();
}
async function caseDialog(id){const version=routeVersion;modalOpen('Murojaat tafsilotlari','',`<div class="loading">${tr("Ma’lumotlar yuklanmoqda…")}</div>`);const loadingBody=modal.querySelector('.modal-body');const jobs=[api(`/cases/${id}`)];if(staff())jobs.push(api('/partners'),api('/team'),api('/auth/options'));try{const [data,partners,team,authOptions]=await Promise.all(jobs);if(version!==routeVersion||!modal.open||!loadingBody?.isConnected)return;if(partners)state.partners=partners.partners;if(team)state.team=team.users;if(authOptions)state.authOptions=authOptions;renderCaseDialog(data.case);}catch(e){if(version!==routeVersion||!modal.open||!loadingBody?.isConnected)return;loadingBody.innerHTML=`<div class="error-box">${esc(e.message)}</div>`;}}
function partnerCallList(c){
 const arranged=new Set(arrangedServices(c).map(s=>String(s.partnerId)));
 const active=state.partners.filter(p=>p.contractStatus==='active'&&!arranged.has(String(p.id)));
 const matches=active.filter(p=>p.category===c.category).slice(0,4);
 const list=matches.length?`<ul class="partner-call-list">${matches.map(p=>`<li><span class="partner-call-who">${partnerAvatar(p)}<span><b>${esc(p.name)}</b><small>${esc([p.region,p.hours].filter(Boolean).join(' · '))}</small>${p.about?`<small class="partner-about">${esc(p.about)}</small>`:''}</span></span><span class="partner-call-actions"><a class="btn outline small" href="tel:${esc(p.phone)}">${icon('phone')} ${esc(p.phone)}</a><button class="btn small" data-action="case-partner" data-id="${c.id}" data-partner="${esc(p.id)}">${icon('check')} ${pageLabel('Kelishdim','Келишдим')}</button></span></li>`).join('')}</ul>`:'';
 // Partners from other categories or beyond the first four are picked from a list.
 const others=active.filter(p=>!matches.includes(p));
 const picker=others.length?`<div class="partner-picker"><select aria-label="${pageLabel('Boshqa hamkor','Бошқа ҳамкор')}">${options(others.map(p=>({id:p.id,name:`${p.name} · ${category(p.category)}`})),'',pageLabel('Boshqa hamkor bilan kelishdingizmi?','Бошқа ҳамкор билан келишдингизми?'))}</select><button class="btn outline small" data-action="case-partner-pick" data-id="${c.id}">${pageLabel('Belgilash','Белгилаш')}</button></div>`:'';
 return `${arrangedPartners(c,true)}${list}${picker}<a class="text-btn small-text" href="#cabinet/partners">${matches.length?pageLabel('Barcha hamkorlar','Барча ҳамкорлар'):pageLabel('Hamkorlar ro‘yxatini ochish','Ҳамкорлар рўйхатини очиш')} ${icon('arrow')}</a>`;
}
// Partner photo when one was added, otherwise the briefcase icon.
function partnerAvatar(p,cls=''){return `<span class="partner-avatar ${cls}">${p.photoUrl?`<img src="${esc(p.photoUrl)}" alt="" loading="lazy">`:icon('briefcase')}</span>`;}
// The partners a coordinator arranged by phone (older partner services count too).
function arrangedServices(c){return (c.services||[]).filter(s=>s.status!=='cancelled');}
function arrangedPartners(c,editable){
 const list=arrangedServices(c);
 if(!list.length)return '';
 return `<div class="arranged-partners"><p class="small-text"><b>${pageLabel('Kelishilgan hamkor','Келишилган ҳамкор')}</b></p><ul>${list.map(s=>`<li><span>${icon('check')} <b>${esc(s.partnerName||s.title||pageLabel('Hamkor ko‘rsatilmagan','Ҳамкор кўрсатилмаган'))}</b>${s.partnerPhone?` <a href="tel:${esc(s.partnerPhone)}" class="tel-link">${esc(s.partnerPhone)}</a>`:''}</span>${editable?`<button class="text-btn small-text" data-action="case-partner-remove" data-id="${c.id}" data-service="${esc(s.id)}">${pageLabel('Olib tashlash','Олиб ташлаш')}</button>`:''}</li>`).join('')}</ul></div>`;
}
function arrangedSection(c){
 const list=arrangedPartners(c,false);
 return list?`<section class="detail-section">${list}</section>`:'';
}
// The status follows the coordinator's buttons: «Gaplashdim» → specialist search,
// «Kelishdim» → client and specialist connected, «Bajarildi» → closed.
function coordinatorActions(c){
 const called=c.status!=='received',arranged=arrangedServices(c).length>0;
 const step=(done,title,body)=>`<li class="${done?'done':''}"><strong>${done?icon('check')+' ':''}${title}</strong>${body}</li>`;
 return `<section class="detail-section coordinator-flow"><h3>${pageLabel('Ish tartibi','Иш тартиби')}</h3><p class="flow-status">${pageLabel('Holat','Ҳолат')}: ${badge(c.status)}<small>${pageLabel('Tugmalarni bosganingizda o‘zi o‘zgaradi. Mijoz ham shu holatni ko‘radi.','Тугмаларни босганингизда ўзи ўзгаради. Мижоз ҳам шу ҳолатни кўради.')}</small></p><ol>`
  +step(called,pageLabel('Mijozga qo‘ng‘iroq qiling','Мижозга қўнғироқ қилинг'),`<div class="form-actions">${c.phone?`<a class="btn small" href="tel:${esc(c.phone)}">${icon('phone')} ${esc(c.phone)}</a>`:''}${called?`<span class="pill green">${pageLabel('Gaplashilgan','Гаплашилган')}</span>`:`<button class="btn outline small" data-action="case-contact" data-id="${c.id}" data-claim="${c.coordinatorId==null?'1':'0'}">${pageLabel('Gaplashdim','Гаплашдим')}</button>`}</div>`)
  +step(arranged,pageLabel('Kerakli mutaxassis bilan kelishing','Керакли мутахассис билан келишинг'),`<p class="small-text muted">${pageLabel('Hamkorga o‘zingiz qo‘ng‘iroq qiling. Kelishgach «Kelishdim»ni bosing — hamkor murojaatda saqlanadi.','Ҳамкорга ўзингиз қўнғироқ қилинг. Келишгач «Келишдим»ни босинг — ҳамкор мурожаатда сақланади.')}</p>${partnerCallList(c)}`)
  +step(false,pageLabel('Masala hal bo‘lgach, murojaatni yoping','Масала ҳал бўлгач, мурожаатни ёпинг'),`<div class="form-actions"><button class="btn small" data-action="case-finish" data-id="${c.id}">${icon('check')} ${pageLabel('Bajarildi','Бажарилди')}</button></div>`)
  +`</ol></section>`;
}
// Internal note, responsible staff and rare settings are separate, each with its own button.
function caseUpdateForm(c){
 const isCyr=state.script==='cyr';
 const note=`<section class="detail-section case-note"><h3>${pageLabel('Ichki qayd','Ички қайд')}</h3><form id="case-note-form" data-id="${c.id}">${formError}${textareaField('note',pageLabel('Mijozga ko‘rinmaydi','Мижозга кўринмайди'),'',`required maxlength="2000" placeholder="${esc(pageLabel('Masalan: advokat bilan ertaga 10:00 ga kelishildi, narxi 200 000 so‘m','Масалан: адвокат билан эртага 10:00 га келишилди, нархи 200 000 сўм'))}"`)}<div class="form-actions"><button class="btn small" type="submit">${pageLabel('Qaydni saqlash','Қайдни сақлаш')}</button></div></form></section>`;
 const staffChoices=options(coordinatorChoices(state.team,c).map(u=>({id:u.id,name:`${u.name||pageLabel("Avval biriktirilgan xodim","Аввал бириктирилган ходим")} · ${u.previous?pageLabel("Avval biriktirilgan","Аввал бириктирилган"):tr(roleNames[u.role])}`})),c.coordinatorId,isCyr?'Бириктирилмаган':tr("Biriktirilmagan"));
 const owner=`<section class="detail-section case-owner"><h3>${pageLabel('Mas’ul xodim','Масъул ходим')}</h3><p>${c.coordinatorId?`<b>${responsibleName(c)}</b>`:pageLabel('Hali hech kim olmagan. «Gaplashdim» yoki «Kelishdim»ni bosgan xodim o‘zi mas’ul bo‘ladi.','Ҳали ҳеч ким олмаган. «Гаплашдим» ёки «Келишдим»ни босган ходим ўзи масъул бўлади.')}</p><details class="case-extra"><summary>${pageLabel('Boshqa xodimga o‘tkazish','Бошқа ходимга ўтказиш')}</summary><form id="case-assign-form" data-id="${c.id}">${formError}${selectField('coordinatorId',pageLabel('Mas’ul xodim','Масъул ходим'),staffChoices)}<div class="form-actions"><button class="btn outline small" type="submit">${pageLabel('O‘tkazish','Ўтказиш')}</button></div></form></details></section>`;
 const settings=`<details class="detail-section case-extra case-settings"><summary>${pageLabel('Qo‘shimcha sozlamalar','Қўшимча созламалар')}</summary><form id="case-update-form" data-id="${c.id}" data-original-due-at="${esc(c.dueAt||'')}">${formError}<div class="form-grid">${selectField('priority',isCyr?'Муҳимлик':'Muhimlik',options([{id:'normal',name:isCyr?'Оддий':'Oddiy'},{id:'urgent',name:isCyr?'Шошилинч':'Shoshilinch'}],c.priority))}${field('dueAt',isCyr?'Бажариш муддати':'Bajarish muddati','datetime-local',c.dueAt?toLocalInput(c.dueAt):'')}${state.authOptions?.clarificationEnabled?selectField('category',tr('Xizmat yo‘nalishi'),options(state.config.categories,c.category))+selectField('region',tr('Hudud'),options(state.config.regions,c.region))+field('preferredTime',tr('Qulay vaqt'),'text',c.preferredTime||'Istalgan vaqt','required maxlength="150"'):''}</div><div class="form-actions"><button class="btn small" type="submit">${isCyr?'Сақлаш':'Saqlash'}</button></div></form><form id="case-cancel-form" class="case-cancel" data-id="${c.id}"><h4>${pageLabel('Murojaatni bekor qilish','Мурожаатни бекор қилиш')}</h4>${formError}${textareaField('reason',pageLabel('Bekor qilish sababi','Бекор қилиш сабаби'),'','required maxlength="2000"')}<div class="form-actions"><button class="btn outline small" type="submit">${pageLabel('Bekor qilish','Бекор қилиш')}</button></div></form></details>`;
 return note+owner+settings;
}
// Director only: delete one request for good, e.g. a test or duplicate request.
function caseDeleteSection(c){
 const label=c.number||String(c.id);
 return `<details class="detail-section case-extra case-delete"><summary>${pageLabel('Murojaatni o‘chirish','Мурожаатни ўчириш')}</summary><form id="case-delete-form" data-id="${c.id}">${formError}<p class="small-text muted">${pageLabel('Murojaat butunlay o‘chiriladi: tarixi, fayllari, qaydlari va hamkor yozuvlari bilan. Qaytarib bo‘lmaydi, mijoz ham uni boshqa ko‘rmaydi.','Мурожаат бутунлай ўчирилади: тарихи, файллари, қайдлари ва ҳамкор ёзувлари билан. Қайтариб бўлмайди, мижоз ҳам уни бошқа кўрмайди.')}</p>${field('confirmNumber',pageLabel(`Tasdiqlash uchun raqamni yozing: ${label}`,`Тасдиқлаш учун рақамни ёзинг: ${label}`),'text','',`required autocomplete="off" placeholder="${esc(label)}"`)}<div class="form-actions"><button class="btn danger small" type="submit">${icon('close')} ${pageLabel('Butunlay o‘chirish','Бутунлай ўчириш')}</button></div></form></details>`;
}
function renderCaseDialog(c){
 const isStaff=staff(),inactive=terminal(c),isCyr=state.script==='cyr';let html='';
 if(!isStaff){html=caseReadOnly(c,c.trackingToken);if(c.trackingToken)html+=`<section class="detail-section"><h3>${tr("Maxfiy kuzatish kaliti")}</h3><div class="token-box"><code>${esc(c.trackingToken)}</code><button class="btn outline small" data-action="copy" data-text="${esc(c.trackingToken)}">${icon('copy')} Nusxalash</button></div></section>`;}
 else{
  html=`<div class="detail-heading"><h3>${esc(c.number)}</h3>${badge(c.status)}</div><dl class="detail-grid"><div><dt>${pageLabel('Mijoz','Мижоз')}</dt><dd>${esc(c.name||'Mijoz')}</dd></div><div><dt>${pageLabel('Telefon','Телефон')}</dt><dd>${c.phone?`<a href="tel:${esc(c.phone)}" class="tel-link">${esc(c.phone)}</a>`:tr('Ko‘rsatilmagan')}</dd></div><div><dt>${pageLabel('Kerakli xizmat','Керакли хизмат')}</dt><dd>${esc(category(c.category))}</dd></div></dl>${subscriptionSummary(c.subscription,state.script)}<h3 class="case-description-title">${pageLabel('Mijozning muammosi','Мижознинг муаммоси')}</h3><div class="description">${esc(c.description||pageLabel('Mijoz bilan aniqlashtiriladi.','Мижоз билан аниқлаштирилади.'))}</div><details class="case-extra"><summary>${pageLabel('Qo‘shimcha ma’lumotlar','Қўшимча маълумотлар')}</summary><dl class="detail-grid"><div><dt>${pageLabel('Hudud','Ҳудуд')}</dt><dd>${esc(c.region||tr('Ko‘rsatilmagan'))}</dd></div><div><dt>${pageLabel('Qulay vaqt','Қулай вақт')}</dt><dd>${esc(c.preferredTime?tr(c.preferredTime):tr('Kelishiladi'))}</dd></div><div><dt>${pageLabel('Kelgan sana','Келган сана')}</dt><dd>${date(c.createdAt,true)}</dd></div><div><dt>${pageLabel('Mas’ul xodim','Масъул ходим')}</dt><dd>${responsibleName(c)}</dd></div>${c.dueAt?`<div><dt>${pageLabel('Bajarish muddati','Бажариш муддати')}</dt><dd>${date(c.dueAt,true)}</dd></div>`:''}${(c.history||[]).some(h=>h.kind==='source')?`<div><dt>${pageLabel('Qayerdan keldi','Қаердан келди')}</dt><dd>${esc(String(c.history.find(h=>h.kind==='source').message).replace(/^Manba: /,''))}</dd></div>`:''}</dl>${c.familyPackage?`<div class="notice">${pageLabel('Oila paketi','Оила пакети')}: ${esc(packageName(c.familyPackage.tier))} · ${esc(c.familyPackage.remaining)} ${pageLabel('ta murojaat qoldi','та мурожаат қолди')}</div>`:''}</details>`;
  if(!inactive)html+=coordinatorActions(c)+caseUpdateForm(c);
  else html+=`<div class="notice">${c.status==='completed'?`${pageLabel('Ish bajarildi. Murojaat va mijoz ma’lumotlari saqlanadi.','Иш бажарилди. Мурожаат ва мижоз маълумотлари сақланади.')} <a href="#cabinet/cases?tab=completed">${pageLabel('Yakunlangan murojaatlar','Якунланган мурожаатлар')}</a><br>`:''}${isCyr?'Мурожаат ёпилган. Унинг ҳолатини ўзгартириб бўлмайди.':'Murojaat yopilgan. Uning holatini o‘zgartirish mumkin emas.'}</div>`;
  if(inactive)html+=arrangedSection(c);
  if(c.feedback)html+=`<section class="detail-section"><h3>${pageLabel('Mijoz bahosi','Мижоз баҳоси')}</h3><p>${esc(c.feedback.rating)} / 5</p><p>${esc(c.feedback.comment||'')}</p></section>`;
  html+=`<details class="detail-section case-extra"><summary>${isCyr?'Жараён ва ички қайдлар':'Jarayon va ichki qaydlar'}</summary>${timeline(c)}</details>`;
  if(state.user.role==='director')html+=caseDeleteSection(c);
 }
 if(c.attachments?.length&&isStaff)html+=`<details class="detail-section case-extra"><summary>${pageLabel('Fayllar','Файллар')} · ${c.attachments.length}</summary><div class="file-list">${c.attachments.map(f=>attachmentButton(f)).join('')}</div></details>`;
 modalOpen(isCyr?'Мурожаат тафсилотлари':'Murojaat tafsilotlari',isStaff?pageLabel('Mijozga qo‘ng‘iroq qiling va natijani belgilang.','Мижозга қўнғироқ қилинг ва натижани белгиланг.'):pageLabel('Murojaatingiz holati va keyingi qadam.','Мурожаатингиз ҳолати ва кейинги қадам.'),html);
}
async function refreshSavedCase(c,version,sourceHash){
 if(version!==routeVersion||!modal.open||(sourceHash!==undefined&&location.hash!==sourceHash))return;
 if(isMobileFormRoute()){
  if(location.hash.split('?')[0]!=='#cabinet/case')return;
  renderCaseDialog(c);finishPage();return;
 }
 const hash=location.hash,pending=renderRoute(),renderedVersion=routeVersion;
 await pending;
 if(routeVersion===renderedVersion&&location.hash===hash&&state.user)renderCaseDialog(c);
}
function toLocalInput(d){const dt=new Date(d);return new Date(dt.getTime()-dt.getTimezoneOffset()*60000).toISOString().slice(0,16);}
function partnersPage(){
 return `${pageHeading(pageLabel('Hamkorlar','Ҳамкорлар'),pageLabel('Koordinator murojaat bo‘yicha qo‘ng‘iroq qiladigan mutaxassis va tashkilotlar.','Координатор мурожаат бўйича қўнғироқ қиладиган мутахассис ва ташкилотлар.'),`<button class="btn" data-action="partner-new">${icon('plus')} ${pageLabel('Hamkor qo‘shish','Ҳамкор қўшиш')}</button>`)}<div class="filters"><input type="search" id="partner-search" placeholder="${pageLabel('Nomi, telefon yoki hudud','Номи, телефон ёки ҳудуд')}" aria-label="${pageLabel('Hamkor qidirish','Ҳамкор қидириш')}"><select id="partner-category" aria-label="${pageLabel('Hamkor yo‘nalishi','Ҳамкор йўналиши')}">${options(state.config.categories,'',pageLabel('Barcha yo‘nalishlar','Барча йўналишлар'))}</select><select id="partner-status" aria-label="${pageLabel('Shartnoma holati','Шартнома ҳолати')}">${options([{id:'active',name:pageLabel('Amalda','Амалда')},{id:'pending',name:pageLabel('Kutilmoqda','Кутилмоқда')},{id:'expired',name:pageLabel('Muddati tugagan','Муддати тугаган')}],'',pageLabel('Barcha shartnomalar','Барча шартномалар'))}</select></div><div class="panel" id="partner-results">${partnersTable(state.partners)}</div>`;
}
function updatePartnerFilter(){
 const q=$('#partner-search')?.value.toLowerCase().trim()||'',cat=$('#partner-category')?.value||'',status=$('#partner-status')?.value||'';
 const box=$('#partner-results');if(box)box.innerHTML=partnersTable(filterPartners(state.partners,{search:q,category:cat,status}));
}

function partnersTable(partners){const isCyr=state.script==='cyr';if(mobileViewport()&&partners.length)return `<div class="mobile-record-list">${partners.map(p=>`<article class="mobile-record partner-record"><header>${partnerAvatar(p,'record-icon')}<div><h2>${esc(p.name)}</h2><p>${esc(category(p.category))}</p></div><span class="pill ${p.contractStatus==='active'?'green':'amber'}">${tr({active:'Amalda',pending:'Kutilmoqda',expired:'Muddati tugagan'}[p.contractStatus]||'Kutilmoqda')}</span></header><dl><div><dt>${tr('Hudud')}</dt><dd>${esc(p.region)}</dd></div><div><dt>${tr('Ish vaqti')}</dt><dd>${esc(p.hours)}</dd></div><div class="record-full"><dt>${tr('Manzil')}</dt><dd>${esc(p.address)}</dd></div>${p.about?`<div class="record-full"><dt>${pageLabel('Umumiy ma’lumot','Умумий маълумот')}</dt><dd class="partner-about">${esc(p.about)}</dd></div>`:''}<div><dt>${tr('Boshlang‘ich narx · so‘m')}</dt><dd>${money(p.price)}</dd></div></dl><a href="tel:${esc(p.phone)}" class="record-contact">${icon('phone')} ${esc(p.phone)}</a><div class="record-actions">${partnerCasesLink(p)}${editButton("partner-edit",p.id)}</div></article>`).join('')}</div>`;return partners.length?`<div class="table-scroll"><table><thead><tr><th>${isCyr?'Ҳамкор':'Hamkor'}</th><th>${isCyr?'Йўналиш / ҳудуд':'Yo‘nalish / hudud'}</th><th>${isCyr?'Алоқа':'Aloqa'}</th><th>${isCyr?'Хизмат шартлари':'Xizmat shartlari'}</th><th>${isCyr?'Шартнома':'Shartnoma'}</th></tr></thead><tbody>${partners.map(p=>`<tr><td><div class="partner-cell">${partnerAvatar(p)}<div><strong>${esc(p.name)}</strong><small>${esc(p.address)}</small>${p.about?`<small class="partner-about">${esc(p.about)}</small>`:''}</div></div></td><td>${esc(category(p.category))}<br><small>${esc(p.region)}</small></td><td><a href="tel:${esc(p.phone)}" class="tel-link">${esc(p.phone)}</a><br><small>${esc(p.hours)}</small></td><td>${money(p.price)}</td><td><span class="pill ${p.contractStatus==='active'?'green':'amber'}">${esc(tr({active:'Amalda',pending:'Kutilmoqda',expired:'Muddati tugagan'}[p.contractStatus]))}</span> ${partnerCasesLink(p)} ${editButton('partner-edit',p.id)}</td></tr>`).join('')}</tbody></table></div>`:empty(isCyr?'Ҳамкор топилмади':'Hamkor topilmadi',isCyr?'Янги ҳамкор қўшинг ёки филтрларни ўзгартиринг.':'Yangi hamkor qo‘shing yoki filtrlarni o‘zgartiring.');}
// How many requests coordinators arranged with this partner; opens those requests.
function partnerCasesLink(p){return `<a class="btn outline small" href="#cabinet/cases?partnerId=${encodeURIComponent(p.id)}">${pageLabel('Murojaatlar','Мурожаатлар')} · ${esc(p.caseCount??0)}</a>`;}
function editButton(action,id){return `<button class="btn outline small" data-action="${action}" data-id="${esc(id)}">${tr('Tahrirlash')}</button>`;}
async function finishAdminSave(form,target){
 if(!form.isConnected)return;
 modal.close();modal.innerHTML='';document.body.classList.remove('mobile-page-open','route-loading');
 if(isMobileFormRoute()){const from=history.state?.zarFrom;history.replaceState({...history.state,zarEntry:true,zarFrom:from===`#${target}`?null:from},'',`#${target}`);}
 await renderRoute();
}
async function profileEditDialog(id){
 const version=routeVersion;
 const {user}=await api(`/users/${id}/profile`);if(version!==routeVersion)return;
 modalOpen(tr('Profilni tahrirlash'),tr(roleNames[user.role]),`<form id="profile-edit-form" data-id="${user.id}" data-return="cabinet/${user.role==='client'?'clients':'team'}">${formError}<div class="form-grid">${field('name','Ism va familiya','text',user.name,'required maxlength="100"',true)}${field('phone','Telefon','tel',user.phone,'required')}${field('login','Login','text',user.login,'required minlength="3" maxlength="100"')}</div><div class="form-actions"><button type="submit" class="btn">${tr('Saqlash')}</button></div></form>`);
}
// Photo picker for the partner form. The hidden field sends 'keep', 'remove' or the new
// photo, which the browser shrinks to a small JPEG before saving.
function partnerPhotoField(partner){
 return `<div class="field full partner-photo-field"><span class="field-label">${pageLabel('Rasm','Расм')}</span><div class="partner-photo-edit"><span class="partner-avatar large" id="partner-photo-preview">${partner?.photoUrl?`<img src="${esc(partner.photoUrl)}" alt="">`:icon('user')}</span><div class="partner-photo-actions"><label class="btn outline small" for="partner-photo-file">${icon('plus')} ${pageLabel('Rasm tanlash','Расм танлаш')}</label><input type="file" id="partner-photo-file" accept="image/*" hidden><button type="button" class="text-btn small-text" data-action="partner-photo-remove"${partner?.photoUrl?'':' hidden'}>${pageLabel('Rasmni olib tashlash','Расмни олиб ташлаш')}</button><small class="muted">${pageLabel('Yuz yoki logotip aniq ko‘rinsin. Sayt rasmni o‘zi kichraytiradi.','Юз ёки логотип аниқ кўринсин. Сайт расмни ўзи кичрайтиради.')}</small></div></div><input type="hidden" name="photo" value="keep"></div>`;
}
async function partnerPhotoData(file){
 if(!/^image\//.test(file.type||''))throw new Error(pageLabel('Rasm faylini tanlang.','Расм файлини танланг.'));
 if(file.size>15*1024*1024)throw new Error(pageLabel('Rasm 15 MB dan katta. Kichikroq rasm tanlang.','Расм 15 МБ дан катта. Кичикроқ расм танланг.'));
 const bitmap=await createImageBitmap(file);
 const scale=Math.min(1,400/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
 const data=canvas.toDataURL('image/jpeg',0.82);
 return data.length>400000?canvas.toDataURL('image/jpeg',0.6):data;
}
async function choosePartnerPhoto(input){
 const form=input.closest('form'),file=input.files?.[0];if(!form||!file)return;
 try{
  const data=await partnerPhotoData(file);
  form.elements.photo.value=data;
  $('#partner-photo-preview',form).innerHTML=`<img src="${data}" alt="">`;
  form.querySelector('[data-action="partner-photo-remove"]')?.removeAttribute('hidden');
 }catch(error){toast(error.message||pageLabel('Rasmni ochib bo‘lmadi.','Расмни очиб бўлмади.'));}
 finally{input.value='';}
}
async function partnerDialog(id=null){const version=routeVersion;const partner=id?(await api(`/partners/${id}`)).partner:null;if(version!==routeVersion)return;modalOpen(partner?tr('Hamkorni tahrirlash'):tr('Yangi hamkor'),'Xizmat ko‘rsatuvchining aloqa ma’lumotlari va shartlarini kiriting.',`<form id="partner-form">${formError}<div class="form-grid">${partnerPhotoField(partner)}${field('name','Tashkilot yoki mutaxassis nomi','text','','required maxlength="150"',true)}${field('phone','Telefon','tel','+998','required')}${selectField('category','Xizmat yo‘nalishi',options(state.config.categories,'','Tanlang'),'required aria-describedby="partner-category-help"')}<p id="partner-category-help" class="field full small-text muted" role="status">${pageLabel('Mutaxassis qanday xizmat ko‘rsatishini tanlang.','Мутахассис қандай хизмат кўрсатишини танланг.')}</p>${selectField('region','Hudud',options(state.config.regions,'','Tanlang'),'required')}${field('hours','Ish vaqti','text','','required placeholder="Du–Sh, 09:00–18:00"')}${field('address','Manzil','text','','required maxlength="250"',true)}${textareaField('about',pageLabel('Umumiy ma’lumot','Умумий маълумот'),'',`maxlength="1000" placeholder="${esc(pageLabel('Masalan: 10 yillik tajribaga ega advokat. Oilaviy va mehnat nizolari. O‘zbek va rus tillarida.','Масалан: 10 йиллик тажрибага эга адвокат. Оилавий ва меҳнат низолари. Ўзбек ва рус тилларида.'))}"`)}${field('price','Boshlang‘ich narx · so‘m','number','','required min="0" step="1" placeholder="150000"')}${selectField('contractStatus','Shartnoma holati',options([{id:'pending',name:'Kutilmoqda'},{id:'active',name:'Amalda'},{id:'expired',name:'Muddati tugagan'}],'pending'))}</div><div class="notice">${pageLabel('Hamkor saytga kirmaydi. Koordinator murojaat bo‘yicha unga telefon orqali bog‘lanadi.','Ҳамкор сайтга кирмайди. Координатор мурожаат бўйича унга телефон орқали боғланади.')}</div><div class="form-actions"><button type="submit" class="btn">${tr("Hamkorni saqlash")}</button></div></form>`);if(partner){const form=$('#partner-form');form.dataset.id=partner.id;Object.entries(partner).forEach(([key,value])=>{const input=form.elements.namedItem(key);if(input)input.value=value??'';});$('#modal-title').textContent=tr('Hamkorni tahrirlash');syncPresentationTitle();}}
let clientLimit=50;
function clientCards(clients){
 return clients.map(c=>{const p=state.packages.find(p=>p.clientId===c.id);
 return '<article class="mobile-record client-record"><header><div><h2>'+esc(c.name)+'</h2>'+(state.user.role==='director'?editButton('client-edit',c.id):'')+'</div></header><a class="record-contact" href="tel:'+esc(c.phone)+'">'+esc(c.phone)+'</a>'+subscriptionSummary(c.subscription,state.script)+(c.subscription?.state==='active'?'':'<button class="btn small" data-action="subscription-activate" data-client="'+c.id+'">'+pageLabel('To‘lov qabul qilindi · obunani yoqish','Тўлов қабул қилинди · обунани ёқиш')+'</button>')+'<a class="btn outline small" href="#cabinet/cases?clientId='+encodeURIComponent(c.id)+'">'+pageLabel('Murojaatlar','Мурожаатлар')+' · '+esc(c.caseCount??'—')+'</a><details class="case-extra"><summary>'+pageLabel('Qo‘lda belgilangan paket','Қўлда белгиланган пакет')+'</summary>'+(p?'<p>'+esc(packageName(p.tier))+' · '+esc(p.remaining)+' / '+esc(p.limit)+' · '+date(p.expiresAt)+'</p>'+editButton('package-edit',p.id):'<button class="btn outline small" data-action="package-new" data-client="'+c.id+'">'+pageLabel('Paket belgilash','Пакет белгилаш')+'</button>')+'</details></article>';
 }).join('');
}
async function manualSubscriptionDialog(clientId){
 const version=routeVersion;
 let client=state.clients.find(c=>String(c.id)===String(clientId));
 if(!client){state.clients=(await api('/clients')).clients||[];if(version!==routeVersion)return;client=state.clients.find(c=>String(c.id)===String(clientId));}
 if(!client)throw new Error(pageLabel('Mijoz topilmadi.','Мижоз топилмади.'));
 modalOpen(pageLabel('Obunani yoqish','Обунани ёқиш'),client.name,`<div class="notice">${pageLabel('Mijoz Payme orqali emas — QR-kod yoki MChJ hisob raqamiga o‘tkazma, naqd yoki terminal orqali to‘lagan bo‘lsa, pul bank hisobiga tushganini tekshirib obunani shu yerda yoqing. Obuna bugundan boshlab 1 oy amal qiladi.','Мижоз Payme орқали эмас — QR-код ёки МЧЖ ҳисоб рақамига ўтказма, нақд ёки терминал орқали тўлаган бўлса, пул банк ҳисобига тушганини текшириб обунани шу ерда ёқинг. Обуна бугундан бошлаб 1 ой амал қилади.')}</div><form id="manual-subscription-form" data-client="${esc(client.id)}">${formError}<div class="form-grid">${selectField('tier',pageLabel('Tarif','Тариф'),options(packageTiers.map(t=>({id:t.name,name:`${t.name} · ${paymentMoney(t.monthlyPrice*100)} ${pageLabel('so‘m','сўм')}`})),'COMFORT'))}${selectField('method',pageLabel('To‘lov usuli','Тўлов усули'),options(paymentMethods.map(([id,lat,cyr])=>({id,name:pageLabel(lat,cyr)})),'bank'))}${field('reference',pageLabel('To‘lov hujjati yoki chek raqami','Тўлов ҳужжати ёки чек рақами'),'text','','required minlength="2" maxlength="100"',true)}${textareaField('members',pageLabel('Oila a’zolari · har qatorda bitta ism','Оила аъзолари · ҳар қаторда битта исм'),client.name,'required maxlength="700"')}</div><label class="check-label"><input type="checkbox" name="confirm" required><span>${pageLabel('Pul MChJ hisobiga tushganini yoki kassaga kirim qilinganini tekshirdim.','Пул МЧЖ ҳисобига тушганини ёки кассага кирим қилинганини текширдим.')}</span></label><div class="form-actions"><button type="submit" class="btn">${pageLabel('Obunani yoqish','Обунани ёқиш')}</button></div></form>`);
}
function clientResults(search='',status=''){
 const result=clientPageRecords(state.clients,{search,status,limit:clientLimit});
 return '<p class="small-text" role="status">'+pageLabel('Topildi','Топилди')+': '+result.total+'</p>'+(result.total?'<div class="mobile-record-list">'+clientCards(result.records)+'</div>':'<p id="client-no-results">'+pageLabel('Mijoz topilmadi','Мижоз топилмади')+'</p>')+(result.hasMore?'<button class="btn outline" data-action="clients-more">'+pageLabel('Yana mijozlar','Яна мижозлар')+'</button>':'');
}
function refreshClientResults(){const box=$('#client-results');if(box)box.innerHTML=clientResults($('#client-search').value,$('#client-subscription').value);}
function clientsPage(){
 clientLimit=50;const active=state.clients.filter(c=>c.subscription?.state==='active').length;
 return pageHeading(pageLabel('Mijozlar','Мижозлар'),pageLabel('Faol obunali mijozlar birinchi ko‘rsatiladi.','Фаол обунали мижозлар биринчи кўрсатилади.'))+'<div class="filters"><input id="client-search" type="search" aria-label="'+pageLabel('Mijoz qidirish','Мижоз қидириш')+'" placeholder="'+pageLabel('Ism yoki telefon','Исм ёки телефон')+'"><select id="client-subscription" aria-label="'+pageLabel('Obuna bo‘yicha filtr','Обуна бўйича фильтр')+'"><option value="">'+pageLabel('Barcha mijozlar','Барча мижозлар')+'</option><option value="active">'+pageLabel('Faol obunali','Фаол обунали')+'</option><option value="none">'+pageLabel('Faol obunasi yo‘q','Фаол обунаси йўқ')+'</option><option value="unavailable">'+pageLabel('Holati olinmagan','Ҳолати олинмаган')+'</option></select></div><p class="small-text">'+pageLabel('Faol obuna','Фаол обуна')+': '+active+' · '+pageLabel('Jami mijoz','Жами мижоз')+': '+state.clients.length+'</p><div id="client-results">'+clientResults()+'</div>';
}

function packagesPage(){
 const isClient=state.user.role==='client',subscriptions=state.paymentData?.subscriptions||[];
 const active=subscriptions.some(s=>isActiveSubscription(s));
 const selectedClient=staff()?new URLSearchParams(location.hash.split('?')[1]||'').get('clientId'):null;
 const clients=selectedClient?state.clients.filter(c=>String(c.id)===selectedClient):state.clients;
 const paymentData=selectedClient?{...state.paymentData,payments:(state.paymentData?.payments||[]).filter(p=>String(p.client_id)===selectedClient),subscriptions:subscriptions.filter(s=>String(s.client_id)===selectedClient)}:state.paymentData;
 const plans=isClient?'<section class="cabinet-family-plans"><h2>'+pageLabel('Oilangiz uchun tariflar','Оилангиз учун тарифлар')+'</h2>'+tariffComparison(packageTiers,state.script)+'<div class="package-cards">'+familyCards({purchaseDisabled:active})+'</div></section>':'';
 const onlinePlans=active?'<details class="case-extra"><summary>'+pageLabel('Tariflarni solishtirish','Тарифларни солиштириш')+'</summary>'+plans+'</details>':plans;
 const manual=state.packages.length||!isClient?'<details class="case-extra"><summary>'+pageLabel('Qo‘lda belgilangan paketlar','Қўлда белгиланган пакетлар')+'</summary>'+(!isClient?'<button class="btn outline small" data-action="package-new">'+pageLabel('Paket belgilash','Пакет белгилаш')+'</button>':'')+packageCards()+'</details>':'';
 return pageHeading(isClient?pageLabel('Obunam','Обунам'):pageLabel('Obunalar','Обуналар'),pageLabel('Amal qilish muddati va qolgan maslahatlar.','Амал қилиш муддати ва қолган маслаҳатлар.'))+
 (selectedClient?'<p><a href="#cabinet/packages">'+pageLabel('Barcha obunalar','Барча обуналар')+'</a></p>':'')+paymentReturnNotice()+paymentPanel(paymentData,state.script,staff()?clients:[],staff(),state.user.role==='director')+onlinePlans+manual;
}

function paymentReturnNotice(){
 if(state.user?.role!=='client')return '';
 const order=returnedPayment(state.paymentData,location.hash);if(!order)return '';
 const message=order.status==='paid'?(order.mode==='test'?pageLabel('Sinov to‘lovi tasdiqlandi.','Синов тўлови тасдиқланди.'):pageLabel('To‘lov tasdiqlandi. Abonementingiz faollashdi.','Тўлов тасдиқланди. Абонементингиз фаоллашди.'))
  :order.status==='cancelled'?pageLabel('To‘lov bekor qilingan. Yangi tarif tanlashingiz mumkin.','Тўлов бекор қилинган. Янги тариф танлашингиз мумкин.')
  :paymentPending(order)?pageLabel('Payme tasdig‘i kutilmoqda. Holat avtomatik tekshiriladi.','Payme тасдиғи кутилмоқда. Ҳолат автоматик текширилади.')
  :pageLabel('To‘lov muddati tugagan. Tarifni qayta tanlang.','Тўлов муддати тугаган. Тарифни қайта танланг.');
 return `<div class="notice" role="status">${esc(message)}${order.mode==='test'?` ${pageLabel('Bu sinov to‘lovi; haqiqiy xizmat faollashmaydi.','Бу синов тўлови; ҳақиқий хизмат фаоллашмайди.')}`:''}</div>`;
}
function watchPaymentReturn(version,attempt=0){
 if(state.user?.role!=='client'||attempt>=20||!paymentPending(returnedPayment(state.paymentData,location.hash)))return;
 const sourceHash=location.hash;
 paymentReturnTimer=setTimeout(async()=>{
  if(version!==routeVersion||location.hash!==sourceHash)return;
  try{
   const data=await api('/payments');
   if(version!==routeVersion||location.hash!==sourceHash||state.user?.role!=='client')return;
   state.paymentData=data;
   const main=$('#main');if(main&&!modal.open)main.innerHTML=packagesPage();
  }catch{if(version!==routeVersion||location.hash!==sourceHash)return;}
  watchPaymentReturn(version,attempt+1);
 },3000);
}
let subscriptionEligibility=null;
async function subscriptionUseDialog(id,append=false){
 if(!staff())throw new Error(tr('Ruxsat yo‘q.'));
 const selected=append?$('#subscription-use-form [name=caseId]')?.value:'';
 const version=routeVersion,previous=append&&subscriptionEligibility?.id===id?subscriptionEligibility:null;
 const result=await api(`/payments/subscriptions/${Number(id)}/eligible?offset=${previous?.offset||0}`);if(version!==routeVersion)return;
 const seen=new Set((previous?.cases||[]).map(c=>c.id));
 subscriptionEligibility={id,cases:[...(previous?.cases||[]),...result.cases.filter(c=>!seen.has(c.id))],offset:result.offset};
 const cases=subscriptionEligibility.cases;
 modalOpen(pageLabel('Maslahatni qayd etish','Маслаҳатни қайд этиш'),pageLabel('Bitta yakunlangan murojaat bir marta hisobga olinadi.','Битта якунланган мурожаат бир марта ҳисобга олинади.'),`${cases.length?`<form id="subscription-use-form" data-id="${Number(id)}">${formError}${selectField('caseId',pageLabel('Yakunlangan murojaat','Якунланган мурожаат'),options(cases.map(c=>({id:c.id,name:`${c.number} · ${category(c.category)}`})),selected||''), 'required')}<div class="form-actions"><button type="submit" class="btn">${pageLabel('Qayd etish','Қайд этиш')}</button></div></form>`:empty(pageLabel('Mos murojaat yo‘q','Мос мурожаат йўқ'),pageLabel('Hisobga olinmagan yakunlangan maslahatlar shu yerda ko‘rinadi.','Ҳисобга олинмаган якунланган маслаҳатлар шу ерда кўринади.'))}${result.hasMore?`<button class="btn outline" data-action="subscription-more" data-id="${Number(id)}">${pageLabel('Yana ko‘rsatish','Яна кўрсатиш')}</button>`:''}`);
}
async function checkoutDialog(name='COMFORT'){
 const version=routeVersion,tier=packageTiers.find(t=>t.name===name);
 if(!tier)throw new Error(pageLabel('Tarif topilmadi.','Тариф топилмади.'));
 modalOpen(pageLabel('Oila abonementi','Оила абонементи'),tier.name,`<div class="loading">${tr('Kutilmoqda…')}</div>`);
 const [options,paymentState]=await Promise.all([api('/payments/options'),state.user?.role==='client'?api('/payments').catch(()=>null):Promise.resolve(null)]);if(version!==routeVersion)return;
 const activeMatchingSubscription=paymentState?.subscriptions?.some(s=>s.mode===options.mode&&s.status==='active'&&new Date(s.expires_at)>new Date());
 const price=paymentMoney(tier.monthlyPrice*100);
 const summary=`<h2 class="checkout-tier">${tier.name}</h2><div class="package-price"><strong>${price}</strong> <span>${pageLabel('so‘m / oy','сўм / ой')}</span></div><p>${pageLabel(`${tier.familyMembers} nafargacha oila a’zosi.`,`${tier.familyMembers} нафаргача оила аъзоси.`)}</p><details class="checkout-summary" id="checkout-summary" aria-label="${pageLabel('Tarif shartlari','Тариф шартлари')}"><summary>${pageLabel('Tarifga nimalar kiradi?','Тарифга нималар киради?')}</summary><ul class="package-services">${checkoutQuotaRows(tier,state.script).map(row=>`<li data-quota="${row.id}"><span>${esc(row.title)}</span><b>${row.count?`${pageLabel('Oyiga','Ойига')} ${row.count} ${pageLabel('marta','марта')}`:pageLabel('Paketga kirmaydi','Пакетга кирмайди')}</b></li>`).join('')}</ul><p class="small-text muted">${pageLabel('Muddat: bir oy. Har oy alohida to‘lanadi. Tashqi mutaxassislar haqi alohida kelishiladi.','Муддат: бир ой. Ҳар ой алоҳида тўланади. Ташқи мутахассислар ҳақи алоҳида келишилади.')}</p></details>${tariffConditions(tier,state.script)}${paymentHelp(state.script)}`;
 const manual=(open=false)=>manualPaymentInfo({price,tier:tier.name,script:state.script,bank:siteContent.bank||{},qr:siteContent.paymentQr||{},phone:siteContent.phone,open,signedIn:Boolean(state.user)});
 if(!state.user){modalOpen(pageLabel('Obunani to‘lash','Обунани тўлаш'),pageLabel('Oila obunasi · 1 oy','Оила обунаси · 1 ой'),`${summary}<p>${pageLabel('Abonementni hisobingizga biriktirish uchun kiring yoki ro‘yxatdan o‘ting.','Абонементни ҳисобингизга бириктириш учун киринг ёки рўйхатдан ўтинг.')}</p><div class="form-actions"><a class="btn" href="${checkoutAuthLink('login',tier.name)}">${pageLabel('Hisobga kirish','Ҳисобга кириш')}</a><a class="btn outline" href="${checkoutAuthLink('register',tier.name)}">${pageLabel('Ro‘yxatdan o‘tish','Рўйхатдан ўтиш')}</a></div>${options.enabled?cardPaymentNote(state.script):''}${manual(!options.enabled)}`);return;}
 if(!options.enabled&&state.user.role==='client'&&!activeMatchingSubscription){modalOpen(pageLabel('Obunani to‘lash','Обунани тўлаш'),pageLabel('Oila obunasi · 1 oy','Оила обунаси · 1 ой'),`${summary}${manual(true)}`);return;}
 if(state.user.role==='client'&&activeMatchingSubscription){modalOpen(pageLabel('Oila abonementi','Оила абонементи'),tier.name,`${summary}<div class="notice" role="status">${pageLabel('Amaldagi obunangiz tugagach yangi tarif tanlab, to‘lov qilishingiz mumkin. Obuna muddati va holatini kabinetdagi Obunam bo‘limidan ko‘ring.','Амалдаги обунангиз тугагач янги тариф танлаб, тўлов қилишингиз мумкин. Обуна муддати ва ҳолатини кабинетдаги Обунам бўлимидан кўринг.')}</div><a class="btn outline" href="#cabinet/packages">${pageLabel('Obunamni ko‘rish','Обунани кўриш')}</a>`);return;}
 if(state.user.role!=='client'){modalOpen(pageLabel('Obunani to‘lash','Обунани тўлаш'),pageLabel('Oila obunasi · 1 oy','Оила обунаси · 1 ой'),`<div class="notice">${pageLabel('Abonement sotib olish uchun mijoz hisobidan kiring.','Абонемент сотиб олиш учун мижоз ҳисобидан киринг.')}</div>`);return;}
 modalOpen(pageLabel('Obunani to‘lash','Обунани тўлаш'),pageLabel('Oila obunasi · 1 oy','Оила обунаси · 1 ой'),`${summary}${options.mode==='test'?`<div class="notice">${pageLabel('TEST rejimi. Bu sinov to‘lovi, haqiqiy xizmat abonementi faollashmaydi.','TEST режими. Бу синов тўлови, ҳақиқий хизмат абонементи фаоллашмайди.')}</div>`:''}<form id="checkout-form" data-tier="${tier.name}">${formError}<p class="checkout-member-help">${pageLabel("Oila nomidan murojaatlarni shu hisobdan yuboring. Har qatorda bitta ism.","Оила номидан мурожаатларни шу ҳисобдан юборинг. Ҳар қаторда битта исм.")} ${tier.familyMembers} ${pageLabel("kishigacha.","кишигача.")}</p>${textareaField('members',pageLabel('Oila a’zolari','Оила аъзолари'),state.user.name,`required maxlength="${tier.familyMembers*102}"`)}<p class="checkout-terms">${pageLabel("To‘lov tasdiqlangach 1 oy amal qiladi.","Тўлов тасдиқлангач 1 ой амал қилади.")}</p><label class="check-label"><input type="checkbox" name="consent" required><span>${pageLabel('Tarif narxi, oylik limitlar va to‘lov shartlariga roziman.','Тариф нархи, ойлик лимитлар ва тўлов шартларига розиман.')}</span></label>${cardPaymentNote(state.script)}<div class="form-actions"><button type="submit" class="btn">${pageLabel('Karta bilan to‘lash','Карта билан тўлаш')} · ${price} ${pageLabel('so‘m','сўм')}</button></div></form>${manual()}`);
}
function packageCards(){if(!state.packages.length)return `<div class="panel">${empty('Hozircha oila paketi yo‘q',staff()?'Mijoz uchun mos paket va foydalanish limitini belgilang.':'Oilangiz uchun mos paket haqida koordinatorga murojaat qiling.',!staff()?`<button class="btn" data-action="request" data-package="COMFORT">${tr("Paket haqida so‘rash")}</button>`:'')}</div>`;return `<div class="package-list">${state.packages.map(p=>`<article class="owned-package"><p class="small-text muted manual-package-label">${pageLabel('Qo‘lda belgilangan paket · murojaatlar limiti','Қўлда белгиланган пакет · мурожаатлар лимити')}</p><div class="detail-heading"><h3>${esc(packageName(p.tier))}</h3><span class="pill ${p.status==='active'?'green':'red'}">${tr(({active:'Amalda',expired:'Muddati tugagan',exhausted:'Limit tugagan'})[p.status])}</span></div><p>${esc(p.clientName||state.user.name)}</p><div class="balance">${esc(p.remaining??Math.max(0,p.limit-p.used))} <small>/ ${esc(p.limit)} ${tr('murojaat qoldi')}</small></div><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100,Number(p.used)/Math.max(1,Number(p.limit))*100)}%"></div></div><p class="small-text muted" style="margin-top:12px">${esc(p.used)} ${tr('ta foydalanilgan')} · ${date(p.expiresAt)} ${tr('gacha')}</p><div class="member-tags">${p.members.map(n=>`<span>${esc(n)}</span>`).join('')}</div>${staff()?`<div class="form-actions"><button class="btn outline small" data-action="package-edit" data-id="${p.id}">${tr("O‘zgartirish")}</button><button class="btn small" data-action="package-use" data-id="${p.id}">${tr("Foydalanishni qayd etish")}</button></div>`:''}</article>`).join('')}</div>`;}
async function packageDialog(id=null,clientId=''){
 const version=routeVersion;
 const loaded=await Promise.all([api('/clients'),api('/packages')]);if(version!==routeVersion)return;state.clients=loaded[0].clients;state.packages=loaded[1].packages;
 if(version!==routeVersion)return;const p=state.packages.find(p=>String(p.id)===String(id));if(id&&!p)throw new Error(tr('Paket topilmadi.'));const exp=new Date();exp.setFullYear(exp.getFullYear()+1);
 modalOpen(p?'Oila paketini yangilash':'Oila paketini belgilash',pageLabel('Qo‘lda belgilangan paket. Murojaat limiti va muddati alohida kelishiladi; bu Payme orqali sotiladigan oylik maslahat abonementi emas. Mavjud paket bo‘lsa yangilanadi.','Қўлда белгиланган пакет. Мурожаат лимити ва муддати алоҳида келишилади; бу Payme орқали сотиладиган ойлик маслаҳат абонементи эмас. Мавжуд пакет бўлса янгиланади.'),`<form id="package-form" data-id="${p?.id||''}" data-client="${p?.clientId||''}">${formError}<div class="form-grid">${selectField('clientId','Mijoz',options(state.clients,p?.clientId||clientId,'Mijozni tanlang'),p?'required disabled':'required')}${selectField('tier','Paket',options(packageTiers.map(({name})=>name),packageName(p?.tier||'Start')))}${field('expiresAt','Amal qilish muddati','date',new Date(new Date(p?.expiresAt||exp).getTime()+5*3600000).toISOString().slice(0,10),'required')}${field('limit','Murojaatlar limiti','number',p?.limit??5,`required min="${Math.max(1,p?.used||0)}" max="1000" step="1"`)}${textareaField('members','Oila a’zolari · har biri yangi qatorda',p?.members.join('\n')||'','required maxlength="2000" placeholder="Ism va familiya"')}</div><div class="form-actions"><button type="submit" class="btn">${tr("Paketni saqlash")}</button></div></form>`);
}
let packageEligibility=null;
async function packageUseDialog(id,append=false){
 const version=routeVersion;
 const p=state.packages.find(item=>String(item.id)===String(id));
 if(!p)throw new Error(tr('Paket topilmadi.'));
 const selected=append?$('#package-use-form [name="caseId"]')?.value:'';
 const previous=append&&packageEligibility?.id===p.id?packageEligibility:null;
 const page=await api(`/cases?status=completed&clientId=${p.clientId}&offset=${previous?.offset||0}`);
 if(version!==routeVersion)return;
 const used=new Set(p.usedCaseIds||[]);for(const c of page.cases)if(c.subscription?.items?.some(s=>s.caseRecorded))used.add(c.id);
 const seen=new Set((previous?.cases||[]).map(c=>c.id));
 const eligible=[...(previous?.cases||[]),...page.cases.filter(c=>!used.has(c.id)&&!seen.has(c.id))];
 packageEligibility={id:p.id,cases:eligible,offset:(previous?.offset||0)+page.cases.length,hasMore:!!page.hasMore};
 const more=page.hasMore?`<button type="button" class="btn outline" data-action="package-eligible-more" data-id="${p.id}">${pageLabel('Yana murojaatlarni ko‘rsatish','Яна мурожаатларни кўрсатиш')}</button>`:'';
 const active=p.status==='active';
 modalOpen(tr('Paketdan foydalanishni qayd etish'),`${p.clientName} · ${packageName(p.tier)}`,`<div class="notice">${tr('Bitta yakunlangan murojaat — bitta foydalanish. Bir murojaat ikki marta hisoblanmaydi. To‘lov avtomatik olinmaydi.')}</div>${!active?`<div class="notice">${tr(p.status==='expired'?'Paket muddati tugagan.':'Paket limiti tugagan.')}</div>`:''}${eligible.length?`<form id="package-use-form" data-id="${p.id}">${formError}${selectField('caseId','Yakunlangan murojaat',options(eligible.map(c=>({id:c.id,name:`${c.number} · ${category(c.category)}`})),selected||''),'required')}<div class="form-actions"><button type="submit" class="btn" ${active?'':'disabled'}>${tr('Foydalanishni qayd etish')}</button></div></form>`:empty(pageLabel('Mos murojaat yo‘q','Мос мурожаат йўқ'),pageLabel('Hisobga olinmagan yakunlangan murojaatlar shu yerda ko‘rinadi.','Ҳисобга олинмаган якунланган мурожаатлар шу ерда кўринади.'))}${more}`);
}

function userDialog(){
 const isCyr=state.script==='cyr';
 modalOpen(isCyr?'Янги ходим ҳисобини очиш':'Yangi xodim hisobini ochish',isCyr?'Координатор ҳисобини фақат раҳбар очади.':'Koordinator hisobini faqat rahbar ochadi.',`<form id="user-create-form">${formError}<div class="form-grid">${field('name',isCyr?'Исм ва фамилия':'Ism va familiya','text','','required maxlength="100" placeholder="Sardor Aliyev"',true)}${field('phone',isCyr?'Телефон рақами':'Telefon raqami','tel','+998','required')}${field('login',isCyr?'Логин':'Login','text','','required maxlength="50" placeholder="operator_zar"')}<input type="hidden" name="role" value="operator">${field('password',isCyr?'Парол (камида 10 белги)':'Parol (kamida 10 belgi)','password','','required minlength="10" maxlength="72" placeholder="Kamida 10 ta belgi"',true)}</div><div class="form-actions"><button type="submit" class="btn">${isCyr?'Ҳисобни яратиш':'Hisobni yaratish'}</button></div></form>`);
}
function teamRecords(){
 const users=filterTeam(state.teamUsers||[],{search:$('#team-search')?.value||'',status:$('#team-status')?.value||''});
 if(!users.length)return empty(pageLabel('Xodim topilmadi','Ходим топилмади'),pageLabel('Qidiruv yoki holat filtrini o‘zgartiring.','Қидирув ёки ҳолат фильтрини ўзгартиринг.'));
 return teamGroups.map(group=>{
  const records=users.filter(u=>u.role===group.role);if(!records.length)return '';
  return `<section class="panel"><header class="panel-head"><h2>${pageLabel(group.lat,group.cyr)}</h2><span class="pill">${records.length}</span></header><div class="mobile-record-list team-account-list">${records.map(u=>{
   const security=u.role==='director'?(u.id===state.user.id?`<a class="text-btn" href="#cabinet/settings">${pageLabel('Parolni Profil bo‘limidan o‘zgartirish','Паролни Профил бўлимидан ўзгартириш')}</a>`:`<p class="record-note">${pageLabel('Parolni hisob egasi o‘zgartiradi.','Паролни ҳисоб эгаси ўзгартиради.')}</p>`):`<div class="record-actions"><button class="btn outline" data-action="staff-password" data-id="${u.id}">${tr('Parolni yangilash')}</button>${state.authOptions?.stage2Enabled&&u.id!==state.user.id?`<button class="btn outline" data-action="staff-block" data-id="${u.id}">${tr(u.blocked?'Faollashtirish':'Bloklash')}</button>`:''}</div>`;
   return `<article class="mobile-record team-record"><header><span class="record-icon">${icon('user')}</span><div><h3>${esc(u.name)}</h3><p>${tr(roleNames[u.role])}${u.id===state.user.id?` · ${pageLabel('Siz','Сиз')}`:''}</p></div><span class="pill ${u.blocked?'red':'green'}">${pageLabel(u.blocked?'Bloklangan':'Faol',u.blocked?'Блокланган':'Фаол')}</span></header><dl><div><dt>${pageLabel('Login','Логин')}</dt><dd>${esc(u.login||'—')}</dd></div></dl><a class="record-contact" href="tel:${esc(u.phone)}">${esc(u.phone)}</a>${editButton('user-edit',u.id)}${security}</article>`;
  }).join('')}</div></section>`;
 }).join('');
}
function refreshTeamResults(){const box=$('#team-results');if(box)box.innerHTML=teamRecords();}
function teamPage(){
 return pageHeading(pageLabel('Xodimlar','Ходимлар'),pageLabel('Hisoblar, kirish huquqi va parollar.','Ҳисоблар, кириш ҳуқуқи ва пароллар.'),`<button class="btn" data-action="user-new">${icon('plus')} ${pageLabel('Xodim qo‘shish','Ходим қўшиш')}</button>`)+`<div class="filters"><input id="team-search" type="search" aria-label="${pageLabel('Xodim qidirish','Ходим қидириш')}" placeholder="${pageLabel('Ism, login yoki telefon','Исм, логин ёки телефон')}"><select id="team-status" aria-label="${pageLabel('Hisob holati','Ҳисоб ҳолати')}"><option value="">${pageLabel('Barcha hisoblar','Барча ҳисоблар')}</option><option value="active">${pageLabel('Faol','Фаол')}</option><option value="blocked">${pageLabel('Bloklangan','Блокланган')}</option></select></div><div id="team-results">${teamRecords()}</div>`;
}

function notificationDeliveryNotice(){
 return '<details class="case-extra"><summary>'+pageLabel('Xabar yetkazish sozlamalari','Хабар етказиш созламалари')+'</summary><p>SMS: '+pageLabel(state.authOptions?.smsEnabled?'ulangan':'ulanmagan',state.authOptions?.smsEnabled?'уланган':'уланмаган')+' · Telegram: '+pageLabel(state.authOptions?.telegramEnabled?'ulangan':'ulanmagan',state.authOptions?.telegramEnabled?'уланган':'уланмаган')+'</p><p>'+pageLabel('Ichki qaydlar xodimlar uchun. Telegram xabarlari faqat botga bog‘langan mijozlarga yuboriladi.','Ички қайдлар ходимлар учун. Telegram хабарлари фақат ботга боғланган мижозларга юборилади.')+'</p></details>';
}
function notificationSubscriptionLink(n){return n.event==='subscription.activated'?'<a class="btn outline small" href="#cabinet/packages?clientId='+encodeURIComponent(n.clientId)+'">'+pageLabel('Obunani ko‘rish','Обунани кўриш')+'</a>':'';}

function notificationStatusLabel(n){if(n.source==='incoming')return tr(statusNames[n.status]||'Qabul qilindi');if(n.source==='internal'||n.status==='recorded')return pageLabel('Panelda qayd etildi','Панелда қайд этилди');return tr(({queued:'Navbatda',sent:'Yuborilgan',failed:'Yuborilmadi',sending:'Yuborilmoqda',pending:'Ulanish kutilmoqda'})[n.status]||'Ulanish kutilmoqda');}
function notificationStatusBadge(n){return n.source==='incoming'?badge(n.status):`<span class="pill ${n.status==='failed'?'red':n.status==='sent'?'green':'amber'}">${notificationStatusLabel(n)}</span>`;}
let notificationLimit=20,notificationCategorySelected='incoming';
const notificationCategories=[['incoming','Kelgan murojaatlar','Келган мурожаатлар'],['subscriptions','Obunalar','Обуналар'],['activity','Ishdagi o‘zgarishlar','Ишдаги ўзгаришлар'],['delivery','Mijozga yuborish','Мижозга юбориш']];
function notificationTabsMarkup(){return notificationCategories.map(([key,lat,cyr])=>`<button type="button" class="notification-tab ${notificationCategorySelected===key?'active':''}" data-action="notification-category" data-category="${key}" aria-pressed="${notificationCategorySelected===key}"><span>${pageLabel(lat,cyr)}</span><b>${state.notifications.filter(n=>notificationCategory(n)===key).length}</b></button>`).join('');}
function updateNotificationTabs(){
 const tabs=$('#notification-tabs');if(!tabs)return;
 for(const button of tabs.querySelectorAll('[data-category]')){
  const selected=button.dataset.category===notificationCategorySelected;
  button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));
  const count=button.querySelector('b'),value=String(state.notifications.filter(n=>notificationCategory(n)===button.dataset.category).length);
  if(count&&count.textContent!==value)count.textContent=value;
 }
}
function notificationRowsMarkup(){
 const result=notificationPage(state.notifications,{search:$('#notification-search')?.value||'',kind:$('#notification-kind')?.value||'',category:notificationCategorySelected,limit:notificationLimit});
 const rows=result.rows;
 if(!rows.length)return empty(pageLabel('Bu bo‘limda xabar yo‘q','Бу бўлимда хабар йўқ'),pageLabel('Faqat tanlangan bo‘limdagi yozuvlar ko‘rsatiladi. Qidiruvni ham tekshiring.','Фақат танланган бўлимдаги ёзувлар кўрсатилади. Қидирувни ҳам текширинг.'));
 const records=rows.map(n=>{
  const title=n.clientName||n.caseNumber||pageLabel('Obuna','Обуна'),copy=notificationCopy(n,state.script);
  const action=notificationSubscriptionLink(n)||(n.case_id?`<button class="btn outline small" data-action="case" data-id="${esc(n.case_id)}">${pageLabel('Murojaatni ochish','Мурожаатни очиш')}</button>`:'');
  return `<article class="mobile-record notification-record"><header><div><h2>${esc(title)}</h2><p>${n.caseNumber?`${esc(n.caseNumber)} · `:''}${date(n.createdAt,true)}</p></div>${notificationStatusBadge(n)}</header><h3>${esc(copy.title)}</h3><p class="notification-message">${esc(copy.body)}</p>${n.recipientPhone?`<a class="record-contact" href="tel:${esc(n.recipientPhone)}">${esc(n.recipientPhone)}</a>`:''}${action}</article>`;
 }).join('');
 return `<p class="small-text" role="status">${pageLabel('Topildi','Топилди')}: ${result.total}</p><div class="mobile-record-list admin-notification-list">${records}</div>${result.hasMore?`<button class="btn outline" data-action="notifications-more">${pageLabel('Yana xabarlar','Яна хабарлар')}</button>`:''}`;
}
function refreshNotificationResults(){const feed=$('#notification-feed');if(feed)feed.innerHTML=notificationRowsMarkup();}
function notificationSoundControl(){
 return `<button id="notification-sound-control" class="btn outline small" type="button" data-action="notification-sound" aria-pressed="${notificationSoundEnabled}">${icon(notificationSoundEnabled?'bell':'close')} ${pageLabel(notificationSoundEnabled?'Ovozni o‘chirish':'Ovozni yoqish',notificationSoundEnabled?'Овозни ўчириш':'Овозни ёқиш')}</button>`;
}
function notificationCategoryContent(){
 const delivery=notificationCategorySelected==='delivery';
 const help={incoming:['Bu yerga mijozlarning kelgan murojaatlari tushadi. Murojaatni ochib, mijoz bilan bog‘laning.','Бу ерга мижозларнинг келган мурожаатлари тушади. Мурожаатни очиб, мижоз билан боғланинг.'],subscriptions:['Yangi faollashgan obunalar. Mijozning obunasini shu yerdan oching.','Янги фаоллашган обуналар. Мижознинг обунасини шу ердан очинг.'],activity:['Xodimlar kiritgan o‘zgarishlar. Bular yangi murojaat emas.','Ходимлар киритган ўзгаришлар. Булар янги мурожаат эмас.'],delivery:['Mijozga SMS yoki Telegram yuborish holati. Yuborishdagi xato kelgan murojaatni bekor qilmaydi.','Мижозга SMS ёки Telegram юбориш ҳолати. Юборишдаги хато келган мурожаатни бекор қилмайди.']};
 return `<p class="notification-help">${pageLabel(...help[notificationCategorySelected])}</p>${delivery?`<label class="notification-delivery-filter">${pageLabel('Mijozga yuborish holati','Мижозга юбориш ҳолати')}<select id="notification-kind"><option value="">${pageLabel('Barchasi','Барчаси')}</option><option value="attention">${pageLabel('Kutilmoqda yoki yuborilmadi','Кутилмоқда ёки юборилмади')}</option><option value="sent">${pageLabel('Yuborilgan','Юборилган')}</option></select></label>${notificationDeliveryNotice()}`:''}`;
}
function notificationsPage(){
 notificationLimit=20;
 return `${pageHeading(pageLabel('Xabarlar','Хабарлар'),pageLabel('Avval kelgan murojaatlarni ko‘rib chiqing. Qolgan yozuvlar alohida bo‘limlarda.','Аввал келган мурожаатларни кўриб чиқинг. Қолган ёзувлар алоҳида бўлимларда.'))}<div class="form-actions">${notificationSoundControl()}<button class="btn outline small" data-action="refresh">${pageLabel('Yangilash','Янгилаш')}</button></div><nav class="notification-tabs" id="notification-tabs" aria-label="${pageLabel('Xabar bo‘limlari','Хабар бўлимлари')}">${notificationTabsMarkup()}</nav><div id="notification-category-content">${notificationCategoryContent()}</div><div class="filters"><input id="notification-search" type="search" aria-label="${pageLabel('Tanlangan bo‘limdan qidirish','Танланган бўлимдан қидириш')}" placeholder="${pageLabel('Murojaat raqami, mijoz yoki telefon','Мурожаат рақами, мижоз ёки телефон')}"></div><p class="small-text muted">${pageLabel('Har bir bo‘limda so‘nggi 100 tagacha yozuv. Sahifa ochiq turganda yangilanadi.','Ҳар бир бўлимда сўнгги 100 тагача ёзув. Саҳифа очиқ турганда янгиланади.')}</p><div id="notification-feed">${notificationRowsMarkup()}</div>`;
}

function updateNotificationBadges(){
 const count=state.notificationUnread;
 document.querySelectorAll('[data-nav-section="cabinet/notifications"],.side-nav a[href="#cabinet/notifications"]').forEach(link=>{
  let badge=link.querySelector('.notification-badge');
  if(!count){badge?.remove();return;}
  if(!badge){badge=document.createElement('span');badge.className='notification-badge';link.append(badge);}
  badge.textContent=count>99?'99+':String(count);
  badge.setAttribute('aria-label',`${count} ${pageLabel('yangi xabar','янги хабар')}`);
 });
}
function syncNotifications(rows){
 const changes=notificationChanges(rows,state.notificationKnownIds);
 state.notificationKnownIds=changes.knownIds;
 state.notifications=rows;
 if(changes.incoming.length){
  const viewing=route()==='notifications';
  if(!viewing)state.notificationUnread+=changes.incoming.length;
  playNotificationSound();
  if(!viewing)toast(pageLabel('Yangi xabar keldi. Xabarnomalar bo‘limiga o‘ting.','Янги хабар келди. Хабарномалар бўлимига ўтинг.'));
 }
 if(route()==='notifications'){
  updateNotificationTabs();
  state.notificationUnread=0;
  const feed=$('#notification-feed');if(feed)feed.innerHTML=notificationRowsMarkup();
 }
 updateNotificationBadges();
}
async function pollStaffNotifications(){
 if(notificationPollRunning||document.visibilityState==='hidden'||!staff())return;
 notificationPollRunning=true;
 try{const result=await api('/notifications');syncNotifications(result.notifications||[]);}catch{}finally{notificationPollRunning=false;}
}
document.addEventListener('click',async e=>{
 const target=e.target instanceof Element?e.target:e.target?.parentElement;
 if(!target)return;
 const selected=target.closest('[data-action="service-detail"]');
 const transfer=selected&&serviceSelection.peek(requestOwner());
 if(transfer){e.preventDefault();const query=new URLSearchParams({category:selected.dataset.category});if(transfer.packageName)query.set('package',transfer.packageName);if(transfer.special&&selected.dataset.category==='other')query.set('special','1');location.hash='request?'+query.toString();return;}
 if(target.closest('.skip-link')){e.preventDefault();const main=$('#main');if(main){main.tabIndex=-1;main.focus();main.scrollIntoView();}return;}
 const newRequestLink=target.closest('a[href^="#request"]');
 if(restartSubmittedRequestLink(newRequestLink)){e.preventDefault();return;}
 const sideLink=target.closest('.side-nav a, .sidebar-bottom a');
 if(sideLink&&window.innerWidth<=820){$('.workspace')?.classList.remove('menu-open');}
 const button=target.closest('[data-action]');if(!button)return;const action=button.dataset.action;e.preventDefault();
 try{
  const mobileActions={'subscription-use':'cabinet/subscription-use','buy-package':'checkout',request:'request','request-unknown':'request?special=1',track:'track',login:'login',register:'register',privacy:'privacy','site-menu':'menu',menu:'cabinet/menu','account-settings':'cabinet/settings',password:'cabinet/password',case:'cabinet/case','partner-edit':'cabinet/partner-edit','user-edit':'cabinet/user-edit','client-edit':'cabinet/client-edit','partner-new':'cabinet/partner-new','user-new':'cabinet/user-new','package-new':'cabinet/package-new','package-edit':'cabinet/package-edit','package-use':'cabinet/package-use','subscription-activate':'cabinet/client-subscription',recovery:'recovery','staff-password':'cabinet/staff-password','staff-block':'cabinet/staff-block','service-detail':'service'};
  if(mobileActions[action]&&(mobileViewport()||action!=='menu')){let target=mobileActions[action];const p=new URLSearchParams();if(button.dataset.id)p.set('id',button.dataset.id);if(button.dataset.category)p.set('category',button.dataset.category);if(button.dataset.package)p.set('package',button.dataset.package);if(button.dataset.client)p.set('client',button.dataset.client);const authReturn=checkoutReturn(location.hash)||requestReturn(location.hash)||callReturn(location.hash);if(['login','register'].includes(action)&&authReturn)p.set('return',authReturn);if(p.size)target+=(target.includes('?')?'&':'?')+p.toString();if(location.hash.slice(1)!==target)location.hash=target;else await renderRoute();return;}
  if(action==='subscription-more'){if(button.disabled)return;button.disabled=true;try{await subscriptionUseDialog(button.dataset.id,true);}finally{if(button.isConnected)button.disabled=false;}}
  else if(action==='payment-history'){const details=$('.payment-history-details');if(details){details.open=true;details.scrollIntoView({behavior:'smooth',block:'start'});}}
  else if(action==='page-back')mobileBack();
  else if(action==='registration-restart'){const form=$('#register-form');if(form)getRegistrationFlow().reset(form);}
  else if(action==='close'){if(button.matches('a[href^="#"]')){const target=button.hash;modalClose();location.hash=target;}else modalClose(true);}
  else if(action==='request')requestDialog(button.dataset.category||(button.dataset.package?state.config.categories.find(c=>c.id==='other')?.id:''),button.dataset.package);
  else if(action==='request-unknown')requestDialog('','',true);
  else if(action==='toggle-script'){presentationDraft=presentationDraft||captureVisibleForms();state.script=state.script==='cyr'?'lat':'cyr';try{localStorage.setItem('zar_script',state.script);}catch{}app.dataset.page='';await refreshPresentation();}
  else if(action==='notification-category'){if(!notificationCategories.some(([key])=>key===button.dataset.category))return;notificationCategorySelected=button.dataset.category;notificationLimit=20;updateNotificationTabs();$('#notification-category-content').innerHTML=notificationCategoryContent();refreshNotificationResults();}
  else if(action==='notifications-more'){notificationLimit+=20;refreshNotificationResults();}
  else if(action==='clients-more'){clientLimit+=50;refreshClientResults();}
  else if(action==='case-tab'){state.filters.tab=button.dataset.tab;$('#case-status').value='';if($('#case-overdue'))$('#case-overdue').checked=false;const params=new URLSearchParams(location.hash.split('?')[1]||'');params.set('tab',state.filters.tab);history.replaceState({...history.state},'',`#cabinet/cases?${params}`);state.caseTabRoute=location.hash;document.querySelectorAll('.case-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===state.filters.tab));updateCaseFilter();}
  else if(action==='user-new')userDialog();
  else if(action==='track')trackingDialog();
  else if(action==='track-prefill'){state.trackingPrefill={number:button.dataset.number,token:button.dataset.token};if(location.hash==='#track')await renderRoute();else location.hash='track';}
  else if(action==='notification-sound'){notificationSoundEnabled=!notificationSoundEnabled;try{localStorage.setItem('zar_notification_sound',notificationSoundEnabled?'on':'off');}catch{}if(notificationSoundEnabled){unlockNotificationSound();playNotificationSound();}button.outerHTML=notificationSoundControl();}
  else if(action==='request-service-change'){
   const form=$('#request-form',modal);if(!form)return;
   const params=new URLSearchParams(location.hash.split('?')[1]||'');
   serviceSelection.begin(requestOwner(),requestFormValues(form),{packageName:params.get('package')||'',special:params.get('special')==='1'});
   location.hash='services';
  }
  else if(action==='service-search-reset'){const input=$('#service-search');if(input){input.value='';filterServiceCatalog('');input.focus();}}
  else if(action==='login')loginDialog();
  else if(action==='register')loginDialog(true);
  else if(action==='privacy')privacyDialog();
  else if(action==='cabinet'){modalClose();if(location.hash==='#cabinet/overview')await renderRoute();else location.hash='cabinet/overview';}
  else if(action==='logout'){await api('/auth/logout',{});resetApiContext();state.user=null;resetWorkspace(state);modalClose();modal.innerHTML='';state.filters={search:'',status:'',category:'',overdue:false,tab:'all'};app.dataset.page='';location.hash='home';await renderRoute();toast('Hisobdan chiqdingiz.');}
  else if(action==='copy'){try{await navigator.clipboard.writeText(button.dataset.text);toast('Nusxalandi. Maxfiy kalitni xavfsiz saqlang.');}catch{const input=document.createElement('textarea');input.value=button.dataset.text;modal.append(input);input.select();const ok=document.execCommand('copy');input.remove();toast(ok?'Nusxalandi.':'Nusxalab bo‘lmadi. Kalitni qo‘lda belgilab nusxalang.');}}
  else if(action==='case-contact'||action==='case-finish'){
   // Closing is final, so the first tap only asks for confirmation.
   if(action==='case-finish'&&button.dataset.armed!=='1'){button.dataset.armed='1';button.textContent=pageLabel('Ha, murojaatni yopish','Ҳа, мурожаатни ёпиш');button.classList.add('confirm-armed');return;}
   button.disabled=true;const version=routeVersion,sourceHash=location.hash;
   try{const body={status:action==='case-contact'?'searching':'completed'};if(action==='case-contact'&&button.dataset.claim==='1')body.coordinatorId=state.user.id;const result=await api(`/cases/${button.dataset.id}`,body,'PATCH');await refreshSavedCase(result.case,version,sourceHash);toast(action==='case-contact'?pageLabel('Mijoz bilan gaplashilgan deb belgilandi.','Мижоз билан гаплашилган деб белгиланди.'):pageLabel('Ish yakunlandi. Yakunlangan murojaatlarda saqlanadi.','Иш якунланди. Якунланган мурожаатларда сақланади.'));}finally{if(button.isConnected)button.disabled=false;}
  }
  else if(action==='partner-photo-remove'){
   const form=button.closest('form');if(!form)return;
   form.elements.photo.value='remove';$('#partner-photo-preview',form).innerHTML=icon('user');button.hidden=true;
  }
  else if(action==='case-partner'||action==='case-partner-pick'||action==='case-partner-remove'){
   // Records which partner the coordinator arranged by phone; customers do not see it.
   const partnerId=action==='case-partner'?button.dataset.partner:action==='case-partner-pick'?button.closest('.partner-picker')?.querySelector('select')?.value:'';
   if(action!=='case-partner-remove'&&!/^\d+$/.test(partnerId||'')){toast(pageLabel('Avval hamkorni tanlang.','Аввал ҳамкорни танланг.'));return;}
   button.disabled=true;const version=routeVersion,sourceHash=location.hash;
   try{const result=action==='case-partner-remove'?await api(`/cases/${button.dataset.id}/partners/${button.dataset.service}/remove`,{}):await api(`/cases/${button.dataset.id}/partners`,{partnerId:Number(partnerId)});await refreshSavedCase(result.case,version,sourceHash);toast(action==='case-partner-remove'?pageLabel('Hamkor olib tashlandi.','Ҳамкор олиб ташланди.'):pageLabel('Kelishilgan hamkor saqlandi.','Келишилган ҳамкор сақланди.'));}finally{if(button.isConnected)button.disabled=false;}
  }
  else if(action==='case')await caseDialog(button.dataset.id);
  else if(action==='partner-new')await partnerDialog();
  else if(action==='cases-retry')updateCaseFilter();
  else if(action==='account-settings')await accountSettings();
  else if(action==='phone-verify-request')await requestPhoneVerification(button);
  else if(action==='telegram-link')await linkTelegram(button);
  else if(action==='telegram-unlink'){if(state.accountDetails?.stage2Enabled&&state.accountDetails?.telegramEnabled){button.disabled=true;try{await api('/account/telegram/unlink',{});if(button.isConnected)await accountSettings();}finally{if(button.isConnected)button.disabled=false;}}}
  else if(action==='staff-block')staffBlockDialog(button.dataset.id);
  else if(action==='password')passwordDialog();
  else if(action==='staff-password')await staffPasswordDialog(button.dataset.id);
  else if(action==='recovery-resend'){
   const form=button.closest('#recovery-confirm-form');
   if(!form||form.dataset.channel!=='telegram')return;
   const remaining=Math.ceil((Number(button.dataset.readyAt)-Date.now())/1000);
   if(remaining>0){toast(pageLabel(`Qayta yuborish uchun ${remaining} soniya kuting.`, `Қайта юбориш учун ${remaining} сония кутинг.`));return;}
   button.disabled=true;
   try{
    const result=await api('/auth/recovery/telegram/request',{login:form.dataset.login,challenge:form.dataset.challenge});
    if(!form.isConnected)return;
    button.dataset.readyAt=String(Date.now()+60000);
    toast(tr(result.message));
   }finally{if(button.isConnected)button.disabled=false;}
  }
  else if(action==='recovery')await recoveryDialog();
  else if(action==='cases-more')await loadMoreCases(button);
  else if(action==='file')await openAttachment(button);
  else if(action==='package-new')await packageDialog(null,button.dataset.client);
  else if(action==='subscription-activate')await manualSubscriptionDialog(button.dataset.client);
  else if(action==='manual-payment-cancel'){
   if(button.dataset.armed!=='1'){button.dataset.armed='1';button.textContent=pageLabel('Ha, bekor qilish','Ҳа, бекор қилиш');button.classList.add('confirm-armed');return;}
   button.disabled=true;try{await api(`/payments/manual/${button.dataset.id}/cancel`,{});toast(pageLabel('Obuna bekor qilindi.','Обуна бекор қилинди.'));await renderRoute();}finally{if(button.isConnected)button.disabled=false;}
  }
  else if(action==='package-edit')await packageDialog(button.dataset.id);
  else if(action==='package-use')await packageUseDialog(button.dataset.id);
  else if(action==='package-eligible-more'){button.disabled=true;try{await packageUseDialog(button.dataset.id,true);}finally{if(button.isConnected)button.disabled=false;}}
  else if(action==='refresh')await renderRoute();
  else if(action==='site-menu')siteMenuDialog();
  else if(action==='menu'){const open=$('.workspace').classList.toggle('menu-open');button.setAttribute('aria-expanded',String(open));}
 }catch(error){if(error.name!=='AbortError')toast(error.message);}
});
document.addEventListener('change',e=>{
 if(['case-status','case-category','case-overdue','case-assignee'].includes(e.target.id))updateCaseFilter();
 if(['partner-category','partner-status'].includes(e.target.id))updatePartnerFilter();
 if(e.target.id==='team-status')refreshTeamResults();
 if(e.target.id==='notification-kind'){notificationLimit=20;refreshNotificationResults();}
 if(e.target.form?.id==='request-form')rememberRequestDraft(e.target.form);
 if(e.target.id==='partner-photo-file')choosePartnerPhoto(e.target);
 if(e.target.name==='before'&&e.target.form?.id==='case-cleanup-form')previewCaseCleanup();
 if(e.target.name==='category'&&e.target.form?.id==='partner-form'&&$('#partner-category-help'))$('#partner-category-help').textContent=serviceCopy(e.target.value,'detail');
});
// <details> toggle events do not bubble, so this listens in the capture phase.
document.addEventListener('toggle',e=>{if(e.target.id==='case-cleanup'&&e.target.open)previewCaseCleanup();},true);
document.addEventListener('input',e=>{
 if(e.target.id==='team-search')refreshTeamResults();
 if(e.target.id==='notification-search'){notificationLimit=20;refreshNotificationResults();}
 if(e.target.id==='service-search'){filterServiceCatalog(e.target.value);return;}
 if(e.target.form?.id==='request-form')rememberRequestDraft(e.target.form);
  if(e.target.name==='category'&&e.target.form?.id==='partner-form'&&$('#partner-category-help'))$('#partner-category-help').textContent=serviceCopy(e.target.value,'detail');if(e.target.name==='category'){
    e.target.dataset.manual='true';
  }if(e.target.id==='case-search')updateCaseFilter(true);if(e.target.id==='partner-search')updatePartnerFilter();});
document.addEventListener('submit',async e=>{
 const form=e.target;if(!(form instanceof HTMLFormElement))return;e.preventDefault();if(form.dataset.saving==='true')return;form.dataset.saving='true';const submit=form.querySelector('[type="submit"]'),original=submit?.innerHTML,errorBox=$('.form-error',form);if(errorBox)errorBox.innerHTML='';if(submit){submit.disabled=true;submit.textContent=tr('Kutilmoqda…');}const data=Object.fromEntries(new FormData(form)),version=routeVersion,sourceHash=location.hash;
 try{
  if(form.id==='manual-subscription-form'){await api('/payments/manual',{clientId:Number(form.dataset.client),tier:data.tier,method:data.method,reference:data.reference.trim(),members:data.members.split('\n').map(m=>m.trim()).filter(Boolean),confirm:form.elements.confirm.checked});await finishAdminSave(form,'cabinet/clients');toast(pageLabel('Obuna yoqildi.','Обуна ёқилди.'));return;}
  if(form.id==='checkout-form'){const result=await api('/payments/orders',{tier:form.dataset.tier,members:data.members.split('\n').map(m=>m.trim()).filter(Boolean),consent:data.consent==='on'});if(form.isConnected&&version===routeVersion)location.assign(result.checkoutUrl);}
  else if(form.id==='subscription-use-form'){const item=subscriptionEligibility?.cases.find(c=>String(c.id)===data.caseId);if(!item)throw new Error(tr('Murojaat topilmadi.'));await api(`/payments/subscriptions/${Number(form.dataset.id)}/use`,{caseId:Number(data.caseId),kind:item.category==='documents'?'legal':item.category});await finishAdminSave(form,'cabinet/packages');toast(pageLabel('Maslahat qayd etildi.','Маслаҳат қайд этилди.'));}
  else if(form.id==='request-form'){data.attachments=[];data.consent=data.consent==='on';await submitRequest(form,data,version);}
  else if(form.id==='phone-verify-form'){await api('/auth/phone/verify',{challenge:form.dataset.challenge,code:data.code});if(form.isConnected&&version===routeVersion)await accountSettings();toast(tr('Telefon raqami tasdiqlandi.'));}
  else if(form.id==='staff-block-form'){if(!state.authOptions?.stage2Enabled)throw new Error(tr('Bu imkoniyat hali yoqilmagan.'));await api(`/users/${Number(form.dataset.user)}`,{blocked:form.dataset.blocked==='true',currentPassword:data.currentPassword},'PATCH');await finishAdminSave(form,'cabinet/team');toast(tr('Hisob holati yangilandi.'));}
  else if(form.id==='password-form'){
   if(data.password!==data.confirmPassword)throw new Error(tr('Yangi parollar bir xil emas.'));
   await api(form.dataset.user?`/users/${form.dataset.user}/password`:'/auth/password',{currentPassword:data.currentPassword,password:data.password});
   const own=!form.dataset.user||Number(form.dataset.user)===state.user.id;
   if(!own)await finishAdminSave(form,'cabinet/team');
   if(own){resetApiContext();state.user=null;resetWorkspace(state);state.caseOffset=0;state.casesHasMore=false;location.hash=mobileViewport()?'login':'home';await renderRoute();if(!mobileViewport())loginDialog();}toast(tr('Parol yangilandi.'));
  }
  else if(form.id==='recovery-request-form'){
   const telegramChannel=data.channel==='telegram',channel=telegramChannel?'telegram':'sms';
   const result=await api(telegramChannel?'/auth/recovery/telegram/request':'/auth/recovery/request',telegramChannel?{login:data.login}:{phone:data.login});if(!form.isConnected||version!==routeVersion)return;
   modalOpen(tr('Parolni tiklash'),tr('Tasdiqlash kodini va yangi parolni kiriting.'),`<form id="recovery-confirm-form" data-challenge="${esc(result.challenge)}" data-channel="${channel}" data-login="${esc(data.login)}">${formError}<div class="notice" role="status">${esc(pageLabel(telegramChannel?'Hisobingizga Telegram oldindan bog‘langan bo‘lsa, kod botga yuboriladi. Kod 10 daqiqa amal qiladi.':'Telefon oldindan tasdiqlangan bo‘lsa, kod SMS orqali yuboriladi. Kod 10 daqiqa amal qiladi.',telegramChannel?'Ҳисобингизга Telegram олдиндан боғланган бўлса, код ботга юборилади. Код 10 дақиқа амал қилади.':'Телефон олдиндан тасдиқланган бўлса, код SMS орқали юборилади. Код 10 дақиқа амал қилади.'))}</div>${telegramChannel&&result.url?`<p>${esc(tr(result.message))}</p><a class="btn outline" href="${esc(result.url)}" target="_blank" rel="noopener noreferrer">${tr("Telegramda raqamni tasdiqlash")}</a>`:""}${field('code',tr('Tasdiqlash kodi'),'text','','required inputmode="numeric" autocomplete="one-time-code" minlength="6" maxlength="6" pattern="[0-9]{6}"')}${field('password',tr('Yangi parol'),'password','','required minlength="10" maxlength="72" autocomplete="new-password"')}${field('confirmPassword',tr('Yangi parolni takrorlang'),'password','','required minlength="10" maxlength="72" autocomplete="new-password"')}<div class="form-actions"><button class="btn" type="submit">${tr('Parolni saqlash')}</button>${telegramChannel?`<button type="button" class="btn outline" data-action="recovery-resend" data-ready-at="${Date.now()+60000}">${pageLabel('Kodni qayta yuborish','Кодни қайта юбориш')}</button>`:''}<button type="button" class="btn outline" data-action="recovery">${pageLabel('Qayta boshlash','Қайта бошлаш')}</button></div></form>`);
  }
  else if(form.id==='recovery-confirm-form'){if(data.password!==data.confirmPassword)throw new Error(tr('Yangi parollar bir xil emas.'));await api(form.dataset.channel==='telegram'?'/auth/recovery/telegram/confirm':'/auth/recovery/confirm',{challenge:form.dataset.challenge,code:data.code,password:data.password});if(!form.isConnected||version!==routeVersion)return;resetApiContext();state.user=null;resetWorkspace(state);modalClose();if(mobileViewport())location.hash='login';else loginDialog();toast(tr('Parol yangilandi.'));}
  else if(form.id==='track-form'){state.lastTrack=null;$('#tracking-result').replaceChildren();const result=await api('/track',data);if(!form.isConnected||version!==routeVersion)return;state.lastTrack={case:result.case,token:data.token};$('#tracking-result').innerHTML=`<div class="divider"></div>${caseReadOnly(result.case,data.token)}`;}
  else if(form.id==='login-form'||form.id==='register-form'){
   const register=form.id==='register-form';
   if(register){
    data.consent=data.consent==='on';
    const auth=await api('/auth/options');if(!form.isConnected||version!==routeVersion)return;
    if(auth.registrationTelegramRequired){
     if(!form.dataset.verification||form.dataset.verificationPhone!==normalizePhone(data.phone)){
      const proof=await api('/auth/register/telegram/start',{phone:data.phone,consent:data.consent});
      if(!form.isConnected||version!==routeVersion)return;
      registrationVerification(form,{...proof,phone:normalizePhone(data.phone)});return;
     }
     data.verification=form.dataset.verification;
     if(!await getRegistrationFlow().check(form,true))return;
     if(!form.reportValidity())return;
     data.name=form.elements.name.value;data.password=form.elements.password.value;
    }
   }else if(data.login)data.login=normalizeLogin(data.login);
   const signedIn=(await api(register?'/auth/register':'/auth/login',data)).user;const destination=authDestination(sourceHash,signedIn.role);getRegistrationFlow().clear();resetApiContext();resetWorkspace(state);state.user=signedIn;modalClose();app.dataset.page='';location.hash=destination;await renderRoute();
  }
  else if(form.id==='feedback-form'){await api('/feedback',{...data,number:form.dataset.number,token:form.dataset.token,rating:Number(data.rating)});form.innerHTML=`<div class="notice">${tr("Fikringiz uchun rahmat. Bahoyingiz saqlandi.")}</div>`;toast('Baho saqlandi.');}
  else if(['case-update-form','case-note-form','case-assign-form','case-cancel-form'].includes(form.id)){
   // The separated case forms share one handler; each sends only its own fields.
   const body={};if(form.id==='case-cancel-form')body.status='cancelled';
   if('priority' in data)body.priority=data.priority;
   if('coordinatorId' in data)body.coordinatorId=data.coordinatorId?Number(data.coordinatorId):null;
   if('dueAt' in data)Object.assign(body,deadlineChanges(data.dueAt,form.dataset.originalDueAt,state.authOptions?.clarificationEnabled===true));
   if(data.category)body.category=data.category;if(data.region)body.region=data.region;if(data.preferredTime)body.preferredTime=data.preferredTime;if(data.note?.trim())body.note=data.note.trim();
   // The cancel reason is stored as the internal note, which the database requires.
   if(data.reason?.trim())body.note=data.reason.trim();
   const result=await api(`/cases/${form.dataset.id}`,body,'PATCH');await refreshSavedCase(result.case,version,sourceHash);
   toast({'case-note-form':pageLabel('Qayd saqlandi.','Қайд сақланди.'),'case-assign-form':pageLabel('Mas’ul xodim o‘zgardi.','Масъул ходим ўзгарди.'),'case-cancel-form':pageLabel('Murojaat bekor qilindi.','Мурожаат бекор қилинди.')}[form.id]||pageLabel('Murojaat yangilandi.','Мурожаат янгиланди.'));
  }
  else if(form.id==='case-delete-form'){
   const result=await api(`/cases/${form.dataset.id}/delete`,{number:data.confirmNumber});
   if(version!==routeVersion)return;
   modalClose();if(location.hash!=='#cabinet/cases')location.hash='cabinet/cases';else await renderRoute();
   toast(pageLabel(`${result.deleted} o‘chirildi.`,`${result.deleted} ўчирилди.`));
  }
  else if(form.id==='case-cleanup-form'){
   const result=await api('/cases/cleanup',{before:data.before,confirm:data.confirm==='on'});
   if(version!==routeVersion)return;
   await renderRoute();
   toast(pageLabel(`${result.deleted} ta murojaat o‘chirildi.`,`${result.deleted} та мурожаат ўчирилди.`));
  }
  else if(form.id==='partner-form'){await api(form.dataset.id?`/partners/${form.dataset.id}`:'/partners',{...data,price:Number(data.price)},form.dataset.id?'PATCH':'POST');await finishAdminSave(form,'cabinet/partners');toast(tr('Hamkor saqlandi.'));}
  else if(form.id==='profile-edit-form'){const result=await api(`/users/${form.dataset.id}/profile`,data,'PATCH');if(result.user.id===state.user.id)Object.assign(state.user,result.user);await finishAdminSave(form,form.dataset.return);toast(tr('Profil saqlandi.'));}
  else if(form.id==='package-form'){await api(form.dataset.id?`/packages/${form.dataset.id}`:'/packages',{...data,clientId:Number(form.dataset.client||data.clientId),limit:Number(data.limit),expiresAt:new Date(data.expiresAt+'T23:59:59.999+05:00').toISOString(),members:data.members.split('\n').map(m=>m.trim()).filter(Boolean)},form.dataset.id?'PATCH':'POST');await finishAdminSave(form,'cabinet/packages');toast(tr('Oila paketi saqlandi.'));}
  else if(form.id==='package-use-form'){await api(`/packages/${form.dataset.id}/use`,{caseId:Number(data.caseId)});await finishAdminSave(form,'cabinet/packages');toast('Foydalanish hisobi yangilandi.');}
  else if(form.id==='user-create-form'){
    const body={name:data.name,phone:data.phone,login:data.login,role:data.role,password:data.password};
    await api('/users',body);
    await finishAdminSave(form,'cabinet/team');
    toast(state.script==='cyr'?'Янги ходим ҳисоби яратилди!':'Yangi xodim hisobi yaratildi!');
  }
 }catch(error){if(error.name==='AbortError')return;if(form.id==='request-form'&&error.code==='subscription_required'&&errorBox?.isConnected){rememberRequestDraft(form);errorBox.innerHTML=requestAccessNotice(state.script);focusRequestGate(errorBox);return;}if(errorBox?.isConnected){errorBox.innerHTML=`<div class="error-box">${esc(tr(error.message))}</div>`;errorBox.scrollIntoView({block:'nearest'});}else toast(error.message);}finally{delete form.dataset.saving;if(submit?.isConnected){submit.disabled=false;submit.innerHTML=original;}getRegistrationFlow().sync(form);if(presentationRefreshPending)void refreshPresentation();}
});
window.addEventListener('hashchange',e=>{if(!history.state?.zarEntry)history.replaceState({zarEntry:true,zarFrom:new URL(e.oldURL).hash||'#home'},'');if(navigationReady&&renderedHash!==location.hash)renderRoute();});
window.addEventListener('focus',()=>{void checkRequestIdentity();});
window.addEventListener('zar-auth-expired',()=>{if(state.user){resetApiContext();state.user=null;resetWorkspace(state);location.hash='login';toast(pageLabel('Sessiya tugadi. Davom etish uchun qayta kiring.','Сессия тугади. Давом этиш учун қайта киринг.'));}});
matchMedia('(max-width: 820px)').addEventListener('change',()=>{if(state.config)refreshPresentation();});
// Mobile pages render in #main; no dialog promotion or DOM mutation observer is needed.
// Remember the ad that brought this visitor before any page is rendered.
captureLeadSource();
// The entry screen in index.html fades out once the first page is on screen.
function hideSplash(){
 const splash=document.getElementById('splash');
 if(!splash||splash.classList.contains('splash-done'))return;
 splash.classList.add('splash-done');
 setTimeout(()=>splash.remove(),600);
}
async function init(){
 navigationReady=false;
 try{
  state.config=await api('/config');
  const cabinetRequested=!!route();
  let authError=null;
  try{const auth=await api('/auth/me');state.user=auth.user;state.backendConfigured=auth.configured!==false;}catch(error){state.user=null;authError=error;if(error.status===503)state.backendConfigured=false;}
  navigationReady=true;
  if(authError&&cabinetRequested){toast(authError.message);throw authError;}
  else{if(state.user)app.dataset.page='';await renderRoute();hideSplash();}
 }catch(error){app.innerHTML=`<main class="public-error" id="main">${brand()}<h1 style="margin-top:30px">${tr("Hozir ulanish imkoni bo‘lmadi.")}</h1><p class="muted">${esc(tr(error.message))}</p><button class="btn" id="retry-init">${tr("Qayta urinib ko‘rish")}</button></main>`;$('#retry-init').addEventListener('click',init);hideSplash();}
}
init().then(()=>pollStaffNotifications());
window.setInterval(pollStaffNotifications,15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')pollStaffNotifications();});
window.addEventListener('focus',pollStaffNotifications);

 for(const eventName of ['input','change'])document.addEventListener(eventName,event=>{if(!['client-search','client-subscription'].includes(event.target.id))return;clientLimit=50;refreshClientResults();});
