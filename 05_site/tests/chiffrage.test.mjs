// Tests du ticket 127 : une même forme de ligne de chiffre pour tous les candidats (règle de neutralité).
// Lancement : npm test (depuis 05_site)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SITE, copierSite, generer, lire, ecrire } from './outils.mjs';
import * as lib from '../maj/lib.mjs';

const DOSSIER = path.join(SITE, 'data', 'mesures');
const mesures = fs.readdirSync(DOSSIER).filter((f) => f.endsWith('.json')).map((f) => lire(path.join(DOSSIER, f)));
const LIGNE = /^(Coût annoncé|Économie annoncée|Recette annoncée) : (environ |au moins )?\d/;
const dossiers = [];
const copie = () => { const tmp = copierSite(); dossiers.push(tmp); return tmp; };
after(() => { for (const d of dossiers) fs.rmSync(d, { recursive: true, force: true }); });

const probleme = (chiffrage) => lib.problemesChiffrage([{ id: 'x', themes: { sante: [{ texte: 'Mesure.', chiffrage }] } }]);

test('données : chaque chiffre commence par un des trois libellés, suivi du montant, sans point final', () => {
  const ecarts = [];
  let vus = 0;
  for (const m of mesures) for (const [slug, l] of Object.entries(m.themes)) for (const x of l) {
    if (!x.chiffrage || !/\d/.test(x.chiffrage)) continue;
    vus++;
    if (!LIGNE.test(x.chiffrage) || /[.\s]$/.test(x.chiffrage)) ecarts.push(`${m.id}/${slug} : ${x.chiffrage}`);
  }
  assert.ok(vus > 0);
  assert.deepEqual(ecarts, []);
});

test('données : montants écrits en Md€ ou M€ pour tous, et aucun écart relevé par le contrôle', () => {
  assert.deepEqual(lib.problemesChiffrage(mesures), []);
});

test('contrôle : les formes du bug sont refusées, la forme commune est acceptée', () => {
  for (const c of [
    'Économies annoncées : environ 5 Md€', 'Montant annoncé : 7 Md€ par an', 'Gain annoncé par le parti : environ 15 Md€',
    "Financement annoncé : 80 Md€ d'économies", 'Coût annoncé par le RN : 12 Md€', '2 Md€ par an, par fusion', 'Économie annoncée : 4 Md€.',
    "Économie annoncée : 10 milliards d'euros", 'Coût annoncé : 1 Md€ selon le candidat',
  ]) assert.equal(probleme(c).length, 1, c);
  for (const c of [null, 'Coût total non indiqué', 'Coût annoncé : 4,6 Md€', 'Économie annoncée : environ 700 M€ par an', 'Recette annoncée : 1 200 M€', 'Coût annoncé : au moins 400 Md€, soit 27 Md€ par an']) {
    assert.deepEqual(probleme(c), [], String(c));
  }
});

test('pages : toutes les lignes de chiffre des thèmes et des candidats ont la même forme', () => {
  const pages = generer(copie());
  let vues = 0;
  for (const [f, html] of Object.entries(pages)) for (const [, brut] of html.matchAll(/<p class="chiffre">([^<]*)<\/p>/g)) {
    vues++;
    assert.match(brut, LIGNE, `${f} : ${brut}`);
    assert.doesNotMatch(brut, /\.$/, `${f} : ${brut}`);
  }
  assert.ok(vues > 0);
});

test('génération : un chiffre mal formé est signalé dans « Points à vérifier » avec le candidat et le thème', () => {
  const tmp = copie();
  const f = path.join(tmp, '05_site', 'data', 'mesures', 'retailleau_bruno.json');
  const m = lire(f);
  m.themes.sante[0].chiffrage = 'Gain annoncé : 4 Md€.';
  ecrire(f, m);
  const sortie = execFileSync(process.execPath, ['build.mjs', '--sans-md'], { cwd: path.join(tmp, '05_site'), encoding: 'utf8', stdio: 'pipe' });
  assert.match(sortie, /Points à vérifier[\s\S]*chiffrage hors format : retailleau_bruno \/ Santé, « Gain annoncé : 4 Md€\. »/);
});
