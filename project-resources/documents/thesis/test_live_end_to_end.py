# -*- coding: utf-8 -*-
"""Uji end-to-end: file LIVE -> Zotero sungguhan (protokol integrasi HTTP).

Meniru apa yang dilakukan WordCraft saat tombol Refresh ditekan:
  1. baca field Zotero dari DOCX (kode + teks hasil field)
  2. kirim perintah refresh ke Zotero lewat /connector/document/execCommand
  3. jawab permintaan Zotero (getFields/getCode/getText/setText/setCode)
  4. tangkap teks sitasi dan bibliografi hasil render Zotero.

Catatan: Zotero menyimpan kode field Word sebagai
  ADDIN ZOTERO_ITEM CSL_CITATION {json}
  ADDIN ZOTERO_BIBL {json} CSL_BIBLIOGRAPHY
Saat dikirim ke Zotero, awalan ADDIN ZOTERO_ dibuang, sama seperti
plugin Zotero untuk Word.
"""
import json, os, random, re, string, sys, urllib.request, zipfile
from lxml import etree

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
API = "http://127.0.0.1:23119"
BASE = r"E:\Wahidiyah Book Mobile app\project-resources\documents\thesis"
DOCX = sys.argv[2] if len(sys.argv) > 2 else BASE + "\\Doc1_BAB1_Zotero_LIVE.docx"
STYLE = sys.argv[1] if len(sys.argv) > 1 else "http://www.zotero.org/styles/institut-pertanian-bogor"


def read_fields(path):
    """Baca field Zotero dari DOCX: kode + teks hasil field."""
    z = zipfile.ZipFile(path)
    doc = etree.fromstring(z.read("word/document.xml"))
    fields = []
    cur = None          # field yang sedang dibangun
    sep = False         # sudah lewat fldChar separate
    for p in doc.iter(W + "p"):
        for el in p.iter(W + "r"):
            fc = el.find(W + "fldChar")
            it = el.find(W + "instrText")
            if fc is not None:
                kind = fc.get(W + "fldCharType")
                if kind == "begin":
                    cur = {"code": "", "text": ""}
                    sep = False
                elif kind == "separate":
                    sep = True
                elif kind == "end":
                    if cur is not None:
                        raw = cur["code"].strip()
                        if "ZOTERO_" in raw:
                            if raw.startswith("ADDIN ZOTERO_"):
                                raw = raw[len("ADDIN ZOTERO_"):]
                            fields.append({"id": len(fields) + 1, "code": raw,
                                           "text": cur["text"], "noteIndex": 0,
                                           "adjacent": False})
                    cur = None
                    sep = False
                continue
            if it is not None and cur is not None and not sep:
                cur["code"] += it.text or ""
                continue
            if cur is not None and sep:
                cur["text"] += "".join(t.text or "" for t in el.findall(W + "t"))
    return fields


def post(path, payload):
    req = urllib.request.Request(API + path, data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=180) as resp:
        raw = resp.read().decode("utf-8")
    try:
        return json.loads(raw) if raw.strip() else {}
    except Exception:
        return {"_raw": raw}


def main():
    fields = read_fields(DOCX)
    print("field Zotero terbaca dari DOCX: %d" % len(fields))
    if not fields:
        print("GAGAL: tidak ada field")
        return 1
    doc_data = ("<data data-version=\"3\" zotero-version=\"10.0.10\">"
                "<session id=\"%s\"/>" % "".join(random.choice(string.ascii_letters) for _ in range(8))
                + "<style id=\"%s\" locale=\"en-US\" hasBibliography=\"1\" " % STYLE +
                "bibliographyStyleHasBeenSet=\"0\"/>"
                "<prefs><pref name=\"automaticJournalAbbreviations\" value=\"true\"/>"
                + "</prefs></data>")
    log = {"text": [], "code": [], "alerts": [], "n": 0}

    def handle(cmd, args):
        if cmd == "Application.getActiveDocument":
            return {"documentID": "probe", "outputFormat": "html",
                    "supportedNotes": ["footnotes"], "supportsImportExport": False,
                    "supportsTextInsertion": False, "supportsCitationMerging": False,
                    "processorName": "WordCraft"}
        if cmd == "Document.getDocumentData":
            return doc_data
        if cmd == "Document.setDocumentData":
            return {}
        if cmd == "Document.getFields":
            log["n"] = len(fields)
            return fields
        if cmd == "Field.getCode":
            return fields[args[1] - 1]["code"]
        if cmd == "Field.getText":
            return fields[args[1] - 1]["text"]
        if cmd == "Field.setCode":
            log["code"].append(args[2])
            fields[args[1] - 1]["code"] = args[2]
            return {}
        if cmd == "Field.setText":
            log["text"].append(args[2])
            fields[args[1] - 1]["text"] = args[2]
            return {}
        if cmd == "Field.getNoteIndex":
            return 0
        if cmd == "Field.isAdjacentToNextField":
            return False
        if cmd in ("Field.select", "Field.removeCode", "Document.setBibliographyStyle",
                "Document.activate", "Document.cleanup", "Document.canInsertField"):
            return {}
        if cmd == "Document.displayAlert":
            log["alerts"].append(str(args[1] if len(args) > 1 else args)[:200])
            return 0
        return {}

    r = post("/connector/document/execCommand", {"command": "refresh", "docId": "probe"})
    steps = 0
    while isinstance(r, dict) and "command" in r and steps < 400:
        steps += 1
        cmd = r["command"]
        args = r.get("arguments", [])
        if cmd == "Document.complete":
            break
        r = post("/connector/document/respond", handle(cmd, args))
    print("langkah protokol:", steps)
    print("Zotero meminta field:", log["n"])
    print("field di-render ulang:", len(log["text"]))
    print("alert (sitasi dimodifikasi manual):", len(log["alerts"]))
    if log["alerts"]:
        print("   contoh:", log["alerts"][0][:180])
    print()
    print("=== 8 sitasi hasil render Zotero ===")
    n = 0
    for t in log["text"]:
        s = re.sub(r"<[^>]+>", "", t).strip()
        if s and n < 8:
            print("   ", repr(s[:120]))
            n += 1
    print()
    print("=== bibliografi hasil render Zotero ===")
    for t in log["text"]:
        s = re.sub(r"<[^>]+>", " ", t).strip()
        if "csl-bib-body" in t or len(s) > 400:
            print("   ", repr(s[:1500]))
            break
    return 0


if __name__ == "__main__":
    sys.exit(main())