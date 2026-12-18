// Tests de l'assistant de tests utilisateurs : tirage au sort, API des retours (SQLite), génération du site, panneau.
// Lancement : npm test (depuis 05_site)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { combinaisons, tirer, scenarioPropose, nettoyerEvenement, nettoyerReponse, resumer, aleaGraine, INACTIVITE_MS } from '../feedback/lib.mjs';
import { copierSite, generer, SITE } from './outils.mjs';

const DONNEES = {
  themes: [
    { slug: 'sante', nom: 'Santé', bilan: true, bilan_maj: '2026-11-16', candidats: [{ id: 'a', nom: 'A A' }, { id: 'b', nom: 'B B' }, { id: 'c', nom: 'C C' }], chiffrees: [{ mesure: 'm-c-2', candidat: 'c', nom: 'C C', texte: 'Mesure chiffrée' }] },
    { slug: 'logement', nom: 'Logement', bilan: false, bilan_maj: null, candidats: [{ id: 'a', nom: 'A A' }] },
  ],
};

// ---------- Tirage au sort ----------
test('scénario 3 : les thèmes avec promesses 2022 affichées, sinon tous ceux qui ont un bilan', () => {
  const avec = { themes: [...DONNEES.themes, { slug: 'travail', nom: 'Travail', bilan: true, bilan_maj: '2026-11-16', candidats: [], promesses: 3 }] };
  assert.deepEqual(combinaisons(avec, 3).map((c) => c.cle), ['travail']);
  assert.deepEqual(combinaisons(DONNEES, 3).map((c) => c.cle), ['sante']); // aucune promesse : bilan seul
});

test('scénario 2 : seulement les thèmes qui ont au moins une mesure chiffrée', () => {
  const d = { themes: [...DONNEES.themes, { slug: 'europe', nom: 'Europe', bilan: false, candidats: [{ id: 'a', nom: 'A A' }, { id: 'b', nom: 'B B' }], chiffrees: [] }] };
  assert.ok(combinaisons(d, 2).every((c) => c.theme === 'sante'));
  assert.ok(combinaisons(d, 1).some((c) => c.theme === 'europe'));
});
test('combinaisons : 1 candidat, paires de candidats différents, thèmes avec bilan', () => {
  assert.equal(combinaisons(DONNEES, 1).length, 4);
  assert.deepEqual(combinaisons(DONNEES, 2).map((c) => c.cle), ['sante|a+b', 'sante|a+c', 'sante|b+c']);
  assert.deepEqual(combinaisons(DONNEES, 3).map((c) => c.cle), ['sante']);
});

test('tirage équilibré : toujours parmi les combinaisons les moins jouées', () => {
  const compte = { 'sante|a': 3, 'sante|b': 3, 'sante|c': 1, 'logement|a': 1 };
  for (let g = 0; g < 50; g++) {
    const t = tirer({ donnees: DONNEES, scenario: 1, compte, graine: g });
    assert.ok(['sante|c', 'logement|a'].includes(t.cle), t.cle);
  }
});

test('tirage : jamais deux fois la même combinaison pour un navigateur, sauf s\'il les a toutes reçues', () => {
  const deja = ['sante|a', 'sante|b', 'sante|c'];
  for (let g = 0; g < 20; g++) assert.equal(tirer({ donnees: DONNEES, scenario: 1, deja, graine: g }).cle, 'logement|a');
  const toutes = combinaisons(DONNEES, 1).map((c) => c.cle);
  assert.ok(tirer({ donnees: DONNEES, scenario: 1, deja: toutes, graine: 1 }));
});

test('tirage : la graine rejoue le même tirage, et l\'ordre des deux candidats varie', () => {
  assert.deepEqual(tirer({ donnees: DONNEES, scenario: 2, graine: 42 }), tirer({ donnees: DONNEES, scenario: 2, graine: 42 }));
  const ordres = new Set();
  for (let g = 0; g < 60; g++) { const t = tirer({ donnees: DONNEES, scenario: 2, compte: { 'sante|a+c': 9, 'sante|b+c': 9 }, graine: g }); ordres.add(t.candidats.join('+')); }
  assert.deepEqual([...ordres].sort(), ['a+b', 'b+a']);
  assert.equal(tirer({ donnees: { themes: [] }, scenario: 1, graine: 1 }), null);
});

