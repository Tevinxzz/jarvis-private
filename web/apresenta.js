// Modo apresentação, como no vídeo da bolsa: enquanto ele fala de um assunto, os painéis saem, entra o título
// grande à esquerda, o número embaixo, cartões de valor à direita e o gráfico atrás do anel. Só em tela larga.
(() => {
  if (window.CELULAR) return;
  const cartaoSimples = window.jarvisCartao;
  const cria = (tag, cls, pai, texto) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined) e.textContent = texto;  // parte do texto vem de sites e mensagens: nunca vira HTML
    pai?.appendChild(e);
    return e;
  };
  const hospede = document.createElement("div");
  hospede.id = "apresenta";
  const raiz = hospede.attachShadow({ mode: "open" });
  cria("style", "", raiz).textContent = `
  :host{position:fixed;inset:0;z-index:100;pointer-events:none;font-family:Consolas,"SF Mono",monospace;color:#eaf8ff;--c:#35d8ff;opacity:0;transition:opacity .45s}
  :host(.on){opacity:1}
  .esq{position:absolute;left:6vw;top:50%;transform:translateY(-50%);width:min(360px,27vw)}
  .chapeu{font:700 11px Consolas;letter-spacing:.24em;text-transform:uppercase;color:var(--c);display:flex;align-items:center;gap:8px}
  .chapeu:before{content:"";width:22px;height:2px;background:var(--c)}
  .nome{font-size:clamp(30px,3.6vw,54px);line-height:1.08;margin:8px 0 6px;font-weight:600;text-shadow:0 0 22px #27d3fc88}
  .linha{font-size:14px;line-height:1.5;color:#d4efff}
  .passo{display:flex;align-items:center;gap:10px;font-size:10px;color:var(--c);margin:14px 0}
  .passo i{width:110px;height:1px;background:linear-gradient(90deg,#fff var(--p),#ffffff2e var(--p))}
  .bloco{margin-top:14px;border-left:2px solid var(--c);padding:8px 0 8px 14px;background:linear-gradient(90deg,#27d3fc1a,transparent)}
  .bloco small{display:block;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--c)}
  .bloco b{display:block;font-size:clamp(26px,3vw,42px);letter-spacing:.02em}
  .bloco em,.cartao em{font-style:normal;font-size:12px}
  .sobe{color:#4dffa6}.cai{color:#ff9db0}
  .bloco p{margin:3px 0;font-size:12px;line-height:1.45;color:#cfeaff}
  .dir{position:absolute;right:6vw;top:50%;width:min(230px,19vw);display:flex;flex-direction:column;gap:12px;transform:translateY(-50%)}
  .cartao{border-left:2px solid var(--c);padding:7px 12px;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 15%,transparent),transparent);opacity:.32;transition:opacity .35s;animation:entra .4s cubic-bezier(.2,.8,.2,1)}
  .cartao:last-child{opacity:1}
  .cartao small{display:block;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--c)}
  .cartao b{display:block;font-size:22px}
  :host>svg,svg.graf{position:absolute;left:28vw;width:44vw;top:44%;height:24vh;overflow:visible;opacity:.62;filter:drop-shadow(0 0 6px var(--c))}
  .emblema{width:86px;height:86px;margin:0 0 12px;border:1px solid var(--c);border-radius:50%;display:grid;place-items:center;box-shadow:0 0 24px color-mix(in srgb,var(--c) 45%,transparent),inset 0 0 18px color-mix(in srgb,var(--c) 25%,transparent);animation:pulsa 2.4s ease-in-out infinite}
  .emblema svg{width:54px;height:54px;fill:none;stroke:var(--c);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 5px var(--c))}
  .emblema path{stroke-dasharray:100;animation:traco 1.3s ease-out both}
  .extra .ordem{font:700 10px Consolas;letter-spacing:.2em;color:var(--c);display:block}
  @keyframes pulsa{50%{transform:scale(1.07)}}
  @keyframes traco{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
  .quadro{position:absolute;right:2.5vw;top:50%;width:min(450px,29vw);max-height:74vh;overflow:hidden;transform:translateY(-50%);box-sizing:border-box;padding:16px 16px 14px;border:1px solid color-mix(in srgb,var(--c) 45%,transparent);border-radius:14px;background:linear-gradient(160deg,#06204ee8,#030d26e0);box-shadow:0 0 30px color-mix(in srgb,var(--c) 22%,transparent);font-family:'Segoe UI',system-ui,sans-serif}
  .quadro:empty{display:none}
  .quadro h4{margin:0 0 12px;font:700 11px Consolas;letter-spacing:.24em;text-transform:uppercase;color:var(--c)}
  .item{position:relative;display:flex;gap:11px;padding-bottom:11px;animation:entraD .45s cubic-bezier(.2,.8,.2,1) both}
  .item b{display:block;font-size:14px;line-height:1.25}.item span.d{display:block;font-size:12.5px;line-height:1.4;color:#bfe0f7}
  .item .v{display:inline-block;margin-left:8px;font:700 11px Consolas;color:var(--c)}
  .no{flex:none;width:26px;height:26px;border-radius:50%;border:1px solid var(--c);display:grid;place-items:center;font:700 11px Consolas;color:var(--c);background:#04163a;z-index:1}
  .passos .item:not(:last-child):before,.tempo .item:not(:last-child):before{content:"";position:absolute;left:13px;top:26px;bottom:0;width:1px;background:var(--c);opacity:.55;transform-origin:top;animation:desce .6s ease-out both;animation-delay:inherit}
  .tempo .no{width:11px;height:11px;margin:4px 8px 0 7px;background:var(--c);box-shadow:0 0 10px var(--c)}
  .tempo .v{display:block;margin:0;font-size:15px}
  .fluxo .item{display:block;border:1px solid color-mix(in srgb,var(--c) 40%,transparent);border-radius:10px;padding:8px 12px;margin-bottom:20px;background:color-mix(in srgb,var(--c) 9%,transparent);text-align:center}
  .fluxo .item:not(:last-child):after{content:"▼";position:absolute;left:50%;bottom:-18px;transform:translateX(-50%);font-size:10px;color:var(--c)}
  .fluxo .item:last-child{margin-bottom:0}
  .centro{width:max-content;max-width:90%;margin:0 auto 14px;padding:9px 18px;border-radius:22px;border:1px solid var(--c);font-size:17px;font-weight:700;text-align:center;box-shadow:0 0 20px color-mix(in srgb,var(--c) 45%,transparent);animation:pulsa 2.4s ease-in-out infinite}
  .grade{display:grid;grid-template-columns:1fr 1fr;gap:9px}
  .grade .item{display:block;padding:10px 11px;border-radius:10px;background:color-mix(in srgb,var(--c) 10%,transparent);border-top:2px solid var(--c)}
  .numeros .v{display:block;margin:0 0 2px;font-size:22px}
  table{width:100%;border-collapse:collapse;font-size:12.5px;line-height:1.35}
  th{font:700 11px Consolas;letter-spacing:.1em;text-transform:uppercase;color:var(--c);text-align:left;padding:0 6px 8px}
  td{padding:8px 6px;border-top:1px solid #ffffff1c;vertical-align:top;color:#d9efff}td:first-child{font-weight:700;color:#fff}
  tr{animation:entra .45s ease-out both}
  .lado{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .lado div{font-size:12.5px;line-height:1.4;animation:entra .45s ease-out both}
  .lado p{margin:0 0 8px;padding:7px 9px;border-radius:8px;background:#4dffa61a;border-left:2px solid #4dffa6}
  .lado .contra p{background:#ff9db01a;border-left-color:#ff9db0}
  .lado h5{margin:0 0 8px;font:700 10px Consolas;letter-spacing:.2em;color:#4dffa6}.lado .contra h5{color:#ff9db0}
  @keyframes desce{from{transform:scaleY(0)}}
  .tela{position:absolute;inset:0;font-family:'Segoe UI',system-ui,sans-serif}
  .tela:empty{display:none}
  .topo{position:absolute;left:50%;top:122px;transform:translateX(-50%);display:flex;align-items:center;gap:14px;width:max-content;max-width:72vw;animation:entra .45s both}
  .topo .emblema{width:52px;height:52px;margin:0;flex:none}.topo .emblema svg{width:32px;height:32px}
  .topo small{display:block;font:700 10px Consolas;letter-spacing:.24em;text-transform:uppercase;color:var(--c)}
  .topo strong{display:block;font-size:clamp(19px,2vw,29px);line-height:1.15;text-shadow:0 0 18px var(--c)}
  .bx{box-sizing:border-box;border:1px solid color-mix(in srgb,var(--c) 45%,transparent);border-radius:13px;background:linear-gradient(160deg,#06204eee,#030d26e6);box-shadow:0 0 24px color-mix(in srgb,var(--c) 20%,transparent);padding:11px 14px;font-size:13.5px;line-height:1.4;animation:surge .5s cubic-bezier(.2,.85,.2,1) both}
  .bx b{display:block;font-size:15px;line-height:1.25}.bx span{display:block;color:#c3e2f8}
  .bx .v{font:700 17px Consolas;color:var(--c)}
  .col{position:absolute;top:27%;width:27vw;display:flex;flex-direction:column;gap:9px}
  .col.a{left:3vw}.col.b{right:3vw}
  .col h3{margin:0;padding:10px;text-align:center;font-size:22px;border-bottom:3px solid var(--c);text-shadow:0 0 16px var(--c)}
  .col small{display:block;font:700 9.5px Consolas;letter-spacing:.2em;text-transform:uppercase;color:var(--c)}
  .col.verde{--c:#4dffa6}.col.vermelho{--c:#ff8da3}
  .meio{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:250px;text-align:center}
  .vs{font:700 54px Consolas;color:#fff;text-shadow:0 0 22px var(--c)}
  .nucleo{font-size:clamp(20px,2.2vw,31px);font-weight:700;line-height:1.2;text-shadow:0 0 18px var(--c),0 0 4px #000}
  .nucleo .emblema{margin:0 auto 10px;width:64px;height:64px}.nucleo .emblema svg{width:40px;height:40px}
  .ramo{position:absolute;width:26vw}
  .tela>svg.fios{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
  .fios line{stroke:var(--c);stroke-width:1.4;stroke-dasharray:6 5;opacity:.7;animation:corre 1.2s linear infinite}
  .trilho{position:absolute;left:4vw;right:4vw;top:56%;height:2px;background:linear-gradient(90deg,transparent,var(--c),transparent);animation:cresce 1.2s ease-out both}
  .marco{position:absolute;text-align:center}.marco .v{font-size:25px}
  .pino{position:absolute;top:56%;width:14px;height:14px;margin:-6px 0 0 -7px;border-radius:50%;background:var(--c);box-shadow:0 0 14px var(--c)}
  .corrente{position:absolute;left:3vw;right:3vw;top:50%;transform:translateY(-50%);display:flex;align-items:stretch;gap:34px}
  .corrente .bx{flex:1;min-width:0;position:relative;text-align:center;padding:14px 11px}
  .corrente .bx:not(:last-child):after{content:"➜";position:absolute;right:-28px;top:50%;transform:translateY(-50%);font-size:21px;color:var(--c)}
  .num{display:block;margin:0 auto 8px;width:34px;height:34px;border-radius:50%;border:1px solid var(--c);font:700 15px/34px Consolas;font-style:normal;color:var(--c)}
  .blocos{position:absolute;left:9vw;right:9vw;top:27%;display:grid;grid-template-columns:repeat(var(--n),1fr);gap:16px}
  .blocos .bx{text-align:center;padding:20px 14px;border-top:3px solid var(--c)}
  .blocos .v{font-size:clamp(30px,3.6vw,54px);line-height:1.1;text-shadow:0 0 20px var(--c)}
  .podio{position:absolute;left:50%;top:25%;transform:translateX(-50%);width:min(880px,70vw);display:flex;flex-direction:column;gap:9px}
  .podio .bx{display:grid;grid-template-columns:52px 1fr auto;gap:4px 12px;align-items:center}
  .podio em{font:700 26px Consolas;font-style:normal;color:var(--c);grid-row:span 2}
  .podio i{grid-column:2/4;height:5px;border-radius:3px;background:linear-gradient(90deg,var(--c) var(--p),#ffffff1c var(--p));animation:cresce 1.1s ease-out both;animation-delay:inherit}
  .cartaz{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(900px,66vw);text-align:center;animation:surge .6s both}
  .cartaz .emblema{margin:0 auto 22px;width:140px;height:140px}.cartaz .emblema svg{width:88px;height:88px}
  .cartaz p{margin:0;font-size:clamp(22px,2.3vw,34px);line-height:1.35;text-shadow:0 0 14px #000}
  .cartaz small{display:block;margin-bottom:12px;font:700 11px Consolas;letter-spacing:.24em;text-transform:uppercase;color:var(--c)}
  @keyframes surge{from{opacity:0;transform:translateY(22px) scale(.93)}}
  @keyframes corre{to{stroke-dashoffset:-22}}
  .foto{position:relative;overflow:hidden;background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--c) 30%,#06204e),#030d26)}
  .foto span.ini{position:absolute;inset:0;display:grid;place-items:center;font:700 34px Consolas;color:var(--c)}
  .foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 18%;opacity:0;transition:opacity .6s}
  .foto img.ok{opacity:1}
  .foto:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 58%,#030d26 98%),linear-gradient(0deg,transparent,color-mix(in srgb,var(--c) 14%,transparent));mix-blend-mode:normal}
  .mini{float:left;width:54px;height:54px;margin:0 10px 4px 0;border-radius:50%;border:1px solid var(--c)}.mini span.ini{font-size:18px}.mini:after{display:none}
  .col h3 .mini{float:none;display:block;width:96px;height:96px;margin:0 auto 8px}
  .emblema .foto{position:absolute;inset:3px;border-radius:50%}.emblema .foto:after{display:none}.emblema{position:relative}
  .galeria{position:absolute;left:3vw;right:3vw;top:26%;display:flex;justify-content:center;gap:14px}
  .galeria .bx{flex:1;min-width:0;max-width:236px;padding:0 0 12px;overflow:hidden;text-align:center}
  .galeria .foto{height:41vh;margin-bottom:8px}
  .galeria .bx b,.galeria .bx>span,.galeria .bx .v{padding:0 9px}
  .grade3{position:absolute;left:8vw;right:8vw;top:25%;max-height:63vh;display:grid;grid-template-columns:repeat(3,1fr);grid-auto-flow:dense;gap:13px}
  .grade3 .bx{min-height:120px;overflow:hidden}
  .grade3 .v{display:block;font-size:clamp(30px,3.3vw,50px);line-height:1.1;text-shadow:0 0 18px var(--c)}
  .grade3 .foto{height:21vh;margin:-11px -14px 8px}
  .grade3 .cita{font-size:17px;font-style:italic;border-left:3px solid var(--c);padding-left:12px;margin-top:6px}
  .grade3 ul{margin:6px 0 0;padding-left:16px;color:#c3e2f8}.grade3 li{margin-bottom:3px}
  .grade3 table{margin-top:6px}.grade3 td{padding:4px 6px}
  .grade3 svg{display:block;width:100%;height:14vh;overflow:visible}
  .barrinha{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;margin-top:7px;font-size:12px}
  .barrinha i{height:6px;border-radius:3px;background:linear-gradient(90deg,var(--c) var(--p),#ffffff1c var(--p));animation:cresce 1.1s ease-out both}
  .rosca{display:flex;align-items:center;justify-content:center;gap:18px;margin-top:6px}
  .disco{width:var(--disco,120px);height:var(--disco,120px);border-radius:50%;flex:none;display:grid;place-items:center;-webkit-mask:radial-gradient(circle,transparent 56%,#000 57%);mask:radial-gradient(circle,transparent 56%,#000 57%);animation:gira 1.1s cubic-bezier(.2,.8,.2,1) both;filter:drop-shadow(0 0 8px var(--c))}
  .leg{font-size:13px;line-height:1.7}.leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:7px}
  .grande{position:absolute;left:50%;top:54%;transform:translate(-50%,-50%);--disco:min(46vh,370px);gap:48px}.grande .leg{font-size:17px;line-height:2.1}
  .medidores{position:absolute;left:6vw;right:6vw;top:32%;display:flex;justify-content:center;gap:4vw;text-align:center}
  .medidor{position:relative;animation:surge .6s both}.medidor svg{width:min(19vw,270px);overflow:visible}
  .medidor .v{display:block;font-weight:700;color:var(--c);margin-top:-58px;font-size:40px;text-shadow:0 0 18px var(--c)}
  .medidor b{display:block;font-size:17px;margin-top:8px}.medidor span{display:block;font-size:13px;color:#c3e2f8;max-width:260px;margin:0 auto}
  .arco{fill:none;stroke:var(--c);stroke-width:11;stroke-linecap:round;filter:drop-shadow(0 0 6px var(--c));animation:enche2 1.4s cubic-bezier(.2,.8,.2,1) both}
  @keyframes enche2{from{stroke-dasharray:0 200}}
  .pedestais{position:absolute;left:50%;transform:translateX(-50%);bottom:15%;display:flex;align-items:flex-end;gap:16px;width:min(820px,62vw)}
  .lugar{flex:1;text-align:center;animation:surge .7s both}.lugar .foto{width:120px;height:120px;margin:0 auto 10px;border-radius:50%;border:2px solid var(--c)}
  .lugar .foto:after{display:none}.lugar b{display:block;font-size:17px}.lugar>span{display:block;font-size:12.5px;color:#c3e2f8}
  .degrau{margin-top:10px;border:1px solid var(--c);border-bottom:0;border-radius:12px 12px 0 0;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 45%,#06204e),#030d26);font:700 44px/1 Consolas;padding-top:14px;transform-origin:bottom;animation:sobe2 .8s cubic-bezier(.2,.85,.2,1) both}
  @keyframes sobe2{from{transform:scaleY(0)}}
  .revista{position:absolute;left:7vw;right:7vw;top:25%;height:58vh;display:grid;grid-template-columns:34% 1fr;gap:28px}
  .revista>.foto{border-radius:18px;border:1px solid var(--c);box-shadow:0 0 34px color-mix(in srgb,var(--c) 35%,transparent);animation:entra .6s both}
  .revista .lista{display:flex;flex-direction:column;justify-content:center;gap:10px}
  .volta{position:absolute;width:19vw;transform:translate(-50%,-50%);text-align:center}
  .orbita{position:absolute;left:50%;top:59%;width:min(46vh,370px);height:min(46vh,370px);transform:translate(-50%,-50%);border:2px dashed var(--c);border-radius:50%;opacity:.55;animation:rodar 26s linear infinite}
  @keyframes rodar{to{transform:translate(-50%,-50%) rotate(360deg)}}
  .piramide{position:absolute;left:50%;top:24%;transform:translateX(-50%);width:min(760px,58vw);display:flex;flex-direction:column;align-items:center;gap:6px}
  .piramide .nivel{box-sizing:border-box;width:var(--w);padding:9px 34px;text-align:center;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 18%,#06204e),color-mix(in srgb,var(--c) 48%,#06204e),color-mix(in srgb,var(--c) 18%,#06204e));clip-path:polygon(22px 0,calc(100% - 22px) 0,100% 100%,0 100%);animation:surge .5s both}
  .piramide b{display:block;font-size:15px}.piramide span{display:block;font-size:12px;color:#dceefc}
  @keyframes gira{from{opacity:0;transform:rotate(-140deg) scale(.5)}}
  .tela .bx b,.tela .bx span:not(.v),.tela .nivel span,.tela .nivel b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
  .anim{animation:entra .45s cubic-bezier(.2,.8,.2,1)}
  .nome.longo{font-size:clamp(20px,2.1vw,30px)}
  .linha{max-height:30vh;overflow:hidden}
  .extra{border-left:2px solid var(--c);padding:8px 12px;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 13%,transparent),transparent);font-size:12px;line-height:1.45;animation:entraD .5s cubic-bezier(.2,.8,.2,1) both}
  .extra.oculto{display:none}
  .extra small{display:block;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--c)}
  .extra b{font-size:20px}.extra em{display:block;font-style:normal;font-size:11px;color:#a9d8f5}
  .extra i{display:block;height:3px;margin:5px 0;background:linear-gradient(90deg,#35f0ff var(--p),#ffffff1f var(--p));animation:cresce 1s ease-out both}
  @keyframes entraD{from{opacity:0;transform:translateX(22px)}}
  @keyframes cresce{from{clip-path:inset(0 100% 0 0)}}
  polyline{stroke-dasharray:4000;animation:risca 1.4s ease-out}
  @keyframes entra{from{opacity:0;transform:translateX(-16px)}}
  @keyframes risca{from{stroke-dashoffset:4000}to{stroke-dashoffset:0}}
  @media(prefers-reduced-motion:reduce){.anim,.cartao,polyline,.emblema,.emblema path{animation:none}}`;
  const esq = cria("div", "esq", raiz), direita = cria("div", "dir", raiz);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "graf");
  svg.setAttribute("viewBox", "0 0 100 40");
  svg.setAttribute("preserveAspectRatio", "none");
  raiz.appendChild(svg);
  document.body.appendChild(hospede);

  const painelQuadro = cria("div", "quadro", raiz);

  // cada formato explica de um jeito: passos, linha do tempo, fluxo, mapa, comparação, ranking, números, prós e contras
  function quadro(q, chapeu, nome, desenho) {
    semTela();
    painelQuadro.textContent = "";
    painelQuadro.className = "quadro " + (q?.tipo || "");
    delete hospede.dataset.quadro;
    if (!q) return false;
    if (telaCheia(q, chapeu, nome, desenho)) {
      requestAnimationFrame(caber);
      setTimeout(caber, 900);  // depois que as fotos chegam
      painelQuadro.className = "quadro";
      esq.style.display = "none";
      hospede.dataset.quadro = "1";
      return true;
    }
    const atraso = (e, i) => { e.style.animationDelay = .2 + i * .28 + "s"; return e; };
    const titulo = q.titulo || "Entenda";
    if (q.tipo === "comparar" && q.linhas?.length) {
      cria("h4", "", painelQuadro, titulo);
      const t = cria("table", "", painelQuadro), cab = cria("tr", "", t);
      cria("th", "", cab, "");
      for (const c of q.colunas || []) cria("th", "", cab, c);
      q.linhas.forEach((l, i) => { const tr = atraso(cria("tr", "", t), i); for (const c of l) cria("td", "", tr, c); });
    } else if (q.tipo === "proscontras" && (q.pros?.length || q.contras?.length)) {
      cria("h4", "", painelQuadro, titulo);
      const lado = cria("div", "lado", painelQuadro);
      [["A FAVOR", q.pros, "pro"], ["CONTRA", q.contras, "contra"]].forEach(([nome, lista, cls], col) => {
        const d = cria("div", cls, lado);
        cria("h5", "", d, nome);
        (lista || []).forEach((x, i) => atraso(cria("p", "", d, x), i + col));
      });
    } else if (q.itens?.length) {
      let alvo = painelQuadro;
      if (q.tipo === "mapa") { cria("div", "centro", painelQuadro, titulo); alvo = cria("div", "grade", painelQuadro); }
      else { cria("h4", "", painelQuadro, titulo); if (q.tipo === "numeros") alvo = cria("div", "grade", painelQuadro); }
      q.itens.forEach((x, i) => {
        const item = atraso(cria("div", "item", alvo), i);
        if (q.tipo === "passos" || q.tipo === "ranking") cria("i", "no", item, String(i + 1)).style.fontStyle = "normal";
        if (q.tipo === "tempo") cria("i", "no", item);
        const corpo = cria("div", "", item);
        const antes = q.tipo === "tempo" || q.tipo === "numeros";
        if (antes && x.v) contar(cria("span", "v", corpo, x.v), q.tipo === "numeros" ? x.v : "");
        const t = cria("b", "", corpo, x.t);
        if (!antes && x.v) cria("span", "v", t, x.v);
        if (x.d) cria("span", "d", corpo, x.d);
      });
    } else return false;
    hospede.dataset.quadro = "1";
    return true;
  }
  // conteúdo demais: encolhe em vez de sair da janela
  function caber() {
    for (const e of tela.querySelectorAll(".grade3,.podio,.blocos,.piramide,.revista")) {
      const sobra = e.scrollHeight / (innerHeight * .66);
      if (sobra > 1) e.style.zoom = Math.max(.45, 1 / sobra);
    }
  }

  const tela = cria("div", "tela", raiz);
  const apagarAnel = (pouco) => {
    const anel = document.getElementById("orbitaJ")?.shadowRoot?.getElementById("blueOrb");
    if (anel) { anel.style.transition = "opacity .5s"; anel.style.opacity = pouco ? ".16" : ""; }
  };
  const semTela = () => { tela.textContent = ""; esq.style.display = ""; apagarAnel(false); };

  // foto do artigo na Wikipédia; sem foto, ficam as iniciais. Só o título do assunto sai do PC.
  const fotos = new Map();
  function buscaFoto(titulo) {
    if (!fotos.has(titulo)) fotos.set(titulo, (async () => {
      // título exato nas duas línguas; se não existir, a primeira busca em português
      const t = encodeURIComponent(titulo);
      for (const [lingua, alvo] of [["pt", "titles=" + t], ["en", "titles=" + t], ["pt", "generator=search&gsrlimit=1&gsrsearch=" + t]]) {
        const r = await fetch("https://" + lingua + ".wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pilicense=any&pithumbsize=500&" + alvo, { referrerPolicy: "no-referrer" });
        const url = Object.values((await r.json()).query?.pages || {})[0]?.thumbnail?.source;
        if (/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url || "")) return url;
      }
      return "";
    })().catch(() => { fotos.delete(titulo); return ""; }));
    return fotos.get(titulo);
  }
  function foto(pai, cls, titulo, nome) {
    const f = cria("div", "foto " + cls, pai);
    const pronta = /^https:\/\/[\w.-]+\.(glbimg\.com|wikimedia\.org)\//.test(titulo) ? Promise.resolve(titulo) : /^https?:/.test(titulo) ? Promise.resolve("") : null;
    cria("span", "ini", f, String(nome || (pronta ? "" : titulo)).split(/\s+/).slice(0, 2).map((p) => p[0] || "").join("").toUpperCase());
    (pronta || buscaFoto(titulo)).then((url) => {
      if (!url) return;
      const img = cria("img", "", f);
      img.alt = ""; img.referrerPolicy = "no-referrer";
      img.onload = () => { if (url.includes("wikimedia.org") && img.naturalWidth > img.naturalHeight * 1.6) img.style.objectFit = "contain"; f.querySelector(".ini")?.remove(); img.classList.add("ok"); };  // só logotipo fica inteiro img.onerror = () => img.remove();
      img.src = url;
    });
    return f;
  }

  function caixa(pai, cls, x, i) {
    const d = cria("div", "bx " + cls, pai);
    d.style.animationDelay = .2 + i * .25 + "s";
    if (x.img) foto(d, "mini", x.img, x.t);
    if (x.t) cria("b", "", d, x.t);
    if (x.d) cria("span", "", d, x.d);
    return d;
  }
  const valorEm = (d, texto) => { const v = cria("span", "v"); d.prepend(v); v.textContent = texto; contar(v, texto); };
  function topo(chapeu, nome, desenho) {
    const t = cria("div", "topo", tela);
    emblema(t, desenho);
    const x = cria("div", "", t);
    cria("small", "", x, chapeu);
    cria("strong", "", x, nome);
  }

  const CORES = ["var(--c)", "#35f0ff", "#8f8cff", "#ffd34d", "#4dffa6", "#ff85a8"];
  const numero = (v) => parseFloat(String(v).replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3})/g, "").replace(",", ".")) || 0;
  function rosca(pai, itens, cls) {
    const total = itens.reduce((a, x) => a + numero(x.v), 0) || 1;
    const caixaR = cria("div", "rosca " + cls, pai), disco = cria("div", "disco", caixaR), leg = cria("div", "leg", caixaR);
    let soma = 0;
    disco.style.background = "conic-gradient(" + itens.map((x, i) => {
      const de = soma; soma += numero(x.v) / total * 360;
      const l = cria("div", "", leg), q = cria("i", "", l); q.style.background = CORES[i % CORES.length];
      l.append(x.t + "  " + x.v);
      return CORES[i % CORES.length] + " " + de + "deg " + (soma - 1.5) + "deg,transparent 0 " + soma + "deg";
    }).join(",") + ")";
  }
  function medidor(pai, x, i) {
    const m = cria("div", "medidor", pai), ns = svg.namespaceURI, s = document.createElementNS(ns, "svg");
    m.style.animationDelay = i * .25 + "s";
    s.setAttribute("viewBox", "0 0 120 68");
    const arco = (cls, parte) => {
      const p = document.createElementNS(ns, "path");
      for (const [k, v] of [["d", "M10 62 A50 50 0 0 1 110 62"], ["pathLength", "100"], ["class", cls]]) p.setAttribute(k, v);
      p.style.strokeDasharray = parte + " 200";
      s.appendChild(p);
      return p;
    };
    const trilho = arco("", 100); trilho.setAttribute("fill", "none"); trilho.setAttribute("stroke", "#ffffff1f"); trilho.setAttribute("stroke-width", "11");
    arco("arco", Math.max(1, Math.min(100, numero(x.v))));
    m.appendChild(s);
    contar(cria("span", "v", m, x.v), x.v);
    cria("b", "", m, x.t);
    if (x.d) cria("span", "", m, x.d);
  }
  // tela que o próprio modelo monta: blocos numa grade de três colunas
  function livre(q) {
    const grade = cria("div", "grade3", tela);
    q.blocos.forEach((x, i) => {
      const d = cria("div", "bx", grade);
      d.style.gridColumn = "span " + x.largura;
      d.style.animationDelay = .15 + i * .2 + "s";
      if (x.b === "foto" || (x.img && x.b !== "lista")) foto(d, "", x.img || x.t, x.t);
      if (x.b === "numero" && x.v) contar(cria("span", "v", d, x.v), x.v);
      if (x.t) cria("b", "", d, x.t);
      if (x.b === "citacao") cria("div", "cita", d, x.d);
      else if (x.d) cria("span", "", d, x.d);
      if (x.b === "lista") { const u = cria("ul", "", d); for (const it of x.itens) cria("li", "", u, [it.t, it.v, it.d].filter(Boolean).join(" · ")); }
      if (x.b === "barras") {
        const maior = Math.max(...x.itens.map((it) => numero(it.v))) || 1;
        for (const it of x.itens) { const l = cria("div", "barrinha", d); cria("small", "", l, it.t); cria("i", "", l).style.setProperty("--p", numero(it.v) / maior * 100 + "%"); cria("small", "", l, it.v); }
      }
      if (x.b === "rosca" && x.itens.length) rosca(d, x.itens, "");
      if (x.b === "medidor") medidor(d, x, i);
      if (x.b === "tabela") { const tb = cria("table", "", d); for (const linha of x.linhas) { const tr = cria("tr", "", tb); for (const cel of linha) cria("td", "", tr, cel); } }
      if (x.b === "grafico" && x.serie.length > 1) {
        const ns = svg.namespaceURI, s = document.createElementNS(ns, "svg"), l = document.createElementNS(ns, "polyline");
        const min = Math.min(...x.serie), faixa = Math.max(...x.serie) - min || 1;
        s.setAttribute("viewBox", "0 0 100 30"); s.setAttribute("preserveAspectRatio", "none");
        l.setAttribute("points", x.serie.map((v, k) => (k * 100 / (x.serie.length - 1)) + "," + (28 - (v - min) / faixa * 26)).join(" "));
        for (const [k, v] of [["fill", "none"], ["vector-effect", "non-scaling-stroke"], ["stroke-width", "2.4"]]) l.setAttribute(k, v);
        l.style.stroke = "var(--c)";
        s.appendChild(l); d.appendChild(s);
      }
    });
  }

  // formatos que ocupam a tela inteira; devolve false pro que fica no painel do lado (passos)
  function telaCheia(q, chapeu, nome, desenho) {
    const itens = q.itens || [], n = itens.length;
    if (q.tipo === "comparar" || q.tipo === "proscontras") {
      const vs = q.tipo === "comparar";
      if (vs ? !q.linhas?.length : !(q.pros?.length || q.contras?.length)) return false;
      topo(chapeu, q.titulo || nome, desenho);
      [0, 1].forEach((lado) => {
        const col = cria("div", "col " + (lado ? "b " : "a ") + (vs ? "" : lado ? "vermelho" : "verde"), tela);
        const h = cria("h3", "", col);
        if (vs && q.imgs?.[lado]) foto(h, "mini", q.imgs[lado], q.colunas?.[lado]);
        h.append(vs ? q.colunas?.[lado] || "" : lado ? "Contra" : "A favor");
        if (vs) q.linhas.forEach((l, i) => { const d = caixa(col, "", {}, i * 2 + lado); cria("small", "", d, l[0]); cria("b", "", d, l[lado + 1] || "—"); });
        else (lado ? q.contras : q.pros || []).forEach((t, i) => caixa(col, "", { d: t }, i * 2 + lado));
      });
      const meio = cria("div", "meio", tela);
      cria("div", "vs", meio, vs ? "VS" : "±");
      return true;
    }
    if (q.tipo === "cartaz") {
      const c = cria("div", "cartaz", tela);
      emblema(c, desenho);
      cria("small", "", c, chapeu + " · " + nome);
      cria("p", "", c, itens[0]?.d || "");
      apagarAnel(true);
      return true;
    }
    if (q.tipo === "livre") {
      if (!q.blocos?.length) return false;
      topo(chapeu, q.titulo || nome, desenho);
      apagarAnel(true);
      livre(q);
      return true;
    }
    if (!n || q.tipo === "passos") return false;
    if (q.tipo === "rosca" || q.tipo === "medidor" || q.tipo === "podio" || q.tipo === "piramide" || q.tipo === "revista" || q.tipo === "ciclo") {
      topo(chapeu, q.titulo || nome, desenho);
      apagarAnel(q.tipo !== "ciclo");
      if (q.tipo === "rosca") rosca(tela, itens, "grande");
      if (q.tipo === "medidor") { const m = cria("div", "medidores", tela); itens.slice(0, 3).forEach((x, i) => medidor(m, x, i)); }
      if (q.tipo === "podio") {
        const palco = cria("div", "pedestais", tela);
        [1, 0, 2].filter((i) => itens[i]).forEach((i) => {
          const x = itens[i], l = cria("div", "lugar", palco);
          l.style.animationDelay = (2 - i) * .35 + "s";
          if (x.img) foto(l, "", x.img, x.t);
          cria("b", "", l, x.t);
          cria("span", "", l, [x.v, x.d].filter(Boolean).join(" · "));
          const d = cria("div", "degrau", l, String(i + 1));
          d.style.height = [21, 14, 9][i] + "vh"; d.style.animationDelay = (2 - i) * .35 + "s";
        });
      }
      if (q.tipo === "piramide") {
        const p = cria("div", "piramide", tela);
        itens.forEach((x, i) => {
          const d = cria("div", "nivel", p);
          d.style.setProperty("--w", 46 + (n > 1 ? i / (n - 1) : 1) * 54 + "%"); d.style.animationDelay = .2 + i * .25 + "s";
          cria("b", "", d, [x.t, x.v].filter(Boolean).join(" · "));
          if (x.d) cria("span", "", d, x.d);
        });
      }
      if (q.tipo === "revista") {
        const r = cria("div", "revista", tela);
        foto(r, "", q.capa || itens[0].img || q.titulo || nome, q.titulo || nome);
        const lista = cria("div", "lista", r);
        itens.slice(0, 5).forEach((x, i) => { const d = caixa(lista, "", { t: x.t, d: x.d }, i); if (x.v) valorEm(d, x.v); });
      }
      if (q.tipo === "ciclo") {
        cria("div", "orbita", tela);
        itens.forEach((x, i) => {
          const a = -Math.PI / 2 + i * 2 * Math.PI / n, d = caixa(tela, "volta", { t: (i + 1) + ". " + x.t, d: x.d }, i);
          d.style.left = 50 + Math.cos(a) * 27 + "%"; d.style.top = 59 + Math.sin(a) * 25 + "%";
        });
      }
      return true;
    }
    if (q.tipo === "galeria") {
      topo(chapeu, q.titulo || nome, desenho);
      apagarAnel(true);
      const fila = cria("div", "galeria", tela);
      itens.forEach((x, i) => {
        const d = cria("div", "bx", fila);
        d.style.animationDelay = .15 + i * .22 + "s";
        foto(d, "", x.img || x.t, x.t);
        cria("b", "", d, x.t);
        if (x.v) cria("span", "v", d, x.v);
        if (x.d) cria("span", "", d, x.d);
      });
      return true;
    }
    if (q.tipo === "mapa") {
      const fios = document.createElementNS(svg.namespaceURI, "svg");
      fios.setAttribute("class", "fios");
      tela.appendChild(fios);
      itens.slice(0, 6).forEach((x, i) => {
        const direito = i % 2, linhas = Math.ceil(Math.min(n, 6) / 2), y = linhas === 1 ? 44 : 22 + Math.floor(i / 2) * (50 / (linhas - 1));
        const d = caixa(tela, "ramo", x, i);
        d.style.top = y + "%";
        d.style[direito ? "right" : "left"] = "3vw";
        if (x.v) valorEm(d, x.v);
        const l = document.createElementNS(svg.namespaceURI, "line");
        for (const [k, v] of [["x1", direito ? "62%" : "38%"], ["y1", "50%"], ["x2", direito ? "71%" : "29%"], ["y2", y + 6 + "%"]]) l.setAttribute(k, v);
        fios.appendChild(l);
      });
      const meio = cria("div", "meio", tela), nucleo = cria("div", "nucleo", meio);
      emblema(nucleo, desenho);
      nucleo.append(q.titulo || nome);
      return true;
    }
    topo(chapeu, q.titulo || nome, desenho);
    apagarAnel(true);
    if (q.tipo === "tempo") {
      cria("div", "trilho", tela);
      const passo = 92 / n;
      itens.forEach((x, i) => {
        const meio = 4 + passo * i + passo / 2, largura = Math.min(24, passo * (n > 3 ? 1.6 : .94));
        const d = caixa(tela, "marco", x, i);
        d.style.width = largura + "%";
        d.style.left = Math.max(1, Math.min(99 - largura, meio - largura / 2)) + "%";
        d.style[i % 2 ? "top" : "bottom"] = i % 2 ? "61%" : "49%";
        if (x.v) valorEm(d, x.v);
        cria("i", "pino", tela).style.left = meio + "%";
      });
    } else if (q.tipo === "fluxo") {
      const linha = cria("div", "corrente", tela);
      itens.forEach((x, i) => {
        const d = caixa(linha, "", x, i);
        if (x.v) valorEm(d, x.v);
        const num = cria("i", "num", null, String(i + 1));
        d.prepend(num);
      });
    } else if (q.tipo === "numeros") {
      const grade = cria("div", "blocos", tela);
      grade.style.setProperty("--n", n === 4 ? 2 : Math.min(3, n));
      itens.forEach((x, i) => { const d = caixa(grade, "", x, i); if (x.v) valorEm(d, x.v); });
    } else {  // ranking
      const lista = cria("div", "podio", tela);
      const nums = itens.map((x) => parseFloat(String(x.v).replace(/[^\d,.]/g, "").replace(/\.(?=\d{3})/g, "").replace(",", ".")) || 0);
      const maior = Math.max(...nums);
      itens.forEach((x, i) => {
        const d = cria("div", "bx", lista);
        d.style.animationDelay = .2 + i * .25 + "s";
        cria("em", "", d, i + 1 + "º");
        const meio = cria("div", "", d);
        if (x.img) foto(meio, "mini", x.img, x.t);
        cria("b", "", meio, x.t || x.d);
        if (x.t && x.d) cria("span", "", meio, x.d);
        cria("span", "v", d, x.v);
        cria("i", "", d).style.setProperty("--p", (maior ? (nums[i] / maior) * 100 : 100 - i * (70 / n)) + "%");
      });
    }
    return true;
  }

  // sem quadro vindo do modelo: escolhe um dos desenhos prontos pelas próprias frases, alternando
  let vez = 0, vezNoticia = 0;
  // manchetes: cada vez um desenho diferente, na cor e no símbolo do assunto
  function quadroNoticias(e) {
    const lista = (e.manchetes || []).slice(0, 5), titulo = "Manchetes · " + e.tema;
    const curta = (t) => (t.length > 105 ? t.slice(0, 102).trim() + "…" : t);
    const itens = lista.map(([fonte, t, , img]) => ({ t: fonte, d: curta(t), v: "", img: img || "" }));
    if (itens.some((x) => x.img)) {  // com foto: três desenhos, todos mostrando as imagens
      const desenho = ["galeria", "livre", "revista"][vezNoticia++ % 3];
      if (desenho === "livre") return { tipo: "livre", titulo, blocos: itens.map((x, i) => ({ b: "foto", img: x.img, t: x.d, largura: i ? 1 : 2, itens: [] })) };
      return { tipo: desenho, titulo, itens, capa: itens[0].img };
    }
    const formato = ["livre", "tempo", "mapa", "ranking"][vezNoticia++ % 4];
    if (formato === "livre") return { tipo: "livre", titulo, blocos: lista.map(([fonte, t], i) => ({ b: i ? "texto" : "citacao", t: fonte, d: curta(t), largura: i ? 1 : 3, itens: [] })).slice(0, 4) };
    if (formato === "ranking") return { tipo: "livre", titulo, blocos: lista.slice(0, 4).map(([fonte, t], i) => ({ b: "texto", t: fonte, d: curta(t), largura: i === 0 || i === 3 ? 2 : 1, itens: [] })) };  // mosaico
    return { tipo: formato, titulo, itens };
  }
  function quadroPronto(pergunta, frases, barras) {
    if (barras?.length) return { tipo: "ranking", itens: barras.map((b) => ({ t: b.nome, d: b.detalhe, v: b.texto || (b.pct !== "" ? b.pct + "%" : "") })) };
    const q = simples(pergunta), itens = frases.slice(0, 5).map((d) => ({ t: "", d, v: "" }));
    if (!itens.length) return null;
    if (itens.length === 1) return { tipo: "cartaz", itens };
    if (/como (faco|fazer|instalar|resolver|configurar|criar)|passo/.test(q)) return { tipo: "passos", titulo: "Passo a passo", itens };
    if (/historia|quando|que ano/.test(q)) return { tipo: "tempo", itens: itens.map((x) => ({ ...x, v: /\b(1[0-9]|20)\d\d\b/.exec(x.d)?.[0] || "" })) };
    if (/como funciona|por que|porque/.test(q)) return { tipo: "fluxo", itens };
    const formato = ["mapa", "livre", "ciclo", "passos", "tempo"][vez++ % 5];
    if (formato === "livre") return { tipo: "livre", titulo: "Entenda", blocos: itens.map((x, i) => ({ b: i ? "texto" : "citacao", d: x.d, largura: i ? 1 : 3, t: "", itens: [] })) };
    return { tipo: formato, titulo: "Entenda", itens };
  }

  const largo = () => innerWidth >= 1000 && innerHeight >= 560;
  const paineis = (visivel) => {
    const hud = document.getElementById("orbitaJ")?.shadowRoot;
    for (const e of hud?.querySelectorAll(".hx-col, #refCards, #voiceUI p") || []) {
      e.style.transition = "opacity .45s";
      e.style.opacity = visivel ? "" : "0";
      e.style.pointerEvents = visivel ? "" : "none";
    }
  };
  let fimTimer = 0, parado = 0;
  const fechar = () => {
    clearInterval(fimTimer);
    fimTimer = 0;
    hospede.classList.remove("on");
    paineis(true);
    apagarAnel(false);
    setTimeout(() => { if (!hospede.classList.contains("on")) { esq.textContent = ""; direita.textContent = ""; svg.textContent = ""; painelQuadro.textContent = ""; semTela(); delete hospede.dataset.quadro; } }, 500);
  };

  function grafico(serie) {
    svg.textContent = "";
    if (!serie || serie.length < 3) return;
    const min = Math.min(...serie), faixa = Math.max(...serie) - min || 1;
    const linha = document.createElementNS(svg.namespaceURI, "polyline");
    linha.setAttribute("points", serie.map((v, i) => (i * 100 / (serie.length - 1)).toFixed(2) + "," + (38 - (v - min) / faixa * 36).toFixed(2)).join(" "));
    linha.setAttribute("fill", "none");
    linha.style.stroke = "var(--c)";
    linha.setAttribute("stroke-width", "1.6");
    linha.setAttribute("vector-effect", "non-scaling-stroke");
    svg.appendChild(linha);
  }

  // número que "sobe" até o valor, como nos vídeos
  function contar(alvo, texto) {
    const m = /^(\D*)(\d+(?:[.,]\d+)?)(\D*)$/.exec(String(texto));
    if (!m) return;
    const casas = (m[2].split(/[.,]/)[1] || "").length, sep = m[2].includes(",") ? "," : ".", fim = Number(m[2].replace(",", "."));
    const ini = performance.now();
    (function passo(t) {
      const k = Math.min(1, (t - ini) / 900), v = fim * (1 - Math.pow(1 - k, 3));
      alvo.textContent = k < 1 ? m[1] + v.toFixed(casas).replace(".", sep) + m[3] : texto;
      if (k < 1) requestAnimationFrame(passo);
    })(ini);
  }
  // cada assunto tem a sua cara: cor, nome e um símbolo que se desenha. Palavras sem acento.
  const TEMAS = [
    ["Clima", "#5fd0ff", "clima tempo temperatura chuva chover sol calor frio previsao graus vento umidade", "M20 34a9 9 0 0 1 1-18 13 13 0 0 1 25 3 8 8 0 0 1-2 15z M22 41l-3 8 M32 41l-3 8 M42 41l-3 8"],
    ["Esporte", "#ffd34d", "futebol jogo time campeonato gol copa libertadores brasileirao basquete formula corrida tenis luta atleta esporte", "M28 6a22 22 0 1 0 .1 0z M28 18l10 7-4 12H22l-4-12z M28 6v12 M38 25l11-5 M34 37l7 10 M22 37l-7 10 M18 25L7 20"],
    ["Games", "#c08bff", "game games videogame playstation xbox nintendo steam gta minecraft fortnite console jogar", "M16 18h24a12 12 0 0 1 11 15l-2 8c-2 5-7 4-10 0l-4-5H21l-4 5c-3 4-8 5-10 0l-2-8a12 12 0 0 1 11-15z M17 24v10 M12 29h10 M38 26h.5 M43 32h.5"],
    ["Tecnologia", "#35e0ff", "tecnologia computador pc celular internet programa codigo software hardware processador memoria inteligencia artificial app aplicativo robo", "M17 17h22v22H17z M24 24h8v8h-8z M22 17V8 M34 17V8 M22 48v-9 M34 48v-9 M17 22H8 M17 34H8 M48 22h-9 M48 34h-9"],
    ["Saúde", "#ff7b9a", "saude medico doenca remedio corpo coracao sono dor treino academia dieta vacina sintoma", "M28 47C10 35 7 26 10 19c4-9 14-9 18-1 4-8 14-8 18 1 3 7 0 16-18 28z M7 30h12l4-8 6 15 5-10 3 3h12"],
    ["Cozinha", "#ff9d4d", "receita comida cozinhar ingrediente forno prato bolo carne almoco jantar restaurante cafe", "M12 26h32v12a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10z M8 26h40 M20 18c-4-5 4-7 0-12 M30 18c-4-5 4-7 0-12 M40 18c-4-5 4-7 0-12"],
    ["História", "#e8c27a", "historia seculo guerra imperio rei antigo revolucao descobrimento fundado nasceu morreu presidente", "M14 8h28 M14 48h28 M17 8c0 13 11 14 11 20S17 35 17 48 M39 8c0 13-11 14-11 20s11 7 11 20 M23 43h10"],
    ["Ciência", "#7dffd9", "ciencia atomo celula fisica quimica biologia energia gravidade experimento teoria matematica calculo conta", "M28 25a3 3 0 1 0 .1 0z M28 6c8 0 8 44 0 44s-8-44 0-44z M9 17c4-7 42 15 38 22S5 24 9 17z M47 17c4 7-34 29-38 22s34-29 38-22z"],
    ["Espaço", "#9fb4ff", "espaco planeta lua marte foguete nasa estrela galaxia universo astronauta satelite", "M28 14a14 14 0 1 0 .1 0z M8 37c-6 8 8 6 24-4s25-23 16-23c-3 0-6 1-9 2 M10 10h.5 M46 44h.5 M14 48h.5"],
    ["Mundo", "#4da8ff", "pais cidade capital mundo mapa viagem voo hotel praia continente rio montanha populacao transito rota", "M28 6a22 22 0 1 0 .1 0z M6 28h44 M28 6c-14 12-14 32 0 44 M28 6c14 12 14 32 0 44 M10 16h36 M10 40h36"],
    ["Música", "#ff85e1", "musica cantor banda album show spotify cancao som playlist", "M20 42V14l24-6v28 M14 38a6 6 0 1 0 .1 12 6 6 0 0 0 0-12z M38 32a6 6 0 1 0 .1 12 6 6 0 0 0 0-12z M20 22l24-6"],
    ["Cinema", "#ff6f6f", "filme serie cinema netflix ator atriz diretor temporada episodio anime", "M8 22h40v26H8z M8 22l3-12 39 8-1 4 M18 12l5 11 M29 14l5 11 M40 17l4 8 M24 29l12 6-12 6z"],
    ["Carros", "#ffb347", "carro moto motor combustivel gasolina veiculo velocidade cavalos", "M7 38v-9l7-3 6-11h18l7 11 5 3v10H7z M17 33a6 6 0 1 0 .1 12 6 6 0 0 0 0-12z M40 33a6 6 0 1 0 .1 12 6 6 0 0 0 0-12z M17 26h24"],
    ["Mensagens", "#6dffc4", "mensagem mensagens whatsapp discord email conversa mandou escreveu", "M8 12h40v28H24L13 50V40H8z M17 22h22 M17 30h15"],
    ["Agenda", "#8fd8ff", "agenda lembrete compromisso reuniao tarefa horario alarme amanha", "M9 13h38v35H9z M9 23h38 M18 7v11 M38 7v11 M18 31h5 M26 31h5 M34 31h5 M18 39h5 M26 39h5"],
    ["Notícias", "#63e9ff", "noticia noticias manchete jornal aconteceu", "M10 10h32v38H15a5 5 0 0 1-5-5z M42 20h6v23a5 5 0 0 1-6 5 M17 18h18 M17 26h18 M17 34h11 M17 40h18"],
    ["Economia", "#4dffa6", "dolar euro bitcoin bolsa mercado financeiro financeira acao acoes cotacao preco inflacao juros dinheiro reais investimento economia imposto salario", "M8 46h40 M12 46V34 M22 46V26 M32 46V30 M42 46V16 M10 24l13-12 9 7 14-13 M36 6h10v10"],
    ["Análise", "#35d8ff", "", "M28 6l5 17 17 5-17 5-5 17-5-17-17-5 17-5z M45 7v8 M41 11h8"],
  ];
  const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  // o título (a pergunta, o tema) pesa mais que o corpo do texto
  function assunto(titulo, corpo) {
    const conta = (texto) => new Set(simples(texto).match(/[a-z]+/g) || []);
    const t = conta(titulo), c = conta(corpo);
    let melhor = TEMAS[TEMAS.length - 1], pontos = 0;
    for (const tema of TEMAS) {
      const n = tema[2].split(" ").reduce((soma, p) => soma + (t.has(p) ? 3 : 0) + (c.has(p) ? 1 : 0), 0);
      if (n > pontos) { melhor = tema; pontos = n; }
    }
    return melhor;
  }
  function emblema(pai, desenho) {
    const caixa = cria("div", "emblema", pai), ns = svg.namespaceURI;
    const s = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
    s.setAttribute("viewBox", "0 0 56 56");
    p.setAttribute("d", desenho);
    p.setAttribute("pathLength", "100");
    s.appendChild(p);
    caixa.appendChild(s);
  }
  // número que merece destaque dentro de uma resposta falada
  const NUMERO = /(?:R\$|US\$)\s?\d[\d.,]*\d|(?:R\$|US\$)\s?\d|\d+(?:[.,]\d+)*\s?(?:%|°C|°|graus|km\/h|km|mil(?:hões|hão)?|bilh(?:ões|ão)|anos|reais|metros|kg|GB|horas|minutos)(?![\p{L}])|\b(?:1[5-9]|20)\d\d\b/iu;

  // resposta ou pesquisa -> campos do modo apresentação
  function comoApresentacao(e) {
    if (e.tipo === "resposta") {
      // primeira frase embaixo do título; o resto entra em ordem na direita, sem repetir texto
      const frases = (e.itens?.length ? e.itens : [e.texto]).filter(Boolean);
      const texto = frases.join(" "), valor = NUMERO.exec(texto)?.[0] || "";
      return { chapeu: "Leitura Jarvis", nome: e.pedido || "Resposta", linha: frases[0] || "", valor, rotulo: "Destaque",
        pontos: frases.slice(1, 5), texto, numerar: true, quadro: quadroPronto(e.pedido, frases) };
    }
    if (e.tipo === "manchetes") {
      return { chapeu: "Radar · Manchetes", assunto: e.tema, nome: e.tema, linha: "", quadro: quadroNoticias(e) };
    }
    if (e.tipo === "clima") {
      const it = (t, v) => ({ t, v, d: "" });
      return { chapeu: "Panorama · Clima", assunto: "clima", nome: e.cidade + " · " + e.ceu, linha: e.ceu,
        quadro: { tipo: "numeros", itens: [it("Agora", e.temp + "°"), it("Mínima", e.minima + "°"), it("Máxima", e.maxima + "°"),
          it("Sensação", e.sensacao + "°"), it("Chance de chuva", e.chuva + "%"), it("Umidade", e.umidade + "%")] } };
    }
    if (e.tipo === "lista") {
      const mercado = e.tema === "mercado";
      return { chapeu: mercado ? "Mercado · Cotações" : "Sistema · Telemetria", assunto: mercado ? "bolsa" : "computador", nome: e.titulo,
        linha: "", quadro: { tipo: "numeros", itens: (e.itens || []).slice(0, 6).map((x) => {
          const m = /^([^:]*?)\s*(?::\s*|(?=R\$|US\$))(.*)$/.exec(x);
          return m ? { t: m[1], v: m[2].replace(/\s*\(.*\)$/, ""), d: /\((.*)\)$/.exec(m[2])?.[1] || "" } : { t: x, v: "", d: "" };
        }) } };
    }
    if (e.tipo === "agenda") {
      const n = (e.compromissos || []).length;
      return { chapeu: "Agenda · Hoje", assunto: "agenda", nome: n ? "Seus lembretes" : "Agenda livre", linha: n ? "" : "Nenhum compromisso registrado",
        valor: String(n), rotulo: n === 1 ? "Compromisso" : "Compromissos", pontos: (e.compromissos || []).slice(0, 4) };
    }
    return { chapeu: "Pesquisa · " + (e.tema || "web"), nome: e.manchete || "Resultado", linha: e.resumo || e.referencia || "",
      valor: e.destaque || "", rotulo: e.legenda || "Destaque", variacao: "", fonte: (e.fontes || []).join(" · "),
      assunto: e.tema, imagem: e.imagem, serie: e.serie,
      quadro: e.quadro || ((e.serie || []).length > 2 ? null : quadroPronto(e.manchete, e.pontos?.length ? e.pontos : (e.resumo || "").split(/(?<=[.!?])\s+/).filter(Boolean), e.barras)), barras: (e.barras || []).slice(0, 4), pontos: (e.pontos || []).slice(0, Math.max(0, 5 - (e.barras || []).length)) };
  }

  window.jarvisCartao = (e) => {
    const naTelaDeVoz = window.orbitaVisible && document.getElementById("orbitaJ")?.shadowRoot?.getElementById("shell")?.classList.contains("orbit");
    if (!largo()) return cartaoSimples?.(e);
    if (e.tipo === "pesquisa" || e.tipo === "resposta" || e.tipo === "manchetes" || e.apresentar) e = comoApresentacao(e);
    const itens = Array.isArray(e.itens) ? e.itens : [];
    const nome = e.nome || e.titulo || "JARVIS";
    esq.textContent = "";
    const caixa = cria("div", "anim", esq);
    const chapeu = e.chapeu || "Resumo do dia";
    const doAssunto = assunto(e.assunto || "", "");  // o tema que veio na pesquisa vale mais
    const tema = doAssunto[0] !== "Análise" ? doAssunto : assunto(chapeu + " " + nome, [e.linha, e.texto, ...itens, ...(e.pontos || [])].join(" "));
    hospede.style.setProperty("--c", tema[1]);
    emblema(caixa, tema[3]);
    cria("div", "chapeu", caixa, chapeu + (simples(chapeu).includes(simples(tema[0])) || tema[0] === "Análise" ? "" : " · " + tema[0]));
    cria("div", "nome" + (nome.length > 24 ? " longo" : ""), caixa, nome);
    cria("div", "linha", caixa, e.linha ?? itens[0] ?? "");
    direita.querySelectorAll(".extra").forEach((x) => x.remove());
    // barras crescem e pontos entram um a um, na direita
    (e.barras || []).forEach((b, i) => {
      const c = cria("div", "extra barra", direita); c.style.animationDelay = i * .18 + "s";
      cria("small", "", c, b.nome); cria("b", "", c, b.texto || (b.pct !== "" ? b.pct + "%" : ""));
      cria("i", "", c).style.setProperty("--p", Math.max(0, Math.min(100, Number(b.pct) || 0)) + "%");
      cria("em", "", c, [b.detalhe, b.selo].filter(Boolean).join(" · "));
    });
    (e.pontos || []).forEach((t, i) => {
      const c = cria("div", "extra ponto", direita); c.style.animationDelay = .25 + i * .3 + "s";
      if (e.numerar) cria("span", "ordem", c, String(i + 2).padStart(2, "0"));
      c.append(String(t));
    });
    if (e.passo) {
      const p = cria("div", "passo", caixa);
      cria("span", "", p, String(e.passo).padStart(2, "0"));
      cria("i", "", p).style.setProperty("--p", (e.passo / e.total) * 100 + "%");
      cria("span", "", p, String(e.total).padStart(2, "0"));
    }
    const sinal = (e.variacao || "").startsWith("-") ? "cai" : "sobe";
    if (e.valor) {
      const b = cria("div", "bloco", caixa);
      cria("small", "", b, e.rotulo || nome);
      contar(cria("b", "", b, e.valor), e.valor);
      cria("em", sinal, b, e.variacao || "");
      if (e.fonte) cria("p", "", b, "Fonte: " + e.fonte);
      if (e.variacao) {  // cotação: fica a fileira das últimas na direita
        const c = cria("div", "cartao", direita);
        cria("small", "", c, nome);
        cria("b", "", c, e.valor);
        cria("em", sinal, c, e.variacao);
        while (direita.querySelectorAll(".cartao").length > 4) direita.querySelector(".cartao").remove();
      }
    } else if (itens.length > 1) {
      const b = cria("div", "bloco", caixa);
      for (const t of itens.slice(1, 5)) cria("p", "", b, t);
    }
    const cheio = quadro(e.quadro && { ...e.quadro, capa: e.imagem || e.quadro.capa }, chapeu, nome, tema[3]);
    if (e.imagem && e.quadro?.tipo !== "galeria") {  // o símbolo do assunto vira a foto dele
      for (const alvo of raiz.querySelectorAll(".emblema")) foto(alvo, "", e.imagem, nome);
    }
    if (cheio) direita.textContent = "";  // o quadro toma o lugar das colunas da direita
    grafico(cheio ? null : e.serie);
    hospede.classList.add("on");
    paineis(false);
    parado = 0;
    // volta aos painéis pouco depois de ele parar de falar
    if (!fimTimer) fimTimer = setInterval(() => {
      const falando = document.body.dataset.estado === "falando" || document.body.dataset.estado === "pensando";
      parado = falando ? 0 : parado + 1;
      if (parado > (hospede.dataset.quadro ? 16 : 12)) fechar();
    }, 500);
  };
  window.fecharApresentacao = fechar;
  addEventListener("keydown", (ev) => { if (ev.key === "Escape") fechar(); });
})();
