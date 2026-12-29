#!/usr/bin/env python3
"""Packages the screenshot gallery into two separate, extractable ZIP files.

Part 1: sign-in, welcome, books before the job, simulation, the full roofing
job walkthrough, books after each step and after completion, every PDF (real
PDF + a screenshot of every page), and every administrator portal with its use.

Part 2: every accounting & bookkeeping file after the job closes, the sales,
partner, crew, customer and public portals, plus the simulation cleanup proof.

Each archive has its own index.html, README.md, shots/, shots.json (and part 1
also has pdfs/ and pdf-pages/). Images are recompressed to fit under the email
attachment limit while staying readable.
"""
import html
import json
import os
import re
import shutil
import zipfile

from PIL import Image
import pymupdf as fitz

ROOT = os.path.abspath("files/gallery")
OUT_DIR = os.path.abspath("files")
WORK = os.path.abspath("/tmp/tsf-gallery-package")
TARGET_ZIP = int(16.2 * 1024 * 1024)
esc = html.escape

PART1_NAME = "Tiger-Striped-Gallery-Part-1"
PART2_NAME = "Tiger-Striped-Gallery-Part-2"
PART1_ZIP = os.path.join(OUT_DIR, "Tiger-Striped-Gallery-Part-1.zip")
PART2_ZIP = os.path.join(OUT_DIR, "Tiger-Striped-Gallery-Part-2.zip")

PART1_SECTIONS = [
    "Start here — Sign-in and welcome",
    "Books before the job — clean office",
    "Simulation ecosystem",
    "Roofing job walkthrough",
    "Books updates after each step",
    "Books after the job — completed roofing job",
    "PDF library",
    "Portals — Admin (office)",
]
PART2_SECTIONS = [
    "Accounting & bookkeeping",
    "Portals — Sales",
    "Portals — Partner",
    "Portals — Crew",
    "Portals — Customer",
    "Portals — Public site",
    "Simulation cleanup",
]
DISPLAY = {
    "PDF library": "PDF files — Quote, Invoice, Escrow receipts, work order (screenshot of every page)",
    "Portals — Admin (office)": "Administrator portals — every screen and what it is used for",
}
BLURB = {
    "Start here — Sign-in and welcome": "The demo opens on the sign-in page, then the welcome page. One sign-in opens four doors: Customer, Sales associate, Partner and Administrator.",
    "Books before the job — clean office": "BEFORE the job: clean-office accounting overview, journal with the single opening entry, profit and loss, balance sheet and job costing. Compare these with the AFTER screens.",
    "Simulation ecosystem": "A temporary test office built in one click by the administrator: 1 administrator, 50 sales staff, 50 partner contractors with single and multiple crews, 96 crew logins and 50 customers. Everything is tagged temporary and deleted in one step at the end.",
    "Roofing job walkthrough": "One roofing job from the customer quote request through estimator, Quote & estimate PDF, customer acceptance and signature, partner auction, bid, award, contract, materials, invoice, escrow, supplier payment, material release, partner agreement, safety sign-off, QR check-in, progress, completion, both acceptances, contractor payment, holdback release and final documents. Each screenshot shows the button pressed and the screen that opens next.",
    "Books updates after each step": "The books captured again after every money step: invoice, escrow payment, supplier payment, material release, contractor payment and holdback release. Every press of a job button posts a balanced journal entry automatically.",
    "Books after the job — completed roofing job": "AFTER the job: the same accounting screens as the BEFORE chapter, now updated by the completed roofing job — overview, profit and loss, balance sheet, job costing, job financials, journal entries and escrow register.",
    "PDF library": "Every real PDF generated for the roofing job: Quote & estimate PDF, Invoice PDF, Escrow receipt PDFs (customer escrow funded and final escrow closed), the work order and every filed job PDF. Each PDF is inside the archive under pdfs/, and every page is included as a screenshot under pdf-pages/ and shown below.",
    "Accounting & bookkeeping": "Every accounting and bookkeeping file after the job closes: overview, banking, cash flow, chart of accounts, journal entries, budgets, overhead and tax, profit and loss, balance sheet, job costing, job financials, month-end close, GST, T5018, statements, exports, loans, spend, spreadsheets, accountant meetings, accounting portal, receipts register, escrow register, purchase orders, partner money and partner receipts.",
    "Portals — Admin (office)": "Every administrator portal and what it is used for. Each screenshot below shows the administrator screen and its caption explains its use.",
    "Portals — Sales": "The sales associate portal: today, inbox, sales den, customer book, customer file, leaderboard, estimator, work orders, job, quotes, Tiger Store, advertising, make-the-sale, customer timeline, messenger, documents, auctions, partners, main partner, health & safety and support.",
    "Portals — Partner": "The partner contractor portal: partner home, today, inbox, auction portal, auctions, jobs in progress, work orders, job, partner money, partner receipts, advertising, Tiger Store, crew, health & safety, map, bid rules, contract, contractor agreement, contractor customer, job chat, support and welcome.",
    "Portals — Crew": "The crew portal: crew home, today, work orders, jobs in progress, job, QR check-in, on-site, job chat, health & safety, TradeSbook, auctions, auction portal, map, inbox, welcome, market, scan, support and the customer-side views a crew login can see.",
    "Portals — Customer": "The customer portal: today, inbox, welcome, job chat, customer home, customer contracts, customer estimates, customer inside, stats, help, progress, documents, disputes, auctions, contractor, sales contacts, market, quote, quote view, partner sign-up, health & safety, main partner, outside partner, privacy and Tiger Store.",
    "Portals — Public site": "The public website: welcome, sign-in, customer sign-in, quote form, partner sign-up, main and outside partner pages, advertising, ballpark estimator, every trade page (roofing, siding, stone, solar, HVAC, electrical, plumbing, steamfitting, carpentry, drywall, welding, windows, eavestrough, painting, insulation, concrete), quote view, store tracking, security and status.",
    "Simulation cleanup": "The administrator deletes the temporary ecosystem: the confirmation names every temporary account and record, and after one click the simulation is gone while the real owner account and real records remain untouched.",
}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def load_data():
    with open(os.path.join(ROOT, "shots.json"), encoding="utf-8") as fh:
        return json.load(fh)