test('tirage : chaque combinaison la moins jouée a sa chance (aucun candidat privilégié)', () => {
  const vus = {};
  for (let g = 0; g < 400; g++) { const t = tirer({ donnees: DONNEES, scenario: 1, graine: g * 7919 }); vus[t.cle] = (vus[t.cle] || 0) + 1; }
  assert.equal(Object.keys(vus).length, 4);
  for (const n of Object.values(vus)) assert.ok(n > 60, JSON.stringify(vus));
});

test('scénario proposé : le moins joué, hors ceux déjà joués par ce navigateur', () => {
  const alea = aleaGraine(3);
  assert.equal(scenarioPropose({ 1: 5, 2: 1, 3: 4 }, [], alea), 2);
  assert.equal(scenarioPropose({ 1: 5, 2: 1, 3: 4 }, [2], alea), 3);
  assert.ok([1, 2, 3].includes(scenarioPropose({}, [1, 2, 3], alea)));
});

// ---------- Contrôle des données reçues ----------
test('événements : type connu seulement, meta de 2000 caractères au plus', () => {
  assert.equal(nettoyerEvenement({ type: 'keylogger' }), null);
  assert.equal(nettoyerEvenement({ type: 'click', meta: { x: 'y'.repeat(2100) } }), null);
  const e = nettoyerEvenement({ type: 'click', label: 'z'.repeat(500), route: '/sante.html', ts: 5 });
  assert.equal(e.label.length, 120);
  assert.equal(e.ts, 5);
});

test('réponses : clé contrôlée, texte coupé à 2000 caractères, note de 0 à 10', () => {
  assert.equal(nettoyerReponse({ question_key: '../x' }), null);
  const r = nettoyerReponse({ question_key: 's1_q2', answer_text: 'a'.repeat(3000), rating: 12 });
  assert.equal(r.answer_text.length, 2000);
  assert.equal(r.rating, null);
  assert.equal(nettoyerReponse({ question_key: 'final_nps', rating: 0 }).rating, 0);
});

// ---------- Récapitulatif automatique ----------
test('résumé : réussite par tâche, pages vues, retours en arrière, clics répétés, onglet fermé', () => {
  const t0 = 1_000_000;
  const s = { id: 'x', scenario: 1, status: 'en_cours', created_at: t0, consent_at: t0, draw_theme: 'sante', draw_candidates: '["a"]' };
  const ev = [
    { ts: t0 + 1, type: 'page_view', route: '/' },
    { ts: t0 + 2, type: 'page_view', route: '/sante.html' },
    { ts: t0 + 3, type: 'page_view', route: '/' },
    { ts: t0 + 4, type: 'task_success', meta: '{"task":"T1"}' },
    { ts: t0 + 5, type: 'task_done', meta: '{"task":"T1"}' },
    { ts: t0 + 6, type: 'task_giveup', meta: '{"task":"T2"}' },
    { ts: t0 + 7, type: 'rage_click', label: 'Source' },
    { ts: t0 + 60_000, type: 'click' },
  ];
  const r = resumer(s, ev, [{ question_key: 's1_q1', rating: 4 }], t0 + 61_000);
  assert.deepEqual(r.taches, { T1: 'réussie', T2: 'abandonnée' });
  assert.deepEqual(r.pages_vues, ['/', '/sante.html', '/']);
  assert.equal(r.friction.retours_arriere, 1);
  assert.equal(r.friction.clics_repetes, 1);
  assert.equal(r.note_facilite, 4);
  assert.equal(r.duree_s, 60);
  assert.equal(r.statut, 'en cours');
  assert.equal(resumer(s, ev, [], t0 + 60_000 + INACTIVITE_MS + 1).statut, 'abandonnée (onglet fermé)');
});

