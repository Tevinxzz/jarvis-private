"""Reconhecimento de voz do cliente: só atende quem tiver a voz cadastrada.

Usa o modelo de embedding de voz do sherpa-onnx (roda no processador, sem placa de vídeo).
Uso:
  python falante.py cadastrar     grava algumas frases do cliente e salva a voz
  python falante.py testar        grava uma frase e diz se é a voz cadastrada
  python falante.py apagar        apaga o cadastro
"""
import json
import sys
import time
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parent
MODELO = RAIZ / ".modelos-voz" / "speaker.onnx"
CADASTRO = RAIZ / ".estado" / "voz-cliente.json"
TAXA = 16000
LIMIAR = 0.5  # similaridade mínima (cosseno) para aceitar; calibrado no teste com o cliente
_extrator = None


def _carregar_extrator():
    global _extrator
    if _extrator is None:
        import sherpa_onnx
        config = sherpa_onnx.SpeakerEmbeddingExtractorConfig(
            model=str(MODELO), num_threads=2, debug=False, provider="cpu")
        _extrator = sherpa_onnx.SpeakerEmbeddingExtractor(config)
    return _extrator


def embedding(audio):
    """audio: float32 mono a 16 kHz. Devolve o vetor de voz normalizado."""
    extrator = _carregar_extrator()
    fluxo = extrator.create_stream()
    fluxo.accept_waveform(sample_rate=TAXA, waveform=np.asarray(audio, dtype=np.float32))
    fluxo.input_finished()
    vetor = np.asarray(extrator.compute(fluxo), dtype=np.float32)
    return vetor / (np.linalg.norm(vetor) + 1e-9)


def gravar(segundos):
    import sounddevice as sd
    audio = sd.rec(int(segundos * TAXA), samplerate=TAXA, channels=1, dtype="float32")
    sd.wait()
    return audio[:, 0]


def cadastrar(amostras):
    """amostras: lista de áudios do cliente. Salva a média dos vetores."""
    vetores = [embedding(a) for a in amostras if len(a) > TAXA]
    if len(vetores) < 3:
        raise ValueError("Preciso de pelo menos três frases com fala.")
    media = np.mean(vetores, axis=0)
    media /= np.linalg.norm(media) + 1e-9
    CADASTRO.parent.mkdir(exist_ok=True)
    CADASTRO.write_text(json.dumps({"vetor": media.tolist(), "amostras": len(vetores),
                                    "limiar": LIMIAR, "quando": time.strftime("%Y-%m-%d %H:%M")}),
                        encoding="utf-8")
    return len(vetores)


def cadastrado():
    return CADASTRO.is_file()


def pontuacao(audio):
    """Similaridade (0 a 1) entre o áudio e a voz cadastrada. None se não há cadastro."""
    if not cadastrado():
        return None
    dados = json.loads(CADASTRO.read_text(encoding="utf-8"))
    return float(np.dot(embedding(audio), np.asarray(dados["vetor"], dtype=np.float32)))


def e_o_cliente(audio):
    """True só se a fala for da voz cadastrada. Sem cadastro, nunca atende."""
    nota = pontuacao(audio)
    if nota is None:
        return False
    limiar = json.loads(CADASTRO.read_text(encoding="utf-8")).get("limiar", LIMIAR)
    return nota >= limiar


def decodificar(dados):
    """Bytes do navegador (webm, wav, ogg...) para float32 mono a 16 kHz."""
    import io
    import av
    partes = []
    with av.open(io.BytesIO(dados)) as recipiente:
        reamostrador = av.AudioResampler(format="flt", layout="mono", rate=TAXA)
        for quadro in recipiente.decode(audio=0):
            for novo in reamostrador.resample(quadro):
                partes.append(novo.to_ndarray().reshape(-1))
        for novo in reamostrador.resample(None) or []:
            partes.append(novo.to_ndarray().reshape(-1))
    return np.concatenate(partes).astype(np.float32) if partes else np.zeros(0, dtype=np.float32)


def liberada(dados):
    """Filtro das rotas de escuta. Com voz cadastrada, só deixa passar a voz do cliente.

    Sem cadastro, deixa tudo passar (o app ainda não foi configurado para o cliente).
    """
    if not cadastrado():
        return True
    try:
        return e_o_cliente(decodificar(dados))
    except Exception:  # áudio que não se consegue ler não é atendido
        return False


def main(argv):
    comando = argv[1] if len(argv) > 1 else ""
    if comando == "cadastrar":
        frases = []
        for n in range(1, 6):
            input(f"Frase {n} de 5: pressione Enter e fale por cinco segundos.")
            frases.append(gravar(5))
        print(f"Voz cadastrada com {cadastrar(frases)} amostras.")
    elif comando == "testar":
        input("Pressione Enter e fale uma frase.")
        nota = pontuacao(gravar(4))
        if nota is None:
            print("Não há voz cadastrada.")
        else:
            print(f"Similaridade {nota:.2f} (limiar {LIMIAR}): {'é o cliente' if nota >= LIMIAR else 'NÃO é o cliente'}")
    elif comando == "apagar":
        CADASTRO.unlink(missing_ok=True)
        print("Cadastro apagado.")
    else:
        print(__doc__)


if __name__ == "__main__":
    main(sys.argv)
