// Tests du ticket 110 : choix des sous thèmes (liste fermée de 2 à 4 par thème, plus de « Autres sujets »).
// Lancement : npm test (depuis 05_site)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SITE, RACINE, copierSite, lire, ecrire } from './outils.mjs';
import { problemesSousThemes, compterSousThemes, lireSousThemes } from '../maj/lib.mjs';
import { LISTES } from '../maj/migrer-sous-themes.mjs';

const THEMES = Object.keys(LISTES);
const NOMS = { education: 'Éducation', ecologie: 'Écologie et énergie', pouvoir_achat: "Pouvoir d'achat", travail: 'Travail et emploi', sante: 'Santé', logement: 'Logement', securite: 'Sécurité et justice', immigration: 'Immigration et intégration', institutions: 'Institutions et démocratie', europe: 'Europe et international' };
const decoder = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const { themes, mesures } = lireSousThemes(SITE);
const dossiers = [];

// Copie le site, modifie les données, génère : renvoie la sortie console et les pages.
function generer(modifier = () => {}) {
  const tmp = copierSite();
  dossiers.push(tmp);
  const dossier = path.join(tmp, '05_site');
  modifier(path.join(dossier, 'data'));
  const sortie = execFileSync(process.execPath, ['build.mjs', '--sans-md'], { cwd: dossier, encoding: 'utf8', stdio: 'pipe' });
  const page = (slug) => decoder(fs.readFileSync(path.join(dossier, 'public', `${slug}.html`), 'utf8'));
  return { sortie, page, dossier };
}
const boutons = (html) => [...html.matchAll(/<button type="button" class="f(?: on)?" data-sub="([^"]+)" aria-pressed="(?:true|false)">[^<]*<span class="nb" aria-hidden="true">(\d+)<\/span>/g)].map((m) => ({ sub: m[1], n: +m[2] }));
const mesuresPage = (html) => [...html.matchAll(/<li class="mes" data-sub="([^"]*)">[\s\S]*?<\/div><\/li>/g)].map((m) => ({ sub: m[1], html: m[0] }));

let base;
before(() => { base = generer(); });
after(() => { for (const d of dossiers) fs.rmSync(d, { recursive: true, force: true }); });

// ---------- Données ----------
test('exigence 1 : chaque thème déclare entre 2 et 4 sous thèmes, libellés courts (5 mots au plus)', () => {
  for (const slug of THEMES) {
    const l = themes[slug].sous_themes;
    assert.ok(l.length >= 2 && l.length <= 4, `${slug} : ${l.length} sous thèmes`);
    for (const s of l) assert.ok(s.split(/\s+/).length <= 5, `${slug} : « ${s} » dépasse 5 mots`);
  }
});

test('exigence 2 : les listes sont celles de la spec, dans le même ordre', () => {
  for (const slug of THEMES) assert.deepEqual(themes[slug].sous_themes, LISTES[slug], slug);
});

test('exigence 3 : chaque mesure a un sous thème de la liste de son thème (candidat et thème nommés en cas d\'échec)', () => {
  for (const m of mesures) for (const [slug, liste] of Object.entries(m.themes)) for (const x of liste) {
    assert.ok(x.sous_theme, `sous thème manquant : ${m.id} / ${NOMS[slug]} : « ${x.texte} »`);
    assert.ok(themes[slug].sous_themes.includes(x.sous_theme), `sous thème hors liste : ${m.id} / ${NOMS[slug]}, « ${x.sous_theme} »`);
  }
  assert.deepEqual(problemesSousThemes(themes, mesures, NOMS), []);
});

test('exigence 10 : 00_cadrage/themes.md reprend les mêmes sous thèmes que les fichiers JSON', () => {
  const md = fs.readFileSync(path.join(RACINE, '00_cadrage', 'themes.md'), 'utf8');
  for (const slug of THEMES) assert.ok(md.includes(`${NOMS[slug]} : ${themes[slug].sous_themes.join(', ')}`), slug);
});

