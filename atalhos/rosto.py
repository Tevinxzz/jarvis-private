"""Reconhecimento facial local: cadastrar | reconhecer | apagar."""
import sys
import time
from pathlib import Path

import cv2
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
MODELOS = RAIZ / ".modelos-rosto"
DADOS = RAIZ / ".estado" / "rosto.npy"
LIMIAR = 0.363  # similaridade de cosseno recomendada para o SFace


def capturar(quantos, limite=20):
    detector = cv2.FaceDetectorYN.create(str(MODELOS / "yunet.onnx"), "", (320, 320), 0.85)
    modelo = cv2.FaceRecognizerSF.create(str(MODELOS / "sface.onnx"), "")
    camera = cv2.VideoCapture(0, cv2.CAP_DSHOW)
    if not camera.isOpened():
        sys.exit("A camera nao abriu.")
    vetores = []
    try:
        for _ in range(15):  # tempo para ajustar a exposicao
            camera.read()
        fim = time.time() + limite
        while len(vetores) < quantos and time.time() < fim:
            ok, quadro = camera.read()
            if not ok:
                continue
            detector.setInputSize((quadro.shape[1], quadro.shape[0]))
            _, rostos = detector.detect(quadro)
            if rostos is None or len(rostos) != 1:
                continue
            v = modelo.feature(modelo.alignCrop(quadro, rostos[0])).flatten()
            vetores.append(v / np.linalg.norm(v))
            time.sleep(0.2)
    finally:
        camera.release()
    return np.array(vetores)


def main():
    acao = sys.argv[1] if len(sys.argv) > 1 else "reconhecer"
    if acao == "cadastrar":
        v = capturar(20)
        if len(v) < 10:
            sys.exit(f"Nao cadastrado: so {len(v)} amostras com um unico rosto.")
        DADOS.parent.mkdir(exist_ok=True)
        np.save(DADOS, v)
        print(f"Rosto cadastrado com {len(v)} amostras.")
    elif acao == "reconhecer":
        if not DADOS.exists():
            sys.exit("Nenhum rosto cadastrado.")
        v = capturar(5, 10)
        if not len(v):
            sys.exit("Nenhum rosto unico visivel.")
        nota = float(np.median((v @ np.load(DADOS).T).max(axis=1)))
        print(("Reconhecido: e o dono." if nota >= LIMIAR else "Nao reconhecido.") + f" similaridade {nota:.2f}")
    elif acao == "apagar":
        DADOS.unlink(missing_ok=True)
        print("Cadastro apagado.")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
