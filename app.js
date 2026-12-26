'use strict';
(function(){
const SPEICHER='feuchte';
const $=s=>document.querySelector(s);
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const main=$('#main');
const meldung=t=>{$('#meldung').textContent=t;};
let stand, gesperrt=false;
try{
  const roh=localStorage.getItem(SPEICHER);
  stand=roh?JSON.parse(roh):K.neuerStand();
}catch(e){stand=K.neuerStand();gesperrt=true;}
let ansicht='messen', aktiv=null, punkt=1, wahl={runde:null,hoehe:20,punkt:1,wand:0};

function sichern(){
  if(gesperrt) return meldung('Achtung: Der Speicher ist nicht lesbar. Es wird nichts gespeichert.');
  try{localStorage.setItem(SPEICHER,JSON.stringify(stand));}
  catch(e){meldung('Speichern fehlgeschlagen! Werte bitte notieren.');}
}
const deDatum=d=>d.split('-').reverse().join('.');
const name=r=>deDatum(r.datum)+' '+r.zeit;
const runde=()=>stand.runden.find(r=>K.stempel(r)===aktiv);
const zeigeWert=v=>typeof v==='number'?K.fmt(v):v==='x'?'ging nicht':'';

function planSvg(marke,klein){
  const p=PLAN.punkte.map(([x,y],i)=>{
    const m=marke(i+1);
    return `<g class="punkt" data-punkt="${i+1}" tabindex="0" role="button" aria-label="Messpunkt ${i+1}"><circle cx="${x}" cy="${y}" r="${m.r||23}" style="fill:${m.farbe};fill-opacity:${m.deck??1}" stroke="var(--text)" stroke-width="${m.dick||2}"/><text x="${x}" y="${y+8}" text-anchor="middle" font-size="23" font-weight="700">${i+1}</text>${m.zeichen?`<text x="${x+(PLAN.pfeil[i+1]||(x>640?[-42,10]:[0,52]))[0]}" y="${y+(PLAN.pfeil[i+1]||(x>640?[-42,10]:[0,52]))[1]}" text-anchor="middle" font-size="34" font-weight="700">${m.zeichen}</text>`:''}</g>`;
  }).join('');
  return `<svg class="${klein?'klein':''}" viewBox="${PLAN.box}" aria-label="Messplan"><path d="${PLAN.waende}" fill="none" stroke="var(--rand)" stroke-width="12"/>${p}</svg>`;
}
const beiPunkt=fn=>main.querySelectorAll('.punkt').forEach(g=>{
  g.onclick=()=>fn(Number(g.dataset.punkt));
  g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn(Number(g.dataset.punkt));}};
});

