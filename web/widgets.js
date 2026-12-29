// Na tela principal: contagem dos próximos avisos e um relógio grande quando ninguém está usando.
(() => {
  if (window.CELULAR) return;
  const cria = (tag, cls, pai, texto) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto !== undefined) e.textContent = texto; pai?.appendChild(e); return e; };
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0;z-index:96;pointer-events:none";
  const r = host.attachShadow({ mode: "open" });
  cria("style", "", r).textContent = `
  .avisos{position:absolute;left:50%;bottom:112px;transform:translateX(-50%);display:flex;gap:8px;font:13px 'Segoe UI',sans-serif;color:#e4f6ff}
  .aviso{display:flex;gap:10px;align-items:center;border:1px solid #27d3fc66;border-radius:20px;padding:6px 14px;background:#04153fe6;box-shadow:0 0 16px #1d9bff44;animation:sobe .4s both}
  .aviso b{font:700 14px Consolas;color:#63e9ff}.aviso.ja{border-color:#ffd34d;box-shadow:0 0 18px #ffd34d88}
  .descanso{position:absolute;inset:0;display:none;place-content:center;text-align:center;background:radial-gradient(ellipse at 50% 45%,#072a68f7,#010817fb 70%);color:#eaf8ff;pointer-events:auto;cursor:pointer;animation:surge 1s}
  .descanso.on{display:grid}.descanso b{font:200 17vw/1 'Segoe UI Light','Segoe UI',sans-serif;text-shadow:0 0 50px #27d3fc99}.descanso span{font:600 14px Consolas;letter-spacing:.4em;color:#7fd6ff;text-transform:uppercase}
  @keyframes sobe{from{opacity:0;transform:translateY(12px)}}@keyframes surge{from{opacity:0}}`;
  const avisos = cria("div", "avisos", r), descanso = cria("div", "descanso", r), hora = cria("b", "", descanso), data = cria("span", "", descanso);
  document.body.appendChild(host);

  let lista = [], mexeu = Date.now(), enviado = "";
  // o servidor guarda uma cópia do que está anotado, pra responder "quais minhas tarefas?" por voz
  setInterval(() => {
    const d = window.jarvisDados;
    if (!d) return;
    const corpo = JSON.stringify({ ativa: Number(localStorage.getItem("jarvis.ativa")) || 1, linhas: d.ler() });
    if (corpo === enviado) return;
    fetch("/api/dados", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: corpo }).then((r) => { if (r.ok) enviado = corpo; }).catch(() => {});
  }, 2000);
  const buscar = async () => { try { const x = await (await fetch("/api/agenda-local", { cache: "no-store" })).json(); lista = x.filter((i) => !i.rotina); } catch {} };
  buscar(); setInterval(buscar, 7000);
  const acordar = () => { mexeu = Date.now(); descanso.classList.remove("on"); };
  for (const t of ["pointerdown", "pointermove", "keydown"]) addEventListener(t, acordar, true);
  descanso.onclick = acordar;

  setInterval(() => {
    const agora = Date.now(), estado = document.body.dataset.estado;
    // só o que falta menos de uma hora, pra não poluir a tela
    const perto = lista.map((i) => [i, new Date(i.quando).getTime() - agora]).filter(([, f]) => f > -2000 && f < 3600e3).slice(0, 3);
    avisos.textContent = "";
    if (!document.getElementById("apresenta")?.classList.contains("on") && !document.getElementById("olho")) for (const [i, falta] of perto) {
      const s = Math.max(0, Math.round(falta / 1000)), c = cria("div", "aviso" + (s < 30 ? " ja" : ""), avisos);
      c.style.animation = "none";
      cria("b", "", c, String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"));
      cria("span", "", c, i.texto.slice(0, 40));
    }
    if (["ouvindo", "pensando", "transcrevendo", "falando"].includes(estado) && !window.jarvisAjuste?.sempre) acordar();
    const minutos = Number(window.jarvisAjuste?.relogio) || 0;
    if (minutos && agora - mexeu > minutos * 60000 && !document.getElementById("olho")) {
      const d = new Date();
      hora.textContent = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      data.textContent = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
      descanso.classList.add("on");
    } else if (!minutos) descanso.classList.remove("on");
  }, 1000);
})();
