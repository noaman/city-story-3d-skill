#!/usr/bin/env python3
"""Assemble a city story: build.py cities/<city>.js <city>.page.json <out-dir>
page.json: title, description, search, fontsUrl, titleFont, bodyFont, accent, onAccent, ground"""
import json, pathlib, shutil, sys, html
city, page, out = map(pathlib.Path, sys.argv[1:4]); eng = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'engine'
out.mkdir(parents=True, exist_ok=True); p = json.loads(page.read_text())
for f in ('engine.js', 'kit.js', 'sky.js', 'weave.js', 'audio.js', 'urban.js'): shutil.copy(eng / f, out / f)
shutil.copy(city, out / 'city.js'); t = (eng / 'index.html').read_text()
raw = {'TITLE_FONT': p['titleFont'], 'BODY_FONT': p['bodyFont'], 'ACCENT': p['accent'], 'ON_ACCENT': p.get('onAccent', '#fff'), 'GROUND': p.get('ground', '#0a0d1c')}
esc = {'TITLE': p['title'], 'DESCRIPTION': p['description'], 'SEARCH': p['search'], 'FONTS_URL': p['fontsUrl']}
for k, v in raw.items(): t = t.replace('{{%s}}' % k, v)
for k, v in esc.items(): t = t.replace('{{%s}}' % k, html.escape(v, quote=True))
assert '{{' not in t; (out / 'index.html').write_text(t); print('built', out)
