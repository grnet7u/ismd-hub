# Багийн ажлын хуваарилалт (4 track)

4 хүн, 4 Claude Code. Хүн бүр **өөрийн track-ийн README-г** Claude-даа уншуулж эхэлнэ. Claude эхлээд `CLAUDE.md`, дараа нь track README-г уншина.

| Track | Санал болгох хариуцагч | Агуулга | README |
|---|---|---|---|
| 1 | Энхбаясгалан | Дизайн, UX, pitch deck, гар утасны харагдац | [tracks/1-design-ux](tracks/1-design-ux/README.md) |
| 2 | Оргил | Supabase схем, RLS, нэвтрэлт, синк (flag-тай) | [tracks/2-backend-supabase](tracks/2-backend-supabase/README.md) |
| 3 | Анарбаян (integrator) | Claude API, QR ирц, баг хуваарилалт, AI тайлан | [tracks/3-ai-attendance](tracks/3-ai-attendance/README.md) |
| 4 | 4 дэх гишүүн | Moodle iCal, feed/chat, багшийн лавлах, MN/EN | [tracks/4-integrations-community](tracks/4-integrations-community/README.md) |

Хуваарилалт санал болгосон — өөрсдөө солилцож болно, харин track бүрийн файлын эзэмшил хэвээр.

## Цагийн хуваарь (2026-12-07)
| Цаг | Юу |
|---|---|
| ~14:00 | Repo public болгож, 4 хүн clone хийн Claude Code эхлүүлнэ |
| 15:00 | Бүх P0 дууссан байх (PR нээсэн) |
| **15:30** | **Merge freeze** — шинэ feature merge хийхгүй |
| 15:30–16:15 | Integrator: merge, бүтэн demo-г 2 tab-аар 2 удаа гүйлгэх, bug fix |
| 16:15 | Pitch-д ашиглах ганц машин дээр `git pull`, `npm run dev`, `.env` шалгах |
| **16:30** | Pitch (7 мин) |

## Conflict-оос зайлсхийх товч дүрэм
- Өөрийн track-ийн файлыг л засна; бусдад хэрэгтэй бол `tracks/REQUESTS.md`.
- `js/store.js` → зөвхөн Track 2. Бусад нь `js/ext/t<N>.js` + `state.ext.t<N>`.
- `js/registry.js`, `index.html` → зөвхөн өөрийн мөрийг нэм.
- `main` руу шууд push хийхгүй, PR. Push өмнө `git pull --rebase origin main`, `npm run check && npm test`.
- Дэлгэрэнгүй: [CLAUDE.md](CLAUDE.md).

## Repo public болгох өмнөх шалгалт
```bash
git status                         # .env, private/, *.xlsx харагдахгүй байх
git ls-files | grep -iE "\.env|private|xlsx|secret"   # хоосон байх ёстой
```
- `data/sched.json` нь UFE-ийн бодит хичээлийн код/өрөө/цаг агуулсан (**багшийн нэргүй**). Нийтэд ил болгох нь зөв эсэхийг та өөрөө шийднэ.
- Anthropic/Supabase түлхүүр Git-д орсон бол **шууд цуцалж (revoke) шинээр авна** — устгахаар хангалтгүй, түүхэнд үлддэг.

## Дэлгэрэнгүй
- Ажиллуулах: [README.md](README.md)
- Pitch-ийн скрипт: [docs/PITCH.md](docs/PITCH.md)
