#!/usr/bin/env python3
"""Add phone-demo headers/overlays to raw screenshots, build PDF previews and gallery."""
import fitz
import html
import io
import json
import os
import re
from PIL import Image
Image.MAX_IMAGE_PIXELS = None

OUT = 'files/demo'
RAW = os.path.join(OUT, 'raw')
ANN = os.path.join(OUT, 'annotated')
os.makedirs(ANN, exist_ok=True)
if os.environ.get('SKIP_ANNOTATE') != '1':
    for f in os.listdir(ANN):
        if f.endswith('.png'):
            os.remove(os.path.join(ANN, f))

WIDTH = int(os.environ.get('GALLERY_WIDTH', '780'))
JPEG_QUALITY = int(os.environ.get('GALLERY_JPEG_QUALITY', '68'))
S = WIDTH / 390.0
COPPER = (0.72, 0.38, 0.18)
COPPER_LIGHT = (0.90, 0.58, 0.34)
BG = (0.075, 0.055, 0.045)
WHITE = (1, 1, 1)
SOFT = (0.88, 0.86, 0.82)
MUTED = (0.62, 0.60, 0.57)


def wrap(text, fontname, fontsize, maxw):
    words = str(text or '').split()
    lines = []
    cur = ''
    for w in words:
        test = (cur + ' ' + w).strip()
        if fitz.get_text_length(test, fontname=fontname, fontsize=fontsize) <= maxw:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or ['']


def annotate(raw_path, out_path, title, desc, overlay=''):
    src = fitz.open(raw_path)
    sp = src[0]
    sw, sh = sp.rect.width, sp.rect.height
    scale = WIDTH / sw if sw else 1.0
    w = WIDTH
    h = round(sh * scale)
    inner_w = w - 28 * S
    title_lines = wrap(title, 'hebo', 13.5 * S, inner_w)
    desc_lines = wrap(desc, 'helv', 9.8 * S, inner_w)
    overlay_lines = wrap(overlay, 'helv', 9.6 * S, w - 52 * S) if overlay else []
    head_h = 26 * S + 9 * S + len(title_lines) * 17 * S + 5 * S + len(desc_lines) * 12.8 * S + 15 * S
    head_h = max(head_h, 82 * S)
    doc = fitz.open()
    page = doc.new_page(width=w, height=h + head_h)
    # Header band
    page.draw_rect(fitz.Rect(0, 0, w, head_h), fill=BG, color=None)
    page.draw_rect(fitz.Rect(0, 0, w, 3 * S), fill=COPPER, color=None)
    page.insert_text((14 * S, 18 * S), 'TIGER STRIPED  ·  PHONE DEMO', fontname='hebo', fontsize=7.6 * S, color=COPPER_LIGHT)
    y = 35 * S
    for line in title_lines:
        page.insert_text((14 * S, y), line, fontname='hebo', fontsize=13.5 * S, color=WHITE)
        y += 17 * S
    y += 1 * S
    for line in desc_lines:
        page.insert_text((14 * S, y), line, fontname='helv', fontsize=9.8 * S, color=SOFT)
        y += 12.8 * S
    # Screenshot
    page.insert_image(fitz.Rect(0, head_h, w, head_h + h), filename=raw_path)
    # Overlay explanation
    if overlay:
        pad = 12 * S
        box_h = 28 * S + len(overlay_lines) * 12.6 * S + pad
        y0 = head_h + 430 * S
        if y0 + box_h > head_h + h - 16 * S:
            y0 = max(head_h + 16 * S, head_h + h - box_h - 16 * S)
        page.draw_rect(fitz.Rect(12 * S, y0, w - 12 * S, y0 + box_h), fill=(0.04, 0.03, 0.025), color=COPPER, width=1.2 * S, fill_opacity=0.92, stroke_opacity=0.95)
        page.insert_text((24 * S, y0 + 20 * S), 'HOW THE BOOKS WORK', fontname='hebo', fontsize=8.4 * S, color=COPPER_LIGHT)
        ty = y0 + 36 * S
        for line in overlay_lines:
            page.insert_text((24 * S, ty), line, fontname='helv', fontsize=9.6 * S, color=WHITE)
            ty += 12.6 * S
    pix = page.get_pixmap(alpha=False)
    pix.save(out_path)
    doc.close()
    src.close()
    return w, h + head_h


