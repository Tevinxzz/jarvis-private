#!/usr/bin/env python3
"""Desliga o PC depois de 30 segundos. Roda sem "confirma" (pedido do dono).

Uso:  python atalhos/desligar.py            desliga em 30 s
      python atalhos/desligar.py cancelar   cancela
      --simular mostra o que faria, sem fazer
"""
import subprocess
import sys

cancelar = "cancelar" in sys.argv[1:]
comando = ["shutdown", "/a"] if cancelar else ["shutdown", "/s", "/t", "30"]
if "--simular" in sys.argv:
    print("Simulação:", " ".join(comando))
else:
    r = subprocess.run(comando, capture_output=True)
    if r.returncode:
        sys.exit("Não havia desligamento pra cancelar." if cancelar else "O Windows não aceitou o desligamento.")
    print("Desligamento cancelado." if cancelar else "O PC desliga em 30 segundos. Diga 'cancela o desligamento' pra parar.")
