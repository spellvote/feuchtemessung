'use strict';
// Schematisches 3D-Modell von Büro und Gästezimmer (Grundmaße geschätzt, Lage nach grundriss.js).
(()=>{
// Wände: x1, y1, x2, y2, Richtung in den Raum (0,0 = Trennwand, von beiden Seiten sichtbar)
const WAENDE=[[272,486,655,486,0,1],[655,486,655,825,-1,0],[655,825,655,1106,-1,0],[655,1106,272,1106,0,-1],[452,825,655,825,0,0],[272,825,325,825,0,0],[272,610,272,825,1,0],[272,825,272,1106,1,0]];
const Z=[0,25,40,85,135,165,200];   // Bandgrenzen in cm (Raumhöhe 2 m); über 165 ohne Messung
const blick={dreh:25,kipp:55,bild:0,laeuft:!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)};
let uhr=null;

// Zerlegt die Wände in kurze Stücke; jedes gehört zum nächstgelegenen Messpunkt derselben Wand.
function stuecke(punkte){
  const aus=[];
  WAENDE.forEach(([x1,y1,x2,y2,nx,ny])=>{
    const L=Math.hypot(x2-x1,y2-y1), ux=(x2-x1)/L, uy=(y2-y1)/L;
    const auf=punkte.map(([x,y],i)=>({nr:i+1,t:(x-x1)*ux+(y-y1)*uy,d:Math.abs((x-x1)*uy-(y-y1)*ux)}))
      .filter(q=>q.d<2&&q.t>=0&&q.t<=L).sort((a,b)=>a.t-b.t);
    const schnitt=[0,...auf.slice(1).map((q,i)=>(q.t+auf[i].t)/2),L];
    for(let i=0;i<schnitt.length-1;i++){
      const n=Math.ceil((schnitt[i+1]-schnitt[i])/45), bei=k=>{const t=schnitt[i]+(schnitt[i+1]-schnitt[i])*k/n;return [x1+ux*t,y1+uy*t];};
      for(let k=0;k<n;k++) aus.push({a:bei(k),b:bei(k+1),n:[nx,ny],p:auf[i]?auf[i].nr:0});
    }
  });
  return aus;
}

// bilder: [{name, farbe(punkt, bandIndex) -> Farbe oder null (= nicht gemessen)}], laufen nacheinander durch.
function zeige(el,punkte,bilder){
  clearInterval(uhr);
  if(!bilder.length) return;
  const viele=bilder.length>1;
  blick.bild%=bilder.length;
  el.innerHTML=`<p class="stand"></p>`+(viele?`<div class="reihe"><button id="lauf"></button></div>`:'')
    +`<div class="regler"><div><label for="dreh">Drehen</label><input type="range" id="dreh" min="-180" max="180" step="5" value="${blick.dreh}"></div>
    <div>    <label for="kipp">Von oben ansehen</label><input type="range" id="kipp" min="20" max="90" step="5" value="${blick.kipp}"></div></div>
    <svg class="raum" viewBox="130 0 420 460" role="img" aria-label="3D-Modell von Büro und Gästezimmer"></svg>`;
  const svg=el.querySelector('svg'), dreh=el.querySelector('#dreh'), kipp=el.querySelector('#kipp'), teile=stuecke(punkte);
  const male=()=>{
    blick.dreh=+dreh.value; blick.kipp=+kipp.value;
    const a=blick.dreh*Math.PI/180, t=blick.kipp*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
    const rot=(x,y)=>[(x-463)*c-(y-796)*s,(x-463)*s+(y-796)*c];
    const pr=(x,y,z)=>{const [X,Y]=rot(x,y);return [340+X*.56,250+(Y*Math.sin(t)-z*.8*Math.cos(t))*.56];};
    const flaeche=(ecken,f,o)=>`<polygon points="${ecken.map(e=>e.map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="${f}" fill-opacity="${o}" stroke="${f}" stroke-opacity="${o}" stroke-width=".6"/>`;
    let o=flaeche([[272,486],[655,486],[655,1106],[272,1106]].map(p=>pr(...p,0)),'#8a8a8a',.15);
    // Von hinten nach vorn zeichnen; Wände, die man von außen sieht, werden durchsichtig.
    teile.map(q=>({q,tiefe:rot((q.a[0]+q.b[0])/2,(q.a[1]+q.b[1])/2)[1],deck:!q.n[0]&&!q.n[1]?.8:q.n[0]*s+q.n[1]*c<-.05?.18:1}))
      .sort((u,v)=>u.tiefe-v.tiefe).forEach(({q,deck})=>{
        for(let h=0;h<6;h++){
          const f=q.p&&h<5?bilder[blick.bild].farbe(q.p,h):null;
          o+=flaeche([pr(...q.a,Z[h]),pr(...q.b,Z[h]),pr(...q.b,Z[h+1]),pr(...q.a,Z[h+1])],f||'#8a8a8a',h===5?deck*.35:deck);
        }
      });
    punkte.forEach((p,i)=>{const [x,y]=pr(...p,225);o+=`<circle cx="${x}" cy="${y}" r="11" style="fill:var(--karte);stroke:var(--text)"/><text x="${x}" y="${y+5}" text-anchor="middle" font-size="14">${i+1}</text>`;});
    [['Büro',650],['Gästezimmer',925]].forEach(([n,y])=>{const [x,yy]=pr(450,y,0);o+=`<text x="${x}" y="${yy}" text-anchor="middle" font-size="18">${n}</text>`;});
    svg.innerHTML=o;
    el.querySelector('.stand').textContent=bilder[blick.bild].name+(viele?` (${blick.bild+1} von ${bilder.length})`:'');
  };
  dreh.oninput=kipp.oninput=male;
  const lauf=el.querySelector('#lauf');
  const takt=()=>{
    clearInterval(uhr);
    if(!viele) return;
    lauf.textContent=blick.laeuft?'⏸ Anhalten':'▶ Abspielen';
    if(blick.laeuft) uhr=setInterval(()=>{
      if(!el.isConnected) return clearInterval(uhr);
      blick.bild=(blick.bild+1)%bilder.length;male();
    },2000);
  };
  if(viele) lauf.onclick=()=>{blick.laeuft=!blick.laeuft;takt();};
  // Waagrecht wischen dreht, senkrecht bleibt zum Scrollen (siehe touch-action in stil.css).
  let zuletzt=null;
  svg.onpointerdown=e=>{zuletzt=e.clientX;svg.setPointerCapture(e.pointerId);};
  svg.onpointerup=svg.onpointercancel=()=>{zuletzt=null;};
  svg.onpointermove=e=>{if(zuletzt===null)return;dreh.value=((+dreh.value+(e.clientX-zuletzt)*.6+900)%360)-180;zuletzt=e.clientX;male();};
  male();takt();
}
const R={Z,stuecke,zeige};
if(typeof module!=='undefined') module.exports=R; else window.Raum=R;
})();
