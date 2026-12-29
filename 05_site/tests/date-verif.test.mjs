// Tests du ticket 108 : date de mise à jour.
// Cartouches de thème sans date, une seule date globale de vérification (dernier run réussi du journal),
// repli sur la vérification la plus récente des fiches, fiche en retard qui garde sa propre date.
// Le site est généré dans un dossier temporaire pour ne pas toucher à public/ ni aux vraies données.
// Lancement : npm test (depuis 05_site)
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { copierSite, generer, lire, ecrire } from './outils.mjs';

let tmp, data, sauvegarde;
const fichiers = () => [
  ...fs.readdirSync(path.join(data, 'mesures')).map((f) => path.join(data, 'mesures', f)),
  ...fs.readdirSync(path.join(data, 'candidats')).map((f) => path.join(data, 'candidats', f)),
  ...fs.readdirSync(path.join(data, 'themes')).map((f) => path.join(data, 'themes', f)),
  path.join(data, 'nouveautes.json'),
];

// Situation de référence : toutes les fiches vérifiées le 3 décembre, sauf Sylvain Durif resté au 20 novembre.
function situation({ journal = [{ date: '2026-12-03', nouveautes: [] }, { date: '2026-11-26', nouveautes: [] }] } = {}) {
  for (const f of fs.readdirSync(path.join(data, 'mesures'))) {
    const m = lire(path.join(data, 'mesures', f));
    m.date_verif = f === 'durif_sylvain.json' ? '2026-11-20' : '2026-12-03';
    ecrire(path.join(data, 'mesures', f), m);
  }
  const fj = path.join(data, 'nouveautes.json');
  if (journal === null) fs.rmSync(fj, { force: true });
  else if (typeof journal === 'string') fs.writeFileSync(fj, journal);
  else ecrire(fj, journal);
}

