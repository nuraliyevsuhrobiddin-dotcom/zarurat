// Voice calls from the website ("Internet orqali gaplashish"). A signed-in client rings the
// centre; a coordinator or director with call reception switched on answers in the cabinet.
// The server only passes the browsers' connection details (WebRTC offer and answer); the voice
// goes directly between the two browsers, or through the TURN relay, and is never recorded.
// The call bar is a manual popover, so it stays above pages, dialogs and the bottom navigation.
// A modal dialog makes everything outside it inert, so while one is open the bar moves into it.

const STAFF=['operator','director'];
const RECEPTION_KEY='zar_call_reception';
const CHECK_EVERY=5000;     // staff: how often the cabinet asks for ringing calls
const STATUS_EVERY=2000;    // caller: how often the browser asks whether someone picked up
const RING_LIMIT=75000;     // caller gives up a little after the server's one-minute limit
const CONNECT_LIMIT=20000;  // once answered, the voice must connect within this time
const GATHER_LIMIT=3000;    // time to collect network routes before sending the offer or answer
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const clock=seconds=>`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;

export function createWebCalls(ctx){
 const L=(lat,cyr)=>ctx.label(lat,cyr);
 const {esc,icon}=ctx;
 let session=null,incoming=null,worker=null,fallbackTimer=null;
 let audioContext=null,ringTimer=null,titleTimer=null,titleBefore='',systemNotice=null,hideTimer=null;
 const skipped=new Set();
 const supported=()=>Boolean(window.RTCPeerConnection&&navigator.mediaDevices?.getUserMedia);
 const isStaff=()=>STAFF.includes(ctx.user()?.role);
 const receptionWanted=()=>{try{return localStorage.getItem(RECEPTION_KEY)==='on';}catch{return false;}};
 const centrePhone=()=>{const raw=String(ctx.phone()||'').trim();return {raw,tel:raw.replace(/[\s()-]/g,'')};};

 async function request(path,body){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch('/api'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',signal:controller.signal,
    headers:body===undefined?{}:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
   let data={};try{data=await response.json();}catch{}
   if(!response.ok){const error=new Error(data.error||'So‘rov bajarilmadi.');error.status=response.status;throw error;}
   return data;
  }finally{clearTimeout(timer);}
 }

 // ---- Call bar -------------------------------------------------------------------------
 const bar=document.createElement('section');
 bar.className='call-bar';bar.id='call-bar';bar.setAttribute('role','region');bar.setAttribute('aria-live','polite');
 if('popover' in HTMLElement.prototype)bar.popover='manual';
 const speaker=document.createElement('audio');
 speaker.autoplay=true;speaker.setAttribute('playsinline','');speaker.hidden=true;
 document.body.append(bar,speaker);
 const popoverOpen=()=>{try{return bar.matches(':popover-open');}catch{return false;}};
 // The call page's start button rests while a call is under way.
 function markBusy(){document.querySelectorAll('.call-start').forEach(el=>{el.disabled=Boolean(session)||!supported();});}
 function show(html){
  clearTimeout(hideTimer);markBusy();
  bar.setAttribute('aria-label',L('Qo‘ng‘iroq','Қўнғироқ'));
  bar.innerHTML=html;bar.classList.add('open');
  placeBar();
  if(bar.popover&&!popoverOpen()){try{bar.showPopover();}catch{}}
 }
 function hide(){
  clearTimeout(hideTimer);markBusy();bar.classList.remove('open');bar.innerHTML='';
  if(bar.popover&&popoverOpen()){try{bar.hidePopover();}catch{}}
 }
 // Buttons outside an open modal dialog cannot be pressed, and a dialog opened later would
 // cover the bar. Keep the bar inside the open dialog (re-adding it when the dialog's content is
 // replaced); re-showing it puts it above the dialog. It returns to the page when the dialog closes.
 // The audio element stays in the page: moving a playing media element would pause it.
 const modal=document.getElementById('modal');
 const isModal=()=>{try{return Boolean(modal?.open&&modal.matches(':modal'));}catch{return Boolean(modal?.open);}};
 function placeBar(){
  const host=isModal()?modal:document.body;
  if(bar.parentNode===host)return;
  host.append(bar);
  if(bar.classList.contains('open')&&bar.popover&&!popoverOpen()){try{bar.showPopover();}catch{}}
 }
 if(modal)new MutationObserver(placeBar).observe(modal,{attributes:true,attributeFilter:['open'],childList:true});

 const button=(action,label,kind='')=>`<button type="button" class="btn small ${kind}" data-call-action="${action}">${label}</button>`;
 const phoneLink=()=>{const {raw,tel}=centrePhone();return /^\+998\d{9}$/.test(tel)?`<a class="call-phone" href="tel:${esc(tel)}">${icon('phone')} ${esc(raw)}</a>`:'';};
 function panel({tone='info',title,meta='',detail='',actions='',timer=false}){
  return `<div class="call-panel call-${tone}"><div class="call-head"><span class="call-icon">${icon(tone==='incoming'?'bell':'phone')}</span><div class="call-title"><strong>${esc(title)}</strong>${meta?`<span class="call-meta">${meta}</span>`:''}</div>${timer?'<span class="call-timer" data-call-timer>00:00</span>':''}</div>${detail?`<p class="call-detail">${detail}</p>`:''}${actions?`<div class="call-actions">${actions}</div>`:''}</div>`;
 }
 const closeButton=()=>button('close',L('Yopish','Ёпиш'),'outline');
 function progress(text,cancellable=true){
  show(panel({title:text,meta:session?.role==='staff'?esc(session.peerName||''):'',actions:cancellable?button('hangup',L('Bekor qilish','Бекор қилиш'),'outline'):''}));
 }

 // ---- Sounds and attention ---------------------------------------------------------------
 function unlockAudio(){
  const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
  try{audioContext||=new Context();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});}catch{}
 }
 document.addEventListener('pointerdown',()=>{if(audioContext||isStaff())unlockAudio();},{passive:true});
 function tones(parts,volume){
  const context=audioContext;if(!context||context.state!=='running')return;
  const now=context.currentTime;
  for(const [frequency,start,length] of parts){
   const osc=context.createOscillator(),gain=context.createGain(),at=now+start;
   osc.type='sine';osc.frequency.value=frequency;
   gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.03);
   gain.gain.setValueAtTime(volume,at+length-.05);gain.gain.exponentialRampToValueAtTime(.0001,at+length);
   osc.connect(gain);gain.connect(context.destination);osc.start(at);osc.stop(at+length+.02);
  }
 }
 const ring=()=>tones([[880,0,.28],[660,.34,.28],[880,.68,.28],[660,1.02,.28]],.14);
 const ringback=()=>tones([[425,0,1]],.05);
 function startRingback(){clearInterval(ringTimer);ringback();ringTimer=setInterval(ringback,3000);}
 function startAlerts(call){
  stopAlerts();ring();ringTimer=setInterval(ring,2500);
  titleBefore=document.title;const flash=`📞 ${L('Qo‘ng‘iroq','Қўнғироқ')} · ${call.callerName||''}`;
  titleTimer=setInterval(()=>{document.title=document.title===flash?titleBefore:flash;},1000);
  if(document.hidden&&'Notification' in window&&Notification.permission==='granted'){
   try{systemNotice=new Notification(L('Saytdan qo‘ng‘iroq','Сайтдан қўнғироқ'),{body:call.callerName||'',tag:'zar-call',requireInteraction:true});systemNotice.onclick=()=>{window.focus();systemNotice?.close();};}catch{}
  }
 }
 function stopAlerts(){
  clearInterval(ringTimer);ringTimer=null;
  if(titleTimer){clearInterval(titleTimer);titleTimer=null;if(document.title.startsWith('📞'))document.title=titleBefore;}
  try{systemNotice?.close();}catch{}systemNotice=null;
 }

 // ---- Voice connection ---------------------------------------------------------------------
 async function microphone(){
  return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
 }
 function gathered(pc){
  if(pc.iceGatheringState==='complete')return Promise.resolve();
  return new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();};
   const check=()=>{if(pc.iceGatheringState==='complete')done();};
   const timer=setTimeout(done,GATHER_LIMIT);
   pc.addEventListener('icegatheringstatechange',check);
  });
 }
 function createPeer(current,iceServers){
  const pc=new RTCPeerConnection({iceServers});current.pc=pc;
  current.stream.getTracks().forEach(track=>pc.addTrack(track,current.stream));
  pc.ontrack=event=>{speaker.srcObject=event.streams[0]||new MediaStream([event.track]);speaker.play().catch(()=>{});};
  const watch=()=>{
   if(session!==current)return;
   const state=pc.connectionState||pc.iceConnectionState;
   if(state==='connected'||state==='completed'){clearTimeout(current.lostTimer);if(current.state!=='active')connected(current);}
   else if(state==='failed')finish(current.state==='active'?'lost':'failed');
   else if(state==='disconnected'){
    clearTimeout(current.lostTimer);
    current.lostTimer=setTimeout(()=>{const now=pc.connectionState||pc.iceConnectionState;if(session===current&&now!=='connected'&&now!=='completed')finish(current.state==='active'?'lost':'failed');},8000);
   }
  };
  pc.addEventListener('connectionstatechange',watch);pc.addEventListener('iceconnectionstatechange',watch);
  return pc;
 }
 function watchChannel(current,channel){
  current.channel=channel;
  channel.onmessage=event=>{if(event.data==='bye'&&session===current)finish('remote-ended');};
  channel.onclose=()=>{if(session===current&&current.state==='active')finish('remote-ended');};
 }
 function waitForVoice(current){
  current.connectTimer=setTimeout(()=>{if(session===current&&current.state!=='active')finish('failed');},CONNECT_LIMIT);
 }
 function connected(current){
  current.state='active';current.startedAt=Date.now();clearTimeout(current.connectTimer);
  showActive(current);
  current.tick=setInterval(()=>{const el=bar.querySelector('[data-call-timer]');if(el&&session===current)el.textContent=clock(Math.round((Date.now()-current.startedAt)/1000));},1000);
 }
 function release(current){
  clearTimeout(current.connectTimer);clearTimeout(current.lostTimer);clearInterval(current.tick);
  current.stream?.getTracks().forEach(track=>track.stop());
  try{current.pc?.close();}catch{}
  speaker.srcObject=null;
  clearInterval(ringTimer);ringTimer=null;
 }
 function micMessage(error){
  if(['NotAllowedError','SecurityError'].includes(error?.name))return L('Mikrofonga ruxsat berilmadi. Manzil satridagi qulf belgisini bosib, mikrofonga ruxsat bering va qayta urinib ko‘ring.','Микрофонга рухсат берилмади. Манзил сатридаги қулф белгисини босиб, микрофонга рухсат беринг ва қайта уриниб кўринг.');
  if(['NotFoundError','OverconstrainedError'].includes(error?.name))return L('Mikrofon topilmadi. Kompyuterga mikrofon yoki naushnik ulang.','Микрофон топилмади. Компьютерга микрофон ёки наушник уланг.');
  if(error?.name==='NotReadableError')return L('Mikrofon boshqa dasturda band. O‘sha dasturni yopib, qayta urinib ko‘ring.','Микрофон бошқа дастурда банд. Ўша дастурни ёпиб, қайта уриниб кўринг.');
  if(error?.status===429)return esc(ctx.tr(error.message));
  return L('Qo‘ng‘iroqni boshlab bo‘lmadi. Birozdan keyin qayta urinib ko‘ring yoki telefon qiling.','Қўнғироқни бошлаб бўлмади. Бироздан кейин қайта уриниб кўринг ёки телефон қилинг.');
 }
 const unsupportedText=()=>L('Bu brauzer internet orqali qo‘ng‘iroqni qo‘llab-quvvatlamaydi. Chrome, Edge yoki Safari’ning yangi versiyasidan foydalaning yoki telefon qiling.','Бу браузер интернет орқали қўнғироқни қўллаб-қувватламайди. Chrome, Edge ёки Safari’нинг янги версиясидан фойдаланинг ёки телефон қилинг.');

 // ---- Client: calling the centre -------------------------------------------------------------
 async function startCall(){
  const user=ctx.user();
  if(!user){location.hash='login?return=call';return;}
  if(user.role!=='client'){ctx.toast(L('Qo‘ng‘iroqni mijoz hisobidan qilish mumkin.','Қўнғироқни мижоз ҳисобидан қилиш мумкин.'));return;}
  if(session)return;
  if(!supported()){show(panel({tone:'warn',title:L('Qo‘ng‘iroq qilib bo‘lmaydi','Қўнғироқ қилиб бўлмайди'),detail:unsupportedText(),actions:phoneLink()+closeButton()}));return;}
  unlockAudio();
  const current=session={role:'caller',state:'preparing'};
  progress(L('Mikrofonga ruxsat bering…','Микрофонга рухсат беринг…'));
  try{
   const config=await request('/calls/config');
   if(session!==current)return;
   if(!config.available){session=null;showOffline(false);return;}
   current.stream=await microphone();
   if(session!==current){current.stream.getTracks().forEach(track=>track.stop());return;}
   progress(L('Koordinatorga ulanmoqda…','Координаторга уланмоқда…'));
   const pc=createPeer(current,config.iceServers);
   watchChannel(current,pc.createDataChannel('control'));
   await pc.setLocalDescription(await pc.createOffer());
   await gathered(pc);
   if(session!==current)return;
   const started=await request('/calls',{offer:pc.localDescription.sdp});
   current.id=started.id;
   if(session!==current){request(`/calls/${started.id}/end`,{}).catch(()=>{});return;}
   if(started.state==='offline'){session=null;release(current);showOffline(true);return;}
   current.state='ringing';startRingback();
   show(panel({tone:'calling',title:L('Koordinatorga qo‘ng‘iroq qilinmoqda…','Координаторга қўнғироқ қилинмоқда…'),detail:L('Koordinator javob berishi bilan suhbat boshlanadi.','Координатор жавоб бериши билан суҳбат бошланади.'),actions:button('hangup',L('Bekor qilish','Бекор қилиш'),'danger')}));
   waitForAnswer(current);
  }catch(error){
   if(session!==current)return;
   session=null;release(current);
   if(current.id)request(`/calls/${current.id}/end`,{}).catch(()=>{});
   show(panel({tone:'warn',title:L('Qo‘ng‘iroq boshlanmadi','Қўнғироқ бошланмади'),detail:micMessage(error),actions:phoneLink()+closeButton()}));
  }
 }
 async function waitForAnswer(current){
  const deadline=Date.now()+RING_LIMIT;
  while(session===current&&['ringing','connecting'].includes(current.state)){
   await sleep(STATUS_EVERY);
   if(session!==current)return;
   let view;
   try{view=await request(`/calls/${current.id}`);}
   catch(error){if(error.status===404||Date.now()>deadline){finish('missed',true);return;}continue;}
   if(session!==current)return;
   if(view.state==='connecting'&&current.state!=='connecting'){
    current.state='connecting';current.peerName=view.coordinator||'';clearInterval(ringTimer);
    progress(L('Koordinator javob berdi. Ulanmoqda…','Координатор жавоб берди. Уланмоқда…'));
   }else if(view.state==='answered'){
    current.peerName=view.coordinator||current.peerName||'';clearInterval(ringTimer);
    try{await current.pc.setRemoteDescription({type:'answer',sdp:view.answer});}catch{finish('failed');return;}
    current.state='linking';progress(L('Ulanmoqda…','Уланмоқда…'));waitForVoice(current);return;
   }else if(['missed','declined','cancelled','ended'].includes(view.state)){finish(view.state,true);return;}
   if(Date.now()>deadline){finish('missed');return;}
  }
 }
 function showOffline(recorded){
  const phone=esc(ctx.user()?.phone||'');
  show(panel({tone:'warn',title:L('Hozir bo‘sh koordinator yo‘q','Ҳозир бўш координатор йўқ'),
   detail:recorded?L(`Koordinatorlarga xabar berdik. Ular sizga ${phone} raqamingizga qayta qo‘ng‘iroq qilishadi.`,`Координаторларга хабар бердик. Улар сизга ${phone} рақамингизга қайта қўнғироқ қилишади.`)
    :L(`So‘rov qoldirsangiz, koordinator sizga ${phone} raqamingizga o‘zi qo‘ng‘iroq qiladi.`,`Сўров қолдирсангиз, координатор сизга ${phone} рақамингизга ўзи қўнғироқ қилади.`),
   actions:(recorded?'':button('callback',L('Menga qo‘ng‘iroq qilishsin','Менга қўнғироқ қилишсин')))+phoneLink()+closeButton()}));
 }
 async function requestCallback(){
  try{await request('/calls',{});showOffline(true);}
  catch(error){show(panel({tone:'warn',title:L('So‘rov yuborilmadi','Сўров юборилмади'),detail:micMessage(error),actions:phoneLink()+closeButton()}));}
 }

 // ---- Staff: receiving calls ------------------------------------------------------------------
 function onCheck(message){
  if(!message?.ok){if([401,403].includes(message?.status))stopChecks();return;}
  if(session)return;
  const call=(message.data?.calls||[]).find(item=>!skipped.has(item.id));
  if(!call){if(incoming){incoming=null;stopAlerts();hide();}return;}
  if(incoming?.id===call.id)return;
  incoming=call;startAlerts(call);
  show(panel({tone:'incoming',title:L('Saytdan qo‘ng‘iroq','Сайтдан қўнғироқ'),
   meta:`${esc(call.callerName||'')} · <a href="tel:${esc(call.callerPhone||'')}">${esc(call.callerPhone||'')}</a>`,
   actions:button('accept',`${icon('phone')} ${L('Qabul qilish','Қабул қилиш')}`,'success')+button('decline',L('Rad etish','Рад этиш'),'danger')}));
 }
 function startChecks(){
  if(worker||fallbackTimer)return;
  if(window.Worker){
   try{worker=new Worker('/call-worker.js?v=1');worker.onmessage=event=>onCheck(event.data);worker.postMessage({type:'start',interval:CHECK_EVERY});return;}
   catch{worker=null;}
  }
  const tick=()=>request('/calls/incoming',{}).then(data=>onCheck({ok:true,status:200,data}),error=>onCheck({ok:false,status:error.status||0}));
  tick();fallbackTimer=setInterval(tick,CHECK_EVERY);
 }
 function stopChecks(){
  if(worker){worker.postMessage({type:'stop'});worker.terminate();worker=null;}
  clearInterval(fallbackTimer);fallbackTimer=null;
 }
 async function accept(){
  const call=incoming;if(!call||session)return;
  incoming=null;stopAlerts();
  if(!supported()){skipped.add(call.id);show(panel({tone:'warn',title:L('Qabul qilib bo‘lmadi','Қабул қилиб бўлмади'),detail:unsupportedText(),actions:closeButton()}));return;}
  unlockAudio();
  const current=session={role:'staff',state:'preparing',id:call.id,peerName:call.callerName||'',peerPhone:call.callerPhone||''};
  progress(L('Mikrofon tayyorlanmoqda…','Микрофон тайёрланмоқда…'),false);
  let claimed=false;
  try{
   const config=await request('/calls/config');
   current.stream=await microphone();
   if(session!==current){current.stream.getTracks().forEach(track=>track.stop());return;}
   const claim=await request(`/calls/${call.id}/accept`,{});claimed=true;
   if(session!==current)return;
   current.state='connecting';progress(L('Ulanmoqda…','Уланмоқда…'));
   const pc=createPeer(current,config.iceServers);
   pc.ondatachannel=event=>watchChannel(current,event.channel);
   await pc.setRemoteDescription({type:'offer',sdp:claim.offer});
   await pc.setLocalDescription(await pc.createAnswer());
   await gathered(pc);
   if(session!==current)return;
   await request(`/calls/${call.id}/answer`,{answer:pc.localDescription.sdp});
   if(session!==current)return;
   current.state='linking';waitForVoice(current);
  }catch(error){
   skipped.add(call.id);
   if(session!==current)return;
   session=null;release(current);
   if(claimed)request(`/calls/${call.id}/end`,{failed:true}).catch(()=>{});
   const taken=error?.status===409;
   show(panel({tone:'warn',title:taken?L('Qo‘ng‘iroqqa boshqa koordinator javob berdi','Қўнғироққа бошқа координатор жавоб берди'):L('Qabul qilib bo‘lmadi','Қабул қилиб бўлмади'),
    detail:taken?'':`${micMessage(error)} ${L('Mijozga telefon qiling:','Мижозга телефон қилинг:')} <a href="tel:${esc(current.peerPhone)}">${esc(current.peerPhone)}</a>`,actions:closeButton()}));
   if(taken)hideTimer=setTimeout(hide,4000);
  }
 }
 function decline(){
  const call=incoming;if(!call)return;
  incoming=null;stopAlerts();hide();skipped.add(call.id);
  request(`/calls/${call.id}/end`,{}).catch(()=>{}).finally(()=>ctx.refresh());
 }

 // ---- Both sides: talking and hanging up ------------------------------------------------------
 function showActive(current){
  const caller=current.role==='caller';
  show(panel({tone:'active',timer:true,
   title:caller?L('Koordinator bilan suhbat','Координатор билан суҳбат'):current.peerName||L('Mijoz','Мижоз'),
   meta:caller?esc(current.peerName||''):`<a href="tel:${esc(current.peerPhone)}">${esc(current.peerPhone)}</a>`,
   actions:button('mute',current.muted?L('Ovozni yoqish','Овозни ёқиш'):L('Ovozni o‘chirish','Овозни ўчириш'),'outline')+button('hangup',L('Tugatish','Тугатиш'),'danger')}));
  const el=bar.querySelector('[data-call-timer]');if(el&&current.startedAt)el.textContent=clock(Math.round((Date.now()-current.startedAt)/1000));
 }
 function toggleMute(){
  const current=session;if(!current?.stream)return;
  current.muted=!current.muted;current.stream.getAudioTracks().forEach(track=>{track.enabled=!current.muted;});
  if(current.state==='active')showActive(current);
 }
 // reason: hangup, remote-ended, failed, lost, signed-out, or a final state the server reported.
 function finish(reason,fromServer=false){
  const current=session;if(!current)return;
  session=null;
  const seconds=current.startedAt?Math.round((Date.now()-current.startedAt)/1000):0;
  try{if(current.channel?.readyState==='open')current.channel.send('bye');}catch{}
  const ended=current.id&&!fromServer?request(`/calls/${current.id}/end`,{failed:reason==='failed'}).catch(()=>{}):Promise.resolve();
  release(current);
  const caller=current.role==='caller',talked=seconds>0;
  if(!caller)ended.finally(()=>ctx.refresh());
  if(reason==='signed-out'||(reason==='hangup'&&!talked&&caller)||reason==='cancelled'){hide();return;}
  if(talked&&reason!=='lost'){
   show(panel({tone:'done',title:L('Qo‘ng‘iroq tugadi','Қўнғироқ тугади'),meta:`${caller?'':esc(current.peerName)+' · '}${clock(seconds)}`}));
   hideTimer=setTimeout(hide,5000);return;
  }
  const peerPhone=`<a href="tel:${esc(current.peerPhone||'')}">${esc(current.peerPhone||'')}</a>`;
  const copy={
   missed:caller?[L('Koordinator javob bera olmadi','Координатор жавоб бера олмади'),L('Koordinatorlarga xabar berildi, ular sizga qayta qo‘ng‘iroq qilishadi. Shoshilinch bo‘lsa, telefon qiling.','Координаторларга хабар берилди, улар сизга қайта қўнғироқ қилишади. Шошилинч бўлса, телефон қилинг.')]
    :[L('Ulanish o‘rnatilmadi','Уланиш ўрнатилмади'),`${L('Mijozga telefon qiling:','Мижозга телефон қилинг:')} ${peerPhone}`],
   declined:[L('Koordinator hozir band','Координатор ҳозир банд'),L('Birozdan keyin qayta urinib ko‘ring yoki telefon qiling.','Бироздан кейин қайта уриниб кўринг ёки телефон қилинг.')],
   ended:[L('Qo‘ng‘iroq tugadi','Қўнғироқ тугади'),''],
   'remote-ended':[L('Qo‘ng‘iroq tugadi','Қўнғироқ тугади'),''],
   hangup:[L('Qo‘ng‘iroq tugadi','Қўнғироқ тугади'),''],
   failed:caller?[L('Ulanish o‘rnatilmadi','Уланиш ўрнатилмади'),L('Internet tarmog‘ingiz ovozli aloqani o‘tkazmayotgan bo‘lishi mumkin. Telefon qiling yoki boshqa internetdan urinib ko‘ring.','Интернет тармоғингиз овозли алоқани ўтказмаётган бўлиши мумкин. Телефон қилинг ёки бошқа интернетдан уриниб кўринг.')]
    :[L('Ulanish o‘rnatilmadi','Уланиш ўрнатилмади'),`${L('Mijozga telefon qiling:','Мижозга телефон қилинг:')} ${peerPhone}`],
   lost:caller?[L('Aloqa uzildi','Алоқа узилди'),L('Qayta qo‘ng‘iroq qiling yoki telefon qiling.','Қайта қўнғироқ қилинг ёки телефон қилинг.')]
    :[L('Aloqa uzildi','Алоқа узилди'),`${L('Mijozga telefon qiling:','Мижозга телефон қилинг:')} ${peerPhone}`]
  }[reason]||[L('Qo‘ng‘iroq tugadi','Қўнғироқ тугади'),''];
  const quiet=['ended','remote-ended','hangup'].includes(reason);
  show(panel({tone:quiet?'done':'warn',title:copy[0],meta:talked?clock(seconds):'',detail:copy[1],
   actions:quiet?'':(caller&&reason==='lost'?button('start',L('Qayta qo‘ng‘iroq qilish','Қайта қўнғироқ қилиш')):'')+(caller?phoneLink():'')+closeButton()}));
  if(quiet)hideTimer=setTimeout(hide,5000);
 }

 // A closed tab ends the call for the other side straight away and keeps the call log right.
 window.addEventListener('pagehide',()=>{
  if(!session?.id)return;
  try{fetch(`/api/calls/${session.id}/end`,{method:'POST',keepalive:true,credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'}).catch(()=>{});}catch{}
 });
 window.addEventListener('beforeunload',event=>{if(session?.state==='active'){event.preventDefault();event.returnValue='';}});

 function setReception(on){
  try{localStorage.setItem(RECEPTION_KEY,on?'on':'off');}catch{}
  if(on){
   unlockAudio();
   if('Notification' in window&&Notification.permission==='default'){try{Notification.requestPermission();}catch{}}
   // Ask for the microphone now, so the first call is not held up by the browser's question.
   if(supported())microphone().then(stream=>stream.getTracks().forEach(track=>track.stop())).catch(error=>ctx.toast(micMessage(error)));
  }else request('/calls/presence',{on:false}).catch(()=>{});
  sync();ctx.refresh();
 }
 // Called on every page change: starts or stops call reception as the signed-in account changes.
 function sync(){
  const staffUser=isStaff(),on=staffUser&&receptionWanted();
  if(staffUser)document.documentElement.dataset.callReception=on?'on':'off';else delete document.documentElement.dataset.callReception;
  if(on)startChecks();
  else{stopChecks();if(incoming){incoming=null;stopAlerts();if(!session)hide();}}
  if(session&&!ctx.user())finish('signed-out');
 }

 document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target.closest('[data-call-action]'):null;
  if(!target)return;
  const action=target.dataset.callAction;
  if(action==='start')startCall();
  else if(action==='callback')requestCallback();
  else if(action==='accept')accept();
  else if(action==='decline')decline();
  else if(action==='mute')toggleMute();
  else if(action==='hangup')finish('hangup');
  else if(action==='close')hide();
  else if(action==='reception-on')setReception(true);
  else if(action==='reception-off')setReception(false);
 });

 // ---- Pages ------------------------------------------------------------------------------------
 function callPageHtml(){
  const user=ctx.user(),{raw,tel}=centrePhone();
  const phone=/^\+998\d{9}$/.test(tel)?`<a class="btn outline call-phone-btn" href="tel:${esc(tel)}">${icon('phone')} ${L('Telefon orqali','Телефон орқали')}: ${esc(raw)}</a>`:'';
  const points=`<ul class="call-points"><li>${icon('check')}<span>${L('Bepul: faqat internet ishlatiladi','Бепул: фақат интернет ишлатилади')}</span></li><li>${icon('mic')}<span>${L('Mikrofon yoki naushnik kerak','Микрофон ёки наушник керак')}</span></li><li>${icon('shield')}<span>${L('Suhbat yozib olinmaydi','Суҳбат ёзиб олинмайди')}</span></li></ul>`;
  const hero=`<div class="call-hero"><span class="call-hero-icon">${icon('mic')}</span><div><h2>${L('Koordinator bilan internet orqali gaplashing','Координатор билан интернет орқали гаплашинг')}</h2><p class="call-availability" data-call-availability>${user?.role==='client'?L('Koordinatorlar tekshirilmoqda…','Координаторлар текширилмоқда…'):L('Kompyuter yoki telefon brauzeridan, telefon raqamiga pul sarflamasdan.','Компьютер ёки телефон браузеридан, телефон рақамига пул сарфламасдан.')}</p></div></div>`;
  if(!user)return `<div class="call-page">${hero}${points}<p class="notice">${L('Qo‘ng‘iroq qilish uchun hisobingizga kiring. Shunda koordinator kim bilan gaplashayotganini biladi va kerak bo‘lsa sizga qayta qo‘ng‘iroq qiladi.','Қўнғироқ қилиш учун ҳисобингизга киринг. Шунда координатор ким билан гаплашаётганини билади ва керак бўлса сизга қайта қўнғироқ қилади.')}</p><div class="call-page-actions"><a class="btn" href="#login?return=call">${L('Hisobga kirish','Ҳисобга кириш')}</a><a class="btn outline" href="#register?return=call">${L('Ro‘yxatdan o‘tish','Рўйхатдан ўтиш')}</a></div>${phone}</div>`;
  if(STAFF.includes(user.role))return `<div class="call-page">${hero}<p class="notice">${L('Siz xodim sifatida kirgansiz. Saytdan keladigan qo‘ng‘iroqlarni kabinetdagi «Qo‘ng‘iroqlar» bo‘limida qabul qilasiz.','Сиз ходим сифатида киргансиз. Сайтдан келадиган қўнғироқларни кабинетдаги «Қўнғироқлар» бўлимида қабул қиласиз.')}</p><a class="btn" href="#cabinet/calls">${icon('phone')} ${L('Qo‘ng‘iroqlar bo‘limi','Қўнғироқлар бўлими')}</a></div>`;
  return `<div class="call-page">${hero}${points}${supported()?'':`<p class="notice">${unsupportedText()}</p>`}<button class="btn call-start" type="button" data-call-action="start"${supported()&&!session?'':' disabled'}>${icon('phone')} ${L('Qo‘ng‘iroq qilish','Қўнғироқ қилиш')}</button>${phone}<p class="call-small">${L(`Koordinator javob bera olmasa, sizga ${esc(user.phone||'')} raqamingizga qayta qo‘ng‘iroq qiladi.`,`Координатор жавоб бера олмаса, сизга ${esc(user.phone||'')} рақамингизга қайта қўнғироқ қилади.`)}</p></div>`;
 }
 async function pageReady(){
  const line=document.querySelector('[data-call-availability]');
  if(!line||ctx.user()?.role!=='client')return;
  try{
   const {available}=await request('/calls/config');
   line.classList.toggle('online',available);line.classList.toggle('offline',!available);
   line.textContent=available?L('Koordinator onlayn: hozir javob beradi.','Координатор онлайн: ҳозир жавоб беради.'):L('Hozir bo‘sh koordinator yo‘q. Qo‘ng‘iroq qilsangiz, sizga qayta qo‘ng‘iroq qilamiz.','Ҳозир бўш координатор йўқ. Қўнғироқ қилсангиз, сизга қайта қўнғироқ қиламиз.');
  }catch{line.textContent='';}
 }
 const statusCopy={
  ringing:['Jiringlamoqda','Жиринглаяпти','blue'],connecting:['Ulanmoqda','Уланмоқда','blue'],answered:['Suhbat davom etmoqda','Суҳбат давом этмоқда','blue'],
  ended:['Gaplashildi','Гаплашилди','green'],missed:['Javobsiz · qayta qo‘ng‘iroq qiling','Жавобсиз · қайта қўнғироқ қилинг','red'],
  offline:['Bo‘sh koordinator yo‘q edi · qayta qo‘ng‘iroq qiling','Бўш координатор йўқ эди · қайта қўнғироқ қилинг','red'],
  declined:['Rad etildi','Рад этилди','amber'],cancelled:['Mijoz bekor qildi','Мижоз бекор қилди','amber']
 };
 function callsPageHtml(calls){
  const on=receptionWanted();
  const reception=`<section class="call-reception ${on?'on':'off'}"><span class="call-reception-dot" aria-hidden="true"></span><div><h3>${on?L('Qo‘ng‘iroqlarni qabul qilish yoqilgan','Қўнғироқларни қабул қилиш ёқилган'):L('Qo‘ng‘iroqlarni qabul qilish o‘chirilgan','Қўнғироқларни қабул қилиш ўчирилган')}</h3><p>${on?L('Shu brauzerda kabinet ochiq tursa, mijoz qo‘ng‘iroq qilganda signal chalinadi. Ovoz eshitilishi uchun sahifani ochgach, istalgan joyini bir marta bosing.','Шу браузерда кабинет очиқ турса, мижоз қўнғироқ қилганда сигнал чалинади. Овоз эшитилиши учун саҳифани очгач, исталган жойини бир марта босинг.'):L('Yoqsangiz, mijozlar saytdan internet orqali sizga qo‘ng‘iroq qila oladi. Kompyuterga mikrofon yoki naushnik ulang.','Ёқсангиз, мижозлар сайтдан интернет орқали сизга қўнғироқ қила олади. Компьютерга микрофон ёки наушник уланг.')}</p></div><button class="btn ${on?'outline':''}" type="button" data-call-action="${on?'reception-off':'reception-on'}">${on?L('O‘chirish','Ўчириш'):L('Yoqish','Ёқиш')}</button></section>`;
  const note=`<p class="call-small">${L('Kompyuter uyqu rejimiga o‘tsa, internet uzilsa yoki brauzer yopilsa, qo‘ng‘iroq qabul qilinmaydi. Bunday qo‘ng‘iroqlar quyida «qayta qo‘ng‘iroq qiling» bo‘lib chiqadi.','Компьютер уйқу режимига ўтса, интернет узилса ёки браузер ёпилса, қўнғироқ қабул қилинмайди. Бундай қўнғироқлар қуйида «қайта қўнғироқ қилинг» бўлиб чиқади.')}</p>${supported()?'':`<p class="notice">${unsupportedText()}</p>`}`;
  const row=c=>{
   const [lat,cyr,tone]=statusCopy[c.status]||[c.status,c.status,'blue'];
   const length=c.status==='ended'&&c.answeredAt&&c.endedAt?` · ${clock(Math.max(0,Math.round((new Date(c.endedAt)-new Date(c.answeredAt))/1000)))}`:'';
   return `<article class="call-log-row ${tone==='red'?'needs-callback':''}"><div class="call-log-main"><strong>${esc(c.callerName||'')}</strong><a href="tel:${esc(c.callerPhone||'')}">${icon('phone')} ${esc(c.callerPhone||'')}</a><small>${esc(ctx.date(c.createdAt,true))}${length}${c.answeredBy?` · ${esc(c.answeredBy)}`:''}</small></div><span class="pill ${tone}">${L(lat,cyr)}</span></article>`;
  };
  const list=calls.length?calls.map(row).join(''):`<div class="empty">${icon('phone')}<h3>${L('Hozircha qo‘ng‘iroqlar yo‘q','Ҳозирча қўнғироқлар йўқ')}</h3><p>${L('Mijozlar saytdan qo‘ng‘iroq qilganda shu yerda ko‘rinadi.','Мижозлар сайтдан қўнғироқ қилганда шу ерда кўринади.')}</p></div>`;
  return `<div class="calls-page">${reception}${note}<h3 class="call-log-title">${L('So‘nggi qo‘ng‘iroqlar','Сўнгги қўнғироқлар')}</h3><div class="call-log">${list}</div></div>`;
 }

 return {sync,startCall,pageReady,callPageHtml,callsPageHtml,busy:()=>Boolean(session)};
}
