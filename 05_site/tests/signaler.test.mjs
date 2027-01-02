// Tests de la page « Signaler une erreur » (ticket 132) : l'adresse de contact est affichée et cliquable.
// Lancer depuis 05_site : npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SITE, copierSite, generer } from './outils.mjs';

const MAIL = 'contact@demandez-le-programme.fr';
const texte = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const pages = {};
let tmp;

before(() => {
  tmp = copierSite();
  pages['page générée'] = generer(tmp)['signaler.html'];
  pages['page versionnée dans public/'] = fs.readFileSync(path.join(SITE, 'public', 'signaler.html'), 'utf8');
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('la section « Comment nous écrire » affiche l’adresse de contact, avec un lien qui ouvre un message', () => {
  for (const [nom, html] of Object.entries(pages)) {
    const section = html.match(/<section[^>]*id="comment"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(section, `${nom} : section #comment absente`);
    const lien = section.match(/<a [^>]*href="mailto:([^"]*)"[^>]*>([^<]*)<\/a>/);
    assert.ok(lien, `${nom} : lien mailto absent`);
    assert.equal(lien[1], MAIL, nom);
    assert.equal(lien[2], MAIL, `${nom} : l’adresse doit être lisible et copiable`);
  }
});

test('la page de signalement ne contient plus de note de travail entre crochets', () => {
  for (const [nom, html] of Object.entries(pages)) {
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    assert.doesNotMatch(texte(main), /\[[^\]]*\]/, nom);
  }
});
