import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {testDatabase} from './helpers/database.mjs';
import {handleTelegramWebhook} from '../server/telegram.mjs';
import {publicConfig} from '../public/supabase-api.js';
import {categoryTitles} from '../public/interface-copy.js';
import {serviceContent} from '../public/service-content.js';
import {mobileCategoryGroups,categoryIcons,mobileSectionDescriptions} from '../public/mobile-navigation.js';
import {serviceMatches} from '../public/product-details.js';
import {serviceSlugs} from '../scripts/build-search-pages.mjs';
import {partnerInput} from '../server/admin-editing.mjs';

// December 2026 catalogue (migration 021 for the Telegram bot): four new services, Logoped and
// Defektolog merged into one, Qarovchi removed, two services renamed with their IDs kept.
const added={plumber:'Santexnik',electrician:'Elektrik',cook:'Oshpaz xizmati',serving:'Dasturxon servirovkasi'};
const renamed={speech:'Logoped va defektolog',children:'Bolalar ta’limi',nanny:'Enagalik xizmati'};
const removed=['defectology','care'];
const partner=category=>({name:'Usta Aziz',phone:'+998905555555',address:'Qarshi, Mustaqillik 1',category,hours:'09:00-18:00',region:'Qashqadaryo',price:100000,contractStatus:'active'});

test('every service has a title, description, icon, group and page; the catalogue matches the December list',async()=>{
 for(const [id,name] of Object.entries({...added,...renamed}))assert.equal(publicConfig.categories.find(c=>c.id===id)?.name,name,id);
 for(const id of removed)assert.ok(!publicConfig.categories.some(c=>c.id===id),id);
 assert.equal(publicConfig.categories.length,19);
 const app=await readFile('public/app.js','utf8');
 const grouped=mobileCategoryGroups.flatMap(g=>g.ids);
 assert.equal(new Set(grouped).size,grouped.length);
 assert.deepEqual([...grouped].sort(),publicConfig.categories.map(c=>c.id).sort());
 for(const {id} of publicConfig.categories){
  assert.equal(categoryTitles[id]?.length,2,id);
  assert.ok(serviceContent[id]?.summary?.every(Boolean)&&serviceContent[id].detail.length===2,id);
  assert.ok(categoryIcons[id]&&new RegExp(`[ {,]${categoryIcons[id]}:'`).test(app),id);
  assert.ok(serviceSlugs[id],id);
 }
 assert.equal(new Set(Object.values(serviceSlugs)).size,publicConfig.categories.length);
 assert.match(mobileSectionDescriptions.services[0],new RegExp(`^${publicConfig.categories.length} `));
});

test('search finds the merged and new services by everyday words',()=>{
 const find=(id,query)=>serviceMatches(id,publicConfig.categories.find(c=>c.id===id).name,serviceContent[id].detail[0],query);
 assert.ok(find('speech','nutq')&&find('speech','defektolog')&&find('speech','autizm'));
 assert.ok(find('plumber','kran')&&find('plumber','santexnika'));
 assert.ok(find('electrician','rozetka')&&find('electrician','elektr'));
 assert.ok(find('cook','oshpaz')&&find('cook','to‘y'));
 assert.ok(find('serving','dasturxon')&&find('serving','servirovka'));
 assert.ok(find('children','repetitor'));
 assert.ok(find('elderly','qarovchi'),'people who look for a caregiver land on help for the elderly');
});

test('partners can be added under the new services and no longer under removed ones',()=>{
 for(const id of Object.keys(added))assert.equal(partnerInput(partner(id)).category,id);
 for(const id of removed)assert.throws(()=>partnerInput(partner(id)),/Yo‘nalish/);
});

async function bot(level){
 const pg=new PGlite({extensions:{pgcrypto}});
 await pg.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
 const files=['supabase-schema.sql','migrations/002_accounts_notifications.sql','migrations/006_telegram_recovery.sql','migrations/008_telegram_contact_recovery.sql','migrations/009_telegram_recovery_retries.sql','migrations/010_telegram_cases.sql','migrations/014_request_subscription_access.sql','migrations/015_telegram_request_access.sql','migrations/018_telegram_contact_account.sql'];
 if(level>=20)files.push('migrations/020_new_service_categories.sql');
 // Applied twice on purpose: the migration must be safe to run again.
 if(level>=21)files.push('migrations/021_service_catalog_update.sql','migrations/021_service_catalog_update.sql');
 for(const f of files)await pg.exec(await readFile(f,'utf8'));
 await pg.exec(`INSERT INTO users(login,name,phone,password_hash,role,telegram_chat_id) VALUES ('bot-client','Bot client','+998901111111','test','client',111);`);
 const db=testDatabase(pg),messages=[];let id=0;
 const env={FEATURE_TELEGRAM:'true',FEATURE_TELEGRAM_CASES:'true',TELEGRAM_BOT_TOKEN:'test',TELEGRAM_WEBHOOK_SECRET:'test',PUBLIC_ORIGIN:'https://example.test',TELEGRAM_REQUIRED_CHANNEL:''};
 const hook=text=>handleTelegramWebhook({headers:{'x-telegram-bot-api-secret-token':'test'}},{message:{message_id:++id,chat:{id:111,type:'private'},from:{id:111},text}},db,env);
 return {pg,messages,hook};
}
async function withTelegram(messages,run){
 const original=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{messages.push(JSON.parse(options.body));return {ok:true,json:async()=>({ok:true,result:{message_id:1}})};};
 try{await run();}finally{globalThis.fetch=original;}
}
const buttons=message=>message.reply_markup.keyboard.flat().map(b=>b.text);
const newButtons=['🚰 Santexnik','⚡ Elektrik','🍲 Oshpaz xizmati','🍽 Dasturxon servirovkasi'];

