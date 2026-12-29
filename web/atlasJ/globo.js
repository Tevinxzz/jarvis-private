// Renderização local. Nenhuma posição do usuário é consultada.
window.mountAtlas = function (host, get, esc) {
 const find=id=>host.querySelector('#'+id),rad=Math.PI/180;
 const layers={iss:['ISS','#75f7ff'],quakes:['Sismos','#ff8b52'],launch:['Missões','#ffdf75'],star:['Starlink','#59cbff']};
 host.innerHTML='<div class="row instruments">'+Object.entries(layers).map(([k,[label,color]])=>'<button style="color:'+color+'" data-layer="'+k+'" aria-pressed="false">'+label+'</button>').join('')+'</div><div class="atlas"><canvas id="earth" width="820" height="820" aria-label="Globo terrestre. Arraste para girar." tabindex="0"></canvas><div><small id="geoTime"></small><h2 id="geoTitle"></h2><p id="geoDesc"></p><div id="geoList"></div></div></div><small>Arraste o globo ou use as setas. Terra · Natural Earth. Posições aproximadas.</small>';
 const canvas=find('earth'),g=canvas.getContext('2d'),R=369;
 let lon=-45,lat=-12,lines=[],selected='',points=[],version=0,drag,cache={},satData;
 function project(x,y){
  const a=(x-lon)*rad,b=y*rad,c=lat*rad,z=Math.cos(a)*Math.cos(b);
  if(Math.cos(c)*z+Math.sin(c)*Math.sin(b)<0)return null;
  return [410+R*Math.cos(b)*Math.sin(a),410-R*(Math.cos(c)*Math.sin(b)-Math.sin(c)*z)]
 }
 function stroke(path){
  let last=false;
  for(const [x,y] of path){const p=project(x,y);if(p)last?g.lineTo(...p):g.moveTo(...p);last=!!p}
 }
 let grid=[];
 for(let i=-180;i<180;i+=15)grid.push(Array.from({length:91},(_,n)=>[i,n*2-90]));
 for(let i=-75;i<=75;i+=15)grid.push(Array.from({length:181},(_,n)=>[n*2-180,i]));
 function draw(){
  g.clearRect(0,0,820,820);
  const bg=g.createRadialGradient(310,280,0,410,410,R);
  bg.addColorStop(0,'#11488b');bg.addColorStop(.83,'#061d41');bg.addColorStop(1,'#0a4972');
  g.beginPath();g.arc(410,410,R,0,7);g.fillStyle=bg;g.shadowBlur=30;g.shadowColor='#0675ff';g.fill();g.shadowBlur=0;
  g.strokeStyle='#48ccff';g.lineWidth=2;g.stroke();
  g.beginPath();grid.forEach(stroke);g.lineWidth=1;g.strokeStyle='#559bd844';g.stroke();
  g.beginPath();lines.forEach(stroke);g.lineWidth=1.6;g.strokeStyle='#5aa7d9';g.stroke();
  g.fillStyle=layers[selected][1];
  for(const item of points){const p=project(item.x,item.y);if(!p)continue;g.beginPath();g.arc(...p,selected==='star'?2.1:6,0,7);g.fill()}
 }
 const rotate=(x,y)=>{lon=x;lat=Math.max(-89,Math.min(89,y));draw()};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,lon,lat]};
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onpointermove=e=>{if(drag)rotate(drag[2]-(e.clientX-drag[0])*200/canvas.clientWidth,drag[3]+(e.clientY-drag[1])*200/canvas.clientWidth)};
 canvas.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();rotate(lon+(e.key==='ArrowLeft'?-10:e.key==='ArrowRight'?10:0),lat+(e.key==='ArrowUp'?10:e.key==='ArrowDown'?-10:0))}};
 get('/atlasJ/land-110m.json').then(m=>{
  const {scale:s,translate:t}=m.transform;
  lines=m.arcs.map(a=>{let x=0,y=0;return a.map(([u,v])=>[(x+=u)*s[0]+t[0],(y+=v)*s[1]+t[1]])});draw()
 }).catch(()=>find('earth').setAttribute('title','Contornos indisponíveis'));
 const stamp=t=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
 function propagate(data){
  const now=new Date(),api=window.satellite,gmst=api.gstime(now);
  return data.flatMap(s=>{try{
   const p=api.propagate(s.rec,now)?.position;if(!p)return [];
   const a=api.eciToGeodetic(p,gmst);
   return [{x:a.longitude/rad,y:a.latitude/rad,name:s.name,detail:Math.round(a.height)+' km'}]
  }catch{return []}})
 }
 async function load(k){
  selected=k;const seq=++version;
  host.querySelectorAll('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layer===k)));
  find('geoTitle').textContent=layers[k][0];find('geoDesc').textContent='Consultando…';find('geoTime').textContent='';find('geoList').replaceChildren();
  points=[];draw();
  try{
   const urls={iss:'https://api.wheretheiss.at/v1/satellites/25544',launch:'https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=5',quakes:'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',star:'https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=json'};
   const data=cache[k]||await get(urls[k]);if(k!=='iss')cache[k]=data;
   if(seq!==version||!host.isConnected)return;
   let desc;
   if(k==='iss'){
    desc='Where the ISS at · '+stamp(data.timestamp*1000);
    points=[{x:data.longitude,y:data.latitude,name:'Estação Espacial Internacional',detail:Math.round(data.altitude)+' km · '+Math.round(data.velocity)+' km/h'}]
   }else if(k==='quakes'){
    desc='USGS · magnitude ≥ 2,5 nas últimas 24 h';
    points=data.features.map(o=>({x:o.geometry.coordinates[0],y:o.geometry.coordinates[1],name:o.properties.place,detail:'M '+o.properties.mag+' · '+stamp(o.properties.time)}))
   }else if(k==='launch'){
    desc='Launch Library 2 · previsões e bases de lançamento';
    points=data.results.map(o=>({x:o.pad?.longitude,y:o.pad?.latitude,name:o.name,detail:stamp(o.net)+' · '+(o.pad?.name||'Base pendente')}))
   }else{
    if(!window.satellite)await new Promise((ok,no)=>{const script=document.createElement('script');script.src='/atlasJ/satellite.min.js';script.onload=ok;script.onerror=no;document.head.append(script)});
    if(seq!==version)return;
    satData??=data.filter((_,i)=>i%Math.ceil(data.length/1200)===0).map(o=>({name:o.OBJECT_NAME,rec:window.satellite.json2satrec(o)}));
    points=propagate(satData);desc='CelesTrak · amostra de '+points.length+' de '+data.length+' · posições calculadas por SGP4'
   }
   find('geoTime').textContent='Consulta · '+stamp(Date.now());
   find('geoDesc').textContent=desc;
   find('geoList').innerHTML=points.slice(0,25).map((p,i)=>'<button data-point="'+i+'">'+esc(p.name)+'<br><small>'+esc(p.detail)+'</small></button>').join('')||'Sem eventos disponíveis.';
   focusPoint(0)
  }catch{if(seq===version)find('geoDesc').textContent='Fonte indisponível. Toque na camada para tentar de novo.'}
 }
 function focusPoint(i){const p=points[i];if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))rotate(p.x,p.y);else draw()}
 host.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.layer)load(b.dataset.layer);else if(b.dataset.point)focusPoint(+b.dataset.point)};
 load('iss');
};