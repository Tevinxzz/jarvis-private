// Cartões do "bom dia" como no vídeo: o do assunto atual grande no meio, os anteriores numa fileira embaixo,
// com o anel atrás. Só em tela larga, no modo voz. Texto de sites e mensagens entra só por textContent.
(() => {
  if (window.CELULAR) return;
  const anterior = window.jarvisCartao;
  const cria = (tag, cls, pai, texto) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined) e.textContent = texto;
    pai?.appendChild(e);
    return e;
  };
  const hospede = document.createElement("div");
  const raiz = hospede.attachShadow({ mode: "open" });
  cria("style", "", raiz).textContent = `
  :host{position:fixed;inset:0;z-index:101;pointer-events:none;font-family:'Segoe UI',system-ui,sans-serif;color:#eef9ff;opacity:0;transition:opacity .45s}
  :host(.on){opacity:1}
  /* o cartão atual ocupa só a faixa do meio; os anteriores viram miniaturas numa fileira própria, sem sobrepor */
  .palco{position:absolute;left:50%;transform:translateX(-50%);top:112px;bottom:190px;width:min(560px,44vw);display:flex;flex-direction:column;align-items:stretch;justify-content:center}
  .fila{position:absolute;left:0;right:0;bottom:96px;height:74px;display:flex;gap:10px;justify-content:center;padding:0 16px}
  .c{border:1px solid #2fb8ff99;border-radius:14px;background:linear-gradient(155deg,#0b3a86f2,#04153ff2 60%,#072c6cf2);
    box-shadow:0 0 34px #1d9bff55,inset 0 1px 14px #4fc3ff33;padding:16px 18px;overflow:hidden}
  .palco .c{animation:sobe .5s cubic-bezier(.2,.85,.2,1);max-height:100%;min-height:0;box-sizing:border-box}
  .mini{box-sizing:border-box;flex:0 1 210px;min-width:0;height:74px;display:flex;gap:10px;align-items:center;padding:8px 12px;border:1px solid #2fb8ff77;border-radius:12px;background:linear-gradient(155deg,#0b3a86e6,#04153fe6);box-shadow:0 0 18px #1d9bff33;animation:sobe .4s ease-out}
  .mini div{min-width:0}.mini .k,.mini .t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mini .t{font-size:13px}
  .item2{display:flex;gap:10px}.item2 b.n{flex:none;white-space:nowrap;margin:0}.item2 a{pointer-events:auto;color:inherit;text-decoration:none}.item2 small{display:block;font:600 8.5px Consolas,monospace;letter-spacing:.14em;color:#6fd6ff;text-transform:uppercase}
  .h{display:flex;align-items:center;gap:12px;margin-bottom:12px}
  .ic{width:36px;height:36px;border-radius:9px;border:1px solid #46d0ff88;display:grid;place-items:center;font-size:18px;color:#6fe6ff;background:#0a2c66;flex:none}
  .k{font:700 9.5px Consolas,monospace;letter-spacing:.22em;text-transform:uppercase;color:#59dcff}
  .t{font-size:21px;font-weight:700;line-height:1.15}
  .selo{margin-left:auto;font:600 9px Consolas,monospace;letter-spacing:.16em;border:1px solid #46d0ff77;border-radius:11px;padding:3px 9px;color:#9fe9ff;white-space:nowrap}
  .caixa{border:1px solid #2fb8ff3d;border-radius:10px;background:#0b2f6e66;padding:10px 12px;margin-top:8px;font-size:13px;line-height:1.45;overflow-wrap:anywhere}
  .caixa b.n{font:700 10px Consolas,monospace;color:#59dcff;margin-right:9px;letter-spacing:.14em}
  .pe{margin-top:12px;padding-top:8px;border-top:1px solid #2fb8ff33;display:flex;justify-content:space-between;align-items:center;font:600 9px Consolas,monospace;letter-spacing:.18em;color:#7fc4ee;text-transform:uppercase}
  .pe a{pointer-events:auto;color:#dff6ff;border:1px solid #46d0ff77;border-radius:9px;padding:4px 10px;text-decoration:none}
  .painel{text-align:center}.painel .g{font:700 44px Consolas,monospace;letter-spacing:.04em}
  .abas{display:flex;gap:7px;justify-content:center;margin-top:12px;flex-wrap:wrap}
  .abas span{font:700 9px Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;border:1px solid #2fb8ff55;border-radius:7px;padding:6px 10px;color:#9fdcff}
  .abas span:first-child{background:#0d5fae;color:#fff;border-color:#63e6ff}
  .progresso{height:2px;margin:12px auto 0;width:60%;background:#63f0ff;box-shadow:0 0 10px #63f0ff;transform-origin:left;animation:enche 3s linear both}
  .clima{display:grid;grid-template-columns:1fr 132px;gap:10px}.temp{font-size:46px;font-weight:800;line-height:1}
  .trio{display:flex;gap:18px;margin-top:10px}.trio div{font-size:14px;font-weight:700}.trio small,.lado small{display:block;font:600 8.5px Consolas,monospace;letter-spacing:.16em;color:#6fd6ff}
  .lado .caixa{margin-top:0;margin-bottom:8px;font-size:17px;font-weight:700}
  .vazio{text-align:center;padding:22px 0;color:#cdeaff}.vazio i{display:block;font-style:normal;font-size:30px;color:#59dcff}
  img{display:block;width:100%;height:220px;object-fit:cover;border-radius:10px;border:1px solid #2fb8ff44}
  .manchete{font-size:17px;font-weight:700;line-height:1.3;margin-top:10px}
  .pesquisa{pointer-events:auto;position:relative;display:flex;flex-direction:column;max-height:68vh}
  .pesquisa .rola{overflow:auto;scrollbar-width:none;min-height:0}
  .fecha{position:absolute;top:10px;right:10px;pointer-events:auto;cursor:pointer;background:#0a2c66;color:#cdefff;border:1px solid #46d0ff77;border-radius:8px;padding:3px 9px}
  .pesquisa .t{padding-right:34px}.lin{display:flex;align-items:center;gap:8px;justify-content:space-between}.lin strong{margin-right:auto}
  .pct{font-size:19px;font-weight:800}
  .barra{display:block;height:4px;margin:8px 0;border-radius:3px;background:linear-gradient(90deg,#35f0ff var(--p),#123a7c var(--p))}
  .par .barra{background:linear-gradient(90deg,#8f8cff var(--p),#123a7c var(--p))}
  .resumo{border-left:3px solid #35f0ff;font-size:14px}.pontos{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .destaque b{display:block;font-size:34px;line-height:1.1}.destaque span{color:#9fd8ff}
  .serie{width:100%;height:70px;margin-top:8px}.serie polyline{fill:none;stroke:#35f0ff;stroke-width:1.8;filter:drop-shadow(0 0 4px #35f0ff)}
  @keyframes sobe{from{opacity:0;transform:translateY(34px) scale(.94)}}
  @keyframes enche{from{transform:scaleX(0)}}
  @media(max-height:760px){img{height:150px}.caixa{padding:7px 10px;margin-top:6px;font-size:12px}}
  @media(prefers-reduced-motion:reduce){.palco .c,.progresso{animation:none}}`;
  const palco = cria("div", "palco", raiz), fila = cria("div", "fila", raiz);
  document.body.appendChild(hospede);

  const cabecalho = (c, icone, chapeu, titulo, selo) => {
    c.mini = [icone, chapeu, titulo];
    const h = cria("div", "h", c);
    cria("div", "ic", h, icone);
    const x = cria("div", "", h);
    cria("div", "k", x, chapeu);
    cria("div", "t", x, titulo);
    if (selo) cria("span", "selo", h, selo);
  };
  const pe = (c, texto, link) => {
    const p = cria("div", "pe", c);
    cria("span", "", p, texto);
    if (link && /^https:\/\//.test(link)) {
      const a = cria("a", "", p, "Abrir matéria ↗");
      a.href = link; a.target = "_blank"; a.rel = "noopener noreferrer";
    }
  };
  const MODELOS = {
    manchetes(c, e) {
      cabecalho(c, "▤", "Radar · Manchetes", e.tema, "Agora");
      for (const [i, [fonte, titulo, link]] of (e.manchetes || []).slice(0, 4).entries()) {
        const d = cria("div", "caixa item2", c); cria("b", "n", d, String(i + 1).padStart(2, "0"));
        const x = cria("div", "", d); cria("small", "", x, fonte);
        const a = cria("a", "", x, titulo);
        if (/^https:\/\//.test(link || "")) { a.href = link; a.target = "_blank"; a.rel = "noopener noreferrer"; }
      }
      pe(c, "Fontes: " + [...new Set((e.manchetes || []).map((m) => m[0]))].slice(0, 3).join(" · "));
    },
    acao(c, e) {
      cabecalho(c, "✓", "Comando executado", e.texto);
      cria("div", "caixa", c, "“" + e.pedido + "”");
      pe(c, "Feito direto no PC");
    },
    resposta(c, e) {
      cabecalho(c, "✦", "Leitura Jarvis", e.pedido || "Resposta");
      cria("div", "caixa", c, e.texto);
      pe(c, "Resposta do JARVIS");
    },
    // resultado de pesquisa: manchete, referência, barras comparativas, "em resumo", pontos e fontes
    pesquisa(c, e) {
      c.classList.add("pesquisa");
      cabecalho(c, "⌕", "Pesquisa · " + (e.tema || "web"), e.manchete || "Resultado");
      const x = cria("button", "fecha", c, "✕"); x.type = "button"; x.onclick = () => window.fecharCartoes();
      const corpo = cria("div", "rola", c);
      if (e.destaque) { const d = cria("div", "caixa destaque", corpo); cria("b", "", d, e.destaque); cria("span", "", d, e.legenda || ""); }
      if ((e.serie || []).length > 2) {
        const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), l = document.createElementNS(ns, "polyline");
        const min = Math.min(...e.serie), faixa = Math.max(...e.serie) - min || 1;
        s.setAttribute("viewBox", "0 0 100 30"); s.setAttribute("preserveAspectRatio", "none"); s.setAttribute("class", "serie");
        l.setAttribute("points", e.serie.map((v, i) => (i * 100 / (e.serie.length - 1)).toFixed(2) + "," + (28 - (v - min) / faixa * 26).toFixed(2)).join(" "));
        l.setAttribute("vector-effect", "non-scaling-stroke");
        s.appendChild(l); corpo.appendChild(s);
      }
      if (e.referencia) cria("div", "caixa ref", corpo, "Referência: " + e.referencia);
      (e.barras || []).forEach((b, i) => {
        const d = cria("div", "caixa item" + (i % 2 ? " par" : ""), corpo), l = cria("div", "lin", d);
        cria("b", "n", l, String(i + 1).padStart(2, "0"));
        cria("strong", "", l, b.nome);
        cria("span", "pct", l, b.texto || b.pct + "%");
        cria("i", "barra", d).style.setProperty("--p", Math.max(0, Math.min(100, Number(b.pct) || 0)) + "%");
        const r = cria("div", "lin", d);
        cria("span", "", r, b.detalhe || "");
        if (b.selo) cria("span", "selo", r, b.selo);
      });
      if (e.resumo) { const r = cria("div", "caixa resumo", corpo); cria("div", "k", r, "Em resumo"); cria("div", "", r, e.resumo); }
      const pts = cria("div", "pontos", corpo);
      for (const t of e.pontos || []) cria("div", "caixa", pts, "● " + t);
      pe(c, (e.fontes || []).join(" · ") || "Pesquisa na web", null);
      let parado = false;
      const aberto = Date.now();
      corpo.onpointerenter = () => { parado = true; };
      const rola = setInterval(() => { if (!c.isConnected) clearInterval(rola); else if (!parado && Date.now() - aberto > 6000) corpo.scrollTop += 1; }, 70);  // dá tempo de ler o topo
    },
    painel(c, e) {
      c.classList.add("painel");
      c.mini = ["◷", "Resumo do dia", e.destaque];
      cria("div", "k", c, "Resumo do dia");
      cria("div", "g", c, e.destaque);
      cria("div", "", c, e.legenda);
      const abas = cria("div", "abas", c);
      for (const a of e.abas || []) cria("span", "", abas, a);
      cria("div", "progresso", c);
    },
    clima(c, e) {
      cabecalho(c, "☼", "Panorama · Clima", e.cidade);
      const g = cria("div", "clima", c), m = cria("div", "caixa", g);
      cria("div", "temp", m, e.temp + "°");
      cria("div", "", m, e.ceu);
      const trio = cria("div", "trio", m);
      for (const [r, v] of [["MÍNIMA", e.minima], ["MÁXIMA", e.maxima], ["SENSAÇÃO", e.sensacao]]) {
        const d = cria("div", "", trio); cria("small", "", d, r); cria("span", "", d, v + "°");
      }
      const lado = cria("div", "lado", g);
      for (const [r, v] of [["CHUVA", e.chuva + "%"], ["UMIDADE", e.umidade + "%"]]) {
        const d = cria("div", "caixa", lado); cria("small", "", d, r); cria("span", "", d, v);
      }
    },
    agenda(c, e) {
      const n = (e.compromissos || []).length;
      cabecalho(c, "▦", "Agenda · Hoje", n ? "Seus lembretes" : "Agenda livre", n + " compromisso" + (n === 1 ? "" : "s"));
      if (!n) { const v = cria("div", "vazio", c); cria("i", "", v, "▦"); cria("div", "", v, "Nenhum compromisso registrado"); }
      for (const [i, t] of (e.compromissos || []).slice(0, 4).entries()) {
        const d = cria("div", "caixa", c); cria("b", "n", d, String(i + 1).padStart(2, "0")); d.append(t);
      }
      pe(c, "Lembretes do JARVIS · leitura atual");
    },
    mensagens(c, e) {
      cabecalho(c, "✉", "Comunicações · WhatsApp", "Pedem sua atenção", e.total + " recebidas");
      cria("div", "caixa", c, e.pessoas + (e.pessoas === 1 ? " pessoa escreveu" : " pessoas escreveram"));
      for (const [i, [nome, texto]] of (e.lista || []).entries()) {
        const d = cria("div", "caixa", c); cria("b", "n", d, String(i + 1).padStart(2, "0") + "  " + nome); cria("div", "", d, texto);
      }
      pe(c, "Somente mensagens recebidas");
    },
    noticia(c, e) {
      cabecalho(c, "▤", "Radar · Notícias", e.tema, "Agora");
      if (/^https:\/\//.test(e.foto || "")) { const i = cria("img", "", c); i.alt = ""; i.referrerPolicy = "no-referrer"; i.src = e.foto; i.onerror = () => i.remove(); }
      cria("div", "manchete", c, e.manchete);
      pe(c, e.fonte, e.link);
    },
    lista(c, e) {
      const [icone, chapeu] = { mercado: ["↗", "Mercado · Cotações"], sistema: ["▣", "Sistema · Telemetria"] }[e.tema] || ["▤", "Radar · Notícias"];
      cabecalho(c, icone, chapeu, e.titulo, "Agora");
      for (const t of (e.itens || []).slice(0, 5)) cria("div", "caixa", c, t);
    },
    leitura(c, e) {
      cabecalho(c, "✦", "Leitura Jarvis", "Foco no essencial");
      cria("div", "caixa", c, e.texto);
      pe(c, "Análise baseada nos dados disponíveis");
    },
  };

  const hud = () => document.getElementById("orbitaJ")?.shadowRoot;
  const paineis = (visivel) => {
    for (const e of hud()?.querySelectorAll(".hx-col, #refCards, #voiceUI p") || []) {
      e.style.transition = "opacity .45s";
      e.style.opacity = visivel ? "" : "0";
      e.style.visibility = visivel ? "" : "hidden";
    }
  };
  let timer = 0, parado = 0;
  const fechar = () => {
    clearInterval(timer); timer = 0;
    delete document.body.dataset.ler;
    hospede.classList.remove("on");
    paineis(true);
    setTimeout(() => { if (!hospede.classList.contains("on")) { palco.textContent = ""; fila.textContent = ""; } }, 500);
  };

  let proximos = [];
  window.jarvisCartao = (e) => {
    if (e.seguintes) {  // um assunto em partes: um cartão de cada vez
      proximos.forEach(clearTimeout);
      proximos = e.seguintes.map((c, i) => setTimeout(() => window.jarvisCartao(c), 6000 * (i + 1)));
    }
    // perguntas (pesquisa, resposta, clima, cotações, agenda) usam o modo apresentação, com o símbolo do assunto
    if (e.tipo === "pesquisa" || e.tipo === "resposta" || e.tipo === "manchetes" || e.apresentar) {
      document.body.dataset.ler = e.tipo === "manchetes" ? "1" : "";  // manchete precisa de tempo pra ler
      fechar(); return anterior?.(e);
    }
    const desenhar = MODELOS[e.tipo];
    const voz = window.orbitaVisible && hud()?.getElementById("shell")?.classList.contains("orbit");
    // registra no log o que a janela fez com o cartão, pra achar o motivo quando "não aparece"
    const motivo = !desenhar ? "sem modelo" : innerWidth < 1000 || innerHeight < 560 ? "janela pequena" : "mostrado";
    fetch("/api/diag", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ evento: "cartao", detalhe: (e.tipo || "?") + " " + motivo + " " + innerWidth + "x" + innerHeight }) }).catch(() => {});
    if (!desenhar || innerWidth < 1000 || innerHeight < 560) { fechar(); return anterior?.(e); }
    window.fecharApresentacao?.();
    const atual = palco.firstElementChild;
    if (atual) {  // o anterior vira miniatura na fileira
      const [icone, chapeu, titulo] = atual.mini || ["✦", "JARVIS", ""];
      const m = cria("div", "mini", fila);
      cria("div", "ic", m, icone);
      const x = cria("div", "", m); cria("div", "k", x, chapeu); cria("div", "t", x, titulo);
      atual.remove();
      while (fila.childElementCount > 5) fila.firstElementChild.remove();
    }
    const c = cria("div", "c", palco);
    desenhar(c, e);
    document.body.dataset.ler = e.tipo === "manchetes" || e.tipo === "noticia" ? "1" : "";  // dá tempo de ler
    hospede.classList.add("on");
    paineis(false);
    parado = 0;
    if (!timer) timer = setInterval(() => {
      const ocupado = ["falando", "pensando"].includes(document.body.dataset.estado);
      parado = ocupado ? 0 : parado + 1;
      if (parado > (palco.querySelector(".pesquisa") ? 60 : 16)) fechar();  // pesquisa fica 30 s pra ler
    }, 500);
  };
  window.fecharCartoes = () => { proximos.forEach(clearTimeout); proximos = []; fechar(); };
  addEventListener("keydown", (ev) => { if (ev.key === "Escape") fechar(); });
})();
