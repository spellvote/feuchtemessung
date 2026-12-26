'use strict';
// Bericht zum Drucken: Vorher-Mittel gegen die neueste Messung nach der Sperre.
(()=>{
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const de=d=>d.split('-').reverse().join('.');
const PFEIL={gesunken:'↓',gleich:'=',gestiegen:'↑'};

function html(K,s,heute){
  const runden=K.sortiert(s.runden), vorher=runden.filter(r=>K.istVorher(s,r)), jetzt=runden.filter(r=>!K.istVorher(s,r)).pop();
  const zeige=v=>typeof v==='number'?K.fmt(v):v==='x'?'ging nicht':'–';
  const mittel=a=>a.length?K.fmt(a.reduce((x,y)=>x+y,0)/a.length):'–';
  const werte=(p,h)=>{const k=K.key(p,h);return s.aus[k]?null:{k,alt:K.ausgangswert(s,k),neu:jetzt?jetzt.werte[k]:undefined,a:jetzt?K.veraenderung(s,jetzt,k):null};};
  const punkte=Array.from({length:K.PUNKTE},(_,i)=>i+1);

  let o=`<h1>Feuchtemessung Keller</h1><p>Bericht vom ${de(heute)}. Horizontalsperre (Injektion) am ${de(s.einst.injektion)}.<br>
    Vorher: ${vorher.length?'Mittel aus '+vorher.map(r=>de(r.datum)).join(', '):'keine Messung vorhanden'}.
    ${jetzt?'Aktuell: Messung vom '+de(jetzt.datum)+'.':'Noch keine Messung nach der Sperre.'}</p>`;

  const sperre=K.SPERRE.filter(([k])=>(s.einst.sperre||{})[k]);
  if(sperre.length) o+=`<h2>Angaben zur Sperre</h2><table>${sperre.map(([k,n])=>`<tr><th>${n}</th><td class="bem">${esc(s.einst.sperre[k])}</td></tr>`).join('')}</table>`;

  if(jetzt){
    const zahl={gesunken:0,gleich:0,gestiegen:0};
    punkte.forEach(p=>K.HOEHEN.forEach(h=>{const w=werte(p,h);if(w&&w.a)zahl[w.a.klasse]++;}));
    o+=`<h2>Ergebnis</h2><p>${zahl.gesunken} gesunken, ${zahl.gleich} etwa gleich, ${zahl.gestiegen} gestiegen (etwa gleich = höchstens ${s.einst.gleich} Unterschied).</p>
      <table><tr><th>Höhe</th><th>vorher</th><th>aktuell</th><th>Änderung</th><th>Felder</th></tr>${K.HOEHEN.map(h=>{
        const g=punkte.map(p=>werte(p,h)).filter(w=>w&&w.a), m=K.mittelAenderung(s,jetzt,h);
        return `<tr><td>${h} cm</td><td>${mittel(g.map(w=>w.alt))}</td><td>${mittel(g.map(w=>w.neu))}</td><td>${m?(m.mittel>0?'+':'')+K.fmt(m.mittel):'–'}</td><td>${g.length}</td></tr>`;}).join('')}</table>
      <p>Mittelwerte nur aus Feldern, die vorher und aktuell gemessen wurden.</p>`;
  }

  o+=`<h2>${jetzt?'Alle Messpunkte (vorher und aktuell)':'Alle Messpunkte (vorher)'}</h2><table><tr><th>Punkt</th>${K.HOEHEN.map(h=>`<th>${h} cm</th>`).join('')}</tr>${punkte.map(p=>`<tr><td>${p}</td>${K.HOEHEN.map(h=>{
    const w=werte(p,h);
    if(!w) return '<td>aus</td>';
    return `<td>${jetzt?zeige(w.alt)+' → '+zeige(w.neu)+(w.a?' '+PFEIL[w.a.klasse]:''):zeige(w.alt)}</td>`;}).join('')}</tr>`).join('')}</table>`;

  o+=`<h2>Messrunden</h2><table><tr><th>Datum</th><th>Uhrzeit</th><th>Raum °C</th><th>Luft %</th><th>Gerät</th><th>Bemerkung</th></tr>${runden.map(r=>
    `<tr><td>${de(r.datum)}</td><td>${esc(r.zeit)}</td><td>${esc(r.temp||'–')}</td><td>${esc(r.rf||'–')}</td><td>${esc(r.geraet||'–')}</td><td class="bem">${esc(r.bemerkung||'–')}</td></tr>`).join('')}</table>`;

  const g=K.grenzen(s);
  return o+`<p>Grenzwerte für ${esc(g.name)}: trocken unter ${g.trocken}, nass ${g.rotAb?'ab '+g.rotAb:'über '+g.nass}. „aus“ = Feld nicht messbar, „–“ = nicht gemessen.<br>Eigene Messung mit Handgerät, Richtwerte, kein Gutachten.</p>`;
}
const B={html};
if(typeof module!=='undefined') module.exports=B; else window.Bericht=B;
})();
