// Depois que ele termina de falar, a tela volta ao começo: fecha apresentação e cartões e guarda a legenda.
// Resposta só em texto (sem voz) fica mais tempo, pra dar pra ler.
(() => {
  if (window.CELULAR) return;
  const OCUPADO = ["falando", "pensando", "transcrevendo"];
  let falou = false, paradoDesde = 0, ultimo = "", sujo = false, pedido = "", antes = "";

  const raiz = () => document.getElementById("orbitaJ")?.shadowRoot;
  const estilo = document.createElement("style");
  estilo.textContent = "body.quieto .legenda{visibility:hidden}";
  document.head.appendChild(estilo);

  function voltar() {
    window.fecharApresentacao?.();
    window.fecharCartoes?.();
    const r = raiz();
    const cartoes = r?.getElementById("refCards"), solto = r?.getElementById("floatBox"), legenda = r?.getElementById("reply");
    if (cartoes) cartoes.textContent = "";
    if (solto) solto.hidden = true;
    if (legenda) legenda.style.display = "none";
    document.body.classList.add("quieto");
    sujo = false;
  }

  function mostrarLegenda() {
    const legenda = raiz()?.getElementById("reply");
    if (legenda) legenda.style.display = "";
    document.body.classList.remove("quieto");
  }

  setInterval(() => {
    const estado = document.body.dataset.estado || "";
    const texto = (raiz()?.getElementById("reply")?.textContent || "") + "|" + (document.getElementById("voce")?.textContent || "");
    // pergunta nova: a janela da anterior sai na hora
    const voce = document.getElementById("voce")?.textContent || "";
    if ((voce && voce !== pedido) || (estado === "transcrevendo" && antes !== estado)) { voltar(); falou = false; }
    pedido = voce;
    antes = estado;
    if (texto !== ultimo) {  // pedido ou resposta nova: a legenda volta enquanto ele trabalha
      ultimo = texto;
      mostrarLegenda();
      sujo = true;
      paradoDesde = 0;
    }
    if (OCUPADO.includes(estado)) {
      if (estado === "falando") falou = true;
      if (document.body.classList.contains("quieto")) mostrarLegenda();
      sujo = true;
      paradoDesde = 0;
      return;
    }
    if (!sujo) return;
    if (!paradoDesde) paradoDesde = Date.now();
    else if (Date.now() - paradoDesde > (!falou ? 15000 : Math.max((window.jarvisAjuste?.fechar ?? .7) * 1000, document.body.dataset.ler ? 8000 : 700))) {
      voltar();
      falou = false;
      paradoDesde = 0;
    }
  }, 200);
})();
