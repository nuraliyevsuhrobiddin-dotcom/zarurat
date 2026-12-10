# ZARURIYAT

Xizmatlarni koordinator orqali tashkil etish va murojaatni natijagacha kuzatish platformasi.

## Arxitektura

Brauzer ' bir xil domen /api ' Node.js server ' Supabase PostgreSQL.
Frontend statik HTML/CSS/JS; server Vercel Function yoki mahalliy Node.js.
Brauzer bazaga to'g'ridan-to'g'ri ulanmaydi. Service-role kalit faqat serverda.

- Parollar pgcrypto bcrypt bilan xeshlanadi; eski oddiy parollar migratsiyada xeshlanadi.
- 12 soatlik sessiya: HttpOnly, SameSite=Lax, HTTPS'da Secure cookie; bazada token xeshi.
- Mijoz faqat o'z murojaatini ko'radi. Ichki qaydlar staff uchun.
- Hamkorlar saytga kirmaydi. Koordinator yangi murojaat bo'yicha mijozga qo'ng'iroq qiladi,
  kerakli hamkor bilan telefon orqali kelishadi va murojaatni o'zi yopadi.
- Ochiq kuzatish raqam va kriptografik maxfiy kod bilan; kod URL'ga yozilmaydi.
- SQL amallari murojaat, fayllar, tarix va xabar navbatini tranzaksiyada saqlaydi.
- Paketning muddati, mijozga tegishliligi va limiti bazada tekshiriladi.
- Ro'yxatdan o'tgan hisob doim client; rahbar avtomatik tayinlanmaydi.

## Ishga tushirish

Node.js 24 talab qilinadi. Yangi bazada `supabase-schema.sql`; mavjud bazada
`migrations/001_secure_server.sql` ni Supabase SQL Editor orqali bajaring.
So'ng `.env.example` asosida `.env` tayyorlang va `npm install`, `npm start`.
Statik `serve public` backend funksiyalarini ishlatmaydi.

To'liq ko'rsatma: [joylashtirish va migratsiya](docs/ISHGA-TUSHIRISH.md).
Payme to‘lovi va oylik tariflar: [sozlash, test va ishga tushirish](docs/PAYME-ISHGA-TUSHIRISH.md). Kalitlar uchun `.env` va `.env.example` da bo‘sh maydonlar bor.
Tekshirish: `npm test` ' Node API va PostgreSQL/PGlite integratsion testlar.

Google uchun ochiq xizmat sahifalari, sitemap va aloqa ma’lumotlarini qayta yaratish:
`npm run build:search`. Chiqarishdan oldin `npm test` va `npm run check:ready` bajariladi.
Local account-registration QA server:
`node scripts/qa-registration.mjs`.

`.env*`, `artifacts/`, `.cache/`, `.vercel/`, mahalliy baza va `node_modules/`
GitHub’ga kiritilmaydi. `.env.example` sozlash uchun namuna sifatida saqlanadi.
`public/google*.html` Google egalik tasdig‘i fayli; uni saytdan olib tashlamang.

Qarshidagi dastlabki murojaat formasi ism, telefon va vaziyatning qisqacha bayonini
so‘raydi. Koordinator keyingi ma’lumotlarni kabinetda aniqlashtiradi.
Mavjud baza uchun `migrations/003_intake_clarification.sql` kerak.
`npm run check:ready` bazaga faqat o‘qish orqali tayyorlikni tekshiradi;
`npm run qa` jonli bazadan ajratilgan brauzer sinov serverini ochadi.
Paketlar barcha ekranlarda STANDARD, COMFORT va PREMIUM nomlari bilan ko‘rsatiladi.

Mavjud bazada yangi server joylashtirilishidan **oldin** `migrations/016_phone_coordination.sql`
bajarilishi kerak: u murojaatni hamkor xizmatisiz yopishga ruxsat beradi va hamkor
sessiyalarini tugatadi. Aks holda koordinator murojaatni yopa olmaydi.

Payme'dan tashqari to'lov: mijoz MChJ hisob raqamiga Click, Uzum, bank ilovasi orqali
yoki markazda naqd/terminal orqali to'laydi; koordinator pul tushganini tekshirib,
«Mijozlar» bo'limida obunani yoqadi. Xato yoqilgan, ishlatilmagan obunani faqat rahbar
bekor qiladi. Buning uchun 016 dan keyin `migrations/017_manual_subscription_payment.sql`
kerak. Rekvizitlar `public/site-content.js` dagi `bank` maydonlariga yoziladi; bo'sh
bo'lsa mijozga rekvizitni koordinatordan so'rash aytiladi.

