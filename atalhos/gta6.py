#!/usr/bin/env python3
"""Comando "jogar GTA 6": modo jogo, Spotify tocando, abre o jogo direto
pelo vodka.exe (comando e ajustes salvos em gta6-comando.json, sem o launcher).
O Chrome não é fechado porque a janela do JARVIS é o Chrome.
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

AQUI = Path(__file__).resolve().parent
COMANDO = json.loads((AQUI / "gta6-comando.json").read_text(encoding="utf-8"))


def rodar(*args):
    return subprocess.run([sys.executable, str(AQUI / args[0]), *args[1:]], capture_output=True, text=True,
                          encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8"})


def aberto():
    return "vodka.exe" in subprocess.run(["tasklist", "/FI", "IMAGENAME eq vodka.exe", "/NH"],
                                         capture_output=True, text=True, errors="replace").stdout


if aberto():
    print("Senhor, o GTA 6 já está aberto.")
    sys.exit(0)

rodar("modo_jogo.py")  # também fecha o Spotify, então o playpause abaixo sempre dá play
rodar("abrir.py", "spotify")
time.sleep(7)
rodar("controle.py", "focar", "Spotify")
rodar("controle.py", "tecla", "playpause")

# Linha de comando pronta (string): o Windows entrega ao vodka.exe exatamente como o launcher fazia.
jogo = subprocess.Popen(COMANDO["linha"], cwd=COMANDO["cwd"], env={**os.environ, **COMANDO["env"]},
                        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                        creationflags=subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP)
time.sleep(8)

if jogo.poll() is not None:
    print("Senhor, preparei o PC, mas o jogo fechou logo ao abrir.")
    sys.exit(1)
print("GTA 6 iniciando, Senhor.")
