// Voz compartilhada. A chave Fish fica exclusivamente nos secrets do Worker.
const N = BigInt('24220639844866696403055275407038941240031783781854601449640449115844586365931652829076623883895580947392572524542768372951037167382857489315484866440718211694758602930235464080746172559272608281141823073206662951016540576767329935686389100043091734367570772285247776019540652601123287504573617823201498094311994782542290868977000672177904493192652434537609319234035918310426957813267250598567843722541044344850827561993539756487717527663879510505368100136653091168651417196035247595524961332258713602649499315165717909283349084114336231952549983500376052751968154274329179003501753277595101949695377617429339324248173');
const pow = (a,e,n) => {let r=1n;for(;e;e>>=1n,a=a*a%n)if(e&1n)r=r*a%n;return r};
const bytes = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function validar(chave) {
  try {
    const [marca,email,assinatura]=chave.split('.');
    if(marca!=='JRV')return false;
    const sig=BigInt('0x'+Array.from(bytes(assinatura),b=>b.toString(16).padStart(2,'0')).join(''));
    if(sig<=0n||sig>=N)return false;
    const bloco=pow(sig,65537n,N).toString(16).padStart(512,'0');
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('jarvis:'+new TextDecoder().decode(bytes(email))))),b=>b.toString(16).padStart(2,'0')).join('');
    return bloco==='0001'+'ff'.repeat(256-3-32)+'00'+hash;
  } catch {return false}
}
export async function voz(req,env) {
  const erro=(status)=>Response.json({erro:'Voz indisponível ou licença inválida.'},{status});
  const chave=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
  if(chave.length>1000 || !(await validar(chave))) return erro(403);
  if(!env.FISH_API_KEY || !env.PEDIDOS) return erro(503);
  const body=await req.text();
  if(body.length>2000)return erro(413);
  let texto;try{texto=JSON.parse(body).texto}catch{return erro(400)}
  if(typeof texto!=='string'||!texto.trim()||texto.length>700)return erro(400);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(chave))),b=>b.toString(16).padStart(2,'0')).join('');
  const key='voz:'+hash+':'+new Date().toISOString().slice(0,10);
  const count=Number(await env.PEDIDOS.get(key)||0);
  if(count>=Math.min(500,Number(env.LIMITE_VOZ_DIA)||100))return erro(429);
  await env.PEDIDOS.put(key,String(count+1),{expirationTtl:172800});
  const r=await fetch('https://api.fish.audio/v1/tts',{method:'POST',
    headers:{Authorization:'Bearer '+env.FISH_API_KEY,'Content-Type':'application/json',model:'s3-pro-free'},
    body:JSON.stringify({text:texto,reference_id:'a5b93aeddcc948c19ea04f0afe9d178c',format:'mp3',language:'pt-BR',latency:'balanced',temperature:0.20,top_p:0.65,chunk_length:200})});
  if(!r.ok)return erro(502);
  return new Response(r.body,{headers:{'content-type':'audio/mpeg','cache-control':'no-store'}});
}
