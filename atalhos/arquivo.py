"""Abre um arquivo pelo nome (imagem, documento, vídeo, música), na Área de Trabalho, Imagens, Downloads ou Documentos.

    python atalhos/arquivo.py "tubarão"
    python atalhos/arquivo.py --ultimo --em firefox      (a última imagem criada, no navegador)

Só abre tipos que não executam nada.
"""
import os
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

TIPOS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg", ".pdf", ".txt", ".md", ".docx", ".xlsx", ".pptx", ".csv",
         ".mp4", ".mkv", ".mov", ".mp3", ".wav"}
NAVEGADORES = {"firefox": r"Mozilla Firefox\firefox.exe", "chrome": r"Google\Chrome\Application\chrome.exe",
               "edge": r"Microsoft\Edge\Application\msedge.exe"}


def limpo(t):
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if c.isalnum())


def listar(pasta, fundo=3):
    try:
        itens = list(os.scandir(pasta))
    except OSError:
        return
    for i in itens:
        if i.name.startswith((".", "$")):
            continue
        if i.is_dir(follow_symlinks=False):
            if fundo:
                yield from listar(i.path, fundo - 1)
        elif Path(i.name).suffix.lower() in TIPOS:
            yield Path(i.path)


def navegador(nome):
    for base in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
        caminho = Path(os.environ.get(base, "")) / NAVEGADORES[nome]
        if caminho.is_file():
            return str(caminho)
    return shutil.which(nome)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    args = sys.argv[1:]
    em = ""
    if "--em" in args:
        i = args.index("--em")
        em, args = args[i + 1].lower(), args[:i] + args[i + 2:]
    casa = Path.home()
    if "--ultimo" in args:
        achados = list(listar(casa / "Pictures" / "JARVIS"))
    else:
        pedido = limpo(" ".join(args))
        if len(pedido) < 2:
            sys.exit("Não abri nada: diga o nome do arquivo.")
        pastas = [casa / p for p in ("Desktop", "Pictures", "Downloads", "Documents", "OneDrive/Desktop", "OneDrive/Imagens")]
        todos = [f for p in pastas for f in listar(p)]
        achados = [f for f in todos if pedido in (limpo(f.stem), limpo(f.name))] or [f for f in todos if pedido in limpo(f.name)]
    if not achados:
        sys.exit("Não abri nada: não achei esse arquivo.")
    alvo = max(achados, key=lambda f: f.stat().st_mtime)
    if em in NAVEGADORES:
        programa = navegador(em)
        if not programa:
            sys.exit(f"Não abri: não achei o {em} neste computador.")
        subprocess.Popen([programa, alvo.as_uri()])
    else:
        os.startfile(alvo)
    print(f"Abri {alvo.name}.")


if __name__ == "__main__":
    main()
