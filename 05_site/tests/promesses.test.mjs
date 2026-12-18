// Tests du ticket 120 : « Ce qui avait été promis en 2022 » dans la section « Bilan du mandat » des fiches thème.
// Le site est généré dans un dossier temporaire, à partir de données de test, pour ne pas toucher à public/.
// Lancement : npm test (depuis 05_site)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { copierSite, lire, ecrire, SITE } from './outils.mjs';

const dossiers = [];
after(() => dossiers.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

const decoder = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const texte = (h) => decoder(h.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Génère le site avec des promesses de test sur un thème. options : '--preprod', '--md' (export markdown).
function generer(promesses, { theme = 'travail', preprod = false, md = false, modifier } = {}) {
  const tmp = copierSite();
  dossiers.push(tmp);
  const dossier = path.join(tmp, '05_site');
  const f = path.join(dossier, 'data', 'themes', `${theme}.json`);
  const d = lire(f);
  if (promesses === undefined) delete d.promesses; else d.promesses = promesses;
  if (modifier) modifier(d);
  ecrire(f, d);
  const args = ['build.mjs', ...(md ? [] : ['--sans-md']), ...(preprod ? ['--preprod'] : [])];
  const sortie = execFileSync(process.execPath, args, { cwd: dossier, encoding: 'utf8', stdio: 'pipe' });
  const page = (slug) => fs.readFileSync(path.join(dossier, 'public', `${slug}.html`), 'utf8');
  const bilanMd = () => {
    const rep = path.join(tmp, '03_bilan_mandat');
    const n = fs.readdirSync(rep).find((x) => x.startsWith(`bilan_${theme}_`));
    return fs.readFileSync(path.join(rep, n), 'utf8');
  };
  return { sortie, page, bilanMd, votes: d.votes };
}

const section = (html) => { const m = html.match(/<section id="vote"[\s\S]*?\n<\/section>/); return m ? m[0] : ''; };
const blocProm = (html) => { const m = section(html).match(/<div class="prom"[\s\S]*?\n<\/div>/); return m ? m[0] : ''; };
const cartes = (html) => [...blocProm(html).matchAll(/<li class="pcarte"[\s\S]*?\n<\/li>/g)].map((m) => m[0]);
const pointsAVerifier = (sortie) => (sortie.split('Points à vérifier :')[1] || '').split('\n - ').map((l) => l.trim()).filter(Boolean);

const SCRUTIN_RETRAITES = 'https://www.assemblee-nationale.fr/dyn/16/scrutins/1240';
const SCRUTIN_CHOMAGE = 'https://www.assemblee-nationale.fr/dyn/16/scrutins/567';
const promesse = (n, autres = {}) => ({
  texte: `Engagement de test numéro ${n} sur le thème.`,
  source: { titre: 'Programme « Avec vous », 2022', url: `https://exemple.fr/programme-2022#p${n}`, date: '2022-03-17', section: 'Travail', consulte: '2026-12-18' },
  etat: 'realisee',
  constat: `Constat factuel numéro ${n} : loi votée le 14 avril 2023.`,
  preuve: [{ titre: 'Légifrance, loi de test', url: `https://www.legifrance.gouv.fr/jorf/id/TEST${n}`, consulte: '2026-12-18' }],
  vote_lie: null,
  contestee: null,
  relu: true,
  ...autres,
});
const trois = () => [
  promesse(1, { etat: 'realisee', vote_lie: SCRUTIN_RETRAITES }),
  promesse(2, { etat: 'partielle' }),
  promesse(3, { etat: 'en_cours', vote_lie: SCRUTIN_CHOMAGE }),
];

test('cas nominal (prod) : 3 promesses relues, état, constat et deux liens, au dessus des votes', () => {
  const { page } = generer(trois());
  const html = page('travail');
  const s = section(html);
  assert.match(s, /<h2 id="vote-t">Bilan du mandat<\/h2>/);
  assert.match(s, /<h3 class="sous-t" id="prom-t">Ce qui avait été promis en 2022<\/h3>/);
  assert.match(s, /<h3 class="sous-t" id="votes-t">Deux votes du mandat<\/h3>/);
  // Ordre : titre, promesses, votes
  const iProm = s.indexOf('id="prom-t"'), iVotes = s.indexOf('id="votes-t"'), iCarte = s.indexOf('<article class="vcarte"');
  assert.ok(s.indexOf('id="vote-t"') < iProm && iProm < iVotes && iVotes < iCarte, 'ordre titre, promesses, votes');
  // Parti sortant et lien vers la Méthode
  assert.match(texte(blocProm(html)), /Engagements d'Emmanuel Macron et la coalition Ensemble \(Renaissance, MoDem, Horizons\), tirés du programme présidentiel « Avec vous » de 2022\. Comment nous les choisissons/);
  assert.match(blocProm(html), /<a class="lnk" href="methode.html#bilan">Comment nous les choisissons<\/a>/);
  // Décompte neutre
  assert.match(texte(blocProm(html)), /3 engagements : 1 réalisé, 1 réalisé en partie, 1 en cours\./);
  const c = cartes(html);
  assert.equal(c.length, 3);
  const libelles = ['Réalisé', 'Réalisé en partie', 'En cours'];
  c.forEach((h, k) => {
    assert.match(h, new RegExp(`<p class="pnum">Engagement ${k + 1}</p>`));
    assert.ok(texte(h).includes(`Engagement de test numéro ${k + 1} sur le thème.`));
    assert.match(h, new RegExp(`<p class="etat"><svg[^>]*aria-hidden="true"[^>]*>[\\s\\S]*?</svg><span><span class="sr">État : </span>${libelles[k]}</span></p>`));
    assert.ok(texte(h).includes(`Constat factuel numéro ${k + 1}`));
    assert.match(h, new RegExp(`href="https://exemple.fr/programme-2022#p${k + 1}" target="_blank" rel="noopener">Voir le programme 2022`));
    assert.match(h, new RegExp(`href="https://www.legifrance.gouv.fr/jorf/id/TEST${k + 1}" target="_blank" rel="noopener">Voir la preuve`));
    assert.ok(!h.includes('À relire'));
  });
  // « Voir le vote » descend vers la carte du vote lié
  assert.match(c[0], /<a class="lnk" href="#vote-1">Voir le vote<\/a>/);
  assert.ok(!c[1].includes('Voir le vote'));
  assert.match(c[2], /<a class="lnk" href="#vote-2">Voir le vote<\/a>/);
  assert.match(s, /<article class="vcarte" id="vote-1">/);
  assert.match(s, /<article class="vcarte" id="vote-2">/);
  // L'ancre « Bilan du mandat » de la barre « Aller à » pointe toujours sur #vote
  assert.match(html, /<a class="anc" href="#vote">[\s\S]*?Bilan du mandat<\/a>/);
});

test('vocabulaire neutre : jamais « promesse tenue » ni « trahie », pas de pourcentage dans le bloc', () => {
  const { page } = generer(trois());
  const b = texte(blocProm(page('travail'))).toLowerCase();
  assert.ok(!/tenue|trahie|%|note/.test(b), b);
});

test('brouillon : « À relire » en préproduction, absent en production', () => {
  const p = [promesse(1, { relu: false }), promesse(2)];
  const pre = generer(p, { preprod: true }).page('travail');
  const c = cartes(pre);
  assert.equal(c.length, 2);
  assert.match(c[0], /<p class="ptexte"><span class="brouillon">À relire<\/span> Engagement de test numéro 1/);
  assert.ok(!c[1].includes('À relire'));
  assert.match(texte(blocProm(pre)), /2 engagements : 2 réalisés\./, 'le décompte inclut les brouillons en préproduction');
  const prod = generer(p).page('travail');
  const cp = cartes(prod);
  assert.equal(cp.length, 1);
  assert.ok(!prod.includes('Engagement de test numéro 1'));
  assert.match(cp[0], /<p class="pnum">Engagement 1<\/p>/);
  assert.match(texte(blocProm(prod)), /1 engagement : 1 réalisé\./);
});

test('aucune promesse relue en production : bloc absent, votes inchangés', () => {
  const p = [promesse(1, { relu: false }), promesse(2, { relu: false })];
  const { page } = generer(p);
  const html = page('travail');
  assert.equal(blocProm(html), '');
  assert.ok(!html.includes('Ce qui avait été promis en 2022'));
  const s = section(html);
  assert.match(s, /<h2 id="vote-t">Bilan du mandat<\/h2>/);
  assert.match(s, /<h3 class="sous-t" id="votes-t">Deux votes du mandat<\/h3>/);
  assert.equal((s.match(/<article class="vcarte" id="vote-\d">/g) || []).length, 2);
});

test('champ promesses absent : bloc absent, en production comme en préproduction', () => {
  for (const preprod of [false, true]) {
    const html = generer(undefined, { preprod }).page('travail');
    assert.equal(blocProm(html), '');
    assert.match(section(html), /Deux votes du mandat/);
  }
});

test('tableau vide : « Aucun engagement relevé dans le programme 2022 sur ce thème »', () => {
  for (const preprod of [false, true]) {
    const html = generer([], { preprod }).page('travail');
    const b = blocProm(html);
    assert.match(b, /<p class="prom-vide">Aucun engagement relevé dans le programme 2022 sur ce thème\.<\/p>/);
    assert.equal(cartes(html).length, 0);
    assert.ok(!b.includes('prom-compte'));
    assert.ok(section(html).indexOf('id="prom-t"') < section(html).indexOf('id="votes-t"'));
  }
});

test('erreur : état realisee sans preuve, affiché « Pas assez d\'éléments pour conclure », écart signalé', () => {
  const { page, sortie } = generer([promesse(1, { preuve: [] }), promesse(2, { preuve: [{ titre: 'Blog', url: 'https://blog.exemple.fr/analyse' }] })]);
  const c = cartes(page('travail'));
  for (const h of c) {
    assert.match(h, /<span class="sr">État : <\/span>Pas assez d'éléments pour conclure<\/span>/);
    assert.ok(!h.includes('Voir la preuve'), 'lien « Voir la preuve » masqué');
    assert.ok(!/<span class="sr">État : <\/span>Réalisé</.test(h));
  }
  const pts = pointsAVerifier(sortie);
  assert.ok(pts.some((l) => /^travail : promesse 1 .* état realisee sans preuve officielle, affichée « Pas assez d'éléments pour conclure »/.test(l)), pts.join('\n'));
  assert.ok(pts.some((l) => /^travail : promesse 2 .* état realisee sans preuve officielle/.test(l)), 'une preuve non officielle ne compte pas');
  assert.ok(pts.some((l) => /^travail : promesse 2 .* preuve\(s\) sans URL officielle/.test(l)));
});

test('erreur : état inconnu ou absent, affiché « Pas assez d\'éléments pour conclure », écart signalé', () => {
  const { page, sortie } = generer([promesse(1, { etat: 'tenue' }), promesse(2, { etat: undefined })]);
  for (const h of cartes(page('travail'))) assert.match(h, /<span class="sr">État : <\/span>Pas assez d'éléments pour conclure<\/span>/);
  const pts = pointsAVerifier(sortie);
  assert.ok(pts.some((l) => /^travail : promesse 1 .* état inconnu « tenue »/.test(l)), pts.join('\n'));
  assert.ok(pts.some((l) => /^travail : promesse 2 .* état inconnu « absent »/.test(l)));
});

test('non_evaluable sans preuve : accepté sans écart', () => {
  const { page, sortie } = generer([promesse(1, { etat: 'non_evaluable', preuve: [] })]);
  assert.match(cartes(page('travail'))[0], /Pas assez d'éléments pour conclure/);
  assert.ok(!pointsAVerifier(sortie).some((l) => l.startsWith('travail : promesse')));
});

test('erreur : 4 promesses, seules les 3 premières sont affichées, écart signalé', () => {
  const { page, sortie } = generer([...trois(), promesse(4)]);
  const c = cartes(page('travail'));
  assert.equal(c.length, 3);
  assert.ok(!page('travail').includes('Engagement de test numéro 4'));
  assert.ok(pointsAVerifier(sortie).includes("travail : 4 promesses, 3 au maximum, la 4e n'est pas affichée"));
});

test('contrôles : longueurs, URL, consultation, vote_lie inconnu', () => {
  const long = Array.from({ length: 30 }, (_, i) => `mot${i}`).join(' ');
  const { page, sortie } = generer([
    promesse(1, { texte: long, constat: 'x'.repeat(200) }),
    promesse(2, { source: { titre: 'Programme', url: null, consulte: null }, vote_lie: 'https://www.assemblee-nationale.fr/dyn/16/scrutins/9999' }),
  ], { preprod: true });
  const pts = pointsAVerifier(sortie);
  assert.ok(pts.some((l) => /promesse 1 .* texte de 30 mots \(25 au maximum\)/.test(l)), pts.join('\n'));
  assert.ok(pts.some((l) => /promesse 1 .* constat de 200 caractères \(160 au maximum, texte tronqué\)/.test(l)));
  assert.ok(pts.some((l) => /promesse 2 .* source du programme 2022 sans URL/.test(l)));
  assert.ok(pts.some((l) => /promesse 2 .* source sans date de consultation/.test(l)));
  assert.ok(pts.some((l) => /promesse 2 .* vote_lie inconnu https:\/\/www\.assemblee-nationale\.fr\/dyn\/16\/scrutins\/9999/.test(l)));
  const c = cartes(page('travail'));
  assert.match(c[0], /<p class="pconstat">x{159}…<\/p>/);
  assert.ok(!c[1].includes('Voir le programme 2022'));
  assert.ok(!c[1].includes('Voir le vote'));
});

test('vote lié présent dans les données mais non affiché : pas de lien « Voir le vote », pas d\'écart', () => {
  const { page, sortie, votes } = generer([promesse(1, { vote_lie: 'https://www.assemblee-nationale.fr/dyn/16/scrutins/2965' })]);
  assert.equal(votes.length, 3);
  assert.ok(!cartes(page('travail'))[0].includes('Voir le vote'));
  assert.ok(!pointsAVerifier(sortie).some((l) => l.includes('vote_lie')));
});

test('source contestée : ligne « Source contestée » avec l\'objet et le lien vers l\'autre analyse', () => {
  const contestee = { objet: 'la suspension de 2026 est présentée comme un report ou comme un retour en arrière.', source_retenue: 'Légifrance', autre: { titre: 'Analyse', url: 'https://exemple.fr/autre' } };
  const h = cartes(generer([promesse(1, { contestee })]).page('travail'))[0];
  assert.match(h, /<div class="conteste"><p class="t">Source contestée<\/p>/);
  assert.match(h, /href="https:\/\/exemple.fr\/autre" target="_blank" rel="noopener">Voir l'autre analyse/);
});

test('texte échappé : pas d\'injection HTML depuis les données', () => {
  const h = cartes(generer([promesse(1, { texte: '<script>alert(1)</script>', source: { url: 'javascript:alert(1)', consulte: '2026-12-18' } })]).page('travail'))[0];
  assert.ok(!h.includes('<script>'));
  assert.ok(!h.includes('javascript:'));
});

test('sortie de génération : ligne de bilan des promesses 2022', () => {
  const { sortie } = generer([promesse(1), promesse(2, { relu: false })]);
  assert.match(sortie, /📜 Promesses 2022 : \d+ relues, 1 brouillons à relire, sur 10 thèmes\. 0 thème sans engagement saisi\./);
});

test('markdown du bilan : section « Promesses 2022 » avec les seules promesses relues', () => {
  const { bilanMd } = generer([promesse(1, { vote_lie: SCRUTIN_RETRAITES }), promesse(2, { relu: false })], { md: true });
  const md = bilanMd();
  assert.match(md, /## Promesses 2022\n\nParti sortant : Emmanuel Macron et la coalition Ensemble \(Renaissance, MoDem, Horizons\)\./);
  assert.match(md, /- Engagement de test numéro 1 sur le thème\.\n  État : Réalisé\. Constat factuel numéro 1/);
  assert.match(md, /  Preuve : Légifrance, loi de test, consultée le 2026-12-18\. https:\/\/www\.legifrance\.gouv\.fr\/jorf\/id\/TEST1/);
  assert.match(md, /  Vote lié : https:\/\/www\.assemblee-nationale\.fr\/dyn\/16\/scrutins\/1240/);
  assert.ok(!md.includes('Engagement de test numéro 2'));
  assert.ok(md.indexOf('## Promesses 2022') < md.indexOf('## Votes'));
});

test('markdown du bilan : pas de section sans promesse relue, phrase dédiée pour un tableau vide', () => {
  assert.ok(!generer([promesse(1, { relu: false })], { md: true }).bilanMd().includes('## Promesses 2022'));
  assert.match(generer([], { md: true }).bilanMd(), /## Promesses 2022\n[\s\S]*Aucun engagement relevé dans le programme 2022 sur ce thème\./);
});

test('méthode : parti sortant, source des promesses, définition de chaque état, gabarit à jour', () => {
  const m = generer(undefined).page('methode');
  const bilan = m.match(/<section class="deux sect" id="bilan">([\s\S]*?)<\/section>/)[1];
  const t = texte(bilan);
  assert.match(t, /Le parti sortant est la majorité présidentielle élue en 2022 : Emmanuel Macron et la coalition Ensemble \(Renaissance, MoDem, Horizons\)/);
  assert.match(t, /programme présidentiel « Avec vous »/);
  assert.match(t, /au moins une preuve officielle/);
  assert.match(t, /relu avant publication/);
  const defs = [...bilan.matchAll(/<dt><svg[^>]*>[\s\S]*?<\/svg>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map((x) => decoder(x[1]));
  assert.deepEqual(defs, ['Réalisé', 'Réalisé en partie', 'En cours', 'Non réalisé', 'Abandonné', "Pas assez d'éléments pour conclure"]);
  const gab = texte(m.match(/<section class="deux sect" id="gabarit">([\s\S]*?)<\/section>/)[1]);
  assert.match(gab, /Bilan du mandat : ce qui avait été promis en 2022 par la majorité sortante/);
});

test('style : pastilles neutres (ni vert ni rouge), cartes en une colonne et liens empilés sur téléphone, liens de 44 px', () => {
  const css = fs.readFileSync(path.join(SITE, 'src', 'style.css'), 'utf8');
  const etat = css.match(/\.pcarte \.etat\{[^}]*\}/)[0];
  assert.match(etat, /background:#EEF0F3/);
  assert.match(etat, /border:1\.5px solid #6B7788/);
  assert.match(etat, /color:#14202E/);
  assert.match(css, /\.pliens a\{[^}]*min-height:44px/);
  assert.match(css, /\.prom-liste\{[^}]*grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,260px\),1fr\)\)/);
  assert.match(css, /@container \(max-width:640px\)\{[^@]*\.prom-liste\{grid-template-columns:1fr\}/);
  assert.match(css, /\.vcarte:target,\.pcarte:target\{outline:3px solid var\(--accent\)/);
});

test('données réelles : les 10 thèmes ont 2 ou 3 promesses relues, avec source datée, affichées en production', () => {
  for (const slug of ['education', 'ecologie', 'pouvoir_achat', 'travail', 'sante', 'logement', 'securite', 'immigration', 'institutions', 'europe']) {
    const d = lire(path.join(SITE, 'data', 'themes', `${slug}.json`));
    assert.ok(Array.isArray(d.promesses) && d.promesses.length >= 2 && d.promesses.length <= 3, slug);
    d.promesses.forEach((p, k) => {
      assert.equal(p.relu, true, `${slug} promesse ${k + 1} : relu`);
      assert.match(p.source?.url || '', /^https:\/\//, `${slug} promesse ${k + 1} : URL du programme`);
      assert.match(p.source?.consulte || '', /^\d{4}-\d{2}-\d{2}$/, `${slug} promesse ${k + 1} : date de consultation`);
    });
  }
  const d = lire(path.join(SITE, 'data', 'themes', 'travail.json'));
  const prod = generer(d.promesses).page('travail');
  assert.equal(cartes(prod).length, d.promesses.length);
  assert.ok(!blocProm(prod).includes('À relire'));
});
