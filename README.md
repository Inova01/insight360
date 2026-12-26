# Insight360

Média sportif indépendant : site éditorial, espace résultats sportifs internationaux et Studio d'administration pour Denizard Choumy.

## Démarrage local

Prérequis : Node.js 24 ou version compatible récente avec `node:sqlite` et Git pour la publication du code. Aucune dépendance npm externe.

```sh
npm ci
npm start
```

Sous Windows, le fichier `START_INSIGHT360.cmd` construit et lance également le serveur.

- Site : http://127.0.0.1:8784/
- Studio : http://127.0.0.1:8784/admin

Les modifications dans le Studio sont conservées dans `local-data/cms.sqlite` et `local-data/media/`. Ce dossier est exclu de Git. Le serveur local emploie une identité propriétaire de test, sans mot de passe, et écoute uniquement sur 127.0.0.1. **Ne jamais l'exposer à Internet, ni l'utiliser en production.**

Si le port est déjà utilisé, fermez l'ancien serveur ou changez le port. Dans PowerShell : `$env:PORT = '8785'; npm start`.

## Fonctionnalités

- Site éditorial responsive : rubriques, articles, recherche, favoris, chroniques et résultats sportifs.
- Studio : création, édition, brouillons, publication programmée, mise à la une, médias, catégories, identité visuelle, paramètres et référencement.
- Modération des commentaires, newsletter (collecte et export CSV), statistiques de vues, sauvegarde JSON et rôles propriétaire, administrateur et rédacteur.
- API sportive : TheSportsDB et API-Football. Aucune clé privée n'est incluse. Les données sportives peuvent être limitées selon l'offre choisie ; la couverture mondiale exhaustive et le direct ne sont pas garantis.
- Les textes de démonstration peuvent être masqués depuis le Studio. La newsletter n'est pas connectée à un service d'envoi.

## Configurer les résultats

Copiez `.env.example` vers `.env` et renseignez vos clés auprès des fournisseurs, si vous en avez. Démarrez ensuite avec `npm run start:env` (le mode sans clé reste limité aux données publiques disponibles).

- API-Football : https://www.api-football.com/
- TheSportsDB : https://www.thesportsdb.com/

Les secrets restent côté serveur. Vérifiez les droits de réutilisation commerciale des données sportives, images et autres contenus avant de mettre le site en ligne.

## Organisation du dépôt

| Chemin | Rôle |
|---|---|
| `dist/` | Sources HTML, CSS, JS, articles de démonstration, interface publique et Studio |
| `server/cms-worker.mjs` | API et autorisations du CMS |
| `server/scores-worker.mjs` | API et normalisation des résultats sportifs |
| `server/local-storage.mjs` | Adaptateur SQLite et stockage des médias pour le mode local |
| `drizzle/` | Migration SQL de la base de données |
| `build-worker.mjs` | Génération du Worker autonome dans `dist/server/index.js` |
| `local-server.mjs` | Serveur de développement local uniquement |
| `verify*` | Tests automatisés |
| `.github/workflows/ci.yml` | Tests automatiques lors des push et pull requests |

## Tests

```sh
npm test
```

La commande construit le Worker et lance les tests éditoriaux, les tests des fournisseurs sportifs simulés et les tests d'intégration du CMS (SQLite, rôles, publication, médias, commentaires, paramètres, SEO, etc.). Aucun appel API payant n'est requis.

## Publier le code sur GitHub

1. Créez un nouveau dépôt vide nommé `insight360` sur https://github.com/new. Un dépôt privé est conseillé jusqu'à validation des droits de publication.
2. Ouvrez un terminal dans le dossier extrait, celui qui contient ce README.
3. Exécutez ces commandes en remplaçant VOTRE-COMPTE par votre identifiant GitHub :

```sh
git init
git add .
git commit -m "Initial commit - Insight360"
git branch -M main
git remote add origin https://github.com/VOTRE-COMPTE/insight360.git
git push -u origin main
```

Vous pouvez également utiliser GitHub Desktop (Add local repository, puis Publish repository). Ne publiez jamais les fichiers `.env`, les données locales ou les identifiants.

## Hébergement public et administration

Un dépôt GitHub héberge le code source, pas le serveur Node.js ni la base de données. GitHub Pages peut servir une vitrine statique mais ne peut pas faire fonctionner ce CMS ni son API serveur.

Le Worker existant a été conçu pour un environnement hébergé avec bindings `DB` (D1), `BUCKET` (R2), et une identité authentifiée fournie par une passerelle de confiance. Il utilise les secrets `CMS_OWNER_EMAIL`, éventuellement `CMS_DENIZARD_EMAIL`, et les clés sportives facultatives. L'identité de l'ancien projet hébergé est volontairement exclue du dépôt.

