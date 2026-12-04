import {randomBytes} from "node:crypto";
import type {Knex}   from "knex";
import {db}          from "../src/server/db";
import {addDays, ubMoment} from "../src/server/club";

/**
 * The club's sample data — runners, events, attendance, challenges, races,
 * products — every row is_demo = true. Seeded ONCE: the app_meta marker
 * stays after an admin clears the samples, so they never come back.
 *
 * The dates are fixed around the club's sample week (Saturday 2026-11-28),
 * and the «random» is a seeded generator, so every database gets the same.
 */
const MARKER = "demo_seeded";

const NEXT_SATURDAY = "2026-11-28";

// Mulberry32 — small, seeded, the same sequence every time.
function generator(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const NAMES = [
  "Тэмүүлэн Г.", "Анужин Э.", "Билгүүн О.", "Хулан Д.", "Батбаяр Ц.",
  "Сарнай Т.", "Энхжин М.", "Төгөлдөр Н.", "Мөнхзул А.", "Гантулга Б.",
  "Ариунаа С.", "Отгонбаяр Ж.", "Нандин Х.", "Бат-Эрдэнэ Л.", "Солонго Р.",
  "Ганбаатар П.", "Уянга Ч.", "Даваажаргал Ш.", "Оюунчимэг Д.", "Хүслэн Г.",
  "Тэнгис О.", "Ундрах Б.", "Мишээл Э.", "Золбоо Н.", "Сувд Ц.",
  "Эрдэнэбат Т.", "Цэцэгмаа Ж.", "Бямбасүрэн А.", "Наранцэцэг Л.",
  "Жаргалсайхан М.", "Энхтуяа С.", "Баярмаа Х.", "Түвшин Д.", "Индра Б.",
  "Алтангэрэл Ч.", "Ганзориг Р.", "Сэлэнгэ О.", "Мөнх-Очир Г.", "Өнөрмаа П.",
  "Анар Т.", "Цогтбаяр Е.", "Хонгор Ш.", "Гэрэлмаа Ц.", "Амарсанаа Н.",
  "Дөлгөөн Э.", "Ширчин Ж.", "Мандах А.", "Нямдорж Б.", "Ялалт Г.",
];
const NOMIN = {name: "Номин Б.", clubNo: 427};

const PARK  = {place: "Үндэсний цэцэрлэгт хүрээлэнгийн гол хаалга",
  map: "Үндэсний цэцэрлэгт хүрээлэн, Улаанбаатар"};
const STADIUM = {place: "Төв цэнгэлдэх хүрээлэн",
  map: "Төв цэнгэлдэх хүрээлэн, Улаанбаатар"};

const SATURDAY = {
  title       : "Бямба гарагийн 7 км",
  kind        : "weekly",
  theme       : "dawn",
  place       : PARK.place,
  map_query   : PARK.map,
  distance_km : 7,
  fee_mnt     : 0,
  capacity    : 60,
  sticker     : "winter",
  description : "Долоо хоног бүрийн бямба гарагийн гүйлт. Гол хаалганы өмнө "
    + "08:50-д цуглаж, 09:00-д хөдөлнө. Хурд бүрт хөтлөгч гүйдэг тул хэн ч "
    + "ганцаараа үлдэхгүй. Барианд халуун цай хүлээж байна.",
};
const WEDNESDAY = {
  title       : "Лхагва гарагийн оройн 5 км",
  kind        : "weekly",
  theme       : "night",
  place       : STADIUM.place,
  map_query   : STADIUM.map,
  distance_km : 5,
  fee_mnt     : 0,
  capacity    : null,
  sticker     : "cup",
  description : "Ажлын дараах 5 км. Цэнгэлдэхийн гэрэлтэй замаар тайван "
    + "хурдаар гүйнэ. Гэрэл ойлгогчтой хувцас өмсөөд ирээрэй.",
};
const RACE = {
  title       : "Өвлийн 10 км уралдаан",
  kind        : "race",
  theme       : "ember",
  place       : "Үндэсний цэцэрлэгт хүрээлэн",
  map_query   : PARK.map,
  distance_km : 10,
  fee_mnt     : 35_000,
  capacity    : 150,
  sticker     : "flame",
  description : "Жилийн сүүлийн уралдаан: хэмжсэн 10 км зам, цаг хэмжилт, "
    + "дугаар, барианд халуун цай. Оролцооны хураамжийг уралдааны өдөр газар "
    + "дээр нь төлнө.",
};

const PRODUCTS = [
  {name: "Гүйлтийн цамц", price_mnt: 89_000, image_url: "/img/p-tee.png",
    sizes: ["S", "M", "L", "XL"],
    description: "Хөнгөн, хурдан хатдаг даавуутай богино ханцуйтай цамц."},
  {name: "Урт ханцуйтай дулаан цамц", price_mnt: 129_000,
    image_url: "/img/p-longsleeve.png", sizes: ["S", "M", "L", "XL"],
    description: "Дотроо зөөлөн хөвсгөртэй цамц — хүйтэнд хүрэмний доор "
      + "давхарлан өмсөнө."},
  {name: "Салхины хүрэм", price_mnt: 259_000, image_url: "/img/p-jacket.png",
    sizes: ["S", "M", "L", "XL"],
    description: "Салхи нэвтрүүлдэггүй хөнгөн хүрэм, гэрэл ойлгогч "
      + "судалтай."},
  {name: "Өвлийн өмд", price_mnt: 149_000, image_url: "/img/p-tights.png",
    sizes: ["S", "M", "L", "XL"],
    description: "Дотроо дулаалгатай, урд талдаа салхинаас хамгаалах "
      + "давхаргатай гүйлтийн өмд."},
  {name: "Малгай", price_mnt: 49_000, image_url: "/img/p-cap.png", sizes: [],
    description: "Нэг хэмжээтэй, ар талдаа тохируулгатай гүйлтийн малгай."},
  {name: "Оймс", price_mnt: 25_000, image_url: "/img/p-socks.png",
    sizes: ["36–39", "40–43", "44–46"],
    description: "Ноосон хольцтой, өсгий болон хуруундаа зузаан оймс."},
];

interface Runner {id: number; p: number; joined: Date; nomin: boolean}

export async function seedDemo(): Promise<void> {
  await db().transaction(async (trx) => {
    const fresh = await trx("app_meta")
      .insert({key: MARKER, value: new Date().toISOString()})
      .onConflict("key").ignore().returning("key");
    if (!fresh.length) return;
    await seed(trx);
    console.log("[seed] sample data added");
  });
}

async function seed(trx: Knex.Transaction): Promise<void> {
  const rand = generator(7427);
  const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)];
  const between = (a: Date, b: Date) =>
    new Date(a.getTime() + rand() * (b.getTime() - a.getTime()));
  const minutes = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
  const code = () => String(1000 + Math.floor(rand() * 9000));

  // ── runners: numbers spread 12…640, Номин holds 427 ──────────────────
  const taken = new Set((await trx("users").pluck("club_no")).map(Number));
  const numbers = new Set<number>([NOMIN.clubNo, 12, 640]);
  while (numbers.size < NAMES.length + 1)
    numbers.add(12 + Math.floor(rand() * 629));
  const pool = [...numbers].filter((n) => n !== NOMIN.clubNo);

  const people = [
    {name: NOMIN.name, clubNo: NOMIN.clubNo, nomin: true},
    ...NAMES.map((name, i) => ({name, clubNo: pool[i], nomin: false})),
  ];
  // A real runner may already hold one of these numbers: step past it.
  let spare = 641;
  for (const r of people) if (taken.has(r.clubNo)) {
    while (taken.has(spare) || numbers.has(spare)) spare += 1;
    r.clubNo = spare++;
  }

  const runners: Runner[] = [];
  for (const r of people) {
    const joined = r.nomin ? ubMoment("2026-05-18", 20, 12)
      : between(ubMoment("2025-09-01"), ubMoment("2026-10-20"));
    const [row] = await trx("users").insert({
      email         : `runner-${r.clubNo}@sample.7k.invalid`,
      name          : r.name,
      role          : "user",
      password_hash : `disabled$${randomBytes(24).toString("base64url")}`,
      club_no       : r.clubNo,
      is_demo       : true,
      created_at    : joined,
    }).returning("id");
    runners.push({id: row.id, p: 0.25 + rand() * 0.7, joined,
      nomin: r.nomin});
  }
  const nomin  = runners[0];
  const others = runners.slice(1);
  const byName = new Map(people.map((p, i) => [p.name, runners[i].id]));

  const event = async (base: object, startsAt: Date): Promise<number> => {
    const [row] = await trx("events").insert({
      ...base,
      starts_at    : startsAt,
      checkin_code : code(),
      published    : true,
      is_demo      : true,
      created_at   : minutes(startsAt, -14 * 24 * 60),
    }).returning("id");
    return row.id;
  };

  const rsvps: object[] = [];
  const attendance: object[] = [];

  // ── the past: 26 Saturdays, 8 Wednesdays ────────────────────────────
  // Номин missed three Saturdays, the last on 09-19: 23 × 7 km, a 9-week
  // streak up to 11-21.
  const nominMissed = new Set(["2026-06-27", "2026-08-08", "2026-09-19"]);
  const past: {day: string; base: typeof SATURDAY | typeof WEDNESDAY;
    hh: number; sat: boolean}[] = [];
  for (let i = 26; i >= 1; i--)
    past.push({day: addDays(NEXT_SATURDAY, -7 * i), base: SATURDAY, hh: 9,
      sat: true});
  for (let i = 8; i >= 1; i--)
    past.push({day: addDays(NEXT_SATURDAY, -7 * i - 3), base: WEDNESDAY,
      hh: 19, sat: false});
  past.sort((a, b) => a.day.localeCompare(b.day));

  for (const e of past) {
    const startsAt = ubMoment(e.day, e.hh);
    const id = await event(e.base, startsAt);
    for (const r of runners) {
      if (r.joined > startsAt) continue;
      const came = r.nomin ? e.sat && !nominMissed.has(e.day)
        : rand() < (e.sat ? r.p : r.p * 0.55);
      const noShow = !came && !r.nomin && rand() < 0.04;
      if (!came && !noShow) continue;
      const said = between(minutes(startsAt, -5 * 24 * 60),
        minutes(startsAt, -60));
      rsvps.push({event_id: id, user_id: r.id, status: "going",
        created_at: said, updated_at: said});
      if (came) attendance.push({event_id: id, user_id: r.id,
        checked_at: minutes(startsAt, e.sat ? 38 + rand() * 30
          : 26 + rand() * 18), by_user_id: null});
    }
  }

  // ── upcoming ────────────────────────────────────────────────────────
  const said = () => between(ubMoment("2026-11-17", 8), ubMoment("2026-11-26",
    7));
  // the most regular first, with a little chance in the order
  const queue = others.map((r) => ({r, k: r.p + rand() * 0.35}))
    .sort((a, b) => b.k - a.k).map((x) => x.r);
  const sign = (eventId: number, list: Runner[], status: string) => {
    for (const r of list) {
      const at = said();
      rsvps.push({event_id: eventId, user_id: r.id, status, created_at: at,
        updated_at: at});
    }
  };

  const sat28 = await event(SATURDAY, ubMoment(NEXT_SATURDAY, 9));
  sign(sat28, [nomin, ...queue.slice(0, 46)], "going");   // 47 → 13 seats
  sign(sat28, queue.slice(46, 49), "maybe");

  const wed02 = await event(WEDNESDAY, ubMoment("2026-12-02", 19));
  sign(wed02, queue.filter((_, i) => i % 3 === 1).slice(0, 14), "going");
  sign(wed02, queue.filter((_, i) => i % 3 === 2).slice(0, 4), "maybe");

  const sat05 = await event(SATURDAY, ubMoment("2026-12-05", 9));
  sign(sat05, [nomin, ...queue.slice(0, 20)], "going");

  const sat12 = await event(SATURDAY, ubMoment("2026-12-12", 9));
  sign(sat12, queue.slice(3, 12), "going");

  const race = await event(RACE, ubMoment("2026-12-19", 10));
  sign(race, [nomin, ...queue.filter((_, i) => i % 4 !== 3).slice(0, 37)],
    "going");
  sign(race, queue.filter((_, i) => i % 4 === 3).slice(0, 5), "maybe");

  for (let i = 0; i < rsvps.length; i += 1000)
    await trx("rsvps").insert(rsvps.slice(i, i + 1000));
  for (let i = 0; i < attendance.length; i += 1000)
    await trx("attendance").insert(attendance.slice(i, i + 1000));

  // ── talk on the 11-28 invite ────────────────────────────────────────
  const comments: [string, string, string][] = [
    ["Хулан Д.", "Хасах 22 хэм гэж байна. Нүүрний хамгаалалтаа мартаж "
      + "болохгүй шүү", "2026-11-24T21:14:00+08:00"],
    ["Тэмүүлэн Г.", "Анх удаа ирэх гэж байна. 6:30-ын хурдаар гүйх хүн "
      + "байна уу?", "2026-11-25T08:02:00+08:00"],
    ["Билгүүн О.", "Байна. 6:30-ын бүлгийг би хөтөлнө, гол хаалган дээр "
      + "уулзъя", "2026-11-25T08:40:00+08:00"],
    ["Анужин Э.", "Барианд хоёр термос цай авчирна",
      "2026-11-26T07:31:00+08:00"],
  ];
  await trx("event_comments").insert(comments.map(([name, body, at]) =>
    ({event_id: sat28, user_id: byName.get(name), body,
      created_at: new Date(at)})));

  const emojis = ["\ud83d\udd25", "\ud83e\udd76", "\u2615", "\ud83d\udc5f", "\ud83d\ude4c"];
  const reactions = new Map<string, object>();
  for (const r of queue.slice(0, 22)) {
    const emoji = pick(emojis);
    reactions.set(`${r.id}${emoji}`, {event_id: sat28, user_id: r.id, emoji});
  }
  reactions.set(`${nomin.id}\uD83E\uDD76`, {event_id: sat28, user_id: nomin.id,
    emoji: "\ud83e\udd76"});
  await trx("event_reactions").insert([...reactions.values()]);

  // ── challenges ──────────────────────────────────────────────────────
  const [december] = await trx("challenges").insert({
    title       : "Арванхоёрдугаар сард 70 км",
    description : "12-р сард клубын гүйлтүүдээр нийт 70 км гүйнэ. Бямба "
      + "гарагийн 7 км, лхагва гарагийн 5 км — ирц бүртгүүлсэн бүх гүйлт "
      + "тооцогдоно.",
    target_km   : 70,
    starts_on   : "2026-12-01",
    ends_on     : "2026-12-31",
    sticker     : "snow",
    is_demo     : true,
  }).returning("id");
  const [saturdays] = await trx("challenges").insert({
    title       : "Өвлийн 8 бямба",
    description : "12-р сарын 5-аас 1-р сарын 23 хүртэлх найман бямба "
      + "гарагийн 7 км-т бүгдэд нь ирнэ. Ирц бүртгүүлсэн км тооцогдоно.",
    target_km   : 56,
    starts_on   : "2026-12-05",
    ends_on     : "2027-01-23",
    sticker     : "glove",
    is_demo     : true,
  }).returning("id");
  const joined = () => between(ubMoment("2026-11-18", 9),
    ubMoment("2026-11-26", 7));
  await trx("challenge_members").insert([
    ...[nomin, ...queue.slice(0, 23)].map((r) =>
      ({challenge_id: december.id, user_id: r.id, joined_at: joined()})),
    ...[nomin, ...queue.filter((_, i) => i % 2 === 0).slice(0, 14)].map((r) =>
      ({challenge_id: saturdays.id, user_id: r.id, joined_at: joined()})),
  ]);

  // ── the race calendar ───────────────────────────────────────────────
  await trx("races").insert([
    {title: "Өвлийн 10 км", date: "2026-12-19", date_approx: false,
      place: "Үндэсний цэцэрлэгт хүрээлэн", distances: "10 км",
      organizer: "7K", url: null, is_7k: true, event_id: race},
    {title: "Цагаан сарын өмнөх 7 км", date: "2027-02-01", date_approx: true,
      place: "Үндэсний цэцэрлэгт хүрээлэн", distances: "7 км",
      organizer: "7K", url: null, is_7k: true, event_id: null},
    {title: "Улаанбаатар марафон", date: "2027-05-01", date_approx: true,
      place: "Сүхбаатарын талбай", distances: "5 · 10 · 21 · 42 км",
      organizer: "Нийслэлийн Засаг даргын Тамгын газар", url: null,
      is_7k: false, event_id: null},
    {title: "Хөвсгөл — нар мандахаас жаргах хүртэл", date: "2027-08-01",
      date_approx: true, place: "Хөвсгөл нуур", distances: "42 · 100 км",
      organizer: "Sunrise to Sunset", url: null, is_7k: false,
      event_id: null},
    {title: "Говийн марафон", date: "2027-09-01", date_approx: true,
      place: "Өмнөговь аймаг", distances: "42 км",
      organizer: "Зарлагдаагүй", url: null, is_7k: false, event_id: null},
  ].map((r) => ({...r, is_demo: true})));

  // ── the shop ────────────────────────────────────────────────────────
  await trx("products").insert(PRODUCTS.map((p, i) => ({
    ...p,
    sizes     : JSON.stringify(p.sizes),
    in_stock  : true,
    published : true,
    sort      : (i + 1) * 10,
    is_demo   : true,
  })));
}
