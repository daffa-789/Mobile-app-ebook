# -*- coding: utf-8 -*-
"""Tanam ulang seluruh gambar naskah (Gambar 1.1 - Gambar 3.21) ke DOCX.

Pemetaan media -> berkas diverifikasi dengan membandingkan hash media di
DOCX dengan hash berkas pada commit yang tercatat (a6f68b5). Ukuran gambar
(wp:extent / a:ext) diperbaiki bila rasio aspek PNG berubah.
"""
import hashlib
import os
import shutil
import subprocess
import sys
import zipfile

from lxml import etree

ROOT = r"E:\Wahidiyah Book Mobile app"
THESIS = os.path.join(ROOT, "project-resources", "documents", "thesis")
DOCX = os.path.join(THESIS, "_source", "Doc1_BAB1_Zotero_BASE.docx")
WFDIR = os.path.join(THESIS, "wireframes")
REF = "a6f68b5"
# Batas tinggi cetak agar layar potret tidak melampaui satu halaman A4.
MAX_FIGURE_HEIGHT_EMU = int(round(14.5 / 2.54 * 914400))

MAP = {
    "word/media/image2.png": ("arsitektur_mobile_ebook.png", False),
    "word/media/image3.png": ("fig_kerangka_konseptual.png", False),
    "word/media/image4.png": ("fig_metodologi_7_tahap.png", False),
    "word/media/image5.png": ("fig_arsitektur_reactnative.png", False),
    "word/media/image6.png": ("fig_use_case.png", False),
    "word/media/image7.png": ("fig_erd.png", False),
    "word/media/image8.png": ("fig_activity_pencarian.png", False),
    "word/media/image9.png": ("fig_sequence_pencarian.png", False),
    "word/media/image10.png": ("wf-mobile.png", True),
    "word/media/image11.png": ("wf-admin-dashboard.png", True),
    "word/media/image12.png": ("wf-admin-buku.png", True),
    "word/media/image13.png": ("wf-admin-pengguna.png", True),
    "word/media/image14.png": ("wf-admin-agenda.png", True),
    "word/media/image15.png": ("wf-admin-log.png", True),
    "word/media/image16.png": ("wf-admin-unggah.png", True),
    "word/media/image17.png": ("wf-m-beranda.png", True),
    "word/media/image18.png": ("wf-m-cari.png", True),
    "word/media/image19.png": ("wf-m-pdf.png", True),
    "word/media/image20.png": ("wf-m-teks.png", True),
    "word/media/image21.png": ("wf-m-kalender.png", True),
    "word/media/image22.png": ("wf-m-pro.png", True),
    "word/media/image23.png": ("wf-m-profil.png", True),
    "word/media/image24.png": ("wf-m-masuk.png", True),
}

NS = {
    "wp": "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "pr": "http://schemas.openxmlformats.org/package/2006/relationships",
}


def png_size(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")


def local_path(name, in_wf):
    return os.path.join(WFDIR, name) if in_wf else os.path.join(THESIS, name)


def git_bytes(rel):
    res = subprocess.run(["git", "-C", ROOT, "show", "%s:%s" % (REF, rel)],
                         capture_output=True)
    return res.stdout if res.returncode == 0 else b""


zin = zipfile.ZipFile(DOCX)
media = {n: zin.read(n) for n in zin.namelist() if n.startswith("word/media/")}
plan, warn = {}, []
for target, (name, in_wf) in MAP.items():
    if target not in media:
        warn.append("media hilang: " + target)
        continue
    rel = ("project-resources/documents/thesis/wireframes/" + name if in_wf
           else "project-resources/documents/thesis/" + name)
    old_git = git_bytes(rel)
    same = old_git and hashlib.md5(old_git).hexdigest() == hashlib.md5(media[target]).hexdigest()
    cur = open(local_path(name, in_wf), "rb").read()
    osz, nsz = png_size(media[target]), png_size(cur)
    plan[target] = (name, cur, osz, nsz)
    print("%-22s %-26s %s  %sx%s -> %sx%s" % (
        target.split("/")[-1], name, "cocok" if same else "BERUBA",
        osz[0], osz[1], nsz[0], nsz[1]))
for w in warn:
    print(w)

rels = etree.fromstring(zin.read("word/_rels/document.xml.rels"))
rid2target = {}
for rel in rels.findall("pr:Relationship", NS):
    if rel.get("Target", "").startswith("media/"):
        rid2target[rel.get("Id")] = "word/" + rel.get("Target")

doc = etree.fromstring(zin.read("word/document.xml"))
fixed = 0
for inline in doc.iter("{%s}inline" % NS["wp"]):
    blip = inline.find(".//a:blip", NS)
    if blip is None:
        continue
    target = rid2target.get(blip.get("{%s}embed" % NS["r"]))
    if target not in plan:
        continue
    name, newdata, osz, nsz = plan[target]
    ext = inline.find("wp:extent", NS)
    aext = inline.find(".//a:ext", NS)
    if ext is None:
        continue
    cx = int(ext.get("cx"))
    ratio = nsz[1] / float(nsz[0])
    new_cx = min(cx, int(round(MAX_FIGURE_HEIGHT_EMU / ratio)))
    new_cy = int(round(new_cx * ratio))
    if new_cx != cx or new_cy != int(ext.get("cy")):
        print("  ukuran %s: %d x %d -> %d x %d" % (
            name, cx, int(ext.get("cy")), new_cx, new_cy))
        ext.set("cx", str(new_cx))
        ext.set("cy", str(new_cy))
        if aext is not None:
            aext.set("cx", str(new_cx))
            aext.set("cy", str(new_cy))
        fixed += 1

doc_xml = etree.tostring(doc, xml_declaration=True, encoding="UTF-8", standalone=True)
tmp = DOCX + ".tmp"
zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
for item in zin.infolist():
    if item.filename == "word/document.xml":
        zout.writestr(item, doc_xml)
    elif item.filename in plan:
        zout.writestr(item, plan[item.filename][1])
    else:
        zout.writestr(item, zin.read(item.filename))
zout.close()
zin.close()
shutil.move(tmp, DOCX)
print("OK  %d gambar ditanam, %d ukuran disesuaikan" % (len(plan), fixed))
