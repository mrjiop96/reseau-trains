const P = window.PLAN, S = new Simu(P, Simu.TRAINS), svg = document.getElementById('plan'), NS = 'http://www.w3.org/2000/svg', $ = id => document.getElementById(id);
const el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; svg.append(e); return e; };
const y = v => P.l - v, d = l => 'M' + l.map(q => q[0].toFixed(1) + ' ' + y(q[1]).toFixed(1)).join('L'), rad = a => a * Math.PI / 180;
const LIBRE = '#7c8a81', PRIS = '#d0342c', NOIR = '#151a17';
svg.setAttribute('viewBox', `-10 -10 ${P.L + 20} ${P.l + 20}`);
el('rect', { x: 0, y: 0, width: P.L, height: P.l, rx: 8, fill: '#dfe6da', stroke: '#9aa89d', 'stroke-width': 4 });
el('rect', { x: 850, y: 1716, width: 1300, height: 58, rx: 6, fill: '#c3c7c0' });
P.poses.forEach(p => p.l.forEach(l => el('path', { d: d(l), fill: 'none', stroke: '#b3aa9b', 'stroke-width': 36 })));
const voies = P.poses.map(p => p.l.map(l => el('path', { d: d(l), fill: 'none', stroke: LIBRE, 'stroke-width': 9 })));
const aiguilles = P.moteurs.map(m => [m.piece, el('path', { d: '', fill: 'none', stroke: '#fff', 'stroke-width': 9 })]);
const caisses = S.trains.map(t => t.voitures.map((L, i) => el('path', { d: '', fill: 'none', stroke: t.couleur, 'stroke-width': i ? 31 : 36, 'stroke-opacity': i ? .82 : 1, 'stroke-linejoin': 'round' })));
const nez = S.trains.map(() => el('circle', { r: 9, fill: '#fff' }));
const feux = P.feux.map(f => { // memes emplacements que la page materiel
  const bas = 'C1 C3'.includes(f.canton), dehors = 'C1 C2 C3'.includes(f.canton), g = rad(f.a + (dehors ? -90 : 90)), k = f.canton === 'C4' ? 190 : bas ? 45 : 62, x = f.x + k * Math.cos(g), v = y(f.y + k * Math.sin(g));
  el('line', { x1: f.x, y1: y(f.y), x2: x, y2: v, stroke: NOIR, 'stroke-width': 5 }); el('rect', { x: x - (bas ? 46 : 18), y: v - (bas ? 18 : 46), width: bas ? 92 : 36, height: bas ? 36 : 92, rx: 16, fill: NOIR });
  el('text', { x: x + (f.canton === 'C4' ? -72 : bas ? 54 : 26), y: v + 13, 'font-size': 38, 'font-weight': 700, fill: NOIR }, 'F' + f.n);
  return [f.canton, ['vert', 'rouge', 'orange'].map((c, i) => [c, el('circle', { cx: bas ? x - 28 + 28 * i : x, cy: bas ? v : v - 28 + 28 * i, r: 11 })])];
});
const TEINTE = { vert: '#3ddc78', rouge: '#ff4336', orange: '#ffb020' }, zones = P.zones.map(z => [z.id, z.pieces]);
$('legende').innerHTML = [[PRIS, 'Un capteur sent un train'], [LIBRE, 'Zone libre ou sans capteur'], ['#fff', "Position de l'aiguillage"]].map(v => `<span><i style="background:${v[0]}"></i>${v[1]}</span>`).join('');
const lignes = S.trains.map(t => {
  const r = document.createElement('div'); r.className = 'train';
  r.innerHTML = `<i style="background:${t.couleur}"></i><div><b>${t.nom}</b><small></small></div><button>Mettre en panne</button><button>Envoyer au triage</button>`; $('trains').append(r);
  const [panne, triage] = r.querySelectorAll('button');
  panne.onclick = () => { t.panne = !t.panne; afficher(); }; triage.onclick = () => { t.demandeTriage = !t.demandeTriage; afficher(); };
  return { t, panne, triage, info: r.querySelector('small') };
});
const nomCanton = c => c.startsWith('Triage') ? c.replace('Triage', 'voie de triage') : 'tronçon ' + c.slice(1);
function etat(t) {
  const ou = nomCanton(t.canton);
  if (t.panne) return `En panne, ${ou}`;
  if (t.etat === 'recul') return 'Sort du triage en reculant';
  if (t.etat === 'triage') return t.v ? `Va vers la ${ou}` : t.raison ? `${ou}, ${t.raison}` : `Manœuvre, ${ou}`;
  if (t.v < 1 && t.attente > 0 && 'C5 C6'.includes(t.canton)) return `Arrêt en gare, ${t.canton === 'C5' ? 'quai A' : 'quai B'}`;
  if (t.v < 1 && t.raison) return `Feu rouge, ${ou} : ${t.raison}`;
  return `Roule, ${ou}`;
}
function afficher() {
  const pris = S.occupees();
  for (const [id, pieces] of zones) for (const i of pieces) voies[i][0].setAttribute('stroke', pris.has(id) ? PRIS : LIBRE);
  for (const [i, e] of aiguilles) e.setAttribute('d', d(P.poses[i].l[S.position[i]]));
  S.trains.forEach((t, n) => { const v = S.voitures(t); v.forEach((c, i) => caisses[n][i].setAttribute('d', d([c.a, c.m, c.b]))); const p = S.point(t, t.s - 16); nez[n].setAttribute('cx', p[0]); nez[n].setAttribute('cy', y(p[1])); });
  for (const [c, lampes] of feux) { const f = S.feu(c); lampes.forEach(([n, e]) => e.setAttribute('fill', n === f ? TEINTE[n] : '#3a423d')); }
  for (const { t, panne, triage, info } of lignes) {
    const s = etat(t); if (info.textContent !== s) info.textContent = s;
    panne.textContent = t.panne ? 'Réparer' : 'Mettre en panne'; panne.setAttribute('aria-pressed', t.panne);
    triage.textContent = t.demandeTriage ? 'Triage demandé' : 'Envoyer au triage'; triage.setAttribute('aria-pressed', t.demandeTriage); triage.disabled = t.etat !== 'route';
  }
  $('chocs').textContent = `Collisions : ${S.chocs}`;
  const v = S.vu, m = Math.floor(S.t / 60), h = [['Temps simulé', `${m} min ${String(Math.floor(S.t % 60)).padStart(2, '0')} s`], ['Zones de capteurs utilisées', `${v.capteurs.size} sur 14`], ['Feux passés au vert', `${v.vert.size} sur 7`], ["Positions d'aiguillage utilisées", `${v.aig.size} sur 24`], ['Voies de triage utilisées', `${v.triage.size} sur 4`]].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  if ($('tests').innerHTML !== h) $('tests').innerHTML = h;
}
let x = 3, marche = true, avant = 0;
const boutons = [...document.querySelectorAll('[data-x]')], choisir = v => { x = v; boutons.forEach(b => b.setAttribute('aria-pressed', +b.dataset.x === v)); };
boutons.forEach(b => { b.onclick = () => choisir(+b.dataset.x); }); choisir(3);
$('lecture').onclick = () => { marche = !marche; $('lecture').textContent = marche ? 'Pause' : 'Lecture'; };
function image(t) { const dt = Math.min(.1, (t - avant) / 1000) * x; avant = t; if (marche && dt > 0) for (let r = dt; r > 1e-6; r -= .05) S.pas(Math.min(.05, r)); afficher(); requestAnimationFrame(image); }
requestAnimationFrame(t => { avant = t; image(t); });