// ---------- API des retours, de bout en bout ----------
let serveur, base, dossier;
const JETON = 'jeton-de-test-' + 'x'.repeat(20);
before(async () => {
  dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'retours-'));
  fs.writeFileSync(path.join(dossier, 'tirage.json'), JSON.stringify(DONNEES));
  const port = 18000 + Math.floor(Math.random() * 2000);
  serveur = spawn(process.execPath, [path.join(SITE, 'feedback', 'server.mjs')], {
    env: { ...process.env, PORT: String(port), DB: path.join(dossier, 'test.sqlite'), SITE_JSON: path.join(dossier, 'tirage.json'), ADMIN_TOKEN: JETON },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((ok, ko) => { serveur.stdout.on('data', (d) => /port/.test(d) && ok()); serveur.on('exit', (c) => ko(new Error('serveur arrêté ' + c))); });
  base = `http://127.0.0.1:${port}/api/feedback`;
});
after(() => { serveur?.kill(); });
const post = (chemin, corps) => fetch(base + chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
const admin = (chemin, jeton = JETON) => fetch(base + chemin, { headers: jeton ? { Authorization: 'Bearer ' + jeton } : {} });

test('API : session complète, de la création à l\'export', async () => {
  let r = await post('/sessions', { device: 'mobile', viewport: 390, browser: 'Safari', lang: 'fr-FR', joues: [] });
  assert.equal(r.status, 201);
  const { id, propose } = await r.json();
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.ok([1, 2, 3].includes(propose));

  r = await post(`/sessions/${id}/draw`, { scenario: 2, deja: [] });
  const t = await r.json();
  assert.equal(t.theme, 'sante');
  assert.equal(t.candidats.length, 2);
  assert.deepEqual(t.chiffrees.map((m) => m.mesure), ['m-c-2']); // liste des mesures chiffrées du thème, pour l'étape « étiquette »
  assert.ok(t.candidats.every((c) => c.nom.endsWith(c.id.toUpperCase())));
  // « Tirer un autre sujet » : une fois, puis refusé
  r = await post(`/sessions/${id}/draw`, { scenario: 2, autre: true });
  const t2 = await r.json();
  assert.equal(t2.redraw_used, true);
  assert.notEqual(t2.cle, t.cle);
  assert.equal((await post(`/sessions/${id}/draw`, { scenario: 2, autre: true })).status, 409);

  r = await post('/events', { session_id: id, events: [{ type: 'page_view', route: '/sante.html', ts: Date.now() }, { type: 'inconnu' }, { type: 'task_success', meta: { task: 'T1' } }] });
  assert.deepEqual(await r.json(), { recus: 2 });
  assert.equal((await post('/answers', { session_id: id, question_key: 's2_q1', question_text: 'Facilité', rating: 4 })).status, 200);
  assert.equal((await post('/answers', { session_id: id, question_key: 'final_nps', rating: 9 })).status, 200);
  assert.equal((await post('/answers', { session_id: id, question_key: 'final_mot', answer_text: '<script>alert(1)</script>' })).status, 200);
  assert.equal((await post(`/sessions/${id}/complete`, {})).status, 200);
  // Session close : plus rien n'est accepté
  assert.equal((await post('/events', { session_id: id, events: [{ type: 'click' }] })).status, 404);

  assert.equal((await admin('/sessions', null)).status, 401);
  assert.equal((await admin('/sessions', 'faux')).status, 401);
  const liste = await (await admin('/sessions')).json();
  const s = liste.sessions.find((x) => x.id === id);
  assert.equal(s.statut, 'terminée');
  assert.equal(s.nps, 9);
  assert.equal(s.un_mot, '<script>alert(1)</script>'); // stocké tel quel, échappé à l'affichage (textContent)
  assert.equal(s.taches.T1, 'réussie');
  const exp = await admin('/export.json');
  assert.match(exp.headers.get('content-disposition'), /attachment/);
  const tout = await exp.json();
  assert.ok(tout.sessions.some((x) => x.session.id === id && x.reponses.length === 3 && x.evenements.length >= 3));
});

test('API : quitter en gardant, puis quitter en supprimant', async () => {
  const a = await (await post('/sessions', {})).json();
  await post(`/sessions/${a.id}/draw`, { scenario: 3 });
  assert.equal((await post(`/sessions/${a.id}/quit`, { step: 'tache 2' })).status, 200);
  const d = await (await admin(`/sessions/${a.id}`)).json();
  assert.equal(d.session.status, 'abandonnee');
  assert.equal(d.session.abandoned_step, 'tache 2');

  const b = await (await post('/sessions', {})).json();
  await post('/answers', { session_id: b.id, question_key: 's1_q2', answer_text: 'à supprimer' });
  assert.equal((await fetch(`${base}/sessions/${b.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await admin(`/sessions/${b.id}`)).status, 404);
});

test('API : requête trop grosse refusée, page admin protégée par sa politique de sécurité', async () => {
  const r = await fetch(base + '/events', { method: 'POST', body: 'x'.repeat(70 * 1024) });
  assert.equal(r.status, 413);
  const p = await fetch(base.replace('/api/feedback', '/admin/retours'));
  assert.equal(p.status, 200);
  assert.match(p.headers.get('content-security-policy'), /script-src 'self'/);
  assert.match(p.headers.get('x-robots-tag'), /noindex/);
  assert.doesNotMatch(await p.text(), new RegExp(JETON));
});

// ---------- Génération du site ----------
test('site : l\'assistant est présent en préprod, absent de la prod', () => {
  const tmp = copierSite();
  const preprod = generer(tmp, '--preprod');
  assert.match(preprod['sante.html'], /<script src="tests-utilisateurs.js" defer><\/script>/);
  assert.match(preprod['sante.html'], /tests-utilisateurs.css/);
  assert.equal(preprod['donnees-tests.html'], undefined); // détail des données dans la popin
  assert.ok(fs.readFileSync(path.join(SITE, 'src', 'tests-utilisateurs.js'), 'utf8').includes('12 mois, puis suppression automatique'));
  const pub = path.join(tmp, '05_site', 'public');
  const listes = JSON.parse(fs.readFileSync(path.join(pub, 'tests-utilisateurs.json'), 'utf8'));
  assert.ok(listes.themes.length > 0);
  for (const t of listes.themes) assert.ok(t.candidats.every((c) => c.id && c.nom));
  const prod = generer(tmp);
  assert.doesNotMatch(prod['sante.html'], /tests-utilisateurs/);
  assert.equal(fs.existsSync(path.join(pub, 'tests-utilisateurs.js')), false);
});

test('site : une candidature retirée n\'est jamais tirée au sort', () => {
  const tmp = copierSite();
  generer(tmp, '--preprod');
  const dirC = path.join(tmp, '05_site', 'data', 'candidats');
  const retires = fs.readdirSync(dirC).map((f) => JSON.parse(fs.readFileSync(path.join(dirC, f), 'utf8'))).filter((c) => /retir/i.test(c.statut || '')).map((c) => c.id);
  const listes = JSON.parse(fs.readFileSync(path.join(tmp, '05_site', 'public', 'tests-utilisateurs.json'), 'utf8'));
  for (const t of listes.themes) for (const c of t.candidats) assert.ok(!retires.includes(c.id), c.id);
});

// ---------- Panneau (navigateur) ----------
test('panneau : ni tirage au sort affiché, ni nombre de scénarios, « Je n\'y arrive pas » après 2 minutes', () => {
  const src = fs.readFileSync(path.join(SITE, 'src', 'tests-utilisateurs.js'), 'utf8');
  assert.doesNotMatch(src, /Tiré au sort pour vous|sur 3, environ|scénario' \+ \(joues|J\\'ai trouvé/);
  assert.match(src, /DELAI_AIDE = 2 \* 60 \* 1000/);
  // Questions générales posées une seule fois par navigateur.
  assert.match(src, /if \(dejaFinales\) \{ terminer\(\); return; \}/);
  // Étiquette (scénario 2) : une mesure chiffrée choisie automatiquement, comptée seulement pendant son étape.
  assert.match(src, /SCENARIOS\[2\]\.taches\[etat\.tache\]\.cible/);
  assert.doesNotMatch(src, /s2_t2_difference/); // plus de différence à écrire
  assert.doesNotMatch(fs.readFileSync(path.join(SITE, 'src', 'tests-utilisateurs.css'), 'utf8'), /padding-right:420px/);
});

test('panneau : la date de mise à jour saisie est comparée à la date affichée', () => {
  const ctx = { window: { __TU_TEST__: true }, document: { addEventListener() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(SITE, 'src', 'tests-utilisateurs.js'), 'utf8'), ctx);
  const { dateCorrespond } = ctx.window.__TU__;
  for (const ok of ['16 novembre 2026', '16/11/2026', 'le 16 Novembre', '16-11-26']) assert.equal(dateCorrespond(ok, '2026-11-16'), true, ok);
  for (const ko of ['17 novembre 2026', 'novembre 2026', '16 octobre 2026', '']) assert.equal(dateCorrespond(ko, '2026-11-16'), false, ko);
  assert.equal(dateCorrespond('1er décembre 2026', '2026-12-01'), true);
});
