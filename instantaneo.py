"""Respostas na hora, de graça e sem o Claude: hora, data, contas, sorteio, clima, cotações, PC e timers.

Só frases inteiras e sem ambiguidade entram aqui; o resto segue para o Claude.

Teste:  python instantaneo.py "quanto é 15% de 80"
"""
import ast
import json
import operator
import random
import re
import sys
import unicodedata
from datetime import date, datetime, timedelta
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
DIAS = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"]
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
NUMEROS = {"um": 1, "uma": 1, "dois": 2, "duas": 2, "tres": 3, "quatro": 4, "cinco": 5, "seis": 6, "sete": 7, "oito": 8, "nove": 9, "dez": 10,
           "quinze": 15, "vinte": 20, "trinta": 30, "quarenta": 40, "cinquenta": 50, "meia": 30}
OPERACOES = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv, ast.Pow: operator.pow}


def _simples(texto):
    t = "".join(c for c in unicodedata.normalize("NFD", str(texto).lower()) if not unicodedata.combining(c))
    t = re.sub(r"^(?:(?:ei|ok|oi|ola|jarvis)[ ,.!]+)+", "", t.strip())
    return re.sub(r"(?:[ ,.!]+(?:jarvis|por favor))?[ .!?]*$", "", t).strip()


def _calcular(no):
    if isinstance(no, ast.Constant) and isinstance(no.value, (int, float)) and abs(no.value) < 1e12:
        return no.value
    if isinstance(no, ast.UnaryOp) and isinstance(no.op, ast.USub):
        return -_calcular(no.operand)
    if isinstance(no, ast.BinOp) and type(no.op) in OPERACOES:
        a, b = _calcular(no.left), _calcular(no.right)
        if isinstance(no.op, ast.Pow) and (abs(b) > 8 or abs(a) > 1e6):
            raise ValueError("grande demais")
        return OPERACOES[type(no.op)](a, b)
    raise ValueError("não é conta")


def _numero(v):
    return f"{round(v, 4):,}".replace(",", " ").replace(".", ",").replace(" ", ".").removesuffix(",0")


def _conta(t):
    m = re.fullmatch(r"(?:quanto (?:e|da|sao|fica)|calcul[ae]|quanto que e) (.+)", t)
    if not m:
        return None
    e = m[1].replace("r$", "")
    p = re.fullmatch(r"(\d+(?:[.,]\d+)?) ?(?:%|por ?cento) (?:de|do|da) (\d+(?:[.,]\d+)?)(?: reais)?", e)
    if p:
        a, b = (float(x.replace(",", ".")) for x in p.groups())
        return f"{_numero(a)}% de {_numero(b)} é {_numero(a * b / 100)}."
    for palavra, sinal in (("mais", "+"), ("menos", "-"), ("vezes", "*"), ("multiplicado por", "*"), ("dividido por", "/"), ("elevado a", "**")):
        e = re.sub(rf"\b{palavra}\b", sinal, e)
    e = re.sub(r"(?<=\d) ?x ?(?=\d)", "*", e).replace(",", ".")
    if not re.fullmatch(r"[\d\s.+\-*/()]+", e) or not re.search(r"\d\s*[+\-*/]", e):
        return None
    try:
        return f"Dá {_numero(_calcular(ast.parse(e.strip(), mode='eval').body))}."
    except ZeroDivisionError:
        return "Não dá pra dividir por zero."
    except (SyntaxError, ValueError, OverflowError):
        return None


