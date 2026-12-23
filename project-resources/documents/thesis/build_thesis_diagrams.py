# -*- coding: utf-8 -*-
"""
Generator diagram skripsi (.drawio) untuk naskah Sempro e-book Wahidiyah.
Menghasilkan berkas .drawio; PNG dirender lewat draw.io CLI:

  "C:/Program Files/draw.io/draw.io.exe" -x -f png --scale 2 -o out.png in.drawio
"""

import html
import os

HERE = os.path.dirname(os.path.abspath(__file__))

# ---------------------------------------------------------------- palet
INK = "#1F3140"
BLUE = "#2E5C8A"
BLUE_SOFT = "#E8F0F8"
BLUE_MID = "#DCEBF8"
TEAL = "#0F766E"
TEAL_SOFT = "#D7F0EC"
AMBER = "#B45309"
AMBER_SOFT = "#FEF3C7"
RED = "#B91C1C"
RED_SOFT = "#FEE2E2"
GREY = "#5A6672"
GREY_SOFT = "#F3F5F7"
LINE = "#94A3B8"

FONT = "Helvetica"


def esc(text):
    return html.escape(text, quote=True)


class Diagram:
    def __init__(self, name, width=1169, height=827):
        self.name = name
        self.width = width
        self.height = height
        self.cells = []
        self.n = 0

    def _id(self, prefix="c"):
        self.n += 1
        return f"{prefix}{self.n}"

    # ------------------------------------------------------------ shapes
    def box(self, x, y, w, h, label, fill=BLUE_SOFT, stroke=BLUE, size=13,
            bold=False, rounded=1, align="center", valign="middle", dash=0,
            color=INK, spacing=4, shape="rounded=1"):
        cid = self._id()
        style = (
            f"{shape};whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};"
            f"strokeWidth=1.5;fontFamily={FONT};fontSize={size};fontColor={color};"
            f"align={align};verticalAlign={valign};spacing={spacing};arcSize=12;"
        )
        if bold:
            style += "fontStyle=1;"
        if dash:
            style += "dashed=1;"
        if not rounded:
            style = style.replace("rounded=1", "rounded=0")
        self.cells.append(
            f'<mxCell id="{cid}" value="{esc(label)}" style="{style}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
        )
        return cid

    def band(self, x, y, w, h, title, fill="#FFFFFF", stroke=BLUE, dash=1):
        """Kotak berjudul (container visual, bukan container logis)."""
        cid = self._id("b")
        style = (
            f"rounded=1;whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};"
            f"strokeWidth=1.5;dashed={dash};verticalAlign=top;align=center;"
            f"spacingTop=6;fontFamily={FONT};fontSize=12;fontStyle=1;fontColor={stroke};arcSize=8;"
            f"labelBackgroundColor=#FFFFFF;"
        )
        self.cells.append(
            f'<mxCell id="{cid}" value="{esc(title)}" style="{style}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
        )
        return cid

    def ellipse(self, x, y, w, h, label, fill=BLUE_SOFT, stroke=BLUE, size=12, bold=False):
        return self.box(x, y, w, h, label, fill=fill, stroke=stroke, size=size,
                        bold=bold, shape="ellipse")

    def diamond(self, x, y, w, h, label, fill=AMBER_SOFT, stroke=AMBER, size=11):
        return self.box(x, y, w, h, label, fill=fill, stroke=stroke, size=size,
                        shape="rhombus")

    def start(self, x, y, size=38):
        return self.box(x, y, size, size, "", fill=INK, stroke=INK, shape="ellipse")

    def end(self, x, y, size=42):
        return self.box(x, y, size, size, "", fill=INK, stroke=INK, shape="doubleEllipse")

    def actor(self, x, y, label, w=60, h=90):
        cid = self._id("a")
        style = (
            f"shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;"
            f"outlineConnect=0;fillColor={BLUE_SOFT};strokeColor={BLUE};strokeWidth=1.5;"
            f"fontFamily={FONT};fontSize=12;fontStyle=1;fontColor={INK};"
        )
        self.cells.append(
            f'<mxCell id="{cid}" value="{esc(label)}" style="{style}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
        )
        return cid

    def table(self, x, y, w, title, rows, fill=BLUE_SOFT, stroke=BLUE, row_h=24):
        """Tabel ERD bergaya shape=table."""
        head_h = 28
        height = head_h + row_h * len(rows)
        tid = self._id("t")
        style = (
            f"shape=table;startSize={head_h};container=1;collapsible=0;childLayout=tableLayout;"
            f"fixedRows=1;rowLines=1;columnLines=0;fontStyle=1;align=center;resizeLast=1;html=1;"
            f"fillColor={fill};strokeColor={stroke};strokeWidth=1.5;fontFamily={FONT};"
            f"fontSize=12;fontColor={INK};"
        )
        self.cells.append(
            f'<mxCell id="{tid}" value="{esc(title)}" style="{style}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{height}" as="geometry"/></mxCell>'
        )
        for i, row in enumerate(rows):
            rid = f"{tid}r{i}"
            row_style = (
                "shape=tableRow;horizontal=0;startSize=0;swimlaneHead=0;swimlaneBody=0;"
                "fillColor=none;collapsible=0;dropTarget=0;points=[[0,0.5],[1,0.5]];"
                "portConstraint=eastwest;top=0;left=0;right=0;bottom=0;html=1;"
            )
            self.cells.append(
                f'<mxCell id="{rid}" value="" style="{row_style}" vertex="1" parent="{tid}">'
                f'<mxGeometry y="{head_h + i * row_h}" width="{w}" height="{row_h}" as="geometry"/></mxCell>'
            )
            cell_style = (
                "shape=partialRectangle;overflow=hidden;connectable=0;fillColor=none;"
                "top=0;left=0;bottom=0;right=0;align=left;spacingLeft=8;html=1;"
                f"fontFamily={FONT};fontSize=11;fontColor={INK};"
            )
            self.cells.append(
                f'<mxCell id="{rid}c" value="{esc(row)}" style="{cell_style}" vertex="1" parent="{rid}">'
                f'<mxGeometry width="{w}" height="{row_h}" as="geometry"/></mxCell>'
            )
        return tid, height

    def edge(self, src, tgt, label="", style="", color=BLUE, width=2, dash=0,
             start_arrow=0, exit=None, entry=None, font=11, waypoints=None,
             routing="ortho"):
        eid = self._id("e")
        route = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;" \
            if routing == "ortho" else "edgeStyle=none;"
        s = (
            f"{route}html=1;"
            f"strokeColor={color};strokeWidth={width};endArrow=block;endFill=1;"
            f"startArrow={'block' if start_arrow else 'none'};startFill=1;"
            f"fontFamily={FONT};fontSize={font};fontColor={GREY};labelBackgroundColor=#FFFFFF;"
        )
        if dash:
            s += "dashed=1;"
        if exit:
            s += f"exitX={exit[0]};exitY={exit[1]};exitDx=0;exitDy=0;"
        if entry:
            s += f"entryX={entry[0]};entryY={entry[1]};entryDx=0;entryDy=0;"
        s += style
        geo = '<mxGeometry relative="1" as="geometry">'
        if waypoints:
            geo += '<Array as="points">' + "".join(
                f'<mxPoint x="{px}" y="{py}"/>' for px, py in waypoints
            ) + "</Array>"
        geo += "</mxGeometry>"
        self.cells.append(
            f'<mxCell id="{eid}" value="{esc(label)}" style="{s}" edge="1" parent="1" '
            f'source="{src}" target="{tgt}">{geo}</mxCell>'
        )
        return eid

    def note(self, x, y, w, h, label, size=11, color=GREY, align="left", valign="middle"):
        return self.box(x, y, w, h, label, fill="none", stroke="none", size=size,
                        color=color, align=align, valign=valign, shape="text")

    def title(self, main, sub=None):
        self.note(60, 18, self.width - 120, 34, f"<b>{main}</b>", size=19, color=INK,
                  align="center")
        if sub:
            self.note(60, 50, self.width - 120, 26, sub, size=12, color=GREY, align="center")


    def lifeline(self, x, label, w=150, bottom=730):
        self.box(x, 100, w, 54, f"<b>{label}</b>", fill=BLUE_SOFT, stroke=BLUE, size=12)
        eid = self._id("ll")
        style = f"dashed=1;strokeColor={LINE};strokeWidth=1.5;html=1;endArrow=none;startArrow=none;"
        self.cells.append(
            f'<mxCell id="{eid}" style="{style}" edge="1" parent="1">'
            f'<mxGeometry relative="1" as="geometry">'
            f'<mxPoint x="{x + w / 2}" y="154" as="sourcePoint"/>'
            f'<mxPoint x="{x + w / 2}" y="{bottom}" as="targetPoint"/>'
            f'</mxGeometry></mxCell>'
        )
        return x + w / 2

    def message(self, x1, x2, y, label, dashed=False, color=BLUE, points=None,
                ret=False):
        eid = self._id("m")
        arrow = "endArrow=open;endFill=0;dashed=1;" if ret else "endArrow=block;endFill=1;"
        style = (f"html=1;{arrow}strokeColor={color};strokeWidth=1.8;"
                 f"fontFamily={FONT};fontSize=11;fontColor={INK};"
                 f"labelBackgroundColor=#FFFFFF;verticalAlign=bottom;"
                 f"edgeStyle=none;")
        if dashed:
            style += "dashed=1;"
        geo = '<mxGeometry relative="1" as="geometry">'
        geo += f'<mxPoint x="{x1}" y="{y}" as="sourcePoint"/>'
        geo += f'<mxPoint x="{x2}" y="{y}" as="targetPoint"/>'
        if points:
            geo += '<Array as="points">' + "".join(
                f'<mxPoint x="{px}" y="{py}"/>' for px, py in points) + '</Array>'
        geo += '</mxGeometry>'
        self.cells.append(
            f'<mxCell id="{eid}" value="{esc(label)}" style="{style}" edge="1" parent="1">{geo}</mxCell>'
        )
        return eid


    def poly(self, points, label="", color=BLUE, dashed=False, font=10,
             arrow="block", red=False):
        eid = self._id("p")
        col = RED if red else color
        style = (f"edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor={col};strokeWidth=1.6;"
                 f"endArrow={arrow};endFill={'0' if arrow == 'open' else '1'};"
                 f"fontFamily={FONT};fontSize={font};fontColor={INK};"
                 f"labelBackgroundColor=#FFFFFF;verticalAlign=bottom;")
        if dashed:
            style += "dashed=1;"
        geo = '<mxGeometry relative="1" as="geometry">'
        geo += f'<mxPoint x="{points[0][0]}" y="{points[0][1]}" as="sourcePoint"/>'
        geo += f'<mxPoint x="{points[-1][0]}" y="{points[-1][1]}" as="targetPoint"/>'
        if len(points) > 2:
            geo += '<Array as="points">' + "".join(
                f'<mxPoint x="{x}" y="{y}"/>' for x, y in points[1:-1]) + '</Array>'
        geo += '</mxGeometry>'
        self.cells.append(
            f'<mxCell id="{eid}" value="{esc(label)}" style="{style}" edge="1" parent="1">{geo}</mxCell>'
        )
        return eid

    # ------------------------------------------------------------ output
    def diagram_xml(self):
        body = "\n        ".join(self.cells)
        return f'''  <diagram id="{self.name.lower().replace(' ', '-')}" name="{esc(self.name)}">
    <mxGraphModel dx="1422" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{self.width}" pageHeight="{self.height}" math="0" shadow="0" background="#ffffff">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        {body}
      </root>
    </mxGraphModel>
  </diagram>'''

    def xml(self):
        return ('<?xml version="1.0" encoding="UTF-8"?>\n'
                '<mxfile host="drawio" version="26.0.0">\n'
                + self.diagram_xml() + '\n</mxfile>\n')

    def save(self, filename, folder=None):
        path = os.path.join(folder or HERE, filename)
        with open(path, "w", encoding="utf-8") as f:
            f.write(self.xml())
        print("tulis", filename)
        return path


