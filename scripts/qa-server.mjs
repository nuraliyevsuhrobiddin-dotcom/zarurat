// Isolated browser QA. Never loads .env or connects to the production database.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { createLocalServer } from '../server/local.mjs';
import { createHandler } from '../server/api.mjs';
import { testDatabase } from '../tests/helpers/database.mjs';

const port=Number(process.env.QA_PORT||3101),host=process.env.QA_HOST||'127.0.0.1';
const env={PUBLIC_ORIGIN:process.env.QA_ORIGIN||`http://127.0.0.1:${port}`,SESSION_SECRET:'isolated-browser-qa-secret',FEATURE_STAGE2:'true',SUPABASE_URL:'qa',SUPABASE_SERVICE_ROLE_KEY:'qa'};
if(process.env.QA_PAYME==='true')Object.assign(env,{FEATURE_PAYME:'true',PAYME_MODE:'test',PAYME_MERCHANT_ID:'qa-only-merchant',PAYME_TEST_KEY:'qa-only-test-key'});
const pg=new PGlite({extensions:{pgcrypto}});
await pg.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
await pg.exec(await readFile('supabase-schema.sql','utf8'));
await pg.exec(await readFile('migrations/002_accounts_notifications.sql','utf8'));
await pg.exec(await readFile('migrations/003_intake_clarification.sql','utf8'));
if(process.env.QA_PAYME==='true'){
 await pg.exec(await readFile('migrations/004_payme.sql','utf8'));
 await pg.exec(await readFile('migrations/005_payme_sandbox_errors.sql','utf8'));
}
await pg.exec(await readFile('migrations/006_telegram_recovery.sql','utf8'));
await pg.exec(await readFile('migrations/007_telegram_registration.sql','utf8'));
await pg.exec(await readFile('migrations/008_telegram_contact_recovery.sql','utf8'));
await pg.exec(await readFile('migrations/009_telegram_recovery_retries.sql','utf8'));
await pg.exec(await readFile('migrations/010_telegram_cases.sql','utf8'));
await pg.exec(await readFile('migrations/011_active_coordinator_assignment.sql','utf8'));
if(process.env.QA_PAYME==='true')await pg.exec(await readFile('migrations/012_single_benefit.sql','utf8'));
await pg.exec(await readFile('migrations/013_partner_service_permissions.sql','utf8'));
await pg.exec(await readFile('migrations/014_request_subscription_access.sql','utf8'));
await pg.exec(await readFile('migrations/015_telegram_request_access.sql','utf8'));
await pg.exec(await readFile('migrations/016_phone_coordination.sql','utf8'));
await pg.exec(await readFile('migrations/017_manual_subscription_payment.sql','utf8'));
await pg.exec(await readFile('migrations/018_telegram_contact_account.sql','utf8'));
await pg.exec(await readFile('migrations/019_partner_profiles.sql','utf8'));
await pg.exec(await readFile('migrations/020_new_service_categories.sql','utf8'));
await pg.exec(await readFile('migrations/021_service_catalog_update.sql','utf8'));
await pg.exec(await readFile('migrations/022_web_calls.sql','utf8'));
await pg.exec(`
 INSERT INTO partners(name,phone,address,category,hours,region,price,contract_status)
 VALUES('QA hamkor','+998901111115','QA Qarshi','legal','09:00-18:00','Qashqadaryo',0,'active');
 INSERT INTO users(login,name,phone,password_hash,role,partner_id) VALUES
 ('qa-director','QA Rahbar','+998901111111',extensions.crypt('qa-password-2026',extensions.gen_salt('bf',4)),'director',NULL),
 ('qa-operator','QA Koordinator','+998901111112',extensions.crypt('qa-password-2026',extensions.gen_salt('bf',4)),'operator',NULL),
 ('qa-client','QA Mijoz','+998901111113',extensions.crypt('qa-password-2026',extensions.gen_salt('bf',4)),'client',NULL),
 ('qa-partner','QA Hamkor','+998901111114',extensions.crypt('qa-password-2026',extensions.gen_salt('bf',4)),'partner',1);
 SELECT zar_create_request('{"name":"QA Mijoz","phone":"+998901111113","region":"Qashqadaryo","category":"legal","description":"QA oilaviy huquqiy yordam","preferred_time":"Istalgan vaqt","attachments":[]}',3);
 SELECT zar_save_package(3,'Komfort',now()+interval '1 year',5,'["QA Mijoz"]');
`);
if(process.env.QA_SUBSCRIPTIONS==='true'&&process.env.QA_PAYME==='true')await pg.exec(`
 INSERT INTO payment_orders(client_id,tier,amount,members,terms,mode,status)
 VALUES(3,'STANDARD',9900000,'["QA Mijoz"]','{"legalConsultations":2,"psychologicalConsultations":1,"businessConsultations":0}','live','paid');
 INSERT INTO family_subscriptions(order_id,client_id,tier,mode,members,terms,starts_at,expires_at)
 SELECT id,client_id,tier,mode,members,terms,now()-interval '1 day',now()+interval '29 days' FROM payment_orders;
`);
const server=createLocalServer(createHandler({db:testDatabase(pg),env}));
server.listen(port,host,()=>console.log(`Isolated QA: ${env.PUBLIC_ORIGIN} (qa-director / qa-password-2026; other roles qa-operator, qa-client; qa-partner sign-in is refused)`));
async function close(){server.close();await pg.close();process.exit(0);}
process.on('SIGINT',close);process.on('SIGTERM',close);
