"""Monta o palco 1.2.3 com pré-requisitos e atualizador retomável."""
import hashlib
import hmac
import marshal
import os
from pathlib import Path
import py_compile
import runpy
import shutil
import sys
import zipfile

RAIZ = Path(__file__).resolve().parent.parent
BASE = Path(os.environ["LOCALAPPDATA"]) / "jarvis-build"
DESTINO = BASE / "protegido-1.2.3"
RECURSOS = BASE / "recursos-123"

def main():
    if not DESTINO.exists():
        shutil.copytree(BASE / "protegido-1.2.2", DESTINO)
    sys.path.insert(0, str(DESTINO))
    import protecao
    selar = runpy.run_path(str(RAIZ / "instalador/proteger_120.py"))["selar"]
    chave = protecao._CHAVE
    def entrada(nome, texto):
        ident = hmac.new(chave, nome.encode(), "sha256").hexdigest()
        return ident, selar(chave, marshal.dumps(compile(texto, nome, "exec", optimize=1)))
    texto = (RAIZ / "escuta_local.py").read_text(encoding="utf-8-sig")
    antigo = 'WhisperModel(perfil["modelo_voz"], device="cpu", compute_type="int8",'
    novo = 'WhisperModel(str(RAIZ / ".modelos-voz" / ("whisper-" + perfil["modelo_voz"])), device="cpu", compute_type="int8",'
    assert texto.count(antigo) == 1
    atualizacoes = dict([entrada("escuta_local.py", texto.replace(antigo, novo))])
    ps = (RAIZ / "atualizar.ps1").read_text(encoding="utf-8-sig")
    ps = ps[:ps.index("function Abrir-Jarvis")] + (RAIZ / "instalador/atualizador_123_trecho.ps1").read_text(encoding="utf-8-sig")
    atualizacoes["recurso"] = selar(chave, ps.encode("utf-8-sig"))
    arquivo = DESTINO / ".dados/modulos.bin"
    tmp = arquivo.with_suffix(".novo")
    with zipfile.ZipFile(arquivo) as a, zipfile.ZipFile(tmp, "w", zipfile.ZIP_STORED) as b:
        for nome in a.namelist():
            b.writestr(nome, atualizacoes.pop(nome, None) or a.read(nome))
        if atualizacoes:
            raise ValueError("Módulo não encontrado")
    tmp.replace(arquivo)
    for nome in ("baixar_atualizacao", "preparar_runtime"):
        py_compile.compile(str(RAIZ / ("instalador/" + nome + ".py")),
                           cfile=str(DESTINO / (nome + ".pyc")), dfile=nome + ".py", doraise=True)
    (DESTINO / ".requisitos").mkdir(exist_ok=True)
    shutil.copyfile(RECURSOS / "WebView2-x64.exe", DESTINO / ".requisitos/WebView2-x64.exe")
    for modelo in ("whisper-base", "whisper-tiny"):
        shutil.copytree(RECURSOS / modelo, DESTINO / ".modelos-voz" / modelo, dirs_exist_ok=True)
    (DESTINO / "VERSAO.txt").write_text("1.2.3", encoding="utf-8")
    print("Preparado:", DESTINO)

if __name__ == "__main__":
    main()
