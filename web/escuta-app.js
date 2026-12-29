// Só no aplicativo (?app=1): faz o papel do reconhecimento de voz do Chrome usando o Whisper do PC.
if (new URLSearchParams(location.search).has("app")) {
  class EscutaLocal {
    async start() {
      this.vivo = true;
      try {
        this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        this.ctx = new AudioContext({ sampleRate: 16000 });
        await this.ctx.resume();
      } catch (e) { this.onerror && this.onerror({ error: "not-allowed" }); return; }
      if (!this.vivo) return this.fechar();
      const no = this.ctx.createScriptProcessor(2048, 1, 1);  // blocos de 128 ms
      let antes = [], fala = [], silencio = 0, voz = 0, ruido = 0.008;
      no.onaudioprocess = (ev) => {
        const b = new Float32Array(ev.inputBuffer.getChannelData(0));
        const v = Math.sqrt(b.reduce((s, x) => s + x * x, 0) / b.length);
        const alto = v > Math.max(0.015, ruido * 3);
        if (!fala.length) {
          if (!alto) { ruido = ruido * 0.95 + v * 0.05; antes.push(b); if (antes.length > 3) antes.shift(); return; }
          fala = antes.concat([b]); antes = []; silencio = 0; voz = 1;
          this.emitir("", false);
          return;
        }
        fala.push(b);
        if (alto) { silencio = 0; voz++; } else silencio++;
        if (silencio >= 6 || fala.length >= 110) {  // ~0,75 s calado ou 14 s de fala
          if (voz >= 2) this.enviar(fala);
          fala = [];
        }
      };
      this.ctx.createMediaStreamSource(this.mic).connect(no);
      no.connect(this.ctx.destination);
      this.onstart && this.onstart();
    }
    emitir(transcript, isFinal) {
      const r = [{ transcript }]; r.isFinal = isFinal;
      this.vivo && this.onresult && this.onresult({ resultIndex: 0, results: [r] });
    }
    async enviar(blocos) {
      const n = blocos.reduce((s, b) => s + b.length, 0);
      const d = new DataView(new ArrayBuffer(44 + n * 2));
      const txt = (p, s) => [...s].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
      txt(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); txt(8, "WAVEfmt "); d.setUint32(16, 16, true);
      d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 16000, true); d.setUint32(28, 32000, true);
      d.setUint16(32, 2, true); d.setUint16(34, 16, true); txt(36, "data"); d.setUint32(40, n * 2, true);
      let p = 44;
      for (const b of blocos) for (const x of b) { d.setInt16(p, Math.max(-1, Math.min(1, x)) * 32767, true); p += 2; }
      try {
        const r = await fetch("/api/escuta", { method: "POST", headers: { "Content-Type": "audio/wav" }, body: d.buffer });
        const { texto } = await r.json();
        if (texto) this.emitir(texto, true);
      } catch (e) {}
    }
    fechar() {
      this.mic && this.mic.getTracks().forEach((t) => t.stop());
      this.ctx && this.ctx.state !== "closed" && this.ctx.close();
    }
    abort() { this.vivo = false; this.fechar(); this.onend && this.onend(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = EscutaLocal;
}
