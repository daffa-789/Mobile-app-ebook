# -*- coding: utf-8 -*-
"""Selaraskan naskah dengan pembaca baru dan evaluasi berbasis kuesioner SUS.

Perubahan (19 Des 2026):
  1. Wireframe pembaca: hapus klaim ukuran huruf 12-26 point dan tombol A-/A+
     pada spesifikasi no. 3 dan Tabel 1.1 baris 5.
  2. Pengujian black box dihapus sebagai metode uji; kuesioner SUS menjadi
     satu-satunya instrumen evaluasi. BAB I, II, III, tabel, dan daftar
     isi/tabel diselaraskan. Tabel 3.1 (kasus uji) dan Tabel 3.2 (pernyataan
     SUS) dihapus dari naskah; tabel kategori SUS menjadi Tabel 3.1, jadwal
     penelitian Tabel 3.2, jadwal bimbingan Tabel 3.3.
"""
from docx import Document
from docx.oxml.ns import qn

DOCX = (r"E:\Wahidiyah Book Mobile app\project-resources\documents\thesis"
        + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.docx")


def set_par_text(par, new_text):
    runs = par.runs
    if not runs:
        par.add_run(new_text)
        return
    runs[0].text = new_text
    for r in runs[1:]:
        r.text = ""


def rewrite(par, new_text):
    """Ganti seluruh isi paragraf; pastikan satu run (atau run kosong)."""
    runs = par.runs
    if not runs:
        par.add_run(new_text)
        return
    runs[0].text = new_text
    for r in runs[1:]:
        r.text = ""


def main():
    doc = Document(DOCX)
    log = []

    def find_par_exact(text):
        hits = [p for p in doc.paragraphs if p.text == text]
        if len(hits) != 1:
            raise SystemExit("paragraf %d hit: %r" % (len(hits), text[:80]))
        return hits[0]

    def find_par_prefix(prefix):
        hits = [p for p in doc.paragraphs if p.text.startswith(prefix)]
        if len(hits) != 1:
            raise SystemExit("paragraf prefix %d hit: %r" % (len(hits), prefix[:80]))
        return hits[0]

    def find_par_contains(sub):
        hits = [p for p in doc.paragraphs if sub in p.text]
        if len(hits) != 1:
            raise SystemExit("paragraf contains %d hit: %r" % (len(hits), sub[:80]))
        return hits[0]

    def delete_par(par):
        el = par._element
        el.getparent().remove(el)

    def replace_sub(sub, new_sub):
        p = find_par_contains(sub)
        rewrite(p, p.text.replace(sub, new_sub, 1))
        log.append("ganti: %s -> %s" % (sub[:40], new_sub[:40]))

    def replace_full(prefix, new_text):
        p = find_par_prefix(prefix)
        rewrite(p, new_text)
        log.append("tulis ulang: %s..." % prefix[:50])

    def set_cell(ti, ri, ci, new_text, old_text=None):
        cell = doc.tables[ti].rows[ri].cells[ci]
        if old_text is not None and cell.text != old_text:
            raise SystemExit("sel T%d.R%d.C%d tak cocok: %r != %r"
                             % (ti, ri, ci, cell.text[:60], old_text[:60]))
        if len(cell.paragraphs) != 1 or not cell.paragraphs[0].runs:
            raise SystemExit("sel T%d.R%d.C%d tanpa run" % (ti, ri, ci))
        par = cell.paragraphs[0]
        par.runs[0].text = new_text
        for r in par.runs[1:]:
            r.text = ""

    def delete_table_with_caption(caption_text):
        cap = find_par_exact(caption_text)
        el = cap._element
        parent = el.getparent()
        sib = el.getnext()
        if sib is None or sib.tag != qn("w:tbl"):
            raise SystemExit("tabel setelah caption tidak ditemukan: %r" % caption_text)
        after = sib.getnext()
        # caption + tabel + paragraf kosong setelah tabel
        parent.remove(el)
        parent.remove(sib)
        if after is not None and after.tag == qn("w:p"):
            txt = "".join(t.text or "" for t in after.iter(qn("w:t")))
            if not txt.strip():
                parent.remove(after)
        log.append("hapus tabel: %s" % caption_text)

    # ================================================================
    # TUGAS 1 - pembaca baru (hapus klaim ukuran huruf / A- / A+)
    # ================================================================
    replace_sub(
        "Ukuran huruf pembaca DOCX dan TXT dapat diatur antara 12 sampai 26 point, dan proteksi FLAG_SECURE",
        "Bilah pembaca menampilkan tombol Kembali, penanda halaman aktif, dan tombol Cari, sedangkan proteksi FLAG_SECURE",
    )
    set_cell(
        0, 5, 2,
        "Pemecah teks bersama (splitTextForHighlight) dengan sorotan kuning #FDE047 "
        "dan bilah pembaca berisi tombol Kembali, penanda halaman, serta tombol Cari",
        "Pemecah teks bersama (splitTextForHighlight) dan penyesuaian ukuran huruf 12 sampai 26 point",
    )
    set_cell(
        0, 5, 3,
        "Kata maupun kalimat tersorot kuning pada isi halaman; tombol Kembali, "
        "penanda halaman, dan Cari tampil pada bilah pembaca",
        "Kata maupun kalimat tersorot kuning pada isi halaman; ukuran huruf berubah mengikuti tombol A- dan A+",
    )
    log.append("Tabel 1.1 baris 5: klaim ukuran huruf dihapus")

    # ================================================================
    # TUGAS 2 - BAB I
    # ================================================================
    replace_full(
        "Kelayakan perangkat lunak yang dihasilkan perlu diverifikasi",
        "Kelayakan perangkat lunak yang dihasilkan perlu diverifikasi dari sisi "
        "persepsi pengguna. Tingkat kemudahan penggunaan diukur menggunakan "
        "kuesioner System Usability Scale (SUS) (Kurniawan dkk., 2022), yang "
        "telah terbukti efektif mengevaluasi sistem informasi pembelajaran dan "
        "perangkat lunak di Indonesia seperti pada kajian Kusumaningrum dkk. "
        "(2023), Antika dan Yulianingsih (2023), serta Alexandro dan Parhusip "
        "(2025). Kuesioner tersebut menjadi satu-satunya instrumen evaluasi yang "
        "dipakai untuk menilai apakah fitur pengindeksan, pencarian lintas "
        "halaman, sorotan kuning, dan lompat halaman mudah dipahami dan "
        "digunakan oleh pembaca.",
    )
    replace_full(
        "3. Bagaimana hasil pengujian fungsionalitas dan tingkat usability aplikasi",
        "3. Bagaimana tingkat usability aplikasi menurut persepsi pengguna yang "
        "diukur dengan kuesioner System Usability Scale (SUS)?",
    )
    replace_full(
        "3. Menguji fungsionalitas fitur pencarian dan pengindeksan dengan metode black box",
        "3. Mengukur tingkat usability aplikasi, khususnya fitur pencarian dan "
        "pengindeksan, menggunakan kuesioner System Usability Scale (SUS).",
    )
    delete_par(find_par_exact(
        "6. Black box testing adalah pengujian fungsionalitas yang membandingkan "
        "keluaran aplikasi dengan hasil yang diharapkan tanpa memeriksa detail kode program."
    ))
    log.append("hapus definisi operasional black box")
    p = find_par_prefix("7. System Usability Scale (SUS) adalah")
    rewrite(p, "6. " + p.text[3:])
    log.append("definisi operasional SUS jadi no. 6")

    replace_sub("pengujian black box inti, serta analisis penelitian",
                "evaluasi usability, serta analisis penelitian")
    replace_full(
        "4. Pengujian fungsional menggunakan metode black box dan pengukuran usability",
        "4. Evaluasi usability menggunakan kuesioner SUS sebagai satu-satunya "
        "instrumen uji; uji beban ekstrem maupun OCR pada buku hasil pindai belum dicakup.",
    )

    # Tabel 1.1: hapus baris 9 (Keandalan sistem), baris Kebergunaan jadi no. 9
    t11 = doc.tables[0]
    if t11.rows[9].cells[1].text != "Keandalan sistem":
        raise SystemExit("Tabel 1.1 baris 9 bukan Keandalan sistem: %r"
                         % t11.rows[9].cells[1].text)
    tr = t11.rows[9]._tr
    tr.getparent().remove(tr)
    if t11.rows[9].cells[1].text != "Kebergunaan":
        raise SystemExit("Tabel 1.1 baris Kebergunaan tak ditemukan setelah hapus")
    set_cell(0, 9, 0, "9", "10")
    set_cell(
        0, 9, 3,
        "Skor SUS rata-rata mencapai minimal 68 atau kategori Baik pada Tabel 3.1",
        "Skor SUS rata-rata mencapai minimal 68 atau kategori baik pada Tabel 3.3",
    )
    log.append("Tabel 1.1: baris Keandalan dihapus; Kebergunaan jadi no. 9 / Tabel 3.1")

    # ================================================================
    # TUGAS 2 - BAB II
    # ================================================================
    delete_par(find_par_exact("4. Pengujian Black Box"))
    delete_par(find_par_prefix("Pengujian black box adalah teknik pengujian fungsional perangkat lunak"))
    delete_par(find_par_prefix("Minarni dan Sigit (2023) menerapkan pengujian black box"))
    log.append("hapus subbab 4 Pengujian Black Box (3 paragraf)")
    rewrite(find_par_exact("5. System Usability Scale"), "4. System Usability Scale")
    log.append("BAB II: System Usability Scale jadi no. 4")

    replace_full(
        "Penerapan SUS telah terbukti andal dan mudah dibandingkan",
        "Penerapan SUS telah terbukti andal dan mudah dibandingkan pada berbagai "
        "perangkat lunak di Indonesia, seperti evaluasi LMS Waskita oleh "
        "Kusumaningrum dkk. (2023), analisis sistem pembelajaran oleh Antika dan "
        "Yulianingsih (2023), serta pengukuran usability aplikasi Canva oleh "
        "Alexandro dan Parhusip (2025). Skor SUS dipakai untuk menilai apakah "
        "fitur pencarian kata/kalimat serta indeks materi pada aplikasi e-book "
        "Wahidiyah mudah dipahami oleh jamaah dan pengelola.",
    )
    replace_full(
        "Penelitian terdahulu yang dijadikan rujukan dikelompokkan ke dalam tiga tema",
        "Penelitian terdahulu yang dijadikan rujukan dikelompokkan ke dalam tiga "
        "tema: sistem informasi perbukuan dan ekosistem layanannya, pengembangan "
        "perangkat lunak berbasis waterfall dan pengalaman pembaca mobile, serta "
        "evaluasi usability menggunakan System Usability Scale (SUS). Ringkasan "
        "sepuluh penelitian yang relevan disajikan pada Tabel 2.1.",
    )
    replace_full(
        "Tema ketiga berkaitan dengan verifikasi kelayakan.",
        "Tema ketiga berkaitan dengan verifikasi kelayakan. Kusumaningrum dkk. "
        "(2023), Antika dan Yulianingsih (2023), serta Alexandro dan Parhusip "
        "(2025) menunjukkan bahwa SUS memberikan skor persepsi kemudahan "
        "penggunaan yang terstandar, sedangkan Minarni dan Sigit (2023) "
        "menekankan pentingnya pengujian fungsionalitas terhadap kesesuaian "
        "keluaran sistem. Pada penelitian ini, skor SUS dari kuesioner tersebut "
        "dipakai untuk menilai apakah fitur pencarian isi Buku Wahidiyah mudah "
        "dipahami dan digunakan oleh jamaah dan pengelola.",
    )
    replace_sub(
        "persentase kelulusan black box testing, serta skor SUS.",
        "skor System Usability Scale (SUS), serta kesimpulan kelayakan fitur "
        "pencarian dan pengindeksan.",
    )
    replace_full(
        "Kerangka tersebut menjelaskan bahwa kualitas aplikasi tidak ditentukan oleh satu faktor tunggal.",
        "Kerangka tersebut menjelaskan bahwa kualitas aplikasi tidak ditentukan "
        "oleh satu faktor tunggal. Ketepatan indeks memengaruhi relevansi hasil "
        "pencarian, kelengkapan fungsi memengaruhi ketepatan cuplikan yang "
        "dihasilkan, dan kemudahan interaksi memengaruhi skor SUS. Skor SUS dan "
        "kesimpulan kelayakan tersebut dipakai untuk menjawab rumusan masalah "
        "ketiga, sedangkan rumusan masalah pertama dan kedua dijawab melalui "
        "rancangan arsitektur serta rancangan indeks yang diuraikan pada BAB III.",
    )
    replace_full(
        "Dengan susunan ini, setiap variabel yang diukur memiliki kaitan yang jelas",
        "Dengan susunan ini, setiap variabel yang diukur memiliki kaitan yang "
        "jelas dengan tahapan penelitian. Pemecahan halaman teks dan "
        "pengindeksan berada pada tahap implementasi, sedangkan evaluasi "
        "usability dengan kuesioner SUS berada pada tahap evaluasi usability. "
        "Hasil tahap tersebut dianalisis pada tahap analisis hasil sebelum "
        "ditarik kesimpulan.",
    )

    # ================================================================
    # TUGAS 2 - BAB III
    # ================================================================
    replace_full(
        "Penelitian ini merupakan penelitian pengembangan atau Research and Development (R&D)",
        "Penelitian ini merupakan penelitian pengembangan atau Research and "
        "Development (R&D), yaitu penelitian yang bertujuan menghasilkan produk "
        "perangkat lunak tertentu sekaligus menguji kelayakan kegunaannya "
        "(Afriani dkk., 2025). Produk yang dikembangkan berupa prototipe "
        "aplikasi mobile e-book Wahidiyah berbasis React Native dengan fitur "
        "pengindeksan materi dan pencarian teks bersorotan kuning pada isi buku. "
        "Metode yang dipakai adalah rancang bangun yang diwujudkan melalui "
        "prototyping, sehingga hasil akhir penelitian berupa prototipe yang "
        "telah diuji dari sisi kegunaan. Karena produk yang dihasilkan berupa "
        "prototipe, kelayakannya dinilai dari tingkat kemudahan penggunaan "
        "menurut persepsi pengguna. Instrumen System Usability Scale dipakai "
        "sebagai satu-satunya instrumen evaluasi dan telah lazim dipakai pada "
        "penelitian perangkat lunak di Indonesia (Kurniawan dkk., 2022; "
        "Kusumaningrum dkk., 2023; Antika dan Yulianingsih, 2023; Alexandro "
        "dan Parhusip, 2025).",
    )
    replace_sub(
        "implementasi, pengujian black box, hingga evaluasi dan analisis hasil.",
        "implementasi, hingga evaluasi usability dan analisis hasil.",
    )
    replace_full(
        "Meskipun bersifat berurutan, model ini memberi ruang perbaikan pada tahap pengujian",
        "Meskipun bersifat berurutan, model ini memberi ruang perbaikan berupa "
        "prototyping iteratif. Apabila hasil evaluasi usability menunjukkan skor "
        "yang belum memenuhi kriteria, perbaikan dilakukan pada kode "
        "implementasi, lalu evaluasi diulang. Perbaikan tersebut tidak mengubah "
        "kebutuhan yang telah ditetapkan, tetapi menyempurnakan pemenuhannya. "
        "Dengan demikian, sifat berurutan tetap terjaga tanpa mengorbankan "
        "kualitas hasil.",
    )
    replace_sub(
        "sebelum pengujian black box bersama responden.",
        "sebelum evaluasi usability bersama responden.",
    )
    delete_par(find_par_exact("5. Pengujian Black Box"))
    delete_par(find_par_prefix("Pengujian black box dilakukan setelah aplikasi dapat dijalankan."))
    delete_par(find_par_prefix("Hasil setiap kasus uji dicatat sebagai lolos atau tidak lolos."))
    log.append("hapus subbab 5 Pengujian Black Box BAB III (3 paragraf)")
    rewrite(find_par_exact("6. Evaluasi Usability"), "5. Evaluasi Usability")
    rewrite(find_par_exact("7. Analisis Hasil"), "6. Analisis Hasil")
    rewrite(find_par_exact("8. Penarikan Kesimpulan"), "7. Penarikan Kesimpulan")
    log.append("BAB III: subbab 6/7/8 jadi 5/6/7")

    replace_full(
        "Penyebaran dilakukan secara langsung dengan pendampingan",
        "Kuesioner disebarkan melalui Google Form kepada responden yang telah "
        "mencoba aplikasi. Pendampingan hanya dilakukan untuk menjelaskan maksud "
        "pernyataan apabila ada yang kurang dipahami, tanpa mengarahkan pada "
        "jawaban tertentu. Hasil jawaban kemudian dihitung dengan aturan "
        "penskoran SUS dan ditafsirkan menurut kategori yang ditetapkan pada "
        "Tabel 3.1.",
    )
    replace_full(
        "Tahap analisis hasil mengolah data dari dua sumber.",
        "Tahap analisis hasil mengolah data kuesioner menjadi skor SUS "
        "rata-rata. Skor tersebut dibahas bersama catatan observasi dan "
        "wawancara, sehingga angka yang diperoleh dapat dijelaskan melalui "
        "pengalaman responden selama mencoba aplikasi.",
    )
    replace_full(
        "Pembahasan diarahkan pada kesesuaian hasil dengan kebutuhan yang telah ditetapkan.",
        "Pembahasan diarahkan pada kesesuaian hasil dengan kebutuhan yang telah "
        "ditetapkan. Apabila terdapat fitur yang memperoleh skor SUS rendah, "
        "fitur tersebut ditelaah lebih lanjut untuk mengetahui apakah masalahnya "
        "terletak pada kegunaan, pada penempatan tombol, atau pada kejelasan "
        "petunjuk. Temuan semacam ini dicatat sebagai bahan saran pengembangan.",
    )
    replace_sub("berkaitan dengan hasil pengujian fungsional dan usability.",
                "berkaitan dengan hasil evaluasi usability.")

    replace_full(
        "Uji coba dirancang dalam dua bagian:",
        "Uji coba dirancang untuk mengevaluasi usability aplikasi menggunakan "
        "kuesioner SUS. Kuesioner diberikan kepada responden setelah mereka "
        "mencoba fitur-fitur utama aplikasi, yaitu membuka katalog, membuka buku "
        "di pembaca, melakukan pencarian kata atau kalimat, memeriksa sorotan "
        "kuning pada halaman, dan melompat ke halaman hasil pencarian.",
    )
    delete_table_with_caption("Tabel 3.1 Kasus uji black box")
    replace_full(
        "Kriteria keberhasilan ditetapkan sebelum pengujian:",
        "Kriteria keberhasilan ditetapkan sebelum evaluasi: skor SUS rata-rata "
        "minimal 68 sehingga masuk kategori Baik atau lebih tinggi. Apabila skor "
        "belum memenuhi kriteria tersebut, perbaikan dilakukan pada bagian yang "
        "dinilai rendah lalu evaluasi diulang.",
    )
    replace_full(
        "Bagian kedua adalah evaluasi usability dengan kuesioner SUS.",
        "Evaluasi usability menggunakan kuesioner SUS yang terdiri atas sepuluh "
        "pernyataan berskala Likert satu sampai lima, yaitu satu untuk sangat "
        "tidak setuju dan lima untuk sangat setuju. Instrumen lengkap beserta "
        "petunjuk pengisian dan kolom identitas responden disajikan pada "
        "dokumen kuesioner terpisah.",
    )
    delete_table_with_caption("Tabel 3.2 Instrumen System Usability Scale")

    replace_full(
        "Data kuantitatif berupa status kelulusan setiap kasus uji black box",
        "Data kuantitatif berupa nilai jawaban responden pada kuesioner SUS. "
        "Data ini diolah menjadi skor rata-rata, lalu disajikan dalam bentuk "
        "tabel agar mudah dibandingkan dengan kriteria yang telah ditetapkan.",
    )
    replace_sub("terdiri atas empat bagian.", "terdiri atas tiga bagian.")
    replace_full(
        "Ketiga, daftar kasus uji black box sebagaimana disajikan pada Tabel 3.1",
        "Ketiga, kuesioner SUS yang dilengkapi petunjuk pengisian, skala Likert "
        "satu sampai lima, dan kolom identitas responden yang bersifat opsional. "
        "Kuesioner disebarkan kepada responden melalui Google Form setelah "
        "responden mencoba aplikasi; daftar pernyataan lengkapnya disajikan pada "
        "dokumen kuesioner terpisah.",
    )
    delete_par(find_par_prefix("Analisis data pengujian fungsional dilakukan dengan menghitung persentase"))
    log.append("hapus paragraf persentase kasus uji lolos")

    replace_sub("kemudian dikategorikan menurut Tabel 3.3.",
                "kemudian dikategorikan menurut Tabel 3.1.")
    rewrite(find_par_exact("Tabel 3.3 Kategori skor System Usability Scale"),
            "Tabel 3.1 Kategori skor System Usability Scale")
    replace_sub("Kategori pada Tabel 3.3 diadaptasi", "Kategori pada Tabel 3.1 diadaptasi")
    replace_sub("Rincian kegiatan setiap tahap disajikan pada Tabel 3.4.",
                "Rincian kegiatan setiap tahap disajikan pada Tabel 3.2.")
    rewrite(find_par_exact("Tabel 3.4 Jadwal penelitian"), "Tabel 3.2 Jadwal penelitian")

    # Tabel 5 (jadwal penelitian): buang baris black box, susun ulang 6 tahap
    t5 = doc.tables[3]
    if t5.rows[4].cells[1].text != "Pengujian black box":
        raise SystemExit("Tabel jadwal baris 4 tak terduga: %r" % t5.rows[4].cells[1].text)
    rows_new = [
        ("4", "Evaluasi usability", "Penyebaran kuesioner SUS kepada tiga puluh responden", "5 – 6"),
        ("5", "Analisis hasil", "Perhitungan skor SUS, pembahasan", "7"),
        ("6", "Kesimpulan", "Penyusunan simpulan, saran, dan laporan", "8"),
    ]
    for off, vals in enumerate(rows_new):
        ri = 4 + off
        for ci, val in enumerate(vals):
            set_cell(3, ri, ci, val)
    tr = t5.rows[7]._tr
    tr.getparent().remove(tr)
    log.append("Tabel jadwal penelitian: 6 tahap tanpa black box")

    replace_sub("disajikan pada Tabel 3.5.", "disajikan pada Tabel 3.3.")
    rewrite(find_par_exact("Tabel 3.5 Jadwal bimbingan"), "Tabel 3.3 Jadwal bimbingan")
    set_cell(4, 3, 2,
             "Hasil evaluasi usability dan analisis data",
             "Hasil pengujian black box dan evaluasi usability")
    log.append("Tabel jadwal bimbingan: agenda disesuaikan")

    # ================================================================
    # DAFTAR ISI / DAFTAR TABEL
    # ================================================================
    delete_par(find_par_exact("4. Pengujian Black Box\t14"))
    p = find_par_exact("5. System Usability Scale\t15")
    rewrite(p, "4. System Usability Scale\t15")
    delete_par(find_par_exact("5. Pengujian Black Box\t48"))
    p = find_par_exact("6. Evaluasi Usability\t48")
    rewrite(p, "5. Evaluasi Usability\t48")
    p = find_par_exact("7. Analisis Hasil\t49")
    rewrite(p, "6. Analisis Hasil\t49")
    p = find_par_exact("8. Penarikan Kesimpulan\t49")
    rewrite(p, "7. Penarikan Kesimpulan\t49")
    log.append("DAFTAR ISI: entri black box dihapus, penomoran disesuaikan")

    delete_par(find_par_exact("Tabel 3.1 Kasus uji black box\t50"))
    delete_par(find_par_exact("Tabel 3.2 Instrumen System Usability Scale\t52"))
    p = find_par_exact("Tabel 3.3 Kategori skor System Usability Scale\t54")
    rewrite(p, "Tabel 3.1 Kategori skor System Usability Scale\t54")
    p = find_par_exact("Tabel 3.4 Jadwal penelitian\t55")
    rewrite(p, "Tabel 3.2 Jadwal penelitian\t55")
    p = find_par_exact("Tabel 3.5 Jadwal bimbingan\t55")
    rewrite(p, "Tabel 3.3 Jadwal bimbingan\t55")
    log.append("DAFTAR TABEL: entri dihapus, penomoran disesuaikan")

    doc.save(DOCX)
    for line in log:
        print("OK", line)

    # ================================================================
    # Verifikasi cepat
    # ================================================================
    d2 = Document(DOCX)
    teks = "\n".join(p.text for p in d2.paragraphs)
    for t in d2.tables:
        for row in t.rows:
            for c in row.cells:
                teks += "\n" + c.text
    terlarang = [
        "Black box testing", "black box testing", "Pengujian Black Box",
        "pengujian black box", "Pengujian black box", "metode black box",
        "kasus uji black box", "Ukuran huruf pembaca", "12 sampai 26 point",
        "tombol A- dan A+", "A-", "A+", "Keandalan sistem",
        "Persentase kasus uji black box",
    ]
    sisa = [k for k in terlarang if k in teks]
    print("SISA sebutan lama:", sisa if sisa else "tidak ada")
    print("Jumlah paragraf:", len(d2.paragraphs), "| tabel:", len(d2.tables))
    return 0 if not sisa else 1


if __name__ == "__main__":
    raise SystemExit(main())
