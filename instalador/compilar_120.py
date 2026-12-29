"""Gera um MSI a partir de um palco protegido já validado."""
import argparse
import os
from pathlib import Path
import re
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import instalador.construir as c


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--palco", required=True, type=Path)
    p.add_argument("--versao", default="1.2.0")
    args = p.parse_args()
    if not re.fullmatch(r"\d{1,3}\.\d{1,3}\.\d{1,3}", args.versao):
        raise SystemExit("Versão inválida.")
    c.PALCO = args.palco.resolve()
    for nome in ("app_janela.pyc", "protecao.pyc", ".dados/modulos.bin", "runtime/pythonw.exe"):
        if not (c.PALCO / nome).is_file():
            raise SystemExit("Arquivo ausente: " + nome)
    if (c.PALCO / "VERSAO.txt").read_text(encoding="utf-8").strip() != args.versao:
        raise SystemExit("Versão incorreta.")
    if any(c.PALCO.rglob("*.py")):
        raise SystemExit("Há fontes Python no palco.")
    c.conferir()
    obra = c.OBRA / ("msi-" + args.versao)
    obra.mkdir(exist_ok=False)
    fonte, obj = obra / "jarvis.wxs", obra / "jarvis.wixobj"
    fonte.write_text(c.gerar_wxs(args.versao, protegido=True).replace(
        'CompressionLevel="high"', 'CompressionLevel="medium"'), encoding="utf-8")
    subprocess.run([str(c.OBRA / "wix/candle.exe"), "-nologo", "-arch", "x64", "-o", str(obj), str(fonte)], check=True)
    saida = obra / ("JARVIS-" + args.versao + ".msi")
    subprocess.run([str(c.OBRA / "wix/light.exe"), "-nologo", "-sval", "-spdb", "-o", str(saida), str(obj)], check=True)
    destino = c.RAIZ / "instalador" / saida.name
    if destino.exists():
        raise SystemExit("O MSI de destino já existe.")
    os.replace(saida, destino)
    print("MSI:", destino, flush=True)


if __name__ == "__main__":
    main()
