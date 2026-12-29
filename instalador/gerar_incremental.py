"""Gera delta somente para alterações permitidas pelo instalador incremental."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile
try:
    from .aplicar_incremental import permitido
except ImportError:
    from aplicar_incremental import permitido

def gerar(base, novo, saida, vbase, vnovo):
    arquivos = {}
    conteudo = {}
    for p in novo.rglob("*"):
        if not p.is_file():
            continue
        nome = p.relative_to(novo).as_posix()
        antigo = base / nome
        if antigo.is_file() and hashlib.file_digest(antigo.open("rb"), "sha256").digest() == hashlib.file_digest(p.open("rb"), "sha256").digest():
            continue
        if nome == "VERSAO.txt":
            continue
        if not permitido(nome):
            raise ValueError("Mudança exige MSI completo: " + nome)
        dados = p.read_bytes()
        arquivos[nome] = hashlib.sha256(dados).hexdigest()
        conteudo[nome] = dados
    for p in base.rglob("*"):
        if p.is_file() and not (novo / p.relative_to(base)).exists():
            raise ValueError("Remoção exige MSI completo.")
    with zipfile.ZipFile(saida, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifesto.json", json.dumps({"base": vbase, "versao": vnovo, "arquivos": arquivos}))
        for n, dados in conteudo.items():
            z.writestr(n, dados)

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    for n in ("base","novo","saida","versao_base","versao_nova"):
        p.add_argument(n)
    a=p.parse_args()
    gerar(Path(a.base),Path(a.novo),a.saida,a.versao_base,a.versao_nova)
