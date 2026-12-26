'use strict';
// Reine Rechen- und Dateilogik, ohne Oberfläche.
(function(){
const PUNKTE=19, HOEHEN=[20,30,50,120,150];
const KOPF=['Datum','Uhrzeit','Raumtemperatur','Luftfeuchte','Messgerät','Messmodus','Messpunkt','20 cm','30 cm','50 cm','120 cm','150 cm','Bemerkung'];
// Angaben zur Horizontalsperre für den Bericht.
const SPERRE=[['firma','Firma'],['mittel','Injektionsmittel'],['liter','Verbrauchte Liter'],['abstand','Lochabstand'],['garantie','Garantie'],['notiz','Sonstiges']];
// Wörter zum Antippen; alles andere in der Bemerkung ist freier Text.
const UMSTAENDE=['Heizung an','Regen','Schnee','Frost','Tauwetter','Hitze','viel gelüftet','Wäsche im Raum','Putz blüht','Schimmel oder Geruch'];
function bemerkungTeile(b){
  const teile=String(b||'').split(', ').filter(Boolean);
  return {woerter:UMSTAENDE.filter(w=>teile.includes(w)),text:teile.filter(t=>!UMSTAENDE.includes(t)).join(', ')};
}
const bemerkungBauen=(woerter,text)=>[...UMSTAENDE.filter(w=>woerter.includes(w)),text.trim()].filter(Boolean).join(', ');
const FELDER=['datum','zeit','temp','rf','geraet','modus'];
const key=(p,h)=>p+'-'+h;
const alleKeys=()=>{const a=[];for(let p=1;p<=PUNKTE;p++)for(const h of HOEHEN)a.push(key(p,h));return a;};
const zahl=v=>typeof v==='number';
const rund=n=>Math.round(n*10)/10;
const fmt=n=>n.toFixed(1).replace('.',',');
// Grenzbereiche laut Anleitung WM700B, Kapitel 7: [trocken unter, nass über]; rotAb = am Gerät eingestellt
const GRENZEN={zement:{name:'Zement',trocken:25,nass:50,rotAb:51},gips:{name:'Gips',trocken:30,nass:60},holz:{name:'Holz',trocken:50,nass:80}};
const grenzen=s=>GRENZEN[s.einst.material]||GRENZEN.zement;
const status=(s,v)=>{const g=grenzen(s);return v<g.trocken?'trocken':(g.rotAb?v>=g.rotAb:v>g.nass)?'nass':'risiko';};
const neuerStand=()=>({runden:[],aus:{'3-50':true,'3-150':true,'16-50':true},einst:{material:'zement',erdVon:100,erdBis:105,gleich:5,sprung:10,injektion:'2026-12-28'}});

function parseZahl(s){
  const t=String(s).trim();
  if(!t) return {ok:true,wert:null};
  if(!/^\d{1,3}([.,]\d+)?$/.test(t)) return {ok:false,wert:null};
  return {ok:true,wert:Number(t.replace(',','.'))};
}
// Diktiertes glätten: "67 Komma 5." wird "67,5". Alles Unklare bleibt ungültig.
const ausDiktat=s=>String(s).trim().replace(/\s*komma\s*/i,',').replace(/\s*([.,])\s*/g,'$1').replace(/[.,]$/,'');
const stempel=r=>r.datum+' '+r.zeit;
const sortiert=runden=>[...runden].sort((a,b)=>stempel(a).localeCompare(stempel(b)));
const istVorher=(s,r)=>r.datum<s.einst.injektion;

function ausgangswert(s,k){
  const w=s.runden.filter(r=>istVorher(s,r)).map(r=>r.werte[k]).filter(zahl);
  return w.length?rund(w.reduce((a,b)=>a+b,0)/w.length):null;
}
function veraenderung(s,r,k){
  const a=ausgangswert(s,k), v=r.werte[k];
  if(s.aus[k]||a===null||!zahl(v)) return null;
  const diff=rund(v-a);
  return {diff,klasse:Math.abs(diff)<=s.einst.gleich?'gleich':diff<0?'gesunken':'gestiegen'};
}
function mittelAenderung(s,r,h){
  const d=[];
  for(let p=1;p<=PUNKTE;p++){const v=veraenderung(s,r,key(p,h));if(v)d.push(v.diff);}
  return d.length?{mittel:rund(d.reduce((a,b)=>a+b,0)/d.length),anzahl:d.length}:null;
}
function mittelWert(s,r,h){
  const w=[];
  for(let p=1;p<=PUNKTE;p++){const k=key(p,h);if(!s.aus[k]&&zahl(r.werte[k]))w.push(r.werte[k]);}
  return w.length?{mittel:rund(w.reduce((a,b)=>a+b,0)/w.length),anzahl:w.length}:null;
}
function vorherigerWert(s,r,k){
  const alt=sortiert(s.runden).filter(x=>stempel(x)<stempel(r)&&zahl(x.werte[k]));
  return alt.length?alt[alt.length-1].werte[k]:null;
}
// Vergleich eines Felds: nach der Sperre mit dem Ausgangswert, sonst mit der letzten Messung.
function vergleich(s,r,k){
  const v=r.werte[k];
  if(s.aus[k]||!zahl(v)) return null;
  let alt=istVorher(s,r)?null:ausgangswert(s,k), gegen='vor der Sperre';
  if(alt===null){alt=vorherigerWert(s,r,k);gegen='letzte Messung';}
  return alt===null?null:{alt,diff:rund(v-alt),gegen};
}
// Wert für den Wandschnitt; p=0 ist der Durchschnitt aller Punkte.
function wandwert(s,r,p,h){
  const punkte=p?[p]:Array.from({length:PUNKTE},(_,i)=>i+1);
  const m=p?null:mittelWert(s,r,h);
  const v=p?(!s.aus[key(p,h)]&&zahl(r.werte[key(p,h)])?r.werte[key(p,h)]:null):(m?m.mittel:null);
  const c=punkte.map(n=>vergleich(s,r,key(n,h))).filter(Boolean);
  if(v===null||!c.length) return {v,alt:null,diff:null,klasse:null,gegen:null};
  const diff=rund(c.reduce((a,x)=>a+x.diff,0)/c.length);
  return {v,alt:p?c[0].alt:null,diff,klasse:Math.abs(diff)<=s.einst.gleich?'gleich':diff<0?'gesunken':'gestiegen',gegen:c[0].gegen};
}
function auffaellig(s,r,k){
  const v=r.werte[k];
  if(!zahl(v)||s.aus[k]) return null;
  if(v<0||v>100) return 'Liegt nicht zwischen 0 und 100';
  const a=vorherigerWert(s,r,k);
  if(a!==null&&Math.abs(v-a)>s.einst.sprung) return 'Großer Sprung, zuletzt '+fmt(a);
  return null;
}
const fehlend=(s,r)=>alleKeys().filter(k=>!s.aus[k]&&r.werte[k]===undefined);

const zelle=t=>/[;"\r\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;
function zuCsv(s){
  const z=[KOPF];
  for(const r of sortiert(s.runden))
    for(let p=1;p<=PUNKTE;p++)
      z.push([...FELDER.map(f=>String(r[f]??'')),String(p),...HOEHEN.map(h=>{const v=r.werte[key(p,h)];return zahl(v)?String(v).replace('.',','):v||'';}),String(r.bemerkung||'')]);
  SPERRE.forEach(([k])=>{const v=(s.einst.sperre||{})[k];if(v) z.push(['#sperre',k,v]);});
  z.push(['#aus',Object.keys(s.aus).filter(k=>s.aus[k]).join(',')]);
  return '\ufeff'+z.map(x=>x.map(zelle).join(';')).join('\r\n')+'\r\n';
}
function zerlegen(text){
  const zeilen=[];let z=[],c='',q=false;
  for(let i=0;i<text.length;i++){
    const x=text[i];
    if(q){ if(x==='"'){ if(text[i+1]==='"'){c+='"';i++;} else q=false; } else c+=x; }
    else if(x==='"'&&c==='') q=true;
    else if(x===';'){z.push(c);c='';}
    else if(x==='\n'){z.push(c);zeilen.push(z);z=[];c='';}
    else if(x!=='\r') c+=x;
  }
  if(c!==''||z.length){z.push(c);zeilen.push(z);}
  return zeilen;
}
function datum(t){
  let m=/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})$/.exec(t);
  if(m) return (m[3].length===2?'20'+m[3]:m[3])+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  return /^\d{4}-\d{2}-\d{2}$/.test(t)?t:null;
}
function ausCsv(text){
  const zeilen=zerlegen(String(text).replace(/^\ufeff/,''));
  if(!zeilen.length||zeilen[0][0]!=='Datum'||zeilen[0][6]!=='Messpunkt') throw new Error('Das ist keine Datei aus der Feuchtemessung.');
  const runden=new Map(), aus={}, sperre={};
  // Spalten nach Überschrift suchen: ältere Dateien haben noch keine 30 cm.
  const spalte=HOEHEN.map(h=>zeilen[0].indexOf(h+' cm'));
  const bem=zeilen[0].indexOf('Bemerkung');
  zeilen.slice(1).forEach((z,i)=>{
    const fehler=t=>{throw new Error('Zeile '+(i+2)+': '+t);};
    if(z[0]==='#aus'){(z[1]||'').split(',').filter(k=>alleKeys().includes(k)).forEach(k=>aus[k]=true);return;}
    if(z[0]==='#sperre'){if(SPERRE.some(([k])=>k===z[1])&&z[2]) sperre[z[1]]=z[2];return;}
    if(z.every(c=>c==='')) return;
    const kopf={};FELDER.forEach((f,n)=>kopf[f]=z[n]||'');
    kopf.datum=datum(kopf.datum)||fehler('Datum unlesbar');
    kopf.zeit=kopf.zeit.replace(/^(\d{1,2}:\d{2}):\d{2}$/,'$1').replace(/^(\d):/,'0$1:');
    if(z[bem]) kopf.bemerkung=z[bem];
    const p=Number(z[6]);
    if(!Number.isInteger(p)||p<1||p>PUNKTE) fehler('Messpunkt unbekannt');
    const id=stempel(kopf);
    if(!runden.has(id)) runden.set(id,{...kopf,werte:{}});
    HOEHEN.forEach((h,n)=>{
      const t=(z[spalte[n]]||'').trim();
      if(t==='x'){runden.get(id).werte[key(p,h)]='x';return;}
      const e=parseZahl(t);
      if(!e.ok) fehler('Wert "'+t+'" unlesbar');
      if(e.wert!==null) runden.get(id).werte[key(p,h)]=e.wert;
    });
  });
  return {runden:sortiert([...runden.values()]),aus,sperre};
}
function zusammen(stand,neu){
  const s=JSON.parse(JSON.stringify(stand)), konflikte=[];
  let neueRunden=0, ergaenzt=0;
  if(!s.runden.length&&Object.keys(neu.aus).length) s.aus={...neu.aus};
  for(const r of neu.runden){
    const da=s.runden.find(x=>stempel(x)===stempel(r));
    if(!da){s.runden.push(JSON.parse(JSON.stringify(r)));neueRunden++;continue;}
    FELDER.forEach(f=>{if(!da[f]) da[f]=r[f];});
    const a=da.bemerkung||'', b=r.bemerkung||'';
    if(b&&!a.includes(b)) da.bemerkung=!a||b.includes(a)?b:a+', '+b;
    for(const [k,v] of Object.entries(r.werte)){
      if(da.werte[k]===undefined){da.werte[k]=v;ergaenzt++;}
      else if(da.werte[k]!==v) konflikte.push({datum:r.datum,zeit:r.zeit,key:k,hier:da.werte[k],datei:v});
    }
  }
  for(const [k,v] of Object.entries(neu.sperre||{})){
    s.einst.sperre=s.einst.sperre||{};
    if(!s.einst.sperre[k]) s.einst.sperre[k]=v;
  }
  s.runden=sortiert(s.runden);
  return {stand:s,konflikte,neueRunden,ergaenzt};
}
// Bilderfolge für die 3D-Ansicht: Mittel vor der Sperre (datum null), dann jede Runde danach.
function ablauf(s){
  const vorher={};
  alleKeys().forEach(k=>{const v=ausgangswert(s,k);if(v!==null) vorher[k]=v;});
  const nachher=sortiert(s.runden).filter(r=>!istVorher(s,r)).map(r=>({datum:r.datum,werte:r.werte}));
  return s.runden.some(r=>istVorher(s,r))?[{datum:null,werte:vorher},...nachher]:nachher;
}
const K={SPERRE,UMSTAENDE,bemerkungTeile,bemerkungBauen,ablauf,GRENZEN,grenzen,status,PUNKTE,HOEHEN,key,alleKeys,fmt,neuerStand,parseZahl,ausDiktat,stempel,sortiert,istVorher,ausgangswert,veraenderung,mittelAenderung,mittelWert,wandwert,vorherigerWert,auffaellig,fehlend,zuCsv,ausCsv,zusammen};
if(typeof module!=='undefined') module.exports=K; else window.K=K;
})();
