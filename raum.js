'use strict';
// Schematisches 3D-Modell von Büro und Gästezimmer (Grundmaße geschätzt, Lage nach grundriss.js).
(()=>{
// Wände: x1, y1, x2, y2, Richtung in den Raum (0,0 = Trennwand, von beiden Seiten sichtbar)
const WAENDE=[[272,486,655,486,0,1],[655,486,655,825,-1,0],[655,825,655,1106,-1,0],[655,1106,272,1106,0,-1],[452,825,655,825,0,0],[272,825,325,825,0,0],[272,610,272,825,1,0],[272,825,272,1106,1,0]];
const H=[20,30,50,120,150];           // Messhöhen in cm
const HOCH=200, OBEN=165;             // Raumhöhe; darüber ohne Messung
const STUFEN=['#4caf50','#f2c230','#e0483a'], GRAU='#8a8a8a', KIPP=55;
const blick={dreh:25,schaetzen:true,bild:0,laeuft:!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)};
let uhr=null;

// Die beiden Nachbarn von x in [[name, stelle], …] mit ihren Anteilen; außerhalb zählt der Rand allein.
function anteil(liste,x){
  if(!liste.length) return [];
  const i=liste.findIndex(q=>q[1]>=x);
  if(i===0||i<0){const q=liste[i<0?liste.length-1:0];return [[q[0],1],[q[0],0]];}
  const [a,b]=[liste[i-1],liste[i]], w=(x-a[1])/(b[1]-a[1]);
  return [[a[0],1-w],[b[0],w]];
}
const hoehenAnteil=z=>anteil(H.map((h,j)=>[j,h]),z);
// Mischt die Stufen (0 grün, 1 gelb, 2 rot) der Nachbarn. Ist die nächste Messstelle leer, bleibt es grau.
function mische(stufeVon,xs,ys){
  const naechster=l=>l.reduce((a,b)=>b[1]>a[1]?b:a)[0];
  if(!xs.length||stufeVon(naechster(xs),naechster(ys))===null) return null;
  let summe=0,gewicht=0;
  xs.forEach(([p,gx])=>ys.forEach(([j,gy])=>{const s=stufeVon(p,j);if(s!==null&&gx*gy>0){summe+=s*gx*gy;gewicht+=gx*gy;}}));
  return summe/gewicht;
}
// Schätzwert für eine nicht gemessene Stelle: Mittel aus den Höhen am selben Punkt und den Nachbarn an derselben Wand.
function schaetze(stufeVon,wand,p,j){
  const mittel=(liste,x,wert)=>liste.length?anteil(liste,x).reduce((s,[n,g])=>s+wert(n)*g,0):null;
  const hoehen=H.map((h,k)=>[k,h]).filter(([k])=>stufeVon(p,k)!==null);
  const nachbarn=wand.filter(([q])=>stufeVon(q,j)!==null), ich=wand.find(([q])=>q===p);
  const funde=[mittel(hoehen,H[j],k=>stufeVon(p,k)),ich?mittel(nachbarn,ich[1],q=>stufeVon(q,j)):null].filter(v=>v!==null);
  return funde.length?funde.reduce((a,b)=>a+b,0)/funde.length:null;
}
function farbton(s){
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)), i=Math.min(1,Math.floor(s)), a=rgb(STUFEN[i]), b=rgb(STUFEN[i+1]);
  return `rgb(${a.map((v,k)=>Math.round(v+(b[k]-v)*(s-i))).join(',')})`;
}
// Zerlegt die Wände in kurze Stücke; jedes gehört zum nächstgelegenen Messpunkt derselben Wand.
function stuecke(punkte){
  const aus=[];
  WAENDE.forEach(([x1,y1,x2,y2,nx,ny])=>{
    const L=Math.hypot(x2-x1,y2-y1), ux=(x2-x1)/L, uy=(y2-y1)/L;
    const auf=punkte.map(([x,y],i)=>({nr:i+1,t:(x-x1)*ux+(y-y1)*uy,d:Math.abs((x-x1)*uy-(y-y1)*ux)}))
      .filter(q=>q.d<2&&q.t>=0&&q.t<=L).sort((a,b)=>a.t-b.t);
    const schnitt=[0,...auf.slice(1).map((q,i)=>(q.t+auf[i].t)/2),L];
    for(let i=0;i<schnitt.length-1;i++){
      const n=Math.ceil((schnitt[i+1]-schnitt[i])/22), bei=k=>{const t=schnitt[i]+(schnitt[i+1]-schnitt[i])*k/n;return [x1+ux*t,y1+uy*t];};
      for(let k=0;k<n;k++){
        const t=schnitt[i]+(schnitt[i+1]-schnitt[i])*(k+.5)/n;
        aus.push({a:bei(k),b:bei(k+1),n:[nx,ny],p:auf[i]?auf[i].nr:0,nb:anteil(auf.map(q=>[q.nr,q.t]),t),wand:auf.map(q=>[q.nr,q.t])});
      }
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
    +`<label for="dreh">Drehen</label><input type="range" id="dreh" min="-180" max="180" step="5" value="${blick.dreh}">
    <label class="haken"><input type="checkbox" id="schaetzen"${blick.schaetzen?' checked':''}> Lücken schätzen (schraffiert)</label>
    <svg class="raum" viewBox="130 0 420 460" role="img" aria-label="3D-Modell von Büro und Gästezimmer"></svg>`;
  const svg=el.querySelector('svg'), dreh=el.querySelector('#dreh'), teile=stuecke(punkte);
  const stufe=(p,j)=>{const f=bilder[blick.bild].farbe(p,j);return f?STUFEN.indexOf(f):null;};
  // Höhenstreifen: je 10 cm, oberhalb der letzten Messhöhe ein grauer Streifen.
  const reihen=[];for(let z=0;z<OBEN;z+=11) reihen.push([z,Math.min(z+11,OBEN)]);
  reihen.push([OBEN,HOCH]);
  const zellen=teile.flatMap(q=>reihen.map(([u,o])=>({q,u,o,y:hoehenAnteil((u+o)/2)})));
  // Farbe einer Zelle: gemessen, geschätzt (Schraffur) oder grau.
  const ton=c=>{
    if(c.u>=OBEN) return {f:GRAU,geschaetzt:false};
    let s=mische(stufe,c.q.nb,c.y), geschaetzt=false;
    if(s===null&&blick.schaetzen){
      s=mische((p,j)=>stufe(p,j)??schaetze(stufe,c.q.wand,p,j),c.q.nb,c.y);
      geschaetzt=s!==null;
    }
    return {f:s===null?GRAU:farbton(s),geschaetzt};
  };
  const deckung=(x,deck)=>x.geschaetzt?deck*.45:deck;
  const stand=()=>{el.querySelector('.stand').textContent=bilder[blick.bild].name+(viele?` (${blick.bild+1} von ${bilder.length})`:'');};
  // Nächste Runde: nur umfärben, damit die Farben weich überblenden (siehe transition in stil.css).
  const faerbe=()=>{svg.querySelectorAll('[data-z]').forEach(e=>{
    const x=ton(zellen[e.dataset.z]), deck=+e.dataset.deck;
    e.style.fill=e.style.stroke=x.f;
    e.setAttribute('fill-opacity',deckung(x,deck));
    e.setAttribute('stroke-opacity',deck===1&&!x.geschaetzt?1:0);
    e.nextElementSibling.setAttribute('opacity',x.geschaetzt?deck:0);
  });stand();};
  const male=()=>{
    blick.dreh=+dreh.value;
    const a=blick.dreh*Math.PI/180, t=KIPP*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
    const rot=(x,y)=>[(x-463)*c-(y-796)*s,(x-463)*s+(y-796)*c];
    const pr=(x,y,z)=>{const [X,Y]=rot(x,y);return [340+X*.56,250+(Y*Math.sin(t)-z*.8*Math.cos(t))*.56];};
    const ecken=e=>e.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ');
    let o=`<defs><pattern id="schraff" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="6" fill="#fff" fill-opacity=".55"/></pattern></defs><polygon points="${ecken([[272,486],[655,486],[655,1106],[272,1106]].map(p=>pr(...p,0)))}" fill="${GRAU}" fill-opacity=".15"/>`;
    // Von hinten nach vorn zeichnen; Wände, die man von außen sieht, werden durchsichtig.
    zellen.map((z,nr)=>({z,nr,tiefe:rot((z.q.a[0]+z.q.b[0])/2,(z.q.a[1]+z.q.b[1])/2)[1],deck:!z.q.n[0]&&!z.q.n[1]?1:z.q.n[0]*s+z.q.n[1]*c<-.05?.18:1}))
      .sort((u,v)=>u.tiefe-v.tiefe||u.nr-v.nr).forEach(({z,nr,deck})=>{
        const x=ton(z), {a,b}=z.q, d=z.u<OBEN?deck:deck*.35, p=ecken([pr(...a,z.u),pr(...b,z.u),pr(...b,z.o),pr(...a,z.o)]);
        // Ein Rand in Flächenfarbe schließt die Fugen; bei durchsichtigen Wänden gäbe er ein Gitter.
        o+=`<polygon data-z="${nr}" data-deck="${d}" points="${p}" style="fill:${x.f};stroke:${x.f}" fill-opacity="${deckung(x,d)}" stroke-opacity="${d===1&&!x.geschaetzt?1:0}" stroke-width=".8"/><polygon points="${p}" fill="url(#schraff)" opacity="${x.geschaetzt?d:0}"/>`;
      });
    punkte.forEach((p,i)=>{const [x,y]=pr(...p,225);o+=`<circle cx="${x}" cy="${y}" r="11" style="fill:var(--karte);stroke:var(--text)"/><text x="${x}" y="${y+5}" text-anchor="middle" font-size="14">${i+1}</text>`;});
    [['Büro',650],['Gästezimmer',925]].forEach(([n,y])=>{const [x,yy]=pr(450,y,0);o+=`<text x="${x}" y="${yy}" text-anchor="middle" font-size="18">${n}</text>`;});
    svg.innerHTML=o;stand();
  };
  dreh.oninput=male;
  el.querySelector('#schaetzen').onchange=e=>{blick.schaetzen=e.target.checked;male();};
  const lauf=el.querySelector('#lauf');
  const takt=()=>{
    clearInterval(uhr);
    if(!viele) return;
    lauf.textContent=blick.laeuft?'⏸ Anhalten':'▶ Abspielen';
    if(blick.laeuft) uhr=setInterval(()=>{
      if(!el.isConnected) return clearInterval(uhr);
      blick.bild=(blick.bild+1)%bilder.length;faerbe();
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
const R={stuecke,schaetze,mische,farbton,hoehenAnteil,zeige};
if(typeof module!=='undefined') module.exports=R; else window.Raum=R;
})();
