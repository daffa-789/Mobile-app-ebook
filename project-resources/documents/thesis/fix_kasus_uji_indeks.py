# -*- coding: utf-8 -*-
"""Selaraskan Tabel 3.1 dengan aplikasi yang sudah menghapus tab Indeks Materi.

Kasus uji ke-10 diganti menjadi kasus daftar hasil pencarian (fitur nyata di
panel Reader), dan penyebutan chip halaman Indeks pada kasus ke-8 dirapikan.
Jumlah kasus uji tetap enam belas.
"""
from docx import Document

DOCX = (r"E:\Wahidiyah Book Mobile app\project-resources\documents\thesis"
        + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.docx")


def set_cell_text(cell, new_text):
    paras = cell.paragraphs
    if not paras:
        return False
    runs = paras[0].runs
    if not runs:
        paras[0].add_run(new_text)
        for p in paras[1:]:
            for r in p.runs:
                r.text = ""
        return True
    runs[0].text = new_text
    for r in runs[1:]:
        r.text = ""
    for p in paras[1:]:
        for r in p.runs:
            r.text = ""
    return True


def replace_in_cell(cell, old, new):
    full = chr(10).join(p.text for p in cell.paragraphs)
    if old not in full:
        return False
    done = False
    for p in cell.paragraphs:
        if old in p.text:
            if done:
                for r in p.runs:
                    r.text = ""
                continue
            for r in p.runs:
                if old in r.text:
                    r.text = r.text.replace(old, new)
                    done = True
                    break
            else:
                if p.runs:
                    p.runs[0].text = p.runs[0].text.replace(old, new)
                    done = True
    return done


doc = Document(DOCX)
table = doc.tables[2]
row10 = table.rows[10]
baru = [
    "Daftar Hasil Cari",
    "Menampilkan daftar hasil pencarian pada panel Reader",
    "Ketuk tombol Cari lalu masukkan kata kunci",
    "Daftar hasil menampilkan nomor halaman, jumlah kecocokan, dan cuplikan bersorotan kuning",
]
for cell, teks in zip(row10.cells[1:], baru):
    set_cell_text(cell, teks)

row8 = table.rows[8]
replace_in_cell(row8.cells[2], "Mengetuk hasil pencarian atau chip halaman Indeks",
                "Mengetuk hasil pencarian pada daftar hasil")

doc.save(DOCX)
d2 = Document(DOCX)
for i in (8, 10):
    print("R%d ||" % i, " || ".join(c.text.replace(chr(10), " ") for c in d2.tables[2].rows[i].cells))
