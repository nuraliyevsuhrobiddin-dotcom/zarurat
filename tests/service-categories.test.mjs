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

// Logoped, Defektolog and Massaj join the catalogue (migration 020 for the Telegram bot).
const added={speech:'Logoped xizmati',defectology:'Defektolog xizmati',massage:'Massaj xizmati'};

test('every service has a title, description, icon, group and page, including the three new ones',async()=>{
 for(const [id,name] of Object.entries(added))assert.equal(publicConfig.categories.find(c=>c.id===id)?.name,name);
 const app=await readFile('public/app.js','utf8');
 const grouped=mobileCategoryGroups.flatMap(g=>g.ids);
 assert.equal(new Set(grouped).size,grouped.length);
 for(const {id} of publicConfig.categories){
  assert.equal(categoryTitles[id]?.length,2,id);
  assert.ok(serviceContent[id]?.summary?.every(Boolean)&&serviceContent[id].detail.length===2,id);
  assert.ok(categoryIcons[id]&&new RegExp(`[ {,]${categoryIcons[id]}:'`).test(app),id);
  assert.ok(grouped.includes(id),id);
  assert.ok(serviceSlugs[id],id);
 }
 assert.equal(new Set(Object.values(serviceSlugs)).size,publicConfig.categories.length);
 assert.match(mobileSectionDescriptions.services[0],new RegExp(`^${publicConfig.categories.length} `));
 assert.ok(serviceMatches('speech',added.speech,serviceContent.speech.detail[0],'nutq'));
 assert.ok(serviceMatches('defectology',added.defectology,serviceContent.defectology.detail[0],'autizm'));
 assert.ok(serviceMatches('massage',added.massage,serviceContent.massage.detail[0],'uqalash'));
 assert.equal(partnerInput({name:'Massajchi Aziza',phone:'+998905555555',address:'Qarshi, Mustaqillik 1',category:'massage',hours:'09:00-18:00',region:'Qashqadaryo',price:100000,contractStatus:'active'}).category,'massage');
});

async function bot(withMigration){
 const pg=new PGlite({extensions:{pgcrypto}});
 await pg.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
 const files=['supabase-schema.sql','migrations/002_accounts_notifications.sql','migrations/006_telegram_recovery.sql','migrations/008_telegram_contact_recovery.sql','migrations/009_telegram_recovery_retries.sql','migrations/010_telegram_cases.sql','migrations/014_request_subscription_access.sql','migrations/015_telegram_request_access.sql','migrations/018_telegram_contact_account.sql'];
 if(withMigration)files.push('migrations/020_new_service_categories.sql','migrations/020_new_service_categories.sql');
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

test('with migration 020 the bot offers Logoped, Defektolog and Massaj and records the choice',async()=>{
 const {pg,messages,hook}=await bot(true);
 try{
  await withTelegram(messages,async()=>{
   await hook('🗂 Xizmatlar');for(const name of Object.values(added))assert.ok(messages.at(-1).text.includes(name));
   await hook('/new');const menu=buttons(messages.at(-1));
   assert.ok(menu.includes('🗣 Logoped xizmati')&&menu.includes('🧩 Defektolog xizmati')&&menu.includes('💆 Massaj xizmati'));
   await hook('🗣 Logoped xizmati');assert.match(messages.at(-1).text,/kamida 10 belgi/);
   await hook('Besh yoshli o‘g‘limga logoped kerak, «r» harfini aytolmaydi.');assert.match(messages.at(-1).text,/Yo‘nalish: Logoped xizmati/);
   await hook('✅ Roziman, yuborish');assert.ok(messages.some(m=>m.text?.includes('Murojaatingiz qabul qilindi')));
  });
  assert.deepEqual((await pg.query('SELECT category FROM cases')).rows.map(r=>r.category),['speech']);
 }finally{await pg.close();}
});

test('before migration 020 the bot keeps the new services off its menu instead of refusing them',async()=>{
 const {pg,messages,hook}=await bot(false);
 try{
  await withTelegram(messages,async()=>{
   await hook('🗂 Xizmatlar');assert.ok(!messages.at(-1).text.includes('Logoped'));assert.ok(messages.at(-1).text.includes('Huquqiy maslahat'));
   await hook('/new');const menu=buttons(messages.at(-1));
   assert.ok(!menu.some(b=>/Logoped|Defektolog|Massaj/.test(b)));assert.ok(menu.includes('⚖️ Huquqiy maslahat'));
   // An old keyboard or typed name cannot slip through: the category step simply asks again.
   await hook('🗣 Logoped xizmati');assert.match(messages.at(-1).text,/Qaysi yo‘nalishda/);
   await hook('⚖️ Huquqiy maslahat');assert.match(messages.at(-1).text,/kamida 10 belgi/);
  });
 }finally{await pg.close();}
});