def build_pdf_entries():
    data = load_data()
    pdfs = data.get("savedPdfs") or []
    entries = []
    for p in pdfs:
        f = p.get("file", "")
        src = os.path.join(ROOT, "pdfs", f)
        if not os.path.isfile(src):
            print("MISSING PDF", f)
            continue
        doc = fitz.open(src)
        base = slug(os.path.splitext(f)[0])
        pages = []
        for i in range(len(doc)):
            png_name = f"{base}-p{i + 1}.png"
            png_path = os.path.join(ROOT, "pdf-pages", png_name)
            if not os.path.isfile(png_path):
                pages_dir = os.path.join(ROOT, "pdf-pages")
                os.makedirs(pages_dir, exist_ok=True)
                pix = doc[i].get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
                pix.save(png_path)
            pages.append(png_path)
        entries.append({"kind": p.get("kind", "PDF"), "name": p.get("name", f), "file": f,
                        "desc": p.get("desc", ""), "pages": pages, "page_count": len(doc),
                        "size_kb": os.path.getsize(src) // 1024,
                        "src_pdf": src})
        doc.close()
    return entries


def save_jpeg(src, dst, max_width, quality):
    im = Image.open(src)
    if im.mode in ("RGBA", "P", "LA"):
        bg = Image.new("RGB", im.size, (18, 14, 12))
        im = im.convert("RGBA")
        bg.paste(im, mask=im.split()[-1])
        im = bg
    else:
        im = im.convert("RGB")
    w, h = im.size
    if w > max_width:
        nh = max(1, round(h * max_width / w))
        im = im.resize((max_width, nh), Image.LANCZOS)
    im.save(dst, "JPEG", quality=quality, optimize=True, progressive=True)


def prepare_part(part_idx, name, sections, shots, pdf_entries=None):
    pdir = os.path.join(WORK, name)
    if os.path.isdir(pdir):
        shutil.rmtree(pdir)
    os.makedirs(os.path.join(pdir, "shots"), exist_ok=True)
    if pdf_entries is not None:
        os.makedirs(os.path.join(pdir, "pdfs"), exist_ok=True)
        os.makedirs(os.path.join(pdir, "pdf-pages"), exist_ok=True)
    by_sec = {}
    for sh in shots:
        if sh.get("section") in sections:
            by_sec.setdefault(sh.get("section"), []).append(sh)
    for lst in by_sec.values():
        lst.sort(key=lambda s: int(s.get("index") or 0))
    return pdir, by_sec


