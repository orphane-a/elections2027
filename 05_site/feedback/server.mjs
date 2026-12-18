// Assistant de tests utilisateurs : petite API qui reçoit les sessions de test et les range dans SQLite.
// Aucune dépendance : Node 22.13 ou plus (modules node:http et node:sqlite).
// Lancement : node feedback/server.mjs
// Variables d'environnement :
//   ADMIN_TOKEN  jeton secret des routes admin (jamais dans le code du site). Sans lui, l'admin est fermée.
//   DB           fichier SQLite (défaut : ./donnees/retours.sqlite)
//   SITE_JSON    listes du tirage, écrites par build.mjs (défaut : ../public/tests-utilisateurs.json)
//   PORT         port d'écoute (défaut : 8080)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { SCENARIOS, MAX_LOT, tirer, cleTirage, scenarioPropose, nettoyerContexte, nettoyerEvenement, nettoyerReponse, resumer, combinaisons } from './lib.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const DB = process.env.DB || path.join(ICI, 'donnees', 'retours.sqlite');
const SITE_JSON = process.env.SITE_JSON || path.join(ICI, '..', 'public', 'tests-utilisateurs.json');
const PORT = +process.env.PORT || 8080;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const CONSERVATION_JOURS = 365; // 12 mois, annoncés sur la page d'information
const MAX_CORPS = 64 * 1024;

