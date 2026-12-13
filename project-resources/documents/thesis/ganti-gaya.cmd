@echo off
REM ============================================================
REM  Ganti gaya daftar pustaka naskah Wahidiyah Book
REM  ganti-gaya.cmd                 -> tampilkan gaya tersedia
REM  ganti-gaya.cmd ieee.csl        -> terapkan gaya (naskah + PDF + daftar isi)
REM  ganti-gaya.cmd puebi --force   -> kembalikan ke teks statis PUEBI
REM                                  (kalau dokumen berisi field Zotero hidup)
REM ============================================================
cd /d "%~dp0"
if "%~1"=="" (
  echo.
  python build_daftar_pustaka_zotero.py --list-styles
  echo.
  echo Contoh: ganti-gaya.cmd ieee.csl
) else (
  python build_daftar_pustaka_zotero.py --style %1 %2 %3
)
