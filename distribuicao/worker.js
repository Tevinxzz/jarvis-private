const BLOCO=240*1024*1024;
const TOTAL=936616134;
export default {
 async fetch(req,env) {
  if(new URL(req.url).pathname!=="/JARVIS-1.3.0.msi" || !["GET","HEAD"].includes(req.method)) return new Response("Não encontrado",{status:404});
  let inicio=0,fim=TOTAL-1,status=200;
  const range=req.headers.get("Range");
  if(range){
   const m=/^bytes=(\d+)-(\d*)$/.exec(range);
   if(!m)return new Response(null,{status:416});
   inicio=Number(m[1]);fim=m[2]?Math.min(Number(m[2]),fim):fim;
   if(inicio>fim||inicio>=TOTAL)return new Response(null,{status:416});
   status=206;
  }
  const headers=new Headers({"Content-Type":"application/x-msi","Content-Length":String(fim-inicio+1),
   "Accept-Ranges":"bytes","ETag":'"94f24131176a87723c4e1b0649ae7fd318aab153e894f09d5e29655927bf199c"',"Content-Disposition":'attachment; filename="JARVIS-1.3.0.msi"'});
  if(status===206)headers.set("Content-Range",`bytes ${inicio}-${fim}/${TOTAL}`);
  if(req.method==="HEAD")return new Response(null,{status,headers});
  let pos=inicio, reader=null;
  const stream=new ReadableStream({
   async pull(controller){
    try{
     while(true){
      if(!reader){
       if(pos>fim){controller.close();return}
       const i=Math.floor(pos/BLOCO),offset=pos%BLOCO,len=Math.min(BLOCO-offset,fim-pos+1);
       const obj=await env.ARQUIVOS.get("1.3.0/part-"+i,{range:{offset,length:len}});
       if(!obj)throw Error("Parte ausente");
       reader=obj.body.getReader();pos+=len;
      }
      const {done,value}=await reader.read();
      if(done){reader=null;continue}
      controller.enqueue(value);return;
     }
    }catch(e){controller.error(e)}
   },
   async cancel(){if(reader)await reader.cancel()}
  });
  return new Response(stream,{status,headers});
 }
};

