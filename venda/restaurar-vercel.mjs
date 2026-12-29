// Copia para o banco da Vercel os pedidos e ativações salvos da Netlify (venda/backup-loja/loja.json).
// Uso, dentro de venda/site-completo, depois de `vercel env pull .env.local`:
//   node --env-file=.env.local ../restaurar-vercel.mjs
import { readFileSync } from "node:fs";
import { loja } from "./site-completo/loja-vercel.mjs";

const dados = JSON.parse(readFileSync(new URL("./backup-loja/loja.json", import.meta.url), "utf8"));
const destino = loja();
let n = 0;
for (const [chave, texto] of Object.entries(dados)) {
  await destino.set(chave, JSON.parse(texto));
  n++;
}
console.log("restaurados:", n);
