# -*- coding: utf-8 -*-
r"""Convert plain-text captions and DAFTAR TABEL/GAMBAR entries into native Word fields.

Strategy B (chosen to avoid touching Heading 1 / manual table of contents):
  - body captions: prefix "Gambar 3." stays literal, the running number becomes
    { SEQ Gambar \* ARABIC }, with \r 1 on the first caption of each chapter;
  - the paragraph gets the built-in `Caption` style (visual formatting remains
    entirely in the existing direct pPr/rPr, so rendering does not change);
  - each list becomes one { TOC \h \z \c "Gambar"/"Tabel" } field (Table of
    Figures) whose cached result is the original 26 entries, byte-for-byte.

Only word/document.xml and word/styles.xml are rewritten; every other ZIP
member is copied unchanged. Zotero field codes and sectPr are never touched.
"""
import argparse
import copy
import re
import sys
import zipfile
from collections import defaultdict
from lxml import etree

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
XML_SPACE = "{http://www.w3.org/XML/1998/namespace}space"
CAPTION_RE = re.compile(r"^(Gambar|Tabel) (\d+)\.(\d+)(.*)$", re.DOTALL)


def q(tag):
    return W + tag


def serialize(tree):
    return etree.tostring(tree, xml_declaration=True, encoding="UTF-8", standalone=True)


def fld(kind):
    r = etree.Element(q("r"))
    etree.SubElement(r, q("fldChar")).set(q("fldCharType"), kind)
    return r


def instr(code):
    r = etree.Element(q("r"))
    it = etree.SubElement(r, q("instrText"))
    it.set(XML_SPACE, "preserve")
    it.text = code
    return r


def text_run(text, rpr=None):
    r = etree.Element(q("r"))
    if rpr is not None:
        r.append(copy.deepcopy(rpr))
    t = etree.SubElement(r, q("t"))
    t.set(XML_SPACE, "preserve")
    t.text = text
    return r


def ptext(p):
    return "".join(t.text or "" for t in p.iter(q("t")))


def ensure_caption_style(styles):
    if any(s.get(q("styleId")) == "Caption" for s in styles.iter(q("style"))):
        return False
    st = etree.Element(q("style"))
    st.set(q("type"), "paragraph")
    st.set(q("styleId"), "Caption")
    etree.SubElement(st, q("name")).set(q("val"), "caption")
    etree.SubElement(st, q("basedOn")).set(q("val"), "Normal")
    etree.SubElement(st, q("next")).set(q("val"), "Normal")
    etree.SubElement(st, q("uiPriority")).set(q("val"), "35")
    etree.SubElement(st, q("qFormat"))
    styles.append(st)
    return True


def add_pstyle(p, name):
    pPr = p.find(q("pPr"))
    if pPr is None:
        pPr = etree.Element(q("pPr"))
        p.insert(0, pPr)
    if any(s.get(q("val")) == name for s in pPr.findall(q("pStyle"))):
        return
    st = etree.Element(q("pStyle"))
    st.set(q("val"), name)
    pPr.insert(0, st)


def convert(src, dst):
    with zipfile.ZipFile(src) as z:
        doc = etree.fromstring(z.read("word/document.xml"))
        styles = etree.fromstring(z.read("word/styles.xml"))
        members = {n: z.read(n) for n in z.namelist()}
        infos = z.infolist()

    body = doc.find(q("body"))
    paras = list(body.iter(q("p")))

    # Locate the lists and the start of the running text.
    def find_exact(text, after=-1):
        hits = [i for i, p in enumerate(paras) if ptext(p).strip() == text and i > after]
        if not hits:
            raise SystemExit("heading not found: " + text)
        return hits[-1]

    t_head = find_exact("DAFTAR TABEL")
    g_head = find_exact("DAFTAR GAMBAR", t_head)
    body_start = next(
        (i for i in range(g_head + 1, len(paras))
         if ptext(paras[i]).strip() == "BAB I"),
        None,
    )
    if body_start is None:
        raise SystemExit("BAB I not found after DAFTAR GAMBAR")

    style_added = ensure_caption_style(styles)
    seen = set()
    cap_count = 0
    for p in paras[body_start:]:
        txt = ptext(p).strip()
        m = CAPTION_RE.match(txt)
        if not m:
            continue
        label, chapter, number, tail = m.groups()
        runs = [c for c in p if c.tag == q("r")]
        if len(runs) != 1 or any(r.find(q("fldChar")) is not None for r in runs):
            raise SystemExit("unexpected caption run structure: " + txt[:60])
        run = runs[0]
        ts = run.findall(q("t"))
        if len(ts) != 1 or ptext(p) != ts[0].text:
            raise SystemExit("unexpected caption text structure: " + txt[:60])
        rpr = run.find(q("rPr"))

        add_pstyle(p, "Caption")
        key = (label, chapter)
        code = f" SEQ {label} "
        if key not in seen:
            code += f"\\r 1 "
            seen.add(key)
        code += "\\* ARABIC "

        pos = list(p).index(run)
        p.remove(run)
        new_nodes = [
            text_run(f"{label} {chapter}.", rpr),
            fld("begin"),
            instr(code),
            fld("separate"),
            text_run(number, rpr),
            fld("end"),
            text_run(tail, rpr),
        ]
        for offset, node in enumerate(new_nodes):
            p.insert(pos + offset, node)
        cap_count += 1

    # Wrap each list section in one Table of Figures field; keep every original
    # result run (including w:tab and page number) exactly where it was.
    groups = {
        "Tabel": [paras[i] for i in range(t_head + 1, g_head)
                  if ptext(paras[i]).strip().startswith("Tabel ")],
        "Gambar": [paras[i] for i in range(g_head + 1, body_start)
                   if ptext(paras[i]).strip().startswith("Gambar ")],
    }
    for label, plist in groups.items():
        if not plist:
            raise SystemExit("empty list: " + label)
        code = f' TOC \\h \\z \\c "{label}" '
        first, last = plist[0], plist[-1]
        idx = next(i for i, c in enumerate(first) if c.tag == q("r"))
        for offset, node in enumerate([fld("begin"), instr(code), fld("separate")]):
            first.insert(idx + offset, node)
        last.append(fld("end"))

    members["word/document.xml"] = serialize(doc)
    members["word/styles.xml"] = serialize(styles)

    with zipfile.ZipFile(dst, "w") as out:
        for info in infos:
            out.writestr(info, members[info.filename])

    print(f"captions converted: {cap_count}; TOC fields: 2; Caption style added: {style_added}")
    print("sequences with reset:", len(seen))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="src", required=True)
    ap.add_argument("--out", dest="dst", required=True)
    a = ap.parse_args()
    convert(a.src, a.dst)
