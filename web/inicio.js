// "Primeiros passos": configuração assistida, no visual dos vídeos. Só no PC.
// Abre sozinha uma vez; depois pelo menu "Telas" (window.abrirInicio).
(() => {
  if (window.CELULAR) return;
  const cria = (tag, cls, pai, texto) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined) e.textContent = texto;
    pai?.appendChild(e);
    return e;
  };
  const botao = (pai, texto, fn, cls = "") => { const b = cria("button", cls, pai, texto); b.type = "button"; b.onclick = fn; return b; };
  const ler = (chave, padrao) => { try { return JSON.parse(localStorage.getItem(chave)) || padrao; } catch { return padrao; } };
  const gravar = (chave, valor) => { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch {} };
  const pedir = async (url, corpo) => {
    const r = await fetch(url, corpo && { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify(corpo) });
    if (!r.ok) throw Error(r.status);
    return r.json();
  };
  const perfil = () => ler("jarvis.perfil", { nome: "", trato: "Senhor", cidade: "" });
  // nome e cidade valem também pro painel "Hoje"
  const salvarPerfil = (p) => {
    gravar("jarvis.perfil", p);
    const db = ler("orbita.v1", { rows: [] });
    if (p.nome) db.name = p.nome;
    if (p.cidade) db.city = p.cidade;
    gravar("orbita.v1", db);
  };

  const hospede = document.createElement("div");
  const raiz = hospede.attachShadow({ mode: "open" });
  let tela = null, etapa = 0, alvo = 1;
  const pessoa = () => window.jarvisRosto?.pessoas().find((x) => x.id === alvo) || { id: 1, ...perfil() };
  const vistas = new Set();

  const campo = (pai, rotulo, valor, aoMudar, dica) => {
    const l = cria("label", "", pai, rotulo), i = cria("input", "", l);
    i.value = valor || ""; i.maxLength = 60; if (dica) i.placeholder = dica;
    i.oninput = () => aoMudar(i.value.trim());
  };
  const servicos = async (caixa) => {
    cria("p", "mut", caixa, "Verificando…");
    try {
      const d = await pedir("/api/hud");
      caixa.textContent = "";
      for (const [nome, ok] of d.servicos) {
        const l = cria("div", "linha", caixa);
        cria("span", "", l, nome); cria("em", ok ? "sim" : "nao", l, ok ? "● ONLINE" : "● PARADO");
      }
    } catch { caixa.textContent = "Não consegui ler os serviços. O servidor está ligado?"; }
  };

  const original = (id) => document.getElementById(id);
  // liga/desliga ou escolhe um ajuste que já existe na tela, sem duplicar a lógica dele
  const ajuste = (pai, rotulo, id) => {
    const o = original(id);
    if (!o) return;
    const marca = o.type === "checkbox", l = cria("label", marca ? "marca" : "", pai, rotulo);
    let e;
    if (o.tagName === "SELECT") { e = cria("select", "", l); for (const x of o.options) e.add(new Option(x.text, x.value)); }
    else { e = cria("input", "", l); e.type = o.type; for (const k of ["min", "max", "step"]) if (o[k]) e[k] = o[k]; }
    if (marca) e.checked = o.checked; else e.value = o.value;
    e[o.type === "range" || o.type === "color" ? "oninput" : "onchange"] = () => {
      if (marca) o.checked = e.checked; else o.value = e.value;
      if (o.oninput) o.dispatchEvent(new Event("input", { bubbles: true }));
      if (o.onchange) o.dispatchEvent(new Event("change", { bubbles: true }));
    };
  };
  const briefing = async (c, montar) => {
    const caixa = cria("div", "", c, "Carregando…");
    try {
      const cfg = await pedir("/api/briefing-config");
      caixa.textContent = "";
      const ler = montar(caixa, cfg), aviso = cria("span", "mut", null);
      botao(cria("div", "fila", caixa), "Salvar", async () => {
        try { await pedir("/api/briefing-config", ler()); aviso.textContent = "Salvo ✓"; } catch { aviso.textContent = "Não consegui salvar."; }
      }, "principal").after(aviso);
    } catch { caixa.textContent = "Não consegui ler a configuração."; }
  };
  const lista = (v) => v.split(",").map((x) => x.trim()).filter(Boolean);
  const entrada = (pai, rotulo, valor, dica) => { const l = cria("label", "", pai, rotulo), i = cria("input", "", l); i.value = valor ?? ""; if (dica) i.placeholder = dica; return i; };
  const noPainel = (aba) => { fechar(); window.abrirPainel?.(aba); };

  const BASE = [
    ["Boas-vindas", "Olá! Vamos deixar o JARVIS pronto.", (c) => {
      cria("p", "", c, "Em poucos minutos definimos como devo chamar você, minha voz e o que está conectado. As etapas podem ficar para depois.");
      const este = cria("div", "bloco", c);
      cria("b", "", este, "ESTE COMPUTADOR");
      cria("p", "mut", este, "Windows · " + (navigator.hardwareConcurrency || "?") + " núcleos");
    }],
    ["Seu perfil", "Quem é você", (c) => {
      const R = window.jarvisRosto;
      cria("p", "rot", c, "Quem estou configurando");
      const quem = cria("div", "fila", c);
      for (const x of R?.pessoas() || []) botao(quem, x.nome || "Pessoa " + x.id, () => { alvo = x.id; desenhar(); }, x.id === alvo ? "on" : "");
      botao(quem, "＋ Outra pessoa", async () => {
        if (R.temCodigo() && !(await R.conferirCodigo(prompt("Código do JARVIS para adicionar alguém:") || ""))) return;
        alvo = R.salvarPessoa({ nome: "" }); desenhar();
      });
      const p = pessoa();
      const muda = (k) => (v) => {
        p[k] = v;
        R?.salvarPessoa({ id: p.id, [k]: v });
        if (p.id === 1) salvarPerfil({ nome: p.nome, trato: p.trato, cidade: p.cidade });
      };
      campo(c, "Nome", p.nome, muda("nome"));
      cria("p", "rot", c, "Como prefere ser tratado");
      const grupo = cria("div", "fila", c);
      for (const trato of ["Senhor", "Senhora"]) {
        const b = botao(grupo, trato, () => { muda("trato")(trato); for (const x of grupo.children) x.classList.toggle("on", x === b); }, p.trato === trato ? "on" : "");
      }
      campo(c, "Cidade", p.cidade, muda("cidade"), "Ex.: Belo Horizonte");
    }],
    ["Voz", "Escolha a minha voz", async (c) => {
      const lista = cria("div", "grade", c);
      try {
        const cfg = await pedir("/api/config");
        for (const v of cfg.vozes) {
          const b = botao(lista, "", async () => {
            try { await pedir("/api/config", { voz: v.id }); for (const x of lista.children) x.classList.toggle("on", x === b); }
            catch { cria("p", "mut", c, "Não consegui salvar a voz."); }
          }, v.id === cfg.voz ? "on" : "");
          cria("b", "", b, v.nome); cria("small", "", b, v.descricao || "");
        }
      } catch { lista.textContent = "Não consegui carregar as vozes."; }
    }],
    ["Face ID e código", "Desbloqueio por rosto", (c) => {
      const p = pessoa(), pronto = window.jarvisRosto?.cadastrado(p.id);
      cria("p", "", c, pronto ? "O rosto de " + (p.nome || "quem está sendo configurado") + " já está cadastrado." : "Cadastre o rosto de " + (p.nome || "quem está sendo configurado") + " para eu reconhecer ao abrir. Tudo roda aqui.");
      cria("p", "mut", c, "Quem tiver o rosto cadastrado vê o que o JARVIS mostra. Não substitui a senha do Windows.");
      const fila = cria("div", "fila", c);
      botao(fila, pronto ? "Refazer cadastro" : "Cadastrar rosto", () => window.jarvisRosto?.cadastrar(p.id), "principal");
      botao(fila, "Código e animações", () => noPainel("Segurança"));
    }],
    ["Aparência", "Do seu jeito", (c) => {
      cria("p", "mut", c, "Muda na hora, atrás desta janela. Dá pra ajustar depois no Painel.");
      ajuste(c, "Interface", "skin"); ajuste(c, "Cor da orbe e dos avisos", "tone");
      ajuste(c, "Tamanho da orbe", "tamanho"); ajuste(c, "Brilho", "brilhoSolar"); ajuste(c, "Rotação", "ritmo");
    }],
    ["Escuta", "Como eu ouço você", (c) => {
      window.jarvisAjustes?.();
      cria("p", "mut", c, "Com mãos livres o microfone fica ligado esperando o meu nome; a transcrição é feita neste computador.");
      ajuste(c, "Mãos livres: atender quando ouvir “Jarvis”", "livreSolar");
      ajuste(c, "Sempre ouvindo (atende sem o nome)", "sempreSolar");
      ajuste(c, "Volume da resposta", "volSolar"); ajuste(c, "Estilo de voz", "estilo");
    }],
    ["Sua marca", "Nome, cor e jeito", (c) => {
      const aj = window.jarvisAjustesVisuais;
      if (!aj) return void cria("p", "mut", c, "Disponível na tela principal.");
      const a = aj.ler();
      const marca = entrada(c, "Nome na tela", a.marca, "JARVIS"); marca.onchange = () => aj.salvar({ marca: marca.value.trim().slice(0, 30) });
      const nome = entrada(c, "Outro nome para chamar (além de Jarvis)", a.nome, "ex.: Sofia"); nome.onchange = () => aj.salvar({ nome: nome.value.trim().slice(0, 24) });
      cria("p", "mut", c, "O novo nome passa a acordar depois de reabrir o JARVIS.");
      cria("p", "rot", c, "Cor da interface");
      const fila = cria("div", "fila", c);
      for (const [rotulo, matiz] of [["Azul", 0], ["Ciano", -30], ["Roxo", 60], ["Rosa", 110], ["Âmbar", 190], ["Verde", -90]]) botao(fila, rotulo, () => aj.salvar({ matiz, saturacao: 100 }));
      botao(cria("div", "fila", c), "Personalidade e empresa no Painel", () => noPainel("Personalidade"));
    }],
    ["Desempenho", "Rapidez e custo", (c) => {
      cria("p", "", c, "Horas, contas, clima, cotações, timers e anotações saem na hora, sem custo. As perguntas abertas usam o Claude.");
      const fila = cria("div", "fila", c);
      botao(fila, "Escolher perfil (turbo, gratuito…)", () => noPainel("Desempenho"), "principal");
      botao(fila, "Ver todos os comandos", () => noPainel("Comandos"));
    }],
    ["Seu dia", "Notícias, clima e bom dia", (c) => briefing(c, (p, cfg) => {
      const assuntos = entrada(p, "Assuntos das notícias (separados por vírgula)", cfg.assuntos.join(", "), "tecnologia, games, futebol");
      const sites = entrada(p, "Sites preferidos (vazio libera todos)", cfg.sites.join(", "), "g1.globo.com");
      const cidade = entrada(p, "Cidade do clima", cfg.cidade);
      cria("p", "rot", p, "O que entra no “bom dia”");
      const fila = cria("div", "fila", p), modulos = new Set(cfg.modulos);
      for (const m of ["agenda", "mensagens", "noticias", "clima", "mercado"]) {
        const b = botao(fila, m, () => { modulos.has(m) ? modulos.delete(m) : modulos.add(m); b.classList.toggle("on", modulos.has(m)); }, modulos.has(m) ? "on" : "");
      }
      return () => ({ assuntos: lista(assuntos.value), sites: lista(sites.value), cidade: cidade.value, modulos: [...modulos] });
    })],
    ["Agenda", "Seus compromissos", (c) => briefing(c, (p, cfg) => {
      cria("p", "", p, "Para eu ler os compromissos, cole o endereço iCal secreto da sua agenda.");
      cria("p", "mut", p, "Google Agenda → Configurações da agenda → Endereço secreto em formato iCal. Fica neste computador e é só para leitura.");
      const ical = entrada(p, "Endereço iCal", cfg.ical, "https://…");
      return () => ({ ical: ical.value });
    })],
    ["Conexões", "O que dá pra ligar", (c) => {
      const caixa = cria("div", "rola", c);
      window.desenharConexoes?.(caixa, (aba) => { if (aba === "Briefing") { etapa = ETAPAS.findIndex((x) => x[0] === "Seu dia"); desenhar(); } });
    }],
    ["Permissões", "Microfone e câmera", (c) => {
      const saida = cria("p", "mut", c, "Toque para o navegador pedir a permissão. Nada é gravado aqui.");
      const fila = cria("div", "fila", c);
      for (const [rotulo, pedido] of [["Testar microfone", { audio: true }], ["Testar câmera", { video: true }]]) {
        botao(fila, rotulo, async () => {
          try {
            const s = await navigator.mediaDevices.getUserMedia(pedido);
            const nome = s.getTracks()[0].label;
            s.getTracks().forEach((t) => t.stop());
            saida.textContent = "Funcionando: " + nome;
          } catch { saida.textContent = "Sem acesso. Libere no cadeado da barra de endereço, ou o aparelho não existe."; }
        });
      }
    }],
    ["Privacidade", "O que fica onde", (c) => {
      for (const t of ["Lembretes, mensagens recebidas e registros ficam neste computador, na pasta .estado.",
        "O que você pede é enviado ao Claude para ser respondido.",
        "A voz escolhida pode ser gerada num serviço de fora (Microsoft, ElevenLabs ou Fish Audio). O Faber roda aqui.",
        "Ações que enviam, apagam ou publicam passam pela trava e pedem confirmação, salvo no modo combate."]) cria("p", "item", c, t);
    }],
    ["Como usar", "Fale comigo", (c) => {
      for (const t of ["Diga “Jarvis” e o pedido, ou segure a barra de espaço.", "“Jarvis, bom dia” traz o resumo com os cartões.",
        "“Volume em 30”, “abaixa o Discord”, “vou jogar GTA”, “entrei na call”.", "Tecla End: sempre ouvindo. Botão redondo: falar e parar."]) cria("p", "item", c, t);
    }],
    ["Pronto", "Tudo certo", (c) => {
      const p = perfil();
      cria("p", "", c, ("Às suas ordens, " + (pessoa().trato || "Senhor") + " " + (pessoa().nome || "")).trim() + ".");
      botao(c, "Abrir o painel completo", () => noPainel("Visão geral"));
      botao(c, "Entrar no JARVIS", fechar, "principal");
    }],
  ];

  // Só na cópia do cliente: explicação simples, cadastro da voz e modelo local opcional
  const DO_CLIENTE = {
    antes: ["Antes de começar", "O que é o JARVIS", (c) => {
      cria("p", "", c, "O JARVIS é um assistente de voz. Você fala, ele responde e pode fazer tarefas no computador, como abrir programas, ler a sua agenda e trazer as notícias.");
      cria("p", "", c, "Esta configuração leva uns cinco minutos. Dá para pular qualquer etapa e voltar depois pelo menu Telas.");
      cria("p", "mut", c, "Ações que enviam, apagam ou mudam alguma coisa sempre pedem a sua confirmação antes.");
    }],
    voz: ["Sua voz", "Só eu obedeço à sua voz", (c) => {
      cria("p", "", c, "Eu só respondo a quem tem a voz cadastrada. Vamos gravar três a cinco frases, cada uma com cerca de cinco segundos.");
      cria("p", "mut", c, "Fale do jeito normal, em um lugar com pouco barulho. Pode ser qualquer frase, por exemplo:");
      const lista = cria("ul", "item", c);
      for (const f of ["“Abre a minha agenda”", "“Qual é a previsão do tempo?”", "“Me lembra de beber água”", "“Quanto está o dólar?”"]) cria("li", "", lista, f);
      const saida = cria("p", "mut", c, "Verificando…");
      const fila = cria("div", "fila", c);
      const gravarFrase = botao(fila, "Gravar frase", () => gravarUma(), "principal");
      const concluir = botao(fila, "Concluir cadastro", () => concluirCadastro());
      concluir.hidden = true;
      let feitas = 0;
      const gravarUma = async () => {
        gravarFrase.disabled = true;
        saida.textContent = "Gravando… fale agora, por cinco segundos.";
        try {
          const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
          const partes = [], rec = new MediaRecorder(fluxo);
          rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
          const parou = new Promise((ok) => { rec.onstop = ok; });
          rec.start();
          await new Promise((ok) => setTimeout(ok, 5000));
          rec.stop();
          await parou;
          fluxo.getTracks().forEach((t) => t.stop());
          const r = await fetch("/api/voz-cliente/amostra", { method: "POST", headers: {"X-Jarvis-Visual":"1"}, body: new Blob(partes, { type: rec.mimeType || "audio/webm" }) });
          if (!r.ok) {
            const erro = await r.json().catch(() => ({}));
            saida.textContent = erro.erro === "curta" ? "Não ouvi fala suficiente. Tente de novo, mais perto do microfone." : "Não consegui ler o áudio. Tente de novo.";
            return;
          }
          feitas = (await r.json()).amostras;
          saida.textContent = feitas + " de 3 frases gravadas." + (feitas >= 3 ? " Pode concluir, ou gravar mais." : "");
          concluir.hidden = feitas < 3;
        } catch {
          saida.textContent = "Sem acesso ao microfone. Libere no navegador ou confira o aparelho.";
        } finally {
          gravarFrase.disabled = false;
        }
      };
      const concluirCadastro = async () => {
        concluir.disabled = true;
        try {
          const r = await fetch("/api/voz-cliente/concluir", { method: "POST", headers: {"X-Jarvis-Visual":"1"} });
          if (!r.ok) throw Error(r.status);
          saida.textContent = "Voz cadastrada. Agora só eu obedeço à sua voz.";
          concluir.hidden = true;
          feitas = 0;
        } catch {
          saida.textContent = "Não consegui cadastrar. Grave pelo menos três frases e tente de novo.";
        } finally {
          concluir.disabled = false;
        }
      };
      fetch("/api/voz-cliente", { cache: "no-store" }).then((r) => r.json()).then((d) => {
        saida.textContent = d.cadastrada ? "Sua voz já está cadastrada. Grave de novo só se quiser refazer." : "Ainda não há voz cadastrada.";
      }).catch(() => { saida.textContent = "Não consegui verificar o cadastro."; });
    }],
    local: ["Modelo local", "Conversar sem internet (opcional)", (c) => {
      cria("p", "", c, "Além do Claude e do Gemini, o JARVIS pode usar um modelo que roda dentro do seu computador: sem internet e sem custo por pergunta.");
      cria("p", "mut", c, "Ele usa bastante memória e processador e ocupa cerca de 2 GB de disco. Instale só se o seu PC tiver pelo menos 8 GB de memória. Se não quiser, pule esta etapa.");
      const saida = cria("p", "mut", c, "Verificando…");
      const fila = cria("div", "fila", c);
      let timer = null;
      const mostrar = (d) => {
        if (d.estado === "pronto") { saida.textContent = "Instalado. Ele já aparece na escolha da IA, no Painel, em Desempenho."; instalar.hidden = true; return true; }
        if (d.estado === "falhou") { saida.textContent = d.erro; instalar.disabled = false; return true; }
        if (d.estado === "baixando" || d.estado === "instalando") { saida.textContent = d.passo + "… isso pode levar alguns minutos."; return false; }
        return null;
      };
      const acompanhar = () => {
        clearInterval(timer);
        timer = setInterval(async () => {
          if (!c.isConnected) return clearInterval(timer);
          try { if (mostrar(await (await fetch("/api/modelo-local", { cache: "no-store" })).json())) clearInterval(timer); } catch {}
        }, 2000);
      };
      const instalar = botao(fila, "Instalar o modelo local", async () => {
        if (!confirm("Vou instalar o Ollama e baixar o modelo de conversa, cerca de 2 GB. Confirma?")) return;
        instalar.disabled = true;
        try {
          const r = await fetch("/api/modelo-local/instalar", { method: "POST", headers: {"X-Jarvis-Visual":"1"} });
          if (!r.ok) throw Error();
          acompanhar();
        }
        catch { saida.textContent = "Não consegui iniciar a instalação."; instalar.disabled = false; }
      }, "principal");
      fetch("/api/modelo-local", { cache: "no-store" }).then((r) => r.json()).then((d) => {
        if (mostrar(d) !== null) { if (d.estado !== "pronto" && d.estado !== "falhou") acompanhar(); return; }
        if (d.instalado) { saida.textContent = "Já está instalado e disponível na escolha da IA."; instalar.hidden = true; }
        else saida.textContent = "Ainda não instalado. Esta etapa é opcional.";
      }).catch(() => { saida.textContent = "Não consegui verificar o modelo."; });
    }],
  };
  let ETAPAS = BASE;
  const montarEtapas = (cliente) => {
    if (!cliente) return BASE;
    const i = BASE.findIndex((e) => e[0] === "Privacidade");
    return [DO_CLIENTE.antes, ...BASE.slice(0, i), DO_CLIENTE.voz, DO_CLIENTE.local, ...BASE.slice(i)];
  };

  function desenhar() {
    tela.textContent = "";
    const topo = cria("header", "", tela);
    cria("strong", "", topo, "JARVIS"); cria("span", "", topo, "· ASSISTENTE DE IA");
    const tit = cria("div", "tit", topo); cria("small", "", tit, "CONFIGURAÇÃO ASSISTIDA"); cria("b", "", tit, "Primeiros passos");
    botao(topo, "✕ Voltar ao JARVIS", fechar, "sair");
    const lado = cria("nav", "", tela);
    cria("small", "", lado, "PROGRESSO DA CONFIGURAÇÃO");
    cria("b", "", lado, "ETAPA " + String(etapa + 1).padStart(2, "0") + " / " + String(ETAPAS.length).padStart(2, "0"));
    cria("i", "barra", lado).style.setProperty("--p", ((etapa + 1) / ETAPAS.length) * 100 + "%");
    cria("small", "", lado, "ROTEIRO DO SISTEMA");
    vistas.add(etapa);
    ETAPAS.forEach(([nome], i) => botao(lado, (vistas.has(i) && i !== etapa ? "✓ " : String(i + 1).padStart(2, "0")) + "  " + nome, () => { etapa = i; desenhar(); }, i === etapa ? "on" : ""));
    const painel = cria("main", "", tela);
    cria("small", "", painel, "ETAPA " + String(etapa + 1).padStart(2, "0"));
    cria("h2", "", painel, ETAPAS[etapa][0]);
    const cartao = cria("div", "cartao", painel);
    cria("h3", "", cartao, ETAPAS[etapa][1]);
    ETAPAS[etapa][2](cria("div", "", cartao));
    const rodape = cria("div", "rodape", painel);
    if (etapa) botao(rodape, "← Voltar", () => { etapa--; desenhar(); });
    else cria("span", "", rodape);
    if (etapa < ETAPAS.length - 1) botao(rodape, "Próximo →", () => { etapa++; desenhar(); }, "principal");
  }

  function fechar() { gravar("jarvis.inicio-visto", true); hospede.remove(); }
  window.abrirInicio = async () => {
    etapa = 0;
    let cliente = false;
    try { cliente = !!(await (await fetch("/api/ia", { cache: "no-store" })).json()).cliente; } catch {}
    ETAPAS = montarEtapas(cliente);
    document.body.appendChild(hospede);
    desenhar();
  };

  cria("style", "", raiz).textContent = `
  :host{position:fixed;inset:0;z-index:200;font:14px/1.55 'Segoe UI',system-ui,sans-serif;color:#dff4ff}
  .tela{position:absolute;inset:0;display:grid;grid-template:64px 1fr / 250px 1fr;overflow:auto;
    background-image:linear-gradient(#4daaff14 1px,transparent 1px),linear-gradient(90deg,#4daaff14 1px,transparent 1px),radial-gradient(ellipse at 60% 30%,#0b4fc4,#021a55 45%,#010a24);background-size:46px 46px,46px 46px,100% 100%}
  header{grid-column:1/3;display:flex;align-items:center;gap:12px;padding:0 22px;border-bottom:1px solid #27d3fc55}
  header strong{letter-spacing:.3em;font-size:18px} header>span{font:600 10px Consolas;letter-spacing:.2em;color:#35d8ff}
  .tit{margin-left:auto;text-align:right}.tit b{display:block}
  small{font:600 9.5px Consolas,monospace;letter-spacing:.2em;color:#5ee4ff;display:block}
  nav{margin:14px 0 14px 18px;max-height:calc(100vh - 100px);overflow:auto;padding:14px;border:1px solid #27d3fc40;border-radius:10px;background:#04184ab0;display:flex;flex-direction:column;gap:5px;align-self:start}
  .barra{height:3px;background:linear-gradient(90deg,#35d8ff var(--p),#12407e var(--p));margin-bottom:8px}
  button{font:inherit;color:inherit;background:#06225599;border:1px solid #27d3fc33;border-radius:8px;padding:8px 12px;cursor:pointer;text-align:left}
  button:hover{border-color:#35d8ff}button.on{background:#0d4ea8;border-color:#5ee4ff}
  .principal{background:#27d3fc;color:#04163c;font-weight:700;border-color:#27d3fc}
  main{padding:18px 26px;max-width:820px}h2{margin:2px 0 14px}h3{margin:0 0 10px}
  .cartao{border:1px solid #27d3fc55;border-radius:12px;background:#061f5ccc;padding:20px;box-shadow:0 0 26px #27d3fc26}
  .bloco{border:1px solid #27d3fc33;border-radius:9px;padding:10px 14px;margin-top:14px}
  .mut{color:#9cc0e0}.rot{margin:12px 0 4px}
  label{display:block;margin:12px 0}input{display:block;width:100%;max-width:360px;margin-top:4px;padding:9px 11px;border-radius:8px;border:1px solid #27d3fc55;background:#031438;color:#fff;font:inherit}
  .fila{display:flex;gap:10px;flex-wrap:wrap}.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;max-height:46vh;overflow:auto}
  .grade b{display:block}.grade small{letter-spacing:0;color:#9cc0e0}
  .linha{display:flex;justify-content:space-between;border-top:1px solid #27d3fc22;padding:7px 0}em{font:600 11px Consolas;font-style:normal}.sim{color:#4dffa6}.nao{color:#8fa4c8}
  .item{border-top:1px solid #27d3fc22;padding:8px 0;margin:0}
  select{display:block;width:100%;max-width:360px;margin-top:4px;padding:9px 11px;border-radius:8px;border:1px solid #27d3fc55;background:#031438;color:#fff;font:inherit}
  input[type=range]{padding:0;border:0;background:none;accent-color:#35d8ff}input[type=color]{width:74px;height:36px;padding:3px}
  .marca{display:flex;justify-content:space-between;gap:12px;align-items:center;max-width:420px}.marca input{width:20px;height:20px;margin:0;accent-color:#35d8ff;order:2}
  .rola{max-height:52vh;overflow:auto}.conexoes{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:9px}
  .conexao{display:flex;gap:10px;border:1px solid #27d3fc33;border-radius:10px;padding:10px}.conexao.ligada{border-color:#4dffa677}
  .conexao .ci{font-size:21px}.conexao b,.conexao small,.conexao em{display:block}.conexao small{letter-spacing:0;color:#9cc0e0;font:12px 'Segoe UI'}
  .conexao em{color:#8fa4c8;margin-top:3px;font-size:10px}.conexao.ligada em{color:#4dffa6}.conexao p{margin:4px 0 0;font-size:11.5px;color:#ffe3a8}
  .conexao .botao{margin-top:6px;font-size:11px;padding:4px 10px}
  .rodape{display:flex;justify-content:space-between;margin-top:14px}.sair{margin-left:18px;font-size:12px}
  @media(max-width:860px){.tela{grid-template:auto auto 1fr / 1fr}header{grid-column:1}nav{margin:12px}}`;
  tela = cria("div", "tela", raiz);
  if (!ler("jarvis.inicio-visto", false)) window.abrirInicio();
})();
