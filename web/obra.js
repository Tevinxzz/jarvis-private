// Tela de programação: mostra ao vivo o que ele está fazendo no código, em um desenho diferente a cada tarefa.
// Dá pra clicar num passo, trocar o desenho e pedir a próxima ação.
(() => {
  if (window.CELULAR) return;
  const cria = (tag, cls, pai, texto) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined) e.textContent = texto;  // conteúdo de arquivo nunca vira HTML
    pai?.appendChild(e);
    return e;
  };
  const hospede = cria("div");
  hospede.id = "obra";
  const raiz = hospede.attachShadow({ mode: "open" });
  cria("style", "", raiz).textContent = `
  :host{position:fixed;inset:0;z-index:110;pointer-events:none;font-family:Consolas,monospace;color:#eaf8ff;--c:#35d8ff}
  .caixa{position:absolute;right:2vw;top:9vh;bottom:11vh;width:min(560px,44vw);min-width:320px;display:flex;flex-direction:column;gap:10px;padding:16px;box-sizing:border-box;border:1px solid color-mix(in srgb,var(--c) 55%,transparent);border-radius:18px;background:#041433ee;box-shadow:0 0 44px color-mix(in srgb,var(--c) 28%,transparent);pointer-events:auto;opacity:0;transform:translateX(40px);visibility:hidden;transition:.4s}
  .on{opacity:1;transform:none;visibility:visible}
  header{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  h2{flex:1 1 calc(100% - 30px);margin:0;font-size:19px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .pulso{width:10px;height:10px;border-radius:50%;background:var(--c);animation:pulsa 1s infinite alternate}
  .fim .pulso{animation:none;background:#4dffa6}
  @keyframes pulsa{to{opacity:.2;transform:scale(.6)}}
  button{font:12px Consolas,monospace;color:#eaf8ff;background:transparent;border:1px solid color-mix(in srgb,var(--c) 50%,transparent);border-radius:20px;padding:5px 11px;cursor:pointer}
  button:hover,button.sel{background:color-mix(in srgb,var(--c) 30%,transparent)}
  .placar{display:flex;gap:8px}.placar div{flex:1;border-left:2px solid var(--c);padding:2px 8px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--c)}
  .placar b{display:block;font-size:22px;color:#eaf8ff}
  .area{flex:1;overflow:auto;min-height:0}
  .item{cursor:pointer;animation:entra .35s both}
  @keyframes entra{from{opacity:0;transform:translateY(10px)}}
  .item small{color:var(--c);text-transform:uppercase;letter-spacing:.14em;font-size:10px}
  .item b{display:block;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .linha .item{margin-left:9px;border-left:2px solid color-mix(in srgb,var(--c) 45%,transparent);padding:5px 0 9px 16px;position:relative}
  .linha .item:before{content:"";position:absolute;left:-6px;top:9px;width:10px;height:10px;border-radius:50%;background:var(--c)}
  .blocos{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;align-content:start}
  .blocos .item{border:1px solid color-mix(in srgb,var(--tom) 70%,transparent);border-radius:12px;padding:10px;background:color-mix(in srgb,var(--tom) 14%,transparent)}
  .blocos .item:hover{transform:translateY(-3px)}
  .terminal{background:#010a1c;border-radius:10px;padding:10px;font-size:12px;line-height:1.7}
  .terminal .item{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.terminal i{color:var(--c);font-style:normal}
  pre{margin:0;max-height:32%;overflow:auto;white-space:pre-wrap;word-break:break-word;font:11.5px/1.5 Consolas,monospace;background:#010a1c;border-radius:10px;padding:10px}
  pre:empty{display:none}
  .menos{color:#ff9db0}.mais{color:#7dffb8}
  .acoes{display:flex;gap:8px;flex-wrap:wrap}
  @media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
  document.body.appendChild(hospede);

  const caixa = cria("div", "caixa", raiz);
  const topo = cria("header", "", caixa);
  cria("span", "pulso", topo);
  const titulo = cria("h2", "", topo);
  const DESENHOS = [["linha", "Passos"], ["blocos", "Arquivos"], ["terminal", "Terminal"]];
  const abas = DESENHOS.map(([id, nome]) => {
    const b = cria("button", "", topo, nome);
    b.onclick = () => { desenho = id; desenhar(); };
    return [id, b];
  });
  cria("button", "", topo, "✕").onclick = () => fechar();
  const placar = cria("div", "placar", caixa);
  const area = cria("div", "area", caixa);
  const detalhe = cria("pre", "", caixa);
  const acoes = cria("div", "acoes", caixa);
  for (const [nome, pedido] of [["Explicar", "Explique em poucas palavras o que você acabou de mudar no código."],
      ["Testar", "Teste o que você acabou de programar e me diga o resultado."],
      ["Desfazer", "Desfaça as últimas mudanças que você fez no código."]]) {
    cria("button", "", acoes, nome).onclick = () => {
      fetch("/api/texto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: pedido }) }).catch(() => {});
      fechar();
    };
  }

  // a cor acompanha o tipo de arquivo que ele está mexendo
  const CORES = { py: "#ffd45e", js: "#f7a44c", html: "#ff7d7d", css: "#b58cff", json: "#4dffa6", md: "#8fd3ff" };
  const nomeDe = (alvo) => String(alvo).split(/[\\/]/).pop();
  const cor = (p) => CORES[nomeDe(p.alvo).split(".").pop()] || "#35d8ff";
  let passos = [], desenho = "linha", tarefa = null, vez = 0, escolhido = null, sumir = 0;

  function mostrar(p) {
    escolhido = p;
    detalhe.textContent = "";
    if (p.velho) cria("div", "menos", detalhe, "- " + p.velho);
    if (p.novo) cria("div", p.acao === "rodou" ? "" : "mais", detalhe, (p.acao === "rodou" ? "> " : "+ ") + p.novo);
    if (!p.velho && !p.novo) detalhe.textContent = p.alvo;
  }

  function desenhar() {
    for (const [id, b] of abas) b.classList.toggle("sel", id === desenho);
    area.textContent = "";
    const grupo = cria("div", desenho, area);
    let lista = passos;
    if (desenho === "blocos") {  // um bloco por arquivo, com o último passo dele
      const porArquivo = new Map();
      for (const p of passos) if (["criou", "editou", "leu"].includes(p.acao)) porArquivo.set(p.alvo, p.acao === "leu" && porArquivo.get(p.alvo) || p);
      lista = [...porArquivo.values()];
    }
    lista.forEach((p, i) => {
      const item = cria("div", "item", grupo);
      item.style.setProperty("--tom", cor(p));
      item.style.animationDelay = Math.max(0, i - lista.length + 4) * .08 + "s";
      if (desenho === "terminal") { cria("i", "", item, p.acao + " $ "); item.append(nomeDe(p.alvo)); }
      else { cria("small", "", item, p.acao); cria("b", "", item, p.acao === "rodou" || p.acao === "procurou" ? p.alvo : nomeDe(p.alvo)); }
      item.title = p.alvo;
      item.onclick = () => mostrar(p);
    });
    area.scrollTop = area.scrollHeight;
  }

  function contar() {
    placar.textContent = "";
    const unicos = (acao) => new Set(passos.filter((p) => acao.includes(p.acao)).map((p) => p.alvo)).size;
    for (const [nome, n] of [["mudados", unicos(["criou", "editou"])], ["lidos", unicos(["leu"])], ["comandos", passos.filter((p) => p.acao === "rodou").length]]) {
      const d = cria("div", "", placar, nome);
      cria("b", "", d, String(n));
    }
  }

  function fechar() {
    clearInterval(sumir);
    caixa.classList.remove("on");
  }

  window.jarvisObra = (e) => {
    if (e.fim) {
      caixa.classList.add("fim");
      titulo.textContent = "Pronto · " + titulo.dataset.arquivo;
      // some sozinha depois de um tempo sem o mouse em cima
      let parado = 0;
      clearInterval(sumir);
      sumir = setInterval(() => { parado = caixa.matches(":hover") ? 0 : parado + 1; if (parado >= 45) fechar(); }, 1000);
      return;
    }
    if (e.id !== tarefa) {  // tarefa nova: outro desenho
      tarefa = e.id;
      desenho = DESENHOS[vez++ % DESENHOS.length][0];
      escolhido = null;
      detalhe.textContent = "";
    }
    clearInterval(sumir);
    passos = e.passos || [];
    const mudado = [...passos].reverse().find((p) => p.acao === "criou" || p.acao === "editou");
    if (!mudado) return;
    hospede.style.setProperty("--c", cor(mudado));
    titulo.dataset.arquivo = nomeDe(mudado.alvo);
    titulo.textContent = "Programando · " + titulo.dataset.arquivo;
    caixa.classList.remove("fim");
    caixa.classList.add("on");
    contar();
    desenhar();
    if (!escolhido) { mostrar(mudado); escolhido = null; }
  };
  addEventListener("keydown", (ev) => { if (ev.key === "Escape") fechar(); });
})();
