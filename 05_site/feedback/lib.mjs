// Assistant de tests utilisateurs : fonctions pures de l'API (tirage au sort, contrôles, récapitulatif).
// Aucune dépendance au serveur ni à la base : tout est testé dans tests/feedback.test.mjs.

export const SCENARIOS = [1, 2, 3];
export const STATUTS = { en_cours: 'en cours', terminee: 'terminée', abandonnee: 'abandonnée' };
export const TYPES_EVENEMENTS = ['page_view', 'click', 'source_click', 'tooltip_open', 'filter_change', 'search', 'scroll_depth', 'rage_click', 'task_success', 'task_done', 'task_giveup', 'quit', 'step'];
export const MAX_TEXTE = 2000;
export const MAX_LOT = 200;

// Générateur pseudo aléatoire à graine (mulberry32) : le même tirage se rejoue à partir de la graine enregistrée.
export function aleaGraine(graine) {
  let a = graine >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Combinaisons possibles pour un scénario, à partir de public/tests-utilisateurs.json.
// Scénario 1 : 1 thème et 1 candidat. Scénario 2 : 1 thème et 2 candidats différents. Scénario 3 : 1 thème avec un bilan.
export function combinaisons(donnees, scenario) {
  const out = [];
  // Scénario 3 : les thèmes qui affichent des promesses 2022 (ticket 120) ; s'il n'y en a aucun, tous les thèmes avec bilan.
  const avecPromesses = (donnees?.themes || []).some((t) => t.bilan && t.promesses > 0);
  for (const t of donnees?.themes || []) {
    const cands = (t.candidats || []).map((c) => c.id).sort();
    if (scenario === 1) for (const c of cands) out.push({ cle: `${t.slug}|${c}`, theme: t.slug, candidats: [c] });
    // Scénario 2 : seulement les thèmes qui ont au moins une mesure chiffrée à montrer (étape « étiquette »).
    if (scenario === 2 && (t.chiffrees || []).length) for (let i = 0; i < cands.length; i++) for (let j = i + 1; j < cands.length; j++) out.push({ cle: `${t.slug}|${cands[i]}+${cands[j]}`, theme: t.slug, candidats: [cands[i], cands[j]] });
    if (scenario === 3 && t.bilan && (!avecPromesses || t.promesses > 0)) out.push({ cle: t.slug, theme: t.slug, candidats: [] });
  }
  return out;
}

// Clé d'un tirage enregistré (l'ordre des candidats n'entre pas dans la clé).
export function cleTirage(scenario, theme, candidats) {
  if (scenario === 3) return theme;
  return `${theme}|${[...candidats].sort().join('+')}`;
}

// Tirage équilibré : au hasard parmi les combinaisons les moins jouées, sans redonner une combinaison
// déjà reçue par ce navigateur (sauf s'il les a toutes reçues). Scénario 2 : ordre des deux candidats tiré au hasard.
// compte : { cle: nombre de sessions }. deja : clés déjà reçues par le navigateur. Renvoie null si aucune combinaison.
export function tirer({ donnees, scenario, compte = {}, deja = [], graine }) {
  const toutes = combinaisons(donnees, scenario);
  if (!toutes.length) return null;
  const vues = new Set(deja);
  let possibles = toutes.filter((c) => !vues.has(c.cle));
  if (!possibles.length) possibles = toutes;
  const min = Math.min(...possibles.map((c) => compte[c.cle] || 0));
  const moinsJouees = possibles.filter((c) => (compte[c.cle] || 0) === min);
  const alea = aleaGraine(graine);
  const choix = moinsJouees[Math.floor(alea() * moinsJouees.length)];
  const candidats = [...choix.candidats];
  if (candidats.length === 2 && alea() < 0.5) candidats.reverse();
  return { cle: choix.cle, theme: choix.theme, candidats };
}

// Scénario proposé : le moins joué jusque là, parmi ceux que ce navigateur n'a pas encore joués.
export function scenarioPropose(compteParScenario = {}, joues = [], alea = Math.random) {
  let possibles = SCENARIOS.filter((s) => !joues.includes(s));
  if (!possibles.length) possibles = SCENARIOS;
  const min = Math.min(...possibles.map((s) => compteParScenario[s] || 0));
  const choix = possibles.filter((s) => (compteParScenario[s] || 0) === min);
  return choix[Math.floor(alea() * choix.length)];
}

// ---------- Contrôle des données reçues ----------
const texte = (v, max = MAX_TEXTE) => (v === undefined || v === null ? null : String(v).slice(0, max));
const entier = (v, min, max) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };

export function nettoyerContexte(b = {}) {
  const appareils = ['mobile', 'tablette', 'ordinateur'];
  return {
    device: appareils.includes(b.device) ? b.device : null,
    viewport: entier(b.viewport, 0, 10000),
    browser: texte(b.browser, 40),
    lang: texte(b.lang, 20),
  };
}