# =====================================================================
# 1. Arsitektur React Native
# =====================================================================
def diagram_arsitektur():
    d = Diagram("Arsitektur React Native")
    d.title("Arsitektur Berlapis Aplikasi React Native",
            "Pemisahan lapisan klien Android, aplikasi Express, dan data Supabase pada e-book Wahidiyah")

    # lapisan klien
    layer_client = d.band(60, 96, 1049, 150, "LAPISAN KLIEN  ·  Aplikasi Android (React Native + Hermes V1)", fill="#FFFFFF")
    d.box(80, 132, 240, 92, "<b>Katalog &amp; Cari Teks</b><br><font style='font-size:11px'>kata/kalimat isi buku</font>")
    d.box(336, 132, 240, 92, "<b>Pembaca Buku</b><br><font style='font-size:11px'>PDF native / DOCX</font>")
    d.box(592, 132, 240, 92, "<b>Pencarian &amp; Sorotan</b><br><font style='font-size:11px'>kata/kalimat → sorotan kuning</font>", fill=AMBER_SOFT, stroke=AMBER, bold=False)
    d.box(848, 132, 240, 92, "<b>Daftar Hasil</b><br><font style='font-size:11px'>nomor halaman &amp; chip cocok</font>")

    # lapisan aplikasi
    layer_app = d.band(60, 292, 1049, 176, "LAPISAN APLIKASI  ·  Express API &amp; Panel Admin", fill="#FFFFFF", stroke=TEAL)
    d.box(80, 328, 235, 120,
          "<b>Pemroses Teks Ringkas</b><br><font style='font-size:11px'>splitInputPages &amp; token<br>masukan Admin</font>",
          fill=TEAL_SOFT, stroke=TEAL)
    d.box(335, 328, 235, 120,
          "<b>API Express (/api/*)</b><br><font style='font-size:11px'>/api/books/search · /search<br>/index · /content-url</font>",
          fill=TEAL_SOFT, stroke=TEAL)
    d.box(590, 328, 235, 120,
          "<b>Middleware, QRIS &amp; OTP</b><br><font style='font-size:11px'>JWT, hak baca Pro,<br>Midtrans QRIS &amp; OTP email/WA</font>",
          fill=TEAL_SOFT, stroke=TEAL)
    d.box(845, 328, 235, 120,
          "<b>Panel Admin (/admin)</b><br><font style='font-size:11px'>unggah buku,<br>bangun ulang indeks</font>",
          fill=TEAL_SOFT, stroke=TEAL)

    # lapisan data
    layer_data = d.band(60, 514, 1049, 176, "LAPISAN DATA  ·  Supabase", fill="#FFFFFF", stroke=AMBER)
    d.box(80, 550, 240, 120,
          "<b>PostgreSQL</b><br><font style='font-size:11px'>users · books · events<br>book_pages · book_index</font>",
          fill=AMBER_SOFT, stroke=AMBER)
    d.box(344, 550, 240, 120,
          "<b>Storage (Privat)</b><br><font style='font-size:11px'>buku PDF/DOCX<br>sampul buku Wahidiyah</font>",
          fill=AMBER_SOFT, stroke=AMBER)
    d.box(608, 550, 240, 120,
          "<b>Auth &amp; Langganan</b><br><font style='font-size:11px'>email, Google, peran admin<br>subscriptions · transactions</font>",
          fill=AMBER_SOFT, stroke=AMBER)
    d.box(872, 550, 216, 120,
          "<b>Pencarian &amp; Indeks</b><br><font style='font-size:11px'>GIN FTS, frekuensi,<br>posisi sorotan kuning</font>",
          fill=AMBER_SOFT, stroke=AMBER)

    d.edge(layer_client, layer_app, "HTTPS / JSON + JWT", exit=(0.5, 1), entry=(0.5, 0), dash=0)
    d.edge(layer_app, layer_data, "SQL / Storage API", exit=(0.5, 1), entry=(0.5, 0), color=TEAL)

    d.note(60, 714, 1049, 46,
           "Alur: Admin mengunggah PDF/DOCX → auto-index (maks. 25 MB, 300 hlm PDF) mengekstrak teks via pdfjs-dist &amp; "
           "mammoth ke book_pages &amp; book_index (tempel teks admin untuk koreksi/PDF pindai) → pencarian membaca "
           "book_pages &amp; menampilkan sorotan kuning (#FDE047).",
           size=11)
    return d