Pour un hébergement Hostinger ou autre serveur Node.js en production, il faudra intégrer une authentification réelle, des sessions sécurisées et des autorisations vérifiées côté serveur, adapter le stockage et configurer HTTPS, secrets, sauvegardes et déploiement. Les en-têtes d'identité ne doivent jamais être acceptés directement depuis un client public. Le serveur de développement n'est pas un point d'entrée de production. L'accès privé de Denizard reste à configurer avec son adresse e-mail.

Aucune licence de redistribution n'a été choisie dans ce dépôt : le propriétaire du projet doit déterminer les conditions de diffusion du code et des contenus.

## Insight360 TV et dons

Dans le Studio, les administrateurs peuvent ajouter une vidéo dans **Insight360 TV**, choisir son format (vidéo, direct, replay, Short/Reel), sa couverture, une date de direct facultative et son statut. Le lecteur officiel est chargé seulement sur action du visiteur. TikTok Live et certains liens courts ouvrent leur source ; la disponibilité du lecteur dépend de la plateforme et de ses droits.

Le menu **Dons & soutien** permet de renseigner publiquement les coordonnées de réception des dons. Laissez les champs vides si non configurés. Ne publiez jamais de secret, de code PIN, de données de carte ou de code de retrait. Le site ne traite et ne conserve aucun paiement.

Le site statique GitHub Pages peut afficher des données publiées en renseignant `dist/videos.json` (tableau de `{id,title,url,kind,status,description,image,eventAt,featured}`, statut `published`) et `dist/donations.json` (objet avec les champs `donationMessage`, `donationPaypal`, `donationZelle`, `donationCashapp`, `donationWesternunion`, `donationMoncash`, `donationNatcash`, `donationSogebank`, `donationUnibank`, `donationBnc`). Ces fichiers sont publics : y inscrire uniquement des contenus et des coordonnées expressément autorisés pour diffusion. Le Studio et sa base de données ne sont pas déployés sur GitHub Pages.

## Sport 360 — rédaction et données sportives

Le centre Sport 360 réunit les classements, calendriers, fiches équipes/joueurs, effectifs, statistiques de matchs, mercato, Grenadiers et podcasts. Les cinq grands championnats européens disposent de filtres de saison. Le Match Center reste disponible pour les autres compétitions. TheSportsDB gratuit peut ne retourner que des listes partielles. Une clé SPORTSDB_API_KEY étend la couverture selon l'abonnement ; API_FOOTBALL_KEY active les classements et statistiques football selon les identifiants du fournisseur, ainsi que les transferts par club. Les clés restent exclusivement sur le serveur.

Le Studio > Rédaction sportive permet de publier des flashs urgents (avec expiration facultative), transferts sourcés (confirmés ou rumeurs), nouvelles des Grenadiers, rendez-vous et podcasts (fichier audio de la médiathèque, lien audio HTTPS, ou lien vers l'épisode). Les brouillons ne sont pas publics. La vitrine statique lit uniquement les contenus publiés dans dist/sportsdesk.json (tableau d'objets avec id, kind, title, status et champs optionnels summary, body, sourceUrl, image, audio, eventAt, expiresAt, publishedAt, featured, transferStatus). Ne jamais y mettre de contenu privé, de clé ni de brouillon. La publication dynamique nécessite un hébergement sécurisé du CMS ; les clés premium ne sont pas disponibles sur GitHub Pages.

## Communauté Insight360

Le site public propose un profil local (nom/pseudo, présentation), les équipes et ligues suivies, des sondages de démonstration avec un vote conservé uniquement sur l'appareil, les alertes de la rédaction, les éditions de newsletter et les liens de partage WhatsApp, Facebook, X et partage natif. Aucun compteur public n'est inventé. Sur GitHub Pages, les comptes, les votes et réactions partagés, les commentaires et l'inscription e-mail ne sont pas disponibles. Les contenus publics statiques peuvent être renseignés dans dist/community.json (tableau de publications : id, kind poll/alert/issue, title, body, options pour les sondages, status published, publishedAt, endsAt, featured, link).

Sur le serveur, /api/community utilise des comptes lecteurs séparés des accès au Studio, un mot de passe de 12 caractères minimum, PBKDF2-HMAC-SHA256 (600 000 itérations, sel aléatoire par utilisateur), des sessions aléatoires dont seul le condensat est conservé, cookies HttpOnly/SameSite=Strict/Secure sur HTTPS, validation d'origine et modération. Le serveur de test accepte HTTP uniquement lorsque COMMUNITY_LOCAL=1 et l'hôte est localhost ou 127.0.0.1 ; il ne doit jamais être exposé sur Internet. Avant production : HTTPS, protection distribuée contre les abus, revue de sécurité, sauvegarde, politique de confidentialité et processus de récupération/suppression des comptes à définir. Aucune donnée privée ni clé ne doit être publiée.