def _lembrete_hora(t):
    m = re.fullmatch(r"(?:(?:cria|crie|faca|coloca|adicione|agenda) (?:um )?lembrete (?:para |pra |de )?|me (?:lembra|lembre) (?:de |que )?)(.+)", t)
    if not m:
        return None
    corpo = m[1]
    horario = re.search(r" (?:as|a) (\d{1,2})(?:(?:h|:)(\d{2})?| horas?)$", corpo)
    if not horario:
        return None
    hora, minuto = int(horario[1]), int(horario[2] or 0)
    if hora > 23 or minuto > 59:
        return None
    descricao = corpo[:horario.start()].strip()
    amanha = descricao.endswith(" amanha") or descricao.startswith("amanha ")
    descricao = re.sub(r"^amanha | amanha$", "", descricao).strip()
    if not descricao:
        return None
    agora = datetime.now()
    quando = agora.replace(hour=hora, minute=minuto, second=0, microsecond=0)
    if amanha or quando <= agora:
        quando += timedelta(days=1)
    sys.path.insert(0, str(RAIZ / "atalhos"))
    import lembrar
    itens = lembrar.ler()
    if len(itens) >= 60:
        return "A agenda está cheia. Apague um lembrete antes de criar outro."
    itens.append({"quando": quando.isoformat(timespec="seconds"), "texto": descricao, "diario": False, "rotina": False})
    lembrar.salvar(itens)
    return f"Lembrete marcado para {quando:%d/%m} às {quando:%H:%M}."


def _timer(t):
    m = re.fullmatch(r"(?:(?:cria|coloca|bota|poe|inicia)r? )?(?:um )?(?:timer|cronometro|alarme|despertador) (?:de|para|pra|em) (\w+) (segundos?|minutos?|horas?)"
                     r"|me (?:lembr[ae]|avis[ae]) (?:em|daqui a) (\w+) (minutos?|horas?)(?: (?:de|que|para|pra) (.+))?", t)
    if not m:
        return None
    qtd, unidade, texto = (m[1], m[2], "o tempo acabou") if m[1] else (m[3], m[4], m[5] or "o tempo acabou")
    n = int(qtd) if qtd.isdigit() else NUMEROS.get(qtd)
    if not n:
        return None
    minutos = n * (60 if unidade.startswith("hora") else 1 / 60 if unidade.startswith("segundo") else 1)
    sys.path.insert(0, str(RAIZ / "atalhos"))
    import lembrar
    itens = lembrar.ler()
    itens.append({"quando": (datetime.now() + timedelta(minutes=minutos)).isoformat(timespec="seconds"), "texto": texto, "diario": False, "rotina": False})
    lembrar.salvar(itens)
    return f"Combinado. Aviso em {n} {unidade}."


UNIDADES = {("km", "milhas"): (0.621371, 0), ("milhas", "km"): (1.609344, 0), ("kg", "libras"): (2.204623, 0), ("libras", "kg"): (0.453592, 0),
            ("metros", "pes"): (3.28084, 0), ("pes", "metros"): (0.3048, 0), ("polegadas", "cm"): (2.54, 0), ("cm", "polegadas"): (0.393701, 0),
            ("celsius", "fahrenheit"): (1.8, 32), ("fahrenheit", "celsius"): (1 / 1.8, -32 / 1.8), ("litros", "galoes"): (0.264172, 0), ("galoes", "litros"): (3.785412, 0)}
APELIDOS = {"quilometros": "km", "quilometro": "km", "milha": "milhas", "quilos": "kg", "quilo": "kg", "libra": "libras", "metro": "metros",
            "pe": "pes", "polegada": "polegadas", "centimetros": "cm", "graus celsius": "celsius", "graus fahrenheit": "fahrenheit", "litro": "litros", "galao": "galoes"}


def _converter(t):
    m = re.fullmatch(r"(?:(?:converte|converta|quanto (?:e|sao|da)) )?(-?\d+(?:[.,]\d+)?) ([a-z ]+?) (?:em|para|pra) ([a-z ]+)", t)
    if not m:
        return None
    valor, de, para = float(m[1].replace(",", ".")), APELIDOS.get(m[2], m[2]), APELIDOS.get(m[3], m[3])
    if (de, para) in UNIDADES:
        fator, soma = UNIDADES[de, para]
        return f"{m[1]} {m[2]} são {_numero(round(valor * fator + soma, 2))} {m[3]}."
    moedas = {"dolares": "dólar", "dolar": "dólar", "euros": "euro", "euro": "euro"}
    if de in moedas and para == "reais":
        import hud
        linha = next((x for x in hud._rodar("mercado.py").split(" | ") if x.startswith(moedas[de])), "")
        c = re.search(r"R\$ ?([\d.]+,\d+)", linha)
        if c:
            total = valor * float(c[1].replace(".", "").replace(",", "."))
            return f"{m[1]} {m[2]} dão {_numero(round(total, 2))} reais na cotação de agora."
    return None


