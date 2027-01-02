// Tests de l'écran intermédiaire du test utilisateur (ticket 129) : le vrai script du panneau est joué
// dans une page simulée minimale (sans dépendance), avec un faux serveur qui note les appels reçus.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE } from './outils.mjs';

const SOURCE = fs.readFileSync(path.join(SITE, 'src', 'tests-utilisateurs.js'), 'utf8');

// ---------- Page simulée : juste ce qu'utilise le panneau ----------
class Noeud {
  constructor(tag, doc) { this.tagName = tag.toUpperCase(); this.doc = doc; this.enfants = []; this.attrs = {}; this.ecoutes = {}; this.parent = null; this.texte = ''; this.value = ''; this.style = { setProperty() {} }; }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  get classList() { return { add() {}, remove() {} }; }
  get textContent() { return this.texte + this.enfants.map((e) => e.textContent).join(''); }
  set textContent(v) { this.enfants = []; this.texte = String(v); }
  get firstChild() { return this.enfants[0] || null; }
  get isConnected() { return this === this.doc.body || !!this.parent?.isConnected; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(t, f) { (this.ecoutes[t] ||= []).push(f); }
  appendChild(e) { e.parent = this; this.enfants.push(e); return e; }
  insertBefore(e) { return this.appendChild(e); }
  remove() { if (this.parent) this.parent.enfants = this.parent.enfants.filter((e) => e !== this); this.parent = null; }
  contains(e) { for (let n = e; n; n = n.parent) if (n === this) return true; return false; }
  focus() { this.doc.activeElement = this; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0, bottom: 0 }; }
  tous() { return this.enfants.flatMap((e) => [e, ...e.tous()]); }
  correspond(sel) {
    return sel.split(',').some((s) => {
      s = s.trim();
      if (s[0] === '.') return this.className.split(' ').includes(s.slice(1));
      if (s[0] === '[') return s.slice(1, -1) in this.attrs;
      return this.tagName === s.toUpperCase();
    });
  }
  querySelectorAll(sel) { return this.tous().filter((e) => e.correspond(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

function stockage(donnees) {
  return { getItem: (k) => (k in donnees ? donnees[k] : null), setItem: (k, v) => { donnees[k] = String(v); }, removeItem: (k) => { delete donnees[k]; } };
}

// Ouvre une page du site. `local` et `session` sont gardés d'une page à l'autre, comme dans un navigateur.
function ouvrir({ local = {}, session = {}, panne = false } = {}) {
  const appels = [];
  let decalage = 0;
  class Horloge extends Date { static now() { return Date.now() + decalage; } }
  const document = new Noeud('#document', null);
  document.doc = document;
  document.body = new Noeud('body', document);
  document.documentElement = { clientWidth: 375, clientHeight: 800, scrollHeight: 800 };
  document.readyState = 'complete';
  document.title = 'Accueil';
  document.createElement = (t) => new Noeud(t, document);
  document.createTextNode = (t) => { const n = new Noeud('#text', document); n.texte = t; return n; };
  document.querySelector = () => null;
  document.contains = (e) => document.body.contains(e);
  const window = { innerWidth: 375, innerHeight: 800, scrollX: 0, scrollY: 0, scrollTo() {}, addEventListener() {}, localStorage: stockage(local), sessionStorage: stockage(session) };
  vm.runInNewContext(SOURCE, {
    Date: Horloge, window, document, navigator: { userAgent: 'test', language: 'fr' }, location: { pathname: '/', hash: '' },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    fetch: async (url, o) => {
      appels.push({ methode: o.method, url: url.replace('/api/feedback', ''), corps: o.body ? JSON.parse(o.body) : null });
      if (panne) throw new Error('injoignable');
      return { ok: true, json: async () => ({}) };
    },
  });
  const page = {
    local, session, appels, document,
    panneau: () => document.body.querySelector('.tu-panneau'),
    texte: () => page.panneau()?.textContent ?? '',
    titre: () => page.panneau().querySelector('.tu-tete-t').textContent,
    boutons: () => document.body.querySelectorAll('button').map((b) => b.textContent),
    cliquer: (t) => {
      const b = document.body.querySelectorAll('button').find((x) => x.textContent === t);
      assert.ok(b, `bouton « ${t} » absent : ${page.boutons().join(' | ')}`);
      b.ecoutes.click.forEach((f) => f({}));
    },
    // Clic à la souris ou au doigt : passe d'abord par le panneau (écoute en capture), comme dans un navigateur.
    taper: (t) => {
      const b = document.body.querySelectorAll('button').find((x) => x.textContent === t);
      let arrete = false;
      const e = { detail: 1, preventDefault() {}, stopPropagation() { arrete = true; } };
      (page.panneau().ecoutes.click || []).forEach((f) => f(e));
      if (!arrete) b.ecoutes.click.forEach((f) => f(e));
    },
    avancer: (ms) => { decalage += ms; },
    echap: () => document.ecoutes.keydown.forEach((f) => f({ key: 'Escape', preventDefault() {} })),
    etat: () => JSON.parse(local['tu-etat'] ?? 'null'),
    attendre: () => new Promise((ok) => setImmediate(ok)),
    // Libellés « step » notés, déjà envoyés ou encore en file.
    etapes: () => [...appels.filter((a) => a.url === '/events').flatMap((a) => a.corps.events), ...JSON.parse(session['tu-file'] ?? '[]')].filter((e) => e.type === 'step').map((e) => e.label),
  };
  return page;
}
const etatQuestion6 = (scenario = 1, plus = {}) => ({
  id: 'session-1', scenario, etape: 'questions', tache: 2, question: 5, reussites: {}, vus: {}, reponses: { [`s${scenario}_q6`]: 'Le coût' }, redraw: false,
  tirage: { theme: 'sante', theme_nom: 'Santé', candidats: [{ id: 'a', nom: 'A A' }, { id: 'b', nom: 'B B' }] }, maj: Date.now(), ...plus,
});
const a6 = (scenario, opts = {}) => ouvrir({ ...opts, local: { ...opts.local, 'tu-etat': JSON.stringify(etatQuestion6(scenario)) } });

function verifierEcran(p) {
  assert.equal(p.titre(), 'Encore un instant');
  assert.equal(p.panneau().querySelector('h2').textContent, 'Merci pour vos réponses sur ce scénario\u00a0!');
  assert.match(p.texte(), /Pouvez vous rester encore avec nous pour nous donner votre avis sur ce site en général\u00a0\?/);
  assert.match(p.texte(), /Il reste 4 questions courtes\. Vous pouvez passer celles que vous voulez\./);
  assert.deepEqual(p.boutons(), ['Quitter le test', 'Oui, je continue', 'Non, je m\'arrête là', 'Revenir à la question précédente']);
}

for (const scenario of [1, 2, 3]) {
  test(`avis général, scénario ${scenario} : l'écran suit la dernière question, « Oui » ouvre la question 1 sur 4`, () => {
    const p = a6(scenario);
    assert.match(p.texte(), /Question 6 sur 6/);
    p.cliquer('Terminer cette partie');
    verifierEcran(p);
    assert.equal(p.panneau().className, 'tu-panneau'); // grand panneau, page grisée
    assert.ok(p.document.body.querySelector('.tu-fond'));
    assert.equal(p.document.activeElement, p.panneau().querySelector('h2'));
    assert.equal(p.appels.find((a) => a.url === '/answers').corps.question_key, `s${scenario}_q6`);
    p.cliquer('Oui, je continue');
    assert.equal(p.titre(), 'Dernières questions');
    assert.match(p.texte(), /Question 1 sur 4/);
    assert.deepEqual(p.etapes(), ['avis_general_accepte']);
  });
}

test('avis général : dernière question passée, l\'écran s\'affiche aussi', () => {
  const p = a6(1);
  p.cliquer('Passer cette question');
  verifierEcran(p);
  assert.equal(p.appels.filter((a) => a.url === '/answers').length, 0);
});

test('avis général : après « Je n\'y arrive pas », l\'écran arrive au bout des questions', () => {
  const p = ouvrir({ local: { 'tu-etat': JSON.stringify(etatQuestion6(1, { etape: 'bloque', question: 0, tache: 0 })) } });
  p.cliquer('Répondre à quelques questions');
  for (let i = 0; i < 5; i++) { assert.ok(p.boutons().includes('Question suivante')); p.cliquer('Question suivante'); }
  p.cliquer('Terminer cette partie');
  verifierEcran(p);
});

test('avis général : « Non » termine le test sans confirmation, et l\'écran est reproposé au scénario suivant', async () => {
  const p = a6(1);
  p.cliquer('Terminer cette partie');
  p.cliquer('Non, je m\'arrête là');
  assert.equal(p.titre(), 'Terminé');
  assert.match(p.texte(), /Merci, votre avis compte vraiment/);
  assert.equal(p.document.body.querySelector('.tu-voile'), null);
  await p.attendre();
  assert.ok(p.appels.some((a) => a.url === '/sessions/session-1/complete'));
  assert.ok(!p.appels.some((a) => /quit$/.test(a.url)));
  assert.deepEqual(p.etapes(), ['avis_general_refuse', 'fin']);
  assert.deepEqual(JSON.parse(p.local['tu-joues']), [1]);
  assert.equal(p.local['tu-finales'], undefined);
  const suivant = a6(2, { local: p.local });
  suivant.cliquer('Terminer cette partie');
  verifierEcran(suivant);
});

test('avis général : questions générales déjà posées, remerciement direct', () => {
  const p = a6(1);
  p.cliquer('Terminer cette partie');
  p.cliquer('Oui, je continue');
  for (let i = 0; i < 3; i++) p.cliquer('Question suivante');
  p.cliquer('Envoyer mes réponses');
  assert.equal(p.titre(), 'Terminé');
  const suivant = a6(2, { local: p.local });
  assert.ok(!suivant.boutons().includes('Terminer cette partie'));
  suivant.cliquer('Envoyer mes réponses');
  assert.equal(suivant.titre(), 'Terminé');
  assert.deepEqual(suivant.etapes().filter((e) => /avis_general/.test(e)), []);
});

test('avis général : l\'écran survit au rechargement et ses boutons fonctionnent', () => {
  for (const [choix, titre] of [['Oui, je continue', 'Dernières questions'], ['Non, je m\'arrête là', 'Terminé']]) {
    const p = a6(1);
    p.cliquer('Terminer cette partie');
    const recharge = ouvrir({ local: p.local, session: p.session });
    verifierEcran(recharge);
    recharge.cliquer(choix);
    assert.equal(recharge.titre(), titre);
  }
});

test('avis général : Échap puis « Quitter et garder », abandon à l\'étape « avis général proposé »', async () => {
  const p = a6(1);
  p.cliquer('Terminer cette partie');
  p.echap();
  p.cliquer('Quitter et garder mes réponses');
  await p.attendre();
  assert.equal(p.panneau(), null);
  assert.deepEqual(p.appels.find((a) => a.url === '/sessions/session-1/quit').corps, { step: 'avis général proposé' });
});

test('avis général : serveur injoignable, les deux choix avancent quand même', async () => {
  for (const [choix, titre] of [['Oui, je continue', 'Dernières questions'], ['Non, je m\'arrête là', 'Terminé']]) {
    const p = a6(1, { panne: true });
    p.cliquer('Terminer cette partie');
    p.cliquer(choix);
    await p.attendre();
    assert.equal(p.titre(), titre);
    assert.doesNotMatch(p.texte(), /pas disponible|erreur/i);
  }
});

test('avis général : « Revenir à la question précédente » retrouve la réponse saisie', () => {
  const p = a6(1);
  p.cliquer('Terminer cette partie');
  p.cliquer('Revenir à la question précédente');
  assert.match(p.texte(), /Question 6 sur 6/);
  assert.equal(p.panneau().querySelector('textarea').value, 'Le coût');
  p.cliquer('Terminer cette partie');
  verifierEcran(p);
});

test('avis général : un double tap ne choisit pas à la place du testeur', () => {
  const p = a6(1);
  p.taper('Terminer cette partie');
  p.avancer(400);
  p.taper('Non, je m\'arrête là'); // second tap, tombé sur le bouton apparu sous le doigt
  verifierEcran(p);
  assert.deepEqual(p.etapes(), []);
  p.avancer(400);
  p.taper('Non, je m\'arrête là');
  assert.equal(p.titre(), 'Terminé');
  p.avancer(200);
  p.taper('Retourner sur le site');
  assert.equal(p.titre(), 'Terminé'); // le remerciement reste lisible
  p.avancer(700);
  p.taper('Retourner sur le site');
  assert.equal(p.panneau(), null);
});

test('avis général : un double tap sur « Revenir à la question précédente » garde la réponse', () => {
  const p = a6(1);
  p.cliquer('Terminer cette partie');
  p.avancer(700);
  p.taper('Revenir à la question précédente');
  p.avancer(250);
  p.taper('Passer cette question');
  assert.match(p.texte(), /Question 6 sur 6/);
  assert.equal(p.etat().reponses.s1_q6, 'Le coût');
  p.avancer(400);
  p.taper('Terminer cette partie');
  verifierEcran(p);
});