def chapter_cover(path, number, title, intro, count_label):
    U = WIDTH / 780.0
    H = round(WIDTH * 1.45)
    doc = fitz.open()
    page = doc.new_page(width=WIDTH, height=H)
    page.draw_rect(fitz.Rect(0, 0, WIDTH, H), fill=BG, color=None)
    page.draw_rect(fitz.Rect(0, 0, WIDTH, 10 * U), fill=COPPER, color=None)
    page.insert_text((60 * U, 110 * U), 'TIGER STRIPED  ·  PHOTO GALLERY', fontname='hebo', fontsize=15 * U, color=COPPER_LIGHT)
    page.insert_text((60 * U, 230 * U), f'CHAPTER {number}', fontname='hebo', fontsize=28 * U, color=COPPER_LIGHT)
    y = 330 * U
    for line in wrap(title, 'hebo', 42 * U, WIDTH - 120 * U):
        page.insert_text((60 * U, y), line, fontname='hebo', fontsize=42 * U, color=WHITE)
        y += 52 * U
    y += 34 * U
    for line in wrap(intro, 'helv', 21 * U, WIDTH - 120 * U):
        page.insert_text((60 * U, y), line, fontname='helv', fontsize=21 * U, color=SOFT)
        y += 31 * U
    page.draw_line(fitz.Point(60 * U, H - 150 * U), fitz.Point(WIDTH - 60 * U, H - 150 * U), color=COPPER, width=2 * U)
    page.insert_text((60 * U, H - 105 * U), count_label, fontname='hebo', fontsize=20 * U, color=WHITE)
    page.insert_text((60 * U, H - 65 * U), 'Kendall Grettum  ·  112 Shannon Drive SE, Medicine Hat', fontname='helv', fontsize=15 * U, color=MUTED)
    pix = page.get_pixmap(alpha=False)
    pix.save(path)
    doc.close()
    return path


