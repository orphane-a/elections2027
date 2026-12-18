// Page admin des retours testeurs. Tous les textes des testeurs passent par textContent : jamais interprétés comme du HTML.
(function () {
  var CLE = 'retours-jeton';
  var $ = function (id) { return document.getElementById(id); };
  var jeton = sessionStorage.getItem(CLE) || '';
  var sessions = [], filtre = 0, courante = null;
  var SCENARIOS = { 1: 'Je cherche un candidat sur un thème', 2: 'Je compare deux candidats', 3: 'Je vérifie un bilan' };

  function el(tag, attrs, enfants) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (enfants || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function duree(s) { var m = Math.floor(s / 60), r = s % 60; return m + ' min ' + String(r).padStart(2, '0'); }
  function court(id) { return String(id).slice(0, 4); }
  function api(chemin) {
    return fetch(chemin, { headers: { Authorization: 'Bearer ' + jeton } }).then(function (r) {
      if (r.status === 401) throw new Error('Jeton refusé.');
      if (r.status === 503) throw new Error('Admin fermée : le jeton n\'est pas réglé sur le serveur.');
      if (!r.ok) throw new Error('Erreur ' + r.status + '.');
      return r;
    });
  }
  function etat(t) { $('etat').textContent = t; }

  function connecte(oui) {
    $('connexion').hidden = oui; $('contenu').hidden = !oui;
    $('exporter').hidden = !oui; $('deconnecter').hidden = !oui;
  }
  function charger() {
    etat('Chargement…');
    return api('/api/feedback/sessions').then(function (r) { return r.json(); }).then(function (d) {
      sessions = d.sessions; connecte(true); afficherListe();
      etat(sessions.length + ' session' + (sessions.length > 1 ? 's' : '') + ' enregistrée' + (sessions.length > 1 ? 's' : '') + '.');
    }).catch(function (e) { connecte(false); etat(e.message); });
  }
  function libTaches(s) {
    if (s.statut === 'abandonnée' && s.nb_taches_reussies === 0) return 'Abandon';
    return s.nb_taches_reussies + ' tâche' + (s.nb_taches_reussies > 1 ? 's' : '') + ' sur ' + s.nb_taches;
  }
  function afficherListe() {
    var ul = $('liste'); ul.textContent = '';
    sessions.filter(function (s) { return !filtre || s.scenario === filtre; }).forEach(function (s) {
      var b = el('button', { type: 'button', 'aria-current': String(courante === s.id) }, [
        el('b', { text: 'Session ' + court(s.id) }),
        el('span', { text: 'Scénario ' + (s.scenario || '?') + ', ' + (s.appareil || 'appareil inconnu') + ', ' + duree(s.duree_s) }),
        el('span', { class: 'm', text: libTaches(s) + ' · ' + s.statut }),
      ]);
      b.addEventListener('click', function () { courante = s.id; afficherListe(); detail(s.id); });
      ul.appendChild(el('li', {}, [b]));
    });
    if (!ul.children.length) ul.appendChild(el('li', { class: 'm', text: 'Aucune session pour ce filtre.' }));
  }
  function detail(id) {
    var zone = $('detail'); zone.textContent = 'Chargement…';
    api('/api/feedback/sessions/' + encodeURIComponent(id)).then(function (r) { return r.json(); }).then(function (d) {
      var s = d.resume; zone.textContent = '';
      zone.appendChild(el('h2', { text: 'Session ' + court(s.id) + ', scénario ' + (s.scenario || '?') }));
      zone.appendChild(el('p', { class: 'm', text: (SCENARIOS[s.scenario] || '') + ' · ' + [s.appareil, s.largeur ? s.largeur + ' px' : null, s.navigateur, s.langue].filter(Boolean).join(', ') + ' · ' + s.statut + (s.etape_abandon ? ' (arrêt à l\'étape « ' + s.etape_abandon + ' »)' : '') }));
      zone.appendChild(el('p', { text: 'Tirage : thème ' + (s.tirage.theme || '?') + (s.tirage.candidats.length ? ', ' + s.tirage.candidats.join(' et ') : '') }));
      var ch = el('div', { class: 'chiffres' });
      [[duree(s.duree_s), 'Durée'], [s.nb_clics, 'Clics'], [s.nb_pages, 'Pages vues'], [s.nb_taches_reussies + ' sur ' + s.nb_taches, 'Tâches réussies'], [s.note_facilite ?? '–', 'Facilité (1 à 5)'], [s.nps ?? '–', 'Recommandation (0 à 10)']]
        .forEach(function (x) { ch.appendChild(el('div', {}, [el('b', { text: String(x[0]) }), el('span', { class: 'm', text: x[1] })])); });
      zone.appendChild(ch);
      zone.appendChild(el('h3', { text: 'Réussite par tâche' }));
      var ut = el('ul');
      Object.keys(s.taches).forEach(function (t) { var v = s.taches[t]; ut.appendChild(el('li', {}, [t + ' : ', el('span', { class: v.indexOf('réussie') === 0 ? 'ok' : v === 'abandonnée' ? 'ko' : '', text: v })])); });
      zone.appendChild(ut);
      zone.appendChild(el('h3', { text: 'Parcours' }));
      var ol = el('ol', { class: 'parcours' });
      d.evenements.forEach(function (e) {
        var t = null;
        if (e.type === 'page_view') t = 'Page ' + e.route;
        else if (e.type === 'source_click') t = 'Source ouverte : ' + (e.label || '');
        else if (e.type === 'tooltip_open') t = 'Étiquette ou bulle ouverte' + (e.label ? ' : ' + e.label : '');
        else if (e.type === 'filter_change') t = 'Filtre : ' + (e.label || '');
        else if (e.type === 'search') t = 'Recherche : ' + (e.label || '');
        else if (e.type === 'rage_click') t = 'Clics répétés sur « ' + (e.label || '?') + ' »';
        else if (e.type === 'task_success') t = 'Tâche détectée réussie : ' + JSON.parse(e.meta || '{}').task;
        else if (e.type === 'task_done') t = '« J\'ai trouvé » : ' + JSON.parse(e.meta || '{}').task;
        else if (e.type === 'task_giveup') t = '« Je n\'y arrive pas » : ' + JSON.parse(e.meta || '{}').task;
        else if (e.type === 'quit') t = 'Quitte le test' + (e.label ? ' (étape ' + e.label + ')' : '');
        if (t) ol.appendChild(el('li', { text: t }));
      });
      zone.appendChild(ol);
      zone.appendChild(el('h3', { text: 'Signaux de friction' }));
      zone.appendChild(el('ul', {}, [
        el('li', { text: s.friction.clics_repetes + ' série(s) de clics répétés' }),
        el('li', { text: s.friction.retours_arriere + ' retour(s) en arrière' }),
        el('li', { text: s.friction.abandon ? 'Test abandonné' : 'Pas d\'abandon' }),
      ]));
      zone.appendChild(el('h3', { text: 'Réponses, telles qu\'écrites' }));
      if (!d.reponses.length) zone.appendChild(el('p', { class: 'm', text: 'Aucune réponse.' }));
      d.reponses.forEach(function (r) {
        zone.appendChild(el('div', { class: 'rep' }, [
          el('p', { class: 'q', text: r.question_text || r.question_key }),
          r.rating !== null ? el('p', { text: 'Note : ' + r.rating }) : null,
          r.answer_text ? el('p', { text: r.answer_text }) : (r.rating === null ? el('p', { class: 'm', text: 'Question passée.' }) : null),
        ]));
      });
    }).catch(function (e) { zone.textContent = e.message; });
  }

  $('connexion').addEventListener('submit', function (e) {
    e.preventDefault(); jeton = $('jeton').value.trim(); sessionStorage.setItem(CLE, jeton); $('jeton').value = ''; charger();
  });
  $('deconnecter').addEventListener('click', function () { sessionStorage.removeItem(CLE); jeton = ''; connecte(false); etat(''); });
  $('exporter').addEventListener('click', function () {
    api('/api/feedback/export.json').then(function (r) { return r.blob(); }).then(function (b) {
      var a = el('a', { href: URL.createObjectURL(b), download: 'export-retours-' + new Date().toISOString().slice(0, 10) + '.json' });
      document.body.appendChild(a); a.click(); a.remove();
    }).catch(function (e) { etat(e.message); });
  });
  document.querySelectorAll('.filtres button').forEach(function (b) {
    b.addEventListener('click', function () {
      filtre = +b.getAttribute('data-f');
      document.querySelectorAll('.filtres button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      afficherListe();
    });
  });
  if (jeton) charger();
})();