# =====================================================================
# 2. Use case
# =====================================================================
def diagram_use_case():
    d = Diagram("Use Case Diagram")
    d.title("Use Case Diagram Aplikasi e-book Wahidiyah",
            "Hubungan antara Pembaca (User) dan Admin (Pengelola) dalam satu batas sistem")

    d.box(280, 96, 620, 610, "", fill="#FFFFFF", stroke=LINE, dash=1, rounded=0)
    d.note(300, 100, 580, 24, "Sistem Aplikasi e-book Wahidiyah", size=12, align="center")

    pembaca = d.actor(140, 300, "Pembaca (User)")
    admin = d.actor(990, 300, "Admin (Pengelola)")

    # Generalization: Admin adalah pengembangan dari peran Pembaca
    u = {}
    left = [
        ("katalog", "Melihat Katalog Buku"),
        ("baca", "Membaca Buku"),
        ("cari", "Mencari Teks"),
        ("hasil", "Membuka Hasil Pencarian"),
        ("login", "Registrasi / Login"),
    ]
    for i, (key, label) in enumerate(left):
        u[key] = d.ellipse(330, 150 + i * 72, 230, 60, label,
                           fill=BLUE_SOFT, stroke=BLUE)

    right = [
        ("kelola", "Mengelola Data Buku"),
        ("unggah", "Mengunggah Buku"),
        ("indeks", "Membangun Indeks Buku"),
        ("users", "Mengelola Pengguna"),
    ]
    for i, (key, label) in enumerate(right):
        u[key] = d.ellipse(630, 180 + i * 100, 230, 60, label,
                           fill=TEAL_SOFT, stroke=TEAL)

    auth = d.ellipse(630, 600, 230, 56, "Autentikasi (JWT)",
                     fill=AMBER_SOFT, stroke=AMBER, size=11)
    locked = d.ellipse(330, 600, 230, 56, "Verifikasi Akses Terkunci",
                       fill=RED_SOFT, stroke=RED, size=11)

    left_keys = ("katalog", "baca", "cari", "hasil", "login")
    for i, key in enumerate(left_keys):
        ty = 180 + i * 72
        ey = 330 + i * 10
        ch = 230 + i * 15
        self_poly = [(200, ey), (ch, ey), (ch, ty), (330, ty)]
        d.poly(self_poly)

    right_keys = ("kelola", "unggah", "indeks", "users")
    for i, key in enumerate(right_keys):
        ty = 210 + i * 100
        ey = 320 + i * 15
        ch = 880 + i * 15
        d.poly([(990, ey), (ch, ey), (ch, ty), (860, ty)])

    d.poly([(560, 324), (590, 324), (590, 617), (630, 617)], dashed=True)
    d.poly([(560, 267), (605, 267), (605, 639), (630, 639)], dashed=True)
    d.poly([(560, 628), (560, 662), (620, 662), (620, 237), (560, 237)],
           dashed=True, red=True)
    d.box(630, 668, 230, 30, "Admin mewarisi hak Pembaca",
          fill=GREY_SOFT, stroke=GREY, size=10)

    d.note(60, 760, 1049, 52,
           "Catatan: «include» = langkah wajib, «extend» = langkah opsional hanya jika {buku terkunci}. "
           "Admin (Pengelola) mewarisi hak baca Pembaca dan menambah hak pengelolaan koleksi.",
           size=11, align="center")
    return d


