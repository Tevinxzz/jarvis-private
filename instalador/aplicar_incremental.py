"""Aplica um pacote incremental verificado após o JARVIS fechar."""
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import sys
import zipfile

def permitido(nome):
    p = PurePosixPath(nome)
    return (not p.is_absolute() and ".." not in p.parts and "\\" not in nome and ":" not in nome
            and (nome == ".dados/modulos.bin" or
                 (len(p.parts) >= 2 and p.parts[0] == "web" and p.suffix.lower() in (".js", ".css", ".html"))))

def hash_bytes(dados):
    return hashlib.sha256(dados).hexdigest()

def aplicar(raiz, pacote, versao_base, versao_nova):
    raiz = Path(raiz).resolve()
    if (raiz / "VERSAO.txt").read_text(encoding="utf-8").strip() != versao_base:
        raise ValueError("Versão de origem incompatível.")
    pasta = raiz / ".estado" / "incremental-backup"
    if pasta.exists():
        raise ValueError("Existe uma recuperação pendente.")
    with zipfile.ZipFile(pacote) as z:
        manifesto = json.loads(z.read("manifesto.json"))
        if manifesto["base"] != versao_base or manifesto["versao"] != versao_nova:
            raise ValueError("Versão incompatível.")
        arquivos = manifesto["arquivos"]
        if len(arquivos) > 5000 or not all(permitido(n) for n in arquivos):
            raise ValueError("Arquivos não permitidos.")
        for nome, h in arquivos.items():
            destino = (raiz / nome).resolve()
            if raiz not in destino.parents or hash_bytes(z.read(nome)) != h:
                raise ValueError("Arquivo inválido.")
        pasta.mkdir(parents=True)
        alterados = []
        try:
            for nome in arquivos:
                destino = raiz / nome
                backup = pasta / nome
                existia = destino.exists()
                if existia:
                    backup.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(destino, backup)
                alterados.append((destino, backup, existia))
                destino.parent.mkdir(parents=True, exist_ok=True)
                tmp = destino.with_name(destino.name + ".jarvis-tmp")
                tmp.write_bytes(z.read(nome))
                os.replace(tmp, destino)
            tmp = raiz / "VERSAO.tmp"
            tmp.write_text(versao_nova, encoding="utf-8")
            os.replace(tmp, raiz / "VERSAO.txt")
        except Exception:
            for destino, backup, existia in reversed(alterados):
                if existia:
                    shutil.copy2(backup, destino)
                else:
                    destino.unlink(missing_ok=True)
            shutil.rmtree(pasta, ignore_errors=True)
            raise
        shutil.rmtree(pasta, ignore_errors=True)

if __name__ == "__main__":
    aplicar(*sys.argv[1:5])
