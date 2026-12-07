#!/usr/bin/env python3
"""infosys-ээс гаргасан хуваарийн Excel → data/sched.json (багшийн нэргүй).

Хэрэглэх:  python3 scripts/build_schedule.py path/to/schedule.xlsx
Шаардлага: pip install openpyxl
"""
import json, re, sys
import openpyxl

LOOK = str.maketrans('СВАЕНКМОРТХ', 'CBAEHKMOPTX')  # кирилл төстэй үсгийг латин болгоно (жишээ нь "С708")
src = sys.argv[1]
ws = openpyxl.load_workbook(src, read_only=True, data_only=True).worksheets[0]
rows = [list(r) for r in ws.iter_rows(values_only=True)]
hdr = next(i for i, r in enumerate(rows) if any(str(v or '').strip() == 'Багш' for v in r))
day_row = next(i for i, r in enumerate(rows) if any(str(v or '').strip() == 'Даваа' for v in r))
c0 = [str(v or '').strip() for v in rows[day_row]].index('Даваа')
out = []
for r in rows[hdr + 1:]:
    for c in range(c0, c0 + 7 * 12):
        v = r[c] if c < len(r) else None
        if not v:
            continue
        parts = [x.strip() for x in str(v).split('\n') if x.strip()]
        m = re.search(r'(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})', str(v))
        if not m or len(parts) < 3:
            continue
        loc = parts[-1].translate(LOOK)
        online = 'online' in loc.lower()
        mm = re.match(r'([A-Za-z])\s*-\s*([A-Za-z]?\s*\d{3,4}[A-Za-z]?)\s*$', loc)
        out.append(dict(day=(c - c0) // 12, s=int(m[1]) * 60 + int(m[2]), e=int(m[3]) * 60 + int(m[4]),
                        code=parts[0], sec=parts[1], online=online,
                        b=mm.group(1).upper() if mm else None,
                        room=re.sub(r'\s', '', mm.group(2)).upper() if mm else None))
json.dump(out, open('data/sched.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
rooms = {o['room'] for o in out if o['room']}
print(f'{len(out)} хичээл, {len({o["code"] for o in out})} курс, {len(rooms)} өрөө, өрөөгүй/онлайн биш: {sum(1 for o in out if not o["room"] and not o["online"])}')
