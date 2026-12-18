// Migration des sous thèmes (ticket 110) : chaque mesure est rangée dans la liste fermée de son thème.
// Usage (depuis 05_site) : node maj/migrer-sous-themes.mjs
// 1. écrit les listes dans data/themes/<slug>.json ;
// 2. remplace le sous_theme de chaque mesure de data/mesures/<id>.json ;
// 3. écrit la table de correspondance 00_cadrage/sous_themes_correspondance.md.
// Script à usage unique, gardé pour la traçabilité : relancé sur des données déjà migrées, il ne change rien.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(ICI, '..', 'data');
const CADRAGE = path.join(ICI, '..', '..', '00_cadrage');

export const LISTES = {
  education: ['École', 'Enseignants', 'Orientation et formation professionnelle', 'Enseignement supérieur et recherche'],
  ecologie: ['Énergie', 'Transports', 'Agriculture et alimentation', 'Climat et biodiversité'],
  pouvoir_achat: ['Salaires et revenus', 'Impôts et taxes', 'Prix et énergie', 'Aides et prestations sociales'],
  travail: ['Retraites', 'Emploi et chômage', 'Temps et conditions de travail', 'Entreprises et industrie'],
  sante: ['Accès aux soins', 'Hôpital', 'Assurance maladie et médicaments', 'Prévention et santé publique'],
  logement: ['Construction et logement social', 'Location et loyers', 'Accession à la propriété', 'Rénovation et mal logement'],
  securite: ['Police et gendarmerie', 'Justice', 'Prisons', 'Délinquance et trafics'],
  immigration: ['Asile', 'Séjour et nationalité', 'Frontières et éloignements', 'Intégration et droits'],
  institutions: ['Référendum et participation', 'Constitution et élections', 'État et collectivités', 'Éthique et transparence'],
  europe: ['Union européenne', 'Défense', 'Commerce et économie', 'Diplomatie'],
};