def write_index(pdir, part_idx, name, sections, by_sec, pdf_entries, total_shots):
    style = """
    :root{color-scheme:dark}*{box-sizing:border-box}
    body{margin:0;background:#140f0c;color:#f3e7da;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
    .wrap{display:grid;grid-template-columns:270px minmax(0,1fr);min-height:100vh}
    nav{position:sticky;top:0;align-self:start;height:100vh;overflow:auto;padding:20px 16px;border-right:1px solid #3a2a1e;background:#1b1410}
    nav h2{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#e0a36b;margin:0 0 12px}
    nav a{display:flex;justify-content:space-between;gap:8px;padding:7px 8px;border-radius:8px;color:#e9d8c6;text-decoration:none;font-size:13px}
    nav a:hover{background:#2a1e16}nav b{color:#e0a36b}
    main{padding:28px 34px 80px;max-width:1500px}
    .hero{border:1px solid #4a3524;background:linear-gradient(135deg,#241912,#17110d);border-radius:16px;padding:24px 28px;margin-bottom:26px}
    .eyebrow{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#e0a36b;font-weight:700}
    h1{margin:8px 0 10px;font-size:28px;line-height:1.2}.hero p{margin:0;color:#d9c6b4;max-width:1000px}
    section{margin:38px 0 0;scroll-margin-top:16px}
    .sec-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #3a2a1e;padding-bottom:10px;margin-bottom:12px;gap:16px}
    .sec-head h2{margin:2px 0 0;font-size:22px}.count{color:#e0a36b;font-size:13px;white-space:nowrap}
    .lede{color:#d4c0ad;max-width:1150px;margin:8px 0 18px}
    figure{margin:0 0 26px;border:1px solid #3a2a1e;border-radius:12px;overflow:hidden;background:#1c1510}
    figure img{display:block;width:100%;height:auto;background:#0e0b09}
    figcaption{padding:12px 16px 14px}.cap-title{font-weight:700;color:#ffe6ce;margin-bottom:4px}
    figcaption p{margin:0;color:#d2beaa;font-size:14px}.meta{margin-top:7px;font-size:12px;color:#a98d74}
    .pdf-card{border:1px solid #4a3524;border-radius:12px;background:#1c1510;padding:16px 18px 18px;margin:0 0 24px}
    .pdf-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:10px}
    .pill{display:inline-block;background:#3b2818;color:#f0b37e;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
    .pdf-head h3{margin:6px 0 2px;font-size:18px}.muted{color:#b49a83}.small{font-size:13px}
    .btn{display:inline-block;background:#e0a36b;color:#1a120d;text-decoration:none;font-weight:700;padding:8px 13px;border-radius:8px;white-space:nowrap}
    .pdf-pages{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
    .pdf-pages img{width:100%;height:auto;border:1px solid #3a2a1e;border-radius:8px;display:block}
    @media(max-width:900px){.wrap{grid-template-columns:1fr}nav{position:static;height:auto;border-right:0;border-bottom:1px solid #3a2a1e}main{padding:18px}}
    """
    title = ("Tiger Striped step-by-step gallery — Part 1: Sign-in, welcome, roofing job, PDFs, books before & after, and every administrator portal"
             if part_idx == 1 else
             "Tiger Striped step-by-step gallery — Part 2: Accounting & bookkeeping, sales, partner, crew, customer and public portals, plus cleanup")
    lead = ("Part 1 starts at the sign-in page then the welcome page, shows the clean books BEFORE the job, builds the temporary office, "
            "runs one roofing job step by step to the final receipt, shows the books updating after every money step and AFTER completion, "
            "includes the real Quote & estimate PDF, Invoice PDF, Escrow receipts and a screenshot of every PDF page, and every administrator portal with its use."
            if part_idx == 1 else
            "Part 2 shows every accounting & bookkeeping file after the job closes, then every remaining portal with the completed roofing job on file: "
            "Sales, Partner, Crew, Customer and the Public site, followed by the proof that the temporary simulation office and its records were deleted in one step while the real owner stayed intact.")
    toc = []
    for s in sections:
        items = by_sec.get(s) or []
        if s == "PDF library" and part_idx == 1:
            count = len(pdf_entries or [])
        else:
            count = len(items)
        if not count:
            continue
        toc.append(f'<a href="#{slug(s)}"><span>{esc(DISPLAY.get(s, s))}</span><b>{count}</b></a>')
    body = []
    for s in sections:
        if s == "PDF library":
            if part_idx != 1 or not pdf_entries:
                continue
            body.append(f'<section id="{slug(s)}">')
            body.append(f'<div class="sec-head"><div><div class="eyebrow">Chapter</div><h2>{esc(DISPLAY.get(s, s))}</h2></div><span class="count">{len(pdf_entries)} PDFs · every page as a screenshot</span></div>')
            body.append(f'<p class="lede">{esc(BLURB[s])}</p>')
            for p in pdf_entries:
                pages_label = f'{p["page_count"]} page' + ("" if p["page_count"] == 1 else "s")
                body.append('<article class="pdf-card">')
                body.append(f'<div class="pdf-head"><div><span class="pill">{esc(p["kind"])}</span><h3>{esc(p["name"])}</h3><div class="muted small">{esc(p["desc"])} · {pages_label} · {p["size_kb"]:,} KB</div></div><a class="btn" href="pdfs/{esc(p["file"])}" target="_blank" rel="noopener">Open real PDF</a></div>')
                body.append('<div class="muted small" style="margin:6px 0 10px">Screenshot of every page of this PDF:</div>')
                body.append('<div class="pdf-pages">')
                for pth in p["packaged_pages"]:
                    body.append(f'<a href="{esc(pth)}" target="_blank" rel="noopener"><img loading="lazy" src="{esc(pth)}" alt="{esc(p["name"])} page"></a>')
                body.append('</div></article>')
            body.append('</section>')
            continue
        items = by_sec.get(s) or []
        if not items:
            continue
        body.append(f'<section id="{slug(s)}">')
        body.append(f'<div class="sec-head"><div><div class="eyebrow">Chapter</div><h2>{esc(DISPLAY.get(s, s))}</h2></div><span class="count">{len(items)} screenshots</span></div>')
        if s in BLURB:
            body.append(f'<p class="lede">{esc(BLURB[s])}</p>')
        for sh in items:
            fn = sh.get("file", "")
            if not os.path.isfile(os.path.join(pdir, "shots", fn)):
                continue
            meta = " · ".join([x for x in [sh.get("role"), sh.get("route")] if x])
            body.append('<figure>')
            body.append(f'<a href="shots/{esc(fn)}" target="_blank" rel="noopener"><img loading="lazy" src="shots/{esc(fn)}" alt="{esc(sh.get("title", ""))}"></a>')
            body.append(f'<figcaption><div class="cap-title">{esc(sh.get("title", ""))}</div><p>{esc(sh.get("desc", ""))}</p>{f"<div class=meta>{esc(meta)}</div>" if meta else ""}</figcaption></figure>')
        body.append('</section>')
    doc = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title><style>{style}</style></head><body>