def main():
    data = json.load(open(os.path.join(OUT, 'shots.json')))
    shots = data['shots']
    # Renumber every captured step continuously: Stage 1, Stage 2, Stage 3 ...
    for i, s in enumerate(shots):
        n = i + 1
        s['stage'] = n
        if re.search(r'Stage \d+', s.get('title', '')):
            s['title'] = re.sub(r'Stage \d+', f'Stage {n}', s['title'])
        else:
            s['title'] = f"Stage {n}: {s['title']}"
        s['desc'] = re.sub(r'Stage \d+', f'Stage {n}', s.get('desc', ''))
    if os.environ.get('SKIP_ANNOTATE') == '1':
        for s in shots:
            s['annotated'] = os.path.join(ANN, s['file'])
    else:
        for s in shots:
            raw = os.path.join(RAW, s['file'])
            if not os.path.exists(raw):
                print('MISSING RAW', raw)
                continue
            out = os.path.join(ANN, s['file'])
            annotate(raw, out, s['title'], s['desc'], s.get('overlay', ''))
            s['annotated'] = out
            print('annotated', s['index'], s['title'])

    # Final PDF previews
    previews = []
    for pdf in data.get('savedPdfs', []):
        p = os.path.join(OUT, 'pdfs', pdf['file'])
        if not os.path.exists(p):
            continue
        d = fitz.open(p)
        pg = d[0]
        zoom = WIDTH / pg.rect.width
        pix = pg.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
        raw = os.path.join(RAW, 'pdf-' + re.sub(r'[^A-Za-z0-9._-]+', '-', pdf['file']) + '.png')
        pix.save(raw)
        d.close()
        out = os.path.join(ANN, 'pdf-' + re.sub(r'[^A-Za-z0-9._-]+', '-', pdf['file']) + '.png')
        title = 'Final PDF: ' + pdf['name']
        desc = f"Issued automatically for {pdf['job']} (Kendall Grettum, 112 Shannon Drive SE, Medicine Hat). Open the PDF link to read every page."
        annotate(raw, out, title, desc)
        previews.append({**pdf, 'annotated': out, 'raw': raw})
        print('pdf preview', pdf['file'])

    # Build the gallery as numbered chapters, in reading order.
    by_section = {}
    for s in shots:
        by_section.setdefault(s.get('section', 'Job walkthrough'), []).append(s)

    tour_dir = os.path.join(OUT, 'tour-hi')
    if os.path.isdir(tour_dir) and any(f.endswith('.jpg') for f in os.listdir(tour_dir)):
        tour = sorted(f for f in os.listdir(tour_dir) if f.endswith('.jpg'))
        tour_prefix = 'tour-hi/'
        tour_paths = [os.path.join(tour_dir, f) for f in tour]
    else:
        tour = sorted(f for f in os.listdir('files') if f.startswith('phone-all-') and f.endswith('.png'))
        tour_prefix = '../'
        tour_paths = [os.path.join('files', f) for f in tour]

    def card(s):
        return (f'<figure class="shot"><a href="annotated/{html.escape(os.path.basename(s["annotated"]))}" target="_blank">'
                f'<img loading="lazy" src="annotated/{html.escape(os.path.basename(s["annotated"]))}" alt="{html.escape(s["title"])}"></a>'
                f'<figcaption><b>{html.escape(s["title"])}</b><span>{html.escape(os.path.basename(s["annotated"]))}</span></figcaption></figure>')

    chapters = []

    def add_chapter(sid, short, title, intro, cards, pdf_paths, count_label):
        chapters.append({'sid': sid, 'short': short, 'title': title, 'intro': intro, 'cards': cards,
                         'pdf_paths': [p for p in pdf_paths if os.path.exists(p)], 'count': count_label})

    jobs_items = by_section.get('Job walkthrough', [])
    add_chapter('jobs', 'Job walkthrough',
                'Job walkthrough - Kendall Grettum, 112 Shannon Drive SE, Medicine Hat (3 jobs)',
                'Every stage in order: customer quote request, office pricing, customer acceptance, auction, partner bid, award, contracts, material order, invoice, escrow, supplier payment, QR codes, crew safety, check-in, progress, completion, acceptance, contractor payment and final documents.',
                [card(s) for s in jobs_items], [s['annotated'] for s in jobs_items], f'{len(jobs_items)} screenshots')

    pdf_cards = []
    for p in previews:
        pdf_cards.append(f'<figure class="shot pdf"><a href="pdfs/{html.escape(p["file"])}" target="_blank">'
                         f'<img loading="lazy" src="annotated/{html.escape(os.path.basename(p["annotated"]))}" alt="{html.escape(p["name"])}"></a>'
                         f'<figcaption><b>{html.escape(p["name"])}</b><a class="btn" href="pdfs/{html.escape(p["file"])}" target="_blank">Open PDF</a></figcaption></figure>')
    add_chapter('pdfs', 'Final PDFs', 'Final invoice and receipt PDFs',
                'The actual PDF files filed by Tiger Striped for each job. Click a preview or the Open PDF link to read the full PDF.',
                pdf_cards, [p['annotated'] for p in previews], f'{len(previews)} PDF previews')

    for sec, sid in [('Accounting & books', 'accounting'), ('Tiger Striped Store', 'store'), ('Advertising', 'advertising'), ('Trades pages', 'trades')]:
        items = by_section.get(sec, [])
        if not items:
            continue
        intro = {
            'Accounting & books': 'Text over the screenshots explains how every cent is posted automatically into double-entry bookkeeping, job costing, GST, escrow, supplier payments and contractor payouts.',
            'Tiger Striped Store': 'A crew member buys items with XP and a gift card. The screens show the store, XP checkout, order receipt, gift card, one-time QR code, claim page and resulting store credit.',
            'Advertising': 'A partner chooses an ad tier, pays, builds a campaign, submits it and the office approves it. The steps are shown in order.',
            'Trades pages': 'Every public trade page and the TradeSbook, Tiger Market and Auctions pages, in high-resolution phone size.',
        }[sec]
        short = {'Accounting & books': 'Accounting', 'Tiger Striped Store': 'Store & XP', 'Advertising': 'Advertising', 'Trades pages': 'Trades'}[sec]
        add_chapter(sid, short, sec, intro, [card(s) for s in items], [s['annotated'] for s in items], f'{len(items)} screenshots')

    tour_items = []
    for f, p in zip(tour, tour_paths):
        label = f.replace('phone-all-', '').replace('.png', '').replace('.jpg', '')
        tour_items.append(f'<figure class="shot tour"><a href="{tour_prefix}{html.escape(f)}" target="_blank">'
                          f'<img loading="lazy" src="{tour_prefix}{html.escape(f)}" alt="{html.escape(label)}"></a>'
                          f'<figcaption><b>{html.escape(label)}</b></figcaption></figure>')
    add_chapter('everypage', f'Every page ({len(tour)})', f'Every page and screen - full phone tour ({len(tour)} pages)',
                'Every route in the app, captured full-page in high resolution. Scroll or use the search box to filter by role or page name.',
                tour_items, tour_paths, f'{len(tour)} pages')

    chap_dir = os.path.join(OUT, 'chapters')
    os.makedirs(chap_dir, exist_ok=True)
    for old in os.listdir(chap_dir):
        if old.endswith('.png'):
            os.remove(os.path.join(chap_dir, old))
    for i, ch in enumerate(chapters, 1):
        ch['number'] = i
        ch['cover'] = chapter_cover(os.path.join(chap_dir, f'ch{i:02d}-{ch["sid"]}.png'), i, ch['title'], ch['intro'], ch['count'])

    def section(ch):
        cover_rel = 'chapters/' + os.path.basename(ch['cover'])
        return (f'<section id="{ch["sid"]}"><div class="chapter-cover"><img loading="lazy" src="{html.escape(cover_rel)}" '
                f'alt="Chapter {ch["number"]}: {html.escape(ch["title"])}"></div>'
                f'<h2>Chapter {ch["number"]} · {html.escape(ch["title"])}</h2>'
                f'<p class="intro">{html.escape(ch["intro"])}</p>'
                f'<div class="grid">{"".join(ch["cards"])}</div></section>')

    parts = [section(ch) for ch in chapters]
    nav = '<nav>' + ''.join(f'<a href="#{ch["sid"]}">Chapter {ch["number"]} · {html.escape(ch["short"])}</a>' for ch in chapters) + '</nav>'
    search = ('<input id="q" type="search" placeholder="Filter every-page tour by role or route..." '
              'oninput="filterTour(this.value)">')
    script = """<script>
function filterTour(q){q=(q||'').toLowerCase();document.querySelectorAll('#everypage .shot').forEach(function(el){var t=el.textContent.toLowerCase();el.style.display=!q||t.indexOf(q)>=0?'':'none';});}
</script>"""

    viewer_css = '\n<style id="viewer-css">\nbody.viewing{overflow:hidden}\n.viewer{position:fixed;inset:0;z-index:9999;background:#0b0908;display:none;flex-direction:column}\n.viewer.on{display:flex}\n.viewer-bar{display:flex;gap:10px;align-items:center;padding:8px 10px;background:#1c1510;border-bottom:1px solid #5b3a25;font-size:13px;flex:0 0 auto}\n.viewer-bar button,.viewer-controls button,.viewer-controls a{border:1px solid #7a4a2a;background:#2a1c12;color:#ffd2ad;border-radius:9px;padding:8px 12px;font-weight:700;font-size:13px;text-decoration:none;cursor:pointer;white-space:nowrap}\n.viewer-bar button:active,.viewer-controls button:active{background:#4a2d18}\n#v-title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#ffd2ad;font-weight:700}\n#v-count{color:#d8c6b6;white-space:nowrap}\n.viewer-stage{flex:1 1 auto;min-height:0;overflow:auto;background:#0b0908;-webkit-overflow-scrolling:touch}\n.viewer-stage img{display:block;width:100%;max-width:100vw;height:auto;margin:0 auto}\n.viewer-controls{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 10px;background:#1c1510;border-top:1px solid #5b3a25;flex:0 0 auto}\n.viewer-controls button{flex:1}\n.viewer-controls a{flex:0 0 auto}\n@media(max-width:520px){.viewer-bar{padding:6px 8px}.viewer-controls{padding:6px 8px}.viewer-bar button,.viewer-controls button,.viewer-controls a{padding:7px 9px;font-size:12px}#v-open{display:none}}\n#open-gallery-pdf{background:#b85f2e;border-color:#b85f2e;color:#fff}\n#v-full{font-size:12px;padding:7px 10px}\n.viewer.photo-full{background:#000}\n.viewer.photo-full .viewer-bar,.viewer.photo-full .viewer-controls{display:none}\n.viewer.photo-full .viewer-stage{position:fixed;inset:0;z-index:1;background:#000}\n.viewer.photo-full .viewer-stage img{width:100vw;max-width:100vw}\n#v-exit{display:none;position:fixed;top:12px;right:12px;z-index:10001;border:1px solid #7a4a2a;background:#2a1c12e6;color:#ffd2ad;border-radius:999px;padding:8px 12px;font-weight:700;font-size:13px;cursor:pointer}\n.viewer.photo-full #v-exit{display:block}\n@media(max-width:520px){#v-full{padding:6px 8px;font-size:11px}}\n</style>\n'
    viewer_html = '<div id="viewer" class="viewer" aria-hidden="true">\n  <div class="viewer-bar">\n    <button type="button" id="v-close">Close</button>\n    <span id="v-title"></span>\n    <span id="v-count"></span>\n    <button type="button" id="v-full">Fullscreen photo</button>\n  </div>\n  <div class="viewer-stage" id="v-stage"><img id="v-img" alt=""></div>\n  <div class="viewer-controls">\n    <button type="button" id="v-prev">Previous</button>\n    <a id="v-open" target="_blank" rel="noopener">Open full image</a>\n    <button type="button" id="v-next">Next</button>\n  </div>\n  <button type="button" id="v-exit">Exit fullscreen</button>\n</div>\n<script>\n(function(){\n  var items=[];\n  function collect(){\n    items=[];\n    document.querySelectorAll(\'.shot\').forEach(function(fig){\n      var img=fig.querySelector(\'img\'); if(!img) return;\n      var a=fig.querySelector(\'a\');\n      var cap=fig.querySelector(\'figcaption b\');\n      items.push({src:img.getAttribute(\'src\'),full:a?a.getAttribute(\'href\'):img.getAttribute(\'src\'),title:cap?cap.textContent.trim():(img.alt||\'\')});\n    });\n  }\n  var viewer=document.getElementById(\'viewer\'), stage=document.getElementById(\'v-stage\'), vimg=document.getElementById(\'v-img\'), vtitle=document.getElementById(\'v-title\'), vcount=document.getElementById(\'v-count\'), vopen=document.getElementById(\'v-open\'), vfull=document.getElementById(\'v-full\'), vexit=document.getElementById(\'v-exit\');\n  var idx=0;\n  function show(i){\n    if(!items.length) collect();\n    idx=((i%items.length)+items.length)%items.length;\n    var it=items[idx];\n    vimg.src=it.src; vimg.alt=it.title;\n    vtitle.textContent=it.title;\n    vcount.textContent=(idx+1)+\' / \'+items.length;\n    vopen.setAttribute(\'href\',it.full);\n    stage.scrollTop=0;\n  }\n  function openViewer(i){\n    collect();\n    viewer.classList.add(\'on\'); viewer.setAttribute(\'aria-hidden\',\'false\'); document.body.classList.add(\'viewing\');\n    show(i||0);\n  }\n  function enterPhotoFull(){\n    viewer.classList.add(\'photo-full\'); vfull.textContent=\'Exit fullscreen\';\n    if(viewer.requestFullscreen && !document.fullscreenElement){ try{ var p=viewer.requestFullscreen(); if(p&&p.catch) p.catch(function(){}); }catch(e){} }\n  }\n  function exitPhotoFull(){\n    viewer.classList.remove(\'photo-full\'); vfull.textContent=\'Fullscreen photo\';\n    if(document.fullscreenElement){ try{ var p=document.exitFullscreen(); if(p&&p.catch) p.catch(function(){}); }catch(e){} }\n  }\n  function togglePhotoFull(){ if(viewer.classList.contains(\'photo-full\')) exitPhotoFull(); else enterPhotoFull(); }\n  function closeViewer(){ exitPhotoFull(); viewer.classList.remove(\'on\'); viewer.setAttribute(\'aria-hidden\',\'true\'); document.body.classList.remove(\'viewing\'); }\n  document.querySelectorAll(\'.shot\').forEach(function(fig,i){\n    var a=fig.querySelector(\'a\');\n    if(a) a.addEventListener(\'click\',function(e){ if(e.metaKey||e.ctrlKey||e.shiftKey) return; e.preventDefault(); openViewer(i); });\n  });\n  var startBtn=document.getElementById(\'start-viewer\');\n  if(startBtn) startBtn.addEventListener(\'click\',function(e){ e.preventDefault(); openViewer(0); });\n  document.getElementById(\'v-close\').addEventListener(\'click\',closeViewer);\n  document.getElementById(\'v-prev\').addEventListener(\'click\',function(){ show(idx-1); });\n  document.getElementById(\'v-next\').addEventListener(\'click\',function(){ show(idx+1); });\n  vfull.addEventListener(\'click\',togglePhotoFull);\n  vexit.addEventListener(\'click\',exitPhotoFull);\n  document.addEventListener(\'fullscreenchange\',function(){ if(!document.fullscreenElement && viewer.classList.contains(\'photo-full\')){ viewer.classList.remove(\'photo-full\'); vfull.textContent=\'Fullscreen photo\'; } });\n  document.addEventListener(\'keydown\',function(e){\n    if(!viewer.classList.contains(\'on\')) return;\n    if(e.key===\'Escape\'){ if(viewer.classList.contains(\'photo-full\')){ e.preventDefault(); exitPhotoFull(); } else closeViewer(); }\n    else if(e.key===\'ArrowLeft\') show(idx-1);\n    else if(e.key===\'ArrowRight\') show(idx+1);\n  });\n  var sx=0, sy=0;\n  stage.addEventListener(\'touchstart\',function(e){ if(e.touches.length===1){ sx=e.touches[0].clientX; sy=e.touches[0].clientY; } },{passive:true});\n  stage.addEventListener(\'touchend\',function(e){ if(e.changedTouches.length!==1) return; var dx=e.changedTouches[0].clientX-sx, dy=e.changedTouches[0].clientY-sy; if(Math.abs(dx)>70 && Math.abs(dx)>Math.abs(dy)*1.5){ show(idx+(dx<0?1:-1)); } },{passive:true});\n})();\n</script>\n'
    page_html = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tiger Striped phone demo - Kendall Grettum - 3 jobs</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#14100d;color:#f4efe9;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}}
