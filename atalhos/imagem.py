"""Cria uma imagem a partir de uma descrição, salva em Imagens\\JARVIS e abre na tela.

    python atalhos/imagem.py "um tubarão comilão em estilo desenho"

Serviço gratuito (Pollinations), sem conta: a descrição é enviada a ele, e vale uma imagem a cada 45 segundos.
"""
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    pedido = " ".join(sys.argv[1:]).strip()[:500]
    if not pedido:
        sys.exit(__doc__)
    url = ("https://image.pollinations.ai/prompt/" + urllib.parse.quote(pedido, safe="")
           + f"?width=1024&height=1024&nologo=true&seed={int(time.time())}")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "assistente/1.0"}), timeout=90) as r:
            tipo, dados = r.headers.get_content_type(), r.read()
    except urllib.error.HTTPError as erro:
        sys.exit("NÃO gerei: o serviço gratuito só faz uma imagem a cada 45 segundos. Peça de novo daqui a pouco."
                 if erro.code == 402 or erro.code == 429 else f"NÃO gerei: o serviço respondeu erro {erro.code}.")
    except OSError:
        sys.exit("NÃO gerei: não consegui falar com o serviço de imagens.")
    if not tipo.startswith("image/"):
        sys.exit("NÃO gerei: o serviço não devolveu uma imagem.")
    pasta = Path.home() / "Pictures" / "JARVIS"
    pasta.mkdir(parents=True, exist_ok=True)
    arquivo = pasta / (time.strftime("imagem-%Y%m%d-%H%M%S") + (".png" if tipo == "image/png" else ".jpg"))
    arquivo.write_bytes(dados)
    os.startfile(arquivo)
    print(f"Imagem criada e aberta na tela: {arquivo}")


if __name__ == "__main__":
    main()
