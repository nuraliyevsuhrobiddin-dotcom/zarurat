import {describe,test,before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {createHandler} from '../server/api.mjs';
import {createSession} from '../server/security.mjs';
import {iceServers} from '../server/web-calls.mjs';
import {testDatabase} from './helpers/database.mjs';

// Voice calls from the website: a signed-in client rings the centre and a coordinator with call
// reception switched on picks up in the cabinet. The server passes only the browsers' connection
// details (WebRTC offer and answer) and clears them when the call ends; the voice never reaches it.
const env={PUBLIC_ORIGIN:'https://test.example',SESSION_SECRET:'web-call-secret',FEATURE_TELEGRAM:'true',TELEGRAM_BOT_TOKEN:'t',TELEGRAM_WEBHOOK_SECRET:'s'};
const offer='v=0\r\no=- 11 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n';
const answer='v=0\r\no=- 22 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n';
let pg,call,originalFetch;
const telegramSent=[];

// npm test runs every file in one process: the hooks stay inside this suite.
describe('voice calls from the website',()=>{
before(async()=>{
 pg=new PGlite({extensions:{pgcrypto}});
 await pg.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;');
 await pg.exec(await readFile('supabase-schema.sql','utf8'));
 await pg.exec(await readFile('migrations/002_accounts_notifications.sql','utf8'));
 // Applied twice: the migration is safe to run again.
 await pg.exec(await readFile('migrations/022_web_calls.sql','utf8'));
 await pg.exec(await readFile('migrations/022_web_calls.sql','utf8'));
 await pg.exec(`INSERT INTO users(login,name,phone,password_hash,role,telegram_chat_id) VALUES
 ('director','Director Rahbar','+998902222221',extensions.crypt('call-password',extensions.gen_salt('bf',4)),'director',777),
 ('operator','Operator Koordinator','+998902222222',extensions.crypt('call-password',extensions.gen_salt('bf',4)),'operator',NULL),
 ('client','Aziza Karimova','+998902222223',extensions.crypt('call-password',extensions.gen_salt('bf',4)),'client',NULL),
 ('client2','Bobur','+998902222224',extensions.crypt('call-password',extensions.gen_salt('bf',4)),'client',NULL);`);
 const db=testDatabase(pg),handler=createHandler({db,env}),cookies={};
 for(const u of (await pg.query('SELECT id,login FROM users')).rows)cookies[u.login]='zar_session='+await createSession(u,'call-password',db,env);
 call=async(path,role,body,method=body?'POST':'GET')=>{
  const req={url:'/api'+path,method,body,headers:{origin:env.PUBLIC_ORIGIN,'content-type':'application/json',...(role?{cookie:cookies[role]}:{})},socket:{remoteAddress:'127.0.0.1'}};
  const res={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},end(value){this.raw=value;try{this.data=JSON.parse(value);}catch{this.data=null;}}};
  await handler(req,res);return res;
 };
 });
after(async()=>{await pg.close();});
beforeEach(async()=>{
 await pg.exec('DELETE FROM web_calls;DELETE FROM web_call_presence;DELETE FROM rate_limits;');
 telegramSent.length=0;
 // Only Telegram requests are captured; anything else goes out as usual.
 originalFetch=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  if(!/^https:\/\/api\.telegram\.org\//.test(String(url)))return originalFetch(url,options);
  telegramSent.push(JSON.parse(options.body));
  return {ok:true,json:async()=>({ok:true,result:{message_id:1}})};
 };
});
afterEach(()=>{globalThis.fetch=originalFetch;});
const status=(res,code)=>assert.equal(res.statusCode??200,code,JSON.stringify(res.data));
const row=async id=>(await pg.query('SELECT * FROM web_calls WHERE id=$1',[id])).rows[0];

test('with nobody taking calls the client is told so and coordinators are asked to phone back once',async()=>{
 const config=await call('/calls/config','client');
 status(config,200);
 assert.equal(config.data.available,false);
 assert.ok(config.data.iceServers[0].urls.some(url=>url.startsWith('stun:')));
 const first=await call('/calls','client',{offer});
 status(first,200);
 assert.equal(first.data.state,'offline');
 assert.equal(telegramSent.length,1);
 assert.match(telegramSent[0].text,/javobsiz/);
 assert.match(telegramSent[0].text,/Aziza/);
 // Like new-request alerts, the phone number and surname stay in the cabinet.
 assert.doesNotMatch(telegramSent[0].text,/998|Karimova/);
 assert.equal(telegramSent[0].reply_markup.inline_keyboard[0][0].url,'https://test.example/#cabinet/calls');
 // A call-back request without an offer is kept the same way; one alert per ten minutes.
 const second=await call('/calls','client',{});
 assert.equal(second.data.state,'offline');
 assert.equal(telegramSent.length,1);
 const log=await call('/calls/recent','operator');
 status(log,200);
 assert.deepEqual(log.data.calls.map(c=>c.status),['offline','offline']);
 assert.equal(log.data.calls[0].callerPhone,'+998902222223');
 assert.equal((await row(first.data.id)).offer,null);
 status(await call('/calls/recent','client'),403);
});

test('a coordinator with reception on picks up, and only the answer reaches the caller',async()=>{
 const checkIn=await call('/calls/incoming','operator',{});
 status(checkIn,200);
 assert.deepEqual(checkIn.data.calls,[]);
 assert.equal((await call('/calls/config','client')).data.available,true);
 const started=await call('/calls','client',{offer});
 assert.equal(started.data.state,'ringing');
 const id=started.data.id;
 const ringing=await call('/calls/incoming','operator',{});
 assert.equal(ringing.data.calls.length,1);
 assert.equal(ringing.data.calls[0].id,id);
 assert.equal(ringing.data.calls[0].callerName,'Aziza Karimova');
 assert.equal(ringing.data.calls[0].callerPhone,'+998902222223');
 assert.equal(ringing.data.calls[0].offer,undefined);
 const picked=await call(`/calls/${id}/accept`,'operator',{});
 status(picked,200);
 assert.equal(picked.data.offer,offer);
 // The first coordinator to pick up gets the call.
 status(await call(`/calls/${id}/accept`,'director',{}),409);
 const waiting=await call(`/calls/${id}`,'client');
 assert.equal(waiting.data.state,'connecting');
 assert.equal(waiting.data.coordinator,'Operator Koordinator');
 assert.equal(waiting.data.answer,null);
 status(await call(`/calls/${id}/answer`,'director',{answer}),409);
 status(await call(`/calls/${id}/answer`,'operator',{answer}),200);
 // A coordinator who is talking does not take a second call; the next client is offered a call-back.
 assert.equal((await call('/calls/config','client2')).data.available,false);
 const connected=await call(`/calls/${id}`,'client');
 assert.equal(connected.data.state,'answered');
 assert.equal(connected.data.answer,answer);
 // Another client cannot see the call.
 status(await call(`/calls/${id}`,'client2'),404);
 const ended=await call(`/calls/${id}/end`,'client',{});
 assert.equal(ended.data.state,'ended');
 const stored=await row(id);
 assert.equal(stored.offer,null);
 assert.equal(stored.answer,null);
 assert.ok(stored.ended_at);
 assert.equal(telegramSent.length,0);
});

test('a call nobody picks up within a minute becomes missed and coordinators are asked to phone back',async()=>{
 await call('/calls/incoming','operator',{});
 const started=await call('/calls','client',{offer});
 await pg.query(`UPDATE web_calls SET created_at=now()-interval '2 minutes' WHERE id=$1`,[started.data.id]);
 const checkIn=await call('/calls/incoming','operator',{});
 assert.deepEqual(checkIn.data.calls,[]);
 assert.equal(telegramSent.length,1);
 assert.match(telegramSent[0].text,/hech kim javob bermadi/i);
 assert.equal((await call(`/calls/${started.data.id}`,'client')).data.state,'missed');
 // The expiry happens once: later check-ins do not repeat the alert.
 await call('/calls/incoming','director',{});
 assert.equal(telegramSent.length,1);
 status(await call(`/calls/${started.data.id}/accept`,'operator',{}),409);
});

test('coordinators decline, clients cancel, failed connections count as missed, and reception can be switched off',async()=>{
 await call('/calls/incoming','operator',{});
 const declined=await call('/calls','client',{offer});
 assert.equal((await call(`/calls/${declined.data.id}/end`,'operator',{})).data.state,'declined');
 assert.equal((await call(`/calls/${declined.data.id}`,'client')).data.state,'declined');
 const cancelled=await call('/calls','client',{offer});
 assert.equal((await call(`/calls/${cancelled.data.id}/end`,'client',{})).data.state,'cancelled');
 // A new attempt replaces an unfinished one.
 const older=await call('/calls','client',{offer});
 const newer=await call('/calls','client',{offer});
 assert.equal((await row(older.data.id)).status,'cancelled');
 assert.equal((await row(newer.data.id)).status,'ringing');
 await call(`/calls/${newer.data.id}/accept`,'operator',{});
 await call(`/calls/${newer.data.id}/answer`,'operator',{answer});
 // Only the coordinator on the call can end it for the coordinators' side.
 assert.equal((await call(`/calls/${newer.data.id}/end`,'director',{})).data.state,'answered');
 assert.equal((await call(`/calls/${newer.data.id}/end`,'operator',{failed:true})).data.state,'missed');
 status(await call('/calls/presence','operator',{on:false}),200);
 assert.equal((await call('/calls/config','client')).data.available,false);
});

test('only clients call, only staff answer, and the connection details must look like WebRTC',async()=>{
 await call('/calls/incoming','operator',{});
 status(await call('/calls',null,{offer}),401);
 status(await call('/calls','operator',{offer}),403);
 status(await call('/calls','client',{offer:'hello there, this is not a call'}),400);
 status(await call('/calls/incoming','client',{}),403);
 status(await call('/calls/config',null),401);
 const started=await call('/calls','client',{offer});
 status(await call(`/calls/${started.data.id}/accept`,'client',{}),403);
 await call(`/calls/${started.data.id}/accept`,'operator',{});
 status(await call(`/calls/${started.data.id}/answer`,'operator',{answer:'no'}),400);
 status(await call('/calls/abc','client'),404);
 // Ten attempts in fifteen minutes per account.
 for(let i=0;i<8;i++)status(await call('/calls','client',{}),200);
 status(await call('/calls','client',{}),429);
});

test('TURN credentials come from Cloudflare when a key is set; port 53 addresses are dropped',async()=>{
 assert.deepEqual((await iceServers({}))[0].urls,['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']);
 let request;
 const servers=await iceServers({CLOUDFLARE_TURN_KEY_ID:'key-1',CLOUDFLARE_TURN_API_TOKEN:'secret-token'},async(url,options)=>{
  request={url,options};
  return {ok:true,json:async()=>({iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.cloudflare.com:53']},{urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:53?transport=udp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u',credential:'c'}]})};
 });
 assert.equal(request.url,'https://rtc.live.cloudflare.com/v1/turn/keys/key-1/credentials/generate-ice-servers');
 assert.equal(request.options.headers.authorization,'Bearer secret-token');
 assert.equal(JSON.parse(request.options.body).ttl,14400);
 assert.deepEqual(servers,[{urls:['stun:stun.cloudflare.com:3478']},{urls:['turn:turn.cloudflare.com:3478?transport=udp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u',credential:'c'}]);
 // When Cloudflare is unreachable, calls still work over STUN.
 const fallback=await iceServers({CLOUDFLARE_TURN_KEY_ID:'key-1',CLOUDFLARE_TURN_API_TOKEN:'secret-token'},async()=>({ok:false,status:500}));
 assert.equal(fallback.length,1);
 assert.ok(fallback[0].urls[0].startsWith('stun:'));
});
});
