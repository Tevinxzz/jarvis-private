const fs = require("fs"), path = require("path");
const [raiz, ferramenta] = process.argv.slice(2);
const ob = require(ferramenta);
for (const nome of ["inicio.js", "central-cliente.js"]) {
  const p = path.join(raiz, nome);
  const codigo = ob.obfuscate(fs.readFileSync(p, "utf8"), {
    target: "browser", compact: true, renameGlobals: false, stringArray: true,
    stringArrayThreshold: 0.55, controlFlowFlattening: false,
    deadCodeInjection: false, selfDefending: false, debugProtection: false, sourceMap: false
  }).getObfuscatedCode();
  fs.writeFileSync(p, codigo, "utf8");
}
