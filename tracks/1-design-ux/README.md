# Track 1 — Дизайн, UX, Pitch (санал болгох хариуцагч: Энхбаясгалан)

> Эхлээд `../../CLAUDE.md`-ийг унш. Энэ README нь зөвхөн Track 1-ийн ажил.

## Зорилго
Pitch-д (16:30) **харагдах байдал** хамгийн сайн, ойлгомжтой, гар утсан дээр ч зөв харагддаг байх. Одоогийн UI ажилладаг; энэ track нь түүнийг гөлгөр, нэг хэв маягтай болгож, 7 минутын pitch-ийг бэлдэнэ.

## Эзэмшдэг файлууд (зөвхөн эдгээрийг засна)
- `css/styles.css`, шинээр `css/*.css`
- `index.html` (CDN холбоос, meta, favicon; бусад track-ийн хүсэлтээр `<link>`/`<script>` нэмнэ)
- `js/app.js` (shell: sidebar, дүр сэлгэгч, мэдэгдлийн bell, router-ийн харагдах хэсэг), `js/ui.js`, `js/util.js` (icon, өнгө)
- `js/pages/home.js`, `js/pages/schedule.js` (харагдах байдал, layout)
- `docs/PITCH.md`, `docs/slides/` (pitch deck-ийн агуулга; бодит PPT/Figma-г хүн өөрөө хийж болно)

## Бүү хөд (бусад track-ийнх)
`js/store.js`, `js/logic.js`, `js/ai.js`, `api/`, `js/pages/{attendance,teams,reports,feed,chat,people,settings,rooms}.js` (эдгээрийн **харагдах** засварыг CSS-ээр хий; логик/HTML бүтцийг нь өөрчлөх бол `tracks/REQUESTS.md`-д хүсэлт бич).

## Гэрээ (бусад track-тэй)
- CSS токен (`:root`): `--ink`, `--brand`, `--accent` зэргийг **нэрээр нь хадгал**. Нэр өөрчилбөл бусад хуудас эвдэрнэ. Утгыг (өнгийг) сольж болно.
- `js/util.js`-ийн экспорт (`esc`, `icon`, `courseColor`, `initials`, `ago`, `dueLabel`, …) нэр, оролтыг хадгал.
- Хуудас бүрийн `render(root, ctx)` бүтцийг хөдөлгөхгүй.
- Бусад track `css/t<N>.css` үүсгэхийг хүсвэл `index.html`-д `<link>` нэм.

## Даалгаврууд

### P0 (15:00 гэхэд)
1. **Pitch deck-ийн агуулга** (`docs/PITCH.md`-г үндэс болго): 7 минутыг 6–8 слайдад хуваа. Бүтэц: Асуудал (оюутан/багш хэрхэн бужигнаж байна) → Одоогийн байдал (as-is: Moodle, Teams, чат, Excel тус тусдаа) → Шийдэл (to-be) → Live demo (3 flow) → AI хэрхэн, юу хийдэггүй вэ (дүн хадгалахгүй, багш батлана) → Нууцлал → Roadmap → Баг.
2. **Demo flow-ийн дарааллыг тогтоо** (2 tab: багш + оюутан): ① Багш QR ирц нээнэ → оюутан кодоор бүртгүүлнэ ② Excel-ээр баг хуваарилна ③ AI тайлан ноорогло → батлах → оюутан харна ④ Чөлөөтэй өрөө хайх. Секунд тутмыг `docs/PITCH.md`-д бич.
3. **Гар утасны харагдац** (≤ 900px, ≤ 400px): sidebar → доод nav, хүснэгт/жагсаалт тасрахгүй, товчны хэмжээ ≥ 44px. Бүх 10 хуудсыг Chrome DevTools-д (iPhone SE, Pixel 7) шалга.

### P1 (15:30 гэхэд)
4. Нэгдсэн дизайн: spacing, font size, өнгө, shadow, hover/focus төлөв. `:focus-visible` outline бүх товч/input-д.
5. **Хоосон төлөв ба ачаалж байна төлөв** (empty/loading states): "Өгөгдөл алга" хуудас бүрт ойлгомжтой бичигтэй байх.
6. Хандалтын шалгалт (WCAG AA): өнгөний тод байдал ≥ 4.5:1, `aria-label`, keyboard-ээр товч дарагдах.
7. Лого/нэр/favicon: ИСМД Hub. Pitch-д харагдах нэг хуудсанд "Demo" ribbon-г цэвэрхэн харуул.

### P2 (хугацаа үлдвэл)
8. Dark mode (`prefers-color-scheme`), print хэв маяг.
9. Монгол/Англи хэл солих товчны UI (логикийг Track 4 `js/i18n.js` бэлдсэний дараа).

## Хүлээн авах шалгуур (acceptance)
- [ ] 10 хуудас бүр 360px, 768px, 1280px өргөнд хэвийн (хэвтээ scroll, давхцал байхгүй).
- [ ] Хоосон/алдааны төлөв бүр текстэй (гарцгүй хоосон дэлгэц байхгүй).
- [ ] Console-д алдаа байхгүй (`npm run dev` → Chrome DevTools).
- [ ] `docs/PITCH.md` дахь demo-ийн алхам бүр бодит UI-тай таарна (хэрэггүй товч, байхгүй feature дурдаагүй).
- [ ] `npm run check && npm test` ногоон.

## Хэрхэн турших
```bash
npm run dev          # http://localhost:3000
# 2 tab нээ: tab 1 → "Багш", tab 2 → "Оюутан" (дээд талын сэлгэгч)
```

## Төлөв (дуусахад шинэчил)
- [ ] P0 1 (pitch deck агуулга)  - [x] P0 2 (demo flow, `docs/PITCH.md`, main дээр 15:00-д шалгасан)  - [x] P0 3 (mobile: доод nav, 44px, хэвтээ scroll-гүй; 360/768/1280px)
- P1: [x] `:focus-visible`  [x] `--muted` контраст 5.3:1  [ ] хоосон төлөв  [ ] t2 хуудсуудын товч 36px (hub, ads, profile) mobile дээр 44px биш