/* Messen */
function messen(){
  const r=aktiv&&runde();
  if(!r) return start();
  if(punkt>K.PUNKTE) return fertig(r);
  const diktat=!!stand.einst.diktieren;
  const lesen=t=>K.parseZahl(diktat?K.ausDiktat(t):t);
  const felder=K.HOEHEN.map(h=>{
    const k=K.key(punkt,h), v=r.werte[k];
    if(stand.aus[k]) return `<div class="feld"><span>${h} cm</span><span>– ausgeschaltet</span><span></span></div>`;
    const alt=K.vorherigerWert(stand,r,k), hin=K.auffaellig(stand,r,k);
    return `<div class="feld"><label for="f${h}">${h} cm</label>${v==='x'
      ?`<span>ging heute nicht</span><button data-doch="${k}">doch messen</button>`
      :`<input id="f${h}" data-k="${k}" inputmode="${diktat?'text':'decimal'}" autocomplete="off" autocorrect="off" value="${v===undefined?'':K.fmt(v)}"><button data-nicht="${k}">geht heute nicht</button>`}
      <small></small><small>${alt===null?'':'zuletzt '+K.fmt(alt)}</small><span></span>
      <p class="hinweis" id="h${h}" aria-live="polite">${hin?esc(hin):''}</p></div>`;
  }).join('');
  main.innerHTML=`<div class="zwei"><div class="karte"><div>Runde ${name(r)}</div><h1>Messpunkt ${punkt} <small>von ${K.PUNKTE}</small></h1>
    <div class="reihe"><button id="diktat" aria-pressed="${diktat}">🎤 Diktieren: ${diktat?'an':'aus'}</button></div>
    ${diktat?'<p class="leise">Feld antippen, dann das Mikrofon auf der Tastatur. Die App springt von selbst weiter. Werte kurz ansehen.</p>':''}${felder}
    <div class="reihe"><button id="zurueck">Zurück</button><button id="weiter" class="haupt">${punkt===K.PUNKTE?'Fertig':'Weiter'}</button></div></div>
    <div class="karte">${planSvg(p=>({farbe:p===punkt?'var(--auf)':'var(--karte)'}),true)}<div class="reihe"><button id="ende">Zur Rundenliste</button></div></div></div>`;
  $('#diktat').onclick=()=>{stand.einst.diktieren=!diktat;sichern();zeichne();};
  // Beim Diktieren den alten Inhalt markieren, damit nichts angehängt wird.
  if(diktat) main.querySelectorAll('input[data-k]').forEach(i=>i.onfocus=()=>i.select());
  // Nach dem Diktieren ins nächste Feld, sobald kurz nichts mehr kommt.
  // Ganze Zahlen warten länger, weil das Komma noch folgen kann.
  let warten;
  const weiterSpringen=i=>{
    clearTimeout(warten);
    const e=lesen(i.value);
    if(!diktat||!e.ok||e.wert===null||e.wert>100) return;
    warten=setTimeout(()=>{
      if(document.activeElement!==i) return;
      const felder=[...main.querySelectorAll('input[data-k]')], n=felder[felder.indexOf(i)+1];
      if(n) n.focus(); else i.blur();
    },/[.,]\d/.test(K.ausDiktat(i.value))?1200:2500);
  };
  main.querySelectorAll('input[data-k]').forEach(i=>i.oninput=()=>{
    weiterSpringen(i);
    const e=lesen(i.value), k=i.dataset.k, hin=$('#h'+k.split('-')[1]);
    if(!e.ok){delete r.werte[k];hin.textContent='Keine gültige Zahl – nicht gespeichert';}
    else{ if(e.wert===null) delete r.werte[k]; else r.werte[k]=e.wert; hin.textContent=''; }
    sichern();
  });
  main.querySelectorAll('input[data-k]').forEach(i=>i.onchange=()=>{
    const e=lesen(i.value);
    // Nach dem Diktieren zeigen, was gespeichert wurde.
    if(diktat&&e.ok&&e.wert!==null) i.value=K.fmt(e.wert);
    if(e.ok) $('#h'+i.dataset.k.split('-')[1]).textContent=K.auffaellig(stand,r,i.dataset.k)||'';
  });
  main.querySelectorAll('[data-nicht]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.nicht;
    if(r.werte[k]!==undefined&&!confirm('Der eingetragene Wert wird entfernt. In Ordnung?')) return;
    r.werte[k]='x';sichern();zeichne();
  });
  main.querySelectorAll('[data-doch]').forEach(b=>b.onclick=()=>{delete r.werte[b.dataset.doch];sichern();zeichne();});
  $('#zurueck').onclick=()=>{ if(punkt>1) punkt--; else aktiv=null; zeichne(true); };
  $('#weiter').onclick=()=>{punkt++;zeichne(true);};
  $('#ende').onclick=()=>{aktiv=null;zeichne(true);};
  beiPunkt(p=>{punkt=p;zeichne(true);});
}
// Bemerkung zur Runde: Wörter antippen, dazu freier Text.
function bemerkungFeld(wert){
  const t=K.bemerkungTeile(wert);
  return `<label for="notiz">Bemerkung (Wetter, Heizung …)</label><div class="reihe merk">${K.UMSTAENDE.map(w=>`<button type="button" data-wort="${w}" aria-pressed="${t.woerter.includes(w)}">${w}</button>`).join('')}</div>
    <input id="notiz" type="text" value="${esc(t.text)}" placeholder="eigener Text">`;
}
function bemerkungBinden(speichern){
  const wert=()=>K.bemerkungBauen([...main.querySelectorAll('[data-wort][aria-pressed=true]')].map(b=>b.dataset.wort),$('#notiz').value);
  main.querySelectorAll('[data-wort]').forEach(b=>b.onclick=()=>{b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');speichern(wert());});
  $('#notiz').oninput=()=>speichern(wert());
}
function start(){
  const jetzt=new Date(), z=n=>String(n).padStart(2,'0');
  const letzte=K.sortiert(stand.runden).pop()||{};
  const f=(id,text,wert,art='text',mehr='')=>`<label for="${id}">${text}</label><input id="${id}" type="${art}" value="${esc(wert)}" ${mehr}>`;
  const alte=K.sortiert(stand.runden).reverse().map(r=>{const n=K.fehlend(stand,r).length;return `<div class="reihe"><button data-runde="${K.stempel(r)}">${name(r)} – ${n?n+' Werte fehlen':'vollständig'}</button></div>`;}).join('');
  main.innerHTML=`<div class="zwei"><form class="karte" id="neu"><h1>Neue Runde</h1>
    ${f('datum','Datum',`${jetzt.getFullYear()}-${z(jetzt.getMonth()+1)}-${z(jetzt.getDate())}`,'date','required')}
    ${f('zeit','Uhrzeit',z(jetzt.getHours())+':'+z(jetzt.getMinutes()),'time','required')}
    ${f('temp','Raumtemperatur in °C','','text','inputmode="decimal"')}
    ${f('rf','Relative Luftfeuchte in %','','text','inputmode="decimal"')}
    ${f('geraet','Messgerät',letzte.geraet||'DURFICST WM700B')}
    ${bemerkungFeld('')}
    <div class="reihe"><button class="haupt">Messung beginnen</button></div></form>
    <div class="karte"><h2>Vorhandene Runden</h2>${alte||'<p>Noch keine. Unter „Daten“ kannst du eine Datei einlesen.</p>'}</div></div>`;
  let bemerkung='';
  bemerkungBinden(b=>{bemerkung=b;});
  $('#neu').onsubmit=e=>{
    e.preventDefault();
    const r={datum:$('#datum').value,zeit:$('#zeit').value,temp:$('#temp').value.trim(),rf:$('#rf').value.trim(),geraet:$('#geraet').value.trim(),modus:'',bemerkung,werte:{}};
    if(!stand.runden.some(x=>K.stempel(x)===K.stempel(r))) stand.runden.push(r);
    aktiv=K.stempel(r);punkt=1;sichern();
    if(navigator.storage&&navigator.storage.persist) navigator.storage.persist();
    zeichne(true);
  };
  main.querySelectorAll('[data-runde]').forEach(b=>b.onclick=()=>{
    aktiv=b.dataset.runde;const f=K.fehlend(stand,runde())[0];punkt=f?Number(f.split('-')[0]):1;zeichne(true);
  });
}
function fertig(r){
  const f=K.fehlend(stand,r);
  main.innerHTML=`<div class="karte"><h1>Runde ${name(r)}</h1>
    ${f.length?`<p class="gestiegen">Es fehlen ${f.length} Werte:</p><div class="reihe">${[...new Set(f.map(k=>k.split('-')[0]))].map(p=>`<button data-p="${p}">Punkt ${p}</button>`).join('')}</div>`:'<p>Alles eingetragen.</p>'}
    ${bemerkungFeld(r.bemerkung)}
    <p>Jetzt sichern: Schick dir die Datei selbst zu.</p>
    <div class="reihe"><button id="send" class="haupt">Senden / Sichern</button><button id="aus">Zur Auswertung</button><button id="zur">Zurück</button></div></div>`;
  main.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{punkt=Number(b.dataset.p);zeichne(true);});
  bemerkungBinden(b=>{r.bemerkung=b;sichern();});
  $('#send').onclick=senden;
  $('#zur').onclick=()=>{punkt=K.PUNKTE;zeichne(true);};
  $('#aus').onclick=()=>{wahl.runde=aktiv;ansicht='auswerten';zeichne(true);};
}

/* Auswertung */
// Farbe nach den Grenzbereichen aus der Geräteanleitung.
const farbe=v=>({trocken:'#4caf50',risiko:'#f2c230',nass:'#e0483a'})[K.status(stand,v)];
const grenzText=()=>{const g=K.grenzen(stand);return `${g.rotAb?'Wie am Gerät eingestellt':'Laut Geräteanleitung'} für ${g.name}: grün = trocken (unter ${g.trocken}), gelb = Risiko (ab ${g.trocken}), rot = nass (${g.rotAb?'ab '+g.rotAb:'über '+g.nass}).`;};
function kurven(reihen,runden,einheit){
  const w=600,h=300,l=55,u=40,alle=reihen.flatMap(r=>r.werte).filter(v=>v!==null);
  if(!alle.length) return '<p>Noch keine Werte.</p>';
  let min=Math.floor(Math.min(0,...alle)/10)*10, max=Math.ceil(Math.max(0,...alle)/10)*10;
  if(max-min<20){max+=10;min-=10;}
  const tag=d=>new Date(d+'T12:00').getTime();
  const t=runden.map(r=>tag(r.datum)+Number(r.zeit.slice(0,2))*36e5);
  const t0=Math.min(...t,tag(stand.einst.injektion)), t1=Math.max(...t,tag(stand.einst.injektion));
  const x=v=>l+(w-l-75)*(t1===t0?.5:(v-t0)/(t1-t0)), y=v=>10+(h-u-10)*(1-(v-min)/(max-min));
  const art=['','10 5','3 4','14 4 3 4','20 6'];
  let s=[min,(min+max)/2,0,max].map(v=>`<line x1="${l}" x2="${w-10}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rand)" stroke-width="${v===0?2:.5}"/><text x="${l-8}" y="${y(v)+6}" text-anchor="end" font-size="16">${v}</text>`).join('');
  const xi=x(tag(stand.einst.injektion));
  s+=`<line x1="${xi}" x2="${xi}" y1="10" y2="${h-u}" stroke="var(--auf)" stroke-width="3"/><text x="${xi+5}" y="24" font-size="15">Sperre</text>`;
  reihen.forEach((r,n)=>{
    const p=r.werte.map((v,i)=>v===null?null:[x(t[i]),y(v)]).filter(Boolean);
    s+=`<polyline points="${p.join(' ')}" fill="none" stroke="var(--blau)" stroke-width="3" stroke-dasharray="${art[n]}"/>`+p.map(([a,b])=>`<circle cx="${a}" cy="${b}" r="4" style="fill:var(--blau)"/>`).join('');
    if(p.length){const e=p[p.length-1];s+=`<text x="${e[0]+8}" y="${e[1]-6}" font-size="14">${r.name}</text>`;}
  });
  s+=`<text x="${l}" y="${h-12}" font-size="16">${deDatum(runden[0].datum)}</text><text x="${w-10}" y="${h-12}" text-anchor="end" font-size="16">${deDatum(runden[runden.length-1].datum)}</text>`;
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${einheit}">${s}</svg><p><small>${einheit}. Linien: ${reihen.map((r,n)=>r.name+' '+['durchgezogen','gestrichelt','gepunktet','Strich-Punkt','lang gestrichelt'][n]).join(', ')}.</small></p>`;
}
// Kellerwand im Schnitt, je Messhöhe nach trocken / Risiko / nass gefärbt.
function wandschnitt(r){
  const p=wahl.wand, innen=[9,10,11,19].includes(p), H=K.HOEHEN;
  const w=H.map(h=>K.wandwert(stand,r,p,h));
  const erdVon=stand.einst.erdVon??100, erdBis=stand.einst.erdBis??105;
  // Durchschnitt wird gerundet angezeigt, also auch gerundet eingestuft.
  if(!p) w.forEach(x=>{if(x.v!==null) x.v=Math.round(x.v);});
  const ton=v=>v===null?'#999':farbe(v);
  const y=cm=>350-cm*1.8, text=(x,yy,t,g=17,mehr='')=>`<text x="${x}" y="${yy}" font-size="${g}" ${mehr}>${t}</text>`;
  let o=text(0,32,'Keller innen')+text(300,32,innen?'Innenraum':'Außenbereich');
  if(!innen) o+=`<rect x="290" y="${y(erdBis)}" width="140" height="${y(erdVon)-y(erdBis)}" fill="#66523a" fill-opacity=".5"/><rect x="290" y="${y(erdVon)}" width="140" height="${350-y(erdVon)}" fill="#66523a"/>`+text(294,y(erdBis)-8,`ca. ${erdVon}–${erdBis} cm`,16)+text(322,y(60),'Erdreich',20,'style="fill:#fff"');
  for(let n=0;n<16;n++){
    const lo=n*11.25, mitte=lo+5.6, j=mitte<25?0:mitte<40?1:mitte<85?2:mitte<135?3:mitte<165?4:-1, oben=y(lo+11.25);
    o+=`<rect x="210" y="${oben}" width="80" height="20.25" fill="${j<0?'#aaa':ton(w[j].v)}" stroke="#666"/><line x1="${n%2?236:264}" x2="${n%2?236:264}" y1="${oben}" y2="${oben+20.25}" stroke="#666"/>`;
  }
  // Bohrlöcher der Sperre: Reihe in 20 cm, versetzt dazwischen 7,5 cm tiefer.
  // Lochabstand 12 cm, im selben Maßstab wie die Höhe (1,8 je cm).
  [[20,0],[12.5,10.8]].forEach(([cm,versatz])=>[0,1,2].forEach(i=>{const x=225+versatz+i*12*1.8;o+=`<circle cx="${x}" cy="${y(cm)}" r="5" fill="#1e88e5" stroke="#fff" stroke-width="1.5"/>`;}));
  o+=`<line x1="210" x2="290" y1="${y(120)}" y2="${y(120)}" stroke="#9b59d0" stroke-width="5" stroke-dasharray="10 6"/>`;
  H.forEach((h,j)=>{
    const x=w[j], yy=y(h), ty={20:329,30:285,50:241}[h]??yy;
    o+=text(0,ty+6,h+' cm')+text(75,ty-7,x.v===null?'–':p?K.fmt(x.v):Math.round(x.v),20,'font-weight="700"')
      +(x.v===null?'':text(136,ty-7,K.status(stand,x.v).toUpperCase(),13,'font-weight="700"'))
      +`<path d="M75 ${ty}H170L206 ${yy}" fill="none" stroke="${ton(x.v)}" stroke-width="2" stroke-dasharray="6 5"/><circle cx="210" cy="${yy}" r="9" fill="${ton(x.v)}" stroke="#222" stroke-width="2"/>`;
    if(x.diff!==null) o+=text(75,ty+16,(x.alt===null?'':'vorher '+K.fmt(x.alt)+' ')+{gesunken:'↓ ',gleich:'= ',gestiegen:'↑ '}[x.klasse]+(x.diff>0?'+':'')+K.fmt(x.diff),14,`style="fill:var(--${{gesunken:'ab',gleich:'leise',gestiegen:'auf'}[x.klasse]})" font-weight="700"`);
  });
  o+=`<line x1="0" x2="430" y1="351" y2="351" stroke="var(--text)" stroke-width="4"/>`+text(196,374,'Kellerfußboden',15);
  const gegen=(w.find(x=>x.gegen)||{}).gegen;
  return `<h2>Feuchte an der Wand</h2><label for="wand">Messpunkt</label><select id="wand"><option value="0">Durchschnitt aller Punkte</option>${PLAN.punkte.map((_,i)=>`<option value="${i+1}" ${p===i+1?'selected':''}>Punkt ${i+1}${[9,10,11,19].includes(i+1)?' (Innenwand)':''}</option>`).join('')}</select>
    <svg class="wand" viewBox="0 0 430 382" role="img" aria-label="Wandschnitt: ${H.map((h,j)=>h+' cm '+(w[j].v===null?'kein Wert':K.fmt(w[j].v))+(w[j].klasse?' '+w[j].klasse:'')).join(', ')}">${o}</svg>
    <p class="leise">${gegen?'Die Pfeile vergleichen mit: '+(gegen==='letzte Messung'?'der letzten Messung':'den Werten vor der Sperre')+'.':'Noch keine frühere Messung zum Vergleichen.'} ${grenzText()} Richtwerte, kein Gutachten. Grau = nicht gemessen. Blaue Punkte = Bohrlöcher der Sperre (alle 12 cm, Reihen in 20 und 12,5 cm, versetzt), violett = UV-Linie.</p>`;
}
function auswerten(){
  const runden=K.sortiert(stand.runden);
  if(!runden.length){main.innerHTML='<div class="karte"><p>Noch keine Messung vorhanden.</p></div>';return;}
  let r=runden.find(x=>K.stempel(x)===wahl.runde)||runden[runden.length-1];
  const h=wahl.hoehe, vergleich=!K.istVorher(stand,r)&&runden.some(x=>K.istVorher(stand,x));
  const marke=p=>{
    const k=K.key(p,h), v=r.werte[k], dick=p===wahl.punkt?7:2;
    if(stand.aus[k]||typeof v!=='number') return {farbe:'var(--karte)',dick,zeichen:'–'};
    if(!vergleich) return {farbe:'var(--blau)',deck:.1+.6*Math.min(v,100)/100,dick};
    const a=K.veraenderung(stand,r,k);
    if(!a) return {farbe:'var(--karte)',dick,zeichen:'?'};
    return {farbe:`var(--${{gesunken:'ab',gleich:'gleich',gestiegen:'auf'}[a.klasse]})`,deck:.65,dick,zeichen:{gesunken:'↓',gleich:'=',gestiegen:'↑'}[a.klasse]};
  };
  const zahlen={gesunken:0,gleich:0,gestiegen:0};
  K.alleKeys().forEach(k=>{const a=K.veraenderung(stand,r,k);if(a)zahlen[a.klasse]++;});
  const summe=vergleich?`<p>Gegenüber vor der Sperre: <b class="gesunken">${zahlen.gesunken} gesunken</b>, <b class="gleich">${zahlen.gleich} etwa gleich</b>, <b class="gestiegen">${zahlen.gestiegen} gestiegen</b>.</p>
    <table><tr><th>Höhe</th><th>mittlere Änderung</th><th>Felder</th></tr>${K.HOEHEN.map(x=>{const m=K.mittelAenderung(stand,r,x);return `<tr><td>${x} cm</td><td>${m?(m.mittel>0?'+':'')+K.fmt(m.mittel):'–'}</td><td>${m?m.anzahl:0}</td></tr>`;}).join('')}</table>`
    :'<p>Diese Runde zeigt Werte: je dunkler, desto höher. Der Vergleich „gesunken oder gestiegen“ erscheint bei Runden ab dem Tag der Sperre.</p>';
  const nachher=runden.some(x=>!K.istVorher(stand,x))&&runden.some(x=>K.istVorher(stand,x));
  const mittel=K.HOEHEN.map(x=>({name:x+' cm',werte:runden.map(q=>{const m=K.mittelAenderung(stand,q,x);return m?m.mittel:null;})}));
  const p=wahl.punkt;
  const tabelle=`<table><tr><th>Punkt</th>${K.HOEHEN.map(x=>`<th>${x} cm</th>`).join('')}</tr>${PLAN.punkte.map((_,i)=>`<tr><td>${i+1}</td>${K.HOEHEN.map(x=>{const k=K.key(i+1,x);if(stand.aus[k])return '<td>–</td>';const a=K.veraenderung(stand,r,k),z=vergleich&&a;return `<td class="${z?a.klasse:''}">${zeigeWert(r.werte[k])}${z?' '+{gesunken:'↓',gleich:'=',gestiegen:'↑'}[a.klasse]:''}</td>`;}).join('')}</tr>`).join('')}</table>`;
  const klima=[['Luft','rf'],['°C','temp']].map(([n,feld])=>({name:n,werte:runden.map(q=>{const z=K.parseZahl(q[feld]??'');return z.ok?z.wert:null;})}));
  const klimaKarte=klima.some(x=>x.werte.some(v=>v!==null))?`<div class="karte"><h2>Raumklima über die Zeit</h2>${kurven(klima,runden,'Luftfeuchte in % und Raumtemperatur in °C')}</div>`:'';
  main.innerHTML=`<div class="reihe"><button id="bericht">Bericht zum Drucken</button></div><label for="r">Runde</label><select id="r">${runden.map(x=>`<option value="${K.stempel(x)}" ${x===r?'selected':''}>${name(x)}</option>`).join('')}</select>
    <p>Raum: ${esc(r.temp||'–')} °C, Luftfeuchte ${esc(r.rf||'–')} %${r.bemerkung?'<br>Bemerkung: '+esc(r.bemerkung):''}</p>
    <div class="zwei"><div class="links"><div class="karte"><div class="reihe hoehen">${K.HOEHEN.map(x=>`<button data-h="${x}" aria-pressed="${x===h}">${x} cm</button>`).join('')}</div>${planSvg(marke)}</div>
    <div class="karte raumkarte"><h2>3D-Ansicht der Räume</h2><div id="raum"></div><p class="leise">Schematisch (2 m hoch, Länge und Breite geschätzt). Farben wie beim Wandschnitt. Schraffiert = aus Nachbarwerten geschätzt, kein Messwert. Grau = nicht gemessen.</p></div></div>
    <div><div class="karte">${wandschnitt(r)}</div><div class="karte">${summe}</div>
    <div class="karte"><h2>Alle Punkte über die Zeit</h2>${nachher?kurven(mittel,runden,'Mittlere Änderung gegenüber vor der Sperre (unter 0 = gesunken)'):'<p>Erscheint nach der ersten Messung nach der Sperre.</p>'}</div>${klimaKarte}</div></div>
    <div class="karte scroll"><h2>Tabelle ${name(r)}</h2>${tabelle}<div class="reihe"><button id="druck">Drucken</button></div></div>`;
  $('#r').onchange=e=>{wahl.runde=e.target.value;zeichne();};
  main.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{wahl.hoehe=Number(b.dataset.h);zeichne();});
  $('#druck').onclick=()=>print();
  $('#bericht').onclick=()=>{ansicht='bericht';zeichne(true);};
  Raum.zeige($('#raum'),PLAN.punkte,K.ablauf(stand).map(b=>({
    name:b.datum?deDatum(b.datum):'Vor der Sperre',
    farbe:(p,j)=>{const k=K.key(p,K.HOEHEN[j]),v=b.werte[k];return !stand.aus[k]&&typeof v==='number'?farbe(v):null;}
  })));
  $('#wand').onchange=e=>{wahl.wand=Number(e.target.value);if(wahl.wand)wahl.punkt=wahl.wand;zeichne();};
  beiPunkt(n=>{wahl.punkt=wahl.wand=n;zeichne();});
}

