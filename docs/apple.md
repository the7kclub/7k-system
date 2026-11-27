# Apple-ээр нэвтрэх

7K нь өөрийн users/sessions бүртгэлээ ашиглана. Apple нь нэмэлт нэвтрэх арга. Бүртгүүлэх болон нэвтрэх горимд Google, Apple, Strava гурван товч байна; Apple-ийн тохиргоо хийгдээгүй үед товч ил боловч идэвхгүй.

## Apple Developer тохиргоо

Sign in with Apple идэвхтэй App ID-тай холбогдсон **Services ID** үүсгэж, Web Authentication тохиргоонд сайтын домэйн болон Return URL-ийг бүртгэнэ:

`https://cdfc7b97.dev.sea.maestroliving.app/auth/apple/callback`

Бодит сайтын домэйн/буцах хаягийг Apple талд мөн тусад нь нэмнэ. Sign in with Apple эрхтэй private key (.p8) үүсгэнэ.

`p-7k-club → Environment` хэсэгт:

- `APPLE_CLIENT_ID`: Web Services ID (App ID эсвэл bundle ID-гаар орлуулахгүй).
- `APPLE_TEAM_ID`: Apple Developer Team ID.
- `APPLE_KEY_ID`: Sign in with Apple key-ийн ID.
- `APPLE_PRIVATE_KEY`: .p8 файлын бүтэн PKCS8 PEM агуулга. Жинхэнэ мөр шилжилт болон literal `\n` хоёуланг дэмжинэ.
- `APPLE_REDIRECT_URI`: сонголттой; өгөөгүй үед HTTPS проксигийн нийтийн домэйноос `/auth/apple/callback` байгуулна.

Private key зөвхөн сервер уншина. Сервер Apple-д зориулсан ES256 client-secret JWT-г 10 минутын хугацаатай үүсгэнэ; browser-т дамжуулахгүй. Production-д тухайн орчны тохиргоог ашиглана.

## Нэвтрэх урсгал

1. `response_type=code`, `response_mode=query` ашиглан Apple identity баталгаажуулна. Name/email scope хүсэхгүй тул GET callback хэрэглэж, нэг TanStack аппын server functions дотор бүх баталгаажуулалт хийгдэнэ.
2. Apple JWKS-ээр ID token-ийн RS256 гарын үсэг, issuer, audience, хугацаа, nonce ба subject-ийг шалгана. Имэйл ирээгүй ч баталгаажсан subject нь нэвтрэлтийн эх үүсвэр байна.
3. Өмнө холбосон Apple subject бол өөрийн 7K ID-д шууд нэвтэрнэ.
4. Шинэ Apple identity бол 7K нэр/имэйл/нууц үгээ бөглөж бүртгэлээ дуусгана. Баталгаажсан имэйл ирсэн бол зөвхөн анхны санал болгож бөглөнө; ижил имэйлээр данс автоматаар нэгтгэхгүй.
5. Өмнө 7K бүртгэлтэй хүн Нэвтрэх горим сонгож, 7K имэйл/нууц үгээрээ баталгаажуулан «Нэвтрээд Apple холбох» дарна. Apple-ийн private relay имэйл нь 7K имэйлтэй ижил байх шаардлагагүй.
6. Түр state нь browser cookie-тэй холбогдсон, нэг удаагийн, 10 минутын хугацаатай. Дараа нь тусдаа pending proof-ийг httpOnly/Secure/SameSite=Lax cookie-оор эзэмшинэ. Данс холбох ба proof хэрэглэх үйлдэл нэг transaction-д байна.

Access/refresh токен хадгалахгүй. Имэйл/нууц үг, Google, Strava нэвтрэлт хэвээр. Хугацаа дууссан эсвэл цуцалсан зөвшөөрлийг дахин ашиглахгүй.

## Шалгалт

`pnpm test:auth` нь Apple, Google, Strava-ийн тестүүдийг ажиллуулна. Apple-ийн гарын үсэг/issuer/audience/nonce/expiry, ES256 client assertion, fixed token endpoint, state/pending replay ба ownership шалгалттай. DB fixtures rollback хийнэ. Бодит Apple зөвшөөрлийг дээрх тохиргоонуудыг оруулсны дараа шалгана.