# =====================================================================
# 3. ERD
# =====================================================================
def diagram_erd():
    d = Diagram("ERD")
    d.title("Entity Relationship Diagram Aplikasi e-book Wahidiyah",
            "Empat entitas utama pencarian & baca: users, books, book_pages, dan book_index")

    t_users, _ = d.table(50, 120, 260, "users", [
        "id : varchar(50)  [PK]",
        "name : varchar(100)",
        "email : varchar(150)  [UQ]",
        "phone : varchar(30)  [UQ]",
        "role : user_role",
        "is_pro : boolean",
        "created_at : timestamptz",
    ])

    t_books, _ = d.table(450, 120, 270, "books", [
        "id : varchar(50)  [PK]",
        "title : varchar(200)",
        "pages : int",
        "is_locked : boolean",
        "cover_url : text",
        "content_url : text",
        "content_type : varchar(50)",
        "created_at : timestamptz",
    ], fill=TEAL_SOFT, stroke=TEAL)

    t_pages, _ = d.table(860, 120, 260, "book_pages", [
        "id : bigserial  [PK]",
        "book_id : varchar(50)  [FK]",
        "page_number : int",
        "content_text : text (GIN FTS)",
        "word_count : int",
        "created_at : timestamptz",
    ], fill=BLUE_MID, stroke=BLUE)

    t_index, _ = d.table(450, 470, 270, "book_index", [
        "id : bigserial  [PK]",
        "book_id : varchar(50)  [FK]",
        "token : varchar(120)",
        "page_number : int",
        "frequency : int",
        "positions : jsonb",
    ], fill=AMBER_SOFT, stroke=AMBER)

    # relasi
    d.edge(t_books, t_pages, "1 : N", exit=(1, 0.5), entry=(0, 0.5), color=BLUE)
    d.edge(t_books, t_index, "1 : N", exit=(0.5, 1), entry=(0.5, 0), color=AMBER)
    d.edge(t_users, t_books, "N : M (akses baca)", exit=(1, 0.5), entry=(0, 0.5), color=GREY, dash=1)

    d.box(50, 400, 260, 150,
          "<b>Keterangan</b><br><font style='font-size:11px'>PK = primary key<br>FK = foreign key<br>UQ = unique</font>",
          fill="#FFFFFF", stroke=LINE, size=11)
    d.note(50, 600, 560, 90,
           "Tabel <b>book_pages</b> (beserta indeks GIN Full-Text Search) dan <b>book_index</b> menyimpan teks halaman, "
           "token, frekuensi, serta posisi karakter untuk sorotan kuning.", size=11)
    d.note(660, 600, 460, 90,
           "Relasi <b>books → book_pages</b> dan <b>books → book_index</b> memakai ON DELETE CASCADE agar indeks bersih "
           "otomatis saat buku dihapus admin.", size=11)
    return d


