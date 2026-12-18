# -*- coding: utf-8 -*-
"""Export proposal screens from the project's detailed FigCraft designs."""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
FIGCRAFT_DIR = HERE.parent / "figcraft"
MASTER = FIGCRAFT_DIR / "Skripsi Project Workflow.figcraft"
OUTDIR = HERE.parent / "documents" / "thesis" / "wireframes"
FIGCRAFT = Path(os.environ.get("FIGCRAFT_CLI", r"E:\ArtCraft\FigCraft\figcraft-cli.exe"))

# Source screens are the detailed project designs (the single master file).
# The obsolete workflow pages (00-09) have been removed; Gambar 3.7 is composed
# from the current Beranda -> Kalender Agenda -> Reader PDF frames, and
# Gambar 3.21 uses the current Admin Tambah Buku dialog frame.
TARGETS = [
    (MASTER, "Web - Landing Page", "Landing Page Desktop (1440×3353)", "wf-landing.png"),
    (MASTER, "Web - Admin Dashboard", "Admin Dashboard (1440×1000)", "wf-admin-dashboard.png"),
    (MASTER, "Web - Admin Dashboard", "Admin Manajemen Buku (1440×1000)", "wf-admin-buku.png"),
    (MASTER, "Web - Admin Dashboard", "Admin Manajemen Pengguna (1440×1000)", "wf-admin-pengguna.png"),
    (MASTER, "Web - Admin Dashboard", "Admin Agenda & Kegiatan (1440×1000)", "wf-admin-agenda.png"),
    (MASTER, "Web - Admin Dashboard", "Admin Log & Transaksi (1440×1000)", "wf-admin-log.png"),
    (MASTER, "Web - Admin Dashboard", "Admin Tambah Buku (1440×1000)", "wf-admin-unggah.png"),
    (MASTER, "Mobile - Aplikasi", "Beranda", "wf-m-beranda.png"),
    (MASTER, "Mobile - Aplikasi", 'Reader + BookSearchPanel hasil "Mujahadah"', "wf-m-cari.png"),
    (MASTER, "Mobile - Aplikasi", "Reader PDF cover (sorotan Mujahadah)", "wf-m-pdf.png"),
    (MASTER, "Mobile - Aplikasi", "Reader teks | CONTOH DATA LOKAL", "wf-m-teks.png"),
    (MASTER, "Mobile - Aplikasi", "Kalender Agenda", "wf-m-kalender.png"),
    (MASTER, "Mobile - Aplikasi", "Pro non-aktif", "wf-m-pro.png"),
    (MASTER, "Mobile - Aplikasi", "Profil", "wf-m-profil.png"),
    (MASTER, "Mobile - Aplikasi", "Login", "wf-m-masuk.png"),
]

FLOW_FRAMES = [
    ("Mobile - Aplikasi", "Beranda"),
    ("Mobile - Aplikasi", "Kalender Agenda"),
    ("Mobile - Aplikasi", "Reader PDF halaman 3/20"),
]


def compose_flow(out_path):
    """Gambar 3.7 - rangkaian alur utama: Beranda -> Kalender -> Reader PDF."""
    tmp = Path(tempfile.mkdtemp(prefix="wf_flow_"))
    try:
        paths = []
        for i, (page, node) in enumerate(FLOW_FRAMES):
            p = tmp / f"{i}.png"
            subprocess.run(
                [str(FIGCRAFT), "export", "--page", page, "--node", node,
                 "--scale", "2", "--out", str(p), str(MASTER)],
                check=True, stdout=subprocess.DEVNULL,
            )
            paths.append(p)
        imgs = [Image.open(p).convert("RGB") for p in paths]
        w, h = imgs[0].size
        margin, gap = 60, 110
        width = margin * 2 + w * len(imgs) + gap * (len(imgs) - 1)
        height = margin * 2 + h
        canvas = Image.new("RGB", (width, height), "#EFEAE2")
        draw = ImageDraw.Draw(canvas)
        try:
            arrow_font = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 54)
        except OSError:
            arrow_font = ImageFont.load_default()
        for i, im in enumerate(imgs):
            x = margin + i * (w + gap)
            canvas.paste(im, (x, margin))
            draw.rectangle([x - 1, margin - 1, x + w, margin + h], outline="#D2C2A8", width=1)
            if i < len(imgs) - 1:
                ax = x + w + gap // 2
                draw.text((ax, height // 2), "→", fill="#14523A", font=arrow_font, anchor="mm")
        canvas.save(out_path, optimize=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if not MASTER.is_file():
    raise SystemExit(f"Berkas FigCraft tidak ditemukan: {MASTER}")
if not FIGCRAFT.is_file():
    raise SystemExit(f"FigCraft CLI tidak ditemukan: {FIGCRAFT}; atur variabel FIGCRAFT_CLI")

OUTDIR.mkdir(parents=True, exist_ok=True)
for master, page, node, filename in TARGETS:
    output = OUTDIR / filename
    command = [str(FIGCRAFT), "export", "--page", page, "--node", node,
               "--scale", "2", "--out", str(output), str(master)]
    subprocess.run(command, check=True, stdout=subprocess.DEVNULL)
    if not output.is_file() or output.stat().st_size == 0:
        raise SystemExit(f"Hasil render tidak valid: {output}")
    print(f"{page} / {node} -> {output.name} ({output.stat().st_size} byte)")

compose_flow(OUTDIR / "wf-mobile.png")
print(f"Mobile - Aplikasi / Beranda -> Kalender Agenda -> Reader PDF -> wf-mobile.png ({(OUTDIR / 'wf-mobile.png').stat().st_size} byte)")
