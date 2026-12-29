"""Whisper no próprio PC (faster-whisper), na placa de vídeo quando der."""
import io, os, shutil, site, subprocess, threading
import cliente_desempenho
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
_modelo = None
_trava = threading.Lock()
_carga = threading.Lock()
_nome_cliente = None
_timer_cliente = None


def baixar_suporte_placa():
    """Só na versão instalada: baixa as bibliotecas da NVIDIA, grandes demais para o .msi.

    Roda em segundo plano e vale a partir da próxima abertura.
    """
    python = RAIZ / "runtime" / "python.exe"
    if not python.is_file() or not shutil.which("nvidia-smi"):
        return
    pastas = [Path(b) for b in site.getsitepackages()]
    if all(any(any(b.glob(f"nvidia/{n}/bin/*.dll")) for b in pastas) for n in ("cublas", "cudnn")):
        return
    registro = RAIZ / ".estado" / "placa.log"
    registro.parent.mkdir(exist_ok=True)
    with registro.open("w", encoding="utf-8") as saida:
        subprocess.Popen([str(python), "-m", "pip", "install", "--only-binary=:all:", "--no-warn-script-location",
                          "nvidia-cublas-cu12", "nvidia-cudnn-cu12"], stdout=saida, stderr=saida,
                         creationflags=subprocess.CREATE_NO_WINDOW)
    print("Baixando o suporte à placa de vídeo em segundo plano", flush=True)


def carregar():
    global _modelo, _nome_cliente
    with _carga:
        if _modelo:
            return _modelo
        for base in ([] if cliente_desempenho.ativo() else [site.getusersitepackages(), *site.getsitepackages()]):
            for dll in Path(base).glob("nvidia/*/bin"):
                os.add_dll_directory(str(dll))
                os.environ["PATH"] = str(dll) + os.pathsep + os.environ["PATH"]
        import numpy as np
        import av
        abrir = av.open  # PyAV novo não aceita metadata_errors, que o faster-whisper ainda passa
        av.open = lambda *a, **k: abrir(*a, **{c: v for c, v in k.items() if c != "metadata_errors"})
        from faster_whisper import WhisperModel
        if cliente_desempenho.ativo():
            perfil = cliente_desempenho.diagnostico()
            _modelo = WhisperModel(perfil["modelo_voz"], device="cpu", compute_type="int8",
                                   cpu_threads=perfil["threads_voz"])
            _nome_cliente = perfil["modelo_voz"]
            return _modelo
        nome = os.environ.get("JARVIS_WHISPER_MODELO", "small")
        try:
            m = WhisperModel(nome, device="cuda", compute_type="int8_float16")
            list(m.transcribe(np.zeros(16000, dtype=np.float32), language="pt")[0])  # testa a placa
            print("Whisper na placa de vídeo", flush=True)
        except Exception as erro:
            print("Whisper sem placa de vídeo:", erro, flush=True)
            try:
                baixar_suporte_placa()
            except OSError as falha:
                print("Não consegui baixar o suporte à placa:", falha, flush=True)
            m = WhisperModel(nome, device="cpu", compute_type="int8", cpu_threads=8)
        _modelo = m
        return m


def transcrever(audio):
    if cliente_desempenho.ativo():
        return _transcrever_cliente(audio)
    modelo = carregar()
    with _trava:
        trechos, _ = modelo.transcribe(
            io.BytesIO(audio), language="pt", beam_size=5 if modelo.model.device == "cuda" else 1, temperature=0.0, without_timestamps=True,
            condition_on_previous_text=False, vad_filter=True, hotwords="Jarvis, modo combate, modo jogo, Netlify, WhatsApp")
        return " ".join(t.text.strip() for t in trechos).strip()


def _liberar_cliente():
    global _modelo, _nome_cliente
    with _trava:
        if threading.current_thread() is not _timer_cliente:
            return
        with _carga:
            _modelo = None
            _nome_cliente = None


def _transcrever_cliente(audio):
    global _modelo, _nome_cliente, _timer_cliente
    with _trava:
        if _timer_cliente:
            _timer_cliente.cancel()
            _timer_cliente = None
        desejado = cliente_desempenho.diagnostico()["modelo_voz"]
        if _nome_cliente != desejado:
            with _carga:
                _modelo = None
                _nome_cliente = None
        try:
            modelo = carregar()
            trechos, _ = modelo.transcribe(io.BytesIO(audio), language="pt", beam_size=1, temperature=0.0,
                without_timestamps=True, condition_on_previous_text=False, vad_filter=True,
                hotwords="Jarvis, modo combate, modo jogo, Netlify, WhatsApp")
            return " ".join(t.text.strip() for t in trechos).strip()
        finally:
            _timer_cliente = threading.Timer(180, _liberar_cliente)
            _timer_cliente.daemon = True
            _timer_cliente.start()