# =====================================================================
# 4. Activity diagram pencarian
# =====================================================================
def diagram_activity():
    d = Diagram("Activity Diagram")
    d.title("Activity Diagram Proses Pencarian Teks",
            "Swimlane Pembaca/Sistem dengan decision node, merge node, dan guard berserta")

    # swimlane
    d.box(60, 96, 420, 660, "", fill="#F8FAFC", stroke=LINE, rounded=0, dash=1)
    d.box(510, 96, 599, 660, "", fill="#FFFFFF", stroke=LINE, rounded=0, dash=1)
    d.box(60, 96, 420, 40, "Pembaca", fill=BLUE_MID, stroke=BLUE,
          rounded=0, bold=True, size=12)
    d.box(510, 96, 599, 40, "Sistem", fill=TEAL_SOFT, stroke=TEAL,
          rounded=0, bold=True, size=12)

    start = d.start(250, 154)
    a1 = d.box(160, 196, 200, 44, "Buka aplikasi", fill=BLUE_SOFT, stroke=BLUE)
    a2 = d.box(160, 258, 200, 44, "Pilih buku", fill=BLUE_SOFT, stroke=BLUE)
    dec1 = d.diamond(630, 250, 180, 76, "Buku terkunci?")
    a3 = d.box(160, 330, 200, 44, "Otentikasi pengguna",
               fill=AMBER_SOFT, stroke=AMBER)
    merge = d.diamond(720, 356, 34, 34, "", fill=TEAL_SOFT, stroke=TEAL)
    a4 = d.box(630, 410, 200, 44, "Muat indeks buku",
               fill=TEAL_SOFT, stroke=TEAL)
    a5 = d.box(160, 470, 200, 44, "Ketik kata kunci",
               fill=BLUE_SOFT, stroke=BLUE)
    dec2 = d.diamond(630, 530, 180, 76, "Hasil ditemukan?")
    a6 = d.box(610, 620, 240, 44, "Tampilkan hasil + nomor halaman",
               fill=TEAL_SOFT, stroke=TEAL)
    a7 = d.box(160, 620, 240, 44, "Tampilkan pesan tidak ditemukan",
               fill=RED_SOFT, stroke=RED)
    end_outer = d.box(726, 704, 44, 44, "", fill="#FFFFFF", stroke=INK, shape="ellipse")
    d.box(740, 718, 16, 16, "", fill=INK, stroke=INK, shape="ellipse")

    d.poly([(269, 192), (269, 196)])
    d.poly([(260, 240), (260, 258)])
    d.poly([(360, 280), (580, 280), (580, 270), (630, 270)])
    d.poly([(720, 326), (720, 340), (737, 340), (737, 356)], label="[tidak]")
    d.poly([(630, 310), (260, 310), (260, 330)], label="[ya]")
    d.poly([(360, 352), (690, 352), (690, 373), (720, 373)])
    d.poly([(737, 390), (737, 400), (730, 400), (730, 410)])
    d.poly([(630, 420), (520, 420), (520, 492), (360, 492)])
    d.poly([(360, 500), (580, 500), (580, 540), (630, 540)])
    d.poly([(720, 606), (720, 620)])
    d.poly([(630, 560), (540, 560), (280, 560), (280, 620)], label="[tidak]")
    d.poly([(160, 642), (100, 642), (100, 492), (160, 492)])
    d.poly([(730, 664), (730, 690), (748, 690), (748, 704)])

    d.note(60, 774, 1049, 30,
           "Notasi UML: lingkaran = start/end; diamond = decision/merge; "
           "label [ya]/[tidak] = guard pada transisi.", size=10, align="center")
    return d


# =====================================================================
# 5. Metodologi 7 tahap
# =====================================================================
def diagram_metodologi():
    d = Diagram("Metodologi 7 Tahap")
    d.title("Tujuh Tahapan Penelitian dan Pengembangan",
            "Model waterfall yang dipakai pada BAB III")

    steps = [
        ("1", "Analisis Kebutuhan", "Observasi koleksi,\nwawancara pengelola"),
        ("2", "Desain Sistem", "Arsitektur React Native,\nERD, use case, UI"),
        ("3", "Rancangan Antarmuka", "Wireframe mobile,\nlanding, panel admin"),
        ("4", "Implementasi", "Penulisan kode,\nindeks, integrasi"),
        ("5", "Evaluasi Usability", "Kuesioner SUS 10 butir,\n30 responden"),
        ("6", "Analisis Hasil", "Rekap skor SUS,\npembahasan"),
        ("7", "Kesimpulan", "Jawaban rumusan\nmasalah dan saran"),
    ]

    # baris 1: 1-4, baris 2: 5-7 (kanan ke kiri)
    w, h, gap = 236, 140, 22
    top = 140
    xs = [60 + i * (w + gap) for i in range(4)]
    ids = []

    for i, (num, title, desc) in enumerate(steps[:4]):
        x = xs[i]
        cid = d.box(x, top, w, h,
                    f"<b><font style='font-size:20px'>{num}</font></b><br><b>{title}</b><br>"
                    f"<font style='font-size:11px'>{desc}</font>",
                    fill=BLUE_SOFT, stroke=BLUE, size=13)
        ids.append(cid)

    top2 = top + h + 100
    xs2 = [xs[3] - i * (w + gap) for i in range(3)]
    for i, (num, title, desc) in enumerate(steps[4:]):
        x = xs2[i]
        cid = d.box(x, top2, w, h,
                    f"<b><font style='font-size:20px'>{num}</font></b><br><b>{title}</b><br>"
                    f"<font style='font-size:11px'>{desc}</font>",
                    fill=TEAL_SOFT, stroke=TEAL, size=13)
        ids.append(cid)

    for i in range(3):
        d.edge(ids[i], ids[i + 1])
    # turun dari 4 ke 5
    d.edge(ids[3], ids[4], "", exit=(0.5, 1), entry=(0.5, 0))
    for i in range(4, 6):
        d.edge(ids[i], ids[i + 1])

    d.note(60, 570, 1049, 60,
           "Setiap tahap menghasilkan luaran bagi tahap berikutnya. Evaluasi usability dengan kuesioner SUS "
           "(tahap 5) dilakukan setelah aplikasi berjalan, lalu tahap 6 menganalisis skor SUS sebelum "
           "kesimpulan tahap 7.",
           size=11)
    return d


