// Assistant de tests utilisateurs (version bêta) : popin d'invitation, panneau guide en 3 scénarios,
// suivi du parcours pendant la session de test, questions d'entretien.
// Spécification : docs/tests-utilisateurs/SPEC.md. Rien n'est envoyé au serveur avant le clic sur « Oui, je veux bien aider ».
// Aucun cookie : choix mémorisés dans le navigateur (localStorage, sessionStorage). Jamais le contenu des champs du site.
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var API = '/api/feedback';
  var LS = { refus: 'tu-refus', joues: 'tu-joues', tirages: 'tu-tirages', finales: 'tu-finales' };
  var SS = { etat: 'tu-etat', file: 'tu-file', plusTard: 'tu-plus-tard', quitte: 'tu-quitte', fini: 'tu-fini' };
  var MAX = 2000;

  // ---------- Stockage local (indisponible : le test reste possible, sans mémoire entre les pages) ----------
  var memoire = {};
  function lire(store, cle, defaut) {
    try { var v = window[store].getItem(cle); return v === null ? defaut : JSON.parse(v); } catch (e) { return cle in memoire ? memoire[cle] : defaut; }
  }
  function ecrire(store, cle, v) {
    try { if (v === null) window[store].removeItem(cle); else window[store].setItem(cle, JSON.stringify(v)); } catch (e) { memoire[cle] = v; }
  }

  // ---------- Contenu des scénarios (textes de la spécification) ----------
  var SCENARIOS = {
    1: {
      titre: 'Je cherche un candidat sur un thème', minutes: 4,
      consigne: function (t) { return 'Imaginez que vous voulez savoir ce que propose ' + t.c[0] + ' sur le thème ' + t.t + '. Retrouvez sa proposition principale sur ce sujet, puis vérifiez d\'où vient l\'information.'; },
      taches: [
        { id: 'T1', texte: function (t) { return 'Trouvez la proposition principale de ' + t.c[0] + ' sur le thème ' + t.t + ' : cliquez sur une des mesures phares de ' + t.c[0] + ' pour l\'ouvrir.'; } },
        { id: 'T2', texte: function () { return 'Ouvrez la source de cette mesure.'; } },
      ],
      questions: [
        'Sur une échelle de 1 (très difficile) à 5 (très facile), comment était cette recherche ?',
        'Qu\'avez vous cherché en premier en arrivant, et pourquoi ?',
        'Y a t il eu un moment où vous avez hésité ou ne saviez pas où cliquer ? Racontez.',
        'Racontez moi la dernière fois que vous avez cherché à comprendre un programme politique : où, comment, et qu\'est ce qui était frustrant ?',
        'Qu\'est ce qui vous ferait faire confiance à une information sur un programme ?',
        'Quelle information vous a manqué pour bien comprendre une mesure ?',
      ],
    },
    2: {
      titre: 'Je compare deux candidats', minutes: 4,
      consigne: function (t) { return 'Un proche pense que ' + t.c[0] + ' et ' + t.c[1] + ' proposent à peu près la même chose sur le thème ' + t.t + '. Comparez leurs propositions, puis découvrez l\'étiquette d\'une mesure chiffrée.'; },
      taches: [
        { id: 'T1', texte: function (t) { return 'Affichez les propositions de ' + t.c[0] + ' et de ' + t.c[1] + ' sur le thème ' + t.t + ' : cliquez sur une des mesures phares de chacun.'; } },
        // La mesure chiffrée est choisie automatiquement au début de l'étape (voir choisirCible) : une mesure pas encore ouverte.
        { id: 'T2', cible: true, texte: function (t) {
          if (!t.m) return 'Ouvrez la mesure chiffrée que nous vous indiquerons et lisez son étiquette.';
          return 'Sur la page ' + t.t + ', ouvrez cette mesure chiffrée ' + de(t.m.nom) + ' : « ' + court(t.m.texte).replace(/[.\s]+$/, '') + ' ». Lisez l\'étiquette affichée dessous : on vous demandera ensuite ce qu\'elle veut dire.';
        } },
      ],
      questions: [
        'Sur une échelle de 1 (très difficile) à 5 (très facile), comment était cette comparaison ?',
        'Avec vos mots, que signifie l\'étiquette que vous avez vue sous la mesure ?',
        'Cette étiquette vous a t elle semblé neutre, trop sévère ou trop indulgente ? Pourquoi ?',
        'Comment comparez vous habituellement deux candidats aujourd\'hui ?',
        'Qu\'auriez vous aimé avoir pour comparer plus vite (un tableau, un résumé, un filtre) ?',
        'Avez vous cherché un candidat ou un thème sans le trouver ?',
      ],
    },
    // Scénario 3 : les promesses 2022 du parti sortant (ticket 120) quand le thème en affiche (t.p),
    // sinon le bilan du mandat seul (textes d'origine).
    3: {
      titre: 'Je vérifie un engagement du mandat', minutes: 4,
      consigne: function (t) {
        return t.p
          ? 'Un ami vous dit que le dernier mandat a bien tenu ses engagements sur le thème ' + t.t + '. Retrouvez ce qui avait été promis en 2022, puis vérifiez avec une preuve si un de ces engagements a été tenu.'
          : 'Un ami vous dit que le dernier mandat a bien tenu ses engagements sur le thème ' + t.t + '. Retrouvez ce que dit le bilan du mandat sur ce thème, puis trouvez la source qui confirme ou contredit votre ami.';
      },
      taches: [
        { id: 'T1', texte: function (t) { return t.p ? 'Trouvez ce qui avait été promis en 2022 sur le thème ' + t.t + ', dans le bilan du mandat.' : 'Trouvez ce que dit le bilan du mandat sur le thème ' + t.t + '.'; } },
        { id: 'T2', texte: function (t) { return t.p ? 'Choisissez un engagement et ouvrez la preuve qui montre s\'il a été tenu.' : 'Ouvrez la source qui confirme ou contredit votre ami.'; } },
        { id: 'T3', texte: function () { return 'Repérez la date de mise à jour du bilan et notez la ici.'; }, champ: { cle: 's3_t3_date', label: 'Date de mise à jour', long: false } },
      ],
      questions: [
        'Sur une échelle de 1 (très difficile) à 5 (très facile), comment était cette vérification ?',
        'Où avez vous cherché ce qui avait été promis en premier, et était ce là où vous l\'attendiez ?',
        'Les mots utilisés pour dire si un engagement est tenu (Réalisé, Réalisé en partie, Non réalisé…) vous paraissent ils clairs et neutres ? Pourquoi ?',
        'Les preuves affichées suffisent elles à vous convaincre ? Qu\'est ce qui manque ?',
        'Comment savez vous que les informations sont à jour ?',
        'Qu\'est ce qui vous ferait partager, ou non, ce site autour de vous ?',
      ],
    },
  };
  var FINALES = [
    { cle: 'final_mot', texte: 'Un mot pour décrire ce site.', type: 'mot' },
    { cle: 'final_usage', texte: 'Avec vos mots, à quoi sert ce site ?', type: 'texte' },
    { cle: 'final_nps', texte: 'De 0 à 10, recommanderiez vous ce site à un proche ?', type: 'nps' },
    { cle: 'final_baguette', texte: 'Si vous aviez une baguette magique, que changeriez vous en premier ?', type: 'texte' },
  ];

  // ---------- État de la session de test (onglet en cours) ----------
  // Gardé dans localStorage (et non plus par onglet) : le panneau suit le testeur même si une page s'ouvre
  // dans un nouvel onglet. Un test sans activité depuis 2 heures est oublié.
  var OUBLI_MS = 2 * 60 * 60 * 1000;
  var etat = (function () {
    var e = lire('localStorage', SS.etat, null) || lire('sessionStorage', SS.etat, null);
    if (e && e.maj && Date.now() - e.maj > OUBLI_MS) { ecrire('localStorage', SS.etat, null); return null; }
    return e;
  })();
  ecrire('sessionStorage', SS.etat, null);
  function sauver() {
    if (etat) etat.maj = Date.now();
    ecrire('localStorage', SS.etat, etat);
  }
  var noms = function () { return { t: etat.tirage.theme_nom, c: etat.tirage.candidats.map(function (c) { return c.nom; }), m: etat.cible || null, p: (etat.tirage.promesses || 0) > 0 }; };
  function de(nom) { return /^[aeiouyéèêàâîôû]/i.test(nom) ? 'd\'' + nom : 'de ' + nom; }
  function court(t) { t = String(t || ''); return t.length > 110 ? t.slice(0, 107).replace(/\s+\S*$/, '') + '…' : t; }
  // Scénario 2 : choisit la mesure chiffrée à ouvrir, parmi celles que le testeur n'a pas encore ouvertes,
  // de préférence chez un des deux candidats tirés.
  function choisirCible() {
    var liste = (etat.tirage && etat.tirage.chiffrees) || [];
    if (!liste.length) { etat.cible = null; return; }
    var ouvertes = etat.ouvertes || [], cands = etat.tirage.candidats.map(function (c) { return c.id; });
    var neuves = liste.filter(function (m) { return ouvertes.indexOf(m.mesure) < 0; });
    var parmi = neuves.filter(function (m) { return cands.indexOf(m.candidat) > -1; });
    if (!parmi.length) parmi = neuves.length ? neuves : liste;
    etat.cible = parmi[Math.floor(Math.random() * parmi.length)];
    noter('step', 'cible_etiquette', { mesure: etat.cible.mesure });
    sauver();
  }
  // Met en valeur la mesure à ouvrir sur la page du thème ; avec defiler, la fait venir à l'écran.
  function marquerCible(defiler, immediat) {
    if (!etat || !etat.cible || slugPage() !== etat.tirage.theme) return false;
    var btn = document.querySelector('.mbtn[aria-controls="' + etat.cible.mesure + '"]');
    if (!btn) return false;
    var li = btn.closest('.mes') || btn;
    document.querySelectorAll('.tu-cible').forEach(function (x) { if (x !== li) x.classList.remove('tu-cible'); });
    li.classList.add('tu-cible');
    if (defiler) li.scrollIntoView({ block: 'center', behavior: immediat || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'instant' : 'smooth' });
    return true;
  }
  var suiviActif = function () { return !!(etat && etat.id && etat.etape !== 'merci' && etat.etape !== 'erreur'); };

  // ---------- Petits utilitaires d'interface ----------
  function el(tag, attrs, enfants) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (t) { e.addEventListener(t, attrs.on[t]); });
      else if (attrs[k] !== false && attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (enfants || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function bouton(texte, cls, action, extra) {
    var a = { type: 'button', class: cls, text: texte, on: { click: action } };
    Object.keys(extra || {}).forEach(function (k) { a[k] = extra[k]; });
    return el('button', a);
  }
  var focusables = 'a[href],button:not([disabled]),textarea,input,[tabindex]:not([tabindex="-1"])';
  // Fenêtre modale : focus gardé à l'intérieur, Échap géré par l'appelant.
  function pieger(boite) {
    boite.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = Array.prototype.slice.call(boite.querySelectorAll(focusables)).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }

  // ---------- Contexte de l'appareil (ni adresse IP, ni identité) ----------
  function contexte() {
    var w = window.innerWidth || document.documentElement.clientWidth || 0;
    var ua = navigator.userAgent || '';
    var nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Autre';
    return { device: w < 640 ? 'mobile' : w < 1024 ? 'tablette' : 'ordinateur', viewport: w, browser: nav, lang: (navigator.language || '').slice(0, 20) };
  }

  // ---------- Échanges avec le serveur ----------
  function appel(methode, chemin, corps) {
    return fetch(API + chemin, {
      method: methode, keepalive: true, credentials: 'omit',
      headers: corps ? { 'Content-Type': 'application/json' } : {},
      body: corps ? JSON.stringify(corps) : undefined,
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  // File des événements : gardée dans l'onglet, envoyée par lots toutes les 5 secondes et à la fermeture de la page.
  function route() { return (location.pathname || '/').slice(0, 300); }
  function noter(type, label, meta) {
    if (!suiviActif()) return;
    var f = lire('sessionStorage', SS.file, []);
    f.push({ ts: Date.now(), type: type, route: route(), label: label ? String(label).slice(0, 120) : null, meta: meta || null });
    if (f.length > 400) f = f.slice(-400);
    ecrire('sessionStorage', SS.file, f);
  }
  function vider(fermeture) {
    var f = lire('sessionStorage', SS.file, []);
    if (!f.length || !etat || !etat.id) return Promise.resolve();
    ecrire('sessionStorage', SS.file, []);
    var corps = JSON.stringify({ session_id: etat.id, events: f.slice(0, 200) });
    if (fermeture && navigator.sendBeacon) {
      try { if (navigator.sendBeacon(API + '/events', new Blob([corps], { type: 'text/plain' }))) return Promise.resolve(); } catch (e) { /* envoi classique ci-dessous */ }
    }
    return fetch(API + '/events', { method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: corps }).catch(function () { /* perdu : le test continue */ });
  }
  function repondre(cle, question, texte, note) {
    if (!etat || !etat.id) return Promise.resolve();
    return appel('POST', '/answers', { session_id: etat.id, question_key: cle, question_text: question, answer_text: texte || null, rating: note === undefined ? null : note }).catch(function () { /* réponse perdue : le test continue */ });
  }

  // ---------- Éléments de la page ----------
  var popin = null, panneau = null, boutonAide = null, confirmation = null, annonce = null;
  function monter() {
    annonce = el('p', { class: 'tu-sr', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(annonce);
  }
  function dire(t) { if (annonce) { annonce.textContent = ''; setTimeout(function () { annonce.textContent = t; }, 50); } }

  // Petit bouton « Aider à améliorer » en bas à droite
  function afficherBoutonAide(oui) {
    if (oui && !boutonAide) {
      boutonAide = bouton('Aider à améliorer', 'tu-aide', function () { afficherBoutonAide(false); ouvrirPopin(); });
      document.body.appendChild(boutonAide);
    }
    if (!oui && boutonAide) { boutonAide.remove(); boutonAide = null; }
  }

  // ---------- 1. Popin d'invitation ----------
  function ouvrirPopin() {
    if (popin) return;
    var avant = document.activeElement;
    var fermer = function () { popin.remove(); popin = null; if (avant && avant.focus) avant.focus(); };
    var plusTard = function () { ecrire('sessionStorage', SS.plusTard, true); fermer(); afficherBoutonAide(true); };
    // « En savoir plus sur vos données » : le détail s'ouvre dans la popin, sans quitter la page.
    var info = blocDonnees();
    var lienInfo = bouton('En savoir plus sur vos données', 'tu-lien', function () {
      var ouvrir = info.hidden;
      info.hidden = !ouvrir;
      lienInfo.setAttribute('aria-expanded', String(ouvrir));
      lienInfo.textContent = ouvrir ? 'Masquer le détail sur vos données' : 'En savoir plus sur vos données';
    }, { 'aria-expanded': 'false', 'aria-controls': 'tu-info' });
    var boite = el('div', { class: 'tu-popin', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tu-popin-t', 'aria-describedby': 'tu-popin-d' }, [
      el('p', { class: 'tu-surtitre', text: 'Version bêta' }),
      el('h2', { id: 'tu-popin-t', text: 'Ce site est en version bêta, pouvez vous nous aider à l\'améliorer ?' }),
      el('p', { id: 'tu-popin-d', text: 'Un test d\'environ 5 minutes : on vous propose une situation à jouer sur le site, puis quelques questions. C\'est anonyme, seuls votre parcours sur le site et vos réponses sont enregistrés.' }),
      lienInfo,
      info,
      el('div', { class: 'tu-actions' }, [
        bouton('Oui, je veux bien aider', 'tu-btn tu-plein', function () { fermer(); demarrer(); }),
        bouton('Plus tard', 'tu-btn', plusTard),
        bouton('Non merci', 'tu-btn tu-lien', function () { ecrire('localStorage', LS.refus, true); fermer(); afficherBoutonAide(false); }),
      ]),
    ]);
    popin = el('div', { class: 'tu-voile' }, [boite]);
    boite.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); e.stopPropagation(); plusTard(); } });
    pieger(boite);
    document.body.appendChild(popin);
    boite.querySelector('.tu-plein').focus();
  }

  function blocDonnees() {
    var titre = function (t) { return el('h3', { text: t }); };
    return el('div', { id: 'tu-info', class: 'tu-info', hidden: true }, [
      titre('À quoi ça sert'),
      el('p', { text: 'Comprendre ce qui est clair ou difficile sur le site, pour l\'améliorer. Les réponses ne servent à rien d\'autre : elles ne sont ni vendues, ni partagées, ni utilisées pour de la publicité. Aucune question ne porte sur votre vote.' }),
      titre('Ce qui est enregistré'),
      el('ul', {}, [
        el('li', { text: 'Les pages vues pendant le test, les clics sur le site, les sources et les étiquettes ouvertes, la profondeur de lecture des pages.' }),
        el('li', { text: 'Vos réponses aux questions, telles que vous les écrivez.' }),
        el('li', { text: 'Le type d\'appareil, la largeur de l\'écran, le navigateur et la langue, avec un identifiant de session tiré au hasard.' }),
      ]),
      el('p', { text: 'Jamais : votre adresse IP, un cookie, votre identité, ni ce que vous tapez dans les champs du site en dehors des questions du test.' }),
      titre('Combien de temps'),
      el('p', { text: '12 mois, puis suppression automatique. Les données restent sur notre propre serveur, chez notre hébergeur OVH, sans aucun service tiers.' }),
      titre('Vos choix'),
      el('p', { text: 'Vous pouvez quitter le test à tout moment, avec le bouton « Quitter le test » ou la touche Échap, et choisir de garder ou de supprimer vos réponses. « Non merci » est mémorisé dans votre navigateur et le test ne vous est plus proposé.' }),
    ]);
  }

  // ---------- 2. Démarrage : création de la session (premier envoi au serveur) ----------
  function demarrer(exclure) {
    ecrire('sessionStorage', SS.plusTard, null);
    ecrire('sessionStorage', SS.quitte, null);
    ecrire('sessionStorage', SS.fini, null);
    etat = { etape: 'chargement' };
    afficherPanneau();
    appel('POST', '/sessions', Object.assign({ joues: lire('localStorage', LS.joues, []).concat(typeof exclure === 'number' ? [exclure] : []) }, contexte())).then(function (r) {
      etat = { id: r.id, scenario: r.propose, etape: 'chargement', tache: 0, question: 0, reussites: {}, vus: {}, reponses: {}, redraw: false };
      sauver();
      noter('step', 'consentement');
      noter('page_view', document.title);
      return tirer(false);
    }).catch(echec);
  }
  function echec() {
    etat = { etape: 'erreur' };
    afficherPanneau();
  }
  // Tirage au sort du thème et des candidats, fait par le serveur (combinaisons les moins jouées).
  function tirer(autre) {
    etat.etape = 'chargement'; afficherPanneau();
    return appel('POST', '/sessions/' + etat.id + '/draw', { scenario: etat.scenario, autre: autre, deja: lire('localStorage', LS.tirages, []) }).then(function (t) {
      etat.tirage = t;
      etat.redraw = t.redraw_used;
      etat.etape = 'consigne';
      var deja = lire('localStorage', LS.tirages, []);
      if (deja.indexOf(t.cle) < 0) deja.push(t.cle);
      ecrire('localStorage', LS.tirages, deja.slice(-300));
      sauver(); afficherPanneau(true);
    }).catch(echec);
  }

  // ---------- 3. Panneau latéral ----------
  function etapeLib() {
    return { chargement: 'chargement', consigne: 'consigne', bloque: 'je n\'y arrive pas', tache: 'tache ' + ((etat.tache || 0) + 1), questions: 'question ' + ((etat.question || 0) + 1), avis: 'avis général proposé', finales: 'question finale ' + ((etat.question || 0) + 1), merci: 'remerciement' }[etat.etape] || etat.etape;
  }
  var fond = null;
  // Double tap : le second tap tombe sur le bouton apparu sous le doigt. Sur l'écran intermédiaire, le remerciement
  // et au retour à la dernière question, les clics (souris, doigt) sont ignorés juste après l'affichage. Le clavier (detail à 0) n'est pas concerné.
  var DELAI_DOUBLE_TAP = 600, protegeJusque = 0;
  function ignorerDoubleTap(e) {
    if (e.detail > 0 && Date.now() < protegeJusque) { e.preventDefault(); e.stopPropagation(); }
  }
  function afficherPanneau(focus) {
    if (!panneau) {
      panneau = el('aside', { class: 'tu-panneau', 'aria-label': 'Test de la version bêta' });
      panneau.addEventListener('click', ignorerDoubleTap, true);
      document.body.appendChild(panneau);
    }
    // Le panneau se pose par dessus la page : la page ne bouge jamais (ni l'en-tête, ni la position de lecture).
    var y = window.scrollY;
    var reduit = etat.etape === 'tache' || etat.etape === 'bloque';
    panneau.className = 'tu-panneau' + (reduit ? ' tu-reduit' : '');
    // Grand panneau (consigne, questions) : la page derrière est grisée et ne réagit pas, l'important est le panneau.
    // Pendant la mission, le panneau se réduit et le site redevient utilisable.
    if (!reduit && !fond) {
      fond = el('div', { class: 'tu-fond', 'aria-hidden': 'true', on: { click: function () {
        if (!panneau) return;
        panneau.classList.remove('tu-signal'); void panneau.offsetWidth; panneau.classList.add('tu-signal');
      } } });
      document.body.insertBefore(fond, panneau);
    } else if (reduit && fond) { fond.remove(); fond = null; }
    panneau.textContent = '';
    var titre = { consigne: 'Test de la version bêta', tache: 'Votre mission, étape ' + ((etat.tache || 0) + 1) + ' sur ' + (etat.scenario ? SCENARIOS[etat.scenario].taches.length : ''), bloque: 'Votre mission', questions: 'Quelques questions', avis: 'Encore un instant', finales: 'Dernières questions', merci: 'Terminé' }[etat.etape] || 'Test de la version bêta';
    var tete = el('div', { class: 'tu-tete' }, [el('p', { class: 'tu-tete-t', text: titre })]);
    if (etat.etape !== 'merci') tete.appendChild(bouton('Quitter le test', 'tu-quitter', ouvrirConfirmation, { 'aria-haspopup': 'dialog' }));
    else tete.appendChild(bouton('Fermer', 'tu-quitter', fermerApresMerci));
    var corps = el('div', { class: 'tu-corps' });
    panneau.appendChild(tete);
    panneau.appendChild(corps);
    ({ chargement: vueChargement, erreur: vueErreur, consigne: vueConsigne, tache: vueTache, bloque: vueBloque, questions: vueQuestion, avis: vueAvis, finales: vueFinale, merci: vueMerci }[etat.etape] || vueChargement)(corps);
    if (focus) {
      protegeJusque = etat.etape === 'avis' || etat.etape === 'merci' ? Date.now() + DELAI_DOUBLE_TAP : 0;
      var cible = corps.querySelector('h2, h3, [data-focus]');
      if (cible) { cible.setAttribute('tabindex', '-1'); cible.focus({ preventScroll: true }); }
    }
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo(window.scrollX, y);
  }
  function fermerPanneau() {
    if (panneau) { panneau.remove(); panneau = null; }
    if (fond) { fond.remove(); fond = null; }
  }
  function vueChargement(c) { c.appendChild(el('p', { text: 'Préparation du test…' })); }
  function vueErreur(c) {
    c.appendChild(el('h2', { text: 'Le test n\'est pas disponible pour le moment' }));
    c.appendChild(el('p', { text: 'Rien n\'a été enregistré. Vous pouvez continuer à utiliser le site normalement.' }));
    c.appendChild(bouton('Fermer', 'tu-btn tu-plein', function () { etat = null; sauver(); fermerPanneau(); afficherBoutonAide(true); }));
  }

  // Consigne du scénario
  function vueConsigne(c) {
    var s = SCENARIOS[etat.scenario], n = noms();
    c.appendChild(el('p', { class: 'tu-surtitre', text: 'Environ ' + s.minutes + ' minutes' }));
    c.appendChild(el('h2', { text: s.titre }));
    var tirage = el('div', { class: 'tu-tirage' }, [el('p', { class: 'tu-mini', text: 'Votre sujet' }), el('span', { class: 'tu-puce', text: 'Thème : ' + n.t })]);
    n.c.forEach(function (x) { tirage.appendChild(el('span', { class: 'tu-puce', text: x })); });
    c.appendChild(tirage);
    c.appendChild(el('p', { class: 'tu-consigne', text: s.consigne(n) }));
    c.appendChild(el('h3', { text: 'Votre mission' }));
    c.appendChild(el('ol', { class: 'tu-mission' }, s.taches.map(function (t) { return el('li', { text: t.texte(n) }); })));
    c.appendChild(el('div', { class: 'tu-actions' }, [
      bouton('Commencer le scénario', 'tu-btn tu-plein', function () {
        etat.etape = 'tache'; etat.tache = 0; etat.debut = Date.now(); sauver();
        noter('step', 'debut_scenario', { scenario: etat.scenario });
        afficherPanneau(true); dire('Tâche 1 : ' + s.taches[0].texte(n));
        verifierPage();
      }),
    ]));
    var liens = el('div', { class: 'tu-liens' }, [
      bouton('Essayer un autre scénario', 'tu-lien', function () { etat.scenario = etat.scenario % 3 + 1; etat.redraw = false; sauver(); tirer(false); }),
    ]);
    if (!etat.redraw && etat.tirage.autre_possible !== false) liens.appendChild(bouton('Tirer un autre sujet', 'tu-lien', function () { tirer(true); }));
    c.appendChild(liens);
    c.appendChild(el('p', { class: 'tu-mini', text: 'Vous pouvez quitter le test à tout moment avec le bouton en haut, ou la touche Échap.' }));
  }

  // Tâche en cours : panneau réduit avec le rappel de la tâche.
  // La réussite est détectée sur la page : le panneau félicite (confettis) et propose la suite, sans aucun doute possible.
  // « Je n'y arrive pas » n'apparaît qu'au bout de 2 minutes de scénario, et met fin au scénario.
  var DELAI_AIDE = 2 * 60 * 1000, minuteurAide = null;
  function vueTache(c) {
    var s = SCENARIOS[etat.scenario], n = noms(), t = s.taches[etat.tache];
    if (etat.reussites[t.id]) { vueBravo(c, s, n); return; }
    if (t.cible && !etat.cible) { choisirCible(); n = noms(); }
    c.appendChild(el('p', { class: 'tu-tache', 'data-focus': true, text: t.texte(n) }));
    var actions = el('div', { class: 'tu-actions' });
    if (t.cible && etat.cible) {
      actions.appendChild(bouton('Me montrer cette mesure', 'tu-btn tu-plein', function () {
        noter('click', 'me montrer la mesure', { type: 'aide' });
        if (!marquerCible(true)) location.href = etat.tirage.theme + '.html#cand-' + etat.cible.candidat;
      }));
      setTimeout(function () { marquerCible(false); }, 0);
    }
    if (t.champ) {
      var id = 'tu-champ-' + t.champ.cle;
      var champ = t.champ.long ? el('textarea', { id: id, rows: '3', maxlength: String(MAX) }) : el('input', { id: id, type: 'text', maxlength: '60', autocomplete: 'off' });
      champ.value = etat.reponses[t.champ.cle] || '';
      champ.addEventListener('input', function () { etat.reponses[t.champ.cle] = champ.value; sauver(); });
      var retour = el('p', { class: 'tu-retour', role: 'status' });
      var valider = function () {
        var v = champ.value.trim();
        if (!v) { retour.textContent = 'Écrivez quelques mots avant de valider.'; return; }
        repondre(t.champ.cle, t.texte(n), v);
        if (etat.scenario === 3 && t.id === 'T3' && !dateCorrespond(v, etat.tirage.bilan_maj)) {
          noter('step', 'date_incorrecte', { saisie: v.slice(0, 60) });
          retour.textContent = 'Ce n\'est pas encore la bonne date. Cherchez la date de mise à jour du bilan sur la page du thème ' + n.t + '.';
          return;
        }
        reussir(t.id);
      };
      champ.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !t.champ.long) { e.preventDefault(); valider(); } });
      c.appendChild(el('label', { class: 'tu-label', for: id, text: t.champ.label }));
      c.appendChild(champ);
      c.appendChild(retour);
      actions.appendChild(bouton('Valider', 'tu-btn tu-plein', valider));
    }
    c.appendChild(el('details', { class: 'tu-rappel' }, [el('summary', { text: 'Revoir la consigne' }), el('p', { text: s.consigne(n) })]));
    if (actions.firstChild) c.appendChild(actions);
    var aide = el('div', { class: 'tu-aide-bloque' });
    c.appendChild(aide);
    var montrer = function () {
      if (!aide.isConnected || aide.firstChild) return;
      aide.appendChild(el('p', { class: 'tu-mini', text: 'Vous cherchez depuis un moment ?' }));
      aide.appendChild(bouton('Je n\'y arrive pas', 'tu-btn', abandonnerScenario));
    };
    clearTimeout(minuteurAide);
    var reste = DELAI_AIDE - (Date.now() - (etat.debut || Date.now()));
    if (reste <= 0) montrer(); else minuteurAide = setTimeout(montrer, reste);
  }
  function vueBravo(c, s, n) {
    var dernier = etat.tache >= s.taches.length - 1;
    c.appendChild(el('p', { class: 'tu-bravo', 'data-focus': true }, [
      el('span', { class: 'tu-coche', 'aria-hidden': 'true', text: '✓' }), dernier ? 'Bravo, mission accomplie !' : 'Bravo, c\'est trouvé !',
    ]));
    c.appendChild(el('p', { class: 'tu-mini', text: dernier ? 'Il reste quelques questions et c\'est fini.' : 'Vous avez trouvé ce qui était demandé. On passe à l\'étape suivante ?' }));
    c.appendChild(el('div', { class: 'tu-actions' }, [bouton(dernier ? 'Passer aux questions' : 'Étape suivante', 'tu-btn tu-plein', tacheSuivante)]));
  }
  function tacheSuivante() {
    var s = SCENARIOS[etat.scenario], n = noms(), t = s.taches[etat.tache];
    noter('task_done', t.id, { task: t.id });
    etat.tache++;
    if (etat.tache >= s.taches.length) { etat.etape = 'questions'; etat.question = 0; clearTimeout(minuteurAide); }
    sauver(); vider(false);
    afficherPanneau(true);
    if (etat.etape === 'tache') {
      var suivante = s.taches[etat.tache];
      if (etat.reussites[suivante.id]) confettis();
      else dire('Étape ' + (etat.tache + 1) + ' : ' + suivante.texte(n));
    }
  }
  function abandonnerScenario() {
    var t = SCENARIOS[etat.scenario].taches[etat.tache];
    noter('task_giveup', t.id, { task: t.id });
    noter('step', 'abandon_scenario');
    clearTimeout(minuteurAide);
    etat.etape = 'bloque'; sauver(); vider(false);
    afficherPanneau(true);
  }
  function vueBloque(c) {
    c.appendChild(el('h2', { text: 'Pas de souci, merci d\'avoir essayé !' }));
    c.appendChild(el('p', { text: 'Ce n\'est pas vous : c\'est justement ce que ce test nous aide à repérer. Que voulez vous faire ?' }));
    c.appendChild(el('div', { class: 'tu-actions tu-colonne' }, [
      bouton('Répondre à quelques questions', 'tu-btn tu-plein', function () { etat.etape = 'questions'; etat.question = 0; sauver(); afficherPanneau(true); }),
      bouton('Essayer une autre situation', 'tu-btn', function () {
        // La session de ce scénario est close (abandonnée, réponses gardées), puis une nouvelle session démarre.
        var id = etat.id, ancien = etat.scenario;
        vider(false).then(function () { return appel('POST', '/sessions/' + id + '/quit', { step: 'je n\'y arrive pas' }); }).catch(function () {});
        demarrer(ancien);
      }),
    ]));
  }
  // Petite pluie de confettis autour du panneau (rien si l'appareil demande moins d'animations).
  function confettis() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var r = panneau ? panneau.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0 };
    var couleurs = ['#3A35C8', '#F2B705', '#E4572E', '#17A398', '#F28AB2', '#23267A'];
    var pluie = el('div', { class: 'tu-confettis', 'aria-hidden': 'true' });
    for (var i = 0; i < 70; i++) {
      var p = document.createElement('i');
      p.style.left = (r.left + r.width / 2) + 'px';
      p.style.top = Math.max(40, r.top + 20) + 'px';
      p.style.background = couleurs[i % couleurs.length];
      p.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 520) + 'px');
      p.style.setProperty('--dy', Math.round(-120 - Math.random() * 260) + 'px');
      p.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 1080) + 'deg');
      p.style.animationDelay = Math.round(Math.random() * 150) + 'ms';
      pluie.appendChild(p);
    }
    document.body.appendChild(pluie);
    setTimeout(function () { pluie.remove(); }, 2600);
  }

  // Une question par écran, réponse libre, note en premier
  function champReponse(c, cle, type, question) {
    var id = 'tu-rep-' + cle;
    var actuel = etat.reponses[cle];
    if (type === 'note' || type === 'nps') {
      var max = type === 'note' ? 5 : 10, min = type === 'note' ? 1 : 0;
      var groupe = el('div', { class: 'tu-notes' + (type === 'nps' ? ' tu-nps' : ''), role: 'group', 'aria-labelledby': 'tu-q-t' });
      for (var i = min; i <= max; i++) (function (v) {
        groupe.appendChild(el('button', {
          type: 'button', 'aria-pressed': String(actuel === v), class: 'tu-note', text: String(v),
          'aria-label': type === 'note' ? v + (v === 1 ? ', très difficile' : v === 5 ? ', très facile' : '') : v + (v === 0 ? ', pas du tout' : v === 10 ? ', certainement' : ''),
          on: { click: function () { etat.reponses[cle] = v; sauver(); groupe.querySelectorAll('.tu-note').forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === String(v))); }); } },
        }));
      })(i);
      c.appendChild(groupe);
      c.appendChild(el('div', { class: 'tu-bornes', 'aria-hidden': 'true' }, [el('span', { text: type === 'note' ? 'Très difficile' : 'Pas du tout' }), el('span', { text: type === 'note' ? 'Très facile' : 'Certainement' })]));
      return function () { return { note: etat.reponses[cle] }; };
    }
    var mot = type === 'mot';
    var champ = mot ? el('input', { id: id, type: 'text', maxlength: '60', autocomplete: 'off' }) : el('textarea', { id: id, rows: '5', maxlength: String(MAX), 'aria-describedby': id + '-n' });
    champ.value = typeof actuel === 'string' ? actuel : '';
    c.appendChild(el('label', { class: 'tu-label', for: id, text: 'Votre réponse' }));
    c.appendChild(champ);
    if (!mot) {
      var compteur = el('p', { class: 'tu-mini', id: id + '-n', text: champ.value.length + ' sur ' + MAX + ' caractères' });
      c.appendChild(compteur);
      champ.addEventListener('input', function () { compteur.textContent = champ.value.length + ' sur ' + MAX + ' caractères'; });
    }
    champ.addEventListener('input', function () { etat.reponses[cle] = champ.value; sauver(); });
    return function () { return { texte: champ.value.trim() }; };
  }
  function ecranQuestion(c, liste, cleDe, typeDe, titreFin, apres) {
    var k = etat.question, q = liste[k];
    c.appendChild(el('p', { class: 'tu-surtitre', text: 'Question ' + (k + 1) + ' sur ' + liste.length }));
    c.appendChild(el('h2', { id: 'tu-q-t', text: q.texte || q }));
    var valeur = champReponse(c, cleDe(k), typeDe(k), q.texte || q);
    var envoyer = function () {
      var v = valeur();
      if ((v.texte && v.texte.length) || (v.note !== undefined && v.note !== null)) return repondre(cleDe(k), q.texte || q, v.texte, v.note);
      return Promise.resolve();
    };
    var aller = function (delta, envoi) {
      if (envoi) envoyer();
      etat.question = k + delta;
      if (etat.question >= liste.length) { apres(); return; }
      sauver(); afficherPanneau(true);
    };
    var actions = el('div', { class: 'tu-actions' });
    if (k > 0) actions.appendChild(bouton('Précédent', 'tu-btn', function () { aller(-1, true); }));
    actions.appendChild(bouton(k === liste.length - 1 ? titreFin : 'Question suivante', 'tu-btn tu-plein', function () { aller(1, true); }));
    c.appendChild(actions);
    c.appendChild(el('div', { class: 'tu-liens' }, [bouton('Passer cette question', 'tu-lien', function () { delete etat.reponses[cleDe(k)]; aller(1, false); })]));
  }
  // Les questions générales (FINALES) ne sont posées qu'une fois par navigateur : un testeur qui joue
  // une autre situation passe directement des questions du scénario au remerciement.
  function vueQuestion(c) {
    var s = SCENARIOS[etat.scenario], dejaFinales = lire('localStorage', LS.finales, false);
    ecranQuestion(c, s.questions, function (k) { return 's' + etat.scenario + '_q' + (k + 1); }, function (k) { return k === 0 ? 'note' : 'texte'; }, dejaFinales ? 'Envoyer mes réponses' : 'Terminer cette partie', function () {
      if (dejaFinales) { terminer(); return; }
      etat.etape = 'avis'; sauver(); afficherPanneau(true);
    });
  }
  // Écran intermédiaire (ticket 129) : fin des questions sur le scénario, le testeur choisit de donner ou non
  // son avis sur le site en général. S'arrêter là termine normalement le test, sans marquer FINALES comme posées.
  function vueAvis(c) {
    c.appendChild(el('h2', { text: 'Merci pour vos réponses sur ce scénario\u00a0!' }));
    c.appendChild(el('p', { text: 'Pouvez vous rester encore avec nous pour nous donner votre avis sur ce site en général\u00a0?' }));
    c.appendChild(el('p', { class: 'tu-mini', text: 'Il reste ' + FINALES.length + ' questions courtes. Vous pouvez passer celles que vous voulez.' }));
    c.appendChild(el('div', { class: 'tu-actions tu-colonne' }, [
      bouton('Oui, je continue', 'tu-btn tu-plein', function () {
        noter('step', 'avis_general_accepte');
        etat.etape = 'finales'; etat.question = 0; sauver(); afficherPanneau(true);
      }),
      bouton('Non, je m\'arrête là', 'tu-btn', function () { noter('step', 'avis_general_refuse'); terminer(); }),
    ]));
    c.appendChild(el('div', { class: 'tu-liens' }, [bouton('Revenir à la question précédente', 'tu-lien', function () {
      etat.etape = 'questions'; etat.question = SCENARIOS[etat.scenario].questions.length - 1; sauver(); afficherPanneau(true);
      protegeJusque = Date.now() + DELAI_DOUBLE_TAP;
    })]));
  }
  function vueFinale(c) {
    ecranQuestion(c, FINALES, function (k) { return FINALES[k].cle; }, function (k) { return FINALES[k].type; }, 'Envoyer mes réponses', terminer);
  }
  function terminer() {
    if (etat.etape === 'finales') ecrire('localStorage', LS.finales, true);
    var joues = lire('localStorage', LS.joues, []);
    if (joues.indexOf(etat.scenario) < 0) joues.push(etat.scenario);
    ecrire('localStorage', LS.joues, joues);
    noter('step', 'fin');
    var id = etat.id;
    vider(false).then(function () { return appel('POST', '/sessions/' + id + '/complete', {}); }).catch(function () { /* réponses déjà envoyées */ });
    etat.etape = 'merci'; sauver(); afficherPanneau(true);
  }

  // Remerciement
  function vueMerci(c) {
    var joues = lire('localStorage', LS.joues, []);
    var reste = 3 - joues.length;
    c.appendChild(el('h2', { text: 'Merci, votre avis compte vraiment.' }));
    c.appendChild(el('p', { text: 'Vos réponses vont nous aider à rendre le site plus clair pour tout le monde.' }));
    if (reste > 0) c.appendChild(el('p', { text: 'Si vous avez encore quelques minutes, vous pouvez jouer une autre situation.' }));
    var actions = el('div', { class: 'tu-actions' });
    if (reste > 0) actions.appendChild(bouton('Jouer un autre scénario', 'tu-btn tu-plein', function () { demarrer(); }));
    actions.appendChild(bouton('Retourner sur le site', 'tu-btn' + (reste > 0 ? '' : ' tu-plein'), fermerApresMerci));
    c.appendChild(actions);
  }
  function fermerApresMerci() {
    etat = null; sauver();
    ecrire('sessionStorage', SS.fini, true);
    fermerPanneau();
    if (lire('localStorage', LS.joues, []).length < 3) afficherBoutonAide(true);
  }

  // ---------- 4. Quitter à tout moment ----------
  function ouvrirConfirmation() {
    if (confirmation || !etat) return;
    var avant = document.activeElement;
    var fermer = function () { confirmation.remove(); confirmation = null; if (avant && avant.focus && document.contains(avant)) avant.focus(); };
    var quitter = function (supprimer) {
      var id = etat.id, etape = etapeLib();
      fermer();
      if (id) {
        if (supprimer) { ecrire('sessionStorage', SS.file, []); appel('DELETE', '/sessions/' + id).catch(function () {}); }
        else { vider(false).then(function () { return appel('POST', '/sessions/' + id + '/quit', { step: etape }); }).catch(function () {}); }
      }
      etat = null; sauver();
      ecrire('sessionStorage', SS.quitte, true);
      fermerPanneau();
      afficherBoutonAide(true);
      dire(supprimer ? 'Test arrêté, vos réponses sont supprimées.' : 'Test arrêté, vos réponses déjà envoyées sont gardées.');
    };
    var boite = el('div', { class: 'tu-popin tu-petit', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'tu-quit-t', 'aria-describedby': 'tu-quit-d' }, [
      el('h2', { id: 'tu-quit-t', text: 'Quitter le test ?' }),
      el('p', { id: 'tu-quit-d', text: 'Merci d\'avoir essayé. Vous pouvez arrêter ici, sans aucune obligation. Que faire de vos réponses déjà envoyées ?' }),
      el('div', { class: 'tu-actions tu-colonne' }, [
        bouton('Continuer le test', 'tu-btn tu-plein', fermer),
        bouton('Quitter et garder mes réponses', 'tu-btn', function () { quitter(false); }),
        bouton('Quitter et supprimer mes réponses', 'tu-btn', function () { quitter(true); }),
      ]),
      el('p', { class: 'tu-mini', text: 'Raccourci : la touche Échap ouvre cette fenêtre.' }),
    ]);
    confirmation = el('div', { class: 'tu-voile' }, [boite]);
    boite.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); e.stopPropagation(); fermer(); } });
    pieger(boite);
    document.body.appendChild(confirmation);
    boite.querySelector('.tu-plein').focus();
  }
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && etat && panneau && !confirmation && !popin && !e.defaultPrevented && etat.etape !== 'merci') {
      // Une bulle ou un menu du site ouvert se ferme d'abord : Échap n'ouvre la confirmation que si rien d'autre n'est ouvert.
      if (document.querySelector('.gchip.ouvert, details.burger[open], .cloche-btn[aria-expanded="true"]')) return;
      ouvrirConfirmation();
    }
  }, true);

  // ---------- 5. Réussite détectée automatiquement ----------
  function slugPage() { var p = (location.pathname || '/').replace(/^\/+/, '').replace(/\.html$/, ''); return p || 'index'; }
  function reussir(tache) {
    if (!etat || etat.reussites[tache]) return;
    etat.reussites[tache] = true; sauver();
    noter('task_success', tache, { task: tache });
    var s = SCENARIOS[etat.scenario];
    if (etat.etape === 'tache' && s.taches[etat.tache] && s.taches[etat.tache].id === tache) {
      // Le focus reste où il est sur la page : le message est annoncé, le panneau se met à jour.
      afficherPanneau(document.activeElement && panneau && panneau.contains(document.activeElement));
      confettis();
      dire('Bravo, c\'est trouvé !');
    }
  }
  // Compare la date saisie à la date du bilan (AAAA-MM-JJ) : jour, mois en chiffres ou en lettres, année.
  var MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  function dateCorrespond(saisie, iso) {
    if (!iso) return false;
    var p = iso.split('-').map(Number);
    var s = saisie.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/1er/, '1');
    var chiffres = (s.match(/\d+/g) || []).map(Number);
    var moisLettre = MOIS.findIndex(function (m) { return s.indexOf(m) > -1; }) + 1;
    var jour = chiffres[0], mois = moisLettre || chiffres[1], annee = chiffres.filter(function (x) { return x > 31; })[0];
    if (annee !== undefined && annee < 100) annee += 2000;
    return jour === p[2] && mois === p[1] && (annee === undefined || annee === p[0]);
  }
  function verifierPage() {
    if (!etat || etat.etape !== 'tache' || !etat.tirage) return;
    if (etat.scenario === 2 && SCENARIOS[2].taches[etat.tache] && SCENARIOS[2].taches[etat.tache].cible && !etat.reussites.T2) {
      marquerCible(false);
      // Arrivée par « Me montrer cette mesure » : on attend que la page ait placé les cartes (ordre tiré au hasard), puis on y va.
      // Défilement immédiat (le site fait lui même un défilement doux vers la carte : deux défilements doux s'annulent).
      if (/^#cand-/.test(location.hash)) {
        var aller = function () { setTimeout(function () { marquerCible(true, true); }, 400); };
        if (document.readyState === 'complete') aller(); else window.addEventListener('load', aller, { once: true });
      }
    }
    var page = slugPage(), th = etat.tirage.theme, cands = etat.tirage.candidats.map(function (c) { return c.id; });
    // Scénario 3, tâche 1 : la section bilan du thème tiré est restée visible une seconde.
    // Scénario 3, tâche 1 : le bloc des promesses 2022 (sinon la section bilan) du thème tiré est resté visible une seconde.
    if (etat.scenario === 3 && page === th) visibleUneSeconde(document.querySelector('#vote .prom') || document.getElementById('vote'), 0.25, function () { reussir('T1'); });
    // Scénario 1, tâche 1, depuis la fiche du candidat : le bloc du thème tiré est resté visible une seconde.
    if (etat.scenario === 1 && page === 'candidat-' + cands[0]) visibleUneSeconde(document.getElementById('theme-' + th), 0.4, function () { reussir('T1'); });
    // Scénario 2, tâche 1, depuis les fiches des deux candidats : le bloc du thème tiré vu sur chacune.
    if (etat.scenario === 2 && cands.indexOf(page.replace(/^candidat-/, '')) > -1) {
      var cid = page.replace(/^candidat-/, '');
      visibleUneSeconde(document.getElementById('theme-' + th), 0.4, function () {
        etat.vus[cid] = true; sauver();
        if (cands.every(function (c) { return etat.vus[c]; })) reussir('T1');
      });
    }
  }
  // Élément visible à l'écran (au moins la part demandée de sa hauteur, ou tout l'écran) pendant une seconde :
  // simple contrôle de position toutes les 250 ms, qui marche partout, puis s'arrête.
  function visibleUneSeconde(elt, part, action) {
    if (!elt) return;
    var depuis = null;
    var minuteur = setInterval(function () {
      if (!etat || etat.etape !== 'tache') { clearInterval(minuteur); return; }
      var r = elt.getBoundingClientRect(), h = window.innerHeight || document.documentElement.clientHeight;
      var vu = Math.max(0, Math.min(r.bottom, h) - Math.max(r.top, 0));
      var ok = r.height > 0 && (vu >= r.height * part || vu >= h * 0.5);
      if (!ok) { depuis = null; return; }
      if (depuis === null) depuis = Date.now();
      if (Date.now() - depuis >= 1000) { clearInterval(minuteur); action(); }
    }, 250);
  }
  // Clic ou ouverture sur la page, rapporté au tirage en cours
  function detecter(type, cible) {
    if (!etat || etat.etape !== 'tache' || !etat.tirage) return;
    var page = slugPage(), th = etat.tirage.theme, cands = etat.tirage.candidats.map(function (c) { return c.id; }), s = etat.scenario;
    var carte = cible.closest ? cible.closest('.pc') : null;
    var idCarte = carte ? carte.id.replace(/^cand-/, '') : null;
    if (type === 'mesure' && page === th && cible.getAttribute) {
      var idm = cible.getAttribute('aria-controls');
      etat.ouvertes = etat.ouvertes || [];
      if (idm && etat.ouvertes.indexOf(idm) < 0) { etat.ouvertes.push(idm); sauver(); }
    }
    if (type === 'mesure' && page === th && carte) {
      if (s === 1 && idCarte === cands[0]) reussir('T1');
      if (s === 2 && cands.indexOf(idCarte) > -1) {
        etat.vus[idCarte] = true; sauver();
        if (cands.every(function (c) { return etat.vus[c]; })) reussir('T1');
      }
    }
    if (type === 'source') {
      if (s === 1 && page === th && idCarte === cands[0]) reussir('T2');
      if (s === 1 && page === 'candidat-' + cands[0] && cible.closest('#theme-' + th)) reussir('T2');
      // Scénario 3, tâche 2 : une preuve d'engagement (carte promesse) ; sans promesses affichées, une source du bilan.
      if (s === 3 && page === th && (document.querySelector('#vote .prom') ? cible.closest('.pcarte') : cible.closest('#vote'))) reussir('T2');
    }
    // Scénario 2, étape 2 : la mesure chiffrée indiquée (ou une autre mesure chiffrée) ouverte sur la page du thème.
    // Comptée seulement pendant cette étape : les mesures ouvertes à l'étape 1 ne valent pas.
    if (type === 'etiquette' && s === 2 && page === th && SCENARIOS[2].taches[etat.tache].cible) {
      var idEt = cible.getAttribute && cible.getAttribute('aria-controls');
      var det = idEt && document.getElementById(idEt);
      if ((etat.cible && idEt === etat.cible.mesure) || (det && det.querySelector('.chiffre'))) {
        document.querySelectorAll('.tu-cible').forEach(function (x) { x.classList.remove('tu-cible'); });
        reussir('T2');
      }
    }
  }

  // ---------- 6. Suivi du parcours (seulement pendant une session de test) ----------
  var debutPage = Date.now(), profondeur = 0, derniersClics = [];
  function mesurerDefilement() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h <= 0 ? 100 : Math.round(Math.min(1, (window.scrollY || 0) / h) * 100);
    if (p > profondeur) profondeur = p;
  }
  var horsSite = function (n) { return n.closest && n.closest('.tu-panneau, .tu-voile, .tu-aide, .tu-fond'); };
  function libelle(n) {
    var t = n.getAttribute('aria-label') || n.textContent || '';
    return t.replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function brancherSuivi() {
    noter('page_view', document.title);
    mesurerDefilement();
    window.addEventListener('scroll', mesurerDefilement, { passive: true });
    document.addEventListener('click', function (e) {
      if (!suiviActif() || horsSite(e.target)) return;
      // Clics répétés : trois clics ou plus en moins de 2 secondes au même endroit.
      var maintenant = Date.now();
      derniersClics = derniersClics.filter(function (c) { return maintenant - c.t < 2000 && Math.abs(c.x - e.clientX) < 30 && Math.abs(c.y - e.clientY) < 30; });
      derniersClics.push({ t: maintenant, x: e.clientX, y: e.clientY });
      var n = e.target.closest ? e.target.closest('a[href], button, summary, [role=tab], label') : null;
      if (derniersClics.length === 3) noter('rage_click', n ? libelle(n) : e.target.tagName.toLowerCase());
      if (!n) return;
      if (n.tagName === 'A') {
        var href = n.getAttribute('href') || '';
        var externe = /^https?:\/\//i.test(href) && n.hostname !== location.hostname;
        if (externe) {
          var mes = n.closest('.mes'), carte = n.closest('.pc');
          var mesure = mes && mes.querySelector('.mbtn') ? mes.querySelector('.mbtn').getAttribute('aria-controls') : (carte ? carte.id : (n.closest('#vote') ? 'bilan' : null));
          noter('source_click', n.hostname, { url: n.href.slice(0, 500), mesure: mesure });
          detecter('source', n);
          return;
        }
        noter('click', libelle(n), { type: 'lien', vers: href.slice(0, 200) });
        return;
      }
      if (n.matches('.f[data-sub]')) { noter('filter_change', n.getAttribute('data-sub')); return; }
      noter('click', libelle(n), { type: n.tagName === 'SUMMARY' ? 'depliant' : n.getAttribute('role') === 'tab' ? 'onglet' : 'bouton' });
      if (n.matches('.mbtn')) {
        // Après le clic, app.js a basculé aria-expanded : on regarde l'état au tour suivant.
        setTimeout(function () {
          if (n.getAttribute('aria-expanded') !== 'true') return;
          detecter('mesure', n);
          var det = document.getElementById(n.getAttribute('aria-controls'));
          // Mesure dépliée : son étiquette s'affiche (chiffrée ou « Mesure non chiffrée par le parti »).
          // Tâche 3 du scénario 2 : une mesure d'un des deux candidats tirés (voir detecter).
          if (det && det.querySelector('.nivbloc')) {
            noter('tooltip_open', 'etiquette ' + n.getAttribute('aria-controls'), { chiffree: !!det.querySelector('.chiffre') });
            detecter('etiquette', n);
          }
        }, 0);
      }
      if (n.matches('.gbtn')) setTimeout(function () { if (n.getAttribute('aria-expanded') === 'true') noter('tooltip_open', 'groupe ' + libelle(n)); }, 0);
    }, true);
    // Étiquettes des mesures chiffrées et sources du chiffrage (éléments details) : l'événement toggle ne remonte pas, on l'écoute en capture.
    document.addEventListener('toggle', function (e) {
      var d = e.target;
      if (!suiviActif() || !d.open || !d.matches || horsSite(d)) return;
      if (d.matches('details.niv, details.srcch')) { noter('tooltip_open', d.matches('.niv') ? 'etiquette' : 'sources du chiffrage'); detecter('etiquette', d); }
    }, true);
    // Recherche du site : seulement les termes envoyés, jamais les autres champs.
    document.addEventListener('submit', function (e) {
      if (!suiviActif() || horsSite(e.target)) return;
      var champ = e.target.querySelector && e.target.querySelector('input[type=search]');
      if (champ && champ.value) noter('search', champ.value.slice(0, 100));
    }, true);
    window.addEventListener('pagehide', function () {
      if (!suiviActif()) return;
      mesurerDefilement();
      noter('scroll_depth', String(profondeur), { pct: profondeur, duree_s: Math.round((Date.now() - debutPage) / 1000) });
      vider(true);
    });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') vider(true); });
    setInterval(function () { if (suiviActif()) vider(false); }, 5000);
  }

  // ---------- Démarrage sur chaque page ----------
  function init() {
    monter();
    brancherSuivi();
    if (etat && etat.etape === 'chargement' && etat.id) { tirer(false); }
    else if (etat && etat.etape && etat.etape !== 'chargement') { afficherPanneau(false); verifierPage(); return; }
    else if (etat) { etat = null; sauver(); }
    if (etat) return;
    if (lire('localStorage', LS.refus, false)) return;
    if (lire('sessionStorage', SS.plusTard, false) || lire('sessionStorage', SS.quitte, false) || lire('sessionStorage', SS.fini, false)) {
      if (!lire('sessionStorage', SS.fini, false) || lire('localStorage', LS.joues, []).length < 3) afficherBoutonAide(true);
      return;
    }
    ouvrirPopin();
  }
  if (typeof window !== 'undefined' && window.__TU_TEST__) { window.__TU__ = { dateCorrespond: dateCorrespond }; return; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
