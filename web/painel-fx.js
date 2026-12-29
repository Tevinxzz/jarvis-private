// Animações e sons do Painel. Os sons são gerados na hora (sem arquivos) e têm botão para silenciar.
(() => {
  const pagina = document.getElementById("pagina"), menu = document.getElementById("menu"), sair = document.getElementById("sair");
  if (!pagina || !menu) return;
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ligado = localStorage.getItem("painel.som") !== "0", audio = null, ultimoToque = 0;

  function tom(de, para, dur, vol = .05, tipo = "sine", atraso = 0) {
    if (!ligado) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === "suspended") audio.resume();
      const t = audio.currentTime + atraso, o = audio.createOscillator(), g = audio.createGain();
      o.type = tipo;
      o.frequency.setValueAtTime(de, t);
      o.frequency.exponentialRampToValueAtTime(para, t + dur);
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + .012);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g); g.connect(audio.destination);
      o.start(t); o.stop(t + dur + .02);
    } catch {}
  }
  const SONS = {
    abrir: () => [523, 659, 784, 1047].forEach((f, i) => tom(f, f * 1.01, .22, .04, "sine", i * .07)),
    passar: () => tom(1900, 2300, .035, .012),
    clicar: () => tom(880, 1320, .09, .05, "triangle"),
    aba: () => { tom(300, 900, .18, .035, "sawtooth"); tom(1200, 1500, .12, .03, "sine", .11); },
    ligar: () => { tom(660, 660, .08); tom(990, 990, .12, .05, "sine", .08); },
    desligar: () => { tom(700, 700, .08); tom(440, 440, .14, .05, "sine", .08); },
  };

  const css = document.createElement("style");
  css.textContent = `
  .fx-entra{animation:fxEntra .55s cubic-bezier(.2,.9,.2,1) both}
  @keyframes fxEntra{from{opacity:0;transform:translateY(28px) scale(.96);filter:blur(6px)}}
  .cartao{position:relative;overflow:hidden;transition:transform .25s,box-shadow .25s,border-color .25s!important}
  .cartao:hover{transform:translateY(-4px);box-shadow:0 14px 34px #1d9bff40,inset 0 1px 14px #4fc3ff2e}
  .cartao::after{content:"";position:absolute;top:0;bottom:0;width:35%;left:-60%;background:linear-gradient(100deg,transparent,#7fe8ff1f,transparent);transform:skewX(-18deg);pointer-events:none}
  .cartao:hover::after{left:130%;transition:left .8s}
  button,.botao{transition:transform .15s,box-shadow .2s,background-color .2s}
  button:hover{box-shadow:0 0 14px #35d8ff55}button:active{transform:scale(.94)}
  .fx-onda{position:fixed;width:14px;height:14px;margin:-7px;border-radius:50%;border:2px solid #7fe8ff;pointer-events:none;z-index:999;animation:fxOnda .55s ease-out forwards}
  @keyframes fxOnda{to{transform:scale(7);opacity:0}}
  .fx-varre{position:fixed;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,#7fe8ff,transparent);box-shadow:0 0 18px #35d8ff;pointer-events:none;z-index:998;animation:fxVarre .7s ease-in forwards}
  @keyframes fxVarre{to{top:100%;opacity:.2}}
  @media(prefers-reduced-motion:reduce){.fx-entra,.fx-onda,.fx-varre,.cartao::after{animation:none!important;display:revert}.cartao::after{display:none}}`;
  document.head.appendChild(css);

  const efeito = (cls, estilo) => {
    if (calmo) return;
    const e = document.createElement("i");
    e.className = cls;
    Object.assign(e.style, estilo);
    document.body.appendChild(e);
    e.onanimationend = () => e.remove();
  };
  // só anima na abertura e na troca de aba: a página se redesenha sozinha de tempos em tempos
  let animarAte = performance.now() + 4000;
  const animar = () => {
    if (calmo || performance.now() > animarAte) return;
    pagina.querySelectorAll(".cartao:not([data-fx])").forEach((c, i) => {
      c.dataset.fx = "1";
      c.style.animationDelay = Math.min(i, 12) * .06 + "s";
      c.classList.add("fx-entra");
      c.addEventListener("animationend", () => c.classList.remove("fx-entra"), { once: true });
    });
  };
  new MutationObserver(animar).observe(pagina, { childList: true, subtree: true });
  animar();

  addEventListener("click", (ev) => {
    const alvo = ev.target.closest("button,a,input[type=checkbox],select,label");
    if (ev.clientX || ev.clientY) efeito("fx-onda", { left: ev.clientX + "px", top: ev.clientY + "px" });
    if (!alvo) return;
    if (menu.contains(alvo)) { animarAte = performance.now() + 1500; efeito("fx-varre", {}); SONS.aba(); }
    else if (alvo.type === "checkbox") (alvo.checked ? SONS.ligar : SONS.desligar)();
    else if (alvo.tagName !== "LABEL") SONS.clicar();
  }, true);
  addEventListener("pointerover", (ev) => {
    const alvo = ev.target.closest("button,a");
    if (!alvo || alvo.contains(ev.relatedTarget) || performance.now() - ultimoToque < 90) return;
    ultimoToque = performance.now();
    SONS.passar();
  });

  const mudo = document.createElement("button");
  mudo.type = "button";
  mudo.className = "botao";
  mudo.style.margin = "0 0 0 14px";
  const rotulo = () => (mudo.textContent = ligado ? "🔊 Sons" : "🔇 Sem som");
  mudo.onclick = () => { ligado = !ligado; localStorage.setItem("painel.som", ligado ? "1" : "0"); rotulo(); if (ligado) SONS.ligar(); };
  rotulo();
  sair?.before(mudo);
  efeito("fx-varre", {});
  SONS.abrir();
})();