# =====================================================================
# 6. Gambaran umum penelitian (menggantikan versi lama)
# =====================================================================
def diagram_overview():
    d = Diagram("Gambaran Umum Penelitian")
    d.title("Gambaran Umum Penelitian",
            "Rancang Bangun Aplikasi Mobile e-book Wahidiyah menggunakan React Native "
            "dengan Fitur Pencarian Teks dan Pengindeksan Materi")

    # masalah
    d.band(50, 96, 330, 210, "MASALAH BUKU WAHIDIYAH", fill="#FFFFFF", stroke=RED)
    d.note(66, 126, 298, 170,
           "• Buku Wahidiyah (Kuliah Wahidiyah, Bahan Upgrading, Panduan Mujahadah) umumnya panjang 50–100+ halaman.<br>"
           "• Pembaca sulit mencari kata, kutipan kalimat, atau pokok bahasan secara cepat.<br>"
           "• Katalog digital biasa hanya mencari judul, belum menelusuri isi.",
           size=11, valign="top")

    # solusi
    d.band(410, 96, 330, 210, "SOLUSI YANG DIBANGUN", fill="#FFFFFF", stroke=TEAL)
    d.note(426, 126, 298, 170,
           "<b>Aplikasi Mobile e-book Wahidiyah (Android)</b><br><br>"
           "• Pencarian kata/kalimat lintas halaman<br>"
           "• Sorotan kuning (#FDE047) &amp; lompat halaman<br>"
           "• Indeks materi otomatis untuk PDF/DOCX",
           size=11, valign="top")

    # teknologi
    d.band(770, 96, 349, 210, "TEKNOLOGI AKTIF", fill="#FFFFFF", stroke=BLUE)
    d.note(786, 126, 317, 170,
           "• <b>React Native (Expo)</b> — APK Android native<br>"
           "• <b>Express + Indexer Ringkas</b> — masukan admin &amp; cari isi<br>"
           "• <b>Supabase</b> — book_pages, book_index, Auth, Storage<br>"
           "• <b>Panel Admin</b> — landing page &amp; panel admin (/admin)<br>"
           "• <b>QRIS Midtrans &amp; WhatsApp</b> — ekosistem layanan aktif",
           size=11, valign="top")

    # metodologi
    d.band(50, 330, 1069, 176, "ALUR METODOLOGI (WATERFALL 7 TAHAP)", fill="#FFFFFF", stroke=AMBER)
    labels = ["Analisis\nKebutuhan", "Desain\nSistem", "Rancangan\nAntarmuka", "Implementasi\n(Coding)",
              "Evaluasi\nUsability (SUS)", "Analisis\nHasil", "Kesimpulan"]
    x = 66
    prev = None
    for i, lab in enumerate(labels):
        cid = d.box(x, 370, 132, 100,
                    f"<b><font style='font-size:16px'>{i + 1}</font></b><br><font style='font-size:10px'>{lab}</font>",
                    fill=AMBER_SOFT if i < 4 else TEAL_SOFT,
                    stroke=AMBER if i < 4 else TEAL, size=11)
        if prev:
            d.edge(prev, cid, "", width=1.5)
        prev = cid
        x += 144

    # fitur
    d.band(50, 556, 520, 200, "FITUR UTAMA", fill="#FFFFFF", stroke=BLUE)
    d.note(66, 586, 488, 160,
           "• <b>Katalog &amp; Cari Teks</b> — cari kata/kalimat isi buku dari beranda<br>"
           "• <b>Pembaca Buku</b> — PDF native dan DOCX dengan anti-screenshot<br>"
           "• <b>Pencarian &amp; Sorotan Kuning</b> — temuan ditandai kuning &amp; lompat halaman<br>"
           "• <b>Daftar Hasil Pencarian</b> — nomor halaman dan chip jumlah cocok yang dapat diketuk<br>"
           "• <b>Panel Admin</b> — unggah buku &amp; bangun ulang indeks otomatis<br>"
           "• <b>Ekosistem Pendukung</b> — login email/Google, langganan Pro, agenda, OTP email/WA",
           size=11, valign="top")

    # pengujian
    d.band(590, 556, 529, 200, "PENGUJIAN &amp; EVALUASI", fill="#FFFFFF", stroke=GREY)
    d.note(606, 586, 497, 160,
           "• <b>Kuesioner SUS</b> — 10 pernyataan skala Likert 1–5<br>"
           "• <b>Responden</b> — 30 pengelola koleksi, mahasiswa, dan jamaah<br>"
           "• <b>Penskoran</b> — skor rata-rata 0–100, kategori Baik ≥ 68<br>"
           "• <b>Luaran</b> — skor usability dan rekomendasi perbaikan",
           size=11, valign="top")

    d.note(50, 770, 1069, 26,
           "Ghazalah Ramadhan Daffa Firjatullah — NIM 20232210156 · Teknik Informatika, Fakultas Teknik, "
           "Universitas Wahidiyah Kediri · 2026", size=10, align="center")
    return d


