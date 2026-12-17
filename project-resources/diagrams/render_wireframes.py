# -*- coding: utf-8 -*-
"""Export proposal screens from the project's detailed FigCraft designs."""
import os
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIGCRAFT_DIR = HERE.parent / "figcraft"
APP_MASTER = FIGCRAFT_DIR / "Design APP.figcraft"
WORKFLOW_MASTER = FIGCRAFT_DIR / "Skripsi Project Workflow.figcraft"
OUTDIR = HERE.parent / "documents" / "thesis" / "wireframes"
FIGCRAFT = Path(os.environ.get("FIGCRAFT_CLI", r"E:\ArtCraft\FigCraft\figcraft-cli.exe"))

# Source screens are the detailed project designs, not the earlier generic
# low-fidelity drafts. Workflow pages supply the cross-screen overview and the
# book-upload dialog. Search remains a project-code-based proposal screen.
TARGETS = [
    (WORKFLOW_MASTER, "05 · Flow Utama", "PAGE 05 · FLOW UTAMA", "wf-mobile.png"),
    (APP_MASTER, "Web - Landing Page", "Landing Page Desktop (1440×2078)", "wf-landing.png"),
    (APP_MASTER, "Web - Admin Dashboard", "Admin Dashboard (1440×960)", "wf-admin-dashboard.png"),
    (APP_MASTER, "Web - Admin Dashboard", "Admin Manajemen Buku (1440×960)", "wf-admin-buku.png"),
    (APP_MASTER, "Web - Admin Dashboard", "Admin Manajemen Pengguna (1440×960)", "wf-admin-pengguna.png"),
    (APP_MASTER, "Web - Admin Dashboard", "Admin Agenda & Kegiatan (1440×1180)", "wf-admin-agenda.png"),
    (APP_MASTER, "Web - Admin Dashboard", "Admin Log & Transaksi (1440×960)", "wf-admin-log.png"),
    (WORKFLOW_MASTER, "08 · Admin Desktop", "modal tambah buku", "wf-admin-unggah.png"),
    (APP_MASTER, "Mobile - Aplikasi", "Beranda", "wf-m-beranda.png"),
    (APP_MASTER, "Aplikasi · Pencarian", None, "wf-m-cari.png"),
    (APP_MASTER, "Mobile - Aplikasi", "Reader notice pratinjau PDF", "wf-m-pdf.png"),
    (APP_MASTER, "Mobile - Aplikasi", "Reader teks | CONTOH DATA LOKAL", "wf-m-teks.png"),
    (APP_MASTER, "Mobile - Aplikasi", "Kalender Agenda", "wf-m-kalender.png"),
    (APP_MASTER, "Mobile - Aplikasi", "Pro non-aktif", "wf-m-pro.png"),
    (APP_MASTER, "Mobile - Aplikasi", "Profil", "wf-m-profil.png"),
    (APP_MASTER, "Mobile - Aplikasi", "Login", "wf-m-masuk.png"),
]

for master in (APP_MASTER, WORKFLOW_MASTER):
    if not master.is_file():
        raise SystemExit(f"Berkas FigCraft tidak ditemukan: {master}")
if not FIGCRAFT.is_file():
    raise SystemExit(f"FigCraft CLI tidak ditemukan: {FIGCRAFT}; atur variabel FIGCRAFT_CLI")

OUTDIR.mkdir(parents=True, exist_ok=True)
for master, page, node, filename in TARGETS:
    output = OUTDIR / filename
    if node:
        command = [str(FIGCRAFT), "export", "--page", page, "--node", node,
                   "--scale", "2", "--out", str(output), str(master)]
    else:
        command = [str(FIGCRAFT), "render", "--page", page, "--scale", "2",
                   "--out", str(output), str(master)]
    subprocess.run(command, check=True)
    if not output.is_file() or output.stat().st_size == 0:
        raise SystemExit(f"Hasil render tidak valid: {output}")
    print(f"{page} / {node or 'halaman'} -> {output.name} ({output.stat().st_size} byte)")