Xizmatlar katalogi (2026-yil dekabr): Santexnik, Elektrik, Oshpaz xizmati va Dasturxon servirovkasi qo‘shildi;
Logoped va Defektolog bitta «Logoped va defektolog» xizmatiga birlashtirildi; «Qarovchi topish» olib tashlandi
(uning murojaat va hamkorlari «Keksalar uchun yordam»ga o‘tadi); «Bolalar uchun yordam» endi «Bolalar ta’limi»,
«Enaga topish» endi «Enagalik xizmati». Mavjud bazada `migrations/021_service_catalog_update.sql` ni bajaring:
u Telegram bot ro‘yxatini yangilaydi va eski yo‘nalishdagi hamkorlarni ko‘chiradi. Qayta bajarish xavfsiz.

Internet orqali qo‘ng‘iroq (`#call`): hisobga kirgan mijoz saytdan koordinatorga ovozli qo‘ng‘iroq qiladi,
koordinator yoki rahbar kabinetdagi «Qo‘ng‘iroqlar» bo‘limida qabul qilishni yoqib, brauzerda javob beradi.
Ovoz brauzerlar orasida shifrlangan holda o‘tadi va yozib olinmaydi; server faqat ulanish ma’lumotini
almashtiradi. Hech kim onlayn bo‘lmasa yoki javob berilmasa, Telegram ulangan xodimlarga «qayta qo‘ng‘iroq
qiling» xabari boradi (faqat ism, telefon kabinetda). `migrations/022_web_calls.sql` ni 021 dan keyin bajaring.
Mobil internet va qattiq tarmoqlarda ulanish ishonchli bo‘lishi uchun ixtiyoriy Cloudflare TURN kalitini
`CLOUDFLARE_TURN_KEY_ID` va `CLOUDFLARE_TURN_API_TOKEN` ga yozing; bo‘lmasa faqat STUN ishlatiladi.
Qabul yoqilgan har bir kabinet har 5 soniyada serverga so‘rov yuboradi (soatiga ~720 ta).

## Chegaralar

Telegram botda har kim saytdagidek murojaat qoldiradi: bir marta raqamini yuboradi,
Telegram uni tasdiqlaydi va mijoz hisobi ochiladi yoki ulanadi. Menyu, kuzatish va baholash:
[sozlash va buyruqlar](docs/TELEGRAM-BOT.md). 010, 015, 018 migratsiyalar talab qilinadi; bot murojaatlari sukut bo‘yicha yoqiq
(`FEATURE_TELEGRAM_CASES=false` o‘chiradi). Saytda murojaat yuborish uchun hisob kerak:
kirmagan foydalanuvchi ro‘yxatdan o‘tishga yo‘naltiriladi va keyin formaga qaytadi.

Telegramga oldindan bog‘lanmagan mijozlar parolni tiklash oynasidagi bot
havolasidan o‘tib, o‘z kontaktini ulashishi mumkin. Buning uchun
006 dan keyin `migrations/008_telegram_contact_recovery.sql`, keyin
`migrations/009_telegram_recovery_retries.sql` ni qo‘llang.
Raqam hisobdagiga mos va yagona bo‘lishi kerak. Xodimlar va boshqa
Telegramga bog‘langan hisoblar bu usul bilan tiklanmaydi.

Telegram/SMS adapterlari, OTP bilan tiklash va hisobni bloklash tayyor, lekin
`002_accounts_notifications.sql` hamda provayder sozlamalarisiz o'chirilgan.
O'z parolini o'zgartirish faol; Payme Merchant API integratsiyasi tayyor, kalitlar va kassa sozlangach yoqiladi. Fayllar bazada base64,
3 ta va jami 2.8 MiB; haqiqiy MIME signaturasi tekshiriladi, antivirus emas.
Paket yangilash foydalanish tarixini saqlaydi; yangi billing davri avtomatik ochilmaydi.
Kabinet 50 tadan murojaat yuklaydi; qidiruv va filtrlar serverda barcha ruxsatli yozuvlarga qo'llanadi.
Maxfiylikdagi yakuniy biznes rekvizitlari, aloqa va saqlash muddati egasi tomonidan belgilanadi.

Kunlik zaxira AES-256-GCM bilan shifrlanib yopiq `zaruriyat-backups` bucketiga yoziladi.
Bu mantiqiy dastur zaxirasi; PostgreSQL PITR o'rnini bosmaydi. Tiklash uchun
`BACKUP_ENCRYPTION_KEY` alohida xavfsiz saqlanishi zarur. Eski nusxalar avtomatik o'chirilmaydi.
