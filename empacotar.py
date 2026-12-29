"""Monta uma cópia limpa do JARVIS para entregar a outra pessoa, sem nada seu.

Leva só o que está na lista abaixo. Chaves, sessões, rostos, mensagens, lembretes, memórias e backups ficam de fora.
A persona original é trocada por uma genérica. O código vai legível: isto não protege contra cópia.

Uso:  python empacotar.py            cria ..\\jarvis-entrega.zip
"""
import json
import os
import re
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
ARQUIVOS = ["server.py", "celular.py", "briefing.py", "bolsa.py", "manchetes.py", "cartoes_resposta.py", "painel_config.py", "perfil.py",
            "instantaneo.py", "testes.py", "MANUAL.md", "copia_diaria.py", "instalar.ps1", "rapidos.py", "hud.py", "escuta_local.py", "app_janela.py", "solar_memoria.py", "abrir-jarvis.ps1",
            "gatilhos.json", "vozes.json", "LICENSE", "README.md", "hooks/trava.py", ".baileys/zap.mjs", ".baileys/guardas.mjs", ".baileys/package.json",
            "web/index.html", "web/painel.html", "web/tela.html", "web/celular-extra.html", "web/olho-catalogo.json", "web/olho-cameras.json", "painel_anotar.py", "atalhos/cameras.py", "atalhos/imagem.py", "atalhos/arquivo.py"]
ARQUIVOS += ["web/" + n + ".js" for n in ("anel", "apresenta", "cartoes", "inicio", "desbloqueio", "conexoes", "extras", "ajustes", "olho",
                                          "volta", "painel-sobre", "widgets", "escuta-app", "hoje", "orbita", "rosto", "obra", "painel-fx", "central-cliente", "desempenho-cliente")]
ATALHOS = ["abrir", "baileys_fonte", "call", "clima", "controle", "desligar", "hora", "jogo", "lembrar", "modo_jogo", "noticias", "rosto", "vigia", "volume", "whatsapp", "mercado", "hackernews", "conectores"]
ARQUIVOS += [f"atalhos/{n}.py" for n in ATALHOS]
ARQUIVOS += ["projetos.py", "gratis.py", "licenca.py", "falante.py", "atualizacoes.py", "atualizar.ps1", "cliente_desempenho.py"]
ARQUIVOS += ["atalhos/redes_resumo.py", "web/jarvis-solar.ico", "web/jarvis-j.ico", "app/jarvis.ico"]
PASTAS = ["web/rosto", "web/atlasJ"]
PERSONA = """Você é o JARVIS, um assistente de voz no computador da pessoa. Responda em português do Brasil, em no máximo duas frases faláveis,
sem listas nem links. Antes de enviar, apagar, publicar ou comprar, pergunte "Confirma?" e espere. Se não souber, diga que não sabe.
Quando a resposta trouxer informação, acrescente no fim um marcador [[cartao:{"tema":"...","manchete":"...","resumo":"..."}]] para a tela.
"""
SEGREDO = re.compile(r"(?:sk_[A-Za-z0-9]{20,}|[MN][A-Za-z\d]{23}\.[\w-]{6}\.[\w-]{27,}|(?:API_KEY|SENHA|TOKEN)\s*=\s*[\"'][^\"'\s]{8,})")

# O modo combate é só do dono: na cópia entregue a trava ignora o marcador e as telas não mostram a opção.
CORTES = {
    "hooks/trava.py": [('combate = bool(os.environ.get("JARVIS_ESTADO")) and (estado / "combate").exists() '
                        'and not (estado / "bloquear-combate").exists()', "combate = False")],
    "web/index.html": [
        ('<label class="linha">Bloquear modo combate', '<label class="linha" style="display:none">Bloquear modo combate'),
        ('<label class="linha">Modo combate', '<label class="linha" style="display:none">Modo combate'),
        ('<p class="config-nota">Combate dispensa', '<p class="config-nota" style="display:none">Combate dispensa')],
    "web/painel.html": [
        ('const c = cartao(g, "Proteção", "Trava de confirmações", "Modo combate dispensa as confirmações da trava, inclusive para '
         'pagamentos e dados sensíveis. “Bloquear” impede que ele seja ligado.");', ""),
        ('espelho(c, "Bloquear modo combate", "proteger"); espelho(c, "Modo combate", "combate");', ""),
        (", salvo no modo combate", "")],
    "web/inicio.js": [(", salvo no modo combate", "")],
}


def cortar(nome, texto):
    for antes, depois in CORTES[nome]:
        if antes not in texto:  # o original mudou: melhor não gerar pacote do que entregar o modo combate
            raise SystemExit(f"Não achei em {nome} o trecho do modo combate. Ajuste CORTES no empacotar.py.")
        texto = texto.replace(antes, depois)
    return texto