// Un événement : type connu, textes courts, meta en JSON de 2000 caractères au plus. Renvoie null si refusé.
export function nettoyerEvenement(e) {
  if (!e || !TYPES_EVENEMENTS.includes(e.type)) return null;
  let meta = null;
  if (e.meta && typeof e.meta === 'object') {
    meta = JSON.stringify(e.meta);
    if (meta.length > MAX_TEXTE) return null;
  }
  const ts = entier(e.ts, 0, 8.64e15);
  return { ts: ts ?? Date.now(), type: e.type, route: texte(e.route, 300), label: texte(e.label, 120), meta };
}

export function nettoyerReponse(b = {}) {
  const cle = typeof b.question_key === 'string' && /^[a-z0-9_]{1,40}$/.test(b.question_key) ? b.question_key : null;
  if (!cle) return null;
  const note = b.rating === undefined || b.rating === null || b.rating === '' ? null : entier(b.rating, 0, 10);
  return { question_key: cle, question_text: texte(b.question_text, 400), answer_text: texte(b.answer_text), rating: note };
}

// ---------- Récapitulatif automatique ----------
// Tâches de chaque scénario (même liste que le panneau du site).
export const TACHES = { 1: ['T1', 'T2'], 2: ['T1', 'T2'], 3: ['T1', 'T2', 'T3'] };
const meta = (e) => { try { return e.meta ? JSON.parse(e.meta) : {}; } catch { return {}; } };

// Résumé d'une session, sans aucune reformulation des réponses : seulement des comptes tirés des événements.
// Une session sans activité depuis 2 heures, restée « en cours », est comptée comme abandonnée (onglet fermé).
export const INACTIVITE_MS = 2 * 3600 * 1000;
export function resumer(session, evenements = [], reponses = [], maintenant = Date.now()) {
  const ev = [...evenements].sort((a, b) => a.ts - b.ts);
  const pages = ev.filter((e) => e.type === 'page_view').map((e) => e.route);
  let retours = 0;
  for (let i = 2; i < pages.length; i++) if (pages[i] === pages[i - 2] && pages[i] !== pages[i - 1]) retours++;
  const taches = {};
  for (const t of TACHES[session.scenario] || []) {
    const auto = ev.some((e) => e.type === 'task_success' && meta(e).task === t);
    const declare = ev.filter((e) => (e.type === 'task_done' || e.type === 'task_giveup') && meta(e).task === t).pop();
    let etat = 'non jouée';
    // La réussite est détectée sur le site (le testeur est félicité) ; « Je n'y arrive pas » met fin au scénario.
    if (auto) etat = 'réussie';
    else if (declare?.type === 'task_giveup') etat = 'abandonnée';
    else if (declare?.type === 'task_done') etat = 'déclarée trouvée, non détectée';
    taches[t] = etat;
  }
  const debut = session.consent_at || session.created_at;
  const fin = session.completed_at || (ev.length ? ev[ev.length - 1].ts : debut);
  const ferme = session.status === 'en_cours' && maintenant - fin > INACTIVITE_MS;
  const statut = ferme ? 'abandonnee' : session.status;
  return {
    id: session.id,
    scenario: session.scenario,
    statut: ferme ? 'abandonnée (onglet fermé)' : (STATUTS[statut] || statut),
    etape_abandon: session.abandoned_step || null,
    tirage: { theme: session.draw_theme, candidats: safeJson(session.draw_candidates, []) },
    appareil: session.device, largeur: session.viewport, navigateur: session.browser, langue: session.lang,
    duree_s: Math.max(0, Math.round((fin - debut) / 1000)),
    pages_vues: pages,
    nb_pages: pages.length,
    nb_clics: ev.filter((e) => e.type === 'click' || e.type === 'source_click').length,
    nb_sources: ev.filter((e) => e.type === 'source_click').length,
    nb_infobulles: ev.filter((e) => e.type === 'tooltip_open').length,
    taches,
    nb_taches_reussies: Object.values(taches).filter((x) => x.startsWith('réussie')).length,
    nb_taches: Object.keys(taches).length,
    friction: {
      clics_repetes: ev.filter((e) => e.type === 'rage_click').length,
      retours_arriere: retours,
      abandon: statut === 'abandonnee',
    },
    note_facilite: reponses.find((r) => /_q1$/.test(r.question_key))?.rating ?? null,
    nps: session.nps ?? null,
    un_mot: session.one_word ?? null,
    nb_reponses: reponses.length,
  };
}

function safeJson(s, defaut) { try { return s ? JSON.parse(s) : defaut; } catch { return defaut; } }
