// Ticket 123 : un guillemet « ou » ne doit jamais rester seul en bout de ligne.
// Une espace insécable (U+00A0) suit chaque « et précède chaque », dans le contenu des pages.
// Lancer depuis 05_site : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { copierSite, generer } from './outils.mjs';

const tmp = copierSite();
const pages = generer(tmp);
fs.rmSync(tmp, { recursive: true, force: true });

// Contenu visible de la page : du <body> à la fin, sans les scripts.
const corps = (html) => html.slice(html.indexOf('<body')).replace(/<script[\s\S]*?<\/script>/g, '');
const section = (html, id) => {
  const m = html.match(new RegExp(`<section[^>]*id="${id}"[^>]*>([\\s\\S]*?)</section>`));
  assert.ok(m, `section #${id} absente`);
  return m[1];
};

test('méthode, bilan du mandat et votes : espace insécable après « et avant »', () => {
  const s = section(pages['methode.html'], 'bilan');
  assert.ok(s.includes('«\u00a0Pas assez d'), 'le guillemet ouvrant doit rester collé à « Pas assez d\'éléments pour conclure »');
  assert.ok(s.includes('«\u00a0Non représenté\u00a0»'), 'les guillemets doivent rester collés à « Non représenté »');
  assert.ok(!/« /.test(s) && !/ »/.test(s), 'aucun guillemet suivi ou précédé d\'une espace sécable');
});

test('aucune page ne contient de guillemet avec une espace sécable', () => {
  for (const [f, html] of Object.entries(pages)) {
    const c = corps(html);
    assert.ok(!/«[ \t\n]/.test(c), `${f} : « suivi d'une espace sécable`);
    assert.ok(!/[ \t\n]»/.test(c), `${f} : » précédé d'une espace sécable`);
  }
});