const pied = (html) => html.slice(html.indexOf('<footer class="pied">'), html.indexOf('</footer>'));
const tuiles = (html) => [...html.matchAll(/<a class="tuile[^"]*"[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]);
const DATE_FR = /\d{1,2}(er)? (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) \d{4}/;

before(() => {
  tmp = copierSite();
  data = path.join(tmp, '05_site', 'data');
  sauvegarde = Object.fromEntries(fichiers().map((f) => [f, fs.readFileSync(f, 'utf8')]));
});
beforeEach(() => {
  for (const f of fichiers()) if (!(f in sauvegarde)) fs.rmSync(f);
  for (const [f, c] of Object.entries(sauvegarde)) fs.writeFileSync(f, c);
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('accueil : un thème publié (bilan du 16 novembre 2026) a une cartouche sans date ni état', () => {
  situation();
  const sante = lire(path.join(data, 'themes', 'sante.json'));
  assert.equal(sante.date_maj, '2026-11-16');
  const { 'index.html': index } = generer(tmp);
  const t = tuiles(index);
  assert.equal(t.length, 10);
  const tSante = t.find((x) => x.includes('href="sante.html"'));
  assert.match(tSante, /<span class="emo" aria-hidden="true">❤️<\/span><h3>Santé<\/h3><\/a>$/);
  for (const x of t) {
    assert.doesNotMatch(x, DATE_FR);
    assert.equal(x.includes('Publiée'), false);
    assert.equal(x.includes('class="etat"'), false);
  }
  assert.equal(index.includes('Publiée le 16 novembre 2026'), false);
});

test('accueil et Tous les thèmes : un thème sans bilan publié a aussi une cartouche sans date', () => {
  situation();
  const f = path.join(data, 'themes', 'logement.json');
  const t = lire(f); t.faits = []; ecrire(f, t);
  const pages = generer(tmp);
  for (const p of ['index.html', 'themes.html']) {
    const tLog = tuiles(pages[p]).find((x) => x.includes('href="logement.html"'));
    assert.ok(tLog, p);
    assert.doesNotMatch(tLog, DATE_FR);
    assert.equal(tLog.includes('En préparation'), false);
    assert.match(tLog, /Logement<\/h[23]><\/a>$/);
  }
});

test('Tous les thèmes : même cartouche que l\'accueil, icône et nom seuls', () => {
  situation();
  const { 'themes.html': html } = generer(tmp);
  const t = tuiles(html);
  assert.equal(t.length, 10);
  for (const x of t) {
    assert.match(x, /^<a class="tuile seule" href="[a-z_]+\.html" style="background:#[0-9A-F]{6}">\n<span class="emo" aria-hidden="true">[^<]+<\/span><h2>[^<]+<\/h2><\/a>$/);
  }
});

test('pied de page : la date du dernier run réussi, jamais la fiche la plus ancienne', () => {
  situation();
  const pages = generer(tmp);
  assert.ok(Object.keys(pages).length > 20);
  for (const [nom, html] of Object.entries(pages)) {
    const p = pied(html);
    if (!p) continue;
    assert.match(p, /Dernière vérification : 3 décembre 2026\./, nom);
    assert.equal(p.includes('20 novembre 2026'), false, nom);
    assert.equal(p.includes('toutes les fiches'), false, nom);
  }
});

test('fiche en retard : Sylvain Durif garde sa propre date de vérification', () => {
  situation();
  const { 'candidat-durif_sylvain.html': html } = generer(tmp);
  assert.match(html, /<p class="meta">Dernière vérification : 20 novembre 2026\./);
  assert.match(pied(html), /Dernière vérification : 3 décembre 2026\./);
});

test('page thème : propositions vérifiées à la date globale, plus de « Version du » dans la ligne meta', () => {
  situation();
  const { 'sante.html': html } = generer(tmp);
  const meta = html.match(/<p class="meta">([^<]*)/)[1];
  assert.equal(meta.trim(), 'Propositions vérifiées le 3 décembre 2026.');
  assert.equal(html.includes('Version du'), false);
  assert.match(html, /Propositions vérifiées le 3 décembre 2026\. Bilan du mandat rédigé le 16 novembre 2026\.<\/p>/);
  assert.equal(html.includes('Relecture : en attente'), false);
});

test('page Candidats et page des mises à jour : date globale', () => {
  situation();
  const pages = generer(tmp);
  assert.match(pages['candidats.html'], /Liste vérifiée le 3 décembre 2026, mise à jour chaque lundi et chaque jeudi\./);
  assert.match(pages['nouveautes.html'], /<p class="small">Fiches vérifiées chaque lundi et chaque jeudi\. Dernière vérification : 3 décembre 2026\.<\/p>/);
});

test('page Méthode : rythme de vérification et sens de la date affichée', () => {
  situation();
  const { 'methode.html': html } = generer(tmp);
  assert.match(html, /Les fiches sont vérifiées chaque lundi et chaque jeudi matin\./);
  assert.match(html, /celle de la dernière vérification faite/);
});

for (const [cas, journal] of [['absent', null], ['vide', '[]\n'], ['illisible', '{ pas du json']]) {
  test(`journal ${cas} : génération réussie, repli sur la vérification la plus récente des fiches`, () => {
    situation({ journal });
    // Une fiche plus récente que les autres : c'est elle qui donne la date de repli
    const f = path.join(data, 'mesures', 'attal_gabriel.json');
    const m = lire(f); m.date_verif = '2026-12-04'; ecrire(f, m);
    const pages = generer(tmp);
    for (const [nom, html] of Object.entries(pages)) {
      for (const mauvais of ['Invalid Date', 'undefined', 'Dernière vérification : .', 'vérifiées le .', 'vérifiée le ,']) {
        assert.equal(html.includes(mauvais), false, `${nom} contient « ${mauvais} »`);
      }
      const p = pied(html);
      if (p) assert.match(p, /Dernière vérification : 4 décembre 2026\./, nom);
    }
    assert.match(pages['sante.html'], /<p class="meta">Propositions vérifiées le 4 décembre 2026\./);
    assert.match(pages['candidat-durif_sylvain.html'], /<p class="meta">Dernière vérification : 20 novembre 2026\./);
  });
}

test('console de build : les fiches antérieures à la date globale sont dans « Points à vérifier »', () => {
  situation();
  const out = execFileSync(process.execPath, ['build.mjs', '--sans-md'], { cwd: path.join(tmp, '05_site'), encoding: 'utf8' });
  const points = out.slice(out.indexOf('Points à vérifier'));
  assert.match(points, /fiche durif_sylvain : dernière vérification 2026-11-20, antérieure à la date globale 2026-12-03/);
  assert.equal(/fiche attal_gabriel :/.test(points), false);
});

test('style : cartouche sans état, 96 pixels sur ordinateur, 64 pixels en ligne sur téléphone', () => {
  const css = fs.readFileSync(path.join(tmp, '05_site', 'src', 'style.css'), 'utf8');
  assert.match(css, /\.tuile\.seule\{justify-content:space-between;gap:14px;min-height:96px\}/);
  assert.match(css, /\.tuile\.seule :is\(h2,h3\)\{[^}]*font-size:17px/);
  // La règle téléphone vient après la règle ordinateur pour l'emporter
  const iOrdi = css.indexOf('.tuile.seule{justify-content');
  const iTel = css.indexOf('.tuile.seule{flex-direction:row;align-items:center;justify-content:flex-start;min-height:64px;gap:10px}');
  assert.ok(iOrdi > 0 && iTel > iOrdi);
  assert.match(css.slice(iTel), /\.tuile\.seule :is\(h2,h3\)\{font-size:15px\}/);
});

test('téléphone : la page Tous les thèmes garde la grille commune (deux colonnes), l\'icône ne se tasse pas', () => {
  situation();
  const { 'themes.html': html } = generer(tmp);
  assert.match(html, /<div class="tuiles" style="margin-bottom:40px">/);
  assert.equal(/<div class="tuiles" style="[^"]*grid-template-columns/.test(html), false);
  const css = fs.readFileSync(path.join(tmp, '05_site', 'src', 'style.css'), 'utf8');
  assert.match(css, /\.tuile\.seule \.emo\{flex:none\}/);
  const iTel = css.indexOf('.tuile.seule{flex-direction:row');
  assert.match(css.slice(iTel), /^[^}]*\}\s*\.tuile\.seule :is\(h2,h3\)\{font-size:15px\}\s*\.tuile\.seule \.emo\{width:30px;height:30px;font-size:17px\}/);
});
