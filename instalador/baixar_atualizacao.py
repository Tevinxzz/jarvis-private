"""Download retomável de instaladores. O SHA-256 do manifesto é obrigatório."""
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import urllib.parse
import urllib.request

BLOCO = 8 * 1024 * 1024
AGENTES = 8

def abrir(url, headers=None, metodo="GET"):
    req = urllib.request.Request(url, headers=headers or {}, method=metodo)
    resposta = urllib.request.urlopen(req, timeout=45)
    destino = urllib.parse.urlsplit(resposta.url)
    if destino.scheme != "https" or not ((destino.hostname or "").endswith(".public.blob.vercel-storage.com") or
                                          destino.hostname == "jarvis-download.solar-d00afbd9b.workers.dev"):
        resposta.close()
        raise ValueError("Destino não permitido")
    return resposta

def sha(caminho):
    h = hashlib.sha256()
    with caminho.open("rb") as f:
        for b in iter(lambda: f.read(1024 * 1024), b""):
            h.update(b)
    return h.hexdigest()

def baixar(oferta, cache, progresso):
    url, esperado = oferta["msi"], oferta["sha256"].lower()
    if not re.fullmatch(r"[a-f0-9]{64}", esperado):
        raise ValueError("Hash inválido")
    pasta = cache / esperado
    pasta.mkdir(parents=True, exist_ok=True)
    final = pasta / "atualizacao.msi"
    if final.exists() and sha(final) == esperado:
        return
    final.unlink(missing_ok=True)
    def informar(n, total):
        tmp = progresso.with_suffix(".tmp")
        tmp.write_text(json.dumps({"recebido": n, "total": total}), encoding="utf-8")
        os.replace(tmp, progresso)
    tamanho, etag, suporta = 0, "", False
    try:
        # Alguns servidores recusam HEAD ou omitem Accept-Ranges.
        with abrir(url, {"Range": "bytes=0-0"}) as r:
            faixa = re.fullmatch(r"bytes 0-0/(\d+)", r.headers.get("Content-Range", ""))
            tamanho = int(faixa[1]) if faixa and r.status == 206 else 0
            etag = r.headers.get("ETag", "")
            suporta = bool(tamanho and etag and not etag.startswith("W/"))
    except (OSError, ValueError):
        pass
    if tamanho and suporta:
        intervalos = [(i, min(i+BLOCO, tamanho)-1) for i in range(0, tamanho, BLOCO)]
        def parte(par):
            inicio, fim = par
            arq = pasta / (str(inicio) + ".part")
            if arq.exists() and arq.stat().st_size == fim-inicio+1:
                return arq
            with abrir(url, {"Range": f"bytes={inicio}-{fim}", "If-Range": etag}) as r:
                if r.status != 206 or r.headers.get("Content-Range") != f"bytes {inicio}-{fim}/{tamanho}" or r.headers.get("ETag") != etag:
                    raise ValueError("Servidor não confirmou o intervalo")
                dados = r.read(fim-inicio+2)
                if len(dados) != fim-inicio+1:
                    raise OSError("Intervalo incompleto")
            tmp = arq.with_suffix(".tmp")
            tmp.write_bytes(dados)
            os.replace(tmp, arq)
            return arq
        try:
            recebido = 0
            informar(0, tamanho)
            with concurrent.futures.ThreadPoolExecutor(max_workers=AGENTES) as pool:
                tarefas = [pool.submit(parte, intervalo) for intervalo in intervalos]
                for tarefa in concurrent.futures.as_completed(tarefas):
                    arq = tarefa.result()
                    recebido += arq.stat().st_size
                    informar(recebido, tamanho)
            with final.open("wb") as f:
                for inicio, _ in intervalos:
                    with (pasta / (str(inicio)+".part")).open("rb") as parte_f:
                        for b in iter(lambda: parte_f.read(1024*1024), b""):
                            f.write(b)
        except (OSError, ValueError):
            final.unlink(missing_ok=True)
            suporta = False
    if not (tamanho and suporta):
        recebido = 0
        with abrir(url) as r, final.open("wb") as f:
            total = int(r.headers.get("Content-Length", 0))
            for b in iter(lambda: r.read(1024*1024), b""):
                f.write(b)
                recebido += len(b)
                informar(recebido, total)
    if sha(final) != esperado:
        final.unlink(missing_ok=True)
        for parte in pasta.glob("*.part"):
            parte.unlink()
        raise ValueError("SHA-256 incorreto")
    for parte in pasta.glob("*.part"):
        parte.unlink()

if __name__ == "__main__":
    oferta = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
    baixar(oferta, Path(sys.argv[2]), Path(sys.argv[3]))
