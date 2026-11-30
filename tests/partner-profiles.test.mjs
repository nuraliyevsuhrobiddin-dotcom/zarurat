import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {createHandler} from '../server/api.mjs';
import {createSession} from '../server/security.mjs';
import {decodePhoto} from '../server/partner-profile.mjs';
import {testDatabase} from './helpers/database.mjs';

// Staff add a photo and general information to a partner (migration 019).
// Lists carry only a photo URL; the image itself is served to staff only.
const env={PUBLIC_ORIGIN:'https://test.example',SESSION_SECRET:'partner-profile-secret',FEATURE_STAGE2:'true'};
const jpeg=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(60,7)]);
const photo='data:image/jpeg;base64,'+jpeg.toString('base64');
const partner=(extra={})=>({name:'Advokat Karimov',phone:'+998905555555',address:'Qarshi, Mustaqillik 1',category:'legal',hours:'09:00-18:00',region:'Qashqadaryo',price:150000,contractStatus:'active',...extra});

async function setup(withMigration){
 const pg=new PGlite({extensions:{pgcrypto}});
 await pg.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;');
 await pg.exec(await readFile('supabase-schema.sql','utf8'));
 await pg.exec(await readFile('migrations/002_accounts_notifications.sql','utf8'));
 if(withMigration){const sql=await readFile('migrations/019_partner_profiles.sql','utf8');await pg.exec(sql);await pg.exec(sql);}
 await pg.exec(`INSERT INTO users(login,name,phone,password_hash,role) VALUES
 ('operator','Operator','+998902222222',extensions.crypt('audit-password',extensions.gen_salt('bf',4)),'operator'),
 ('client','Client','+998902222223',extensions.crypt('audit-password',extensions.gen_salt('bf',4)),'client');`);
 const db=testDatabase(pg),handler=createHandler({db,env}),cookies={};
 for(const u of (await pg.query('SELECT id,login FROM users')).rows)cookies[u.login]='zar_session='+await createSession(u,'audit-password',db,env);
 const call=async(path,role,body,method=body?'POST':'GET')=>{
  const req={url:'/api'+path,method,body,headers:{origin:env.PUBLIC_ORIGIN,'content-type':'application/json',...(role?{cookie:cookies[role]}:{})},socket:{remoteAddress:'127.0.0.1'}};
  const res={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},end(value){this.raw=value;try{this.data=JSON.parse(value);}catch{this.data=null;}}};
  await handler(req,res);return res;
 };
 return {pg,call};
}
let ready,legacy;
before(async()=>{ready=await setup(true);legacy=await setup(false);});
after(async()=>{await ready?.pg.close();await legacy?.pg.close();});

test('only real small JPEG, PNG or WEBP photos are accepted',()=>{
 assert.equal(decodePhoto(photo).type,'image/jpeg');
 assert.equal(decodePhoto('data:image/jpeg;base64,'+Buffer.from('not an image at all').toString('base64')),null);
 assert.equal(decodePhoto('data:image/svg+xml;base64,PHN2Zz4='),null);
 assert.equal(decodePhoto('data:image/jpeg;base64,'+Buffer.concat([jpeg,Buffer.alloc(310*1024)]).toString('base64')),null);
 assert.equal(decodePhoto('https://example.test/a.jpg'),null);
});

test('staff save a partner with photo and description; lists carry only a photo URL',async()=>{
 const {call}=ready;
 const created=await call('/partners','operator',partner({about:'10 yillik tajriba. Oilaviy nizolar.',photo}));
 assert.equal(created.statusCode,200);
 const p=created.data.partner;
 assert.equal(p.about,'10 yillik tajriba. Oilaviy nizolar.');assert.match(p.photoUrl,/^\/api\/partners\/\d+\/photo\?v=[0-9a-f]{12}$/);
 assert.equal('photo' in p,false);
 const list=await call('/partners','operator');
 assert.equal(list.data.partners[0].photoUrl,p.photoUrl);assert.doesNotMatch(JSON.stringify(list.data),/base64/);
 assert.doesNotMatch(JSON.stringify((await call(`/partners/${p.id}`,'operator')).data),/base64/);
 // The image is served as an image, and only to staff.
 const image=await call(p.photoUrl.replace(/^\/api/,'').replace(/\?.*$/,''),'operator');
 assert.equal(image.statusCode,200);assert.equal(image.headers['content-type'],'image/jpeg');assert.ok(Buffer.from(image.raw).equals(jpeg));
 assert.match(image.headers['cache-control'],/private/);
 assert.equal((await call(`/partners/${p.id}/photo`,'client')).statusCode,403);
 assert.equal((await call(`/partners/${p.id}/photo`,null)).statusCode,401);
 assert.equal((await call('/partners','client',partner())).statusCode,403);
});

test('editing keeps the photo unless it is replaced or removed',async()=>{
 const {call}=ready;
 const id=(await call('/partners','operator')).data.partners[0].id;
 const before=(await call(`/partners/${id}`,'operator')).data.partner.photoUrl;
 const kept=await call(`/partners/${id}`,'operator',partner({about:'Yangilangan ma’lumot',photo:'keep'}),'PATCH');
 assert.equal(kept.statusCode,200);assert.equal(kept.data.partner.photoUrl,before);assert.equal(kept.data.partner.about,'Yangilangan ma’lumot');
 const bad=await call(`/partners/${id}`,'operator',partner({photo:'data:image/jpeg;base64,'+Buffer.from('fake').toString('base64')}),'PATCH');
 assert.equal(bad.statusCode,400);assert.match(bad.data.error,/300 KB/);
 const removed=await call(`/partners/${id}`,'operator',partner({about:'',photo:'remove'}),'PATCH');
 assert.equal(removed.data.partner.photoUrl,'');assert.equal(removed.data.partner.about,'');
 assert.equal((await call(`/partners/${id}/photo`,'operator')).statusCode,404);
});

test('before migration 019 partners still save, and a photo asks for the update',async()=>{
 const {call}=legacy;
 const plain=await call('/partners','operator',partner({about:'',photo:'keep'}));
 assert.equal(plain.statusCode,200);assert.equal(plain.data.partner.photoUrl,'');assert.equal(plain.data.partner.about,'');
 const withPhoto=await call('/partners','operator',partner({name:'Second partner',photo}));
 assert.equal(withPhoto.statusCode,503);assert.match(withPhoto.data.error,/019_partner_profiles/);
 assert.equal((await call('/partners','operator')).data.partners.length,1);
});
