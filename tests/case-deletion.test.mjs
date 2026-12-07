import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {createHandler} from '../server/api.mjs';
import {createSession} from '../server/security.mjs';
import {tashkentToday} from '../server/case-deletion.mjs';
import {testDatabase} from './helpers/database.mjs';

// The director deletes requests from the cabinet: one at a time (typing its number) or all
// requests before a chosen day. Today's requests and those that used a subscription or
// package consultation always stay.
const env={PUBLIC_ORIGIN:'https://test.example',SESSION_SECRET:'case-deletion-secret',FEATURE_STAGE2:'true'};
let pg,call;
const count=async(table,where='')=>(await pg.query(`SELECT count(*)::int AS n FROM ${table} ${where}`)).rows[0].n;
const caseId=async number=>(await pg.query('SELECT id FROM cases WHERE number=$1',[number])).rows[0]?.id;

before(async()=>{
 pg=new PGlite({extensions:{pgcrypto}});
 await pg.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;');
 await pg.exec(await readFile('supabase-schema.sql','utf8'));
 await pg.exec(await readFile('migrations/002_accounts_notifications.sql','utf8'));
 await pg.exec(`INSERT INTO users(login,name,phone,password_hash,role) VALUES
 ('director','Director','+998902222221',extensions.crypt('audit-password',extensions.gen_salt('bf',4)),'director'),
 ('operator','Operator','+998902222222',extensions.crypt('audit-password',extensions.gen_salt('bf',4)),'operator'),
 ('client','Client','+998902222223',extensions.crypt('audit-password',extensions.gen_salt('bf',4)),'client');`);
 const add=(number,age)=>`INSERT INTO cases(number,client_id,name,phone,region,category,description,tracking_token,created_at) VALUES('${number}',3,'Client','+998902222223','Qashqadaryo','legal','Test murojaat matni','t-${number}',now()-interval '${age}');`;
 await pg.exec(add('ZAR-000001','3 days')+add('ZAR-000002','2 days')+add('ZAR-000003','10 days')+add('ZAR-000004','4 days')+add('ZAR-000005','0 seconds'));
 // Old requests come with history, a partner record and a queued message.
 await pg.exec(`INSERT INTO history(case_id,kind,message) SELECT id,'note','Ichki qayd' FROM cases;
 INSERT INTO services(case_id,title,status) SELECT id,'Telefon orqali kelishildi','accepted' FROM cases;
 INSERT INTO notifications(case_id,event,message) SELECT id,'case.created','Yangi' FROM cases;`);
 // ZAR-000003 used a subscription consultation, ZAR-000004 a package one. The fixture skips
 // the payment and package rows behind them; the links to the requests stay enforced.
 await pg.exec(`SET session_replication_role=replica;
 INSERT INTO subscription_usage(subscription_id,case_id,kind,actor_id) SELECT 1,id,'legal',1 FROM cases WHERE number='ZAR-000003';
 INSERT INTO package_usage(package_id,case_id) SELECT 1,id FROM cases WHERE number='ZAR-000004';
 SET session_replication_role=origin;`);
 const db=testDatabase(pg),handler=createHandler({db,env}),cookies={};
 for(const u of (await pg.query('SELECT id,login FROM users')).rows)cookies[u.login]='zar_session='+await createSession(u,'audit-password',db,env);
 call=async(path,role,body,method=body?'POST':'GET')=>{
  const req={url:'/api'+path,method,body,headers:{origin:env.PUBLIC_ORIGIN,'content-type':'application/json',...(role?{cookie:cookies[role]}:{})},socket:{remoteAddress:'127.0.0.1'}};
  const res={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},end(value){this.raw=value;try{this.data=JSON.parse(value);}catch{this.data=null;}}};
  await handler(req,res);return res;
 };
});
after(async()=>{await pg?.close();});

