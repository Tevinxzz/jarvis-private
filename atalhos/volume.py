#!/usr/bin/env python3
"""Volume do Windows por nome: geral, um programa (discord, chrome, spotify...) ou o jogo.

Uso:  python atalhos/volume.py geral 30            põe em 30%
      python atalhos/volume.py discord -20         abaixa 20 pontos
      python atalhos/volume.py jogo mudo           (ou: som)
      python atalhos/volume.py geral +10
      python atalhos/volume.py listar
"""
import ctypes
import sys
from ctypes import POINTER, byref, c_float, c_int, c_uint, c_void_p, c_wchar_p
from ctypes.wintypes import BOOL, DWORD
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / ".controle" / "lib"))
import comtypes  # noqa: E402  (vem junto com o uiautomation)
from comtypes import COMMETHOD, GUID, HRESULT, IUnknown  # noqa: E402

# nome falado -> pedaço do nome do processo
APELIDOS = {"discord": "discord", "chrome": "chrome", "navegador": "chrome", "firefox": "firefox",
            "spotify": "spotify", "musica": "spotify", "steam": "steam", "obs": "obs64"}
# pastas onde os jogos ficam instalados (o que toca som de dentro delas é "o jogo")
PASTAS_DE_JOGO = ("\\steamapps\\common\\", "\\jogos\\", "\\epic games\\", "\\riot games\\valorant\\",
                  "\\roblox\\versions\\", "\\rockstar games\\grand theft auto", "\\ea games\\")
NAO_E_JOGO = ("lossless scaling", "\\launcher\\")


def metodo(nome, *args):
    return COMMETHOD([], HRESULT, nome, *args)


def sem_uso(*nomes):
    return [metodo(n) for n in nomes]  # só ocupam o lugar na tabela do COM


def saida(tipo, nome="p"):
    return (["out"], POINTER(tipo), nome)


def entrada(tipo, nome="a"):
    return (["in"], tipo, nome)


class IAudioEndpointVolume(IUnknown):
    _iid_ = GUID("{5CDF2C82-841E-4546-9722-0CF74078229A}")
    _methods_ = sem_uso("a", "b", "c", "d") + [metodo("SetNivel", entrada(c_float), entrada(c_void_p, "g"))] + \
        sem_uso("e") + [metodo("GetNivel", saida(c_float))] + sem_uso("f", "g", "h", "i") + \
        [metodo("SetMudo", entrada(BOOL), entrada(c_void_p, "g")), metodo("GetMudo", saida(BOOL))]


class IAudioSessionControl2(IUnknown):
    _iid_ = GUID("{bfb7ff88-7239-4fc9-8fa2-07c950be9c6d}")
    _methods_ = sem_uso("a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k") + [metodo("GetProcessId", saida(DWORD))]


class ISimpleAudioVolume(IUnknown):
    _iid_ = GUID("{87CE5498-68D6-44E5-9215-6DA47EF883D8}")
    _methods_ = [metodo("SetNivel", entrada(c_float), entrada(c_void_p, "g")), metodo("GetNivel", saida(c_float)),
                 metodo("SetMudo", entrada(BOOL), entrada(c_void_p, "g")), metodo("GetMudo", saida(BOOL))]


class IAudioSessionEnumerator(IUnknown):
    _iid_ = GUID("{E2F5BB11-0570-40CA-ACDD-3AA01277DEE8}")
    _methods_ = [metodo("GetCount", saida(c_int)), metodo("GetSession", entrada(c_int), saida(POINTER(IUnknown)))]


class IAudioSessionManager2(IUnknown):
    _iid_ = GUID("{77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F}")
    _methods_ = sem_uso("a", "b") + [metodo("GetSessionEnumerator", saida(POINTER(IAudioSessionEnumerator)))]


class IMMDevice(IUnknown):
    _iid_ = GUID("{D666063F-1587-4E43-81F1-B948E807363F}")
    _methods_ = [metodo("Activate", entrada(POINTER(GUID), "iid"), entrada(DWORD, "ctx"), entrada(c_void_p, "par"),
                        saida(POINTER(IUnknown)))]


class IMMDeviceCollection(IUnknown):
    _iid_ = GUID("{0BD7A1BE-7A1A-44DB-8397-CC5392387B5E}")
    _methods_ = [metodo("GetCount", saida(c_uint)), metodo("Item", entrada(c_uint), saida(POINTER(IMMDevice)))]