def _imc(t):
    m = re.fullmatch(r"(?:calcul[ae] (?:o )?(?:meu )?)?imc (?:de |com )?(\d{2,3}(?:[.,]\d)?) ?(?:kg|quilos)? (?:e )?(\d[.,]\d{2})(?: ?m| de altura)?", t)
    if not m:
        return None
    peso, altura = (float(x.replace(",", ".")) for x in m.groups())
    return f"IMC {_numero(round(peso / altura ** 2, 1))}. É só uma referência geral; para avaliar saúde, procure um profissional."


DADOS = RAIZ / ".estado" / "dados.json"  # cópia do que o Painel guarda, mandada pela tela


def guardar_dados(novo):
    campos = ("type", "text", "value", "cat", "dia", "done", "pri", "pessoa", "un", "min", "max")
    linhas = [{k: r[k] for k in campos if k in r and isinstance(r[k], (str, int, float, bool))} for r in list(novo.get("linhas", []))[-3000:] if isinstance(r, dict)]
    DADOS.parent.mkdir(exist_ok=True)
    DADOS.write_text(json.dumps({"ativa": int(novo.get("ativa", 1)), "linhas": linhas}, ensure_ascii=False), encoding="utf-8")
    return {"ok": True}


def _consultar(t):
    """"quais minhas tarefas", "quanto gastei esse mês", "quanta água bebi hoje"."""
    tarefas = re.fullmatch(r"(?:quais (?:sao )?(?:as )?(?:minhas )?|le(?:ia)? (?:as )?(?:minhas )?|minhas )(?:tarefas|pendencias)(?: de hoje)?|o que (?:eu )?tenho (?:pra|para) fazer(?: hoje)?", t)
    gasto = re.fullmatch(r"quanto (?:eu )?(gastei|recebi|ganhei) (hoje|(?:nesse|neste|este|esse|no) mes)", t)
    agua = re.fullmatch(r"quant[ao]s? (?:copos de )?agua (?:eu )?(?:ja )?bebi(?: hoje)?", t)
    saldo = re.fullmatch(r"(?:qual (?:e )?(?:o )?)?meu saldo|quanto (?:eu )?tenho de saldo", t)
    if not (tarefas or gasto or agua or saldo):
        return None
    try:
        d = json.loads(DADOS.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        d = {"ativa": 1, "linhas": []}
    meus = [r for r in d["linhas"] if r.get("pessoa", 1) == d.get("ativa", 1)]
    hoje = date.today().isoformat()
    if tarefas:
        ordem = {"alta": 0, "normal": 1, "baixa": 2}
        abertas = sorted((r for r in meus if r.get("type") == "Pendências" and not r.get("done")), key=lambda r: ordem.get(r.get("pri"), 1))
        if not abertas:
            return "Nenhuma tarefa pendente."
        return f"Você tem {len(abertas)} {'tarefa' if len(abertas) == 1 else 'tarefas'}: " + "; ".join(r.get("text", "") for r in abertas[:4]) + "."
    if agua:
        n = sum(float(r.get("value", 0)) for r in meus if r.get("type") == "Saúde" and r.get("cat") == "agua" and r.get("dia") == hoje)
        return f"Hoje foram {_numero(n)} copos de água."
    financas = [r for r in meus if r.get("type") == "Finanças"]
    if saldo:
        return f"Seu saldo anotado é {_numero(round(sum(float(r.get('value', 0)) for r in financas), 2))} reais."
    prefixo = hoje if gasto[2] == "hoje" else hoje[:7]
    sinal = -1 if gasto[1] == "gastei" else 1
    total = sum(abs(float(r.get("value", 0))) for r in financas if str(r.get("dia", "")).startswith(prefixo) and float(r.get("value", 0)) * sinal > 0)
    return f"Você {'gastou' if sinal < 0 else 'recebeu'} {_numero(round(total, 2))} reais {'hoje' if gasto[2] == 'hoje' else 'neste mês'}."


def registrar(texto):
    """"gastei 30 reais com mercado", "nova tarefa ...", "anota ..." -> (fala, registro) para o Painel, ou None."""
    t = re.sub(r"^(?:(?:ei|ok|oi|jarvis)[ ,.!]+)+", "", str(texto).strip(), flags=re.I)
    t = re.sub(r"(?:[ ,.!]+jarvis)?[ .!?]*$", "", t, flags=re.I)
    if not t or len(t) > 160:
        return None
    if re.fullmatch(r"(?:apaga|apague|desfaz|desfaça|cancela)r? (?:a |o )?[uú]ltim[ao] (?:anota[cç][aã]o|registro|lan[cç]amento)", t, re.I):
        return "Última anotação apagada.", {"desfazer": True}
    m = re.fullmatch(r"(gastei|paguei|recebi|ganhei) (?:r\$ ?)?(\d+(?:[.,]\d{1,2})?)(?: reais| conto| pila)?(?: (?:com|no|na|de|em|do|da) (.+))?", t, re.I)
    if m:
        saida = m[1].lower() in ("gastei", "paguei")
        valor, item = float(m[2].replace(",", ".")), m[3] or ("gasto" if saida else "entrada")
        return (f"Anotei: {'saída' if saida else 'entrada'} de {_numero(valor)} reais, {item}.",
                {"type": "Finanças", "text": item, "value": -valor if saida else valor, "cat": "outros"})
    m = re.fullmatch(r"(?:(?:adiciona|adicione|cria|crie|coloca|bota)r? )?(?:uma )?(?:nova )?(?:tarefa|pend[eê]ncia)[:,]? (?:de |para |pra )?(.+)", t, re.I)
    if m:
        return f"Tarefa anotada: {m[1]}.", {"type": "Pendências", "text": m[1], "pri": "normal"}
    m = re.fullmatch(r"(?:anota|anote|salva uma nota|guarda na mem[oó]ria)[:,]? (?:a[ií] )?(?:que )?(.+)", t, re.I)
    if m and len(m[1].strip()) > 3:
        return "Anotado nas memórias.", {"type": "Memórias", "text": m[1]}
    m = re.fullmatch(r"(?:bebi|tomei) (\w+) (?:copos?|garrafas?) d['e ]?\s?[aá]gua", t, re.I)
    if m:
        n = int(m[1]) if m[1].isdigit() else NUMEROS.get(_simples(m[1]))
        if n:
            return f"Registrado: {n} de água.", {"type": "Saúde", "cat": "agua", "value": n, "text": f"Água: {n} copos"}
    m = re.fullmatch(r"dormi (\w+) horas?", t, re.I)
    if m:
        n = int(m[1]) if m[1].isdigit() else NUMEROS.get(_simples(m[1]))
        if n:
            return f"Registrado: {n} horas de sono.", {"type": "Saúde", "cat": "sono", "value": n, "text": f"Sono: {n} h"}
    return None


def tentar(texto):
    """Devolve a fala pronta, ou None para o pedido seguir o caminho normal."""
    t = _simples(texto)
    if not t or len(t) > 80:
        return None
    # Consultas dos conectores locais funcionam com qualquer cérebro.
    m = re.fullmatch(r"(?:consulte|consultar|veja|ver|mostre|busque) (?:no |na |o |a )?"
                     r"(gmail|notion|strava|obsidian|home assistant|brapi)(?: (.+))?", t)
    if m:
        import mcp_jarvis
        servico = {"home assistant": "casa", "brapi": "acao"}.get(m[1], m[1])
        return mcp_jarvis.executar("consultar_conector", {"servico": servico, "termo": m[2] or ""})
    agora = datetime.now()
    if re.fullmatch(r"(?:que horas sao|que hora e|me (?:diz|diga|fala) as horas|horas)(?: agora)?", t):
        return f"São {agora:%H:%M}."
    if re.fullmatch(r"(?:que dia e hoje|qual (?:e )?a data(?: de hoje)?|que data e hoje|hoje e que dia)", t):
        return f"Hoje é {DIAS[agora.weekday()]}, {agora.day} de {MESES[agora.month - 1]} de {agora.year}."
    if re.fullmatch(r"(?:que dia e|que dia vai ser) amanha", t):
        d = agora + timedelta(days=1)
        return f"Amanhã é {DIAS[d.weekday()]}, {d.day} de {MESES[d.month - 1]}."
    m = re.fullmatch(r"quantos dias (?:faltam|falta) (?:para|pra|pro|ate) (?:o )?(natal|ano novo|fim de semana|sexta)", t)
    if m:
        hoje = date.today()
        if m[1] in ("fim de semana", "sexta"):
            faltam = ((5 if m[1] == "fim de semana" else 4) - hoje.weekday()) % 7
        else:
            alvo = date(hoje.year, 12, 25) if m[1] == "natal" else date(hoje.year + 1, 1, 1)
            faltam = ((alvo if alvo >= hoje else alvo.replace(year=alvo.year + 1)) - hoje).days
        return "É hoje." if faltam == 0 else f"Faltam {faltam} dias." if faltam > 1 else "Falta 1 dia."
    if re.fullmatch(r"(?:joga|jogue|lanca)r? (?:uma |a )?moeda|cara ou coroa", t):
        return random.choice(("Deu cara.", "Deu coroa."))
    if re.fullmatch(r"(?:joga|jogue|rola|role)r? (?:um |o )?dado", t):
        return f"Deu {random.randint(1, 6)}."
    m = re.fullmatch(r"(?:sorteia|sorteie|escolha|escolhe)r? (?:um )?numero (?:de|entre) (\d{1,6}) (?:a|e|ate) (\d{1,6})", t)
    if m:
        a, b = sorted((int(m[1]), int(m[2])))
        return f"Saiu o {random.randint(a, b)}."
    if re.fullmatch(r"(?:como (?:esta|ta) o )?(?:clima|tempo)(?: (?:hoje|agora|la fora))?|(?:qual (?:e )?a )?(?:temperatura|previsao(?: do tempo)?)(?: (?:hoje|agora|de hoje))?|vai chover(?: hoje)?", t):
        import briefing
        return briefing.clima_da_cidade() or None
    m = re.fullmatch(r"(?:(?:quanto (?:esta|ta)|como (?:esta|ta)|qual (?:e )?(?:a cotacao|o valor|o preco) d[oea]|cotacao d[oea]|preco d[oea]) (?:o )?)(dolar|euro|bitcoin)(?: (?:hoje|agora))?", t)
    if m:
        import hud
        nome = {"dolar": "dólar"}.get(m[1], m[1])
        linha = next((x for x in hud._rodar("mercado.py").split(" | ") if x.startswith(nome)), "")
        return linha[0].upper() + linha[1:] + "." if linha else None
    if re.fullmatch(r"como (?:esta|ta) (?:o )?(?:meu )?(?:pc|computador)|status do (?:pc|sistema)", t):
        import hud
        uso = [("processador", hud._cpu()), ("memória", hud._ram()), ("placa de vídeo", hud._gpu())]
        partes = [f"{n} em {v}%" for n, v in uso if v is not None]
        return ("No momento: " + ", ".join(partes) + ".") if partes else None
    return _lembrete_hora(t) or _consultar(t) or _timer(t) or _converter(t) or _imc(t) or _conta(t)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    print(tentar(" ".join(sys.argv[1:])))
