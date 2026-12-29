// Páginas do Painel: dia a dia (lembretes, saúde, finanças...), automações, personalização e empresa.
// Recebe os ajudantes do painel.html. Texto digitado ou vindo de fora entra só por textContent.
window.paginasExtras = (ui) => {
  const { cria, cartao, botao, campo, marca, itens, titulo, desenhar, principal } = ui;
  const hoje = () => new Date().toLocaleDateString("sv");
  const dinheiro = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const dataBR = (iso) => (iso ? new Date(iso.length === 10 ? iso + "T12:00" : iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "");
  const grade = (p) => cria("div", p, undefined, "grade");
  const escolha = (pai, rotulo, opcoes, valor) => {
    const l = cria("label", pai, rotulo), s = cria("select", l);
    for (const [v, t] of opcoes.map((o) => (Array.isArray(o) ? o : [o, o]))) { const e = cria("option", s, t); e.value = v; e.selected = v === valor; }
    return s;
  };
  const area = (pai, rotulo, valor, max) => { const l = cria("label", pai, rotulo), t = cria("textarea", l); t.value = valor || ""; t.maxLength = max; t.rows = 3; return t; };

  // ---------- dados: os mesmos que a tela principal já guardava (orbita.v1)
  const loja = () => { try { return window.parent !== window ? window.parent.jarvisDados : null; } catch { return null; } };
  const linhas = () => loja()?.ler() || JSON.parse(localStorage.getItem("orbita.v1") || '{"rows":[]}').rows || [];
  const gravar = (novas) => {
    if (loja()) return loja().salvar(novas);
    const db = JSON.parse(localStorage.getItem("orbita.v1") || "{}");
    localStorage.setItem("orbita.v1", JSON.stringify({ name: "Senhor", ...db, rows: novas }));
  };
  const ativa = () => Number(localStorage.getItem("jarvis.ativa")) || 1;
  const doTipo = (t) => linhas().filter((r) => r.type === t && (r.pessoa || 1) === ativa());
  const incluir = (dados) => { gravar([...linhas(), { id: Date.now() + Math.random(), date: new Date().toLocaleDateString("pt-BR"), dia: hoje(), pessoa: ativa(), ...dados }]); desenhar(); };
  const mudar = (id, dados) => { gravar(linhas().map((r) => (r.id === id ? { ...r, ...dados } : r))); desenhar(); };
  const apagar = (id) => { if (confirm("Apagar este registro?")) { gravar(linhas().filter((r) => r.id !== id)); desenhar(); } };
  const baixar = (nome, texto, tipo = "text/plain") => {
    const a = cria("a", document.body); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nome; a.click(); a.remove();
  };
  const csv = (tipo) => baixar(tipo.toLowerCase() + ".csv", "﻿data;texto;valor;categoria\n" + doTipo(tipo).map((r) => [r.dia || r.date, r.text, r.value ?? "", r.cat ?? ""].map((v) => '"' + String(v).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"').join(";")).join("\n"), "text/csv");
  const registro = (pai, r, extra, acoes = []) => {
    const p = cria("div", pai, undefined, "linha");
    const t = cria("div", p); cria("b", t, (r.done ? "✓ " : "") + r.text); cria("small", t, extra);
    for (const [rotulo, fn] of acoes) botao(p, rotulo, fn);
    botao(p, "✕", () => apagar(r.id));
  };
  const barras = (pai, dados, sufixo = "") => {
    const maior = Math.max(1, ...dados.map((d) => d[1]));
    const g = cria("div", pai, undefined, "barras");
    for (const [rotulo, v] of dados) { const c = cria("div", g); cria("em", c, v ? (sufixo === "R$" ? Math.round(v) : v) + (sufixo === "R$" ? "" : sufixo) : ""); cria("i", c).style.height = (v / maior) * 90 + 2 + "px"; cria("span", c, rotulo); }
  };
  const dias = () => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return [d.toLocaleDateString("sv"), d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")]; });
  const metas = () => { try { return JSON.parse(localStorage.getItem("jarvis.metas")) || {}; } catch { return {}; } };
  const meta = (k, v) => localStorage.setItem("jarvis.metas", JSON.stringify({ ...metas(), [k]: v }));

  // ---------- agenda falada do servidor (o JARVIS avisa em voz alta na hora)
  const agendaServidor = async (corpo) => {
    const r = await fetch("/api/agenda-local", corpo ? { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify(corpo) } : { cache: "no-store" });
    if (!r.ok) throw Error();
    return r.json();
  };
  async function listaFalada(caixa, soRotinas) {
    caixa.textContent = "Carregando…";
    try {
      const lista = (await agendaServidor()).filter((x) => !!x.rotina === soRotinas);
      caixa.textContent = "";
      if (!lista.length) cria("p", caixa, soRotinas ? "Nenhuma automação ligada." : "Nenhum aviso falado agendado.", "mut");
      for (const x of lista) {
        const p = cria("div", caixa, undefined, "linha"), t = cria("div", p);
        cria("b", t, x.texto);
        cria("small", t, new Date(x.quando).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + (x.diario ? " · todo dia" : ""));
        botao(p, "✕", async () => { await agendaServidor({ acao: "apagar", quando: x.quando, texto: x.texto }); listaFalada(caixa, soRotinas); });
      }
    } catch { caixa.textContent = "Não consegui ler os agendamentos."; }
  }
  const agendar = async (tipo, hora, texto, aviso) => {
    try { await agendaServidor({ acao: "add", tipo, hora, texto }); desenhar(); }
    catch { aviso.textContent = "Preencha o horário e o texto."; }
  };

  // ---------- configuração do servidor (perfil.py)
  const perfil = async (corpo) => {
    const r = await fetch("/api/perfil", corpo ? { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify(corpo) } : { cache: "no-store" });
    if (!r.ok) throw Error();
    return r.json();
  };
  function formularioPerfil(p, montar) {
    const corpo = cria("div", p); corpo.textContent = "Carregando…";
    perfil().then((dados) => {
      corpo.textContent = "";
      const campos = montar(corpo, dados);
      const aviso = cria("span", null, "", "mut");
      const salvar = async (nova) => {
        const novo = Object.fromEntries(Object.entries(campos).map(([k, e]) => [k, e.value]));
        try {
          await perfil(novo);
          if (novo.assistente !== undefined) window.parent.jarvisAjustesVisuais?.salvar({ nome: novo.assistente });
          if (nova) await fetch("/api/reiniciar", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
          aviso.textContent = nova ? "Salvo e aplicado ✓" : "Salvo. Vale na próxima conversa.";
        } catch { aviso.textContent = "Não consegui salvar."; }
      };
      botao(corpo, "Salvar e aplicar agora", () => salvar(true), "principal"); botao(corpo, "Só salvar", () => salvar(false)); corpo.appendChild(aviso);
    }).catch(() => { corpo.textContent = "Não consegui ler o perfil. Reinicie o JARVIS."; });
  }

  return {
    Lembretes(p) {
      titulo(p, "MEU DIA", "Lembretes", "Os falados são ditos em voz alta na hora. As anotações ficam só na lista.");
      const g = grade(p);
      const a = cartao(g, "Falado", "Novo aviso por voz");
      const texto = campo(a, "O QUE LEMBRAR", ""), hora = campo(a, "HORÁRIO", "", "time");
      const rep = escolha(a, "REPETIR", [["lembrete", "só uma vez"], ["diario", "todo dia"]]);
      const aviso = cria("div", a, "", "mut");
      botao(a, "Agendar", () => agendar(rep.value, hora.value, texto.value, aviso), "principal");
      listaFalada(cria("div", cartao(g, "Agendados", "Avisos por voz")), false);
      const n = cartao(p, "Lista", "Anotações com data");
      const t2 = campo(n, "ANOTAÇÃO", ""), quando = campo(n, "DATA E HORA", "", "datetime-local");
      botao(n, "Adicionar", () => t2.value.trim() && incluir({ type: "Lembretes", text: t2.value.trim(), when: quando.value }));
      for (const r of doTipo("Lembretes").sort((x, y) => String(x.when).localeCompare(String(y.when)))) registro(n, r, r.when ? new Date(r.when).toLocaleString("pt-BR") : r.date, [[r.done ? "Reabrir" : "Concluir", () => mudar(r.id, { done: !r.done })]]);
    },
    "Pendências"(p) {
      titulo(p, "MEU DIA", "Pendências");
      const c = cartao(p, "Nova", "Tarefa");
      const t = campo(c, "TAREFA", ""), pri = escolha(c, "PRIORIDADE", ["alta", "normal", "baixa"], "normal"), prazo = campo(c, "PRAZO", "", "date");
      botao(c, "Adicionar", () => t.value.trim() && incluir({ type: "Pendências", text: t.value.trim(), pri: pri.value, prazo: prazo.value }), "principal");
      const todas = doTipo("Pendências"), ordem = { alta: 0, normal: 1, baixa: 2 };
      const feitas = todas.filter((r) => r.done).length;
      const l = cartao(p, todas.length ? feitas + " de " + todas.length + " concluídas" : "Lista", "Suas tarefas");
      if (todas.length) cria("i", cria("div", l, undefined, "progresso")).style.width = (feitas / todas.length) * 100 + "%";
      for (const r of todas.sort((x, y) => !!x.done - !!y.done || (ordem[x.pri] ?? 1) - (ordem[y.pri] ?? 1))) registro(l, r, "prioridade " + (r.pri || "normal") + (r.prazo ? " · até " + dataBR(r.prazo) : ""), [[r.done ? "Reabrir" : "Concluir", () => mudar(r.id, { done: !r.done })]]);
    },
    "Saúde"(p) {
      titulo(p, "MINHA VIDA", "Saúde", "Registro manual: corpo, sono e exames, guardados só neste computador. Não substitui orientação médica.");
      const TIPOS = [["agua", "Água", " copos", 8], ["sono", "Sono", " h", 8], ["profundo", "Sono profundo", " min", 90], ["rem", "Sono REM", " min", 100], ["recuperacao", "Recuperação", " %", 0], ["exercicio", "Exercício", " min", 30], ["peso", "Peso", " kg", 0]];
      const MEDIDA = ["peso", "recuperacao"]; // medida do dia: vale a última, não a soma
      const todos = doTipo("Saúde"), g = grade(p);
      for (const [id, nome, un, padrao] of TIPOS) {
        const c = cartao(g, nome);
        const do_dia = (d) => todos.filter((r) => r.cat === id && r.dia === d).reduce((s, r) => (MEDIDA.includes(id) ? Number(r.value) : s + Number(r.value)), 0);
        const alvo = Number(metas()[id] ?? padrao);
        cria("div", c, do_dia(hoje()) + un, "grande");
        if (alvo) { cria("div", c, "meta " + alvo + un, "mut"); cria("i", cria("div", c, undefined, "progresso")).style.width = Math.min(100, (do_dia(hoje()) / alvo) * 100) + "%"; }
        barras(c, dias().map(([d, rotulo]) => [rotulo, do_dia(d)]));
        const v = campo(c, "REGISTRAR", id === "agua" ? "1" : "", "number"); v.step = id === "peso" ? .1 : 1; v.min = 0;
        botao(c, MEDIDA.includes(id) ? "Registrar" : "Somar",() => Number(v.value) > 0 && incluir({ type: "Saúde", cat: id, value: Number(v.value), text: nome + ": " + v.value + un }), "principal");
        if (!MEDIDA.includes(id)) { const m = campo(c, "META DIÁRIA", alvo, "number"); m.onchange = () => { meta(id, Number(m.value)); desenhar(); }; }
      }
      const h = cartao(p, "Histórico", "Últimos registros");
      for (const r of todos.slice(-12).reverse()) registro(h, r, r.date);
      botao(h, "Exportar CSV", () => csv("Saúde"));

      // ---------- exames: digitados do laudo, com a faixa de referência que o próprio laudo traz
      const e = cartao(p, "Laboratório", "Novo resultado de exame");
      const nome = campo(e, "EXAME", ""), valor = campo(e, "RESULTADO", "", "number"), un = campo(e, "UNIDADE", "");
      const min = campo(e, "REFERÊNCIA MÍNIMA", "", "number"), max = campo(e, "REFERÊNCIA MÁXIMA", "", "number"), quando = campo(e, "DATA DO EXAME", hoje(), "date");
      for (const c of [valor, min, max]) c.step = "any";
      botao(e, "Guardar", () => {
        const n = nome.value.trim();
        if (!n || valor.value === "") return;
        const extra = {};
        if (min.value !== "") extra.min = Number(min.value);
        if (max.value !== "") extra.max = Number(max.value);
        incluir({ type: "Exame", cat: n, value: Number(valor.value), un: un.value.trim(), dia: quando.value || hoje(), text: n + ": " + valor.value + " " + un.value.trim(), ...extra });
      }, "principal");
      const grupos = {};
      for (const r of doTipo("Exame").sort((x, y) => String(x.dia).localeCompare(String(y.dia)))) (grupos[r.cat.toLowerCase()] ||= []).push(r);
      const ge = grade(p);
      for (const lista of Object.values(grupos)) {
        const ult = lista[lista.length - 1], ant = lista[lista.length - 2], c = cartao(ge, ult.cat);
        cria("div", c, ult.value.toLocaleString("pt-BR") + " " + (ult.un || ""), "grande");
        const fora = (ult.min !== undefined && ult.value < ult.min) || (ult.max !== undefined && ult.value > ult.max);
        if (ult.min !== undefined || ult.max !== undefined) cria("div", c, (fora ? "⚠ fora da referência: " : "dentro da referência: ") + (ult.min ?? "…") + " a " + (ult.max ?? "…"), "mut");
        if (ant) cria("div", c, (ult.value >= ant.value ? "+" : "") + (ult.value - ant.value).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " desde " + dataBR(ant.dia), "mut");
        barras(c, lista.slice(-6).map((r) => [dataBR(r.dia), r.value]));
        for (const r of lista.slice(-4).reverse()) registro(c, r, dataBR(r.dia));
      }
    },
    "Finanças"(p) {
      titulo(p, "MINHA VIDA", "Finanças", "Controle manual. Nenhum banco é conectado e nada é movimentado.");
      const todos = doTipo("Finanças").map((r) => ({ ...r, value: Number(r.value) || 0, dia: r.dia || hoje() }));
      const mes = hoje().slice(0, 7), doMes = todos.filter((r) => r.dia.startsWith(mes));
      const soma = (l) => l.reduce((s, r) => s + r.value, 0);
      const entradas = soma(doMes.filter((r) => r.value > 0)), saidas = -soma(doMes.filter((r) => r.value < 0));
      const g = grade(p);
      for (const [rotulo, valor] of [["Saldo total", soma(todos)], ["Entradas do mês", entradas], ["Saídas do mês", saidas]]) cria("div", cartao(g, rotulo), dinheiro(valor), "grande");
      const orc = Number(metas().orcamento || 0), oc = cartao(g, "Orçamento do mês");
      cria("div", oc, orc ? dinheiro(orc - saidas) + " livres" : "não definido", "grande");
      if (orc) cria("i", cria("div", oc, undefined, "progresso" + (saidas > orc ? " estourou" : ""))).style.width = Math.min(100, (saidas / orc) * 100) + "%";
      const om = campo(oc, "LIMITE DE GASTOS", orc || "", "number"); om.onchange = () => { meta("orcamento", Number(om.value)); desenhar(); };
      const n = cartao(p, "Lançar", "Nova movimentação");
      const t = campo(n, "DESCRIÇÃO", ""), v = campo(n, "VALOR (R$)", "", "number"); v.step = .01; v.min = 0;
      const tipo = escolha(n, "TIPO", [["-1", "saída"], ["1", "entrada"]]);
      const cat = escolha(n, "CATEGORIA", ["alimentação", "transporte", "casa", "lazer", "saúde", "trabalho", "vendas", "outros"]);
      const dia = campo(n, "DATA", hoje(), "date");
      botao(n, "Lançar", () => t.value.trim() && Number(v.value) > 0 && incluir({ type: "Finanças", text: t.value.trim(), value: Math.abs(Number(v.value)) * Number(tipo.value), cat: cat.value, dia: dia.value || hoje() }), "principal");
      const porCat = {};
      for (const r of doMes.filter((x) => x.value < 0)) porCat[r.cat || "outros"] = (porCat[r.cat || "outros"] || 0) - r.value;
      if (Object.keys(porCat).length) barras(cartao(p, "Este mês", "Gastos por categoria"), Object.entries(porCat), "R$");
      const h = cartao(p, "Extrato", "Movimentações");
      for (const r of todos.sort((a, b) => b.dia.localeCompare(a.dia)).slice(0, 40)) registro(h, r, dataBR(r.dia) + " · " + (r.cat || "outros") + " · " + dinheiro(r.value));
      botao(h, "Exportar CSV", () => csv("Finanças"));
    },
    Casa(p) {
      titulo(p, "MINHA VIDA", "Casa", "Atalhos para os painéis dos seus aparelhos (endereços HTTPS).");
      const c = cartao(p, "Novo", "Aparelho ou painel"), t = campo(c, "NOME", ""), u = campo(c, "ENDEREÇO", "", "url"), aviso = cria("div", c, "", "mut");
      botao(c, "Adicionar", () => { if (!t.value.trim() || !/^https:\/\//i.test(u.value)) return void (aviso.textContent = "Informe o nome e um endereço que comece com https://"); incluir({ type: "Casa", text: t.value.trim(), value: u.value }); }, "principal");
      const l = cartao(p, "Meus", "Aparelhos");
      for (const r of doTipo("Casa")) registro(l, r, r.value, [["Abrir", () => /^https:\/\//i.test(r.value) && window.open(r.value, "_blank", "noopener")]]);
    },
    Contatos(p) {
      titulo(p, "MINHA VIDA", "Contatos e clientes");
      const c = cartao(p, "Novo", "Contato"), n = campo(c, "NOME", ""), tel = campo(c, "TELEFONE OU E-MAIL", ""), tag = escolha(c, "TIPO", ["pessoal", "cliente", "fornecedor", "equipe"]), nasc = campo(c, "ANIVERSÁRIO", "", "date");
      botao(c, "Adicionar", () => n.value.trim() && incluir({ type: "Pessoas", text: n.value.trim(), value: tel.value.trim(), cat: tag.value, nasc: nasc.value }), "principal");
      const l = cartao(p, "Lista", "Contatos"), busca = campo(l, "BUSCAR", ""), caixa = cria("div", l);
      const mostrar = () => { caixa.textContent = ""; for (const r of doTipo("Pessoas").filter((x) => (x.text + " " + x.value + " " + x.cat).toLowerCase().includes(busca.value.toLowerCase()))) registro(caixa, r, [r.cat, r.value, r.nasc && "aniversário " + dataBR(r.nasc)].filter(Boolean).join(" · ")); };
      busca.oninput = mostrar; mostrar();
      botao(l, "Exportar CSV", () => csv("Pessoas"));
    },
    "Memórias"(p) {
      titulo(p, "JARVIS", "Memórias e projetos", "Notas guardadas neste computador.");
      const c = cartao(p, "Nova", "Nota"), t = area(c, "TEXTO", "", 2000), tipo = escolha(c, "GUARDAR EM", [["Memórias", "Memórias"], ["Modo Dev", "Projetos"]]);
      botao(c, "Guardar", () => t.value.trim() && incluir({ type: tipo.value, text: t.value.trim() }), "principal");
      for (const [tp, nome] of [["Memórias", "Memórias"], ["Modo Dev", "Projetos"]]) { const l = cartao(p, nome, nome); for (const r of doTipo(tp).reverse()) registro(l, r, r.date); if (!doTipo(tp).length) cria("p", l, "Nada guardado.", "mut"); }
    },
    Projetos(p) {
      titulo(p, "JARVIS", "Projetos", "A memória longa: o que você escreve aqui e o que o JARVIS anota nas conversas.");
      const c = cartao(p, "Novo", "Anotar em um projeto");
      const nome = campo(c, "PROJETO", ""), texto = area(c, "O QUE GUARDAR", "", 600), aviso = cria("div", c, "", "mut"), lista = cria("div", p);
      const pedir = async (corpo) => {
        const r = await fetch("/api/projetos", corpo ? { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify(corpo) } : { cache: "no-store" });
        if (!r.ok) throw Error();
        return r.json();
      };
      const mostrar = (projetos) => {
        lista.textContent = "";
        if (!projetos.length) cria("p", lista, "Nenhum projeto ainda.", "mut");
        for (const pr of projetos) {
          const caixa = cartao(lista, pr.notas.length + " nota(s)", pr.nome);
          for (const n of pr.notas.slice().reverse()) {
            const linha = cria("div", caixa, undefined, "linha"), t = cria("div", linha);
            cria("b", t, n.texto); cria("small", t, n.quando);
            botao(linha, "✕", () => confirm("Apagar esta nota?") && enviar({ acao: "apagar_nota", nome: pr.nome, texto: n.texto }));
          }
          botao(caixa, "Apagar projeto", () => confirm("Apagar o projeto " + pr.nome + " e as notas?") && enviar({ acao: "apagar", nome: pr.nome }));
        }
      };
      const enviar = async (corpo) => {
        try { mostrar(await pedir(corpo)); aviso.textContent = ""; }
        catch { aviso.textContent = "Não consegui salvar. Preencha o nome e reinicie o JARVIS se precisar."; }
      };
      botao(c, "Guardar", () => nome.value.trim() && enviar({ acao: "anotar", nome: nome.value, texto: texto.value }), "principal");
      pedir().then(mostrar).catch(() => { lista.textContent = "Reinicie o JARVIS para ver os projetos."; });
    },
    "Automações"(p) {
      titulo(p, "AUTOMÁTICO", "Automações", "No horário marcado, o JARVIS executa o pedido sozinho, todo dia. Envios e exclusões continuam pedindo confirmação.");
      const g = grade(p);
      for (const [nome, hora, pedido] of [["Resumo da manhã", "08:00", "bom dia"], ["Mercado ao meio-dia", "12:00", "como está o mercado financeiro?"], ["Notícias da noite", "19:00", "quais as notícias de hoje?"], ["Vai chover?", "07:00", "vai chover hoje?"], ["Fechamento do dia", "18:00", "resuma meus lembretes e as mensagens recebidas hoje"]]) {
        const c = cartao(g, "Modelo", nome, "“" + pedido + "”"), h = campo(c, "HORÁRIO", hora, "time"), aviso = cria("div", c, "", "mut");
        botao(c, "Ligar", () => agendar("rotina", h.value, pedido, aviso), "principal");
      }
      const n = cartao(p, "Minha", "Automação personalizada"), t = campo(n, "O QUE PEDIR AO JARVIS", ""), h = campo(n, "HORÁRIO", "", "time"), aviso = cria("div", n, "", "mut");
      botao(n, "Criar", () => agendar("rotina", h.value, t.value, aviso), "principal");
      const iv = cartao(p, "Repetição", "A cada tantos minutos"), oque = campo(iv, "AVISO FALADO", "beba água"), cada = escolha(iv, "A CADA", [["30", "30 minutos"], ["60", "1 hora"], ["90", "1 hora e meia"], ["120", "2 horas"]]), av = cria("div", iv, "", "mut");
      for (const [nome, texto, min] of [["Beber água", "beba água", "60"], ["Alongar", "levante e alongue um pouco", "90"], ["Descansar os olhos", "olhe para longe por vinte segundos", "30"]]) botao(iv, nome, () => { oque.value = texto; cada.value = min; });
      botao(iv, "Ligar repetição", async () => { try { await agendaServidor({ acao: "intervalo", texto: oque.value, cada: Number(cada.value) }); desenhar(); } catch { av.textContent = "Não consegui ligar."; } }, "principal");
      const inicio = cartao(p, "Ao abrir", "Sem precisar pedir"), aj = window.parent.jarvisAjustesVisuais;
      if (aj) { const bd = marca(inicio, "Falar o bom dia na primeira abertura do dia", aj.ler().bomDia); bd.onchange = () => aj.salvar({ bomDia: bd.checked }); }
      listaFalada(cria("div", cartao(p, "Avisos repetidos e diários", "Ligados")), false);
      listaFalada(cria("div", cartao(p, "Ligadas", "Automações ativas")), true);
    },
    Desempenho(p) {
      const caixa = cartao(p, "Inteligência", "Quem pensa pelo JARVIS"), botoes = cria("div", caixa), avisoIa = cria("p", caixa, "Carregando…", "mut");
      const ia = async (corpo) => {
        const r = await fetch("/api/ia", corpo ? { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify(corpo) } : { cache: "no-store" });
        if (!r.ok) throw Error();
        return r.json();
      };
      const pintar = (d) => {
        botoes.textContent = "";
        for (const o of d.opcoes) botao(botoes, (o.id === d.atual ? "✓ " : "") + o.nome, async () => {
          if (o.id === d.atual) return;
          avisoIa.textContent = "Trocando…";
          try { pintar(await ia({ ia: o.id })); } catch { avisoIa.textContent = "Não consegui trocar."; }
        }, o.id === d.atual ? "principal" : "");
        avisoIa.textContent = d.erro || "A troca vale na hora e começa uma conversa nova. O modo grátis faz menos coisas.";
      };
      ia().then(pintar).catch(() => { avisoIa.textContent = "Reinicie o JARVIS para escolher a IA."; });
      // chave grátis do Gemini direto aqui: vai só para o arquivo de configuração deste computador
      const chaveGemini = campo(caixa, "CHAVE GRÁTIS DO GEMINI", "");
      chaveGemini.type = "password";
      chaveGemini.autocomplete = "off";
      chaveGemini.placeholder = "cole a chave aqui";
      const linkChave = cria("a", caixa, "Criar minha chave grátis no Google AI Studio");
      linkChave.href = "https://aistudio.google.com/apikey";
      linkChave.target = "_blank";
      linkChave.rel = "noopener noreferrer";
      botao(cria("div", caixa), "Salvar e usar o Gemini", async () => {
        avisoIa.textContent = "Conferindo a chave…";
        try {
          const r = await fetch("/api/chave-gemini", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify({ chave: chaveGemini.value }) });
          if (!r.ok) throw Error();
          const d = await r.json();
          pintar(d);
          if (!d.erro) { chaveGemini.value = ""; avisoIa.textContent = "Chave salva. Agora estou usando o Gemini ✓"; }
        } catch { avisoIa.textContent = "Não consegui salvar a chave."; }
      }, "principal");
      // IA grátis neste PC (Ollama): opcional, só se o cliente pedir — nunca instala sozinho
      (async () => {
        let status;
        try { status = await (await fetch("/api/modelo-local", { cache: "no-store" })).json(); } catch { return; }
        if (!status || status.instalado) return;
        const caixaLocal = cartao(p, "IA grátis sem internet", "Instalar o modelo deste computador (Ollama)",
          "Baixa um programa grátis e um modelo pequeno (cerca de 2 GB). Depois disso, o JARVIS responde ao essencial sem internet e sem gastar o seu plano. É opcional: só começa se você clicar.");
        const progresso = cria("p", caixaLocal, "", "mut");
        const instalar = botao(caixaLocal, "Instalar agora", async () => {
          instalar.disabled = true;
          progresso.textContent = "Começando…";
          try {
            const r = await fetch("/api/modelo-local/instalar", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: "{}" });
            if (!r.ok) throw Error();
          } catch { progresso.textContent = "Não consegui começar. Confira a internet."; instalar.disabled = false; return; }
          const relogio = setInterval(async () => {
            let d;
            try { d = await (await fetch("/api/modelo-local", { cache: "no-store" })).json(); } catch { return; }
            progresso.textContent = d.erro || d.passo || "";
            if (d.estado === "pronto") {
              clearInterval(relogio);
              progresso.textContent = "Instalado ✓ Já aparece na escolha da IA, abaixo.";
              instalar.remove();
              ia().then(pintar).catch(() => {});
            } else if (d.estado === "falhou") {
              clearInterval(relogio);
              instalar.disabled = false;
            }
          }, 1500);
        }, "principal");
      })();
      titulo(p, "VELOCIDADE E CUSTO", "Desempenho", "Escolha um perfil pronto. Vale na próxima conversa, que já é aberta para você.");
      const aviso = cria("div", p, "", "mut");
      const aplicar = async (nome, { modelo, esforco, gratis }) => {
        aviso.textContent = "Aplicando…";
        try {
          if (gratis) {
            const cfg = await (await fetch("/api/config")).json();
            const livre = cfg.vozes.find((v) => v.id.startsWith("edge:")) || cfg.vozes.find((v) => v.id.startsWith("piper:"));
            if (livre) await fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify({ voz: livre.id }) });
          }
          await perfil({ esforco, tamanho: "curto" });
          const o = principal?.getElementById("modeloSolar");
          if (o && modelo) await fetch("/api/solar", { method: "POST", headers: { "Content-Type": "application/json", "X-Solar": "1" }, body: JSON.stringify({ chave: "modelo", valor: modelo }) });
          await fetch("/api/reiniciar", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
          aviso.textContent = "Perfil “" + nome + "” aplicado ✓";
        } catch { aviso.textContent = "Não consegui aplicar tudo."; }
      };
      const g = grade(p);
      for (const [nome, texto, opcoes] of [["Turbo", "Modelo mais rápido e respostas curtas.", { modelo: "haiku", esforco: "low" }],
        ["Econômico (gratuito)", "Voz gratuita, modelo leve e respostas curtas. Gasta menos do seu plano.", { modelo: "haiku", esforco: "low", gratis: true }],
        ["Equilibrado", "O padrão: rápido e com boa qualidade.", { modelo: "sonnet", esforco: "padrão" }],
        ["Caprichado", "Para perguntas difíceis. Mais lento.", { modelo: "opus", esforco: "high" }]]) botao(cartao(g, "Perfil", nome, texto), "Usar", () => aplicar(nome, opcoes), "principal");
      itens(cartao(p, "Sem custo e na hora", "Respondidos no próprio PC, sem o Claude"), ["Hora e data", "Contas e porcentagens: “quanto é 15% de 80”", "Timers: “me lembra em 10 minutos de tirar o bolo”", "Clima e cotações", "Estado do computador", "Moeda, dado e sorteio de número", "Anotar gasto, tarefa, água, sono e notas", "Volume, abrir programa, modo jogo e call"], (t) => t, "");
      itens(cartao(p, "O que continua dependendo de conta", "Custos"), ["As perguntas abertas usam o Claude, pelo seu plano. Não existe modo gratuito para isso.", "Voz Edge (Microsoft) e Piper são gratuitas; Fish Audio e ElevenLabs cobram.", "A escuta por Whisper roda neste computador, sem custo."], (t) => t, "");
    },
    Comandos(p) {
      titulo(p, "AJUDA", "Tudo o que dá pra falar", "Diga “Jarvis” antes. Os marcados com ⚡ respondem na hora.");
      const c = cartao(p), busca = campo(c, "BUSCAR", ""), caixa = cria("div", p);
      const LISTA = [["⚡ Na hora", ["que horas são", "que dia é hoje", "quanto é 15% de 80", "me lembra em 10 minutos de beber água", "timer de 5 minutos", "como está o clima", "qual a cotação do bitcoin", "como está o meu PC", "cara ou coroa", "quantos dias faltam para o natal"]],
        ["⚡ Anotar", ["gastei 30 reais com lanche", "recebi 200 reais", "nova tarefa revisar o contrato", "quais minhas tarefas", "quanto gastei esse mês", "apaga a última anotação", "anota que a reunião mudou", "bebi 2 copos de água", "dormi 7 horas"]],
        ["⚡ Computador", ["volume em 30", "abaixa o Discord", "vou jogar", "entrei na call", "abre o Spotify"]],
        ["Informação", ["bom dia", "como está o mercado financeiro", "notícias de games", "quais os atores de Breaking Bad", "qual a diferença entre SSD e HD", "como faço um bolo de cenoura"]],
        ["Telas", ["abre o Olho de Deus", "mostra o Japão no globo", "reconhecimento facial", "modo (o nome que você criou)"]],
        ["Mensagens", ["manda mensagem para (contato)", "leia as mensagens novas"]]];
      const mostrar = () => {
        caixa.textContent = "";
        const g = grade(caixa);
        for (const [grupo, lista] of LISTA) {
          const achados = lista.filter((t) => t.toLowerCase().includes(busca.value.toLowerCase()));
          if (!achados.length) continue;
          const k = cartao(g, grupo);
          for (const t of achados) botao(k, "“" + t + "”", () => !t.includes("(") && fetch("/api/texto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: t }) }));
        }
      };
      busca.oninput = mostrar; mostrar();
    },
    "Diagnóstico"(p) {
      titulo(p, "SAÚDE DO SISTEMA", "Diagnóstico", "Confere se cada parte está funcionando.");
      const c = cartao(p, "Testes", "Verificação geral"), caixa = cria("div", c);
      const teste = async (nome, fn) => {
        const l = cria("div", caixa, undefined, "linha"), t = cria("div", l); cria("b", t, nome); const r = cria("small", t, "testando…");
        const ini = performance.now();
        try { const msg = await fn(); r.textContent = "✓ " + msg + " · " + Math.round(performance.now() - ini) + " ms"; r.style.color = "#4dffa6"; }
        catch (e) { r.textContent = "✕ " + (e.message || "falhou"); r.style.color = "#ff9db0"; }
      };
      const rodar = async () => {
        caixa.textContent = "";
        await teste("Servidor", async () => { if (!(await fetch("/api/saude")).ok) throw Error("não respondeu"); return "no ar"; });
        await teste("Internet", async () => { await fetch("https://api.open-meteo.com/v1/forecast?latitude=0&longitude=0&current=temperature_2m").then((r) => { if (!r.ok) throw Error(); }); return "conectado"; });
        await teste("Microfone", async () => { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); const n = s.getTracks()[0].label; s.getTracks().forEach((x) => x.stop()); return n || "ok"; });
        await teste("Câmera", async () => { const s = await navigator.mediaDevices.getUserMedia({ video: true }); const n = s.getTracks()[0].label; s.getTracks().forEach((x) => x.stop()); return n || "ok"; });
        await teste("Vozes", async () => { const v = await (await fetch("/api/config")).json(); return v.vozes.length + " disponíveis"; });
        await teste("Serviços", async () => { const d = await (await fetch("/api/hud")).json(); return d.servicos.filter((x) => x[1]).length + " de " + d.servicos.length + " ligados"; });
      };
      botao(c, "Testar de novo", rodar, "principal"); rodar();
    },
    Modos(p) {
      titulo(p, "SEUS ATALHOS", "Modos", "Crie um modo e chame por voz: “Jarvis, modo trabalho”. Ele muda a tela e, se você quiser, já faz um pedido.");
      const modos = async (lista) => {
        const r = await fetch("/api/modos", lista ? { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify(lista) } : { cache: "no-store" });
        if (!r.ok) throw Error();
        return r.json();
      };
      const c = cartao(p, "Novo", "Criar modo");
      const nome = campo(c, "NOME DO MODO", ""); nome.maxLength = 30; nome.placeholder = "trabalho, estudo, cinema…";
      const pedido = area(c, "O QUE ELE DEVE FAZER (opcional)", "", 300);
      pedido.placeholder = "Ex.: abra o Spotify e coloque o volume em 30";
      const cor = escolha(c, "COR DA TELA", [["0", "azul"], ["-30", "ciano"], ["60", "roxo"], ["110", "rosa"], ["150", "vermelho"], ["190", "âmbar"], ["-90", "verde"]]);
      const fechar = escolha(c, "TEMPO DAS JANELAS", [["0.7", "fecham na hora"], ["10", "10 segundos"], ["30", "30 segundos"]]);
      cria("div", c, "PAINÉIS VISÍVEIS NESTE MODO", "chapeu").style.marginTop = "14px";
      const vis = (window.parent.jarvisAjustesVisuais?.PAINEIS || []).map((n) => [n, marca(c, n.charAt(0) + n.slice(1).toLowerCase(), true)]);
      const aviso = cria("div", c, "", "mut");
      const lista = cria("div", cartao(p, "Salvos", "Meus modos"));
      let atuais = [];
      const mostrar = () => {
        lista.textContent = "";
        if (!atuais.length) cria("p", lista, "Nenhum modo criado.", "mut");
        for (const m of atuais) {
          const l = cria("div", lista, undefined, "linha"), t = cria("div", l);
          cria("b", t, "modo " + m.nome); cria("small", t, m.pedido || "só muda a tela");
          botao(l, "Testar tela", () => window.parent.jarvisAjustesVisuais?.salvar(m.visual));
          botao(l, "✕", async () => { atuais = await modos(atuais.filter((x) => x !== m)); mostrar(); });
        }
      };
      botao(c, "Salvar modo", async () => {
        const n = nome.value.trim();
        if (!n) return void (aviso.textContent = "Dê um nome ao modo.");
        try {
          const novo = { nome: n, pedido: pedido.value, visual: { matiz: Number(cor.value), saturacao: 100, fechar: Number(fechar.value), paineis: Object.fromEntries(vis.map(([k, e]) => [k, e.checked])) } };
          atuais = await modos([...atuais.filter((x) => x.nome.toLowerCase() !== n.toLowerCase()), novo]);
          aviso.textContent = atuais.some((x) => x.nome.toLowerCase() === n.toLowerCase()) ? "Salvo. Diga “Jarvis, modo " + n + "”." : "Esse nome é reservado, ou o pedido fala em confirmar. Mude e salve de novo.";
          mostrar();
        } catch { aviso.textContent = "Não consegui salvar."; }
      }, "principal");
      modos().then((l) => { atuais = l; mostrar(); }).catch(() => { lista.textContent = "Não consegui ler os modos."; });
    },
    "Personalização"(p) {
      titulo(p, "DO SEU JEITO", "Personalização", "Marca, cores e o que aparece na tela. Muda na hora.");
      const aj = () => window.parent.jarvisAjustesVisuais;
      if (!principal || !aj()) return void cria("div", p, "Abra o painel pela tela principal para mudar a aparência.", "aviso");
      const a = aj().ler(), g = grade(p), salvar = (k, v) => aj().salvar({ [k]: v });
      const m = cartao(g, "Marca", "Nome na tela");
      for (const [r, k, dica] of [["NOME NA TELA", "marca", "JARVIS"], ["SUBTÍTULO", "sub", "ASSISTENTE DE IA"]]) { const c = campo(m, r, a[k]); c.placeholder = dica; c.maxLength = 30; c.onchange = () => salvar(k, c.value.trim()); }
      const cor = cartao(g, "Cor", "Tema da interface");
      for (const [nome, matiz, sat] of [["Azul original", 0, 100], ["Ciano", -30, 110], ["Roxo", 60, 100], ["Rosa", 110, 100], ["Vermelho", 150, 110], ["Âmbar", 190, 120], ["Verde", -90, 100], ["Grafite", 0, 15]]) botao(cor, nome, () => { aj().salvar({ matiz, saturacao: sat }); }, a.matiz === matiz && a.saturacao === sat ? "on" : "");
      for (const [r, k, min, max] of [["AJUSTE FINO DA COR", "matiz", -180, 180], ["INTENSIDADE", "saturacao", 0, 180]]) { const c = campo(cor, r, a[k], "range"); c.min = min; c.max = max; c.value = a[k]; c.oninput = () => salvar(k, Number(c.value)); }
      const tela = cartao(g, "Tela", "Painéis visíveis");
      for (const nome of aj().PAINEIS) { const x = marca(tela, nome.charAt(0) + nome.slice(1).toLowerCase(), a.paineis[nome] !== false); x.onchange = () => aj().salvar({ paineis: { ...aj().ler().paineis, [nome]: x.checked } }); }
      const c = cartao(g, "Comportamento", "Leitura e fundo");
      const fc = escolha(c, "FECHAR A JANELA DEPOIS DA FALA", [["0.7", "na hora"], ["4", "4 segundos"], ["10", "10 segundos"], ["30", "30 segundos"]], String(a.fechar));
      fc.onchange = () => salvar("fechar", Number(fc.value));
      const fonte = campo(c, "TAMANHO DA LETRA DOS PAINÉIS (%)", a.fonte, "range"); fonte.min = 85; fonte.max = 135; fonte.value = a.fonte; fonte.oninput = () => salvar("fonte", Number(fonte.value));
      const gr = marca(c, "Grade no fundo", a.grade); gr.onchange = () => salvar("grade", gr.checked);
      const rl = escolha(c, "RELÓGIO DE DESCANSO", [["0", "desligado"], ["2", "depois de 2 minutos parado"], ["5", "depois de 5 minutos"], ["15", "depois de 15 minutos"]], String(a.relogio || 0));
      rl.onchange = () => salvar("relogio", Number(rl.value));
    },
    Personalidade(p) {
      titulo(p, "ASSISTENTE", "Personalidade e desempenho", "Como ele se chama, como fala e quanto capricha.");
      formularioPerfil(p, (corpo, d) => {
        const g = grade(corpo), a = cartao(g, "Identidade", "Nome e jeito");
        const assistente = campo(a, "NOME DO ASSISTENTE (vazio = Jarvis)", d.assistente); assistente.maxLength = 24;
        const tom = escolha(a, "TOM", [["mordomo", "mordomo britânico (original)"], "profissional", "amigável", "direto", "técnico"], d.tom);
        const b = cartao(g, "Respostas", "Tamanho e velocidade");
        const tamanho = escolha(b, "TAMANHO", ["curto", "médio", "detalhado"], d.tamanho);
        const humor = escolha(b, "HUMOR", ["leve", "nenhum", "muito"], d.humor);
        const esforco = escolha(b, "CAPRICHO DO MODELO", [["padrão", "padrão"], ["low", "mais rápido"], ["medium", "equilibrado"], ["high", "mais caprichado (mais lento)"]], d.esforco);
        const c = cartao(corpo, "Contexto", "Sobre você e regras");
        const sobre_voce = area(c, "O QUE ELE DEVE SABER SOBRE VOCÊ", d.sobre_voce, 800);
        const regras = area(c, "REGRAS QUE ELE DEVE SEGUIR", d.regras, 1200);
        const proibido = area(c, "ASSUNTOS PROIBIDOS", d.proibido, 600);
        return { assistente, tom, tamanho, humor, esforco, sobre_voce, regras, proibido };
      });
    },
    Empresa(p) {
      titulo(p, "NEGÓCIOS", "Empresa", "Para usar o assistente dentro de uma empresa: ele responde com base no que estiver aqui.");
      formularioPerfil(p, (corpo, d) => {
        const c = cartao(corpo, "Modo", "Uso");
        const uso = escolha(c, "ESTE ASSISTENTE É PARA", [["pessoal", "uso pessoal"], ["empresa", "uma empresa"]], d.uso);
        const g = grade(corpo), a = cartao(g, "Dados", "A empresa");
        const [empresa, ramo, site, horario, contato] = [["NOME DA EMPRESA", "empresa"], ["RAMO", "ramo"], ["SITE", "site"], ["HORÁRIO DE ATENDIMENTO", "horario"], ["CONTATO", "contato"]].map(([r, k]) => campo(a, r, d[k]));
        const b = cartao(g, "Conhecimento", "O que ele precisa saber");
        const produtos = area(b, "PRODUTOS E SERVIÇOS", d.produtos, 1500);
        const perguntas = area(b, "PERGUNTAS FREQUENTES E RESPOSTAS", d.perguntas, 2500);
        return { uso, empresa, ramo, site, horario, contato, produtos, perguntas };
      });
    },
    "Backup e clientes"(p) {
      titulo(p, "IMPLANTAÇÃO", "Backup e clientes", "Leve a configuração para outro computador. Chaves, senhas, rostos, mensagens e dados pessoais não entram no arquivo.");
      const c = cartao(p, "Configuração", "Exportar ou importar"), aviso = cria("div", c, "", "mut");
      botao(c, "Exportar configuração", async () => {
        try {
          const [pf, br] = await Promise.all([perfil(), fetch("/api/briefing-config").then((r) => r.json())]);
          delete br.ical; delete br.nome; delete pf.sobre_voce;
          const visual = window.parent.jarvisAjustesVisuais?.ler() || {};
          baixar("jarvis-configuracao.json", JSON.stringify({ versao: 1, perfil: pf, briefing: br, visual }, null, 2), "application/json");
          aviso.textContent = "Arquivo gerado.";
        } catch { aviso.textContent = "Não consegui exportar."; }
      }, "principal");
      const arq = campo(c, "IMPORTAR ARQUIVO", "", "file"); arq.accept = ".json";
      arq.onchange = async () => {
        try {
          const d = JSON.parse(await arq.files[0].text());
          if (d.versao !== 1) throw Error();
          if (!confirm("Substituir a personalidade, a empresa, o briefing e o visual pelos do arquivo?")) return;
          await perfil(d.perfil || {});
          const { ical, nome, ...br } = d.briefing || {};
          await fetch("/api/briefing-config", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify(br) });
          const v = d.visual || {};
          window.parent.jarvisAjustesVisuais?.salvar(Object.fromEntries(["nome", "marca", "sub", "matiz", "saturacao", "grade", "fonte", "fechar", "paineis"].filter((k) => k in v).map((k) => [k, v[k]])));
          aviso.textContent = "Configuração importada. Abra uma conversa nova para valer.";
        } catch { aviso.textContent = "Arquivo inválido."; }
      };
      itens(cartao(p, "Antes de entregar a um cliente", "Lista de entrega"), ["Cada cliente precisa da própria conta do Claude ou chave de API; a sua assinatura não pode ser revendida.",
        "Nunca copie a sua pasta .estado, o arquivo .env nem o jarvis_dm.py: eles têm suas sessões, chaves e token.",
        "Verifique as licenças das vozes (Fish Audio, ElevenLabs, Piper) para uso comercial.",
        "“JARVIS” e a voz do filme são marcas de terceiros: venda com outro nome (campo Marca) e outra voz.",
        "O WhatsApp por Baileys não é oficial e pode banir o número; para empresa use a API oficial.",
        "Reconhecimento facial e mensagens são dados pessoais: peça consentimento (LGPD)."], (t) => t, "");
    },
  };
};
