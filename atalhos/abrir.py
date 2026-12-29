#!/usr/bin/env python3
"""Abre um programa pelo nome num comando só (procura na Área de Trabalho e no Menu Iniciar).

Uso: python atalhos/abrir.py steam        (--simular só mostra o que abriria)
--exato: só abre se o nome bater com o começo de um atalho (usado sem o Claude no meio)
"""
import os
import sys
import unicodedata
from pathlib import Path


def limpo(t):
    t = unicodedata.normalize("NFD", t.lower())
    return "".join(c for c in t if c.isalnum())


exato = "--exato" in sys.argv
if exato:
    sys.argv.remove("--exato")
nome = limpo(" ".join(a for a in sys.argv[1:] if a != "--simular"))
if not nome:
    sys.exit(__doc__)
# programas do Windows e da loja, que não têm atalho no Menu Iniciar
DIRETOS = {"blocodenotas": "notepad", "notepad": "notepad", "calculadora": "calc", "explorador": "explorer",
           "spotify": "spotify:", "whatsapp": "whatsapp:", "configuracoes": "ms-settings:", "google": "https://www.google.com",
           "youtube": "https://www.youtube.com",
           "jusia": "https://ia.jusbrasil.com.br/", "jusbrasil": "https://www.jusbrasil.com.br/"}
if nome in DIRETOS:
    if "--simular" not in sys.argv:
        os.startfile(DIRETOS[nome])
    print(f"Abri {' '.join(a for a in sys.argv[1:] if a != '--simular')}.")
    sys.exit()

menu = r"Microsoft\Windows\Start Menu"
pastas = [Path.home() / "Desktop", Path(os.environ.get("PUBLIC", "")) / "Desktop",
          Path(os.environ.get("APPDATA", "")) / menu, Path(os.environ.get("PROGRAMDATA", "")) / menu]
atalhos = [f for p in pastas if p.is_dir() for f in p.rglob("*")
           if f.suffix.lower() in (".lnk", ".url") and not any(x in limpo(f.stem) for x in ("uninstall", "desinstalar"))]
achados = ([f for f in atalhos if limpo(f.stem) == nome] or [f for f in atalhos if limpo(f.stem).startswith(nome)]
           or [f for f in atalhos if not exato and nome in limpo(f.stem)])
if exato and len(nome) < 3:
    achados = [f for f in achados if limpo(f.stem) == nome]
if not achados:
    sys.exit(f"Não achei atalho com o nome '{' '.join(a for a in sys.argv[1:] if a != '--simular')}'.")
alvo = min(achados, key=lambda f: len(f.stem))
if "--simular" not in sys.argv:
    os.startfile(alvo)
print(f"Abri {alvo.stem}.")
