# Google нэвтрэлт

7K өөрийн users/sessions бүртгэлээ хадгална. Google нь нэвтрэх нэмэлт сонголт; Strava болон имэйл/нууц үгийн нэвтрэлт хэвээр.

## Тохиргоо

`p-7k-club → Environment`:

- `GOOGLE_CLIENT_ID`: Google Cloud дахь Web application OAuth client ID.
- `GOOGLE_CLIENT_SECRET`: тухайн client-ийн нууц түлхүүр.
- `GOOGLE_REDIRECT_URI`: сонголттой; нийтэд нээлттэй HTTPS домэйн + `/auth/google/callback`. Өгөөгүй үед HTTPS проксигийн дамжуулсан нийтийн домэйноос (`x-forwarded-host`) байгуулна.

Google Cloud → OAuth client → Authorized redirect URIs-д preview-ийн `https://cdfc7b97.dev.sea.maestroliving.app/auth/google/callback` болон бодит сайтын өөрийн буцах хаягийг тус бүр бүртгэнэ. Туршилт ба production-ийн түлхүүрүүдийг тус тусын орчинд тохируулна. Consent screen testing горимтой бол зөвшөөрсөн test users-ийг Google талд нэмнэ.

### Google буцах хаягийг зөвшөөрөх

Google-ийн хуудас буцах хаягийг хүлээн зөвшөөрөхгүй байвал **Google Cloud → Google Auth Platform → Clients → тухайн Web client → Authorized redirect URIs** хэсэгт дараах бүтэн хаягийг нэмээд хадгална:

`https://cdfc7b97.dev.sea.maestroliving.app/auth/google/callback`

Домэйн дангаараа хангалтгүй; `/auth/google/callback` зам хамт орно. Энэ хаяг нь client secret-ийг хадгалсан тэр OAuth client-ийн тохиргоонд байх ёстой. Аппын буцах хаягийг өөр сайтынх болгож тойрохгүй.

Тохиргоогүй үед Google товч хоёр горимд харагдах боловч идэвхгүй. Түлхүүр серверт л байна; browser-т зөвхөн configured boolean очно.

## Урсгал

1. Google-ээр нэвтрэх/бүртгүүлэх нь ижил баталгаажуулалт ашиглана. Зөвхөн `openid email profile` зөвшөөрөл хүснэ.
2. Өмнө холбосон Google `sub` бол өөрийн 7K ID-д нэвтэрнэ.
3. Шинэ Google бүртгэл бол нэр, баталгаажсан имэйл урьдчилан бөглөгдөнө; хүн 7K нууц үгээ сонгож бүртгэлээ дуусгана.
4. Ижил имэйлтэй 7K данс байгаа бол өмнөх 7K нууц үгээрээ баталгаажуулж, «Нэвтрээд Google холбох» дарна. Зөвхөн имэйл таарснаар данс нэгтгэхгүй.
5. `remember` ба аюулгүй `next` зам хадгалагдана. Зөвшөөрлийг цуцалсан, хугацаа дууссан үед нэвтрэх хуудаснаас дахин оролдоно.

## Хамгаалалт ба шалгалт

10 минутын, нэг удаа ашиглах state; httpOnly/Secure/SameSite=Lax browser cookie; PKCE S256; OIDC nonce. Google JWKS-ээр RS256 гарын үсэг, issuer, audience, хугацаа, nonce, баталгаажсан имэйл шалгана. Google access/refresh токен хадгалахгүй. Түр зөвшөөрөл болон pending signup Postgres-д хугацаатай байна; бүртгэл холбохдоо transaction ба unique subject/user constraints ашиглана.

`pnpm test:auth` нь Google ба Strava-ийн аюулгүй байдлын тестүүдийг ажиллуулна. Өгөгдлийн тестүүд rollback хийнэ. Бодит Google зөвшөөрлийг client-ийн тохиргоо хийсний дараа шалгана.

## Нэвтрэх хуудасны хамт олон

`src/content/auth-community.ts`-д клубын өөрийн зурагны URL, alt болон гишүүний нэртэй бодит сэтгэгдлүүд орно. Одоогоор зураг, сэтгэгдэл ирээгүй тул хоосон. Зохиомол эшлэл, нэр эсвэл үнэлгээ нэмэхгүй.