test('with migration 021 the bot offers the new services, the merged Logoped va defektolog, and records the choice',async()=>{
 const {pg,messages,hook}=await bot(21);
 try{
  await withTelegram(messages,async()=>{
   await hook('🗂 Xizmatlar');for(const name of [...Object.values(added),...Object.values(renamed)])assert.ok(messages.at(-1).text.includes(name),name);
   assert.doesNotMatch(messages.at(-1).text,/Qarovchi|Defektolog xizmati/);
   await hook('/new');const menu=buttons(messages.at(-1));
   for(const b of [...newButtons,'🗣 Logoped va defektolog','📚 Bolalar ta’limi','🧸 Enagalik xizmati'])assert.ok(menu.includes(b),b);
   assert.ok(!menu.some(b=>/Qarovchi|Defektolog xizmati|Bolalar uchun yordam|Enaga topish/.test(b)));
   await hook('🚰 Santexnik');assert.match(messages.at(-1).text,/kamida 10 belgi/);
   await hook('Oshxonadagi kran oqyapti, ertaga ertalab usta kerak.');assert.match(messages.at(-1).text,/Yo‘nalish: Santexnik/);
   await hook('✅ Roziman, yuborish');assert.ok(messages.some(m=>m.text?.includes('Murojaatingiz qabul qilindi')));
  });
  assert.deepEqual((await pg.query('SELECT category FROM cases')).rows.map(r=>r.category),['plumber']);
 }finally{await pg.close();}
});

test('migration 021 moves removed services onto their replacements, including choices from old bot keyboards',async()=>{
 const pg=new PGlite({extensions:{pgcrypto}});
 try{
  await pg.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  for(const f of ['supabase-schema.sql','migrations/002_accounts_notifications.sql','migrations/006_telegram_recovery.sql','migrations/008_telegram_contact_recovery.sql','migrations/009_telegram_recovery_retries.sql','migrations/010_telegram_cases.sql','migrations/014_request_subscription_access.sql','migrations/015_telegram_request_access.sql','migrations/018_telegram_contact_account.sql','migrations/020_new_service_categories.sql'])await pg.exec(await readFile(f,'utf8'));
  await pg.exec(`
   INSERT INTO partners(name,phone,address,category,hours,region,price,contract_status) VALUES
    ('Defektolog Aziza','+998901111121','Qarshi','defectology','09:00-18:00','Qashqadaryo',0,'active'),
    ('Qarovchi Malika','+998901111122','Qarshi','care','09:00-18:00','Qashqadaryo',0,'active'),
    ('Repetitor Anvar','+998901111123','Qarshi','children','09:00-18:00','Qashqadaryo',0,'active');
   INSERT INTO users(login,name,phone,password_hash,role,telegram_chat_id) VALUES ('bot-client','Bot client','+998901111111','test','client',111);`);
  await pg.exec(await readFile('migrations/021_service_catalog_update.sql','utf8'));
  assert.deepEqual((await pg.query('SELECT category FROM partners ORDER BY id')).rows.map(r=>r.category),['speech','elderly','children']);
  const act=async(message,action)=>(await pg.query('SELECT zar_telegram_case_action(111,$1,$2,$3) AS r',[message,action,''])).rows[0].r.state;
  assert.equal(await act(1,'new'),'category');
  assert.equal(await act(2,'category:defectology'),'description');
  assert.equal((await pg.query('SELECT category FROM telegram_case_drafts WHERE chat_id=111')).rows[0].category,'speech');
  assert.equal(await act(3,'new'),'category');
  assert.equal(await act(4,'category:care'),'description');
  assert.equal((await pg.query('SELECT category FROM telegram_case_drafts WHERE chat_id=111')).rows[0].category,'elderly');
  assert.equal(await act(5,'new'),'category');
  assert.equal(await act(6,'category:plumber'),'description');
 }finally{await pg.close();}
});

test('with only migration 020 the bot keeps the December services off its menu instead of refusing them',async()=>{
 const {pg,messages,hook}=await bot(20);
 try{
  await withTelegram(messages,async()=>{
   await hook('🗂 Xizmatlar');assert.ok(!messages.at(-1).text.includes('Santexnik'));assert.ok(messages.at(-1).text.includes('Logoped va defektolog'));
   await hook('/new');const menu=buttons(messages.at(-1));
   assert.ok(!menu.some(b=>newButtons.includes(b)));assert.ok(menu.includes('🗣 Logoped va defektolog')&&menu.includes('💆 Massaj xizmati'));
   // A typed name cannot slip through: the category step simply asks again.
   await hook('🚰 Santexnik');assert.match(messages.at(-1).text,/Qaysi yo‘nalishda/);
   await hook('⚖️ Huquqiy maslahat');assert.match(messages.at(-1).text,/kamida 10 belgi/);
  });
 }finally{await pg.close();}
});

test('before migration 020 the bot also hides Logoped va defektolog and Massaj',async()=>{
 const {pg,messages,hook}=await bot(0);
 try{
  await withTelegram(messages,async()=>{
   await hook('/new');const menu=buttons(messages.at(-1));
   assert.ok(!menu.some(b=>/Logoped|Massaj|Santexnik|Elektrik|Oshpaz|Dasturxon/.test(b)));assert.ok(menu.includes('⚖️ Huquqiy maslahat'));
   await hook('🗣 Logoped va defektolog');assert.match(messages.at(-1).text,/Qaysi yo‘nalishda/);
  });
 }finally{await pg.close();}
});