Le Studio > Communauté permet de gérer et publier les sondages, alertes et éditions hebdomadaires et de suspendre/réactiver les comptes lecteurs. Le module Commentaires modère les contributions des membres, le module Newsletter gère les opt-ins et exporte les adresses. L'envoi automatique par e-mail nécessite un fournisseur d'envoi, une adresse expéditrice vérifiée, la confirmation des inscriptions, un mécanisme de désinscription et une configuration d'envoi hebdomadaire. Les notifications navigateur ne sont proposées que sur demande du lecteur et lorsque le site est ouvert (aucun push en arrière-plan sans infrastructure dédiée).


## Monétisation (partie 3)

Le site présente les quatre rubriques Advertising, Partenaires & sponsors, Premium et Supporters. Le Studio (Monétisation) permet de créer et dater les campagnes, sélectionner leur emplacement (accueil, résultats, articles, pied de page), publier les partenaires, offres et niveaux de soutien, et suivre les demandes commerciales. Les prix sont libres et informatifs ; aucun partenaire ni tarif n’est inventé.

Les comptes lecteurs disposent de deux droits indépendants et révocables : Premium et Supporter, attribués manuellement par un administrateur après confirmation d'un paiement externe. Les articles Premium sont marqués dans le formulaire de publication ; le résumé reste public, tandis que le texte, les commentaires et les vidéos MP4 importées en mode privé sont accessibles uniquement aux membres Premium actifs. Les méthodes de don existantes restent configurables dans Dons & soutien. Aucun abonnement récurrent, encaissement ou rapprochement bancaire automatique n’est connecté.

GitHub Pages publie uniquement l’interface publique : les fonctions de gestion, les formulaires sécurisés, les droits membres et les médias privés exigent le serveur et une authentification de production. Ne publiez pas le serveur de développement local (identité de test). Configurez les tarifs, les offres, les coordonnées de réception autorisées et un prestataire de paiement avant une mise en vente réelle. Les demandes commerciales ne sont jamais exportées dans la version statique.


## Studio de gestion (partie 4)

Le Studio privé comprend désormais un calendrier mensuel et un agenda des articles, vidéos, contenus sportifs, alertes, missions et campagnes. Le propriétaire et Denizard (administrateur configuré côté hébergement) peuvent attribuer les missions et les brouillons à des collaborateurs autorisés ; les rédacteurs gèrent les brouillons accessibles et soumettent l'avancement à validation. Seul le propriétaire peut nommer des administrateurs. Les comptes d'hébergement réservés ne peuvent pas être modifiés dans le Studio.

Les programmations deviennent publiques à partir de leur date UTC, à la lecture du serveur, sans cron nécessaire. La date affichée dans le Studio utilise le fuseau du navigateur. Les alertes programmées alimentent la communauté et le compteur d'alertes ; les notifications du navigateur sont limitées aux pages ouvertes et à l'autorisation du lecteur.

Le registre de contributions permet l'enregistrement manuel, le statut, le montant exact par devise, la date et l'export CSV. Les totaux n'incluent que les lignes confirmées. Aucune donnée de carte ou clé de paiement ne doit y figurer. La gestion des accès Premium / Supporter reste séparée du paiement ; aucune facturation récurrente ni collecte automatique n'est activée.

L'audience mesure les chargements de page, les ouvertures d'articles et les impressions visibles et clics des publicités sur le serveur. Les données sont agrégées (sans identification individuelle) et indicatives ; ni visiteurs uniques, ni mesures certifiées, ni collecte depuis GitHub Pages. Installer la migration `drizzle/0001_studio.sql` sur une base existante de production ; le serveur SQLite local l'applique automatiquement et de façon idempotente.

Le SEO inclut URL canonique, titre, description, métadonnées sociales, données structurées NewsArticle, sitemap dynamique, robots.txt et code de vérification Search Console. Le contenu Premium n'est jamais rendu dans le HTML public ni le sitemap. Le Studio et le serveur local portent des directives de non-indexation. Le sitemap statique GitHub Pages ne contient que la page publique, pas les brouillons ni le Studio. Vérifier le domaine et soumettre le sitemap dans Google Search Console après déploiement ; l'indexation et le classement ne sont pas garantis.

Le site public GitHub Pages est statique et ne peut pas exécuter le Studio. Le serveur local est uniquement un mode de développement (identité de test, boucle locale) : ne pas le rendre public. Pour la production, utiliser un hébergement avec authentification fiable et contrôles des rôles, base et stockage persistants, HTTPS et migrations. Les secrets et fichiers de données ne sont pas versionnés.
