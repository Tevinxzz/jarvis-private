"""Gera o versao.json após o upload do MSI para o Vercel Blob."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from atualizacoes import validar_manifesto


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--versao", required=True)
    p.add_argument("--msi", required=True, type=Path)
    p.add_argument("--url", required=True)
    p.add_argument("--notas", required=True, type=Path, help="Arquivo JSON com uma lista de notas")
    p.add_argument("--saida", required=True, type=Path)
    args = p.parse_args()
    h = hashlib.sha256()
    with args.msi.open("rb") as f:
        for bloco in iter(lambda: f.read(1024 * 1024), b""):
            h.update(bloco)
    manifesto = validar_manifesto({
        "versao": args.versao, "msi": args.url, "sha256": h.hexdigest(),
        "notas": json.loads(args.notas.read_text(encoding="utf-8")),
    })
    args.saida.write_text(json.dumps(manifesto, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(args.saida)


if __name__ == "__main__":
    main()