# =====================================================================
# 7. Kerangka konseptual
# =====================================================================
def diagram_kerangka():
    d = Diagram("Kerangka Konseptual")
    d.title("Kerangka Konseptual Penelitian",
            "Hubungan antara koleksi buku, proses pengindeksan dan pencarian, serta luaran yang diukur")

    inp = d.band(50, 110, 300, 380, "MASUKAN", fill="#FFFFFF", stroke=BLUE)
    d.note(66, 146, 268, 330,
           "<b>Koleksi buku Wahidiyah</b><br><br>"
           "• Buku resmi (Kuliah Wahidiyah, Upgrading, Mujahadah, Sholawat)<br><br>"
           "• Format PDF dan DOCX berlapisan teks hingga 100+ halaman<br><br>"
           "• Telah memperoleh izin distribusi digital pengelola",
           size=11, valign="top")

    proc = d.band(430, 110, 320, 380, "PROSES", fill="#FFFFFF", stroke=TEAL)
    d.note(446, 146, 288, 60,
           "<b>Sistem e-book Wahidiyah (Android + API)</b>", size=12, valign="top")
    for i, (t, sub) in enumerate([
        ("Ekstraksi & indeks", "auto-index PDF/DOCX (maks. 25 MB)<br>koreksi manual PDF pindai"),
        ("Pengindeksan materi", "token, frekuensi & posisi (book_index)"),
        ("Pencarian & sorotan", "pencocokan kata/kalimat (#FDE047)"),
        ("Navigasi Reader", "lompat langsung ke halaman tujuan"),
    ]):
        d.box(450, 196 + i * 68, 280, 56,
              f"<b>{t}</b><br><font style='font-size:10px'>{sub}</font>",
              fill=TEAL_SOFT, stroke=TEAL, size=11)

    out = d.band(830, 110, 290, 380, "LUARAN", fill="#FFFFFF", stroke=AMBER)
    d.note(846, 146, 258, 330,
           "• Cuplikan ber-sorotan kuning beserta nomor halaman asal<br><br>"
           "• Skor rata-rata System Usability Scale (0–100) dari kuesioner<br><br>"
           "• Kategori usability dan rekomendasi perbaikan<br><br>"
           "• Kesimpulan kelayakan fitur pencarian &amp; pengindeksan",
           size=11, valign="top")

    d.edge(inp, proc, "", exit=(1, 0.18), entry=(0, 0.18), width=2.2)
    d.edge(proc, out, "", exit=(1, 0.18), entry=(0, 0.18), width=2.2)

    ev = d.box(430, 560, 690, 76,
               "<b>Evaluasi dan iterasi</b><br><font style='font-size:11px'>"
               "Kuesioner SUS mengukur persepsi kemudahan pengguna. "
               "Temuan dengan skor rendah diperbaiki pada tahap implementasi.</font>",
               fill=GREY_SOFT, stroke=GREY, size=12)
    d.edge(ev, proc, "", exit=(0.5, 0), entry=(0.5, 1), dash=1, color=GREY, width=1.5)

    d.note(50, 670, 1069, 60,
           "Kerangka ini menempatkan koleksi buku sebagai masukan, aplikasi React Native sebagai alat pengolah yang "
           "membangun indeks dan menyediakan pencarian, serta skor SUS sebagai luaran yang menentukan kesimpulan "
           "penelitian.", size=11)
    return d



# =====================================================================
# 8. Alur ringkas (sumber .drawio untuk file proposal)
# =====================================================================
def diagram_alur(bw=False):
    d = Diagram("Alur E-book", width=1120, height=300)
    fill = "#FFFFFF" if bw else "#E9F5F1"
    stroke = "#000000" if bw else "#177A5B"
    txt = "#000000" if bw else "#25313A"
    sub = "#444444" if bw else "#5A6B72"

    labels = [
        ("Buku resmi Wahidiyah", "Kuliah Wahidiyah, Bahan Upgrading,<br>Panduan Mujahadah (100+ hal)"),
        ("Auto-index PDF/DOCX", "pdfjs-dist &amp; mammoth (≤25 MB)<br>ke book_pages &amp; book_index"),
        ("Aplikasi Android", "React Native + Panel Admin<br>dan ekosistem QRIS/WA"),
        ("Pembaca di Reader", "ketik kata/kalimat → sorotan<br>kuning &amp; lompat halaman"),
    ]
    xs = [30, 310, 590, 870]
    ids = []
    for i, (head, detail) in enumerate(labels):
        cid = d.box(xs[i], 90, 220, 120,
                    f"<b>{head}</b><br><font style='font-size:12px'>{detail}</font>",
                    fill=fill, stroke=stroke, size=16, color=txt)
        ids.append(cid)
    for i in range(3):
        d.edge(ids[i], ids[i + 1], "", color=stroke, width=2.5,
               exit=(1, 0.5), entry=(0, 0.5), routing="none")
    return d


