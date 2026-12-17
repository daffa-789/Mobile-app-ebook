# -*- coding: utf-8 -*-
from docx import Document
p_ = r'E:\Wahidiyah Book Mobile app\project-resources\documents\thesis\_source\Doc1_BAB1_Zotero_BASE.docx'
doc = Document(p_)
par = doc.paragraphs[317]
assert par.text.strip() == '4. Pengujian Black Box', par.text
for r in par.runs:
    if '4. Pengujian Black Box' in r.text:
        r.text = r.text.replace('4. Pengujian Black Box', '5. Pengujian Black Box')
        break
else:
    raise SystemExit('run tidak memuat teks')
doc.save(p_)
print('OK  subbab BAB III item 5 diperbaiki:', doc.paragraphs[317].text)