# Dust & Dollars

Idle game western parodique, dans l'esprit de Cookie Clicker. Abats des bandits, bâtis ta ville, deviens le plus riche de l'Ouest.

Jeu web gratuit, entre amis, sans pub ni compte : tout est sauvegardé dans le navigateur, avec une synchro facultative entre appareils.
La conception complète (règles, chiffres, feuille de route) est dans [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

## Jouer en local

Il faut [Node.js](https://nodejs.org/) 22 ou plus récent.

```bash
npm install      # une seule fois
npm run dev      # puis ouvrir l'adresse affichée (http://localhost:5173)
```

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement, rechargement à chaud, mode debug actif |
| `npm test` | tests unitaires et simulation d'équilibrage |
| `npm run sim` | rapport détaillé de la simulation (rythme des 3 profils de joueur) |
| `npm run sim:villes` | durée et arbre de prestige de 10 villes successives (≈ 30 s) |
| `npm run build` | vérification des types et version de production dans `dist/` |
| `npm run preview` | sert la version de production en local |

### Mode debug

- En développement, il est actif d'office : bouton 🐞 en haut à gauche (ajout de dollars, vitesse ×10 / ×100, remise à zéro).
- En production, taper **yeehaw** au clavier pour l'activer.
- Le panneau debug déclenche chaque événement (« Déclencher ») et l'enlèvement d'un allié au choix (« Enlever… »).
- « Absence 1 h / 8 h / 48 h » simule une progression hors-ligne.
- « +10 / +1000 lingots » remplit la bourse sans fausser le prochain gain.
- Espace maintenu tire en continu (20 tirs/s) en mode debug.
- En développement, `?slot=test` dans l'adresse utilise une sauvegarde séparée, pour tester sans toucher à sa vraie partie.

### Raccourcis

`1` `2` `3` `4` mode d'achat · `B` `E` `A` onglets · `P` `S` `T` `O` panneaux · `Espace` tirer, ou dégainer en duel · `Échap` fermer.

## Mettre le jeu en ligne (GitHub Pages)

Le dépôt contient un workflow (`.github/workflows/deploy.yml`) qui, à chaque push sur `main`, lance les tests, construit le jeu et le publie. À faire une seule fois :

1. **Créer le dépôt** sur GitHub (public, ou privé si ton offre GitHub permet Pages sur un dépôt privé), sans README ni licence pour éviter un conflit au premier push.
2. **Pousser le code** depuis le dossier du projet :

   ```bash
   git init
   git add .
   git commit -m "Dust & Dollars"
   git branch -M main
   git remote add origin https://github.com/<ton-pseudo>/<nom-du-depot>.git
   git push -u origin main
   ```

3. **Activer Pages** : sur GitHub, *Settings* → *Pages* → *Build and deployment* → *Source* : **GitHub Actions**.
4. **Relancer le déploiement** si le premier push a eu lieu avant l'étape 3 : onglet *Actions* → *Déployer sur GitHub Pages* → *Run workflow*.
5. **Partager l'adresse** : `https://<ton-pseudo>.github.io/<nom-du-depot>/` (elle s'affiche aussi dans *Settings* → *Pages* et dans le résumé du workflow).

Ensuite, chaque `git push` sur `main` met le jeu à jour en une à deux minutes. Si les tests échouent, rien n'est publié : la version en ligne reste la précédente.

> Le jeu utilise des chemins relatifs (`base: './'` dans `vite.config.ts`) : il fonctionne quel que soit le nom du dépôt, sans rien configurer.

Les sauvegardes des joueurs restent dans leur navigateur (`localStorage`) : une mise à jour du jeu ne les efface pas, et les migrations de sauvegarde (`src/core/save/migrations.ts`) les adaptent si le format change.

## Organisation du code

```
src/
  core/        logique pure, sans React : nombres, formules, tick, actions, sauvegarde
  content/     données du jeu (bâtiments, bandits, constantes d'équilibrage dans balance.ts)
  i18n/        tous les textes (fr.ts)
  store/       état Zustand et boucle de jeu à tick fixe
  ui/          composants React (la rue, la boutique, panneaux, effets)
  assets/      sprites pixel art et rue en perspective, dessinés par le code
  debug/       panneau debug
sim/           joueur simulé et tests d'équilibrage
docs/          Game Design Document
```

Pour régler le rythme du jeu, tout passe par `src/content/balance.ts` et les fichiers de `src/content/` ; `npm run sim` montre aussitôt l'effet.

## Activer la synchro entre appareils (Cloudflare)

Facultatif : sans ce serveur, le jeu marche normalement et la synchro n'est pas proposée. À faire une seule fois :

1. **Créer un compte** gratuit sur [Cloudflare](https://dash.cloudflare.com/sign-up).
2. Depuis le dossier `server/` : `npm install`, puis `npx wrangler login` (une page s'ouvre pour autoriser l'accès).
3. **Créer la base** : `npx wrangler d1 create dust-and-dollars`, puis copier le `database_id` affiché dans `server/wrangler.jsonc`. Vérifier au passage que `ORIGINS` contient l'adresse du site.
4. **Mettre le serveur en ligne** : `npm run deploy`. L'adresse `https://dust-and-dollars.<compte>.workers.dev` s'affiche.
5. **La donner au jeu** : créer `.env.production` à la racine avec `VITE_SYNC_URL=<cette adresse>`, puis pousser sur `main`.

En local : `npm run dev` dans `server/`, à côté du jeu. Sous Windows, si la base refuse de s'ouvrir, le chemin du projet est trop long : ajouter `--persist-to C:/tmp/d1` aux deux commandes wrangler.
