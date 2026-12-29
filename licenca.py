"""Confere a chave de compra sem internet: assinatura RSA feita no PC do vendedor (venda/gerar_chave.py).

Aqui só existe a parte PÚBLICA. Com ela dá para conferir uma chave, não para criar.
"""
import base64
import hashlib

N = 24220639844866696403055275407038941240031783781854601449640449115844586365931652829076623883895580947392572524542768372951037167382857489315484866440718211694758602930235464080746172559272608281141823073206662951016540576767329935686389100043091734367570772285247776019540652601123287504573617823201498094311994782542290868977000672177904493192652434537609319234035918310426957813267250598567843722541044344850827561993539756487717527663879510505368100136653091168651417196035247595524961332258713602649499315165717909283349084114336231952549983500376052751968154274329179003501753277595101949695377617429339324248173  # preenchido pelo venda/gerar_chave.py na primeira vez
E = 65537
TAMANHO = 256  # bytes (RSA de 2048 bits)


def bloco(email):
    resumo = hashlib.sha256(("jarvis:" + email).encode()).digest()
    return int.from_bytes(b"\x00\x01" + b"\xff" * (TAMANHO - len(resumo) - 3) + b"\x00" + resumo, "big")


def sem_base64(texto):
    return base64.urlsafe_b64decode(texto + "=" * (-len(texto) % 4))


def id_do_pc():
    """Identificador deste Windows, embaralhado: o número original não sai do computador."""
    import winreg
    with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Cryptography", 0,
                        winreg.KEY_READ | winreg.KEY_WOW64_64KEY) as k:
        return hashlib.sha256(("jarvis-pc:" + winreg.QueryValueEx(k, "MachineGuid")[0]).encode()).hexdigest()


def ativada(chave, ativacao, pc):
    """A ativação é a assinatura do vendedor para esta chave neste computador; confere sem internet."""
    email = conferir(chave)
    if not email:
        return False
    try:
        s = int.from_bytes(sem_base64(str(ativacao)), "big")
    except ValueError:
        return False
    resumo = hashlib.sha256(f"jarvis-pc:{pc}:{email}".encode()).digest()
    esperado = int.from_bytes(b"\x00\x01" + b"\xff" * (TAMANHO - len(resumo) - 3) + b"\x00" + resumo, "big")
    return 0 < s < N and pow(s, E, N) == esperado


def conferir(chave):
    """E-mail do comprador se a chave for verdadeira; None se não for."""
    try:
        marca, email, assinatura = "".join(str(chave).split()).split(".")
        email = sem_base64(email).decode()
        s = int.from_bytes(sem_base64(assinatura), "big")
        if marca == "JRV" and N and 0 < s < N and pow(s, E, N) == bloco(email):
            return email
    except ValueError:
        pass
    return None
