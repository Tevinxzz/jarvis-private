"""Uma cópia por dia das configurações e anotações em .estado/copias (guarda as 7 últimas). Sem chaves nem sessões."""
import shutil
import time
from pathlib import Path

ESTADO = Path(__file__).resolve().parent / ".estado"
ARQUIVOS = ["briefing.json", "perfil.json", "modos.json", "lembretes.json", "dados.json", "preferencias.json", "projetos.json", "cerebro.json"]


def fazer(estado=ESTADO):
    pasta = estado / "copias" / time.strftime("%Y-%m-%d")
    pasta.mkdir(parents=True, exist_ok=True)
    for nome in ARQUIVOS:
        if (estado / nome).is_file():
            shutil.copy2(estado / nome, pasta / nome)
    for velha in sorted((estado / "copias").iterdir())[:-7]:
        shutil.rmtree(velha, ignore_errors=True)
    return pasta


def cuidar():
    """Laço do servidor: na partida e depois a cada hora (só a última do dia fica)."""
    while True:
        try:
            fazer()
        except OSError:
            pass
        time.sleep(3600)