test('exigence 4 : la table de correspondance existe et donne la règle de l\'effet principal', () => {
  const md = fs.readFileSync(path.join(RACINE, '00_cadrage', 'sous_themes_correspondance.md'), 'utf8');
  assert.match(md, /effet principal annoncé par le candidat/);
  assert.match(md, /\| Ancien libellé \| Thème \| Nouveau sous thème \| Mesures \|/);
  assert.match(md, /\| Salaires \| Pouvoir d'achat \| Salaires et revenus \| 20 \|/);
  assert.match(md, /\| Cumul emploi-retraite \| Travail et emploi \| Retraites \| 1 \|/);
});

test('exigence 9 : SCHEMA.md et ROUTINE.md imposent de choisir le sous thème dans la liste du thème', () => {
  const schema = fs.readFileSync(path.join(SITE, 'data', 'SCHEMA.md'), 'utf8');
  const routine = fs.readFileSync(path.join(SITE, 'maj', 'ROUTINE.md'), 'utf8');
  assert.match(schema, /exactement un libellé de `sous_themes`/);
  assert.match(routine, /n'en crée jamais un nouveau/);
  assert.match(routine, /node maj\/sous-themes\.mjs/);
});

test('souhaitable 3 : le comptage par sous thème couvre toutes les mesures', () => {
  const compte = compterSousThemes(themes, mesures);
  const total = mesures.reduce((n, m) => n + Object.values(m.themes).reduce((a, l) => a + l.length, 0), 0);
  assert.equal(Object.values(compte).reduce((n, c) => n + Object.values(c).reduce((a, b) => a + b, 0), 0), total);
  assert.deepEqual(Object.keys(compte.pouvoir_achat), LISTES.pouvoir_achat);
});

// ---------- Pages générées ----------
test('critère 1 : aucune page ne contient « Autres sujets », au plus 4 boutons de sous thème en plus de « Tous »', () => {
  const pub = path.join(base.dossier, 'public');
  for (const f of fs.readdirSync(pub).filter((n) => n.endsWith('.html'))) assert.equal(fs.readFileSync(path.join(pub, f), 'utf8').includes('Autres sujets'), false, f);
  assert.equal(fs.readFileSync(path.join(base.dossier, 'build.mjs'), 'utf8').includes('Autres sujets'), false);
  for (const slug of THEMES) {
    const b = boutons(base.page(slug));
    if (!b.length) continue;
    assert.equal(b[0].sub, 'tous');
    assert.ok(b.length - 1 <= 4, `${slug} : ${b.length - 1} boutons`);
  }
});

test('critère 2 : Pouvoir d\'achat, « Salaires et revenus » compte exactement les mesures de ce sous thème', () => {
  const html = base.page('pouvoir_achat');
  const b = boutons(html).find((x) => x.sub === 'Salaires et revenus');
  assert.ok(b);
  assert.equal(b.n, mesuresPage(html).filter((m) => m.sub === 'Salaires et revenus').length);
  assert.deepEqual(boutons(html).map((x) => x.sub), ['tous', ...LISTES.pouvoir_achat]);
});

test('critère 3 et souhaitable 4 : sur chaque page, la somme des boutons vaut « Tous », dans l\'ordre de la liste', () => {
  for (const slug of THEMES) {
    const html = base.page(slug);
    const b = boutons(html);
    if (!b.length) continue;
    const [tous, ...subs] = b;
    assert.equal(subs.reduce((n, x) => n + x.n, 0), tous.n, slug);
    assert.equal(tous.n, mesuresPage(html).length, slug);
    assert.deepEqual(subs.map((x) => x.sub), LISTES[slug].filter((s) => subs.some((x) => x.sub === s)), slug);
    for (const x of subs) assert.equal(x.n, mesuresPage(html).filter((m) => m.sub === x.sub).length, `${slug} / ${x.sub}`);
  }
});

test('exigence 8 : l\'étiquette du détail est le libellé du filtre', () => {
  for (const slug of THEMES) for (const m of mesuresPage(base.page(slug))) {
    assert.ok(LISTES[slug].includes(m.sub), `${slug} : ${m.sub}`);
    assert.ok(m.html.includes(`<span class="tag">${m.sub}</span>`), `${slug} : ${m.sub}`);
  }
});

test('critère 7 : Bertrand et Glucksmann portent la même étiquette « Retraites » sur Travail et emploi', () => {
  const html = base.page('travail');
  for (const id of ['bertrand_xavier', 'glucksmann_raphael']) {
    const carte = html.match(new RegExp(`<li class="pc(?: col2)?" id="cand-${id}"[\\s\\S]*?\\n</li>`))[0];
    assert.match(carte, /<li class="mes" data-sub="Retraites">[\s\S]*?<span class="tag">Retraites<\/span>/, id);
  }
});

test('souhaitable 1 : un sous thème sans mesure n\'a pas de bouton', () => {
  const { page } = generer((data) => {
    for (const f of fs.readdirSync(path.join(data, 'mesures'))) {
      const p = path.join(data, 'mesures', f);
      const m = lire(p);
      m.themes.sante = (m.themes.sante || []).filter((x) => x.sous_theme !== 'Hôpital');
      ecrire(p, m);
    }
  });
  const subs = boutons(page('sante')).map((x) => x.sub);
  assert.equal(subs.includes('Hôpital'), false);
  assert.ok(subs.includes('Accès aux soins'));
});

test('génération réussie : « 649 mesures rangées, 0 hors liste » sur les données actuelles', () => {
  const total = mesures.reduce((n, m) => n + Object.values(m.themes).reduce((a, l) => a + l.length, 0), 0);
  assert.match(base.sortie, new RegExp(`🗂️  Sous thèmes : ${total} mesures rangées, 0 hors liste`));
  assert.equal(base.sortie.includes('sous thème'), false);
});

// ---------- Cas d'erreur ----------
test('critère 4 : un sous thème « Divers » est signalé dans « Points à vérifier » avec candidat, thème et texte', () => {
  const { sortie } = generer((data) => {
    const p = path.join(data, 'mesures', 'arthaud_nathalie.json');
    const m = lire(p);
    m.themes.pouvoir_achat[0].sous_theme = 'Divers';
    ecrire(p, m);
  });
  const points = sortie.split('Points à vérifier')[1] || '';
  assert.match(points, /sous thème hors liste : arthaud_nathalie \/ Pouvoir d'achat, « Divers » n'est pas dans la liste du thème \(Salaires et revenus, Impôts et taxes, Prix et énergie, Aides et prestations sociales\)\. Mesure : « Porter le SMIC/);
  assert.match(sortie, /mesures rangées, 1 hors liste/);
  // Le contrôle de données (même fonction que le test « exigence 3 ») échoue sur ces données.
  const t = { pouvoir_achat: { sous_themes: LISTES.pouvoir_achat } };
  const pb = problemesSousThemes(t, [{ id: 'arthaud_nathalie', themes: { pouvoir_achat: [{ texte: 'x', sous_theme: 'Divers' }] } }], NOMS);
  assert.equal(pb.length, 1);
});

test('critère 5 : une mesure sans sous thème est signalée en nommant le candidat et le thème', () => {
  const { sortie, page } = generer((data) => {
    const p = path.join(data, 'mesures', 'arthaud_nathalie.json');
    const m = lire(p);
    delete m.themes.pouvoir_achat[0].sous_theme;
    ecrire(p, m);
  });
  assert.match(sortie, /sous thème manquant : arthaud_nathalie \/ Pouvoir d'achat\. Mesure : « Porter le SMIC/);
  // Elle reste visible dans « Tous », sans étiquette, et n'entre dans aucun sous thème.
  const html = page('pouvoir_achat');
  assert.equal(mesuresPage(html).filter((m) => m.sub === '').length, 1);
  const pb = problemesSousThemes({ sante: { sous_themes: LISTES.sante } }, [{ id: 'zemmour_eric', themes: { sante: [{ texte: 'x' }] } }], NOMS);
  assert.deepEqual(pb, ['sous thème manquant : zemmour_eric / Santé. Mesure : « x »']);
});

test('critère 6 : un thème qui déclare 5 sous thèmes est signalé', () => {
  const { sortie } = generer((data) => {
    const p = path.join(data, 'themes', 'sante.json');
    const t = lire(p);
    t.sous_themes = [...t.sous_themes, 'Fin de vie'];
    ecrire(p, t);
  });
  assert.match(sortie, /thème à 5 sous thèmes : Santé \(attendu 2 à 4\)/);
  const pb = problemesSousThemes({ sante: { sous_themes: [...LISTES.sante, 'Fin de vie'] } }, [], NOMS);
  assert.equal(pb.length, 1);
});

test('comparaison exacte : « Salaires » (ancien libellé, sans « et revenus ») n\'est plus rapproché', () => {
  const pb = problemesSousThemes({ pouvoir_achat: { sous_themes: LISTES.pouvoir_achat } }, [{ id: 'a', themes: { pouvoir_achat: [{ texte: 'x', sous_theme: 'Salaires' }, { texte: 'y', sous_theme: 'salaires et revenus' }] } }], NOMS);
  assert.equal(pb.length, 2);
});

// ---------- Méthode ----------
test('souhaitable 2 : la page Méthode explique le rangement par sous thème', () => {
  const html = base.page('methode');
  assert.match(html, /Un rangement par sous thème identique pour tous/);
  assert.match(html, /Chaque thème a au plus 4 sous thèmes, fixés à l'avance\. Chaque mesure est rangée dans un seul sous thème, celui qui décrit l'effet principal annoncé par le candidat, avec la même règle pour tous\./);
});
