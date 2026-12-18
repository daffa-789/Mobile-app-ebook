# -*- coding: utf-8 -*-
"""Seragamkan semua halaman naskah menjadi A4 potret dan sesuaikan gambar.

Sebelumnya delapan diagram lebar ditempatkan pada section landscape agar muat,
sehingga ukuran halaman Word tidak seragam. Skrip ini:
  1. Mengubah semua sectPr menjadi A4 potret dengan margin yang sama
     (kiri 4 cm, kanan 3 cm, atas 4 cm, bawah 3 cm).
  2. Memperkecil gambar inline yang lebih lebar dari 14 cm atau lebih tinggi
     dari 20 cm dengan tetap menjaga rasio aspek (wp:extent + a:ext).
"""
import os
import shutil
import zipfile

from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
DOCX = os.path.join(HERE, "_source", "Doc1_BAB1_Zotero_BASE.docx")

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
WP = "{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"

MAX_W_EMU = int(round(14.0 / 2.54 * 914400))   # 14 cm (lebar teks A4 potret)
MAX_H_EMU = int(round(20.0 / 2.54 * 914400))   # 20 cm (sisa ruang untuk caption)


def main():
    zin = zipfile.ZipFile(DOCX)
    doc = etree.fromstring(zin.read("word/document.xml"))

    # 1) Semua section -> A4 potret dengan margin seragam
    n_sec = 0
    n_fix = 0
    for sect in doc.iter(W + "sectPr"):
        n_sec += 1
        pg = sect.find(W + "pgSz")
        if pg is not None:
            was_landscape = pg.get(W + "orient") == "landscape"
            pg.set(W + "w", "11906")
            pg.set(W + "h", "16838")
            if W + "orient" in pg.attrib:
                del pg.attrib[W + "orient"]
            if was_landscape:
                n_fix += 1
        mar = sect.find(W + "pgMar")
        if mar is not None:
            for k, v in (("top", "2268"), ("right", "1701"), ("bottom", "1701"),
                         ("left", "2268"), ("header", "1247"), ("footer", "907"),
                         ("gutter", "0")):
                mar.set(W + k, v)

    # 2) Gambar inline: batasi lebar 14 cm dan tinggi 20 cm
    n_img = 0
    for inl in doc.iter(WP + "inline"):
        ext = inl.find(WP + "extent")
        if ext is None:
            continue
        cx, cy = int(ext.get("cx")), int(ext.get("cy"))
        ratio = cy / float(cx)
        new_cx, new_cy = cx, cy
        if new_cx > MAX_W_EMU:
            new_cx = MAX_W_EMU
            new_cy = int(round(new_cx * ratio))
        if new_cy > MAX_H_EMU:
            new_cy = MAX_H_EMU
            new_cx = int(round(new_cy / ratio))
        if (new_cx, new_cy) != (cx, cy):
            n_img += 1
            ext.set("cx", str(new_cx))
            ext.set("cy", str(new_cy))
            for aext in inl.iter(A + "ext"):
                aext.set("cx", str(new_cx))
                aext.set("cy", str(new_cy))
            print("  gambar %d: %.2f x %.2f cm -> %.2f x %.2f cm" % (
                n_img, cx / 360000.0, cy / 360000.0,
                new_cx / 360000.0, new_cy / 360000.0))

    doc_xml = etree.tostring(doc, xml_declaration=True, encoding="UTF-8", standalone=True)
    tmp = DOCX + ".tmp"
    zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
    for item in zin.infolist():
        if item.filename == "word/document.xml":
            zout.writestr(item, doc_xml)
        else:
            zout.writestr(item, zin.read(item.filename))
    zout.close()
    zin.close()
    shutil.move(tmp, DOCX)
    print("OK  %d section (potret), %d section landscape diperbaiki, %d gambar diperkecil"
          % (n_sec, n_fix, n_img))


if __name__ == "__main__":
    main()