test('only the director can delete; coordinators, clients and visitors cannot',async()=>{
 const today=tashkentToday(),id=await caseId('ZAR-000001');
 for(const [role,status] of [['operator',403],['client',403],[null,401]]){
  assert.equal((await call(`/cases/cleanup?before=${today}`,role)).statusCode,status);
  assert.equal((await call('/cases/cleanup',role,{before:today,confirm:true})).statusCode,status);
  assert.equal((await call(`/cases/${id}/delete`,role,{number:'ZAR-000001'})).statusCode,status);
 }
 assert.equal(await count('cases'),5);
});

test('bulk removal checks the date, needs confirmation and never reaches today',async()=>{
 for(const before of ['','2026-13-01','07.12.2026','2026-02-30'])assert.equal((await call(`/cases/cleanup?before=${before}`,'director')).statusCode,400,before);
 const tomorrow=tashkentToday(new Date(Date.now()+864e5));
 assert.match((await call(`/cases/cleanup?before=${tomorrow}`,'director')).data.error,/Bugungi/);
 assert.equal((await call('/cases/cleanup','director',{before:tomorrow,confirm:true})).statusCode,400);
 assert.equal((await call('/cases/cleanup','director',{before:tashkentToday()})).statusCode,400);
 assert.equal(await count('cases'),5);
});

test('one request is deleted only with its exact number, and never one that used a benefit',async()=>{
 const id=await caseId('ZAR-000001');
 const wrong=await call(`/cases/${id}/delete`,'director',{number:'ZAR-000002'});
 assert.equal(wrong.statusCode,400);assert.match(wrong.data.error,/ZAR-000001/);
 assert.equal((await call('/cases/999999/delete','director',{number:'ZAR-999999'})).statusCode,404);
 assert.equal((await call(`/cases/${id}/delete`,'director',{number:'ZAR-000001'},'GET')).statusCode,405);
 const used=await call(`/cases/${await caseId('ZAR-000003')}/delete`,'director',{number:'ZAR-000003'});
 assert.equal(used.statusCode,409);assert.match(used.data.error,/obuna/);
 const done=await call(`/cases/${id}/delete`,'director',{number:' zar-000001 '});
 assert.equal(done.statusCode,200);assert.equal(done.data.deleted,'ZAR-000001');
 assert.equal(await caseId('ZAR-000001'),undefined);
 for(const table of ['history','services','notifications'])assert.equal(await count(table,`WHERE case_id=${id}`),0,table);
 // The client no longer sees it either.
 assert.ok(!(await call('/cases','client')).data.cases.some(c=>c.number==='ZAR-000001'));
});

test('bulk removal deletes every older request except those that used a benefit',async()=>{
 const today=tashkentToday();
 assert.deepEqual((await call(`/cases/cleanup?before=${today}`,'director')).data,{deletable:1,kept:2});
 const done=await call('/cases/cleanup','director',{before:today,confirm:true});
 assert.equal(done.statusCode,200);assert.deepEqual(done.data,{deleted:1,kept:2});
 assert.deepEqual((await pg.query('SELECT number FROM cases ORDER BY number')).rows.map(r=>r.number),['ZAR-000003','ZAR-000004','ZAR-000005']);
 assert.equal(await count('history'),3);assert.equal(await count('services'),3);assert.equal(await count('notifications'),3);
 assert.deepEqual((await call(`/cases/cleanup?before=${today}`,'director')).data,{deletable:0,kept:2});
});

test('bulk removal walks past the first batch of requests',async()=>{
 await pg.exec(`INSERT INTO cases(number,client_id,name,phone,region,category,description,tracking_token,created_at)
  SELECT 'ZAR-OLD'||g,3,'Client','+998902222223','Qashqadaryo','legal','Test murojaat matni','b'||g,now()-interval '5 days' FROM generate_series(1,230) g;`);
 const today=tashkentToday();
 assert.deepEqual((await call(`/cases/cleanup?before=${today}`,'director')).data,{deletable:230,kept:2});
 assert.deepEqual((await call('/cases/cleanup','director',{before:today,confirm:true})).data,{deleted:230,kept:2});
 assert.equal(await count('cases'),3);
});
