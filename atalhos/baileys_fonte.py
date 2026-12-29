"""Avisos do WhatsApp pelo Baileys (.baileys/zap.mjs ouvir), ligado e vigiado pelo vigia.py.

Enquanto está conectado, o vigia descarta os avisos do WhatsApp Web; se cair, eles voltam sozinhos.
"""
import json
import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ZAP = RAIZ / ".baileys" / "zap.mjs"
DADOS = RAIZ / ".estado" / "baileys"
ESPERAS = (60, 600, 1800)  # depois de uma queda, tenta de novo sem insistir; depois disso, desiste


class Baileys:
    def __init__(self):
        self.proc = None
        self.conectado = False
        self.ocupado = False  # já havia um "ouvir" aberto à mão
        self.quedas = 0
        self.proxima = 0.0
        self.visto = int(time.time() * 1000)

    def disponivel(self):
        return ZAP.is_file() and (DADOS / "sessao" / "creds.json").is_file() and shutil.which("node")

    def _ler_saida(self, proc):
        for linha in proc.stdout:
            if linha.startswith("Ouvindo"):
                self.conectado = True
            elif "conector aberto" in linha:
                self.ocupado = True
            print(f"baileys: {linha.strip()}", file=sys.stderr, flush=True)

    def cuidar(self):
        """Liga o conector quando der; chamado a cada volta do vigia."""
        if self.proc and self.proc.poll() is None:
            return
        if self.proc:  # acabou de cair
            self.proc, self.conectado = None, False
            if self.ocupado:
                self.ocupado, self.proxima = False, time.time() + 30
            elif self.quedas < len(ESPERAS):
                self.proxima = time.time() + ESPERAS[self.quedas]
                self.quedas += 1
            else:
                self.proxima = float("inf")
        if time.time() < self.proxima or not self.disponivel():
            return
        self.proc = subprocess.Popen(
            [shutil.which("node"), str(ZAP), "ouvir"], cwd=str(ZAP.parent), env={**os.environ, "ZAP_PAI": "1"},
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            text=True, encoding="utf-8", errors="replace", creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        threading.Thread(target=self._ler_saida, args=(self.proc,), daemon=True).start()

    def novas(self):
        """[(onde, quem, texto)] do que chegou desde a última chamada."""
        try:
            itens = json.loads((DADOS / "msgs.json").read_text(encoding="utf-8"))
        except (FileNotFoundError, ValueError):
            return []
        frescas = [i for i in itens if i["quando"] > self.visto]
        if frescas:
            self.visto = max(i["quando"] for i in frescas)
        return [("WhatsApp", i["nome"], i["texto"]) for i in frescas]
