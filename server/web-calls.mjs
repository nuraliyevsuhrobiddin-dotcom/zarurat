// Voice calls from the website ("Internet orqali gaplashish"), see migrations/022_web_calls.sql.
// A signed-in client rings the centre; a coordinator or director with call reception switched on
// answers in the cabinet. This module only passes the browsers' connection details (the WebRTC
// offer and answer) between them; the voice never reaches the server and is not recorded.
import {HttpError, query} from './db.mjs';
import {requireRole, rateLimit} from './security.mjs';
import {integer, fail} from './validation.mjs';
import {telegram, telegramReady} from './providers.mjs';

const staffRoles=['operator','director'];
const callRoles=['client',...staffRoles];
// STUN lets two browsers find a direct route; it is enough on most home and office networks.
const stunOnly=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}];

// TURN relays the voice when the two networks cannot reach each other directly, which is common
// on mobile internet. With a Cloudflare TURN key the server asks for credentials that expire after
// a few hours; the key itself never leaves the server. Without a key, calls use STUN only.
export async function iceServers(env,fetchImpl=fetch){
 if(!env.CLOUDFLARE_TURN_KEY_ID||!env.CLOUDFLARE_TURN_API_TOKEN)return stunOnly;
 try{
  const response=await fetchImpl(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.CLOUDFLARE_TURN_KEY_ID)}/credentials/generate-ice-servers`,{
   method:'POST',headers:{authorization:`Bearer ${env.CLOUDFLARE_TURN_API_TOKEN}`,'content-type':'application/json'},
   body:JSON.stringify({ttl:14400}),signal:AbortSignal.timeout(5000)
  });
  if(!response.ok)throw new Error(`TURN credentials ${response.status}`);
  const data=await response.json();
  // Browsers refuse port 53, so those addresses would only slow the connection down.
  const servers=[].concat(data.iceServers||[]).filter(s=>s&&s.urls)
   .map(s=>({...s,urls:[].concat(s.urls).filter(url=>typeof url==='string'&&!/:53(\?|$)/.test(url))}))
   .filter(s=>s.urls.length);
  return servers.length?servers:stunOnly;
 }catch(error){
  console.error(JSON.stringify({event:'turn_credentials_failure',category:error.name}));
  return stunOnly;
 }
}

// Every call page asks for the servers; reuse TURN credentials for two hours of their four-hour
// life, and retry a failed Cloudflare request after a minute instead of on every page view.
let iceCache={key:'',servers:null,until:0};
async function cachedIceServers(env,fetchImpl){
 const key=env.CLOUDFLARE_TURN_KEY_ID&&env.CLOUDFLARE_TURN_API_TOKEN?`${env.CLOUDFLARE_TURN_KEY_ID}:${env.CLOUDFLARE_TURN_API_TOKEN.length}`:'';
 if(!key)return stunOnly;
 if(iceCache.key===key&&iceCache.until>Date.now())return iceCache.servers;
 const servers=await iceServers(env,fetchImpl);
 iceCache={key,servers,until:Date.now()+(servers===stunOnly?60000:7200000)};
 return servers;
}

const description=value=>{
 if(typeof value!=='string'||value.length<20||value.length>30000||!value.startsWith('v=0'))fail('Ulanish ma’lumoti noto‘g‘ri.');
 return value;
};

// Coordinators who linked Telegram hear about calls nobody took, so they can phone the client
// back. Like new-request alerts, the message carries the first name only; the phone number stays
// in the cabinet's call list.
export async function alertStaffCalls(db,env,calls,reason){
 if(!telegramReady(env)||!env.PUBLIC_ORIGIN||!calls?.length)return 0;
 const staff=await db('users',{query:query({select:'id,role,telegram_chat_id,blocked_at',role:'in.(operator,director)'})});
 const chats=[...new Set(staff.filter(u=>u.telegram_chat_id&&!u.blocked_at).map(u=>u.telegram_chat_id))];
 if(!chats.length)return 0;
 const origin=new URL(env.PUBLIC_ORIGIN).origin;
 const why=reason==='offline'?'Qo‘ng‘iroqni qabul qiladigan bo‘sh koordinator yo‘q edi.':'Qo‘ng‘iroqqa hech kim javob bermadi.';
 const reply_markup={inline_keyboard:[[{text:'📞 Qo‘ng‘iroqlar ro‘yxati',url:`${origin}/#cabinet/calls`}]]};
 let sent=0;
 for(const call of calls){
  const firstName=String(call.name||'').trim().split(/\s+/)[0]||'Mijoz';
  const text=`📞 Saytdan qo‘ng‘iroq · javobsiz\n\n👤 ${firstName}\n${why}\n\nMijozga qayta qo‘ng‘iroq qiling 👇`;
  const results=await Promise.allSettled(chats.map(chat_id=>telegram('sendMessage',{chat_id,text,reply_markup},env)));
  sent+=results.filter(item=>item.status==='fulfilled').length;
 }
 return sent;
}

