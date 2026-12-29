// Personalizações visuais escolhidas no Painel (guardadas neste navegador). Aplica na hora, sem recarregar.
(() => {
  if (window.CELULAR) return;
  const PADRAO = { nome: "", marca: "", sub: "", matiz: 0, saturacao: 100, grade: true, fonte: 100, fechar: 0.7, paineis: {}, sons: true, bomDia: false, relogio: 0 };
  // cada pessoa reconhecida tem os seus ajustes; a primeira usa a chave antiga
  const chave = () => { const id = Number(localStorage.getItem("jarvis.ativa")) || 1; return id === 1 ? "jarvis.ajustes" : "jarvis.ajustes." + id; };
  try {
    const k=chave(), v=JSON.parse(localStorage.getItem(k)||'{}');
    if(/kerol+ayne/i.test(String(v.nome||'')+' '+String(v.marca||''))){
      v.nome='';v.marca='';delete v.temaSensual;
      localStorage.setItem(k,JSON.stringify(v));
    }
  } catch {}
  const ler = () => { try { return { ...PADRAO, ...JSON.parse(localStorage.getItem(chave()) || "{}") }; } catch { return { ...PADRAO }; } };
  const PAINEIS = ["SINAL", "NÚCLEO", "SISTEMA", "CLIMA", "MERCADO", "RADAR", "NOTIFICAÇÕES", "AGENDA", "JARVIS"];

  function aplicar() {
    const a = ler(), raiz = document.getElementById("orbitaJ")?.shadowRoot;
    window.jarvisAjuste = a;
    const cor = a.matiz || a.saturacao !== 100 ? `hue-rotate(${a.matiz}deg) saturate(${a.saturacao}%)` : "";
    const ap = document.getElementById("apresenta"); if (ap) ap.style.filter = cor;
    if (!raiz) return false;
    let estilo = raiz.getElementById("ajustes");
    if (!estilo) { estilo = document.createElement("style"); estilo.id = "ajustes"; raiz.appendChild(estilo); }
    estilo.textContent = (cor ? `#shell{filter:${cor}}` : "") + (a.grade ? "" : ".orbit,#shell.orbit:before,#shell.orbit:after{background-image:none!important}") + `.hx-painel{font-size:${a.fonte}%}`;
    for (const p of raiz.querySelectorAll(".hx-painel")) {
      const titulo = p.querySelector(".hx-h b")?.textContent || "";
      const chave = PAINEIS.find((x) => titulo.startsWith(x));
      p.style.display = chave && a.paineis[chave] === false ? "none" : "";
    }
    const marca = raiz.querySelector(".hx-marca");
    if (marca && (a.marca || marca.dataset.mudou)) {
      marca.dataset.mudou = "1";
      marca.firstChild.textContent = a.marca || "JARVIS";
      marca.querySelector("small").textContent = " · " + (a.sub || "ASSISTENTE DE IA");
    }
    document.title = a.marca || "JARVIS";
    return !!raiz.querySelector(".hx-painel");
  }
  window.jarvisAjustesVisuais = { ler, aplicar, PAINEIS, salvar: (novo) => { localStorage.setItem(chave(), JSON.stringify({ ...ler(), ...novo })); aplicar(); } };
  // bom dia sozinho, na primeira vez que o JARVIS abre no dia
  setTimeout(() => {
    const hoje = new Date().toLocaleDateString("sv");
    if (location.pathname !== "/" || !ler().bomDia || localStorage.getItem("jarvis.bomdia") === hoje) return;
    localStorage.setItem("jarvis.bomdia", hoje);
    fetch("/api/texto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: "bom dia" }) }).catch(() => {});
  }, 9000);
  // a tela principal é montada depois: tenta até os painéis existirem
  let vezes = 0;
  const t = setInterval(() => { if (aplicar() || ++vezes > 40) clearInterval(t); }, 500);
})();
