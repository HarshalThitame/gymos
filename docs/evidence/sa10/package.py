"""Run from repository root after the local browser checks."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_STORED
from html import escape
from struct import unpack
import re

root = Path("design/sa10")
sections = dict(auth="Overview and navigation", gyms="Gyms", pricing="Subscriptions and pricing", sales="Sales and trials", support="Support", monitor="Email, audit and account", records="Search and history")
html = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>GYMOS · SA-10</title>
<style>
body{font:16px/1.55 system-ui;background:#f3f7fa;color:#132b45;margin:auto;max-width:1350px;padding:4vw}
h1{letter-spacing:-.045em;font-size:clamp(28px,5vw,52px);margin:.25em 0}
h2{margin-top:3rem}b{color:#006e64}nav{display:flex;gap:16px;flex-wrap:wrap}a{color:#075e60}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px}
section a{background:white;border:1px solid #d9e2e8;border-radius:14px;overflow:hidden;text-decoration:none;font-weight:550}
img{width:100%;height:235px;object-fit:contain;object-position:center top;background:#e1e9ef;display:block}
span{display:block;padding:12px}a:focus-visible{outline:4px solid #187976}
@media(prefers-color-scheme:dark){body{background:#0b1827;color:#eff6fa}section a,img{background:#16283a}a,b{color:#84e1cf}}
</style><body><b>GYMOS &nbsp; / &nbsp; SA-10 &nbsp; / &nbsp; CONCEPT D</b><h1>Super Admin review</h1><p>Local production build · Synthetic data · 25 December 2026<br>Open a capture at full resolution. Check the verification report before release.</p><nav>"""
html += "".join(f'<a href="#{k}">{v}</a>' for k,v in sections.items()) + "</nav>"
items = []
for key,title in sections.items():
    paths = sorted((root/key).glob("*.png"))
    assert paths, key
    print(key,len(paths))
    html += f'<h2 id="{key}">{title} · {len(paths)}</h2><section>'
    for path in paths:
        data = path.read_bytes()
        assert data[:8] == b'\x89PNG\r\n\x1a\n'
        w,h = unpack(">II",data[16:24])
        name = path.relative_to(root).as_posix()
        assert re.fullmatch(r'[\w./-]+',name)
        label = escape(path.stem.replace("-"," ").capitalize())
        html += f'<a href="{name}"><img loading="lazy" alt="" src="{name}"><span>{label} · {w} × {h}</span></a>'
        items.append(path)
    html += '</section><a href="#">Back to top</a>'
(root/"index.html").write_text(html+"</body></html>")
items.append(root/"index.html")
archive=root/"GYMOS-SA10-review.zip"
with ZipFile(archive,"w",ZIP_STORED) as z:
    for path in items:
        z.write(path,path.relative_to(root))
with ZipFile(archive) as z:
    assert not z.testzip() and len(z.namelist())==len(items)
    print(len(items)-1,"captures, ZIP CRC passed",sha256(archive.read_bytes()).hexdigest())
