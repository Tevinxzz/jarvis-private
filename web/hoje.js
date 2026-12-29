// Tela "Hoje": saudação, clima, linha do tempo de lembretes e tarefas pendentes
(() => {
  const lado = document.getElementById("lado");
  if (!lado) return;
  const css = document.createElement("style");
  css.textContent = '#hoje{display:none}body[data-layout="Holo"] #hoje.aberto{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;align-content:start;position:fixed;left:212px;right:22px;top:170px;bottom:100px;overflow:auto;z-index:5;color:#eaf7ff;font:13px/1.6 Inter,sans-serif}#hoje section{padding:16px;border-radius:14px;border:1px solid var(--solarTone);background:#020a22f2}#hoje h3{margin:0 0 8px;font:11px Consolas,monospace;letter-spacing:.22em;text-transform:uppercase;color:var(--solarTone)}#hoje p{margin:0 0 6px}';
  document.head.append(css);
  const tela = document.createElement("div"); tela.id = "hoje"; document.body.append(tela);
  const botao = document.createElement("button"); botao.textContent = "Hoje"; lado.prepend(botao);
  const cartao = (titulo, linhas, vazio) => {
    const s = document.createElement("section"), h = document.createElement("h3");
    h.textContent = titulo; s.append(h);
    for (const l of linhas.length ? linhas : [vazio]) { const p = document.createElement("p"); p.textContent = l; s.append(p); }
    return s;
  };
  const fechar = () => { tela.classList.remove("aberto"); botao.setAttribute("aria-pressed", "false"); };
  async function abrir() {
    tela.classList.add("aberto"); botao.setAttribute("aria-pressed", "true");
    tela.replaceChildren(cartao("Hoje", [], "Carregando…"));
    try {
      const r = await fetch("/api/hoje");
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      tela.replaceChildren(
        cartao("Clima", d.clima ? [d.clima] : [], "Sem sinal do clima."),
        cartao("Seu dia", d.lembretes, "Nenhum lembrete."),
        cartao("Pendências", d.tarefas, "Nada pendente."));
    } catch { tela.replaceChildren(cartao("Hoje", [], "Não consegui carregar.")); }
  }
  lado.addEventListener("click", (e) => {
    if (e.target !== botao) return fechar();
    botao.blur();
    tela.classList.contains("aberto") ? fechar() : abrir();
  });
})();
