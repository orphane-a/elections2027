// Tests de la rubrique « Bilan du mandat et votes » de la page Méthode (ticket 122) :
// elle décrit ce que les fiches thème affichent vraiment.
// Lancer depuis 05_site : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SITE, copierSite, generer, lire } from './outils.mjs';

const THEMES = fs.readdirSync(path.join(SITE, 'data', 'themes')).map((f) => path.basename(f, '.json'));
const NOMBRES = { 1: 'un', 2: 'deux', 3: 'trois' };
const texte = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const section = (html, id) => {
  const m = html.match(new RegExp(`<section[^>]*id="${id}"[^>]*>([\\s\\S]*?)</section>`));
  assert.ok(m, `section #${id} absente`);
  return m[1];
};

let tmp; let pages; let bilan; let gabarit;
before(() => {
  tmp = copierSite();
  pages = generer(tmp);
  bilan = texte(section(pages['methode.html'], 'bilan'));
  gabarit = texte(section(pages['methode.html'], 'gabarit'));
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test("la méthode n'annonce pas de faits du mandat, que les fiches n'affichent pas", () => {
  for (const t of THEMES) {
    const fiche = texte(section(pages[`${t}.html`], 'vote'));
    for (const f of lire(path.join(SITE, 'data', 'themes', `${t}.json`)).faits) assert.ok(!fiche.includes(f.texte), `${t} : fait affiché`);
  }
  assert.doesNotMatch(bilan, /\bfaits du mandat/);
  assert.doesNotMatch(bilan, /3 à 5/);
});

test('la méthode annonce le nombre de votes affiché sur chaque fiche', () => {
  const nombres = new Set(THEMES.map((t) => (section(pages[`${t}.html`], 'vote').match(/class="vcarte"/g) || []).length));
  assert.equal(nombres.size, 1, 'même nombre de votes sur toutes les fiches');
  const mot = NOMBRES[[...nombres][0]];
  assert.doesNotMatch(bilan, /2 ou 3 grandes lois/);
  assert.ok(bilan.includes(`${mot} votes du mandat 2022-2027`), 'premier paragraphe');
  assert.ok(bilan.includes(`nous retenons ${mot} votes`), 'paragraphe des votes');
  assert.ok(gabarit.includes(`${mot} votes du mandat 2022-2027`), 'gabarit de la fiche');
});

test('la méthode présente les deux parties du bilan dans le même ordre que la fiche', () => {
  const intro = bilan.slice(0, bilan.indexOf('Ce qui avait été promis en 2022.'));
  assert.ok(intro.indexOf('promis en 2022') > -1 && intro.indexOf('promis en 2022') < intro.indexOf('votes du mandat'));
  for (const t of THEMES) {
    const fiche = section(pages[`${t}.html`], 'vote');
    assert.ok(fiche.indexOf('id="prom-t"') > -1 && fiche.indexOf('id="prom-t"') < fiche.indexOf('id="votes-t"'), t);
  }
});

test('la méthode dit que les votes peuvent être une motion de censure ou un vote de confiance', () => {
  const fiche = texte(section(pages['institutions.html'], 'vote'));
  assert.match(fiche, /Motion de censure/);
  assert.match(fiche, /Vote de confiance/);
  assert.match(bilan, /motion de censure ou un vote de confiance/);
  // Le thème Travail affiche aussi une motion de censure (réforme des retraites) : la règle ne se limite pas aux institutions.
  assert.match(texte(section(pages['travail.html'], 'vote')), /motion de censure/i);
  assert.doesNotMatch(bilan, /sur le thème Institutions/);
  assert.doesNotMatch(gabarit, /deux lois/);
});

test('la page Méthode committée est à jour', () => {
  const publiee = fs.readFileSync(path.join(SITE, 'public', 'methode.html'), 'utf8');
  for (const id of ['bilan', 'gabarit']) assert.equal(section(publiee, id), section(pages['methode.html'], id));
});
