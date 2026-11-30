// Partner photo and general information (migration 019). Photos are stored as small
// data URLs and served to staff as images; lists carry only a short versioned URL.
// Until the migration is applied, partners still save without these two fields.
import {createHash} from 'node:crypto';
import {HttpError,query} from './db.mjs';
import {text,fail} from './validation.mjs';

const maxPhotoBytes=300*1024;
const signatures={
 jpeg:b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff,
 png:b=>b.subarray(0,4).equals(Buffer.from([0x89,0x50,0x4e,0x47])),
 webp:b=>b.subarray(0,4).toString('latin1')==='RIFF'&&b.subarray(8,12).toString('latin1')==='WEBP'
};

export function decodePhoto(value){
 const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(value||''));
 if(!match)return null;
 const bytes=Buffer.from(match[2],'base64');
 if(!bytes.length||bytes.length>maxPhotoBytes||!signatures[match[1]](bytes))return null;
 return {type:`image/${match[1]}`,bytes};
}

// Fields absent from the request stay as they are. photo: a data URL sets it,
// 'remove' clears it, 'keep' or nothing leaves it.
export function partnerProfileInput(body){
 const profile={};
 if(body.about!==undefined){
  const about=typeof body.about==='string'?body.about.trim():'';
  profile.about=about?text(about,'Umumiy ma’lumot',1,1000):'';
 }
 if(body.photo==='remove')profile.photo=null;
 else if(body.photo!==undefined&&body.photo!=='keep'&&body.photo!==''){
  if(!decodePhoto(body.photo))fail('Rasm JPG, PNG yoki WEBP bo‘lishi va 300 KB dan oshmasligi kerak.');
  profile.photo=body.photo;
 }
 return profile;
}

async function profilesReady(db){
 try{return await db('rpc/zar_partner_profiles_ready',{method:'POST',body:{}})===true;}catch{return false;}
}

// Adds the photo and description to a partner row when the database can store them.
export async function withProfile(db,row,body){
 const profile=partnerProfileInput(body);
 if(await profilesReady(db))return {...row,...profile};
 if(profile.about||typeof profile.photo==='string')throw new HttpError(503,'Rasm va umumiy ma’lumotni saqlash uchun bazani yangilash kerak (migrations/019_partner_profiles.sql). Qolgan ma’lumotlarni rasmsiz saqlang.');
 return row;
}

// What staff receive: never the photo data itself, only a URL that changes with the photo.
export function partnerView(p){
 const {photo,...rest}=p;
 const version=photo?createHash('sha256').update(photo).digest('hex').slice(0,12):'';
 return {...rest,contractStatus:p.contract_status,about:p.about||'',photoUrl:photo?`/api/partners/${p.id}/photo?v=${version}`:''};
}

export async function partnerPhoto(db,id){
 const [partner]=await db('partners',{query:query({select:'id,photo',id:`eq.${id}`,limit:'1'})});
 const image=partner?.photo?decodePhoto(partner.photo):null;
 if(!image)throw new HttpError(404,'Rasm topilmadi.');
 return image;
}
