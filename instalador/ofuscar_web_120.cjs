// Ofusca apenas os scripts próprios da edição entregue.
const fs = require("fs");
const path = require("path");
const [raiz, ferramenta] = process.argv.slice(2);
const ob = require(ferramenta);
const opcoes = {
  compact: true, renameGlobals: false, stringArray: true, stringArrayThreshold: 0.55,
  controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false,
  debugProtection: false, sourceMap: false
};
function transformar(texto, target) {
  return ob.obfuscate(texto, {...opcoes, target}).getObfuscatedCode();
}
function arquivo(p, target) {
  fs.writeFileSync(p, transformar(fs.readFileSync(p, "utf8"), target), "utf8");
}
const web = path.join(raiz, "web");
for (const n of fs.readdirSync(web)) {
  const p = path.join(web, n);
  if (n.endsWith(".js") && fs.statSync(p).isFile()) arquivo(p, "browser");
}
for (const n of ["globo.js", "visor.js"]) arquivo(path.join(web, "atlasJ", n), "browser");
function html(p) {
  const texto = fs.readFileSync(p, "utf8");
  const novo = texto.replace(/(<script\b([^>]*)>)([\s\S]*?)(<\/script\s*>)/gi, (todo, inicio, attrs, corpo, fim) => {
    if (/\bsrc\s*=/i.test(attrs) || /application\/|text\/plain/i.test(attrs) || !corpo.trim()) return todo;
    return inicio + transformar(corpo, "browser") + fim;
  });
  fs.writeFileSync(p, novo, "utf8");
}
for (const n of fs.readdirSync(web)) if (n.endsWith(".html")) html(path.join(web, n));
html(path.join(web, "atlasJ", "studio.html"));
for (const n of ["zap.mjs", "guardas.mjs"]) arquivo(path.join(raiz, ".baileys", n), "node");
console.log("Scripts próprios ofuscados.");
