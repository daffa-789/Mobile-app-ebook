# -*- coding: utf-8 -*-
"""Buang bagian yang tidak diperlukan menurut Pedoman Penulisan Karya Ilmiah Uniwa.

  - Sistematika proposal penelitian pengembangan (pedoman hal. 23) berakhir pada
    Teknik Analisis Data; H. Jadwal Penelitian (beserta Tabel 3.2 dan 3.3)
    tidak termasuk sehingga dihapus.
  - Kajian Pustaka tidak lagi memuat penelitian black box (Minarni & Sigit,
    2023) karena metode tersebut sudah dihapus dari penelitian ini; Tabel 2.1
    menjadi 9 penelitian dan entri pustakanya ikut dihapus.
  - Perbaikan huruf kapital kalimat setelah "Android." pada subbab 1.
"""
from docx import Document
from docx.oxml.ns import qn

DOCX = (r"E:\Wahidiyah Book Mobile app\project-resources\documents\thesis"
        + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.docx")


def rewrite(par, text):
    runs = par.runs
    if not runs:
        par.add_run(text)
        return
    runs[0].text = text
    for r in runs[1:]:
        r.text = ""


def main():
    doc = Document(DOCX)
    log = []

    # 1) Kapitalisasi kalimat setelah "Android."
    p = [x for x in doc.paragraphs if x.text.startswith("Aplikasi mobile adalah perangkat lunak")][0]
    if "Android. aplikasi mobile native" not in p.text:
        raise SystemExit("kalimat kapitalisasi tak ditemukan")
    rewrite(p, p.text.replace("Android. aplikasi mobile native", "Android. Aplikasi mobile native", 1))
    log.append("kapitalisasi kalimat setelah Android.")

    # 2) Tabel 2.1: buang baris Minarni & Sigit (baris 8), renumber
    t21 = doc.tables[1]
    if not t21.rows[8].cells[1].text.startswith("Minarni & Sigit"):
        raise SystemExit("baris 8 Tabel 2.1 bukan Minarni & Sigit: %r" % t21.rows[8].cells[1].text[:50])
    tr = t21.rows[8]._tr
    tr.getparent().remove(tr)
    for ri, new_no in ((8, "8"), (9, "9")):
        cell = t21.rows[ri].cells[0]
        if not cell.paragraphs[0].runs:
            raise SystemExit("sel nomor tanpa run")
        cell.paragraphs[0].runs[0].text = new_no
        for r in cell.paragraphs[0].runs[1:]:
            r.text = ""
    log.append("Tabel 2.1: baris Minarni & Sigit dihapus, nomor 9-10 -> 8-9")

    # 3) Paragraf yang menyebut Minarni / jumlah penelitian
    p = [x for x in doc.paragraphs if x.text.startswith("Penelitian terdahulu yang dijadikan rujukan")][0]
    rewrite(p, p.text.replace("Ringkasan sepuluh penelitian yang relevan",
                              "Ringkasan sembilan penelitian yang relevan", 1))
    log.append("Tabel 2.1 disebut sembilan penelitian")

    p = [x for x in doc.paragraphs if x.text.startswith("Tema ketiga berkaitan dengan verifikasi kelayakan.")][0]
    rewrite(p,
            "Tema ketiga berkaitan dengan verifikasi kelayakan. Kusumaningrum dkk. "
            "(2023), Antika dan Yulianingsih (2023), serta Alexandro dan Parhusip "
            "(2025) menunjukkan bahwa SUS memberikan skor persepsi kemudahan "
            "penggunaan yang terstandar. Pada penelitian ini, skor SUS dari "
            "kuesioner tersebut dipakai untuk menilai apakah fitur pencarian isi "
            "Buku Wahidiyah mudah dipahami dan digunakan oleh jamaah dan pengelola.")
    log.append("paragraf Tema ketiga tanpa Minarni & Sigit")

    # 4) Hapus entri pustaka Minarni & Sigit
    hits = [x for x in doc.paragraphs if x.text.startswith("Minarni dan Sigit. 2023.")]
    if len(hits) != 1:
        raise SystemExit("entri pustaka Minarni %d hit" % len(hits))
    el = hits[0]._element
    el.getparent().remove(el)
    log.append("entri DAFTAR PUSTAKA Minarni & Sigit dihapus")

    # 5) Hapus H. Jadwal Penelitian (heading s.d. paragraf terakhir sebelum
    #    paragraf pembawa sectPr menuju DAFTAR PUSTAKA)
    head = [x for x in doc.paragraphs if x.text.strip() == "H. Jadwal Penelitian"]
    if len(head) != 1:
        raise SystemExit("heading H. Jadwal Penelitian %d hit" % len(head))
    el = head[0]._element
    parent = el.getparent()
    removed = 0
    while el is not None:
        nxt = el.getnext()
        txt = "".join(t.text or "" for t in el.iter(qn("w:t"))).strip()
        if txt == "DAFTAR PUSTAKA":
            break
        parent.remove(el)
        removed += 1
        el = nxt
    log.append("bagian H. Jadwal Penelitian dihapus (%d elemen)" % removed)

    # 6) DAFTAR ISI + DAFTAR TABEL
    for p in list(doc.paragraphs):
        if p.text.startswith("H. Jadwal Penelitian\t"):
            el = p._element
            el.getparent().remove(el)
            log.append("DAFTAR ISI: entri H. Jadwal Penelitian dihapus")
        elif p.text.startswith("Tabel 3.2 Jadwal penelitian\t"):
            el = p._element
            el.getparent().remove(el)
            log.append("DAFTAR TABEL: Tabel 3.2 dihapus")
        elif p.text.startswith("Tabel 3.3 Jadwal bimbingan\t"):
            el = p._element
            el.getparent().remove(el)
            log.append("DAFTAR TABEL: Tabel 3.3 dihapus")

    doc.save(DOCX)
    for line in log:
        print("OK", line)

    # Verifikasi
    d2 = Document(DOCX)
    teks = "\n".join(x.text for x in d2.paragraphs)
    for t in d2.tables:
        for row in t.rows:
            for c in row.cells:
                teks += "\n" + c.text
    sisa = [k for k in ("Minarni", "Jadwal Penelitian", "Tabel 3.2", "Tabel 3.3",
                        "H. Jadwal", "bimbingan dijadwalkan") if k in teks]
    print("SISA:", sisa if sisa else "tidak ada")
    print("Tabel:", len(d2.tables), "| baris Tabel 2.1:", len(d2.tables[1].rows),
          "| entri pustaka:", sum(1 for x in d2.paragraphs if ". 20" in x.text and "https://doi.org" in x.text))
    return 0 if not sisa else 1


if __name__ == "__main__":
    raise SystemExit(main())