def preparar_indice_cliente(texto):
    """Ativa a central exclusiva da edição entregue, preservando o projeto pessoal."""
    ajustes = [
        ('Math.min(2, window.devicePixelRatio || 1)', 'Math.min(1.25, window.devicePixelRatio || 1)'),
        ('k=Math.min(2,devicePixelRatio)', 'k=Math.min(1.25,devicePixelRatio)'),
        ('((solarPrefs.economia||solarPrefs.leve)?50:15)', '((window.jarvisClientePerfil?.perfil_efetivo==="economia"||solarPrefs.economia||solarPrefs.leve)?50:15)'),
        ('(solarPrefs.leveSolar||solarPrefs.leve)?3:1', '(window.jarvisClientePerfil?.perfil_efetivo==="economia"||solarPrefs.leveSolar||solarPrefs.leve)?3:1'),
        ('q("nav").onclick=()=>shell.classList.toggle("menu");',
         'window.jarvisClienteIr=go;\nq("nav").onclick=()=>shell.classList.toggle("menu");'),
        ('booted=true;openDashboard();if(!mobile)orbit(true);tick();sources();',
         'booted=true;openDashboard();if(!mobile)orbit(false);tick();sources();'),
        ('</body>', '<script src="/central-cliente.js"></script>\n<script src="/desempenho-cliente.js"></script>\n</body>'),
    ]
    for antes, depois in ajustes:
        if antes not in texto:
            raise SystemExit(f"Central de cliente: trecho não encontrado: {antes[:70]}")
        texto = texto.replace(antes, depois, 1)
    return texto


def main(destino=None):
    destino = Path(destino) if destino is not None else RAIZ.parent / "jarvis-entrega.zip"
    lista = [RAIZ / a for a in ARQUIVOS] + [f for p in PASTAS for f in (RAIZ / p).rglob("*") if f.is_file()]
    faltando, suspeitos = [], []
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
        for f in lista:
            nome = f.relative_to(RAIZ).as_posix()
            if not f.is_file():
                faltando.append(nome)
                continue
            if f.suffix in (".py", ".js", ".mjs", ".json", ".html", ".md", ".ps1") and SEGREDO.search(f.read_text(encoding="utf-8", errors="ignore")):
                suspeitos.append(nome)  # parece ter chave escrita no arquivo: não entra
                continue
            if nome == "vozes.json":  # o cliente só recebe as vozes que não pedem chave de API
                vozes = json.loads(f.read_text(encoding="utf-8"))
                gratis = [v for v in vozes if v["id"].startswith(("piper:", "edge:"))]
                gratis.insert(0, {"id": "compartilhada:jarvis", "nome": "UCM Suave",
                                  "genero": "masculina", "descricao": "Voz compartilhada do JARVIS"})
                z.writestr("jarvis/" + nome, json.dumps(gratis, ensure_ascii=False, indent=2))
                continue
            if nome in CORTES:
                texto = cortar(nome, f.read_text(encoding="utf-8-sig"))
                if nome == "web/index.html":
                    texto = preparar_indice_cliente(texto)
                if nome == "web/inicio.js":
                    inicio = 'if (!ler("jarvis.inicio-visto", false)) window.abrirInicio();'
                    if inicio not in texto:
                        raise SystemExit("Central de cliente: início assistido não encontrado.")
                    texto = texto.replace(inicio, "// A central da edição de cliente apresenta a boas-vindas.")
                z.writestr("jarvis/" + nome, texto)
                continue
            z.write(f, "jarvis/" + nome)
        z.writestr("jarvis/persona.md", PERSONA)
        z.writestr("jarvis/edicao-cliente.json", json.dumps({"linha": "1.1", "perfil": "adaptativo"}))
        z.writestr("jarvis/CLIENTE.txt", "Cópia do cliente: sem modelo de diálogo local (pesa RAM e CPU).\n")
        z.writestr("jarvis/.env.exemplo", "# preencha com as chaves do próprio cliente\nELEVENLABS_API_KEY=\nFISH_API_KEY=\nJARVIS_CELULAR_SENHA=\n")
        url = os.environ.get("JARVIS_VOZ_SERVIDOR_PUBLICO", "").rstrip("/")
        if url:
            if not re.fullmatch(r"https://[A-Za-z0-9.-]+", url):
                raise ValueError("Informe a origem HTTPS do servidor de voz.")
            z.writestr("jarvis/.env", "JARVIS_VOZ_SERVIDOR=" + url + "\nJARVIS_VOZ=compartilhada:jarvis\n")
    print(f"Pacote: {destino} ({destino.stat().st_size // 1024} KB)")
    if faltando:
        print("Não encontrados:", ", ".join(faltando))
    if suspeitos:
        print("DE FORA por parecer ter segredo:", ", ".join(suspeitos))


if __name__ == "__main__":
    main()
