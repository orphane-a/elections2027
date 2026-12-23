<!-- Export de la spécification (Claude Doc https://claude.ai/artifact/AVJcE5XAmCSjdaNNsbsdFq), version du 18 décembre 2026. -->
# Assistant de tests utilisateurs : spécification complète
Date : 2026-12-18
## 🎯 Objectif et principe
Le site affiche une popin bêta qui invite les visiteurs à tester la plateforme, puis un panneau latéral les guide dans l’un de 3 scénarios, enregistre leur parcours réel et leur pose des questions d’entretien. Tout est stocké dans une base SQLite sur ton VPS, et chaque avis peut ensuite être résumé. 😊
Choix validés avec toi :
- Stockage par une petite API et SQLite sur le VPS OVH, donc les données restent chez toi.
- Guide pas à pas avec questions écrites, sans IA conversationnelle dans le site, donc aucun coût par test et aucune clé API exposée.
- Les récapitulatifs sont produits à la demande à partir des données exportées, soit par une page admin (récap automatique), soit par Claude (récap rédigé, voir la section 6).
Principes de neutralité à garder en tête, puisque le site compare des programmes politiques : aucune question ne demande pour qui le testeur vote, aucun scénario ne favorise un candidat, et le thème et le candidat de chaque consigne sont tirés au sort, jamais choisis par le testeur ni par nous.
## 🧭 Parcours du testeur
Le parcours tient en 8 étapes, et le testeur peut quitter à tout moment sans rien perdre de ce qu’il a déjà envoyé. 😊
- Popin d’invitation à l’arrivée sur le site : « Ce site est en version bêta, pouvez vous nous aider à l’améliorer ? » avec trois boutons : « Oui, je veux bien aider », « Plus tard » et « Non merci ». Un court texte précise que le test dure environ 5 minutes, qu’il est anonyme et que seuls le parcours dans le site et les réponses sont enregistrés.
- Consentement : cliquer sur « Oui » vaut accord pour l’enregistrement anonyme du parcours. Rien n’est enregistré avant ce clic.
- Choix du scénario : le panneau propose automatiquement le scénario le moins joué jusque là, avec un lien « Essayer un autre scénario ».
- Consigne : le panneau affiche le contexte et la tâche à accomplir, puis le testeur navigue librement sur le site pendant que le panneau reste réduit sur le côté avec un rappel de la tâche.
- Fin de tâche : deux boutons dans le panneau, « J’ai trouvé » ou « Je n’y arrive pas ». Les deux sont des réponses valables.
- Questions d’entretien du scénario, une par écran, en réponse libre, avec une note de facilité de 1 à 5 en premier.
- Questions finales communes aux trois scénarios.
- Remerciement avec le choix de rejouer un autre scénario.
Bouton de la popin
Effet
Réapparition
Oui, je veux bien aider
Ouvre le panneau, démarre la session
Jamais pendant la session
Plus tard
Ferme la popin, laisse un petit bouton « Aider à améliorer » en bas à droite
À la prochaine visite
Non merci
Ferme la popin et masque le bouton
Jamais (mémorisé dans le navigateur)
### 🚪 Quitter à tout moment
Le testeur peut arrêter le test à n’importe quelle étape, sans justification et sans aucun message culpabilisant. 😊
- Un bouton « Quitter le test » est toujours visible dans l’en-tête du panneau, à toutes les étapes, y compris quand le panneau est réduit pendant la navigation. La touche Échap ouvre la même confirmation.
- Le clic ouvre une petite confirmation avec trois choix : « Continuer le test », « Quitter et garder mes réponses » et « Quitter et supprimer mes réponses ».
- Quitter arrête immédiatement le suivi du parcours, ferme le panneau et remplace la popin par le petit bouton « Aider à améliorer ». Le test n’est plus proposé pendant le reste de la visite.
- Garder les réponses : la session est conservée avec le statut abandonnée et l’étape où le testeur s’est arrêté. Supprimer les réponses : la session, ses événements et ses réponses sont effacés du serveur.
- Fermer l’onglet ou le navigateur équivaut à quitter en gardant les réponses déjà envoyées.
- Aucune question n’est obligatoire : chacune peut être passée, et une tâche non réussie se déclare avec « Je n’y arrive pas ».
## 🎨 Maquettes
Les 6 écrans (popin, consigne, tâche en cours, question d’entretien, questions finales avec remerciement, page admin) sont dans Maquettes assistant de tests utilisateurs. Exporte les écrans en images depuis le menu Share puis Export, et dépose les dans docs/tests-utilisateurs/maquettes/ du dépôt. Les noms de candidats des maquettes sont fictifs.
## 🎬 Les 3 scénarios
Chaque scénario dure 3 à 5 minutes, part d’une situation réelle plutôt que d’une consigne technique, et se termine par des questions d’entretien ouvertes pour faire émerger des besoins. Les noms de pages et de boutons ci dessous sont déduits de ta description du projet : Claude Code les alignera sur les vraies routes du dépôt. 🔎
### 🎲 Tirage au sort du thème et du candidat
Chaque session tire une combinaison thème et candidat au moment où le testeur commence le scénario. La consigne affichée contient ces deux noms.
- Les listes viennent des données du site : tous les thèmes publiés et tous les candidats déclarés qui ont une fiche, pour ne jamais envoyer le testeur vers une page vide.
- Une combinaison n’est tirée que si le candidat a au moins une mesure sur ce thème, avec une source.
- Le tirage est équilibré : on tire au hasard parmi les combinaisons les moins jouées jusque là, donc tous les candidats, y compris les moins connus, sont testés à égalité.
- Un même navigateur ne reçoit jamais deux fois la même combinaison. Le scénario 2 tire deux candidats différents et l’ordre dans lequel ils sont cités est aléatoire.
- Un bouton « Tirer un autre sujet » est disponible une seule fois par scénario, si la consigne tombe sur un sujet que le testeur juge incompréhensible. Les deux tirages sont enregistrés.
- Le thème, les candidats et la graine aléatoire sont enregistrés dans la session, ce qui permet de calculer la réussite par thème et par candidat.
Scénario
Tirage
Situation
But de recherche
Durée
1. Je cherche un candidat sur un thème
1 thème et 1 candidat
Je veux savoir ce que propose un candidat précis sur un sujet précis
Navigation, compréhension, confiance dans les sources
4 min
2. Je compare deux candidats
1 thème et 2 candidats
Un proche pense que deux candidats proposent la même chose sur un sujet
Lisibilité de la comparaison, neutralité perçue de l’étiquette des mesures chiffrées
5 min
3. Je vérifie un bilan
1 thème
Un ami affirme que le sortant a tenu ses promesses sur un sujet
Usage du bilan du mandat, des sources et de la fraîcheur des données
4 min
### 📘 Scénario 1 : je cherche un candidat sur un thème
Consigne lue par le testeur. « Imaginez que vous voulez savoir ce que propose {candidat} sur le thème {thème}. Retrouvez sa proposition principale sur ce sujet, puis vérifiez d’où vient l’information. »
Tâche
Réussite détectée automatiquement
T1. Trouver la proposition du candidat tiré sur le thème tiré
Vue de la page du thème tiré, puis ouverture du bloc du candidat tiré
T2. Ouvrir la source de cette mesure
Clic sur le lien de source du bloc du candidat tiré
Questions d’entretien :
- Sur une échelle de 1 (très difficile) à 5 (très facile), comment était cette recherche ?
- Qu’avez vous cherché en premier en arrivant, et pourquoi ?
- Y a t il eu un moment où vous avez hésité ou ne saviez pas où cliquer ? Racontez.
- Racontez moi la dernière fois que vous avez cherché à comprendre un programme politique : où, comment, et qu’est ce qui était frustrant ?
- Qu’est ce qui vous ferait faire confiance à une information sur un programme ?
- Quelle information vous a manqué pour bien comprendre une mesure ?
### 📗 Scénario 2 : je compare deux candidats
Consigne lue par le testeur. « Un proche pense que {candidat A} et {candidat B} proposent à peu près la même chose sur le thème {thème}. Comparez leurs propositions, puis découvrez l’étiquette d’une mesure chiffrée. »

> Modifié le 18 décembre 2026 : scénario 2 en 2 étapes. Plus de différence à écrire (trop compliqué, peu utile pour le site). Pour l’étiquette, le panneau choisit automatiquement une mesure chiffrée affichée sur la page du thème et pas encore ouverte par le testeur (de préférence chez un des deux candidats tirés), la met en valeur et propose « Me montrer cette mesure ». Le scénario 2 n’est tiré que sur les thèmes qui ont au moins une mesure chiffrée (9 thèmes sur 10, pas Éducation).

> Modifié le 18 décembre 2026 : les tâches où il faut trouver une mesure précisent « cliquez sur une des mesures phares » (scénario 1 tâche 1, scénario 2 tâche 1).

> Modifié le 18 décembre 2026 : les questions générales de fin ne sont posées qu’une fois par navigateur. Un testeur qui joue un autre scénario passe des questions du scénario directement au remerciement.
Tâche
Réussite détectée automatiquement
T1. Afficher les deux candidats tirés sur le thème tiré
Vue de la comparaison, ou ouverture des deux blocs candidat du thème tiré
T2. Comprendre l’étiquette d’une mesure chiffrée, indiquée par le panneau
Ouverture de la mesure indiquée (ou d’une autre mesure chiffrée) sur la page du thème, pendant cette étape
Questions d’entretien :
- Sur une échelle de 1 à 5, comment était cette comparaison ?
- Avec vos mots, que signifie l’étiquette que vous avez vue sous la mesure ?
- Cette étiquette vous a t elle semblé neutre, trop sévère ou trop indulgente ? Pourquoi ?
- Comment comparez vous habituellement deux candidats aujourd’hui ?
- Qu’auriez vous aimé avoir pour comparer plus vite (un tableau, un résumé, un filtre) ?
- Avez vous cherché un candidat ou un thème sans le trouver ?
### 📙 Scénario 3 : je vérifie un bilan

> Modifié le 18 décembre 2026 (ticket 120, promesses 2022 du parti sortant) : titre « Je vérifie un engagement du mandat ». Quand le thème affiche le bloc « Ce qui avait été promis en 2022 », la consigne devient « Retrouvez ce qui avait été promis en 2022, puis vérifiez avec une preuve si un de ces engagements a été tenu. » T1 : bloc des promesses resté visible une seconde. T2 : clic sur un lien d'une carte engagement (« Voir la preuve »). T3 inchangée. Le scénario n'est tiré que sur les thèmes qui affichent des promesses (en préproduction : Travail et emploi seulement, en brouillon) ; s'il n'y en a aucun, il revient au bilan seul avec les textes d'origine. Questions : « Où avez vous cherché ce qui avait été promis en premier… », « Les mots utilisés pour dire si un engagement est tenu (Réalisé, Réalisé en partie, Non réalisé…) vous paraissent ils clairs et neutres ? Pourquoi ? », « Les preuves affichées suffisent elles… » ; la question « Quand un proche affirme un fait politique, comment le vérifiez vous d'habitude ? » est retirée.
Consigne lue par le testeur. « Un ami vous dit que le dernier mandat a bien tenu ses engagements sur le thème {thème}. Retrouvez ce que dit le bilan du mandat sur ce thème, puis trouvez la source qui confirme ou contredit votre ami. » Ce scénario ne tire pas de candidat, car le bilan concerne le mandat sortant.
Tâche
Réussite détectée automatiquement
T1. Trouver le bilan du mandat sur le thème tiré
Vue de la section bilan du mandat de ce thème
T2. Retrouver la source associée
Clic sur un lien de source depuis ce bilan
T3. Repérer la date de mise à jour
Réponse libre dans le panneau, comparée à la date affichée
Questions d’entretien :
- Sur une échelle de 1 à 5, comment était cette vérification ?
- Où avez vous cherché le bilan en premier, et était ce là où vous l’attendiez ?
- Les sources affichées suffisent elles à vous convaincre ? Qu’est ce qui manque ?
- Comment savez vous que les informations sont à jour ?
- Quand un proche affirme un fait politique, comment le vérifiez vous d’habitude ?
- Qu’est ce qui vous ferait partager, ou non, ce site autour de vous ?
### 🏁 Questions finales communes aux 3 scénarios
- Un mot pour décrire ce site.
- Avec vos mots, à quoi sert ce site ?
- De 0 à 10, recommanderiez vous ce site à un proche ?
- Si vous aviez une baguette magique, que changeriez vous en premier ?

> Modifié le 23 décembre 2026 (ticket 129) : un écran intermédiaire « Encore un instant » s'affiche entre la dernière question du scénario (répondue ou passée) et la première question finale, pour les 3 scénarios et aussi après « Je n'y arrive pas ». Il remercie le testeur et lui demande s'il veut bien donner son avis sur le site en général. « Oui, je continue » ouvre les questions finales. « Non, je m'arrête là » termine normalement le test (session terminée, scénario compté comme joué), sans confirmation ; les questions finales seront de nouveau proposées après un autre scénario. « Revenir à la question précédente » ramène à la dernière question du scénario, dont le bouton devient « Terminer cette partie ». Le choix est enregistré avec un événement `step`, libellé `avis_general_accepte` ou `avis_general_refuse`, présent dans l'export. Quitter depuis cet écran enregistre l'étape d'abandon « avis général proposé ». Un navigateur qui a déjà répondu aux questions finales ne voit pas cet écran.

## 📡 Parcours capturé
Le suivi enregistre uniquement ce que fait le testeur sur le site pendant une session de test, jamais avant son accord, et jamais le contenu des champs de saisie du site. 🔒
Événement
Ce qui est enregistré
Pourquoi
page_view
Route (par exemple /themes/sante), horodatage, durée passée sur la page
Reconstituer le parcours
click
Libellé court de l’élément, type (lien, bouton, onglet), route
Voir ce qui est cliqué
source_click
URL de la source ouverte, mesure concernée
Mesurer l’usage des sources
tooltip_open
Identifiant de l’infobulle (étiquette des mesures chiffrées)
Mesurer la compréhension des étiquettes
filter_change
Filtre ou thème choisi
Comprendre la navigation
search
Termes tapés dans la recherche du site
Révéler les besoins
scroll_depth
Profondeur maximale en pourcentage par page
Détecter les contenus ignorés
rage_click
Trois clics ou plus en moins de 2 secondes au même endroit
Détecter les blocages
task_done, task_giveup, quit
Tâche, horodatage
Taux de réussite par tâche
Données de contexte par session : type d’appareil (mobile, tablette, ordinateur), largeur d’écran, navigateur, langue et scénario joué. Ni adresse IP, ni cookie publicitaire, ni identité : la session porte seulement un identifiant aléatoire.
Les événements sont envoyés par lots toutes les 5 secondes et à la fermeture de l’onglet, avec navigator.sendBeacon, pour ne pas ralentir le site.
Le thème et les candidats tirés sont enregistrés avec la session, ce qui permet de lire la réussite par thème et par candidat dans le récapitulatif.
## 🗄️ API et base SQLite sur le VPS
Un petit service Node (Express ou Fastify) tourne sur le VPS à côté du site, sous Coolify, avec un volume persistant pour le fichier SQLite. Le site l’appelle sur une route /api/feedback.
Route
Rôle
Accès
POST /api/feedback/sessions
Crée une session, renvoie un identifiant
Public
POST /api/feedback/events
Reçoit un lot d’événements
Public, limité en débit
POST /api/feedback/answers
Enregistre une réponse à une question
Public, limité en débit
POST /api/feedback/sessions/:id/complete
Marque la session terminée
Public
GET /api/feedback/sessions
Liste des sessions avec résumé automatique
Admin, jeton secret
GET /api/feedback/sessions/:id
Détail complet d’une session
Admin, jeton secret
GET /api/feedback/export.json
Export complet pour le récapitulatif
Admin, jeton secret
DELETE /api/feedback/sessions/:id
Supprime la session, ses événements et ses réponses (choix « Quitter et supprimer mes réponses »)
Public, réservé à l’identifiant de session du testeur
Trois tables suffisent :
Table
Colonnes principales
sessions
id, created_at, completed_at, status (en cours, terminée, abandonnée), abandoned_step, scenario (1, 2 ou 3), draw_theme, draw_candidates (JSON), draw_seed, redraw_used, device, viewport, browser, lang, consent_at, nps, one_word
events
id, session_id, ts, type, route, label, meta (JSON)
answers
id, session_id, question_key, question_text, answer_text, rating, ts
Règles de sécurité et de confidentialité :
- Le jeton admin est une variable d’environnement, jamais dans le code du site.
- Limite de débit par adresse IP (adresse non stockée), taille maximale des requêtes et réponses limitée à 2000 caractères.
- Les textes libres sont échappés à l’affichage pour éviter toute injection.
- Une page d’information courte (mentions, finalité, durée de conservation de 12 mois) est liée depuis la popin.
## 🧾 Récapitulatif de chaque avis
Le récap se fait en deux temps, pour que les chiffres restent fiables et que la rédaction reste humaine à valider. 😊
- Récap automatique dans une page admin protégée (/admin/retours) : pour chaque session, scénario, durée, appareil, réussite par tâche, pages vues dans l’ordre, nombre de clics, signaux de friction (clics répétés, retours en arrière, abandon), puis toutes les réponses affichées telles qu’écrites. Aucun texte n’est reformulé, donc rien n’est inventé.
- Récap rédigé par Claude à la demande : tu exportes le fichier export.json depuis la page admin, tu me le donnes ici, et je produis une fiche par avis suivant le modèle ci dessous, puis une synthèse globale. Les citations sont recopiées mot pour mot et les pourcentages calculés sur les sessions réelles.
Modèle de fiche par avis :
Rubrique
Contenu
Profil
Scénario joué, thème et candidats tirés, appareil, durée, note de facilité, note de recommandation
Parcours en une phrase
Les pages vues dans l’ordre, avec les moments de blocage
Réussite par tâche
Réussi, réussi avec difficulté, abandonné
Points de friction
Ce qui a galéré, avec l’événement qui le prouve
Citations clés
2 à 3 verbatims mot pour mot
Besoins identifiés
Besoins exprimés ou déduits, marqués « dit » ou « observé »
Idées d’amélioration
Proposées par le testeur ou par l’analyse
Niveau de confiance
Fiche solide ou fondée sur peu d’éléments
Synthèse globale : taux de réussite par tâche, 5 frictions les plus fréquentes, besoins qui reviennent chez au moins 2 testeurs, et priorités classées par impact.
Option : comme tu utilises Synopsis Discovery, je peux aussi y verser les réponses sous forme d’entretiens et de verbatims pour les thématiser, après ta validation.
## 🚀 Ce qu’il faut donner à Claude Code
Trois choses à donner, dans cet ordre :
- Cette spécification, exportée en Markdown depuis ce document et déposée dans le dépôt sous docs/tests-utilisateurs/SPEC.md.
- Les maquettes, exportées en images et déposées sous docs/tests-utilisateurs/maquettes/.
- Le prompt ci dessous, à coller tel quel dans Claude Code, lancé à la racine du projet elections2027.
Critères pour valider avant la prod :
- La popin apparaît une seule fois et respecte les choix « Plus tard » et « Non merci ».
- Rien n’est envoyé au serveur avant le clic sur « Oui ».
- Les 3 scénarios se jouent de bout en bout sur mobile et sur ordinateur.
- Une session complète apparaît dans /admin/retours avec son parcours et ses réponses.
- L’export export.json se télécharge et contient toutes les sessions.