class IMMDeviceEnumerator(IUnknown):
    _iid_ = GUID("{A95664D2-9614-4F35-A746-DE8DB63617E6}")
    _methods_ = [metodo("EnumAudioEndpoints", entrada(c_int), entrada(DWORD, "m"), saida(POINTER(IMMDeviceCollection))),
                 metodo("GetDefaultAudioEndpoint", entrada(c_int), entrada(c_int, "r"), saida(POINTER(IMMDevice)))]


def enumerador():
    return comtypes.CoCreateInstance(GUID("{BCDE0395-E52F-467C-8E3D-C4579291692E}"), IMMDeviceEnumerator, 1)


def ativar(aparelho, interface):
    return aparelho.Activate(byref(interface._iid_), 23, None).QueryInterface(interface)


def caminho_do_processo(pid):
    k = ctypes.windll.kernel32
    h = k.OpenProcess(0x1000, False, pid)
    if not h:
        return ""
    try:
        texto = ctypes.create_unicode_buffer(600)
        tamanho = DWORD(600)
        ok = k.QueryFullProcessImageNameW(h, 0, texto, byref(tamanho))
        return texto.value.lower() if ok else ""
    finally:
        k.CloseHandle(h)


def sessoes():
    """(caminho do programa, controle de volume) de tudo que tem som, em todas as saídas."""
    aparelhos = enumerador().EnumAudioEndpoints(0, 1)
    for i in range(aparelhos.GetCount()):
        lista = ativar(aparelhos.Item(i), IAudioSessionManager2).GetSessionEnumerator()
        for j in range(lista.GetCount()):
            sessao = lista.GetSession(j)
            pid = sessao.QueryInterface(IAudioSessionControl2).GetProcessId()
            if pid:
                yield caminho_do_processo(pid), sessao.QueryInterface(ISimpleAudioVolume)


def eh_jogo(caminho):
    return any(p in caminho for p in PASTAS_DE_JOGO) and not any(p in caminho for p in NAO_E_JOGO)


def aplicar(controle, acao):
    """acao: 'mudo', 'som', '30', '+10' ou '-10'. Devolve o nível final em %."""
    if acao in ("mudo", "som"):
        controle.SetMudo(acao == "mudo", None)
        return None
    atual = round(controle.GetNivel() * 100)
    novo = atual + int(acao) if acao[0] in "+-" else int(acao)
    novo = max(0, min(100, novo))
    controle.SetNivel(novo / 100, None)
    if novo:
        controle.SetMudo(False, None)
    return novo


def frase(nome, acao, nivel):
    de = "" if nome == "geral" else f" do {nome}"
    if acao == "mudo":
        return f"Som{de} mutado."
    if acao == "som":
        return f"Som{de} de volta."
    return f"Volume{de} em {nivel} por cento."


def main(args):
    if args == ["listar"]:
        padrao = ativar(enumerador().GetDefaultAudioEndpoint(0, 1), IAudioEndpointVolume)
        print(f"geral {round(padrao.GetNivel() * 100)}%")
        for caminho, v in sessoes():
            print(f"{Path(caminho).name or '?'} {round(v.GetNivel() * 100)}%" + (" (jogo)" if eh_jogo(caminho) else ""))
        return 0
    if len(args) != 2:
        print(__doc__)
        return 2
    nome, acao = args[0].lower(), args[1]
    if nome == "geral":
        padrao = ativar(enumerador().GetDefaultAudioEndpoint(0, 1), IAudioEndpointVolume)
        print(frase(nome, acao, aplicar(padrao, acao)))
        return 0
    if nome == "jogo":
        alvos = [v for c, v in sessoes() if eh_jogo(c)]
    else:
        pedaco = APELIDOS.get(nome, nome)
        alvos = [v for c, v in sessoes() if pedaco in Path(c).stem]
    if not alvos:
        print(f"Não achei som {'de nenhum jogo' if nome == 'jogo' else 'do ' + nome} agora.")
        return 3
    niveis = [aplicar(v, acao) for v in alvos]
    print(frase(nome, acao, niveis[0]))
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    comtypes.CoInitialize()
    sys.exit(main(sys.argv[1:]))
