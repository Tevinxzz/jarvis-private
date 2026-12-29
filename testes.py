"""Testes rápidos, sem gastar nada e sem mudar nada seu.   Uso:  python testes.py"""
import ast
import pathlib
import shutil
import subprocess
import sys
import tempfile

RAIZ = pathlib.Path(__file__).resolve().parent
falhas = []


def confere(nome, ok):
    print(("  ok   " if ok else "  FALHA ") + nome)
    if not ok:
        falhas.append(nome)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.path.insert(0, str(RAIZ))
    print("Sintaxe")
    for f in list(RAIZ.glob("*.py")) + list(RAIZ.glob("atalhos/*.py")) + [RAIZ / "hooks" / "trava.py"]:
        try:
            ast.parse(f.read_text(encoding="utf-8-sig"))
        except SyntaxError as e:
            confere(f"{f.name}: {e}", False)
    if shutil.which("node"):
        for f in (RAIZ / "web").glob("*.js"):
            r = subprocess.run(["node", "--check", str(f)], capture_output=True)
            if r.returncode:
                confere(f.name, False)
    confere("arquivos lidos", not falhas)

    print("Respostas na hora")
    import instantaneo as i
    confere("conta", i.tentar("quanto é 15% de 80") == "15% de 80 é 12.")
    confere("conversão", "6,21" in (i.tentar("10 km em milhas") or ""))
    confere("imc", "IMC" in (i.tentar("imc 70 quilos 1,75") or ""))
    confere("pergunta aberta vai pro Claude", i.tentar("quanto é a vida") is None and i.tentar("abre o spotify") is None)
    confere("gasto por voz", (i.registrar("gastei 30 reais com lanche") or ("", {}))[1].get("value") == -30)
    confere("conversa não vira anotação", i.registrar("anota aí") is None)

    pasta_d = pathlib.Path(tempfile.mkdtemp())
    i.DADOS = pasta_d / "dados.json"
    i.guardar_dados({"ativa": 1, "linhas": [{"type": "Pendências", "text": "revisar contrato"}, {"type": "Finanças", "value": -30, "dia": __import__("datetime").date.today().isoformat()}]})
    confere("pergunta sobre tarefas", "revisar contrato" in (i.tentar("quais minhas tarefas") or ""))
    confere("quanto gastei", "30 reais" in (i.tentar("quanto gastei este mês") or ""))
    confere("desfazer por voz", (i.registrar("apaga a última anotação") or ("", {}))[1].get("desfazer") is True)

    print("Modos e perfil")
    import perfil
    pasta = pathlib.Path(tempfile.mkdtemp())
    perfil.MODOS, perfil.ARQUIVO = pasta / "modos.json", pasta / "perfil.json"
    salvos = [m["nome"] for m in perfil.salvar_modos([{"nome": "trabalho"}, {"nome": "combate"}, {"nome": "x", "pedido": "confirma"}])]
    confere("modo reservado e 'confirma' são recusados", salvos == ["trabalho"])
    confere("chamada do modo por voz", bool(perfil.modo_de("Jarvis, ativar modo trabalho.")))
    confere("personalidade original intacta por padrão", perfil.texto() == "")

    print("Notícias")
    import manchetes
    confere("pedido solto de manchetes", manchetes.pedido("cadê as notícias?"))
    confere("mensagem não vira notícia", not manchetes.pedido("manda as notícias pro Davi no whatsapp"))

    print(f"\n{len(falhas)} falha(s)" if falhas else "\nTudo certo.")
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