export async function handleWebCalls({path,method,user,body,req,db,env,fetchImpl}){
 if(path!=='/calls'&&!path.startsWith('/calls/'))return undefined;
 const rpc=(name,args)=>db(`rpc/${name}`,{method:'POST',body:args});
 const alert=(calls,reason)=>alertStaffCalls(db,env,calls,reason).catch(error=>console.error(JSON.stringify({event:'call_alert_failure',category:error.name})));
 if(path==='/calls/config'&&method==='GET'){
  requireRole(user,callRoles);
  const [servers,available]=await Promise.all([cachedIceServers(env,fetchImpl),rpc('zar_web_call_available',{})]);
  return {iceServers:servers,available:available===true};
 }
 if(path==='/calls'&&method==='POST'){
  requireRole(user,['client']);
  await rateLimit(req,db,'call',String(user.id),{ip:30,account:10});
  // Without an offer the client only asks to be phoned back.
  const offer=body.offer==null?null:description(body.offer);
  const result=await rpc('zar_web_call_start',{p_user:user.id,p_offer:offer});
  if(result.state==='offline'&&result.alert)await alert([{id:result.id,name:user.name}],'offline');
  return {id:result.id,state:result.state};
 }
 if(path==='/calls/incoming'&&method==='POST'){
  requireRole(user,staffRoles);
  const result=await rpc('zar_web_call_incoming',{p_user:user.id});
  if(result.missed?.length)await alert(result.missed,'missed');
  return {calls:result.calls||[]};
 }
 if(path==='/calls/presence'&&method==='POST'){
  requireRole(user,staffRoles);
  if(body.on===false)await rpc('zar_web_call_presence_off',{p_user:user.id});
  return {ok:true};
 }
 if(path==='/calls/recent'&&method==='GET'){
  requireRole(user,staffRoles);
  return {calls:await rpc('zar_web_call_recent',{p_limit:50})};
 }
 const match=path.match(/^\/calls\/(\d+)(?:\/(accept|answer|end))?$/);
 if(!match)throw new HttpError(404,'Sahifa topilmadi.');
 const id=integer(match[1],'ID');
 if(!match[2]&&method==='GET'){
  requireRole(user,['client']);
  const result=await rpc('zar_web_call_view',{p_id:id,p_user:user.id});
  if(result.missed?.length)await alert(result.missed,'missed');
  if(result.state==='missing')throw new HttpError(404,'Qo‘ng‘iroq topilmadi.');
  return {state:result.state,answer:result.answer||null,coordinator:result.coordinator||null};
 }
 if(match[2]==='accept'&&method==='POST'){
  requireRole(user,staffRoles);
  const result=await rpc('zar_web_call_claim',{p_id:id,p_user:user.id});
  if(result.state!=='claimed')throw new HttpError(409,'Qo‘ng‘iroqqa boshqa koordinator javob berdi yoki u tugadi.');
  return {offer:result.offer,callerId:result.callerId,callerName:result.callerName,callerPhone:result.callerPhone};
 }
 if(match[2]==='answer'&&method==='POST'){
  requireRole(user,staffRoles);
  const result=await rpc('zar_web_call_answer',{p_id:id,p_user:user.id,p_answer:description(body.answer)});
  if(result.state!=='answered')throw new HttpError(409,'Qo‘ng‘iroq tugagan.');
  return {state:'answered'};
 }
 if(match[2]==='end'&&method==='POST'){
  requireRole(user,callRoles);
  const result=await rpc('zar_web_call_end',{p_id:id,p_user:user.id,p_staff:staffRoles.includes(user.role),p_failed:body.failed===true});
  if(result.state==='missing')throw new HttpError(404,'Qo‘ng‘iroq topilmadi.');
  return {state:result.state};
 }
 throw new HttpError(405,'Bu usul qo‘llab-quvvatlanmaydi.');
}
