// Onde os pedidos ficam guardados na Netlify.
import { getStore } from "@netlify/blobs";

export function loja() {
  const s = getStore({ name: "pedidos", consistency: "strong" });
  return {
    get: (id) => s.get(id, { type: "json" }),
    set: (id, dados) => s.setJSON(id, dados),
    del: (id) => s.delete(id),
    keys: async () => (await s.list()).blobs.map((b) => b.key),
  };
}
