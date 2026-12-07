import {HttpError,query} from './db.mjs';
import {requireRole} from './security.mjs';
import {fail} from './validation.mjs';

// Only the director deletes requests, and deleting is permanent: the request's history,
// files, notes, partner records and notifications go with it (the database cascades them).
// Requests that used a subscription or package consultation stay, so a used benefit is
// never handed back. Bulk removal never touches today's requests.
const batchSize=200;

// The calendar date in Tashkent (UTC+5, no daylight saving time).
export const tashkentToday=(now=new Date())=>new Date(now.getTime()+5*3600e3).toISOString().slice(0,10);

function cutoff(value,now){
 const date=String(value||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))fail('Sanani tanlang.');
 const at=new Date(`${date}T00:00:00+05:00`);
 if(Number.isNaN(at.getTime())||tashkentToday(at)!==date)fail('Sana noto‘g‘ri.');
 if(date>tashkentToday(now))fail('Bugungi murojaatlarni birdaniga o‘chirib bo‘lmaydi. Bugungi yoki undan oldingi sanani tanlang.');
 return at.toISOString();
}

// Requests among `ids` that used a subscription or package consultation.
async function benefitCases(db,ids){
 if(!ids.length)return new Set();
 const filter=query({select:'case_id',case_id:`in.(${ids.join(',')})`});
 const [subscriptions,packages]=await Promise.all([db('subscription_usage',{query:filter}),db('package_usage',{query:filter})]);
 return new Set([...subscriptions,...packages].map(row=>Number(row.case_id)));
}

// Walks the requests created before the cutoff in id order, a batch at a time.
async function sweep(db,before,remove){
 let last=0,count=0,kept=0;
 for(;;){
  const rows=await db('cases',{query:query({select:'id',created_at:`lt.${before}`,id:`gt.${last}`,order:'id.asc',limit:batchSize})});
  if(!rows.length)break;
  last=Number(rows.at(-1).id);
  const ids=rows.map(row=>Number(row.id)),held=await benefitCases(db,ids),free=ids.filter(id=>!held.has(id));
  kept+=held.size;
  if(remove&&free.length)count+=(await db('cases',{method:'DELETE',query:query({select:'id',id:`in.(${free.join(',')})`})})).length;
  else count+=free.length;
  if(rows.length<batchSize)break;
 }
 return {count,kept};
}

async function deleteOne(db,id,body){
 const [request]=await db('cases',{query:query({select:'id,number',id:`eq.${id}`,limit:1})});
 if(!request)throw new HttpError(404,'Murojaat topilmadi.');
 const label=request.number||String(request.id);
 // Typing the number guards against deleting the wrong request by a stray tap.
 if(String(body.number||'').trim().toUpperCase()!==label.toUpperCase())fail(`Tasdiqlash uchun murojaat raqamini to‘liq yozing: ${label}`);
 if((await benefitCases(db,[Number(request.id)])).size)throw new HttpError(409,'Bu murojaatda obuna yoki paket maslahati ishlatilgan, shuning uchun uni o‘chirib bo‘lmaydi. Kerak bo‘lsa, bekor qiling.');
 await db('cases',{method:'DELETE',query:query({select:'id',id:`eq.${request.id}`})});
 return label;
}

export async function handleCaseDeletion({path,method,user,body,url,db,now=new Date()}){
 const one=path.match(/^\/cases\/(\d+)\/delete$/);
 if(path!=='/cases/cleanup'&&!one)return undefined;
 requireRole(user,['director']);
 if(one){
  if(method!=='POST')throw new HttpError(405,'Bu usul qo‘llab-quvvatlanmaydi.');
  const id=Number(one[1]);
  if(!Number.isSafeInteger(id)||id<1)fail('ID noto‘g‘ri.');
  const number=await deleteOne(db,id,body);
  console.log(JSON.stringify({event:'case_deleted',actorId:user.id,caseId:id}));
  return {deleted:number};
 }
 if(method==='GET'){
  const before=cutoff(url.searchParams.get('before'),now);
  const {count,kept}=await sweep(db,before,false);
  return {deletable:count,kept};
 }
 if(method==='POST'){
  if(body.confirm!==true)fail('O‘chirishni tasdiqlang: «Qaytarib bo‘lmasligini tushunaman» belgisini qo‘ying.');
  const before=cutoff(body.before,now);
  const {count,kept}=await sweep(db,before,true);
  console.log(JSON.stringify({event:'cases_deleted',actorId:user.id,before,count,kept}));
  return {deleted:count,kept};
 }
 throw new HttpError(405,'Bu usul qo‘llab-quvvatlanmaydi.');
}