# =====================================================================
# 9. Sequence diagram pencarian
# =====================================================================
def diagram_sequence():
    d = Diagram("Sequence Diagram", height=900)
    d.title("Sequence Diagram Proses Pencarian Teks",
            "Notasi UML 2: lifeline object : Class, activation bar, alt/opt fragment, dan pesan balik")

    x1 = d.lifeline(70, "p : Pembaca", bottom=820)
    x2 = d.lifeline(320, "app : AplikasiMobile", 180, bottom=820)
    x3 = d.lifeline(620, "api : BookController", 180, bottom=820)
    x4 = d.lifeline(900, "db : Supabase", 160, bottom=820)

    # combined fragment alt
    d.box(48, 176, 1044, 286, "", fill="none", stroke=BLUE, rounded=0)
    d.box(48, 176, 300, 26, "alt [buku terbuka]", fill=BLUE_SOFT, stroke=BLUE,
          rounded=0, size=11, align="left", bold=True)
    d.box(48, 330, 260, 24, "else [buku terkunci]", fill=RED_SOFT, stroke=RED,
          rounded=0, size=11, align="left", bold=True)
    d.box(x3 - 9, 232, 18, 160, "", fill=TEAL_SOFT, stroke=TEAL, shape="rounded=0")
    d.box(x4 - 9, 288, 18, 76, "", fill=AMBER_SOFT, stroke=AMBER, shape="rounded=0")

    d.message(x1, x2, 218, "pilihBuku(bookId)")
    d.message(x2, x3, 270, "getBuku(bookId)")
    d.message(x3, x4, 316, "SELECT books, book_index")
    d.message(x4, x3, 366, "buku, indeks", ret=True)
    d.message(x3, x2, 406, "200 OK (buku, indeks)", ret=True)
    d.message(x2, x1, 424, "mintaOtentikasi()", ret=True)
    d.message(x2, x1, 452, "tampilkanPembaca()", ret=True)

    # combined fragment opt
    d.box(48, 552, 1044, 240, "", fill="none", stroke=TEAL, rounded=0)
    d.box(48, 552, 340, 26, "opt [kata kunci ditemukan]", fill=TEAL_SOFT,
          stroke=TEAL, rounded=0, size=11, align="left", bold=True)
    d.box(x2 - 9, 604, 18, 116, "", fill=BLUE_SOFT, stroke=BLUE, shape="rounded=0")

    d.message(x1, x2, 596, "cari(kataKunci)")
    d.message(x2, x2, 646, "cocokkan(kataKunci, indeks)",
              points=[(x2 + 80, 646), (x2 + 80, 674)])
    d.message(x2, x1, 696, "daftarHasil + nomorHalaman", ret=True)
    d.message(x1, x2, 742, "pilihHasil(hasil)")
    d.message(x2, x1, 782, "tampilkanHalaman(nomor)", ret=True)

    d.note(48, 826, 1044, 36,
           "Panah penuh = pemanggilan sinkron; panah putus-putus = pesan balik; "
           "garis putus-putus tegak = lifeline; persegi sempit = activation bar.",
           size=10, align="center")
    return d


def build_thesis_pngs():
    """Render semua gambar PNG skripsi di folder thesis/ tanpa menimpa Mobile-app-ebook.drawio."""
    import shutil
    import subprocess
    import tempfile

    drawio_exe = r"C:\Program Files\draw.io\draw.io.exe"
    chrome_exe = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    master_drawio = os.path.join(
        os.path.dirname(os.path.dirname(HERE)), "diagrams", "Mobile-app-ebook.drawio"
    )

    tmp_dir = tempfile.mkdtemp(prefix="wahidiyah_thesis_figs_")
    conceptual = [
        ("fig_arsitektur_reactnative.png", diagram_arsitektur()),
        ("fig_kerangka_konseptual.png", diagram_kerangka()),
        ("fig_metodologi_7_tahap.png", diagram_metodologi()),
        ("gambaran_umum_penelitian.png", diagram_overview()),
    ]
    for png_name, diag in conceptual:
        dio_path = os.path.join(tmp_dir, png_name.replace(".png", ".drawio"))
        out_png = os.path.join(HERE, png_name)
        with open(dio_path, "w", encoding="utf-8") as f:
            f.write(diag.xml())
        subprocess.run(
            [drawio_exe, "-x", "-f", "png", "--scale", "2", "-b", "24", "-o", out_png, dio_path],
            check=True, capture_output=True
        )
        print("render", png_name)

    # 4 diagram UML/ERD diambil langsung dari Mobile-app-ebook.drawio agar sinkron 100%
    if os.path.exists(master_drawio):
        page_map = [
            (1, "fig_use_case.png"),
            (2, "fig_activity_pencarian.png"),
            (3, "fig_activity_pengindeksan.png"),
            (4, "fig_sequence_pencarian.png"),
            (7, "fig_erd.png"),
        ]
        for idx, png_name in page_map:
            out_png = os.path.join(HERE, png_name)
            subprocess.run(
                [drawio_exe, "-x", "-f", "png", "--scale", "2", "-b", "24",
                 "--page-index", str(idx), "-o", out_png, master_drawio],
                check=True, capture_output=True
            )
            print("export", png_name, f"(page {idx} Mobile-app-ebook.drawio)")

    # Render arsitektur_mobile_ebook.svg -> arsitektur_mobile_ebook.png lewat Chrome headless
    svg_path = os.path.join(HERE, "arsitektur_mobile_ebook.svg")
    if os.path.exists(svg_path) and os.path.exists(chrome_exe):
        from PIL import Image, ImageChops
        shot = os.path.join(tmp_dir, "ars_shot.png")
        html_path = os.path.join(tmp_dir, "ars.html")
        svg_src = open(svg_path, encoding="utf-8").read()
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(f"<!DOCTYPE html><html><body style='margin:0;background:#fff;'>{svg_src}</body></html>")
        subprocess.run(
            [chrome_exe, "--headless=new", "--disable-gpu", "--hide-scrollbars",
             "--force-device-scale-factor=2", "--window-size=1400,900",
             f"--screenshot={shot}", "file:///" + html_path.replace("\\", "/")],
            check=True, capture_output=True, timeout=60
        )
        im = Image.open(shot).convert("RGB")
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bbox = ImageChops.difference(im, bg).getbbox()
        if bbox:
            pad = 24
            bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad),
                    min(im.size[0], bbox[2] + pad), min(im.size[1], bbox[3] + pad))
            im = im.crop(bbox)
        out_ars = os.path.join(HERE, "arsitektur_mobile_ebook.png")
        im.save(out_ars, "PNG", dpi=(200, 200))
        print("render arsitektur_mobile_ebook.png")

    shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    build_thesis_pngs()
