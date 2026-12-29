// Central da edição de cliente. Carregada apenas no pacote de entrega.
(() => {
  if (window.CELULAR) return;
  const iniciar = () => {
    const raiz = document.getElementById("orbitaJ")?.shadowRoot;
    const pagina = raiz?.getElementById("page");
    const shell = raiz?.getElementById("shell");
    if (!raiz || !pagina || !shell || !window.jarvisClienteIr) return false;
    const estilo = document.createElement("style");
    estilo.textContent = `
      .cc-home{position:relative;overflow:hidden;isolation:isolate;border:1px solid #27465a;
        border-radius:24px;background:radial-gradient(ellipse at 95% 10%,#164e66 0%,transparent 47%),
        linear-gradient(130deg,#101c2b,#0b101a 72%);padding:clamp(22px,3vw,42px);margin:0 0 28px}
      .cc-hero{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:20px}
      .cc-label{display:flex;gap:8px;align-items:center;color:#83dff5;font:600 11px/1.4 'Segoe UI',sans-serif;
        letter-spacing:.16em;text-transform:uppercase}
      .cc-home h1{font-size:clamp(28px,3.6vw,52px);letter-spacing:-.055em;line-height:1.12;margin:10px 0;color:#f1f8ff}
      .cc-home p{margin:0;color:#b3c5d7;max-width:650px;font-size:15px;line-height:1.55}
      .cc-orb{width:clamp(70px,10vw,140px);aspect-ratio:1;border-radius:50%;position:relative;
        background:radial-gradient(circle at 38% 32%,#a3f1ff 0%,#36b6d8 17%,#176084 43%,#0d233a 70%);
        box-shadow:0 0 38px #2cc9e63b,inset -12px -14px 30px #041322ad}
      .cc-orb:after{content:"";position:absolute;inset:-8%;border:1px solid #65ddf466;border-radius:50%;
        transform:rotate(-25deg) scaleY(.72);box-shadow:0 0 14px #47d8ff55}
      .cc-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
      .cc-actions button,.cc-tools button{border:1px solid #355165;background:#132536;color:#dceefb;
        border-radius:12px;padding:10px 16px;font-weight:600}
      .cc-actions .cc-primary{background:#74dff5;color:#071923;border-color:#74dff5}
      .cc-actions button:hover,.cc-tools button:hover{filter:brightness(1.15)}
      .cc-status{display:flex;flex-wrap:wrap;gap:10px 18px;margin-top:20px;color:#a7bacd;font-size:12px}
      .cc-status span{display:flex;gap:7px;align-items:center}
      .cc-dot{width:8px;height:8px;border-radius:50%;background:#e5b867;display:inline-block}
      .cc-dot.ok{background:#55dba6;box-shadow:0 0 9px #55dba655}
      .cc-tools{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:12px 0 26px}
      .cc-tools button{text-align:left;display:flex;flex-direction:column;align-items:flex-start;gap:6px;
        background:linear-gradient(145deg,#101c28,#0c1119);padding:16px;min-height:100px}
      .cc-tools strong{font-size:15px;letter-spacing:0}
      .cc-tools small{font-weight:400;color:#a8b8ca;line-height:1.4}
      .cc-icon{color:#77dff5;font-size:20px;line-height:1}
      .cc-heading{font-size:18px;margin:0 0 4px;color:#e6f2ff;letter-spacing:-.025em}
      .cc-tools-head{display:flex;justify-content:space-between;align-items:center;gap:12px}
      .cc-tools-head button,.cc-edit button{color:#9ee8fa;border:1px solid #355165;border-radius:10px;padding:7px 12px}
      .cc-edit label{display:flex;align-items:center;gap:10px;padding:7px 0;color:#dceefa}
      .cc-edit input[type=checkbox]{width:auto;accent-color:#74dff5}
      #page:has(.cc-home) .greet{display:none}
      #shell.cc-ready #page{max-width:1450px}
      #shell.cc-ready #page .card{border-color:#263441;background:linear-gradient(145deg,#111b25,#0b1018)}
      #shell.cc-ready #page h2{color:#e3f3ff}
      #shell.cc-ready aside button.on{background:#152b3b;color:#e2f6ff}
      #shell.cc-ready #screen > header{display:flex;align-items:center;gap:12px;padding:10px clamp(16px,4vw,64px);
        background:#0b1420ed;border-bottom:1px solid #243a4b}
      .cc-nav{display:flex;align-items:center;gap:8px;margin-right:auto}
      .cc-nav button{color:#dceefa;border:1px solid #30495d;background:#122232;border-radius:10px;padding:7px 11px}
      .cc-nav .cc-brand{font-weight:700;letter-spacing:.16em;color:#8ae4f8;border-color:transparent;background:transparent}
      @media(max-width:600px){.cc-nav .cc-key{display:none}}
      .cc-dialog{color:#eef7ff;background:#101b27;border:1px solid #365369;border-radius:18px;
        width:min(480px,92vw);max-height:75vh;padding:18px;box-shadow:0 20px 70px #0009}
      .cc-dialog::backdrop{background:#02070dbb;backdrop-filter:blur(4px)}
      .cc-dialog input{display:block;width:100%;background:#0a131d;color:#eef7ff;border:1px solid #355165;
        border-radius:10px;padding:12px;margin:12px 0}
      .cc-results{display:grid;gap:5px;max-height:48vh;overflow:auto}
      .cc-results button{text-align:left;color:#e4f4ff;background:#172635;border:1px solid #293e50}
      .cc-dialog header{display:flex;justify-content:space-between;position:static;background:none;padding:0}
      .cc-welcome{width:min(560px,92vw);padding:26px;background:radial-gradient(ellipse at 95% 0%,#164e66,#101b27 60%)}
      .cc-welcome h2{font-size:28px;letter-spacing:-.04em;margin:10px 0;color:#f1f8ff}
      .cc-welcome p{color:#b3c5d7}
      .cc-welcome .cc-steps{display:grid;gap:8px;margin:18px 0}
      .cc-welcome .cc-steps span{padding:9px 12px;border:1px solid #294357;border-radius:10px;color:#d6e8f5}
      .cc-welcome .cc-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
      .cc-welcome .cc-actions button{background:#183247;color:#e2f3ff;border:1px solid #355165}
      .cc-welcome .cc-actions button:first-child{background:#74dff5;color:#071923}
      .cc-dialog button:focus-visible,.cc-home button:focus-visible,.cc-tools button:focus-visible{outline:2px solid #77dff5;outline-offset:2px}
      @media(max-width:850px){.cc-tools{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:480px){.cc-hero{grid-template-columns:1fr}.cc-orb{display:none}.cc-tools button{padding:12px}.cc-home{border-radius:16px}}
      @media(prefers-reduced-motion:reduce){.cc-home *{scroll-behavior:auto!important;animation:none!important}}
    `;
    raiz.appendChild(estilo);
    shell.classList.add("cc-ready");
    const destinos = [
      ["Hoje","Visão geral do dia","◷"],["Nova conversa","Iniciar uma conversa","✦"],
      ["Lembretes","Compromissos e avisos","◴"],["Pendências","Tarefas em aberto","✓"],
      ["Saúde","Registros pessoais","♡"],["Finanças","Lançamentos e saldo","▤"],
      ["Casa","Links dos dispositivos","⌂"],["Pessoas","Contatos locais","◎"],
      ["Mercado","Cotações disponíveis","↗"],["Olho de Deus","Mapa e dados públicos","◉"],
      ["Modo Dev","Projetos e prévias","⌘"],["Memórias","Notas locais","◇"],
      ["Fontes de Dados","Origem das informações","▱"],["Buscar conversas","Pesquisar histórico","⌕"],
      ["Configurações","Preferências do aplicativo","⚙"],
      ["Configuração guiada","Cadastrar voz e configurar IA local","✦"]
    ];
    const dialogo=document.createElement("dialog");
    dialogo.className="cc-dialog";
    dialogo.setAttribute("aria-label","Buscar função");
    dialogo.innerHTML='<header><b>Buscar função</b><button type="button" aria-label="Fechar">×</button></header><input type="search" placeholder="Digite uma função…" aria-label="Buscar função"><div class="cc-results"></div>';
    raiz.appendChild(dialogo);
    const boasVindas=document.createElement("dialog");
    boasVindas.className="cc-dialog cc-welcome";boasVindas.setAttribute("aria-label","Boas-vindas ao JARVIS");
    boasVindas.innerHTML='<div class="cc-label">✦ &nbsp; JARVIS</div><h2>Bem-vindo à sua central</h2><p>Seu assistente está pronto para explorar as ferramentas disponíveis. Configure o que precisar no seu ritmo.</p><div class="cc-steps"><span>01 · Conheça a central</span><span>02 · Ajuste voz e preferências</span><span>03 · Organize seu dia</span></div><div class="cc-actions"><button type="button">Explorar central</button><button type="button">Configuração guiada</button></div>';
    raiz.appendChild(boasVindas);
    const concluirBoasVindas=()=>{try{localStorage.setItem("jarvis.cliente.boasvindas","1")}catch{}};
    boasVindas.addEventListener("close",concluirBoasVindas);
    const botoesBoasVindas=boasVindas.querySelectorAll("button");
    botoesBoasVindas[0].onclick=()=>boasVindas.close();
    botoesBoasVindas[1].onclick=()=>{boasVindas.close();window.abrirInicio?.()};
    const busca=dialogo.querySelector("input"), resultados=dialogo.querySelector(".cc-results");
    const normalizar=t=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    function listar(){
      resultados.replaceChildren();
      const filtro=normalizar(busca.value.trim());
      for(const [nome,descricao,icone] of destinos){
        if(!normalizar(nome+" "+descricao).includes(filtro))continue;
        const b=document.createElement("button");b.type="button";b.textContent=icone+"  "+nome+" · "+descricao;
        b.onclick=()=>{
          dialogo.close();
          if(nome==="Configuração guiada")window.abrirInicio?.();
          else window.jarvisClienteIr(nome);
        };resultados.appendChild(b);
      }
      if(!resultados.children.length){const p=document.createElement("p");p.textContent="Nenhuma função encontrada.";resultados.appendChild(p)}
    }
    function abrir(){
      if(dialogo.open)return;
      busca.value="";listar();dialogo.showModal();busca.focus();
    }
    const cabecalho=shell.querySelector("#screen > header");
    if(cabecalho){
      const nav=document.createElement("nav");nav.className="cc-nav";nav.setAttribute("aria-label","Navegação principal");
      const inicio=document.createElement("button");inicio.type="button";inicio.className="cc-brand";inicio.textContent="JARVIS";
      inicio.setAttribute("aria-label","Página inicial");inicio.onclick=()=>window.jarvisClienteIr("Hoje");
      const buscar=document.createElement("button");buscar.type="button";buscar.textContent="⌕ Funções";
      const tecla=document.createElement("small");tecla.className="cc-key";tecla.textContent="Ctrl K";buscar.append(" ",tecla);buscar.onclick=abrir;
      nav.append(inicio,buscar);cabecalho.prepend(nav);
    }
    busca.addEventListener("input",listar);
    dialogo.querySelector("button").onclick=()=>dialogo.close();
    dialogo.addEventListener("click",e=>{if(e.target===dialogo)dialogo.close()});
    document.addEventListener("keydown",e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!e.altKey){e.preventDefault();abrir()}
    });
    let saude=null;
    const padrao=["Lembretes","Pendências","Saúde","Finanças"];
    function favoritos(){
      try{
        const lista=JSON.parse(localStorage.getItem("jarvis.cliente.atalhos")||"null");
        if(Array.isArray(lista)&&lista.length&&lista.length<=4&&lista.every(n=>destinos.some(d=>d[0]===n)))return [...new Set(lista)];
      }catch{}
      return padrao;
    }
    const editor=document.createElement("dialog");editor.className="cc-dialog cc-edit";
    editor.setAttribute("aria-label","Personalizar atalhos");
    editor.innerHTML='<header><b>Personalizar atalhos</b><button type="button" aria-label="Fechar">×</button></header><p>Escolha até quatro funções para a central.</p><div class="cc-checks"></div><button type="button" class="cc-save">Salvar atalhos</button>';
    raiz.appendChild(editor);
    editor.querySelector("header button").onclick=()=>editor.close();
    editor.querySelector(".cc-save").onclick=()=>{
      const lista=[...editor.querySelectorAll("input:checked")].map(i=>i.value);
      if(!lista.length)return;
      try{localStorage.setItem("jarvis.cliente.atalhos",JSON.stringify(lista))}catch{}
      editor.close();
      pagina.querySelectorAll(".cc-home,.cc-tools-head,.cc-tools").forEach(e=>e.remove());
      montar();
    };
    function editar(){
      const area=editor.querySelector(".cc-checks");area.replaceChildren();
      const atuais=favoritos();
      for(const [nome] of destinos.filter(d=>!["Hoje","Nova conversa","Configurações"].includes(d[0]))){
        const label=document.createElement("label"),i=document.createElement("input");
        i.type="checkbox";i.value=nome;i.checked=atuais.includes(nome);
        i.onchange=()=>{if(area.querySelectorAll("input:checked").length>4)i.checked=false};
        label.append(i,document.createTextNode(nome));area.appendChild(label);
      }
      editor.showModal();
    }
    function pintarSaude(){
      const alvo=pagina.querySelector(".cc-health");if(!alvo)return;
      const conectado=saude&&saude.claude===true;
      alvo.querySelector("i").classList.toggle("ok",!!(conectado||saude?.cliente_leve));
      alvo.querySelector("b").textContent=saude===null?"Verificando assistente":conectado?"Assistente conectado":saude?.cliente_leve?"Pronto para iniciar":"Assistente aguardando conexão";
    }
    async function verificar(){
      if(document.hidden)return;
      try{const r=await fetch("/api/saude",{cache:"no-store"});if(!r.ok)throw Error();saude=await r.json()}
      catch{saude={claude:false}}
      pintarSaude();
    }
    function montar(){
      if(!shell.classList.contains("home")||pagina.querySelector(".cc-home"))return;
      const hero=document.createElement("section");hero.className="cc-home";
      const hora=new Date().getHours(), saudacao=hora<5||hora>=18?"Boa noite":hora<12?"Bom dia":"Boa tarde";
      let nome="";try{nome=JSON.parse(localStorage.getItem("orbita.v1")||"{}").name||""}catch{}
      hero.innerHTML='<div class="cc-hero"><div><div class="cc-label">✦ &nbsp; Central JARVIS</div><h1></h1><p>Seu espaço para organizar o dia, acessar ferramentas e conversar com o assistente.</p></div><div class="cc-orb" aria-hidden="true"></div></div><div class="cc-actions"><button class="cc-primary" data-cc="voz">◉ &nbsp; Modo de voz</button><button data-cc="conversa">＋ Nova conversa</button><button data-cc="buscar">⌕ Buscar funções</button></div><div class="cc-status"><span class="cc-health"><i class="cc-dot"></i><b>Verificando assistente</b></span><span>⌨ Ctrl + K para buscar</span></div>';
      hero.querySelector("h1").textContent=saudacao+(nome&&nome!=="Senhor"?", "+nome:"")+".";
      hero.querySelector('[data-cc="voz"]').onclick=()=>raiz.getElementById("voice")?.click();
      hero.querySelector('[data-cc="conversa"]').onclick=()=>window.jarvisClienteIr("Nova conversa");
      hero.querySelector('[data-cc="buscar"]').onclick=abrir;
      const cab=document.createElement("div");cab.className="cc-tools-head";
      const titulo=document.createElement("h2");titulo.className="cc-heading";titulo.textContent="Acesso rápido";
      const ajustar=document.createElement("button");ajustar.type="button";ajustar.textContent="Personalizar";ajustar.onclick=editar;
      cab.append(titulo,ajustar);
      const atalhos=document.createElement("div");atalhos.className="cc-tools";
      for(const nome of favoritos()){
        const item=destinos.find(d=>d[0]===nome),b=document.createElement("button");b.type="button";
        const ic=document.createElement("span");ic.className="cc-icon";ic.textContent=item[2];ic.setAttribute("aria-hidden","true");
        const t=document.createElement("strong");t.textContent=nome;
        const sub=document.createElement("small");sub.textContent=item[1];
        b.append(ic,t,sub);b.onclick=()=>window.jarvisClienteIr(nome);atalhos.appendChild(b);
      }
      pagina.prepend(hero,cab,atalhos);pintarSaude();
    }
    new MutationObserver(montar).observe(pagina,{childList:true});
    montar();verificar();setInterval(verificar,30000);
    try {
      if(!localStorage.getItem("jarvis.cliente.boasvindas")&&!localStorage.getItem("jarvis.inicio-visto"))boasVindas.showModal();
    } catch {}
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)verificar()});
    return true;
  };
  if(!iniciar()){let tentativas=0;const t=setInterval(()=>{if(iniciar()||++tentativas>100)clearInterval(t)},200)}
})();
