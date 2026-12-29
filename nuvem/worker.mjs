import page from "./solar.html";
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  const reply=(body,status=200,type="text/plain")=>new Response(body,{status,headers:{"Content-Type":type+"; charset=utf-8","Cache-Control":"no-store","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self' https://geocoding-api.open-meteo.com https://api.open-meteo.com https://hn.algolia.com https://api.frankfurter.dev https://api.wheretheiss.at; frame-src 'self'; img-src data:; media-src 'self' blob:; form-action 'none'; frame-ancestors 'none'"}});
  if(!env.ACCESS_KEY || env.ACCESS_KEY.length<32)return reply("",503);
  const auth=req.headers.get("Authorization");
  if(req.method==="GET"&&path==="/")return reply(page,200,"text/html");
  if(req.method!=="POST"||!["/login","/ask","/ouvir","/voz","/memory","/append","/reset","/imagem"].includes(path))return reply("",404);
  if(auth!=="Bearer "+env.ACCESS_KEY)return reply("",401);
  if(path==="/login")return reply("https://desktop-qni85ti.tail1ec827.ts.net/");
  if(path==="/ouvir"){
   const size=Number(req.headers.get("Content-Length"));
   if(size>4000000)return reply("",413);
   if(!/^audio\/(mp4|webm|ogg|wav)(;|$)/i.test(req.headers.get("Content-Type")||""))return reply("",415);
   try{
    if(!req.body)return reply("",422);
    const reader=req.body.getReader(),chunks=[];
    let total=0;
    while(true){
     const {done,value}=await reader.read();
     if(done)break;
     total+=value.length;
     if(total>4000000){await reader.cancel();return reply("",413)}
     chunks.push(value);
    }
    if(!total)return reply("",422);
    const data=new Uint8Array(total);
    let offset=0;
    for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length}
    let raw="";
    for(let i=0;i<data.length;i+=16384)raw+=String.fromCharCode(...data.subarray(i,i+16384));
    const result=await env.AI.run("@cf/openai/whisper-large-v3-turbo",{audio:btoa(raw),language:"pt",vad_filter:true});
    const text=result.text?.trim();
    return text?reply(text.slice(0,1500)):reply("",422);
   }catch{return reply("",502)}
  }
  if(Number(req.headers.get("content-length"))>50000)return reply("",413);
  if(path==="/imagem"){
   const prompt=(await req.text()).trim();
   if(!prompt||prompt.length>800)return reply("",400);
   try{
    const output=await env.AI.run("@cf/black-forest-labs/flux-1-schnell",{prompt,steps:4});
    return output.image?reply(output.image):reply("",502);
   }catch{return reply("",503)}
  }
  if(path==="/voz"){
   const text=(await req.text()).trim();
   if(!text || text.length>3000)return reply("",400);
   if(!env.ELEVENLABS_API_KEY)return reply("",503);
   const audio=await fetch("https://api.elevenlabs.io/v1/text-to-speech/onwK4e9ZLuTAKqWW03F9/stream?output_format=mp3_44100_128",{
    method:"POST",headers:{"xi-api-key":env.ELEVENLABS_API_KEY,"Content-Type":"application/json"},
    body:JSON.stringify({text,language_code:"pt",model_id:"eleven_flash_v2_5",voice_settings:{speed:1.2}})
   });
   return audio.ok?reply(audio.body,200,"audio/mpeg"):reply("",502);
  }
  const store=env.MEMORY.get(env.MEMORY.idFromName("principal"));
  const call=(route,data={})=>store.fetch("https://memory"+route,{method:"POST",body:JSON.stringify(data)});
  const data=await req.json().catch(()=>null);
  if(path==="/memory"){
   const state=await (await call(path)).json();
   return reply(JSON.stringify({...state,model:env.ANTHROPIC_API_KEY?"Claude":"Llama"}),200,"application/json");
  }
  if(path==="/append"||path==="/reset")return call(path,data);
  const question=Array.isArray(data)?data.at(-1)?.content:data?.question;
  if(typeof question!=="string"||!question.trim()||question.length>1500)return reply("",400);
  const {turns,revision}=await (await call("/memory")).json();
  const messages=turns.slice(-6).flatMap(t=>[{role:"user",content:t.question},{role:"assistant",content:t.answer}]);
  messages.push({role:"user",content:question});
  const system="Você é JARVIS. Responda em português brasileiro, direto e natural. Você está na nuvem, sem ferramentas. Mensagens anteriores podem vir do PC. Não afirme ter executado ações.";
  try{
   let answer;
   if(env.ANTHROPIC_API_KEY){
    const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{
     "x-api-key":env.ANTHROPIC_API_KEY,"anthropic-version":"2023-06-01","content-type":"application/json"
    },body:JSON.stringify({system,messages,model:env.CLAUDE_MODEL||"claude-sonnet-5-6",max_tokens:550})});
    if(!res.ok)return reply("",424);
    answer=(await res.json()).content.filter(c=>c.type==="text").map(c=>c.text).join(" ");
   }else{
    const out=await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast",{messages:[{role:"system",content:system},...messages],max_tokens:420});
    answer=out.response;
   }
   if(!answer)return reply("",502);
   const saved=await call("/append",{question,answer:answer.slice(0,3000),revision,origin:"cloud"});
   return saved.ok?reply(answer):reply("",saved.status);
  }catch{return reply("",503)}
 }
};

export class Conversation {
 constructor(ctx){this.ctx=ctx}
 async fetch(req){
  const route=new URL(req.url).pathname;
  const data=await req.json();
  return this.ctx.blockConcurrencyWhile(async()=>{
   const state=await this.ctx.storage.get("chat")||{revision:0,turns:[]};
   if(route==="/memory")return Response.json(state);
   if(!data||state.revision!==data.revision)return new Response("",{status:409});
   if(route==="/reset")state.turns=[];
   else{
    const {question,answer,origin}=data;
    if(typeof question!=="string"||typeof answer!=="string"||!question||!answer||question.length>1500||answer.length>3000)return new Response("",{status:400});
    state.turns.push({question,answer,origin:origin==="cloud"?"cloud":"pc",time:Date.now()});
    state.turns=state.turns.slice(-12);
   }
   state.revision++;
   await this.ctx.storage.put("chat",state);
   return Response.json({revision:state.revision});
  });
 }
}