// Ancien libellé -> nouveau sous thème, thème par thème.
export const CORRESPONDANCE = {
  education: {
    'École en milieu rural': 'École', 'École': 'École', 'Discipline': 'École', 'Programmes': 'École', "Organisation de l'école": 'École', 'Organisation': 'École',
    'Pédagogie': 'École', 'Évaluation': 'École', 'Jeunesse': 'École', 'Violences sexistes et sexuelles': 'École', 'Baccalauréat': 'École',
    'Durée de la scolarité': 'École', 'Contenus': 'École', 'Examens': 'École', 'Rythmes scolaires': 'École', 'Bâtiments scolaires': 'École',
    'Collège': 'École', 'Égalité des chances': 'École',
    'Enseignants': 'Enseignants',
    'Orientation': 'Orientation et formation professionnelle', 'Formation': 'Orientation et formation professionnelle',
    'Formation des jeunes': 'Orientation et formation professionnelle', 'Formation agricole': 'Orientation et formation professionnelle',
    'Lycée et orientation': 'Orientation et formation professionnelle', 'Voie professionnelle': 'Orientation et formation professionnelle',
    'Accès au supérieur': 'Orientation et formation professionnelle',
    'Enseignement supérieur': 'Enseignement supérieur et recherche', 'Recherche': 'Enseignement supérieur et recherche',
  },
  ecologie: {
    'Normes environnementales': 'Climat et biodiversité', 'Énergie': 'Énergie', 'Énergies renouvelables': 'Énergie', 'Nucléaire': 'Énergie', 'Rénovation': 'Énergie', 'Rénovation énergétique': 'Énergie',
    'Transports': 'Transports',
    'Agriculture': 'Agriculture et alimentation', 'Agriculture et élevage': 'Agriculture et alimentation', 'Alimentation': 'Agriculture et alimentation',
    'Pesticides': 'Agriculture et alimentation',
    'Climat': 'Climat et biodiversité', 'Eau': 'Climat et biodiversité', 'Biodiversité': 'Climat et biodiversité', 'Adaptation': 'Climat et biodiversité',
    'Adaptation au climat': 'Climat et biodiversité', 'Fiscalité': 'Climat et biodiversité', 'Politique industrielle': 'Climat et biodiversité',
    'Sols': 'Climat et biodiversité', 'Sols et urbanisme': 'Climat et biodiversité', 'Forêts': 'Climat et biodiversité',
    'Démocratie environnementale': 'Climat et biodiversité', 'Évaluation': 'Climat et biodiversité', 'Pollution': 'Climat et biodiversité',
    'Planification': 'Climat et biodiversité', 'Déchets': 'Climat et biodiversité', 'Consommation': 'Climat et biodiversité',
    'Condition animale': 'Climat et biodiversité', 'Gouvernance écologique': 'Climat et biodiversité',
  },
  pouvoir_achat: {
    'Retraités': 'Salaires et revenus', 'Salaires': 'Salaires et revenus', 'Revenus': 'Salaires et revenus',
    'Fiscalité': 'Impôts et taxes', 'Impôts': 'Impôts et taxes', 'Succession': 'Impôts et taxes',
    'Énergie': 'Prix et énergie', 'Carburants': 'Prix et énergie', 'Prix': 'Prix et énergie', 'Eau': 'Prix et énergie', 'Consommation': 'Prix et énergie',
    'Commerce': 'Prix et énergie', 'Transports': 'Prix et énergie', 'Énergie et carburants': 'Prix et énergie', 'Banques': 'Prix et énergie',
    'Production': 'Prix et énergie', 'Électricité': 'Prix et énergie', 'Vie chère outre-mer': 'Prix et énergie',
    'Famille': 'Aides et prestations sociales', 'Familles': 'Aides et prestations sociales', 'Minima sociaux': 'Aides et prestations sociales',
    'Pauvreté': 'Aides et prestations sociales', 'Endettement': 'Aides et prestations sociales',
  },
  travail: {
    'Assurance chômage': 'Emploi et chômage', 'Retraites': 'Retraites', 'Cumul emploi-retraite': 'Retraites', 'Démographie': 'Retraites',
    'Emploi': 'Emploi et chômage', 'Chômage': 'Emploi et chômage', 'Contrat de travail': 'Emploi et chômage', 'Contrats de travail': 'Emploi et chômage',
    'Droits et devoirs': 'Emploi et chômage', 'Emploi et industrie': 'Emploi et chômage', 'Emploi des jeunes': 'Emploi et chômage',
    'Emploi des seniors': 'Emploi et chômage', 'Formation et emploi': 'Emploi et chômage', 'Formation': 'Emploi et chômage',
    'Métiers manuels': 'Emploi et chômage', 'Minima sociaux': 'Emploi et chômage', 'Travail domestique': 'Emploi et chômage',
    'Temps de travail': 'Temps et conditions de travail', 'Horaires': 'Temps et conditions de travail', 'Temps partiel': 'Temps et conditions de travail',
    'Conditions de travail': 'Temps et conditions de travail', 'Santé au travail': 'Temps et conditions de travail',
    'Congés parentaux': 'Temps et conditions de travail', 'Droit du travail': 'Temps et conditions de travail', 'Dialogue social': 'Temps et conditions de travail',
    'Salaires': 'Temps et conditions de travail', 'Revenus du travail': 'Temps et conditions de travail',
    'Industrie': 'Entreprises et industrie', 'Entreprises': 'Entreprises et industrie', 'Aides aux entreprises': 'Entreprises et industrie',
    'Statut des entreprises': 'Entreprises et industrie', 'Coût du travail': 'Entreprises et industrie', 'Agriculture': 'Entreprises et industrie',
  },
  sante: {
    "Accès à l'hôpital": 'Hôpital', 'Accès aux soins': 'Accès aux soins', 'Déserts médicaux': 'Accès aux soins', 'Formation': 'Accès aux soins', 'Santé reproductive': 'Accès aux soins',
    'Médecines alternatives': 'Accès aux soins', 'Grand âge et petite enfance': 'Accès aux soins',
    'Hôpital': 'Hôpital', 'Hôpital et cliniques': 'Hôpital', 'Organisation': 'Hôpital', 'Organisation des soins': 'Hôpital',
    'Assurance maladie': 'Assurance maladie et médicaments', 'Financement': 'Assurance maladie et médicaments', 'Arrêts maladie': 'Assurance maladie et médicaments',
    'Coût des soins': 'Assurance maladie et médicaments', 'Médicament': 'Assurance maladie et médicaments', 'Médicaments': 'Assurance maladie et médicaments',
    'Remboursement': 'Assurance maladie et médicaments', 'Handicap': 'Assurance maladie et médicaments',
    'Prévention': 'Prévention et santé publique', 'Santé mentale': 'Prévention et santé publique', 'Alimentation': 'Prévention et santé publique',
    'Chaleur et santé': 'Prévention et santé publique', 'Santé environnementale': 'Prévention et santé publique', 'Santé publique': 'Prévention et santé publique',
    'Libertés et santé': 'Prévention et santé publique', 'Système de santé': 'Prévention et santé publique', 'Évaluation': 'Prévention et santé publique',
    'Transparence': 'Prévention et santé publique', 'Démocratie sanitaire': 'Prévention et santé publique',
  },
  logement: {
    'Construction et accession à la propriété': 'Accession à la propriété', 'Fiscalité immobilière': 'Location et loyers', 'Rénovation': 'Rénovation et mal logement', 'Construction': 'Construction et logement social', 'Logement social': 'Construction et logement social', 'Financement': 'Construction et logement social',
    'Logement rural': 'Construction et logement social', 'Normes': 'Construction et logement social', 'Urbanisme': 'Construction et logement social',
    'Jeunes': 'Construction et logement social',
    'Location': 'Location et loyers', 'Loyers': 'Location et loyers', 'Location et DPE': 'Location et loyers', 'Logements vacants': 'Location et loyers',
    'Aides au logement': 'Location et loyers', 'Fiscalité du logement': 'Location et loyers',
    'Accession à la propriété': 'Accession à la propriété', 'Accession': 'Accession à la propriété',
    'Rénovation énergétique': 'Rénovation et mal logement', 'Sans-abrisme': 'Rénovation et mal logement', 'Aides': 'Rénovation et mal logement',
  },
  securite: {
    'Contrôle de la force publique': 'Police et gendarmerie', 'Peines': 'Justice', "Protection de l'enfance": 'Justice', 'Police': 'Police et gendarmerie', "Forces de l'ordre": 'Police et gendarmerie', 'Contrôle de la police': 'Police et gendarmerie',
    'Police de proximité': 'Police et gendarmerie', 'Enquêtes': 'Police et gendarmerie', 'Ordre public': 'Police et gendarmerie',
    'Sécurité civile': 'Police et gendarmerie', 'Défense': 'Police et gendarmerie', 'Gestion de crise': 'Police et gendarmerie',
    'Justice': 'Justice', 'Justice pénale': 'Justice', 'Justice des mineurs': 'Justice', 'Mineurs': 'Justice', 'Violences': 'Justice',
    'Violences sexuelles': 'Justice', 'Transparence': 'Justice', 'Islamisme': 'Justice', 'Laïcité': 'Justice', 'Libertés publiques': 'Justice',
    'Prisons': 'Prisons',
    'Narcotrafic': 'Délinquance et trafics', 'Délinquance': 'Délinquance et trafics', 'Drogues': 'Délinquance et trafics', 'Addictions': 'Délinquance et trafics',
  },
  immigration: {
    'Séjour irrégulier': 'Séjour et nationalité', 'Asile': 'Asile',
    'Nationalité': 'Séjour et nationalité', 'Immigration légale': 'Séjour et nationalité', 'Regroupement familial': 'Séjour et nationalité',
    'Régularisation': 'Séjour et nationalité', 'Régularisations': 'Séjour et nationalité', 'Immigration de travail': 'Séjour et nationalité',
    'Accords bilatéraux': 'Séjour et nationalité', 'Accords internationaux': 'Séjour et nationalité', 'Flux migratoires': 'Séjour et nationalité',
    'Référendum': 'Séjour et nationalité', 'Évaluation': 'Séjour et nationalité', 'Statistiques': 'Séjour et nationalité', 'Méthode': 'Séjour et nationalité',
    'Éloignement': 'Frontières et éloignements', 'Éloignements': 'Frontières et éloignements', 'Expulsions': 'Frontières et éloignements',
    'Frontières': 'Frontières et éloignements', 'Contrôle': 'Frontières et éloignements', 'Visas': 'Frontières et éloignements',
    'Séjour': 'Frontières et éloignements', 'Droit applicable': 'Frontières et éloignements', 'Coopération': 'Frontières et éloignements',
    'Droits des étrangers': 'Intégration et droits', 'Droits sociaux': 'Intégration et droits', 'Droits sociaux et asile': 'Intégration et droits',
    'Préférence nationale': 'Intégration et droits', 'Priorité nationale': 'Intégration et droits', 'Prestations': 'Intégration et droits',
    'Dépenses publiques': 'Intégration et droits', 'Accueil': 'Intégration et droits',
  },
  institutions: {
    'Référendum': 'Référendum et participation', 'Démocratie directe': 'Référendum et participation', 'Démocratie participative': 'Référendum et participation',
    'Participation citoyenne': 'Référendum et participation',
    'Constitution': 'Constitution et élections', 'Réforme constitutionnelle': 'Constitution et élections', 'Conseil constitutionnel': 'Constitution et élections',
    'Mode de scrutin': 'Constitution et élections', 'Modes de scrutin': 'Constitution et élections', 'Parlement': 'Constitution et élections',
    'Présidence': 'Constitution et élections', 'Régime politique': 'Constitution et élections', 'Séparation des pouvoirs': 'Constitution et élections',
    'Représentation': 'Constitution et élections', 'Mandats': 'Constitution et élections', 'Méthode de gouvernement': 'Constitution et élections',
    'Droit de vote': 'Constitution et élections', 'Participation': 'Constitution et élections', 'Libertés publiques': 'Constitution et élections',
    'Libertés numériques': 'Constitution et élections', 'Statut des animaux': 'Constitution et élections',
    'Collectivités': 'État et collectivités', 'Collectivités locales': 'État et collectivités', 'Décentralisation': 'État et collectivités',
    'Organisation territoriale': 'État et collectivités', 'Finances locales': 'État et collectivités', "Organisation de l'État": 'État et collectivités',
    'État': 'État et collectivités', 'Administration': 'État et collectivités', 'Simplification': 'État et collectivités', "Réforme de l'État": 'État et collectivités',
    'Organisation du gouvernement': 'État et collectivités', 'Budget': 'État et collectivités', "Budget de l'État": 'État et collectivités',
    'Finances publiques': 'État et collectivités', 'Lois de programmation': 'État et collectivités', 'Médias': 'État et collectivités',
    'Gouvernance environnementale': 'État et collectivités',
    'Éthique': 'Éthique et transparence', 'Éthique publique': 'Éthique et transparence', 'Transparence': 'Éthique et transparence',
    'Probité': 'Éthique et transparence', 'Élus': 'Éthique et transparence',
  },
  europe: {
    'Schengen': 'Union européenne', 'Normes européennes': 'Union européenne', 'PAC': 'Commerce et économie', 'Union européenne': 'Union européenne', "Appartenance à l'UE": 'Union européenne', "Place dans l'UE": 'Union européenne', 'Souveraineté': 'Union européenne',
    'Traités': 'Union européenne', 'Traités européens': 'Union européenne', "Fonctionnement de l'UE": 'Union européenne', 'Gouvernance européenne': 'Union européenne',
    'Institutions européennes': 'Union européenne', 'Construction européenne': 'Union européenne', 'Élargissement': 'Union européenne',
    'Droit européen': 'Union européenne', 'Normes': 'Union européenne', 'Budget européen': 'Union européenne', 'Budget': 'Union européenne',
    'Défense': 'Défense', 'Défense européenne': 'Défense',
    'Commerce': 'Commerce et économie', 'Commerce et climat': 'Commerce et économie', 'Commerce et énergie': 'Commerce et économie',
    'Économie': 'Commerce et économie', 'Finance': 'Commerce et économie', 'Marché unique': 'Commerce et économie', 'Monnaie': 'Commerce et économie',
    'Numérique': 'Commerce et économie', 'Énergie': 'Commerce et économie', 'Énergie et normes': 'Commerce et économie', 'Règles budgétaires': 'Commerce et économie',
    'Ukraine': 'Diplomatie', 'Relations internationales': 'Diplomatie', 'Relations extérieures': 'Diplomatie', 'International': 'Diplomatie',
  },
};