header{{padding:26px 18px;background:linear-gradient(135deg,#2b1b10,#14100d);border-bottom:2px solid #b85f2e}}
header h1{{margin:0 0 6px;font-size:24px}}header p{{margin:0;color:#d9c9bb;max-width:960px;line-height:1.5}}
nav{{position:sticky;top:0;z-index:5;display:flex;gap:8px;flex-wrap:wrap;padding:10px 14px;background:#1c1510ee;border-bottom:1px solid #4b3322;backdrop-filter:blur(6px)}}
nav a{{color:#f2c49c;text-decoration:none;font-weight:600;font-size:13px;padding:5px 9px;border:1px solid #5b3a25;border-radius:999px}}
nav a:hover{{background:#3a2415}}
#q{{display:block;margin:14px 14px 0;width:min(520px,calc(100% - 28px));padding:10px 12px;border-radius:10px;border:1px solid #5b3a25;background:#211811;color:#fff;font-size:14px}}
section{{padding:22px 0 10px;border-bottom:1px solid #2e2219}}
h2{{margin:0 0 6px;font-size:21px;color:#ffd2ad;padding:0 14px}}.intro{{margin:0 0 16px;color:#cbb8a7;max-width:1000px;line-height:1.5;font-size:14px;padding:0 14px}}
.grid{{display:grid;grid-template-columns:1fr;gap:22px;align-items:start;width:100%}}
.shot{{margin:0;background:#1d1611;border-left:0;border-right:0;border-radius:0;overflow:hidden;padding:0;width:100%}}
.shot img{{display:block;width:100%;height:auto;border-radius:0;background:#0b0908}}
.shot figcaption{{display:flex;flex-direction:column;gap:4px;padding:8px 14px 10px;font-size:12px;color:#d8c6b6}}
.shot figcaption b{{color:#fff;font-size:13px}}.shot figcaption span{{color:#927d6d;font-size:10px;word-break:break-all}}
.shot.pdf .btn{{display:inline-block;margin-top:4px;padding:6px 10px;background:#b85f2e;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;text-align:center}}
.shot.tour{{padding:0}}.shot.tour img{{max-height:none}}
.chapter-cover{{margin:0 0 14px;background:#0b0908;border-bottom:2px solid #b85f2e}}.chapter-cover img{{display:block;width:100%;height:auto}}
</style>{viewer_css}</head><body>
<header><h1>Tiger Striped phone demo - Kendall Grettum</h1>
<p>3 jobs at 112 Shannon Drive SE, Medicine Hat, Alberta, Canada: Roofing, Siding and Windows &amp; doors. The gallery has 7 numbered chapters. Every screenshot is high resolution ({WIDTH} px wide) and carries its stage header and explanation only on the image. The accounting screens also carry overlaid text explaining the automatic bookkeeping. Store XP purchase, gift card QR code, advertising, trades pages and every-page phone tour follow in order.</p></header>
{nav.replace('<nav>', '<nav><a href="#" id="start-viewer">View one screen at a time</a><a href="job-demo.pdf" target="_blank" rel="noopener" id="open-gallery-pdf">Open full gallery PDF</a>', 1)}{search}{''.join(parts)}{script}{viewer_html}</body></html>"""
    with open(os.path.join(OUT, 'index.html'), 'w') as fh:
        fh.write(page_html)

    # Combined, chaptered PDF: chapter cover, then the chapter pages, in order.
    # Very tall screenshots (over 60,000 px) are cut into balanced tiles so they stay wide and readable.
    MAX_PAGE_HEIGHT = 14400.0
    FOOTER_H = 20.0
    TILE_H = 60000.0
    pdf_doc = fitz.open()
    toc = []
    page_no = 1
    total_sources = 0
    for ch in chapters:
        toc.append([1, f'Chapter {ch["number"]}: {ch["title"]}', page_no])
        paths = [ch['cover']] + ch['pdf_paths']
        for img_path in paths:
            img = Image.open(img_path).convert('RGB')
            iw, ih = img.size
            step = int(TILE_H)
            n_tiles = max(1, (ih + step - 1) // step)
            step = (ih + n_tiles - 1) // n_tiles
            for ti in range(n_tiles):
                y0 = ti * step
                y1 = min(ih, y0 + step)
                tile = img.crop((0, y0, iw, y1))
                buf = io.BytesIO()
                tile.save(buf, 'JPEG', quality=JPEG_QUALITY)
                jpg = buf.getvalue()
                buf.close()
                th = y1 - y0
                scale = min(1.0, (MAX_PAGE_HEIGHT - FOOTER_H) / th) if th else 1.0
                w, h = iw * scale, th * scale
                pg = pdf_doc.new_page(width=w, height=h + FOOTER_H)
                pg.insert_image(fitz.Rect(0, 0, w, h), stream=jpg)
                page_no += 1
                total_sources += 1
            img.close()
    total_pages = pdf_doc.page_count
    for idx, pg in enumerate(pdf_doc, start=1):
        w, h = pg.rect.width, pg.rect.height
        y0 = h - FOOTER_H
        pg.draw_rect(fitz.Rect(0, y0, w, h), fill=BG, color=None)
        pg.draw_line(fitz.Point(0, y0), fitz.Point(w, y0), color=COPPER, width=0.8)
        fs = max(6.0, min(9.0, w * 0.030))
        label = f'Page {idx} of {total_pages}'
        tw = fitz.get_text_length(label, fontname='helv', fontsize=fs)
        pg.insert_text(fitz.Point((w - tw) / 2, y0 + (FOOTER_H + fs * 0.70) / 2),
                       label, fontname='helv', fontsize=fs, color=SOFT)
    pdf_doc.set_toc(toc)
    pdf_doc.save(os.path.join(OUT, 'job-demo.pdf'), garbage=3, deflate=True)
    pdf_doc.close()
    print('DONE', len(chapters), 'chapters;', total_sources, 'source pages;', total_pages, 'PDF pages with numbers')


if __name__ == '__main__':
    main()
