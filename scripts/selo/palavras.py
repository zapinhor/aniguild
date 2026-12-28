#!/usr/bin/env python3
"""Palavras com maiúscula que o próprio jogo escreve. Se uma vila tiver só uma dessas palavras como nome ("Folha"), o selo não entra nos textos corridos, para não aparecer no lugar errado."""
import json, re
d = json.load(open("public/i18n/en.json")); w = set()
for k, v in d.items():
    for t in (k, v):
        for m in re.finditer(r"(?<![\wÀ-ÿ])[A-ZÀ-Ý][\wÀ-ÿ'-]{2,23}(?![\wÀ-ÿ])", t): w.add(m.group(0))
json.dump(sorted(w), open("public/i18n/palavras.json", "w"), ensure_ascii=False, separators=(",", ":")); print(len(w))