// Exceptions mesure par mesure (règle de l'effet principal, ou même mesure rangée de la même façon pour tous).
// Clef : « <id candidat>/<thème>/<texte de la mesure, début> ».
export const EXCEPTIONS = [
  { id: 'le_pen_marine', theme: 'pouvoir_achat', debut: 'Accorder une part fiscale', vers: 'Impôts et taxes', raison: 'effet principal : une baisse d\'impôt sur le revenu' },
  { id: 'tondelier_marine', theme: 'education', debut: 'Remplacer Parcoursup', vers: 'Orientation et formation professionnelle', raison: 'toutes les mesures sur Parcoursup vont dans Orientation' },
  { id: 'ruffin_francois', theme: 'education', debut: 'Remplacer Parcoursup', vers: 'Orientation et formation professionnelle', raison: 'toutes les mesures sur Parcoursup vont dans Orientation' },
  { id: 'durif_sylvain', theme: 'securite', debut: 'Supprimer les prisons', vers: 'Prisons', raison: 'effet principal : les prisons' },
  { id: 'philippe_edouard', theme: 'institutions', debut: 'Inscrire dans la Constitution, par référendum, une règle d\'or', vers: 'État et collectivités', raison: 'toutes les « règles d\'or » des déficits vont dans État et collectivités' },
  { id: 'melenchon_jean_luc', theme: 'sante', debut: 'Rembourser les séances de psychothérapie', vers: 'Assurance maladie et médicaments', raison: 'effet principal : un remboursement' },
  { id: 'mikolajczak_antoine', theme: 'logement', debut: 'Adapter le bâti des logements sociaux', vers: 'Rénovation et mal logement', raison: 'effet principal : des travaux sur des logements existants' },
  { id: 'cheve_joel', theme: 'europe', debut: 'Faire ratifier les traités internationaux', vers: 'Diplomatie', raison: 'traités internationaux, pas seulement européens' },
];

