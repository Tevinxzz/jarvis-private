#!/usr/bin/env python3
"""Abre um jogo instalado pelo nome falado. Com --modo, liga o modo jogo antes.

Uso:  python atalhos/jogo.py gta --modo
      python atalhos/jogo.py valorant --simular
      python atalhos/jogo.py listar
Saída 3 = não é um jogo conhecido (não abre nada).
"""
import os
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

AQUI = Path(__file__).resolve().parent

# como se fala -> nome do atalho. Jogo sem atalho "steam://" ou da Epic precisa estar aqui pra ser achado.
APELIDOS = {
    "gta": "grandtheftautov", "gtav": "grandtheftautov", "gta5": "grandtheftautov", "gtacinco": "grandtheftautov",
    "valorante": "valorant", "vava": "valorant", "roblox": "robloxplayer", "fortinite": "fortnite",
    "maple": "maplestory", "ghostrecon": "ghostreconbreakpoint", "farcry": "farcry3", "watchdogs": "watchdogs2",
    "godofwar": "godofwar", "aimlab": "aimlabs",
}
# jogos que abrem por atalho comum (.lnk)
JOGOS_LNK = ("valorant", "robloxplayer", "maplestory")
NAO_SAO_JOGOS = ("losslessscaling", "mapeditor")


def limpo(t):
    t = unicodedata.normalize("NFD", t.lower())
    return "".join(c for c in t if c.isascii() and c.isalnum())


def jogos():
    """{nome limpo: (atalho, é da Steam)} a partir da Área de Trabalho e do Menu Iniciar."""
    menu = r"Microsoft\Windows\Start Menu"
    pastas = [Path.home() / "Desktop", Path(os.environ.get("PUBLIC", "")) / "Desktop",
              Path(os.environ.get("APPDATA", "")) / menu, Path(os.environ.get("PROGRAMDATA", "")) / menu]
    achados = {}
    for pasta in filter(Path.is_dir, pastas):
        for f in pasta.rglob("*"):
            nome, tipo = limpo(f.stem), f.suffix.lower()
            if any(x in nome for x in NAO_SAO_JOGOS):
                continue
            if tipo == ".url":
                texto = f.read_text(encoding="utf-8", errors="ignore")
                if re.search(r"^URL=(steam://rungameid|com\.epicgames\.launcher://apps|uplay://|origin2?://)", texto, re.M):
                    achados.setdefault(nome, (f, "steam://" in texto))
            elif tipo == ".lnk" and any(nome.startswith(j) for j in JOGOS_LNK):
                achados.setdefault(nome, (f, False))
    return achados


def achar(falado):
    nome = limpo(falado)
    nome = APELIDOS.get(nome, nome)
    if len(nome) < 3:
        return None
    todos = jogos()
    candidatos = [n for n in todos if n == nome] or [n for n in todos if n.startswith(nome)]
    return todos[min(candidatos, key=len)] if candidatos else None


def main(args):
    simular, modo = "--simular" in args, "--modo" in args
    falado = " ".join(a for a in args if not a.startswith("--"))
    if falado == "listar":
        print("\n".join(sorted(f.stem for f, _ in jogos().values())))
        return 0
    jogo = achar(falado)
    if not jogo:
        print(f"Não achei um jogo chamado '{falado}'.")
        return 3
    atalho, da_steam = jogo
    if modo:
        extra = (["--manter-steam"] if da_steam else []) + (["--simular"] if simular else [])
        try:
            subprocess.run([sys.executable, str(AQUI / "modo_jogo.py"), *extra], capture_output=True, timeout=30)
        except subprocess.TimeoutExpired:
            pass  # a limpeza demorou: abre o jogo assim mesmo
    if not simular:
        os.startfile(atalho)
    nome = re.sub(r"[®™]|\s*\(.*?\)", "", atalho.stem).strip()
    print(f"Modo jogo ligado. Abrindo {nome}." if modo else f"Abrindo {nome}.")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
