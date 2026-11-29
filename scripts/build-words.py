#!/usr/bin/env python3
"""Pravi vendor/words-sr.txt za igru „Najduža reč“ iz Hunspell rečnika (dictionary-sr-latn).

Zadržava samo reči malim slovima (bez imena), samo slova srpske latinice, 2–15 slova.
  python3 scripts/build-words.py putanja/do/index.dic
"""
import re
import sys

src = sys.argv[1]
ok = re.compile(r'^[abcčćdđefghijklmnoprsštuvzž]{2,15}$')
words = set()
with open(src, encoding='utf-8') as f:
    next(f)  # prva linija je broj reči
    for line in f:
        w = line.strip().split('/')[0]
        if ok.match(w):
            words.add(w)
out = 'vendor/words-sr.txt'
with open(out, 'w', encoding='utf-8') as f:
    f.write('\n'.join(sorted(words)) + '\n')
print(f'{len(words)} reči → {out}')

# Engleski (vendor/words-en.txt) pravi se iz npm paketa word-list (MIT):
#   npm pack word-list && tar -xzf word-list-*.tgz
#   grep -x "[a-z]\{2,15\}" package/words.txt | sort -u > vendor/words-en.txt