// ---------- Base ----------
fs.mkdirSync(path.dirname(DB), { recursive: true });
const db = new DatabaseSync(DB);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, completed_at INTEGER, status TEXT NOT NULL DEFAULT 'en_cours',
  abandoned_step TEXT, scenario INTEGER, draw_theme TEXT, draw_candidates TEXT, draw_seed INTEGER, draw_key TEXT,
  redraw_used INTEGER NOT NULL DEFAULT 0, device TEXT, viewport INTEGER, browser TEXT, lang TEXT,
  consent_at INTEGER NOT NULL, nps INTEGER, one_word TEXT
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL, type TEXT NOT NULL, route TEXT, label TEXT, meta TEXT
);
CREATE TABLE IF NOT EXISTS answers (
  id INTEGER PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  question_key TEXT NOT NULL, question_text TEXT, answer_text TEXT, rating INTEGER, ts INTEGER NOT NULL,
  UNIQUE (session_id, question_key)
);
CREATE INDEX IF NOT EXISTS events_session ON events(session_id);
CREATE INDEX IF NOT EXISTS answers_session ON answers(session_id);
`);

const q = {
  creer: db.prepare('INSERT INTO sessions (id, created_at, consent_at, device, viewport, browser, lang) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  session: db.prepare('SELECT * FROM sessions WHERE id = ?'),
  sessions: db.prepare('SELECT * FROM sessions ORDER BY created_at DESC'),
  parScenario: db.prepare('SELECT scenario, COUNT(*) AS n FROM sessions WHERE scenario IS NOT NULL GROUP BY scenario'),
  parTirage: db.prepare('SELECT draw_key, COUNT(*) AS n FROM sessions WHERE scenario = ? AND draw_key IS NOT NULL GROUP BY draw_key'),
  tirage: db.prepare('UPDATE sessions SET scenario = ?, draw_theme = ?, draw_candidates = ?, draw_seed = ?, draw_key = ?, redraw_used = ? WHERE id = ?'),
  evenement: db.prepare('INSERT INTO events (session_id, ts, type, route, label, meta) VALUES (?, ?, ?, ?, ?, ?)'),
  evenements: db.prepare('SELECT * FROM events WHERE session_id = ? ORDER BY ts, id'),
  reponse: db.prepare(`INSERT INTO answers (session_id, question_key, question_text, answer_text, rating, ts) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (session_id, question_key) DO UPDATE SET question_text = excluded.question_text, answer_text = excluded.answer_text, rating = excluded.rating, ts = excluded.ts`),
  reponses: db.prepare('SELECT * FROM answers WHERE session_id = ? ORDER BY ts, id'),
  nps: db.prepare('UPDATE sessions SET nps = ? WHERE id = ?'),
  unMot: db.prepare('UPDATE sessions SET one_word = ? WHERE id = ?'),
  terminer: db.prepare("UPDATE sessions SET status = 'terminee', completed_at = ? WHERE id = ? AND status = 'en_cours'"),
  abandonner: db.prepare("UPDATE sessions SET status = 'abandonnee', abandoned_step = ?, completed_at = ? WHERE id = ? AND status = 'en_cours'"),
  supprimer: db.prepare('DELETE FROM sessions WHERE id = ?'),
  purger: db.prepare('DELETE FROM sessions WHERE created_at < ?'),
};
const purger = () => q.purger.run(Date.now() - CONSERVATION_JOURS * 864e5);
purger();
setInterval(purger, 864e5).unref();

// ---------- Listes du tirage (relues quand le site est republié) ----------
let cache = { mtime: 0, donnees: null };
function donneesTirage() {
  try {
    const st = fs.statSync(SITE_JSON);
    if (st.mtimeMs !== cache.mtime) cache = { mtime: st.mtimeMs, donnees: JSON.parse(fs.readFileSync(SITE_JSON, 'utf8')) };
  } catch { cache = { mtime: 0, donnees: null }; }
  return cache.donnees;
}

// ---------- Limite de débit par adresse IP (adresse jamais stockée : empreinte en mémoire, sel tiré au démarrage) ----------
const SEL = crypto.randomBytes(16);
const compteurs = new Map();
function limite(req, nom, max) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress || '';
  const cle = nom + crypto.createHmac('sha256', SEL).update(ip).digest('base64url');
  const minute = Math.floor(Date.now() / 60000);
  const c = compteurs.get(cle);
  if (!c || c.minute !== minute) { compteurs.set(cle, { minute, n: 1 }); return true; }
  return ++c.n <= max;
}
setInterval(() => { const m = Math.floor(Date.now() / 60000); for (const [k, v] of compteurs) if (v.minute < m) compteurs.delete(k); }, 60000).unref();

// ---------- Utilitaires HTTP ----------
const ENTETES = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' };
function envoyer(res, code, corps, type = 'application/json; charset=utf-8', extra = {}) {
  const data = typeof corps === 'string' || Buffer.isBuffer(corps) ? corps : JSON.stringify(corps);
  res.writeHead(code, { ...ENTETES, 'Content-Type': type, ...extra });
  res.end(data);
}
const erreur = (res, code, message) => envoyer(res, code, { erreur: message });
function lireCorps(req) {
  return new Promise((ok, ko) => {
    let n = 0; const morceaux = [];
    // Trop gros : la suite est lue sans être gardée, puis la requête est refusée (code 413).
    req.on('data', (m) => { n += m.length; if (n <= MAX_CORPS) morceaux.push(m); });
    req.on('end', () => { if (n > MAX_CORPS) return ko(Object.assign(new Error('trop gros'), { code: 413 })); try { ok(morceaux.length ? JSON.parse(Buffer.concat(morceaux).toString('utf8')) : {}); } catch { ko(Object.assign(new Error('JSON illisible'), { code: 400 })); } });
    req.on('error', ko);
  });
}
function estAdmin(req) {
  if (!ADMIN_TOKEN) return false;
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) return false;
  const a = Buffer.from(m[1]); const b = Buffer.from(ADMIN_TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const idValide = (id) => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id);
const enCours = (id) => { const s = idValide(id) && q.session.get(id); return s && s.status === 'en_cours' ? s : null; };
const nomTheme = (d, slug) => d?.themes?.find((t) => t.slug === slug);

function detail(s) {
  const ev = q.evenements.all(s.id);
  const rep = q.reponses.all(s.id);
  return { resume: resumer(s, ev, rep), session: s, evenements: ev, reponses: rep };
}

// ---------- Routes ----------
async function router(req, res) {
  const u = new URL(req.url, 'http://local');
  const p = u.pathname.replace(/\/+$/, '') || '/';
  const m = req.method;

  if (p === '/api/feedback/sante') return envoyer(res, 200, { ok: true });

  // Page admin : coquille sans données, les données demandent le jeton.
  if (m === 'GET' && (p === '/admin/retours' || p === '/admin/retours/admin.js')) {
    const fichier = p.endsWith('.js') ? 'admin.js' : 'admin.html';
    return envoyer(res, 200, fs.readFileSync(path.join(ICI, fichier)), fichier.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8', {
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
    });
  }

  // Création d'une session : seulement après le clic sur « Oui, je veux bien aider ».
  if (m === 'POST' && p === '/api/feedback/sessions') {
    if (!limite(req, 's', 20)) return erreur(res, 429, 'Trop de demandes');
    const b = await lireCorps(req);
    const c = nettoyerContexte(b);
    const id = crypto.randomUUID();
    const maintenant = Date.now();
    q.creer.run(id, maintenant, maintenant, c.device, c.viewport, c.browser, c.lang);
    const compte = Object.fromEntries(q.parScenario.all().map((r) => [r.scenario, r.n]));
    const joues = Array.isArray(b.joues) ? b.joues.map(Number) : [];
    return envoyer(res, 201, { id, propose: scenarioPropose(compte, joues) });
  }

  let r = /^\/api\/feedback\/sessions\/([^/]+)\/(draw|complete|quit)$/.exec(p);
  if (m === 'POST' && r) {
    if (!limite(req, 'a', 120)) return erreur(res, 429, 'Trop de demandes');
    const s = enCours(r[1]);
    if (!s) return erreur(res, 404, 'Session inconnue ou close');
    const b = await lireCorps(req);
    if (r[2] === 'draw') {
      const scenario = Number(b.scenario);
      if (!SCENARIOS.includes(scenario)) return erreur(res, 400, 'Scénario inconnu');
      const autre = b.autre === true;
      // « Tirer un autre sujet » : une seule fois par scénario.
      if (autre && (s.redraw_used || s.scenario !== scenario)) return erreur(res, 409, 'Nouveau tirage déjà utilisé');
      const d = donneesTirage();
      const compte = Object.fromEntries(q.parTirage.all(scenario).map((x) => [x.draw_key, x.n]));
      const deja = (Array.isArray(b.deja) ? b.deja : []).filter((x) => typeof x === 'string').slice(0, 500);
      if (autre && s.draw_key) deja.push(s.draw_key);
      const graine = crypto.randomInt(0, 2 ** 32);
      const t = tirer({ donnees: d, scenario, compte, deja, graine });
      if (!t) return erreur(res, 503, 'Aucun sujet disponible pour ce scénario');
      const redraw = autre ? 1 : 0;
      q.tirage.run(scenario, t.theme, JSON.stringify(t.candidats), graine, cleTirage(scenario, t.theme, t.candidats), redraw, s.id);
      q.evenement.run(s.id, Date.now(), 'step', null, autre ? 'nouveau_tirage' : 'tirage', JSON.stringify({ scenario, theme: t.theme, candidats: t.candidats, graine }));
      const th = nomTheme(d, t.theme);
      return envoyer(res, 200, {
        scenario, cle: t.cle, theme: t.theme, theme_nom: th?.nom || t.theme, bilan_maj: th?.bilan_maj || null, redraw_used: !!redraw,
        candidats: t.candidats.map((id) => ({ id, nom: th?.candidats.find((c) => c.id === id)?.nom || id })),
        chiffrees: scenario === 2 ? (th?.chiffrees || []).slice(0, 200) : undefined,
        promesses: scenario === 3 ? th?.promesses || 0 : undefined,
        // « Tirer un autre sujet » n'a de sens que s'il existe un autre sujet pour ce scénario.
        autre_possible: combinaisons(d, scenario).length > 1,
      });
    }
    if (r[2] === 'complete') { q.terminer.run(Date.now(), s.id); return envoyer(res, 200, { ok: true }); }
    if (r[2] === 'quit') {
      const etape = typeof b.step === 'string' ? b.step.slice(0, 40) : null;
      q.evenement.run(s.id, Date.now(), 'quit', null, etape, null);
      q.abandonner.run(etape, Date.now(), s.id);
      return envoyer(res, 200, { ok: true });
    }
  }

  if (m === 'POST' && p === '/api/feedback/events') {
    if (!limite(req, 'e', 60)) return erreur(res, 429, 'Trop de demandes');
    const b = await lireCorps(req);
    const s = enCours(b.session_id);
    if (!s) return erreur(res, 404, 'Session inconnue ou close');
    const lot = (Array.isArray(b.events) ? b.events : []).slice(0, MAX_LOT).map(nettoyerEvenement).filter(Boolean);
    db.exec('BEGIN');
    try { for (const e of lot) q.evenement.run(s.id, e.ts, e.type, e.route, e.label, e.meta); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    return envoyer(res, 200, { recus: lot.length });
  }

  if (m === 'POST' && p === '/api/feedback/answers') {
    if (!limite(req, 'r', 60)) return erreur(res, 429, 'Trop de demandes');
    const b = await lireCorps(req);
    const s = enCours(b.session_id);
    if (!s) return erreur(res, 404, 'Session inconnue ou close');
    const a = nettoyerReponse(b);
    if (!a) return erreur(res, 400, 'Réponse illisible');
    q.reponse.run(s.id, a.question_key, a.question_text, a.answer_text, a.rating, Date.now());
    if (a.question_key === 'final_nps') q.nps.run(a.rating, s.id);
    if (a.question_key === 'final_mot') q.unMot.run(a.answer_text ? a.answer_text.slice(0, 60) : null, s.id);
    return envoyer(res, 200, { ok: true });
  }

  // « Quitter et supprimer mes réponses » : réservé au testeur, qui seul connaît l'identifiant aléatoire de sa session.
  r = /^\/api\/feedback\/sessions\/([^/]+)$/.exec(p);
  if (m === 'DELETE' && r) {
    if (!limite(req, 'd', 20)) return erreur(res, 429, 'Trop de demandes');
    if (!idValide(r[1])) return erreur(res, 404, 'Session inconnue');
    q.supprimer.run(r[1]);
    return envoyer(res, 200, { supprimee: true });
  }

  // ---------- Admin (jeton secret) ----------
  if (m === 'GET' && (p === '/api/feedback/sessions' || p === '/api/feedback/export.json' || r)) {
    if (!ADMIN_TOKEN) return erreur(res, 503, 'Admin fermée : ADMIN_TOKEN manque');
    if (!estAdmin(req)) return erreur(res, 401, 'Jeton manquant ou faux');
    if (p === '/api/feedback/sessions') return envoyer(res, 200, { sessions: q.sessions.all().map((s) => resumer(s, q.evenements.all(s.id), q.reponses.all(s.id))) });
    if (p === '/api/feedback/export.json') {
      const tout = { exporte_le: new Date().toISOString(), sessions: q.sessions.all().map(detail) };
      return envoyer(res, 200, JSON.stringify(tout, null, 2), 'application/json; charset=utf-8', { 'Content-Disposition': `attachment; filename="export-retours-${tout.exporte_le.slice(0, 10)}.json"` });
    }
    const s = idValide(r[1]) && q.session.get(r[1]);
    if (!s) return erreur(res, 404, 'Session inconnue');
    return envoyer(res, 200, detail(s));
  }

  return erreur(res, 404, 'Adresse inconnue');
}

const serveur = http.createServer((req, res) => {
  router(req, res).catch((e) => {
    if (e.code === 413 || e.code === 400) return erreur(res, e.code, e.message);
    console.error(e);
    if (!res.headersSent) erreur(res, 500, 'Erreur du serveur');
  });
});
serveur.listen(PORT, () => console.log(`API retours testeurs sur le port ${PORT} (base ${DB})${ADMIN_TOKEN ? '' : ' : ADMIN_TOKEN manque, admin fermée'}`));
const arreter = () => serveur.close(() => { db.close(); process.exit(0); });
process.on('SIGTERM', arreter);
process.on('SIGINT', arreter);
