"""Build the OpenFettle video library for Cloudflare Pages.

videos.json (owner-approved list) -> public/library.json, public/thumbs/<id>.webp, public/index.html.
Thumbnails are fetched from YouTube once, here at build time, so the app never contacts YouTube or
Google just to show the list. Run: uv run --no-project --with pillow python library/build.py
"""
import html
import io
import json
import re
import sys
import urllib.request
from datetime import date
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
SECTIONS = [('form', 'Form and technique'), ('workouts', 'Follow-along workouts'),
            ('mobility', 'Warm-up, mobility and yoga'), ('calm', 'Breathing and calm'), ('food', 'Food basics')]
ID = re.compile(r'^[A-Za-z0-9_-]{11}$')
DAY = re.compile(r'^\d{4}-\d{2}-\d{2}$')
FIELDS = ('id', 'title', 'creator', 'channel', 'seconds', 'section', 'lang', 'approved')
LANGS = {'en', 'hi'}
THUMB_W = 320


def validate(entries):
    """Error messages for the list; empty means it can be published."""
    errs, seen, sections = [], set(), {s for s, _ in SECTIONS}
    for n, e in enumerate(entries):
        vid = e.get('id') if isinstance(e, dict) else None
        tag = f'#{n} ({vid})'
        if not isinstance(e, dict):
            errs.append(f'{tag}: not an object'); continue
        if not isinstance(vid, str) or not ID.match(vid):
            errs.append(f'{tag}: bad id'); continue
        if vid in seen:
            errs.append(f'{tag}: duplicate id')
        seen.add(vid)
        if not (isinstance(e.get('approved'), str) and DAY.match(e['approved'])):
            errs.append(f'{tag}: not approved (needs "approved": "YYYY-MM-DD")')
        if e.get('section') not in sections:
            errs.append(f'{tag}: unknown section {e.get("section")!r}')
        if not (isinstance(e.get('seconds'), int) and 1 <= e['seconds'] <= 14400):
            errs.append(f'{tag}: seconds must be 1-14400')
        if not (isinstance(e.get('title'), str) and 0 < len(e['title']) <= 140):
            errs.append(f'{tag}: title must be 1-140 characters')
        if not (isinstance(e.get('creator'), str) and 0 < len(e['creator']) <= 60):
            errs.append(f'{tag}: creator must be 1-60 characters')
        if not (isinstance(e.get('channel'), str) and e['channel'].startswith('https://www.youtube.com/')):
            errs.append(f'{tag}: channel must be a https://www.youtube.com/ URL')
        if e.get('lang') not in LANGS:
            errs.append(f'{tag}: lang must be one of {sorted(LANGS)}')
        extra = set(e) - set(FIELDS)
        if extra:
            errs.append(f'{tag}: unexpected fields {sorted(extra)}')
    return errs


def youtube_thumb(vid):
    with urllib.request.urlopen(f'https://i.ytimg.com/vi/{vid}/mqdefault.jpg', timeout=30) as r:
        return r.read()


def _webp(raw):
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    im = im.resize((THUMB_W, round(im.height * THUMB_W / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=80); return b.getvalue()


def _length(s):
    return f'{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}' if s >= 3600 else f'{s // 60}:{s % 60:02d}'


def _page(cat):
    e = html.escape
    parts = ['<!doctype html><html lang="en"><head><meta charset="utf-8">',
             '<meta name="viewport" content="width=device-width,initial-scale=1">',
             '<title>OpenFettle video library</title>',
             '<style>body{font:16px/1.45 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px;background:#0c0e12;color:#e8eaed}'
             'a{color:inherit;text-decoration:none}li{list-style:none;margin:0 0 12px}ul{padding:0}'
             '.v{display:flex;gap:12px;align-items:center}img{width:160px;height:90px;border-radius:8px;object-fit:cover;flex:none}'
             '.c{color:#9aa0a6;font-size:14px}h2{margin-top:28px}</style></head><body>',
             '<h1>OpenFettle video library</h1>',
             '<p class="c">Videos by independent creators on YouTube. OpenFettle isn\'t affiliated with them and doesn\'t check every claim.</p>']
    for s in cat['sections']:
        vids = [v for v in cat['videos'] if v['section'] == s['id']]
        if not vids:
            continue
        parts.append(f'<h2>{e(s["name"])}</h2><ul>')
        for v in vids:
            parts.append(f'<li><a class="v" href="https://www.youtube.com/watch?v={v["id"]}">'
                         f'<img src="thumbs/{v["id"]}.webp" alt="" loading="lazy" width="160" height="90">'
                         f'<span><b>{e(v["title"])}</b><br><span class="c">{e(v["creator"])} · {_length(v["seconds"])}</span></span></a></li>')
        parts.append('</ul>')
    parts.append(f'<p class="c">Updated {cat["updated"]}</p></body></html>')
    return '\n'.join(parts)


def build(src, out, fetch_thumb=youtube_thumb):
    """Validate src, write library.json, thumbs and index.html into out; return the catalogue."""
    entries = json.loads(Path(src).read_text(encoding='utf8'))
    errs = validate(entries)
    if errs:
        raise ValueError('\n'.join(errs))
    out = Path(out); (out / 'thumbs').mkdir(parents=True, exist_ok=True)
    for v in entries:
        dest = out / 'thumbs' / f'{v["id"]}.webp'
        if not dest.exists():
            dest.write_bytes(_webp(fetch_thumb(v['id'])))
    cat = {'v': 1, 'updated': date.today().isoformat(),
           'sections': [{'id': s, 'name': n} for s, n in SECTIONS], 'videos': entries}
    (out / 'library.json').write_text(json.dumps(cat, ensure_ascii=False, indent=1), encoding='utf8')
    (out / 'index.html').write_text(_page(cat), encoding='utf8')
    return cat


if __name__ == '__main__':
    try:
        cat = build(HERE / 'videos.json', HERE / 'public')
    except ValueError as e:
        print(e, file=sys.stderr); sys.exit(1)
    print(f'{len(cat["videos"])} videos, {len(list((HERE / "public" / "thumbs").glob("*.webp")))} thumbs -> {HERE / "public"}')
