# -*- coding: utf-8 -*-
"""Bangun dokumen Kuesioner SUS terpisah untuk disebarkan lewat Google Form.

Hasil: Kuesioner_SUS_Mobile-app-ebook.docx
"""
import os

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Kuesioner_SUS_Mobile-app-ebook.docx")

GREEN = "14523A"
GREEN_SOFT = "E7F1EC"
CREAM = "FBF7EF"
GREY = "5A544C"
BORDER = "BFB39E"

PERNYATAAN = [
    (1, "Saya ingin sering menggunakan aplikasi ini.", "Positif"),
    (2, "Saya merasa aplikasi ini terlalu rumit padahal tidak perlu.", "Negatif"),
    (3, "Saya merasa aplikasi ini mudah digunakan.", "Positif"),
    (4, "Saya memerlukan bantuan teknis untuk dapat menggunakan aplikasi ini.", "Negatif"),
    (5, "Saya merasa fitur-fitur aplikasi ini berjalan selaras.", "Positif"),
    (6, "Saya merasa terlalu banyak ketidakkonsistenan pada aplikasi ini.", "Negatif"),
    (7, "Saya membayangkan orang lain akan cepat memahami aplikasi ini.", "Positif"),
    (8, "Saya merasa aplikasi ini membingungkan saat digunakan.", "Negatif"),
    (9, "Saya merasa percaya diri saat menggunakan aplikasi ini.", "Positif"),
    (10, "Saya perlu belajar banyak hal sebelum dapat menggunakan aplikasi ini.", "Negatif"),
]

KATEGORI = [
    ("81 – 100", "Sangat baik"),
    ("68 – 80", "Baik"),
    ("51 – 67", "Cukup"),
    ("0 – 50", "Kurang"),
]


def shade(cell, hex_fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_fill)
    tcPr.append(shd)


def set_cell_margins(cell, top=60, bottom=60, left=90, right=90):
    tcPr = cell._tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for name, val in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement("w:" + name)
        el.set(qn("w:w"), str(val))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tcPr.append(mar)


def set_table_borders(table, color=BORDER, size=6):
    tbl = table._tbl
    tblPr = tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement("w:" + edge)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(size))
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)
        borders.append(el)
    tblPr.append(borders)



def set_col_widths(table, widths):
    table.autofit = False
    tblPr = table._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tblPr.append(layout)
    tblW = OxmlElement("w:tblW")
    tblW.set(qn("w:w"), str(int(sum(w.twips for w in widths))))
    tblW.set(qn("w:type"), "dxa")
    tblPr.append(tblW)
    grid = table._tbl.tblGrid
    for gc, w in zip(grid.gridCol_lst, widths):
        gc.set(qn("w:w"), str(int(w.twips)))
    for row in table.rows:
        for cell, w in zip(row.cells, widths):
            cell.width = w


def cell_text(cell, text, bold=False, size=10.5, align=WD_ALIGN_PARAGRAPH.LEFT,
              color=None, italic=False):
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.05
    run = p.add_run(text)
    run.bold = bold
    run.italic = italic
    run.font.size = Pt(size)
    run.font.name = "Times New Roman"
    if color:
        run.font.color.rgb = RGBColor.from_string(color)
    return p


def add_par(doc, text="", bold=False, size=11, align=WD_ALIGN_PARAGRAPH.JUSTIFY,
            space_before=0, space_after=6, italic=False, color=None, indent=None):
    p = doc.add_paragraph()
    p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = 1.15
    if indent is not None:
        pf.left_indent = Cm(indent)
        pf.first_line_indent = Cm(-0.6)
    if text:
        r = p.add_run(text)
        r.bold = bold
        r.italic = italic
        r.font.size = Pt(size)
        r.font.name = "Times New Roman"
        if color:
            r.font.color.rgb = RGBColor.from_string(color)
    return p


def heading(doc, text):
    p = add_par(doc, text, bold=True, size=12, align=WD_ALIGN_PARAGRAPH.LEFT,
                space_before=14, space_after=6, color=GREEN)
    return p