function bericht(){
  main.innerHTML=`<div class="reihe"><button id="drucken" class="haupt">Drucken / als PDF</button><button id="zurueck">Zurück</button></div><div class="karte scroll bericht">${Bericht.html(K,stand,new Date().toLocaleDateString('sv'))}</div>`;
  $('#drucken').onclick=()=>print();
  $('#zurueck').onclick=()=>{ansicht='auswerten';zeichne(true);};
}

/* Daten */
async function senden(){
  const d=new Date().toISOString().slice(0,10);
  const datei=new File([K.zuCsv(stand)],`Feuchtemessung-${d}.csv`,{type:'text/csv'});
  if(navigator.canShare&&navigator.canShare({files:[datei]})){
    try{await navigator.share({files:[datei]});return;}catch(e){if(e.name==='AbortError')return;}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(datei);a.download=datei.name;document.body.append(a);a.click();a.remove();
  meldung('Datei gespeichert: '+datei.name);
}
function einlesen(text){
  let erg;
  try{erg=K.zusammen(stand,K.ausCsv(text));}
  catch(e){return meldung('Nicht eingelesen. '+e.message);}
  const n=erg.konflikte.length;
  if(n){
    const liste=erg.konflikte.slice(0,8).map(c=>`${deDatum(c.datum)}, Punkt ${c.key.replace('-',', ')} cm: hier ${zeigeWert(c.hier)}, Datei ${zeigeWert(c.datei)}`).join('\n');
    if(confirm(`${n} Werte widersprechen sich:\n${liste}\n\nOK = Werte aus der DATEI übernehmen\nAbbrechen = die Werte HIER behalten`))
      erg.konflikte.forEach(c=>erg.stand.runden.find(r=>r.datum===c.datum&&r.zeit===c.zeit).werte[c.key]=c.datei);
  }
  const liste=a=>Object.keys(a).filter(k=>a[k]).sort().join(',');
  const neu=K.ausCsv(text).aus;
  if(stand.runden.length&&liste(neu)!==liste(stand.aus)&&confirm('In der Datei sind andere Felder ausgeschaltet.\n\nOK = Einstellung aus der DATEI übernehmen\nAbbrechen = Einstellung HIER behalten')) erg.stand.aus={...neu};
  stand=erg.stand;sichern();zeichne();
  meldung(`Eingelesen: ${erg.neueRunden} neue Runden, ${erg.ergaenzt} ergänzte Werte, ${n} Widersprüche.`);
}
function daten(){
  main.innerHTML=`<div class="karte"><h1>Daten</h1><p>Die Werte liegen nur auf diesem Gerät. Nach jeder Runde sichern!</p>
    <div class="reihe"><button id="send" class="haupt">Senden / Sichern</button></div>
    <p><a class="knopf" href="erinnerung.ics" target="_blank">Monatliche Erinnerung in den Kalender</a></p>
    <label for="datei">Datei einlesen</label><input id="datei" type="file" accept=".csv,text/csv">
    <h2>Runde löschen</h2>${K.sortiert(stand.runden).map(r=>`<div class="reihe"><button data-weg="${K.stempel(r)}">${name(r)} löschen</button></div>`).join('')||'<p>Keine Runden.</p>'}</div>`;
  $('#send').onclick=senden;
  $('#datei').onchange=async e=>{const f=e.target.files[0];if(f) einlesen(await f.text());};
  main.querySelectorAll('[data-weg]').forEach(b=>b.onclick=()=>{
    if(!confirm(b.textContent+'? Das lässt sich nicht rückgängig machen.')) return;
    stand.runden=stand.runden.filter(r=>K.stempel(r)!==b.dataset.weg);
    if(aktiv===b.dataset.weg) aktiv=null;
    sichern();zeichne();
  });
}
function einst(){
  const e=stand.einst;
  main.innerHTML=`<div class="karte"><h1>Einstellungen</h1>
    <label for="material">Material der Messwand (für die Farben)</label><select id="material">${Object.entries(K.GRENZEN).map(([k,g])=>`<option value="${k}" ${g===K.grenzen(stand)?'selected':''}>${g.name}</option>`).join('')}</select>
    <label for="erdVon">Erdreich außen, von (cm)</label><input id="erdVon" inputmode="decimal" value="${e.erdVon??100}">
    <label for="erdBis">Erdreich außen, bis (cm)</label><input id="erdBis" inputmode="decimal" value="${e.erdBis??105}">
    <label for="injektion">Tag der Horizontalsperre</label><input id="injektion" type="date" value="${e.injektion}">
    <h2>Angaben zur Sperre</h2><p class="leise">Stehen im Bericht. Frag die Monteure.</p>
    ${K.SPERRE.map(([k,n])=>`<label for="sp-${k}">${n}</label><input id="sp-${k}" data-sp="${k}" value="${esc((e.sperre||{})[k]||'')}">`).join('')}
    <h2>Weitere Einstellungen</h2>
    <label for="gleich">„Etwa gleich“ bis (Punkte)</label><input id="gleich" inputmode="decimal" value="${e.gleich}">
    <label for="sprung">Hinweis bei Sprung über (Punkte)</label><input id="sprung" inputmode="decimal" value="${e.sprung}">
    <h2>Messbare Felder</h2><p>Haken weg = wird nicht gemessen (Fenster, Heizung, Möbel). Alte Werte bleiben gespeichert.</p>
    <table><tr><th>Punkt</th>${K.HOEHEN.map(h=>`<th>${h} cm</th>`).join('')}</tr>${PLAN.punkte.map((_,i)=>`<tr><td>${i+1}</td>${K.HOEHEN.map(h=>`<td><input type="checkbox" class="check" data-k="${K.key(i+1,h)}" aria-label="Punkt ${i+1}, ${h} cm" ${stand.aus[K.key(i+1,h)]?'':'checked'}></td>`).join('')}</tr>`).join('')}</table></div>`;
  main.querySelectorAll('[data-sp]').forEach(i=>i.oninput=()=>{(e.sperre=e.sperre||{})[i.dataset.sp]=i.value.trim();sichern();});
  $('#material').onchange=x=>{e.material=x.target.value;sichern();};
  $('#injektion').onchange=x=>{if(x.target.value){e.injektion=x.target.value;sichern();}};
  for(const id of ['gleich','sprung','erdVon','erdBis']) $('#'+id).onchange=x=>{const z=K.parseZahl(x.target.value);if(z.ok&&z.wert!==null){e[id]=z.wert;sichern();}else x.target.value=e[id]??(id==='erdBis'?105:100);};
  main.querySelectorAll('[data-k]').forEach(c=>c.onchange=()=>{if(c.checked)delete stand.aus[c.dataset.k];else stand.aus[c.dataset.k]=true;sichern();});
}

function zeichne(nachOben){
  meldung(gesperrt?'Achtung: Der Speicher ist nicht lesbar. Es wird nichts gespeichert.':'');
  document.querySelectorAll('#nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.ansicht===ansicht?'page':'false'));
  ({messen,auswerten,bericht,daten,einst})[ansicht]();
  if(nachOben) scrollTo(0,0);
}
document.querySelectorAll('#nav button').forEach(b=>b.onclick=()=>{ansicht=b.dataset.ansicht;zeichne(true);});
zeichne();
if('serviceWorker' in navigator&&location.protocol!=='file:') navigator.serviceWorker.register('sw.js');
})();
