// Moteur de simulation : trains, cantons, aiguillages, feux. Sert a la page simu.html et au test outils/test-simu.mjs.
// Longueurs en mm, temps en secondes.
(function () {
  const PORTS = { droit: [[0, 1]], courbe: [[0, 1]], heurtoir: [[0, 1]], aig: [[0, 1], [0, 2]], crois: [[0, 2], [1, 3]] };
  const MARGE = 60, GABARIT = 45, CHOC = 38, FREIN = 160, ACCEL = 110;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  class Simu {
    constructor(plan, trains, { hasard = Math.random, securite = true } = {}) {
      this.P = plan; this.hasard = hasard; this.securite = securite; this.t = 0;
      this.long = plan.poses.map(p => p.l.map(l => l.slice(1).reduce((s, q, i) => s + dist(q, l[i]), 0)));
      this.position = {}; plan.moteurs.forEach(m => { this.position[m.piece] = 0; });
      this.pris = new Map(); // piece -> train qui l'a reservee
      this.cantons = {};
      for (const z of plan.zones) (this.cantons[z.canton] ??= { id: z.canton, nom: z.nom, pieces: [], sorties: [] }).pieces.push(...z.pieces);
      this.calculerConflits(); this.calculerItineraires();
      this.vu = { capteurs: new Set(), rouge: new Set(), vert: new Set(), aig: new Set(), triage: new Set(), itineraires: new Set() };
      this.chocs = 0; this.enChoc = new Set();
      this.trains = trains.map((d, n) => this.creerTrain(d, n));
    }
    // deux pieces trop proches pour deux trains (bord d'un aiguillage, croisement)
    calculerConflits() {
      const P = this.P.poses, pts = P.map(p => p.l.flat());
      this.conflits = P.map((p, i) => P.map((q, j) => j).filter(j => j !== i && !p.liens.some(l => l && l[0] === j) && pts[i].some(a => pts[j].some(b => dist(a, b) < GABARIT))));
    }
    suivants(i, port) { // pieces atteintes en sortant de i par ce port
      const l = this.P.poses[i].liens[port]; if (!l) return [];
      const [j, a] = l;
      return PORTS[this.P.poses[j].t].flatMap((pp, li) => pp[0] === a ? [{ i: j, li, d: 1, sort: pp[1] }] : pp[1] === a ? [{ i: j, li, d: -1, sort: pp[0] }] : []);
    }
    calculerItineraires() {
      const debut = {}, dans = new Set();
      for (const c of Object.values(this.cantons)) {
        const [a, b] = c.pieces; const k = this.P.poses[a].liens.findIndex(l => l && l[0] === b);
        c.marche = [{ i: a, li: 0, d: k === 1 ? 1 : -1, sort: k }];
        for (const p of c.pieces.slice(1)) { const d = c.marche.at(-1); c.marche.push(this.suivants(d.i, d.sort).find(q => q.i === p)); }
        debut[a] = c; c.pieces.forEach(p => dans.add(p));
      }
      for (const c of Object.values(this.cantons)) {
        const file = [[c.marche.at(-1)]], trouves = {};
        while (file.length) {
          const ch = file.shift(); if (ch.length > 30) continue;
          for (const s of this.suivants(ch.at(-1).i, ch.at(-1).sort)) {
            const suite = [...ch, s], p = this.P.poses[s.i];
            const devie = suite.filter(q => this.P.poses[q.i].t === 'aig' && q.li === 1).length;
            let vers = null, chemin = suite.slice(1);
            if (debut[s.i] && s.d === debut[s.i].marche[0].d) { vers = debut[s.i].id; chemin = chemin.slice(0, -1); }
            else if (p.t === 'heurtoir') { vers = this.P.poses[ch.at(-1).i].v; chemin = chemin.slice(0, -1); }
            else if (!dans.has(s.i)) { file.push(suite); continue; } else continue;
            if (!trouves[vers] || devie < trouves[vers].devie) trouves[vers] = { de: c.id, vers, chemin, devie };
          }
        }
        c.sorties = Object.values(trouves);
        for (const r of c.sorties) if (r.vers.startsWith('Triage')) {
          const k = r.chemin.findLastIndex(q => this.P.poses[q.i].t === 'aig');
          r.utile = r.chemin.slice(k + 1).reduce((s, q) => s + this.long[q.i][q.li], 0) - 2 * MARGE;
        }
      }
    }
    creerTrain(d, n) {
      const voitures = d.voitures, L = voitures.reduce((s, v) => s + v, 0) + 6 * (voitures.length - 1);
      const t = { n, ...d, L, trace: [], s: 0, v: 0, canton: d.depart, panne: false, attente: 0, raison: '', demandeTriage: false, tours: 0, etat: 'route' };
      this.allonger(t, this.cantons[d.depart].marche); t.s = this.bout(t) - MARGE;
      this.cantons[d.depart].pieces.forEach(p => this.pris.set(p, n));
      return t;
    }
    allonger(t, marche) { for (const m of marche) { const a = t.trace.length ? t.trace.at(-1).fin : 0; t.trace.push({ ...m, deb: a, fin: a + this.long[m.i][m.li] }); } }
    bout(t) { return t.trace.at(-1).fin; }
    point(t, s) {
      let e = t.trace.find(q => s <= q.fin) || t.trace.at(-1);
      const l = this.P.poses[e.i].l[e.li]; let r = Math.max(0, Math.min(e.fin - e.deb, s - e.deb)); if (e.d < 0) r = e.fin - e.deb - r;
      for (let k = 1; k < l.length; k++) { const c = dist(l[k], l[k - 1]); if (r <= c || k === l.length - 1) { const f = c ? Math.min(1, r / c) : 0; return [l[k - 1][0] + (l[k][0] - l[k - 1][0]) * f, l[k - 1][1] + (l[k][1] - l[k - 1][1]) * f]; } r -= c; }
    }
    libre(p, n) {
      const autre = q => this.pris.has(q) && this.pris.get(q) !== n;
      return !autre(p) && !this.conflits[p].some(autre);
    }
    bloqueur(pieces, n) { for (const p of pieces) for (const q of [p, ...this.conflits[p]]) if (this.pris.has(q) && this.pris.get(q) !== n) return this.trains[this.pris.get(q)]; return null; }
    reserver(t, chemin, pieces) {
      pieces.forEach(p => this.pris.set(p, t.n));
      let bouge = false;
      for (const m of chemin) if (this.P.poses[m.i].t === 'aig') { if (this.position[m.i] !== m.li) bouge = true; this.position[m.i] = m.li; this.vu.aig.add(m.i + ':' + m.li); }
      return bouge ? 1 : 0.2; // le temps que les moteurs bougent
    }
    demander(t) {
      const c = this.cantons[t.canton]; const tri = r => r.vers.startsWith('Triage');
      // un train qui attend pour sortir du triage passe avant ceux qui veulent y entrer ou prendre le canton C2
      const sortant = this.trains.find(q => q !== t && q.etat === 'triage' && q.attente <= 0 && !q.panne);
      let choix = c.sorties.filter(r => !tri(r) || (t.demandeTriage && !sortant && r.utile >= t.L));
      const note = r => (this.vu.itineraires.has(r.de + r.vers) ? 1 : 0) + this.hasard();
      choix = choix.map(r => [note(r) - (tri(r) ? 9 : 0), r]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
      for (const r of choix) {
        if (sortant && r.vers === sortant.venant) { t.raison = `laisse sortir ${sortant.nom}`; continue; }
        const but = this.cantons[r.vers], pieces = [...r.chemin.map(q => q.i), ...(but ? but.pieces : [])];
        const gene = this.securite ? this.bloqueur(pieces, t.n) : null;
        if (gene) { t.raison = `attend ${gene.nom}`; continue; }
        t.ouverture = { delai: this.reserver(t, r.chemin, pieces), r }; t.raison = ''; this.vu.itineraires.add(r.de + r.vers); return;
      }
    }
    entrer(t) { // l'itineraire s'ouvre : le feu passe au vert
      const { r } = t.ouverture; t.ouverture = null; this.vu.vert.add(t.canton);
      const but = this.cantons[r.vers]; t.retour = this.bout(t);
      this.allonger(t, r.chemin); if (but) this.allonger(t, but.marche);
      t.venant = t.canton; t.canton = r.vers; t.chemin = r.chemin; t.feuFranchi = t.retour; t.tours++;
      if (!but) { t.etat = 'triage'; t.attente = 8; t.demandeTriage = false; this.vu.triage.add(r.vers); }
      else t.attente = r.vers === 'C5' || r.vers === 'C6' ? 6 : 0; // arret en gare
    }
    avancer(t, dt) {
      if (t.ouverture && (t.ouverture.delai -= dt) <= 0) {
        if (t.etat === 'recul') t.ouverture = null; else this.entrer(t);
      }
      const but = t.etat === 'recul' ? t.retour - MARGE : this.bout(t) - MARGE, sens = t.etat === 'recul' ? -1 : 1;
      const reste = Math.max(0, (but - t.s) * sens), arretee = t.panne || (t.etat === 'recul' && t.ouverture);
      const vmax = t.etat === 'route' ? t.vitesse : Math.min(120, t.vitesse);
      const cible = arretee ? 0 : Math.min(vmax, Math.sqrt(2 * FREIN * reste));
      t.v = cible > t.v ? Math.min(cible, t.v + ACCEL * dt) : Math.max(cible, t.panne ? t.v - 400 * dt : cible);
      const pas = Math.min(reste, t.v * dt); t.s += sens * pas;
      const arrive = reste < 2; if (arrive) { t.v = 0; }
      if (t.etat === 'recul') {
        if (arrive && !t.ouverture) { // sorti du triage : il repart en avant depuis C2
          t.trace = t.trace.filter(q => q.deb < t.retour - 1); t.etat = 'route'; t.canton = t.venant; t.attente = 1;
        }
      } else if (t.etat === 'triage') {
        if (arrive && !t.panne && (t.attente -= dt) <= 0) {
          const c = this.cantons[t.venant], pieces = [...t.chemin.map(q => q.i), ...c.pieces], gene = this.securite ? this.bloqueur(pieces, t.n) : null;
          if (gene) t.raison = `attend ${gene.nom}`; else { t.raison = ''; t.ouverture = { delai: this.reserver(t, t.chemin, pieces) }; t.etat = 'recul'; }
        }
      } else if (!t.ouverture && !t.panne) {
        if (t.attente > 0) { if (arrive) t.attente -= dt; }
        else if (reste < t.v * t.v / (2 * FREIN) + 500) this.demander(t);
      }
      this.liberer(t);
    }
    liberer(t) { // rend les pieces quittees par le train
      const a = t.s - t.L - 40, b = t.etat === 'recul' ? t.s + 40 : Infinity, garde = new Set();
      for (const q of t.trace) if (q.fin >= a && q.deb <= b) garde.add(q.i);
      if (t.ouverture) for (const [p, n] of this.pris) if (n === t.n) garde.add(p);
      if (t.etat === 'recul') { this.cantons[t.venant].pieces.forEach(p => garde.add(p)); t.trace.forEach(q => { if (q.deb < t.s + 40 && q.deb >= t.retour - 1) garde.add(q.i); }); }
      for (const [p, n] of this.pris) if (n === t.n && !garde.has(p)) this.pris.delete(p);
      while (t.trace.length > 2 && t.trace[0].fin < a - 3500) t.trace.shift();
    }
    voitures(t) { let s = t.s; return t.voitures.map(L => { const a = s, b = s - L; s = b - 6; return { L, a: this.point(t, a), m: this.point(t, (a + b) / 2), b: this.point(t, b) }; }); }
    occupees() { // zones ou un capteur sent un train
      const o = new Set(), zone = this.zoneDe ??= new Map(this.P.zones.flatMap(z => z.pieces.map(p => [p, z.id])));
      for (const t of this.trains) for (const q of t.trace) if (q.fin > t.s - t.L && q.deb < t.s && zone.has(q.i)) o.add(zone.get(q.i));
      return o;
    }
    feu(canton) {
      const t = this.trains.find(q => q.etat !== 'recul' && q.venant === canton && q.feuFranchi !== undefined && q.s < q.feuFranchi);
      if (!t) return 'rouge';
      const c = this.cantons[t.canton]; // orange : le train devra s'arreter au bout du troncon suivant
      if (!c || t.attente > 0) return 'orange';
      return c.sorties.some(r => this.cantons[r.vers] && !this.bloqueur([...r.chemin.map(q => q.i), ...this.cantons[r.vers].pieces], t.n)) ? 'vert' : 'orange';
    }
    controlerChocs() { // controle independant : distance reelle entre les vehicules
      const pts = this.trains.map(t => { const r = []; for (let s = t.s; s > t.s - t.L; s -= 40) r.push(this.point(t, s)); r.push(this.point(t, t.s - t.L)); return r; });
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const k = i + '-' + j, touche = pts[i].some(a => pts[j].some(b => Math.abs(a[0] - b[0]) < CHOC && dist(a, b) < CHOC));
        if (touche && !this.enChoc.has(k)) { this.chocs++; this.enChoc.add(k); } else if (!touche) this.enChoc.delete(k);
      }
    }
    pas(dt) {
      this.t += dt; for (const t of this.trains) this.avancer(t, dt);
      this.occupees().forEach(z => this.vu.capteurs.add(z));
      for (const t of this.trains) if (t.etat === 'route' && t.v === 0 && !t.ouverture && this.bout(t) - t.s < MARGE + 3) this.vu.rouge.add(t.canton);
      this.controlerChocs();
    }
  }
  Simu.TRAINS = [
    { nom: 'Fret SNCF', couleur: '#2f8f5b', voitures: [220, 140, 140, 140], vitesse: 230, depart: 'C1' },
    { nom: 'Corail', couleur: '#c8561b', voitures: [200, 270, 270], vitesse: 300, depart: 'C6' },
    { nom: 'Autorail', couleur: '#1f62a8', voitures: [165, 165], vitesse: 270, depart: 'C4' },
    { nom: 'Citernes', couleur: '#8a3f8f', voitures: [190, 120, 120], vitesse: 210, depart: 'C3' },
  ];
  globalThis.Simu = Simu;
})();
