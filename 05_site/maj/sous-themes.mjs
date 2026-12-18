#!/usr/bin/env node
// Contrôle des sous thèmes (ticket 110) : nombre de mesures par thème et par sous thème, et mesures mal rangées.
// Usage (depuis 05_site) : node maj/sous-themes.mjs
// Code de sortie 1 si une mesure a un sous thème vide ou hors liste, ou si un thème n'a pas 2 à 4 sous thèmes.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireSousThemes, compterSousThemes, problemesSousThemes } from './lib.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { themes, mesures } = lireSousThemes(SITE);
const compte = compterSousThemes(themes, mesures);
for (const [slug, c] of Object.entries(compte)) {
  const total = Object.values(c).reduce((a, b) => a + b, 0);
  console.log(`${slug} (${total}) : ${Object.entries(c).map(([s, n]) => `${s} ${n}`).join(', ')}`);
}
const pb = problemesSousThemes(themes, mesures);
if (pb.length) { console.log('⚠️  À corriger :\n - ' + pb.join('\n - ')); process.exit(1); }
console.log('✅ Toutes les mesures sont rangées dans la liste de leur thème.');
