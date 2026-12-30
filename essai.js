{ // bloc : les noms ne se melangent pas avec ceux du simulateur
// Dessin et liste des rails de la petite boucle, coches enregistrees.
const E = window.ESSAI, svg = document.getElementById('dessin');
const el = (n, a, t) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; svg.append(e); return e; };
const y = v => E.l - v, d = l => 'M' + l.map(q => q[0] + ' ' + y(q[1])).join('L');
svg.setAttribute('viewBox', `-20 -20 ${E.L + 40} ${E.l + 90}`);
el('rect', { x: 0, y: 0, width: E.L, height: E.l, fill: '#dfe6da', stroke: '#9aa89d', 'stroke-width': 4 });
const ton = v => v === 'Boucle' ? '#c8561b' : '#1f62a8';
for (const p of E.poses) for (const l of p.l) el('path', { d: d(l), fill: 'none', stroke: ton(p.v), 'stroke-width': 24 });
for (const p of E.poses) {
  for (const l of p.l) for (const q of [l[0], l.at(-1)]) el('circle', { cx: q[0], cy: y(q[1]), r: 7, fill: '#fff' });
  const l = p.l.at(-1), m = l[Math.floor(l.length / 2)], court = { 55213: 'R3', 55219: 'R9', 55200: '239', 55201: '231' }[p.ref];
  if (court) el('text', { x: m[0], y: y(m[1]) + (p.v === 'Evitement' ? -26 : m[1] > E.l / 2 ? -26 : 50), 'text-anchor': 'middle', 'font-size': 30, fill: '#1f2a24' }, court);
}
E.poses.filter(p => p.t === 'aig').forEach((p, i) => { const m = p.l[0][4]; el('rect', { x: m[0] - 60, y: y(m[1]) + 24, width: 120, height: 46, fill: '#1f2a24' }); el('text', { x: m[0], y: y(m[1]) + 58, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: '#fff' }, 'M' + (i + 1)); });
const f = E.poses.filter(p => p.ref === '55201' && p.l[0][0][1] > E.l / 2)[0].l[0][0]; el('circle', { cx: f[0], cy: y(f[1]), r: 17, fill: '#1f2a24' });
el('text', { x: E.L / 2, y: E.l / 2, 'text-anchor': 'middle', 'font-size': 38, fill: '#5b6a61' }, 'Bleu : voie pour se croiser'); el('text', { x: E.L / 2, y: E.l + 50, 'text-anchor': 'middle', 'font-size': 36, fill: '#5b6a61' }, '250 cm sur 122 cm');
const PRIX = { 55200: 2.65, 55201: 2.55, 55213: 3.3, 55219: 3.65, 55220: 25.4, 55221: 25.4 };
document.querySelector('#rails tbody').innerHTML = E.liste.map(p => `<tr><td>${p.ref}</td><td>${p.nom}</td><td>${p.n}</td><td>${p.grand >= p.n ? 'oui' : `${p.grand} sur ${p.n}`}</td></tr>`).join('');
document.getElementById('total').innerHTML = `<b>${E.poses.length} pièces, environ ${E.liste.reduce((s, p) => s + p.n * PRIX[p.ref], 0).toFixed(0)} €</b> si tu n'en as aucune.`;
let memo = {}; try { memo = JSON.parse(localStorage.getItem('train-essai')) || {}; } catch { /* rien */ }
document.querySelectorAll('.taches li').forEach((li, i) => { li.innerHTML = `<label><input type="checkbox" data-i="${i}"${memo[i] ? ' checked' : ''}><span>${li.innerHTML}</span></label>`; });
document.addEventListener('change', e => { memo[e.target.dataset.i] = e.target.checked; try { localStorage.setItem('train-essai', JSON.stringify(memo)); } catch { /* prive */ } });
}