const exception = (id, theme, texte) => EXCEPTIONS.find((e) => e.id === id && e.theme === theme && texte.startsWith(e.debut));

export function nouveauSousTheme(id, theme, mesure) {
  const liste = LISTES[theme];
  if (liste.includes(mesure.sous_theme)) {
    const e = exception(id, theme, mesure.texte);
    return e ? e.vers : mesure.sous_theme;
  }
  const e = exception(id, theme, mesure.texte);
  if (e) return e.vers;
  return CORRESPONDANCE[theme]?.[mesure.sous_theme] ?? null;
}

function migrer() {
  const lignes = {};
  const inconnus = [];
  const dossierM = path.join(DATA, 'mesures');
  for (const f of fs.readdirSync(dossierM).filter((n) => n.endsWith('.json')).sort()) {
    const p = path.join(dossierM, f);
    const brut = fs.readFileSync(p, 'utf8');
    const m = JSON.parse(brut);
    const nouveaux = [];
    for (const [theme, liste] of Object.entries(m.themes || {})) for (const x of liste) {
      const ancien = x.sous_theme;
      const nouveau = nouveauSousTheme(m.id, theme, x);
      if (!nouveau) { inconnus.push(`${m.id}/${theme} : « ${ancien} »`); continue; }
      const e = exception(m.id, theme, x.texte);
      const cle = `${theme}|${ancien}|${nouveau}|${e ? `${m.id} : ${e.raison}` : ''}`;
      lignes[cle] = (lignes[cle] || 0) + 1;
      nouveaux.push(nouveau);
    }
    // Remplacement en place, dans l'ordre du fichier, pour garder la mise en forme d'origine.
    let k = 0;
    const sortie = brut.replace(/("sous_theme"\s*:\s*)"(?:[^"\\]|\\.)*"/g, (tout, debut) => (k < nouveaux.length ? `${debut}${JSON.stringify(nouveaux[k++])}` : tout));
    if (k !== nouveaux.length) throw new Error(`${f} : ${k} libellés trouvés pour ${nouveaux.length} mesures`);
    fs.writeFileSync(p, sortie);
  }
  for (const [slug, liste] of Object.entries(LISTES)) {
    const p = path.join(DATA, 'themes', `${slug}.json`);
    const brut = fs.readFileSync(p, 'utf8');
    fs.writeFileSync(p, brut.replace(/"sous_themes"\s*:\s*\[[^\]]*\]/, `"sous_themes": ${JSON.stringify(liste).replace(/","/g, '", "')}`));
  }
  if (inconnus.length) console.log('⚠️  Libellés sans correspondance :\n - ' + inconnus.join('\n - '));
  return lignes;
}

