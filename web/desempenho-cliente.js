/* Configurações de recursos da edição de cliente. */
(() => {
  if (window.CELULAR) return;
  function iniciar() {
    const raiz = document.getElementById("orbitaJ")?.shadowRoot;
    const nav = raiz?.querySelector(".cc-nav");
    if (!nav || !window.jarvisClienteIr) return false;
    const estilo = document.createElement("style");
    estilo.textContent = `
      .dc-dialog{background:#101c29;color:#e4f1fa;border:1px solid #365268;border-radius:20px;
        width:min(480px,88vw);padding:24px;box-shadow:0 16px 70px #0008}
      .dc-dialog::backdrop{background:#020810a8}
      .dc-dialog header{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .dc-dialog h2{margin:0;font-size:23px;color:#eef8ff}
      .dc-dialog p,.dc-dialog small{color:#b6cadb;line-height:1.5}
      .dc-dialog button{border:1px solid #365268;color:#e4f1fa;background:#192d40;border-radius:10px;padding:8px 14px;cursor:pointer}
      .dc-dialog .dc-save{background:#83dff5;color:#081721;margin-top:16px;font-weight:700}
      .dc-dialog fieldset{border:0;padding:0;margin:16px 0}
      .dc-dialog label{display:flex;align-items:flex-start;gap:10px;border:1px solid #30495c;padding:10px;border-radius:10px;margin:7px 0;cursor:pointer}
      .dc-dialog label small{display:block}
      .dc-dialog input{accent-color:#70d8f0}
      .dc-dialog :focus-visible,.cc-nav button:focus-visible{outline:2px solid #8ae4f8;outline-offset:3px}
      .dc-spec{font-size:13px;background:#0b1420;border-radius:10px;padding:10px}
      .dc-error{color:#ffb7a8!important}
    `;
    raiz.append(estilo);
    const botao = document.createElement("button");
    botao.type="button"; botao.textContent="Desempenho";
    nav.append(botao);
    const dialogo=document.createElement("dialog");
    dialogo.className="dc-dialog";
    dialogo.setAttribute("aria-label","Desempenho do JARVIS");
    dialogo.innerHTML=`
      <header><h2>Desempenho</h2><button type="button" class="dc-close" aria-label="Fechar">×</button></header>
      <p>Escolha como o JARVIS usa os recursos deste computador.</p>
      <p class="dc-spec" role="status">Consultando computador…</p>
      <fieldset><legend>Perfil de recursos</legend>
        <label><input type="radio" name="dc-modo" value="automatico"><span>Automático<small>Adapta o perfil à memória e ao processador.</small></span></label>
        <label><input type="radio" name="dc-modo" value="economia"><span>Economia<small>Reconhecimento de voz menor e menos animações.</small></span></label>
        <label><input type="radio" name="dc-modo" value="equilibrado"><span>Equilibrado<small>Reconhecimento de voz mais preciso, com maior uso de memória.</small></span></label>
      </fieldset>
      <small>O reconhecimento pode baixar o modelo na primeira utilização. A mudança de perfil de voz vale na próxima fala.</small>
      <p class="dc-msg" role="status"></p>
      <button type="button" class="dc-save">Salvar perfil</button>`;
    raiz.append(dialogo);
    const msg=dialogo.querySelector(".dc-msg"), salvar=dialogo.querySelector(".dc-save");
    function aplicar(p) {
      window.jarvisClientePerfil=p;
      dialogo.querySelector(".dc-spec").textContent =
        `${p.memoria_gb ?? "?"} GB de RAM · ${p.processadores} processadores lógicos · perfil ${p.perfil_efetivo} · voz ${p.modelo_voz}`;
      const radio=dialogo.querySelector(`input[value="${p.modo}"]`);
      if(radio)radio.checked=true;
    }
    async function consultar() {
      const r=await fetch("/api/cliente-desempenho",{cache:"no-store"});
      if(!r.ok)throw Error();
      aplicar(await r.json());
    }
    botao.onclick=async()=>{
      msg.textContent="";salvar.disabled=true;dialogo.showModal();
      try{await consultar();salvar.disabled=false}
      catch{msg.textContent="Não foi possível consultar o computador.";msg.classList.add("dc-error")}
    };
    dialogo.querySelector(".dc-close").onclick=()=>dialogo.close();
    salvar.onclick=async()=>{
      const modo=dialogo.querySelector("input:checked")?.value;
      if(!modo)return;
      salvar.disabled=true;msg.textContent="Salvando…";msg.classList.remove("dc-error");
      try{
        const r=await fetch("/api/cliente-desempenho",{method:"POST",
          headers:{"Content-Type":"application/json","X-Jarvis-Visual":"1"},body:JSON.stringify({modo})});
        if(!r.ok)throw Error();
        aplicar(await r.json());msg.textContent="Perfil salvo.";
      }catch{msg.textContent="Não foi possível salvar o perfil.";msg.classList.add("dc-error")}
      finally{salvar.disabled=false}
    };
    consultar().catch(()=>{});
    return true;
  }
  if(!iniciar()){let tentativas=0;const timer=setInterval(()=>{if(iniciar()||++tentativas>100)clearInterval(timer)},200)}
})();