<div class="wrap"><nav><h2>Tiger Striped gallery</h2><div class="muted small" style="margin-bottom:10px">Part {part_idx} of 2 · {total_shots} screenshots</div>{''.join(toc)}</nav>
<main><header class="hero"><div class="eyebrow">Tiger Striped demo gallery · Part {part_idx} of 2</div><h1>{esc(title)}</h1><p>{esc(lead)}</p></header>
{''.join(body)}
</main></div></body></html>"""
    with open(os.path.join(pdir, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(doc)
    # README
    md = [f"# {title}", "", lead, "", f"Open index.html in a browser for the full illustrated gallery.", ""]
    for s in sections:
        items = by_sec.get(s) or []
        if s == "PDF library":
            if part_idx == 1 and pdf_entries:
                md.append(f"## {DISPLAY.get(s, s)}")
                for p in pdf_entries:
                    md.append(f"- {p['kind']} — {p['name']} (`pdfs/{p['file']}`, {p['page_count']} pages; page screenshots in `pdf-pages/`)")
                md.append("")
            continue
        if not items:
            continue
        md.append(f"## {DISPLAY.get(s, s)} ({len(items)})")
        if s in BLURB:
            md.append(BLURB[s])
        md.append("")
        for sh in items:
            md.append(f"- **{sh.get('title', '')}** — `shots/{sh.get('file', '')}` — {sh.get('desc', '')}")
        md.append("")
    with open(os.path.join(pdir, "README.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(md))


def package_part(part_idx, name, zip_path, sections, pdf_entries=None, settings=(1280, 68, 80), target=TARGET_ZIP):
    data = load_data()
    shots = data.get("shots") or []
    width, quality, pdf_quality = settings
    pdir, by_sec = prepare_part(part_idx, name, sections, shots, pdf_entries)
    total_shots = 0
    packed = []
    for s in sections:
        if s == "PDF library":
            continue
        for sh in by_sec.get(s) or []:
            src_fn = sh.get("file", "")
            src = os.path.join(ROOT, "shots", src_fn)
            if not os.path.isfile(src):
                print("MISSING SHOT", src_fn)
                continue
            dst = os.path.join(pdir, "shots", src_fn)
            save_jpeg(src, dst, width, quality)
            packed.append(sh)
            total_shots += 1
    if pdf_entries is not None:
        for p in pdf_entries:
            dst_pdf = os.path.join(pdir, "pdfs", p["file"])
            shutil.copy2(p["src_pdf"], dst_pdf)
            packaged_pages = []
            for pg in p["pages"]:
                base = os.path.splitext(os.path.basename(pg))[0] + ".jpg"
                dst = os.path.join(pdir, "pdf-pages", base)
                save_jpeg(pg, dst, 1240, pdf_quality)
                packaged_pages.append(f"pdf-pages/{base}")
            p["packaged_pages"] = packaged_pages
    write_index(pdir, part_idx, name, sections, by_sec, pdf_entries, total_shots)
    part_meta = {
        "part": part_idx,
        "name": name,
        "sections": [s for s in sections if (by_sec.get(s) or (s == "PDF library" and pdf_entries))],
        "screenshots": total_shots,
        "pdfs": len(pdf_entries or []),
        "pdf_pages": sum(len(p["pages"]) for p in (pdf_entries or [])),
        "settings": {"width": width, "quality": quality, "pdf_quality": pdf_quality},
        "shots": packed,
        "savedPdfs": [{k: v for k, v in p.items() if k not in ("pages", "packaged_pages", "src_pdf")} for p in (pdf_entries or [])],
    }
    with open(os.path.join(pdir, "shots.json"), "w", encoding="utf-8") as fh:
        json.dump(part_meta, fh, indent=1)
    if os.path.exists(zip_path):
        os.unlink(zip_path)
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for base, _, files in os.walk(pdir):
            files.sort()
            for f in files:
                full = os.path.join(base, f)
                rel = os.path.relpath(full, WORK)
                zf.write(full, rel)
    return os.path.getsize(zip_path), part_meta


def main():
    os.makedirs(WORK, exist_ok=True)
    pdf_entries = build_pdf_entries()
    results = []
    for part_idx, name, zip_path, sections in [
        (1, PART1_NAME, PART1_ZIP, PART1_SECTIONS),
        (2, PART2_NAME, PART2_ZIP, PART2_SECTIONS),
    ]:
        # Try progressively smaller images until the archive fits the email budget.
        trials = [(1280, 68, 80), (1240, 60, 76), (1200, 54, 72), (1160, 48, 68), (1120, 42, 62)]
        chosen = None
        for (w, q, pq) in trials:
            # refresh pdf page list each attempt (packaged_pages gets rebuilt)
            size, meta = package_part(part_idx, name, zip_path, sections, pdf_entries if part_idx == 1 else None, (w, q, pq))
            print(f"PART {part_idx} try width={w} q={q}: {size / 1048576:.2f} MiB, shots={meta['screenshots']}, pdfpages={meta['pdf_pages']}")
            chosen = (size, meta, (w, q, pq))
            if size <= TARGET_ZIP:
                break
        size, meta, settings = chosen
        results.append({"part": part_idx, "zip": os.path.basename(zip_path), "bytes": size, "MiB": round(size / 1048576, 2),
                        "screenshots": meta["screenshots"], "pdfs": meta["pdfs"], "pdf_pages": meta["pdf_pages"],
                        "sections": meta["sections"], "settings": meta["settings"]})
    summary = {"generatedFrom": "files/gallery/shots.json", "parts": results,
               "zipBudgetMiB": round(TARGET_ZIP / 1048576, 2)}
    with open(os.path.join(OUT_DIR, "gallery-package.json"), "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=1)
    print("PACKAGE_OK", json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