function tableMarkdown(lignes) {
  const NOMS = { education: 'Éducation', ecologie: 'Écologie et énergie', pouvoir_achat: "Pouvoir d'achat", travail: 'Travail et emploi', sante: 'Santé', logement: 'Logement', securite: 'Sécurité et justice', immigration: 'Immigration et intégration', institutions: 'Institutions et démocratie', europe: 'Europe et international' };
  const out = [
    '# Table de correspondance des sous thèmes (ticket 110)',
    '',
    'Chaque thème a au plus 4 sous thèmes, fixés à l\'avance, les mêmes pour tous les candidats. Chaque mesure est rangée dans un seul sous thème.',
    '',
    '## Règle de rangement',
    '',
    '1. Une mesure va dans le sous thème qui décrit **l\'effet principal annoncé par le candidat**. Exemple : une part fiscale en plus pour les familles va dans « Impôts et taxes », un bouclier sur le prix de l\'eau va dans « Prix et énergie ».',
    '2. Deux mesures proches sont rangées dans le même sous thème, quel que soit le candidat (par exemple toutes les mesures sur Parcoursup vont dans « Orientation et formation professionnelle »).',
    '3. Une mesure qui ne rentre dans aucun sous thème va dans le plus proche et elle est signalée à Anne. On ne crée jamais de cinquième sous thème sans son accord.',
    '4. Le site refuse à la génération toute mesure dont le sous thème est vide ou hors liste (« Points à vérifier »).',
    '',
    '## Listes par thème',
    '',
    ...Object.entries(LISTES).map(([s, l]) => `- ${NOMS[s]} : ${l.join(', ')}.`),
    '',
    '## Correspondance appliquée aux mesures existantes',
    '',
    'Colonne « Mesures » : nombre de mesures concernées. Une ligne avec une précision est une exception, rangée selon la règle de l\'effet principal.',
  ];
  for (const slug of Object.keys(LISTES)) {
    out.push('', `### ${NOMS[slug]}`, '', '| Ancien libellé | Thème | Nouveau sous thème | Mesures |', '| --- | --- | --- | --- |');
    const l = Object.entries(lignes).map(([k, n]) => [...k.split('|'), n]).filter((r) => r[0] === slug)
      .sort((a, b) => LISTES[slug].indexOf(a[2]) - LISTES[slug].indexOf(b[2]) || a[1].localeCompare(b[1], 'fr'));
    for (const [, ancien, nouveau, note, n] of l) out.push(`| ${ancien}${note ? ` (${note})` : ''} | ${NOMS[slug]} | ${nouveau} | ${n} |`);
  }
  return out.join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const lignes = migrer();
  if (Object.keys(lignes).some((k) => k.split('|')[1] !== k.split('|')[2])) fs.writeFileSync(path.join(CADRAGE, 'sous_themes_correspondance.md'), tableMarkdown(lignes));
  console.log('🗂️  Migration terminée, table écrite dans 00_cadrage/sous_themes_correspondance.md');
}