def main():
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(2.2)
    sec.bottom_margin = Cm(2.0)
    sec.left_margin = Cm(2.5)
    sec.right_margin = Cm(2.5)

    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(11)
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")

    # ------------------------------------------------------------ judul
    p = add_par(doc, "KUESIONER SYSTEM USABILITY SCALE (SUS)", bold=True, size=14,
                align=WD_ALIGN_PARAGRAPH.CENTER, space_after=2)
    add_par(doc, "Evaluasi Usability Aplikasi Mobile e-book Wahidiyah (Mobile-app-ebook)",
            bold=True, size=12, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=2)
    add_par(doc, "Ghazalah Ramadhan Daffa Firjatullah — NIM 20232210156\n"
                 "Program Studi Teknik Informatika, Fakultas Teknik, "
                 "Universitas Wahidiyah Kediri, 2026",
            size=9.5, align=WD_ALIGN_PARAGRAPH.CENTER, italic=True, color=GREY,
            space_after=8)

    # garis pemisah
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(4)
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "8")
    bottom.set(qn("w:space"), "1")
    bottom.set(qn("w:color"), GREEN)
    pBdr.append(bottom)
    pPr.append(pBdr)

    # ------------------------------------------------------------ A. petunjuk
    heading(doc, "A. PETUNJUK PENGISIAN")
    petunjuk = [
        "Kuesioner ini bertujuan mengukur persepsi kemudahan penggunaan aplikasi "
        "Mobile-app-ebook (aplikasi mobile e-book Wahidiyah) berdasarkan pengalaman "
        "responden setelah mencoba aplikasi.",
        "Sebelum mengisi, responden diminta mencoba fitur utama aplikasi: membuka "
        "katalog, membuka buku di pembaca, melakukan pencarian kata atau kalimat, "
        "memeriksa sorotan kuning pada halaman, dan melompat ke halaman hasil pencarian.",
        "Responden menilai sepuluh pernyataan pada Bagian D berdasarkan pengalaman "
        "yang baru dialami. Tidak ada jawaban yang benar atau salah; isilah secara jujur "
        "sesuai kesan Anda terhadap aplikasi.",
        "Setiap pernyataan dinilai dengan skala Likert 1 sampai 5 (lihat Bagian B). "
        "Tuliskan angka pilihan Anda pada kolom Skor (1–5) di sebelah kanan pernyataan.",
        "Identitas responden pada Bagian C bersifat opsional dan boleh dikosongkan. "
        "Data jawaban hanya dipakai untuk keperluan penelitian dan tidak dipublikasikan "
        "secara individual.",
        "Perkiraan waktu pengisian sekitar 5 sampai 10 menit. Terima kasih atas "
        "partisipasi Anda.",
    ]
    for i, text in enumerate(petunjuk, start=1):
        add_par(doc, "%d. %s" % (i, text), size=11, space_after=3, indent=0.6)

    # ------------------------------------------------------------ B. skala
    heading(doc, "B. SKALA LIKERT 1–5")
    t = doc.add_table(rows=2, cols=5)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t)
    set_col_widths(t, [Cm(3.2)] * 5)
    labels = ["Sangat Tidak Setuju", "Tidak Setuju", "Netral", "Setuju", "Sangat Setuju"]
    for i in range(5):
        c = t.rows[0].cells[i]
        shade(c, GREEN_SOFT)
        cell_text(c, str(i + 1), bold=True, size=11, align=WD_ALIGN_PARAGRAPH.CENTER,
                  color=GREEN)
        cell_text(t.rows[1].cells[i], labels[i], size=9.5, align=WD_ALIGN_PARAGRAPH.CENTER)
    add_par(doc, "", space_after=0)

    # ------------------------------------------------------------ C. identitas
    heading(doc, "C. IDENTITAS RESPONDEN (OPSIONAL)")
    add_par(doc, "Kolom berikut boleh dikosongkan apabila responden tidak ingin mengisi "
                 "identitas.", size=10, italic=True, color=GREY, space_after=4)
    ident = [
        ("Nama lengkap / inisial", ""),
        ("Usia", ""),
        ("Peran", "Pengelola koleksi / Mahasiswa / Jamaah / Lainnya: ................"),
        ("Tanggal pengisian", ""),
    ]
    ti = doc.add_table(rows=len(ident), cols=2)
    ti.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(ti)
    set_col_widths(ti, [Cm(5.0), Cm(11.0)])
    for ri, (label, value) in enumerate(ident):
        c0, c1 = ti.rows[ri].cells
        c0.width = Cm(5.0)
        c1.width = Cm(11.0)
        shade(c0, CREAM)
        cell_text(c0, label, bold=True, size=10.5)
        cell_text(c1, value, size=10.5, color=GREY)
        ti.rows[ri].height = Cm(0.85)
    add_par(doc, "", space_after=0)

    # ------------------------------------------------------------ D. pernyataan
    doc.add_page_break()
    heading(doc, "D. PERNYATAAN SYSTEM USABILITY SCALE")
    add_par(doc, "Beri skor 1 sampai 5 pada kolom terakhir untuk setiap pernyataan berikut.",
            size=10.5, space_after=4)
    tp = doc.add_table(rows=1 + len(PERNYATAAN), cols=4)
    tp.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tp)
    widths = [Cm(1.1), Cm(9.7), Cm(2.1), Cm(3.1)]
    set_col_widths(tp, widths)
    headers = ["No", "Pernyataan", "Sifat", "Skor (1–5)"]
    for ci, h in enumerate(headers):
        c = tp.rows[0].cells[ci]
        c.width = widths[ci]
        shade(c, GREEN_SOFT)
        cell_text(c, h, bold=True, size=10.5, align=WD_ALIGN_PARAGRAPH.CENTER, color=GREEN)
    for ri, (no, text, sifat) in enumerate(PERNYATAAN, start=1):
        row = tp.rows[ri]
        for ci in range(len(widths)):
            set_cell_margins(row.cells[ci], top=45, bottom=45, left=80, right=80)
        cell_text(row.cells[0], str(no), size=10.5, align=WD_ALIGN_PARAGRAPH.CENTER)
        cell_text(row.cells[1], text, size=10.5)
        cell_text(row.cells[2], sifat, size=10, align=WD_ALIGN_PARAGRAPH.CENTER,
                  color=GREEN if sifat == "Positif" else "854D0E")
        shade(row.cells[3], "FFFDF5")
    add_par(doc, "", space_after=0)

    # ------------------------------------------------------------ E. saran
    heading(doc, "E. SARAN DAN MASUKAN (OPSIONAL)")
    add_par(doc, "Tuliskan saran, kritik, atau masukan Anda terhadap aplikasi "
                 "Mobile-app-ebook (opsional).", size=10.5, space_after=4)
    ts = doc.add_table(rows=1, cols=1)
    ts.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(ts)
    set_col_widths(ts, [Cm(16.0)])
    c = ts.rows[0].cells[0]
    ts.rows[0].height = Cm(3.4)
    set_cell_margins(c, top=100, bottom=100, left=120, right=120)
    for _ in range(4):
        p = c.add_paragraph()
        p.paragraph_format.space_after = Pt(10)
        p.add_run(" ").font.size = Pt(11)
    add_par(doc, "", space_after=0)

    # ------------------------------------------------------------ F. penskoran
    doc.add_page_break()
    heading(doc, "F. CATATAN PENSKORAN UNTUK PENELITI")
    add_par(doc, "Bagian ini tidak diisi oleh responden. Aturan penskoran System Usability "
                 "Scale (SUS) yang dipakai pada penelitian ini adalah sebagai berikut.",
            size=10.5, space_after=4)
    catatan = [
        "Pernyataan bernomor ganjil (1, 3, 5, 7, dan 9; sifat positif): skor butir = "
        "skor jawaban − 1.",
        "Pernyataan bernomor genap (2, 4, 6, 8, dan 10; sifat negatif): skor butir = "
        "5 − skor jawaban.",
        "Jumlahkan kesepuluh skor butir, lalu kalikan 2,5. Hasilnya adalah skor SUS "
        "responden pada rentang 0 sampai 100.",
        "Skor SUS rata-rata dihitung dari jumlah seluruh skor responden dibagi jumlah "
        "responden (30 responden).",
        "Kriteria keberhasilan: skor SUS rata-rata minimal 68 sehingga masuk kategori "
        "Baik atau lebih tinggi.",
    ]
    for i, text in enumerate(catatan, start=1):
        add_par(doc, "%d) %s" % (i, text), size=10.5, space_after=2, indent=0.7)

    tk = doc.add_table(rows=1 + len(KATEGORI), cols=2)
    tk.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tk)
    set_col_widths(tk, [Cm(7.0), Cm(7.0)])
    for ci, h in enumerate(["Rentang Skor", "Kategori"]):
        c = tk.rows[0].cells[ci]
        shade(c, GREEN_SOFT)
        cell_text(c, h, bold=True, size=10.5, align=WD_ALIGN_PARAGRAPH.CENTER, color=GREEN)
    for ri, (rentang, kat) in enumerate(KATEGORI, start=1):
        cell_text(tk.rows[ri].cells[0], rentang, size=10.5, align=WD_ALIGN_PARAGRAPH.CENTER)
        cell_text(tk.rows[ri].cells[1], kat, size=10.5, align=WD_ALIGN_PARAGRAPH.CENTER)
    add_par(doc, "Kategori diadaptasi dari instrumen SUS (Kurniawan dkk., 2022) dan "
                 "pemetaan kategori oleh Nugroho (2025).", size=9.5, italic=True,
            color=GREY, space_before=4)

    # ------------------------------------------------------------ footer
    footer = sec.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fr = footer.add_run("Kuesioner SUS — Mobile-app-ebook")
    fr.font.size = Pt(8.5)
    fr.font.name = "Times New Roman"
    fr.font.color.rgb = RGBColor.from_string(GREY)

    doc.save(OUT)
    print("tersimpan:", OUT)


if __name__ == "__main__":
    main()
