# Dust & Dollars — Game Design Document

> **Statut** : **v1.1** : nouvelle direction artistique (Billy de trois quarts dos, duel en face, bâtiments détaillés). Roadmap terminée ; suite possible : 2ᵉ couche de prestige (O1).
> **Règle** : ce document est la référence du projet. Toute décision qui change est reportée ici (section 17, journal des décisions) **avant** d'être codée.

---

## Sommaire

1. Vision et piliers
2. Boucle de jeu et monnaies
3. Le clic : abattre des bandits
4. Bâtiments
5. Équipement de Dusty Billy
6. Alliés
7. Formules de synthèse (production, tir, prime)
8. Succès et statistiques
9. Événements aléatoires, tumbleweed et duel
10. Prestige : « Fonder une nouvelle ville »
11. Progression hors-ligne
12. Équilibrage : cibles de rythme et simulation
13. Affichage des nombres
14. Direction artistique et interface
15. Architecture technique
16. Roadmap
17. Décisions à valider et journal des décisions

---

## 1. Vision et piliers

**Dust & Dollars** est un idle game web parodique de western. Dusty Billy, pistolero fauché, chasse des bandits à coups de clic et bâtit un empire de l'orpaillage jusqu'au chemin de fer. Quand sa ville plafonne, il fonde une nouvelle ville plus loin dans l'Ouest et repart plus fort.

Piliers :

1. **Deux moteurs complémentaires** : le clic (stats du cowboy) et la production passive (bâtiments). Ils ne s'alimentent pas l'un l'autre : la prime ne dépend jamais des bâtiments.
2. **Lisibilité** : peu de systèmes, chacun avec un rôle clair. Pas de synergies entre bâtiments, pas d'améliorations ponctuelles.
3. **Progression infinie** : prestige répétable, nombres qui grandissent sans limite, jamais de notation scientifique.
4. **Humour** : chaque nom et chaque description est une occasion de faire sourire.
5. **Contenu piloté par les données** : ajouter un bandit, un succès ou un nœud de prestige ne touche pas la logique.

Hors périmètre (rappel) : pub, microtransactions, mobile, événements négatifs, synergies, améliorations ponctuelles, narration, PNJ qui commentent, fil d'actus, autres mini-jeux, comptes ou cloud. Le son (14.6) et le mur des primes (9.6), exclus au départ, ont été ajoutés en v1.5 à la demande du joueur.

---

## 2. Boucle de jeu et monnaies

| Monnaie | Gagnée par | Dépensée dans | Au prestige |
|---|---|---|---|
| **Dollars ($)** | primes des bandits, production des bâtiments, événements | bâtiments, équipement | perdus |
| **Lingots d'or** | fondation d'une nouvelle ville | arbre de prestige | conservés |

Boucle courte (secondes) : cliquer sur le bandit, encaisser la prime, voir la production tomber.
Boucle moyenne (minutes) : acheter bâtiments et équipement, attraper les événements, sauver un allié enlevé.
Boucle longue (heures) : débloquer les bâtiments, atteindre les paliers, faire monter ses alliés, fonder une ville.
Boucle très longue (jours, semaines) : compléter l'arbre de prestige, les succès, l'équipement de légende.

---

## 3. Le clic : abattre des bandits

### 3.1 Principe

- **Toute la scène de gauche est la zone de clic** : pas besoin de viser le bandit, surtout au téléphone. Seuls les boutons et les événements gardent leur propre action.
- **Un tir = un bandit abattu.** Pas de barre de vie : chaque clic paie.
- Gain du tir : `(prime + 1 à 3 % de la production par seconde) × 10 si critique`, plus le gros lot si le bandit était en or (3.7).
- Tirer sans s'arrêter remplit la **série**, qui augmente la production (3.6).
- Le bandit suivant est déjà en place : on peut enchaîner sans attendre.

### 3.2 Prime, renommée et part de production

- **Prime** : `1,5 $ × renommée × bonus de prime`.
- **Renommée** : Chapeau × Revolver × Armurier × nœuds de la branche Gâchette. À l'écran, elle s'affiche « Prime des bandits ×N ».
- **Niveau du bandit** : `L = max(1, 1 + floor(2,34 + log2(renommée)))`, soit un niveau de plus à chaque doublement. Il change l'allure et le type du bandit, pas la prime.
- **Part de production** : chaque tir rapporte aussi `1 % + 0,02 % × (niveau du bandit − 1)` de la production par seconde, 3 % au plus, puis les Balles en argent (G3, +0,2 % par niveau). La renommée reste donc utile quand la prime est devenue négligeable : ≈ 1,6 % vers la 10ᵉ ville. La fiche du bandit affiche ce pourcentage.
  - Les bonus de prime (arbre, avis de recherche, mur) ne la multiplient pas ; les bonus de production et le critique, si.
  - Elle compte pour **10 tirs par seconde au plus**, pour qu'un autoclicker ne fausse pas le classement. Au-delà, un tir rapporte seulement la prime.

**Revenu moyen d'un tir** (utilisé par la simulation) : `R = (prime + part × production/s) × (1 + 9c)`, bandits en or en plus

### 3.3 Les 5 types de bandits

Les types sont des tranches de niveau (apparence, nom, description). Au-delà du niveau 25, le Pilleur de banques gagne des étoiles « Wanted ★n » (n = L − 24) : progression infinie sans nouveau contenu.

| Type | Niveaux | Renommée pour l'atteindre | Prime (début de tranche, sans bonus) | Description |
|---|---|---|---|---|
| Voleur de poules | 1–6 | 1 | 1,5 $ | « Plumé avant même d'avoir plumé. » |
| Détrousseur de diligences | 7–12 | ≈ 13 | ≈ 19 $ | « Attaque les diligences. Surtout celles qui sont garées. » |
| Voleur de bétail | 13–18 | ≈ 810 | ≈ 1 200 $ | « Il jure que la vache l'a suivi toute seule. » |
| Attaqueur de trains | 19–24 | ≈ 52 000 | ≈ 78 000 $ | « A raté trois trains. Littéralement. » |
| Pilleur de banques | 25+ | ≈ 3,3 millions | ≈ 5 millions $ | « Spécialiste du hold-up et du hold-down. » |

*(Les chiffres « début de tranche » sont arrondis ; la vérité est dans les formules.)*

Chaque bandit reçoit un **nom généré** : prénom + surnom tirés de listes par type (ex. « Pete la Fouine », « Jimmy Deux-Doigts », « Hank Mauvais-Œil », « Ma Dalton-Pas-Dalton »). Listes dans `content/bandits.ts`.

### 3.4 Coup critique

`c = min(cap, 2 % + Foulard + Santiags + Tireuse d'élite + arbre de prestige)`, cap = **75 %** (85 % avec le nœud G5).
Un critique **multiplie le gain du tir par 10**.
Feedback : montant doré plus gros, davantage de billets, texte « CRITIQUE ! » ou une variante comique tirée au sort (« En plein dans le chapeau ! »), un cri par seconde au plus.

### 3.5 Cadence de clic

**Aucune limite** de clics par seconde (jeu entre amis, décision D7 ; à réévaluer si besoin). En jeu normal, maintenir Espace enfoncé ne tire qu'une fois : il faut relâcher la touche (pas de tir automatique intégré). **En mode debug**, maintenir Espace tire en continu (20 tirs/s) pour tester sans s'user le doigt.

### 3.6 Série de tirs

- Chaque tir ajoute un cran, 100 au plus. Pleine, la série donne **+20 % de production** ; à moitié, +10 %.
- Elle tient **2 s** sans tir, puis perd un cran tous les 0,1 s (10 s pour se vider). Un tir toutes les 2 s suffit à la garder : tirer plus vite la remplit plus vite, rien de plus.
- La branche Gâchette la renforce : G2 (+5 % par niveau), G4 (+10 % par niveau), G5 (3 s de répit en plus).
- Comme un bonus temporaire, elle multiplie la production et la part de production des tirs, mais pas les gains d'événements ni le hors-ligne. Elle attend pendant les duels et repart de zéro dans une nouvelle ville.
- Jauge sous le compteur, cachée quand elle est vide (sa place reste réservée).

### 3.7 Bandit en or

- Après chaque tir, le bandit suivant a **0,4 % de chance** d'être en or (1 sur 250, P2 augmente cette chance). Les tirs au-delà de 10 par seconde ne comptent pas.
- L'abattre rapporte en plus `max(10 s de production, 20 primes)`, hors bonus temporaires et sans critique. P1 ajoute 0,5 s par niveau, P4 2 s.
- Il ne s'enfuit pas, et le compagnon le laisse à Billy.
- Même dessin que les autres bandits, coulé dans l'or, avec un halo et un tintement à l'arrivée.

---

## 4. Bâtiments

### 4.1 Liste et valeurs de base

| # | Bâtiment | Coût de base | Production de base ($/s) | Description |
|---|---|---|---|---|
| 1 | Orpailleur | 15 | 0,1 | « Trouve surtout des cailloux. Parfois des cailloux jaunes. » |
| 2 | Ranch | 110 | 1 | « Des vaches, des cow-boys, et une odeur tenace. » |
| 3 | Saloon | 1 200 | 8 | « Whisky tiède, piano faux, portes qui grincent : le luxe. » |
| 4 | Pompes funèbres | 13 000 | 45 | « Le seul commerce qui profite de chacun de vos tirs. » |
| 5 | Mine d'or | 140 000 | 250 | « Creusez, creusez, il en restera bien un peu. » |
| 6 | Magasin général | 1,5 million | 1 400 | « Vend de tout, surtout ce dont vous n'avez pas besoin. » |
| 7 | Relais de diligence | 20 millions | 7 500 | « Ponctualité garantie à trois jours près. » |
| 8 | Banque | 300 millions | 42 000 | « Sûre et inviolable. Sauf le mardi. » |
| 9 | Bureau du shérif | 4,5 milliards | 240 000 | « Encaisse les amendes, et parfois les bandits. » |
| 10 | Chemin de fer | 70 milliards | 1,5 million | « Relie la ville à d'autres villes qui vous doivent de l'argent. » |
| 11 | Télégraphe | 1 100 milliards | 100 millions | « Les mauvaises nouvelles arrivent enfin plus vite que les bandits. STOP. » |
| 12 | Fabrique de dynamite | 30 000 milliards | 400 millions | « Zéro accident depuis ce matin. Il est 8 h 05. » |
| 13 | Routes | 800 000 milliards | 1,6 milliard | « Fini la boue. Les bottes de Billy ne savent plus quoi dire. » |

Le **Télégraphe** n'est en vente (et visible) qu'une fois la gare des Rocheuses ouverte (10.8), puis dans toutes les villes. Depuis la v1.35 ces trois bâtiments ont un allié (6.4), plus doux que les autres : leur production tenait déjà compte d'une bonne part de ce qu'il apporterait. Le mur des primes et la poule en or, déjà complets chez certains joueurs, ne bougent pas (9.6). De même pour la **Fabrique de dynamite**, en vente après la gare de la Sierra, et pour les **Routes**, après celle du Pacifique.

Les **Routes** n'ont pas de bâtiment : c'est le sol de la rue qui change (`street/road.ts`). Du premier au 500ᵉ exemplaire : terre damée, gravier à bordures de bois, galets, pavés à caniveaux, pavés clairs à ligne dorée, losanges rouges, losanges dorés, avenue d'or à tapis rouge. Le sol du pays (neige, sel, herbe) reste sur les côtés. Leurs lingots en plus ne comptent pas dans `ingotsEarned`, sinon ils seraient repris à la ville suivante. Simulé : ≈ 70 % de la production 20 h après la dernière gare, comme la dynamite avant elles (≈ 55 à 60 %), et la ville suivante arrive environ deux fois plus vite.

### 4.2 Coût

- Coût de la n+1ᵉ unité (n déjà possédées) : `coût(n) = base × 1,15^n × modCoût`
- Coût de k unités : `coût(n, k) = base × 1,15^n × (1,15^k − 1) / 0,15 × modCoût`
- Maximum achetable avec un argent A : `k = floor( log_1,15( A × 0,15 / (base × 1,15^n × modCoût) + 1 ) )`
- `modCoût = 0,95^niveau(E2)` (nœud de prestige E2, jusqu'à −23 %), × `0,985^niveau` de la spécialité du Chemin de fer (4.6).
- Modes d'achat : ×1 / ×10 / ×100 / Max. En mode ×10 ou ×100, le bouton affiche le coût total et est grisé si inabordable. En mode Max, il affiche la quantité et le coût.
- **Pas de revente** (proposition : simplifie l'équilibrage et l'interface).

### 4.3 Paliers de quantité

Production de l'unité ×2 à chaque palier atteint : **25, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500**, puis **tous les 100** (600, 700…).
`multPaliers(n) = 2^(nombre de paliers ≤ n)`

Paliers visuels dans la ville (section 14) : 1, 25, 50, 100, 200, 300, 400, 500.

### 4.4 Déblocage progressif

- Le 1ᵉʳ bâtiment est toujours visible.
- Un bâtiment apparaît **en silhouette** avec « ??? » dès que les dollars gagnés dans la ville en cours atteignent **33 %** de son coût de base.
- Il est **révélé** (nom, icône, description) dès que ces gains atteignent **100 %** de son coût de base, ou qu'on en possède un.
- Un bâtiment déjà révélé dans une ville précédente apparaît révélé dès la silhouette (le joueur le connaît).

### 4.5 Production d'un bâtiment

`prod_i = baseProd_i × n_i × multPaliers(n_i) × multAllié_i`
Les multiplicateurs globaux (section 7) s'appliquent ensuite à la somme.

### 4.6 Spécialités

Chaque bâtiment aide toute la ville, en plus de sa production. Sa spécialité gagne un niveau par tranche complète : 50 exemplaires, ou 20 pour les quatre plus chers, dont on possède moins.

| Bâtiment | Spécialité, par niveau | Tranche |
|---|---|---|
| Orpailleur | bandits en or 10 % plus fréquents | 50 |
| Ranch | compagnon 5 % plus rapide | 50 |
| Saloon | bonus temporaires 3 % plus longs | 50 |
| Pompes funèbres | chaque tir : +0,1 % de la production | 50 |
| Mine d'or | série pleine : +2 % de production | 50 |
| Magasin général | équipement 3 % moins cher | 50 |
| Relais de diligence | événements 2 % plus fréquents | 50 |
| Banque | +30 min de plafond hors-ligne | 20 |
| Bureau du shérif | gains des duels de chefs +10 % | 20 |
| Chemin de fer | bâtiments 1,5 % moins chers | 20 |
| Télégraphe | toute la ville produit 1 % de plus | 20 |
| Fabrique de dynamite | butin de l'attaque du train (9.10) +10 % | 20 |
| Routes | lingots à chaque ville fondée +2 % | 20 |

- Les niveaux s'ajoutent entre eux ; les deux remises se composent (`(1 − r)^niveau`). Pas de niveau maximum.
- Tout repart de zéro dans une nouvelle ville, avec les bâtiments.
- Le niveau, l'effet et le prochain seuil sont dans l'info-bulle du bâtiment ; un avis apparaît à chaque niveau gagné.

---

## 5. Équipement de Dusty Billy

8 emplacements, 5 niveaux chacun (puis une pièce mythique, 5.10), achetés en dollars dans l'ordre (niveau 3 après niveau 2). Les valeurs sont des **totaux au niveau atteint**, pas des incréments. Chaque niveau change l'apparence (dessin dédié).

- **Déblocage** (proposition, comme les bâtiments) : un emplacement apparaît en silhouette « ??? » à 33 % du coût de son niveau 1 (dollars gagnés dans la ville), et est révélé à 100 %. En début de partie, le Chapeau et le Foulard sont visibles presque tout de suite, le Pantalon vers 330 000 $ gagnés.
- **Niveau 0** : chaque emplacement a un nom comique sans effet (Tête nue, Cou nu, Chemise sale, Rien qui tienne, Pistolet rouillé, Pantalon troué, Pieds nus, À pied).
- Le Cheval agit sur les gains hors-ligne (section 11).

### 5.1 Chapeau — prime ×, pas cher

| Niv. | Nom | Coût | Prime |
|---|---|---|---|
| 1 | Chapeau de paille troué | 50 | ×2,8 |
| 2 | Feutre cabossé | 1 500 | ×5 |
| 3 | Chapeau de cow-boy | 50 000 | ×11 |
| 4 | Stetson noir | 2 millions | ×21 |
| 5 | Stetson en or | 100 millions | ×40 |

### 5.2 Foulard — critique +, pas cher

| Niv. | Nom | Coût | Critique |
|---|---|---|---|
| 1 | Mouchoir à carreaux | 200 | +1 % |
| 2 | Bandana rouge | 20 000 | +2 % |
| 3 | Foulard en soie | 2 millions | +3 % |
| 4 | Foulard brodé main (par maman) | 200 millions | +5 % |
| 5 | Foulard de la Légende | 20 milliards | +7 % |

### 5.3 Veste — production globale ×, pas cher

| Niv. | Nom | Coût | Production |
|---|---|---|---|
| 1 | Gilet rapiécé | 1 000 | ×1,1 |
| 2 | Veste en daim | 100 000 | ×1,25 |
| 3 | Cache-poussière | 10 millions | ×1,5 |
| 4 | Poncho du pistolero sans nom | 1 milliard | ×2 |
| 5 | Veste à franges dorées | 100 milliards | ×3 |

### 5.4 Ceinture — fréquence des événements ×

| Niv. | Nom | Coût | Fréquence |
|---|---|---|---|
| 1 | Bout de ficelle | 5 000 | ×1,15 |
| 2 | Ceinture en cuir | 1 million | ×1,3 |
| 3 | Cartouchière | 200 millions | ×1,5 |
| 4 | Ceinture à boucle d'argent | 50 milliards | ×1,75 |
| 5 | Ceinture de champion de rodéo | 10 billions | ×2 |

### 5.5 Arme — prime ×, cher

Billy est armé dès le départ, d'un pistolet rouillé (niveau 0, prime ×1). Dans le reste du document, « Revolver » désigne cet emplacement (`revolver` dans le code).

| Niv. | Nom | Coût | Prime |
|---|---|---|---|
| 1 | Colt de l'armée | 2 000 | ×8 |
| 2 | Colt en or | 500 000 | ×55 |
| 3 | Fusil à canon scié | 30 millions | ×420 |
| 4 | Winchester | 2,5 milliards | ×3 400 |
| 5 | « La Persuasion », Winchester en or | 300 milliards | ×27 000 |

### 5.6 Pantalon — production globale ×, cher

| Niv. | Nom | Coût | Production |
|---|---|---|---|
| 1 | Caleçon long (et c'est tout) | 1 million | ×2 |
| 2 | Jean délavé | 1 milliard | ×4 |
| 3 | Pantalon de cavalier | 300 milliards | ×8 |
| 4 | Chaps en cuir | 30 billions | ×16 |
| 5 | Chaps en peau de crotale doré | 3 billiards | ×32 |

### 5.7 Santiags — critique +, cher

| Niv. | Nom | Coût | Critique |
|---|---|---|---|
| 1 | Sabots de bois | 50 000 | +3 % |
| 2 | Bottes de travail | 10 millions | +6 % |
| 3 | Santiags éperonnées | 2 milliards | +10 % |
| 4 | Santiags en croco | 500 milliards | +15 % |
| 5 | Santiags à éperons d'or | 100 billions | +20 % |

### 5.8 Cheval — gains hors-ligne

| Niv. | Nom | Coût | Plafond | Taux |
|---|---|---|---|---|
| 0 | *(à pied)* | — | 8 h | 50 % |
| 1 | Âne têtu | 10 000 | 10 h | 60 % |
| 2 | Mule | 5 millions | 12 h | 70 % |
| 3 | Mustang | 2 milliards | 14 h | 80 % |
| 4 | Pur-sang | 1 billion | 18 h | 90 % |
| 5 | Tonnerre, l'étalon qui ne dort jamais | 500 billions | 24 h | 100 % |

> Le **taux de base de 50 %** est une proposition (le brief ne fixe que le plafond). Voir section 17.

### 5.9 Malles et accessoires

Idée des testeurs : un butin à ouvrir, permanent, sans aucun achat possible.

**Où trouver une malle**

| Source | Malles |
|---|---|
| Chef de gang battu en duel | 1 à chaque victoire |
| Nouvelle ville | 1 à chaque fondation |
| Bandit en or abattu | 4 % de chance (1 sur 25) |

Mise à jour v1.22 : les joueurs existants reçoivent une malle par ville déjà fondée, dix au plus.

**Contenu** : un accessoire. Commun 60 %, rare 28 %, épique 10 %, légendaire 2 % (affichés dans le jeu). Un légendaire est garanti au plus tard à la 50ᵉ malle sans en avoir eu. Le premier exemplaire est au niveau 1, chaque doublon donne un niveau, jusqu'à 5. Un accessoire au maximum ne sort plus ; si toute sa rareté est au maximum, on passe à la suivante. Collection complète (100 malles) : la malle donne max(5 min de production, 500 primes).

**Porter** : trois accessoires à la fois, quatre après la gare du Lac salé (10.8), changés librement (sauf en duel), gardés d'une ville à l'autre.

| Rareté | Accessoire | Effet, niveau 1 → 5 |
|---|---|---|
| Commun | Cure-dents mâchouillé | chaque tir : +0,1 → +0,3 % de la production |
| Commun | Fer à cheval tordu | critique +1 → +3 % |
| Commun | Gourde percée | production +1 → +4 % |
| Commun | Harmonica désaccordé | compagnon 4 → 12 % plus rapide |
| Commun | Éperons grinçants | série pleine : +2 → +6 % de production |
| Commun | Cloche de vache | événements 3 → 10 % plus fréquents |
| Rare | Montre à gousset (arrêtée) | bonus temporaires 5 → 15 % plus longs |
| Rare | Lanterne de mineur | la nuit, jeu ouvert : production +5 → +12 % |
| Rare | Oreiller de selle | plafond hors-ligne +1 → +3 h |
| Rare | Plume de notaire | bâtiments 2 → 6 % moins chers |
| Rare | Cadran solaire de poche | le jour, jeu ouvert : production +3 → +8 % |
| Épique | Dent en or d'un inconnu | bandits en or 20 → 60 % plus fréquents |
| Épique | Dés pipés | bandit en or abattu : 10 → 30 % de chance qu'un autre suive |
| Épique | As dans la manche | duel perdu contre un chef : 30 → 70 % des gains |
| Épique | Boussole du pilleur | bandit en or : +1 → +3 points de chance de malle |
| Épique | Miroir de poche | en duel, l'adversaire tire 20 → 60 ms plus tard |
| Légendaire | Étoile du shérif (volée) | heure de gloire : 15 → 30 s |
| Légendaire | Bâton de dynamite | tous les 100 tirs : explosion à 2 → 4 s de production |
| Légendaire | Balle en argent | 1 → 3 % des critiques valent dix fois plus |
| Légendaire | Sifflet du chef de gare | attaque du train 2 → 5 s plus longue |

Les huit derniers arrivés (v1.33) ne changent pas la condition de « Billy en or » : 12 accessoires au niveau 5 suffisent toujours.

- **Heure de gloire** : série pleine, le joueur lance quand il veut (bouton sous la série, touche G) une production ×3. Elle multiplie les autres bonus temporaires. Repos de 5 min ensuite. Retirer l'Étoile l'arrête.
- L'explosion se calcule hors bonus temporaires ; les tirs au-delà de 10 par seconde ne la déclenchent pas.
- **Écran** : bouton « Malles » dans la barre du bas (touche L), avec le nombre de malles à ouvrir, visible dès la première malle : ouverture, trois places, collection avec les accessoires inconnus en ombre.
- **Ouverture** (plein écran) : la malle tombe, puis tremble une fois par cran de rareté (1 pour un commun, 4 pour un légendaire). À chaque secousse la lumière monte d'un cran : beige, bleu, violet, or. Elle se tasse, éclate en pièces, et l'accessoire sort en silhouette avant de prendre ses couleurs. L'écran tremble pour un épique ou un légendaire, et il pleut des pièces pour un légendaire. 1,5 s pour un commun, 3,2 s pour un légendaire. Un clic, Espace ou Entrée passe l'animation, puis ouvre la suivante ; Échap ferme. L'accessoire est acquis dès le début. En mouvement réduit, on voit directement le résultat.

### 5.10 Équipement mythique : la Forge du bout du ciel

L'équipement se remplit en 1 h dans la 3ᵉ ville, mais en 1 à 2 minutes à partir de la 8ᵉ. La Forge donne une suite, **permanente** : fonder une ville n'y touche pas.

1. **Ouverture** : à la **7ᵉ ville**. Une ville avant, l'onglet Équipement l'annonce.
2. **Payer au fil des villes**, comme une gare (10.8) : 10 %, 50 % ou tout **ce qu'on peut verser** (la bourse, ou ce qui manque si on a plus), rien n'est perdu. Une seule cagnotte pour toutes les pièces.
3. **Choisir** : une fois pleine, le joueur choisit la pièce, dans l'ordre qu'il veut. L'emplacement doit être au niveau 5. Prix de la 1ʳᵉ pièce : 3 × 10^18 $, puis ×30 à chaque pièce.
4. **Garder** : l'emplacement commence chaque ville au niveau 5, avec sa pièce mythique.
5. **Étoiles** : les huit pièces réunies, la Forge se remplit encore et ajoute une étoile à la pièce choisie. Prix ×5 à chaque fois, sans limite.

| Pièce | Effet | Par étoile |
|---|---|---|
| Chapeau tombé du ciel | tous les tirs +30 % | +3 % |
| Foulard en Voie lactée | les critiques paient +30 % | +3 % |
| Poncho aux mille étoiles | production +25 % | +3 % |
| Ceinture d'Orion | 25 % de chance qu'un événement attrapé en rappelle un autre, 1,5 s après | comble 4 % de ce qui manque (jamais 100 %) |
| « Étoile filante », la dernière Winchester | un tir sur 20 abat 5 bandits d'un coup | +1 bandit |
| Chaps de minuit | production +50 % | +5 % |
| Santiags de la Grande Ourse | en duel, l'adversaire tire 30 ms plus tard | gains des duels +10 % |
| Comète, l'étalon qui court la nuit | absence comptée 12 h de plus | +1 h |

- **Dessin** (`sprites/mythicArt.ts`) : un vieux pistolero, en cuir usé, argent et turquoise. Grand poncho de laine brune, crème et rouille, rejeté pour dégager l'arme, chapeau à bords roulés avec conchos et plume, ceinturon porté bas, chaps à franges, bottes surpiquées à gros éperons, longue Winchester gravée. Deux essais écartés à la demande du joueur : une armure (trop chevalier) et un long manteau à col (trop magicien). Un reflet s'allume de temps en temps sur l'argent et la turquoise (`scene/Aura.tsx`), sauf en mode allégé ou en mouvement réduit. Étoiles en orbite et poussière au sol essayées, puis retirées à la demande du joueur. Le double (9.11), les rivaux et la carte WANTED portent aussi ces pièces.
- **Premières valeurs trop fortes** en simulation (chapeau, foulard et veste ×1,5, chaps ×2) : les gares 4 à 6 s'ouvraient à 1 ou 2 h d'écart.
- **Rythme simulé** (une partie de joueur actif, prix définitifs) : 1ʳᵉ pièce dans la 9ᵉ ville (≈ 10 h), puis environ une toutes les deux villes ; la 7ᵉ après ≈ 32 h. La 8ᵉ et les étoiles arrivent après 44 h, au-delà de ce qui a été simulé.
- **Code** : `content/mythic.ts`, `core/engine/forge.ts`, `core/formulas/mythic.ts`, `shop/ForgeCard.tsx` ; sauvegarde dans `permanent.mythics` et `permanent.forge`.

---

## 6. Alliés : les otages de l'Ouest

### 6.1 Principe

- Les alliés **ne s'achètent pas** : chaque niveau se gagne en **sauvant l'allié** d'un ravisseur, en duel.
- Les alliés sont **permanents** : leurs niveaux ne retombent jamais à 0, même en fondant une ville. Ils grandissent sur toute la partie, comme des compagnons de route.
- **5 niveaux** par allié. Le 1ᵉʳ sauvetage le fait rejoindre Dusty Billy (niveau 1), chaque sauvetage suivant lui fait gagner un niveau (« Il revient plus motivé que jamais. Et un peu traumatisé. »).
- Gag récurrent : les alliés se font enlever sans arrêt. « Papy Pépite s'est encore fait enlever. Il jure que ce n'est pas sa faute. »
- **Un allié est une récompense** : les seuils et le Revolver requis suffisent à ce que le premier enlèvement n'arrive pas avant 20 minutes environ (cible C10, mesurée en simulation). Aucune limite de temps cachée : dès que les conditions affichées dans l'onglet Alliés sont remplies, l'enlèvement a lieu.
- **Alliés de bâtiment : un seul sauvetage par ville** (les quatre alliés globaux, eux, peuvent être sauvés plusieurs fois dans la même ville). Une fois libéré, l'allié est en sécurité jusqu'à la fondation de la ville suivante (« Le gang a besoin de temps pour se réorganiser. »). Un allié atteint donc le niveau 5 **au plus tôt dans la 5ᵉ ville**, et la progression des alliés suit celle des villes. Sans cette règle, un joueur qui ne fonde jamais de ville pouvait monter ses alliés de bâtiment au niveau 4 dans sa première ville (simulation : 12 h sans prestige).

### 6.2 Déroulement d'un sauvetage

1. Quand la **condition du niveau suivant** est remplie (6.3) et que Billy a le **Revolver du même niveau** (9.5), une notification « ENLÈVEMENT ! » apparaît et un **avis d'enlèvement** est épinglé dans l'onglet Alliés (et sur le mur du bureau du shérif dans la scène) : portrait de l'allié ligoté, nom du ravisseur.
2. Le joueur clique sur l'avis **quand il le souhaite** : rien n'est aléatoire, rien n'expire. Plusieurs avis (d'alliés différents) peuvent attendre en même temps, et un avis pas encore réglé suit le joueur dans la ville suivante. Un allié de bâtiment déjà sauvé dans cette ville n'y risque plus rien, et **rien n'est mis de côté** : le prochain enlèvement demande d'atteindre un seuil plus haut dans une ville suivante.
3. Duel de sauvetage contre le ravisseur (règles en 9.5).
4. **Victoire** : l'allié gagne un niveau, petite scène de libération et réplique comique.
   **Défaite** : rien n'est perdu. On peut réessayer au bout de 60 s, et le ravisseur devient plus lent à chaque défaite : tout le monde finit par gagner.

Ravisseurs : pour le 1ᵉʳ enlèvement, chaque allié a un ravisseur écrit à la main (« Cinq-As Archie a enlevé Lucky Lou pour avoir un pianiste privé. »). Les suivants sont générés à partir de la famille du premier (« Le cousin de Black Bart veut venger l'honneur de la famille. », « La tante de Black Bart. Elle est pire. »).

### 6.3 Conditions d'enlèvement (niveau 1 → 5)

| Allié | Condition | Seuils |
|---|---|---|
| Allié de bâtiment | posséder N exemplaires de son bâtiment en même temps, dans la ville actuelle | 40 · 60 · 80 · 100 · 125 |
| L'Armurier | bandits abattus depuis le dernier sauvetage | 12 500 · 15 000 · 22 500 · 35 000 · 50 000 |
| La Tireuse d'élite | coups critiques depuis le dernier sauvetage | 500 · 1 500 · 4 000 · 8 000 · 15 000 |
| Le Maire | bâtiments possédés en même temps, dans la ville actuelle | 250 · 500 · 800 · 1 200 · 2 000 |
| Le Chasseur de primes | chefs de gang battus en duel depuis le dernier sauvetage | 2 · 3 · 4 · 5 · 6 |

Chaque niveau est plus dur que le précédent, mais le prestige accélère les villes. Bandits, critiques et duels sont des compteurs : ils repartent de zéro **à chaque sauvetage** (jamais deux enlèvements d'affilée) et continuent d'une ville à l'autre. Joueur type : l'Armurier et la Tireuse sont sauvés 2 fois dans la 1ʳᵉ ville (3 fois pour un joueur actif) et atteignent le niveau 5 vers la 8ᵉ.

**Rythme simulé** (v0.12, joueur type) : environ **60 sauvetages** en 10 villes, soit un toutes les 45 min de jeu actif, surtout entre le milieu et la fin de chaque ville. Avec des seuils de bâtiment plus durs (40 · 80 · 110 · 140 · 170), les villes 9 et 10 dépassent 18 h. Dans la 1ʳᵉ ville, on sauve au plus une fois chaque allié de bâtiment (niveau 1). À la fin de la couche 1, les alliés de bâtiment sont au niveau 5 et les alliés globaux entre 3 et 5.

| Premier enlèvement | Joueur idle (0,3 clic/s) | Joueur type (1,5 clic/s) | Joueur actif (4 clics/s) |
|---|---|---|---|
| 1ᵉʳ allié de bâtiment | 2 h 55 | 2 h 35 | 1 h 50 |
| La Tireuse d'élite | ≈ 8 h | 1 h 35 | 35 min |
| L'Armurier | ≈ 13 h | 2 h 35 | 1 h |
| Le Maire | 3 h 10 | 2 h 50 | 2 h |
| Le Chasseur de primes | selon les duels (≈ 4 à 6 h) | | |

### 6.4 Alliés de bâtiment

- Effet : production **de ce bâtiment seulement** ×2 / ×4 / ×8 / ×16 / ×32 (niveaux 1 à 5).

| Bâtiment | Allié | Description |
|---|---|---|
| Orpailleur | **Papy Pépite** | Vieux chercheur d'or qui parle à sa batée. Elle lui répond, parfois. |
| Ranch | **Rosie Lasso** | Vachère qui attrape tout au lasso, y compris les mouches et les maris. |
| Saloon | **Lucky Lou** | Pianiste qui ne connaît qu'un seul air, mais avec beaucoup de conviction. |
| Pompes funèbres | **Mortimer Lapelle** | Croque-mort qui prend vos mesures en vous serrant la main. |
| Mine d'or | **Dynamite Dan** | Artificier. N'a plus de sourcils depuis 1871. |
| Magasin général | **Mabel Bric-à-Brac** | Vend de tout, y compris des choses qui n'existent pas encore. |
| Relais de diligence | **Hank Sans-Frein** | Cocher qui n'a jamais freiné. Ni ralenti. Ni regardé. |
| Banque | **Ebenezer Gros-Sous** | Banquier qui compte ses pièces en dormant. Et en ronflant. |
| Bureau du shérif | **Adjoint Gédéon Bourde** | S'est déjà arrêté lui-même deux fois, par principe. |
| Chemin de fer | **Le Baron Vapeur** | Magnat du rail. Sa moustache a son propre wagon. |
| Télégraphe | **Dolly Point-Barre** | Télégraphiste. Parle en morse quand elle est pressée. STOP. Elle est toujours pressée. STOP. |
| Fabrique de dynamite | **Eusèbe Boum** | Chimiste. Il avait deux sourcils. C'est tout ce que dit le rapport. |
| Routes | **Greta Gravier** | Cantonnière. A pavé la rue, le trottoir et une vache trop lente. |

**Les trois alliés de la Ligne** (v1.35) n'apparaissent qu'une fois la gare de leur bâtiment ouverte. Enlèvements à 20 / 35 / 50 / 65 / 80 exemplaires ; production du bâtiment ×1,3 / ×1,7 / ×2,2 / ×3 / ×4. Ravisseurs : Colonel Court-Jus, Révérend Seau-d'Eau, Nid-de-Poule Ned.

### 6.5 Alliés globaux

| Allié | Effet (niv. 1 → 5) |
|---|---|
| **L'Armurier** — « Smith & Fils (surtout Fils) » | prime ×1,8 / ×2,8 / ×5 / ×8 / ×14 |
| **La Tireuse d'élite** — « Calamity Jeanne » | critique +2 / +4 / +6 / +8 / +10 % |
| **Le Maire** — « Honoré Pot-de-Vin » | production ×1,25 / ×1,5 / ×2 / ×3 / ×5 |
| **Le Chasseur de primes** — « Le Muet (qui parle beaucoup) » | prime ×1,5 / ×2 / ×3 / ×5 / ×8 |

### 6.6 Onglet Alliés

Grille de portraits (silhouette « ??? » tant que l'allié n'a pas été sauvé une première fois), niveau en étoiles, effet actuel et suivant, condition du prochain enlèvement avec sa progression (« 52 / 55 Ranchs »). Les avis d'enlèvement en attente sont épinglés en haut avec un bouton **« Aller le chercher ! »**. Il n'y a plus de bouton d'achat.

Précisions (étape 5) : une ligne par allié plutôt qu'une grille, pour rester lisible dans une colonne étroite. Une pastille rouge sur l'onglet compte les avis, et un avis cliquable est cloué au bureau du shérif (14.3). Quand un avis apporté d'une ville précédente redevient faisable (Revolver racheté), une alerte le dit : « À toi de jouer ! ».

Tout en haut, dès qu'un allié est au niveau 5 : la carte **« Allié mythique »** (6.8).

---

### 6.7 Compagnons

Des animaux qui tirent tout seuls à côté de Billy. **Un seul travaille à la fois, deux après la gare des Grandes Plaines** (10.8), et on les voit dans la rue. Données : `src/content/companions.ts` ; règles : `src/core/engine/companions.ts`.

| Compagnon | Attaque | Talent | Déblocage |
|---|---|---|---|
| Boulet le tatou | se roule en boule, façon bowling | un tir sur 5 est critique à coup sûr | atteindre la 2ᵉ ville |
| Mains-Propres le raton laveur | fait les poches du bandit | rattrape les virevoltants laissés par le joueur | 100 virevoltants attrapés |
| Feu Barnabé l'opossum | tire avec la queue, puis fait le mort | bonus temporaires +25 % de durée | 10 duels perdus |
| Gisèle la girafe | grand coup de tête | événements 15 % plus fréquents | 50 événements attrapés |
| Délicatesse le buffle | charge à travers la rue | renverse 4 bandits d'un coup, mais charge 2 fois moins souvent | 100 Ranchs dans une même ville |
| Sérénade le coyote | bondit sur le bandit | tire 3 fois plus vite la nuit, et hurle à la lune | atteindre la 5ᵉ ville |
| Maître Corbac | pique sur le chapeau du bandit | un objet brillant toutes les 10 min (30 s de production + 60 primes) | 10 000 coups critiques |
| Huissier le vautour | lâche une enclume | tous les tirs, ceux de Billy compris, rapportent +25 % (prime et part de production) | 50 000 bandits abattus par le joueur |
| Rosée du Matin la moufette | tourne le dos et envoie un nuage | chefs de gang et ravisseurs dégainent 100 ms plus tard | 10 chefs de gang battus |
| Maracas le serpent à sonnette | se détend et mord | une morsure sur 5 paralyse : le tir suivant de Billy compte double | 30 sauvetages |
| Tout-à-l'Heure la tortue | rentre dans sa carapace et glisse | tire aussi pendant l'absence du joueur (11) | 48 h d'absence créditées |
| Devis le castor | lance sa bûche | bâtiments 8 % moins chers | 10 000 bâtiments achetés, toutes villes confondues |
| Demain la mule | se retourne et rue | livre à la Forge 45 s de production toutes les 5 min, sans toucher à la bourse | une pièce mythique forgée |
| Câlin le grizzly | se dresse, la patte tombe | un coup vaut 30 bandits, mais il frappe 10 fois moins souvent | ouvrir la gare du Pacifique |
| Cocotte-Minute la poule en or (**secrète**) | lance un œuf en or | tous ses tirs sont critiques | mur des primes complet (27 affiches) |

- **Tir** : même gain qu'un tir de Billy (prime + part de production, critiques compris). Toutes les 2 s au niveau 1, jusqu'à 0,5 s au niveau 9 : 2 / 1,7 / 1,4 / 1,2 / 1 / 0,85 / 0,7 / 0,6 / 0,5 s. Quand il tire très vite, son attaque n'est jouée qu'un tir sur deux ou trois (`src/ui/scene/attack.ts`), et ses gains s'affichent groupés.
- **Expérience** : un point par bandit qu'il abat, **commune à tous les compagnons** et permanente ; rien à acheter. Niveaux 2 à 9 à 300 / 1 500 / 5 000 / 12 000 / 25 000 / 48 000 / 90 000 / 160 000 points : niveau 2 en 10 min, niveau 9 après 35 à 40 h environ. Changer d'animal ou de ville ne fait rien perdre. Le passage de niveau s'annonce dans la rue, avec un son.
- **Changement** : quand on veut, sans attente (les 5 minutes prévues au départ ont été retirées à la demande du joueur). Le prochain tir et la prochaine trouvaille repartent de zéro. Le premier animal obtenu se met au travail tout seul.
- **À deux** : chacun tire à son rythme et leurs talents s'ajoutent, sans malus. En choisir un troisième envoie le plus ancien se reposer ; choisir un compagnon au travail l'envoie se reposer. À l'ouverture de la gare, un deuxième animal se met au travail tout seul. L'expérience commune monte donc deux fois plus vite.
- **Aucun compagnon avant la 2ᵉ ville**, même si une condition est déjà remplie. Animaux et niveau sont permanents ; les parties en cours reçoivent aussitôt ceux qu'elles méritent.
- **Jeu ouvert seulement** : rien pendant une absence (sauf la tortue), ni pendant un duel.
- **Ses bandits ne comptent pas** : ni dans le classement, ni dans les succès, ni pour l'Armurier, et ils n'usent pas l'avis de recherche (dont il ne profite pas). Le classement mesure ce que fait le joueur.
- **Nuit du coyote** : elle suit l'horloge du jeu même si le joueur a désactivé le cycle jour et nuit.

#### Compagnons mythiques (v1.36)

- **Complicité** : chaque animal a la sienne, qui monte d'un point par bandit qu'il abat (le buffle et le grizzly en comptent plusieurs par coup). Elle est permanente et s'affiche dans sa fiche.
- **Prix** : 20 000 pour chaque animal, soit environ 3 h de travail au niveau 9 et 11 h au niveau 1. Le prix devait doubler à chaque mythique ; il est resté fixe à la demande du joueur.
- **Le rodéo** : complicité au maximum, la fiche propose de monter en selle (pastille sur l'onglet). Tenir **8 secondes** : Billy bascule, on le redresse en appuyant du côté opposé (moitié gauche ou droite de l'écran, flèches, ou Q / D). La bête s'accroupit 0,22 s avant chaque ruade, et les ruades se rapprochent. Une chute ne coûte rien : on remonte aussitôt, et la bête est 12 % plus douce à chaque fois, jusqu'à moitié moins forte. On peut partir et revenir. Au premier essai, un joueur simulé moyen tient 63 % du temps, un lent 25 % ; sans rien faire, 2 %.
- **Récompense** : une tenue et souvent une robe de légende (Bison blanc, tatou en or, grizzly noir au foulard rouge…), un titre, et un talent **doublé**. Le surplus de complicité compte pour la première étoile.
- **Étoiles, sans limite** : un mythique au travail en gagne tout seul, à 20 000, puis 40 000, 60 000… Chacune ajoute 10 % du talent d'origine.

| Talent | Ordinaire | Mythique | Avec beaucoup d'étoiles |
|---|---|---|---|
| Critique à coup sûr (tatou) | 20 % des tirs | 40 % | 100 % au plus |
| Critiques payés plus (poule) | ×1 | ×2 | +0,1 par étoile |
| Bonus, événements, tirs payés (opossum, girafe, vautour) | +25 / 15 / 25 % | +50 / 30 / 50 % | +2,5 / 1,5 / 2,5 points par étoile |
| Paralysie (serpent) | tir ×2 | ×3 | +0,1 par étoile |
| Bandits par coup (buffle, grizzly) | 4 / 30 | 8 / 60 | +0,4 / +3 par étoile |
| Virevoltants, tirs en absence, trouvailles, Forge (raton, tortue, corbeau, mule) | ×1 | ×2 | +0,1 par étoile |
| Prix des bâtiments (castor) | −8 % | −16 % | jamais plus de −35 % |
| Duels (moufette) | 100 ms | 200 ms | jamais plus de 300 ms |
| Nuit (coyote) | ×3 | ×6 | jamais plus de ×12 |

Règles dans `src/core/engine/companions.ts` (`BOND` et `companionAt` dans `src/content/companions.ts`), physique dans `src/core/escape/rodeo.ts`, déroulement dans `src/store/rodeoStore.ts`, tenues dans `src/assets/sprites/companionsMythic.ts` (le dessin d'origine, reteint puis habillé). Debug : complicité à fond, tous mythiques, plus aucun, et un rodéo d'essai avec n'importe quel animal.
- **Poids mesuré** (ville 6, part de la production) : tireurs entre 2 et 4,5 % au niveau 1, entre 6,5 et 13 % au niveau 9 ; les talents du corbeau (≈ 5 %, compris dans ses ≈ 6 à 11 %) et du raton laveur (jusqu'à ≈ 12 % si tout est manqué) s'y ajoutent.

La poule était la plus forte des dix premiers (≈ 6 % au niveau 1, ≈ 21 % au niveau 9) : c'est une récompense de fin de jeu. Tant qu'on ne l'a pas, l'onglet montre un « ? » et un indice, sans silhouette ni compteur.

Idée pour plus tard : des tenues, purement décoratives.

### 6.8 Alliés mythiques (v1.34)

Au niveau 5, un allié n'avait plus rien à offrir : c'était le cas de presque tous à partir de la 5ᵉ ville. Il peut maintenant devenir **mythique, pour toujours** : nouveau portrait, nouvelle tenue devant son bâtiment, et un vrai pouvoir. Données et réglages : `src/content/mythicAllies.ts` ; règles : `src/core/engine/mythicAllies.ts`.

1. **Le choisir** : le joueur suit un allié au niveau 5 (bouton « En faire un mythe »). Il peut changer d'avis tant que le ravisseur n'est pas battu.
2. **Un objectif, dans la ville en cours** : 150 exemplaires de son bâtiment (100 pour les trois de la Ligne). Le Maire : 2 200 bâtiments en tout. Trois compteurs se gardent d'une ville à l'autre, depuis le dernier sauvetage : 40 000 bandits (Armurier), 15 000 critiques (Tireuse), 6 chefs de gang (Muet).
3. **Le grand duel** : son tout premier ravisseur revient en légende, manteau noir et armes en or, avec la même entrée en scène qu'une légende de la Ligne. 4 touches (3 avec un Revolver au niveau 5), 380 ms, faux signaux compris ; la Veste encaisse une balle. Perdu : nouvel essai après une minute, et il ralentit à chaque défaite.
4. **Le libérer** : un mini-jeu de 10 à 20 secondes. On ne refait jamais le duel, et on peut partir et revenir plus tard.
5. **Un seul allié mythique par ville.** En simulation : le premier en ville 6, les quatorze premiers vers la ville 20, les dix-sept en ville 25 (62 h de jeu actif).

| Mini-jeu | Alliés | Règle | Raté |
|---|---|---|---|
| **Nœuds** | Rosie, Papy Pépite, Hank, Mabel, Dolly | faire glisser 7 nœuds jusqu'à ce que plus aucune des 9 cordes n'en croise une autre | impossible ; en revenant plus tard, moins de nœuds |
| **Serrure** | Gédéon, Mortimer, Lucky Lou, le Muet | maintenir pour lever la goupille, relâcher dans la zone dorée ; 4 goupilles de plus en plus nerveuses | elle retombe, les autres restent, la zone s'élargit |
| **Coffre-fort** | Ebenezer, le Baron, le Maire, Greta | tourner la molette, s'arrêter sur 3 numéros ; une aiguille monte en approchant (jouable sans le son) | impossible ; en revenant, crans plus larges |
| **Mèche** | Dynamite Dan, l'Armurier, la Tireuse, Eusèbe | trois mèches emmêlées : suivre celle de la dynamite et la couper à temps ; deux charges (5 puis 8 croisements, 11 s) | explosion, l'allié ressort décoiffé ; un croisement de moins et 2,5 s de plus |

Tous se jouent à la souris, au doigt et au clavier (Tab et flèches, Espace, flèches, 1 à 3). Règles pures et testées dans `src/core/escape/`, déroulement dans `src/store/escapeStore.ts`, dessin dans `src/ui/escape/`. Les 70 sauvetages ordinaires restent de simples duels.

| Allié | Pouvoir |
|---|---|
| Papy Pépite | une pépite dans la rue toutes les 4 min, visible 12 s : 20 s de production + 60 primes |
| Rosie Lasso | rattrape un tiers des événements manqués (ni les duels, ni les trains) |
| Lucky Lou | toutes les 5 min, production ×2 pendant 15 s |
| Mortimer Lapelle | un bandit sur 20 paie deux fois |
| Dynamite Dan | les 6 premiers bâtiments démarrent à 25 exemplaires dans chaque nouvelle ville |
| Mabel Bric-à-Brac | une malle de plus par ville |
| Hank Sans-Frein | la diligence dorée attrapée repasse une fois |
| Ebenezer Gros-Sous | chaque minute, 1 % de la bourse, au plus 8 s de production |
| Gédéon Bourde | le premier faux départ de chaque duel ne compte pas |
| Le Baron Vapeur | attaques de train 3 fois plus fréquentes |
| L'Armurier | toutes les 20 s, le tir suivant vaut ×15 |
| La Tireuse d'élite | un critique sur 10 rapporte ×5 |
| Le Maire | un bâtiment acheté sur 10 est offert |
| Le Muet | toutes les 3 min, dénonce un bandit en or |
| Dolly Point-Barre | production +1 % par ville fondée |
| Eusèbe Boum | chaque bandit en or abattu par le joueur en emporte 10 autres |
| Greta Gravier | +10 % de lingots à chaque ville fondée |

#### Étoiles des alliés mythiques (v1.37)

Un allié mythique peut encore progresser, **sans limite**. Le joueur le suit à nouveau (« Viser une étoile »), remplit son objectif, et bat son ravisseur en grand duel. Pas de mini-jeu cette fois : l'étoile est gagnée aussitôt, et l'allié reste suivi pour la ville d'après.

- **Une victoire par ville**, partagée avec les nouveaux alliés mythiques : l'un ou l'autre.
- **Chaque étoile** : +10 % sur son pouvoir, et **+3 % de production totale** (les étoiles de tous les alliés s'additionnent).
- **Objectif** : 10 bâtiments de plus par étoile (160, 170, 180…). Le Maire : +100. Compteurs cumulés : +2 000 bandits, +1 000 critiques, +1 chef de gang.
- **Le ravisseur** tire 6 ms plus vite par étoile, de 380 à 320 ms au plus vif. Perdre ne retire rien ; le délai d'une minute s'écoule aussi quand le jeu est fermé.
- **Pouvoirs sans nombre à grandir** : Mabel a une chance d'ajouter une autre malle (+10 % par étoile), le second passage de la diligence de Hank paie plus, Gédéon ralentit tous les adversaires de 5 ms par étoile (60 au plus).
- **Plafonds** : Rosie et Mortimer à 100 %, le Maire un bâtiment sur 2, le Muet toutes les 30 s.

Les réglages sont dans `powersAt(étoiles)` (`src/content/mythicAllies.ts`) ; les fiches affichent les valeurs réelles. Debug : « Étoile d'allié… » lance le duel.

---

## 7. Formules de synthèse

Notation : `Σ` somme, `Π` produit. Tous les nombres de jeu sont des `Decimal` (break_infinity.js).

Les lingots d'or n'apparaissent dans aucune formule : seuls comptent les nœuds de l'arbre achetés avec eux (voir 10.3).

**Bonus des succès** : `M_succès = 1 + 0,01 × nombreDeSuccèsObtenus` (production uniquement, voir 8.1).

**Production globale ($/s)**
```
P = Σ_i [ baseProd_i × n_i × multPaliers(n_i) × multAllié_i ]
    × Veste × Pantalon × Maire × M_succès × Π(nœuds prod) × Π(buffs événements prod) × Série × MurComplet × Gourde × Lanterne
```

**Renommée**
```
F = 1 × Chapeau × Revolver × Armurier × Π(nœuds renommée)
```

**Chance de critique**
```
c = min(cap, 0,02 + Foulard + Santiags + Tireuse + Σ(nœuds crit))     (cap 0,75 ; 0,85 avec G5)
```

**Prime d'un bandit tué**
```
Prime = PrimeDeBase(L) × Chasseur × Π(nœuds prime) × Π(buffs prime) × (1 + 0,1 × sériesComplètes)
```

`MurComplet` vaut 1,25 quand toutes les affiches sont au mur, 1 sinon (voir 9.6).

Les buffs temporaires (événements) se multiplient entre eux s'ils sont de types différents ; deux buffs identiques ne se cumulent pas, le second **rallonge** le premier.

---

## 8. Succès et statistiques

### 8.1 Règles

- Les succès sont **permanents** (conservés au prestige).
- Chaque succès obtenu donne **+1 % de production** (additif : 100 succès = ×2), affiché dans l'onglet Succès (« Ta légende rapporte +87 % »). Les succès secrets comptent aussi.
- Les succès ne débloquent plus les alliés : ce sont les enlèvements qui s'en chargent (section 6).
- Notification en bas de l'écran (4 s) au déblocage. Succès secrets affichés « ??? » tant qu'ils ne sont pas obtenus.
- Définis en données (`content/achievements.ts`) : `{ id, catégorie, nom, description, condition(état) → booléen, secret? }`. Les séries (seuils, par bâtiment, paliers de dollars, niveaux de bandit) sont **générées**. Les textes sont dans `i18n/fr.ts`. Total : **136 succès**, dont 5 pour le Télégraphe.
- **Vérification** : après chaque changement d'état (tick, tir, achat). Une sauvegarde plus ancienne obtient au chargement les succès déjà mérités.
- **Notifications** (proposition) : au plus 3 à la fois ; au-delà, les 2 premières puis « … et N autres succès ». Un clic sur une notification ouvre l'onglet Succès.
- **Onglet Succès** : bonus total en tête, puis une grille de badges par catégorie. Chaque badge montre un **logo** (crâne, cible, bâtiment, sac de dollars, allié ligoté…) et le **palier** en abrégé (« 250 », « 5 k », « 1 Md ») : on comprend sans survoler. Cadre doré et couleurs s'il est obtenu, gris sinon, « ? » pour un secret ; la notification reprend le logo (`ui/achievements/logo.ts`, `sprites/badges.ts`) ; nom, description et date d'obtention en info-bulle.
- La catégorie « villes fondées » existe déjà, mais son compteur ne bouge qu'à partir de l'étape 7.
- « Le vrai idle » : une heure de jeu en ligne sans tirer (le compteur repart à zéro à chaque tir, et à chaque nouvelle ville).
- « Arrête de me chatouiller » : cliquer sur Billy tire comme partout ailleurs, et compte en plus une chatouille.

### 8.2 Liste (155 succès)

| Catégorie | Seuils | Nombre | Notes |
|---|---|---|---|
| Bandits tués (total) | 1, 250, 5 000, 15 000, 50 000, 250 000, 2,5 millions | 7 | |
| Coups critiques | 10, 100, 500, 10 000, 100 000 | 5 | |
| Clics | 100, 1 000, 10 000, 100 000, 1 million | 5 | |
| Possession par bâtiment | 1, 10, 40, 100, 200 × 13 bâtiments | 65 | |
| Bâtiments en même temps | 50, 100, 250, 500, 1 000, 2 000 | 6 | |
| Dollars gagnés (une ville) | 1 000 puis chaque nom d'échelle : million → décillion, puis aa, ba, ca… | ≈ 20 | générés |
| Niveau de bandit atteint | type 2, 3, 4, 5, puis ★5, ★10, ★25 | 7 | |
| Duels | gagner 1, 3, 10, 50, 100 ; « Trop pressé » (perdre en tirant avant le signal) | 6 | |
| Sauvetages | 1, 10, 25, 50, 70 (tous les alliés au niveau 5) ; sauver un allié sans aucune défaite (« Sans une égratignure ») ; 1 allié mythique ; tous | 8 | |
| Villes fondées | 1, 5, 10, 25, 50, 100 | 6 | |
| Gouverneur | quitter 1, 3, 10 territoires ; voter chaque loi ; signer tous les décrets | 5 | |
| Événements | attraper 1, 50, 500 événements ; 1 et 100 tumbleweeds | 5 | |
| Équipement | 1 pièce au niv. 5 ; tout au niv. 5 (« Dandy du désert ») ; 1 pièce mythique ; les huit | 4 | |
| Secrets | cliquer 50 fois sur Dusty Billy (« Arrête de me chatouiller ») ; ouvrir le mode debug (« Shérif corrompu ») ; jouer 1 h sans cliquer (« Le vrai idle ») | 3 | |

Noms des succès : tous humoristiques, ex. « Premier sang (de poulet) », « Plus rapide que son ombre », « Tycoon du crottin », « Il était une fois dans l'Ouest… puis deux fois… puis dix ».

### 8.3 Statistiques

Deux colonnes : **cette ville** et **depuis le début**.

- Dollars gagnés (clic / production / événements, et total)
- Dollars dépensés
- Bandits tués (autant que de tirs), coups critiques (et taux réel), niveau max de bandit atteint
- Prime record (meilleur kill)
- Bâtiments achetés
- Événements attrapés, tumbleweeds attrapés
- Duels gagnés / perdus, meilleur temps de réaction
- Sauvetages réussis, défaites en sauvetage
- Temps joué (en ligne), temps hors-ligne crédité
- Villes fondées, lingots gagnés au total, lingots dépensés
- Date de début de la partie, de la ville en cours

---

## 9. Événements aléatoires, tumbleweed et duel

### 9.1 Apparition

- Un événement apparaît dans la **scène centrale** à une position aléatoire, reste cliquable **12 s** (×1,5 avec Q5), puis s'efface.
- Délai entre deux événements : tirage uniforme entre **3 et 8 minutes**, divisé par `fréquence = Ceinture × Π(nœuds fréquence)`.
- Un seul événement à l'écran à la fois (hors tumbleweed).
- Les événements ne se produisent pas hors-ligne.
- **Onglet masqué** (proposition) : les délais courent, mais rien n'apparaît ni n'expire ; un événement prêt attend le retour du joueur. Pendant un duel, tout est en pause.
- Les délais ne sont pas sauvegardés : ils repartent au rechargement de la page. Les bonus actifs, eux, sont sauvegardés.
- **Gains en dollars** (diligence, virevoltant, duel) (proposition) : calculés **sans les bonus temporaires**, sinon une diligence pendant une Ruée vers l'or × Café × Élixir vaudrait 56 fois plus.
- « Gâchette folle » passe outre le plafond de critique.

### 9.2 Liste (tous positifs)

| Événement | Poids | Effet |
|---|---|---|
| **Diligence dorée** (traverse l'écran) | 20 | Gain immédiat = `max(4 min de production, 300 primes)` |
| **Pépite géante** | 20 | « Ruée vers l'or » : production ×7 pendant 77 s |
| **Café du cow-boy** (cafetière émaillée) | 10 | « Plus personne ne dort ! » : production ×4 pendant 2 min |
| **Élixir du Dr Miracle** | 10 | « Ça guérit tout, même la pauvreté » : production ×2 pendant 5 min |
| **Gâchette folle** (bouteille de whisky) | 10 | 100 % de critiques pendant 15 s |
| **Avis de recherche** | 10 | Les 50 prochains bandits rapportent ×25 |
| **Chef de gang** | 10 | Propose un duel (9.4) |
| **Attaque du train** | 10 | Propose de cogner à toute vitesse pour du butin (9.10) |

Les poids sont définis en données. Une petite fiche affiche chaque bonus actif sous le compteur de $ : compte à rebours et barre qui se vide (rouge les 5 dernières secondes ; elle se remplit si on reprend le même bonus).

### 9.3 Tumbleweed

- Traverse la scène de gauche à droite toutes les **60 à 180 s** (indépendant de la ceinture), en roulant et rebondissant.
- Cliquable : gain = `max(15 s de production, 30 primes)`, avec un « +X $ » et un petit nuage de poussière.
- Non cliqué : purement décoratif.

### 9.4 Duel

1. Un chef de gang apparaît (l'un des treize du mur des primes, 9.6) avec deux boutons **Accepter** / **Refuser**. Sans réponse en 12 s, il s'en va.
2. Accepté : **face-à-face des regards** (1,7 s, un clic ou Espace le passe), celui de Billy en haut, celui de l'adversaire en bas, puis la scène centrale passe en mode duel (deux silhouettes face à face, fond rouge orangé). Rien d'autre : la grande mise en scène est réservée aux légendes (9.11). Avec les animations réduites, le duel commence tout de suite.
3. Attente aléatoire de **2 à 6 s** (le texte « … » vibre).
4. Signal **« DÉGAINEZ ! »**. Le joueur doit cliquer (ou appuyer sur Espace) avant que le chef ne tire.
5. Temps de réaction du chef :
   `R = max(300 ms, 600 ms − 20 ms × duelsGagnés) + 25 ms × niveau(P3)`
6. **Clic avant le signal** : défaite immédiate (« Trop pressé, cow-boy ! »).
7. **Victoire** : gain = `max(15 min de production, 2 000 primes) × 1,5^niveau(P3)`. Le temps de réaction du joueur est affiché.
8. **Défaite** : aucune pénalité, le bonus est perdu, petite phrase comique.
9. **Treize chefs, cinq allures** (dessins 72 × 92), chaque chef ayant ses couleurs et son nom fixe : le Balafré, hors-la-loi borgne (Black Bart, Cole, Sancho) ; le Trappeur, colosse en manteau de bison (Vern, Gros Jim) ; la Veuve, en cache-poussière et colts dorés (Mad Maggie, Big Bertha, Dirty Dora, Calico Kate) ; le Colonel, déserteur de la cavalerie (Colonel Nick, Colonel Custard) ; le Prêcheur, bible et colt (Frère Joe, Pâle Sam). L'allure ne change pas la difficulté (`src/content/bosses.ts`).
10. Précisions (étape 5) : `duelsGagnés` ne compte ici que les chefs de gang, pas les sauvetages. Les clics sont ignorés pendant la première demi-seconde, pour qu'un double-clic sur « Accepter » ne fasse pas perdre. Refuser ne compte pas comme un événement attrapé.
11. **Au doigt** (v1.33) : le tir part **quand le doigt touche l'écran**, pas quand il se relève (le navigateur attendait la fin du geste, d'où 100 à 200 ms de perdues). Le temps est lu sur l'heure du geste, le chronomètre ne part qu'une fois « DÉGAINEZ ! » vraiment affiché, et un geste fait à temps mais reçu en retard (60 ms au plus) compte. Un écran tactile laisse 60 ms de plus, dans tous les duels.

### 9.5 Duel de sauvetage (alliés otages)

Même geste que 9.4 (les regards, attendre « DÉGAINEZ ! », puis tirer le premier), avec ces différences :

- **Déclenché par le joueur** depuis un avis d'enlèvement (section 6), jamais aléatoire.
- Temps de réaction du ravisseur :
  `R = 440 ms − 20 ms × (niveauVisé − 1) + 25 ms × défaitesConsécutives`, plafonné à 700 ms, `+ 25 ms × niveau(Q3)`.
  Soit 440 / 420 / 400 / 380 / 360 ms pour les niveaux 1 à 5. Le ravisseur s'échauffe : −10 ms après chaque touche, sans passer sous 280 ms.
- **En plusieurs manches** : il faut placer **1 / 2 / 3 / 4 / 5 touches** selon le niveau visé. Une seule balle reçue (trop lent ou trop tôt) et le duel est perdu. Attente du signal : 2 à 6 s à la première manche, 1,2 à 4 s ensuite.
- **L'équipement compte** : Revolver niv. 5 = une touche de moins à placer (jamais moins d'une) ; Veste niv. 4 ou plus = encaisse une balle par duel.
- **Faux signaux** à partir du niveau 3 : une manche sur deux, le ravisseur crie autre chose (« DÉJEUNEZ ! », « DÉGUISEZ-VOUS ! »…) pendant 0,55 s, sans la cloche. Tirer dessus est une faute.
- **Revolver requis** : un ravisseur de niveau n demande un Revolver niv. n. Sans lui, pas d'enlèvement ; un avis apporté d'une ville précédente attend que Billy soit réarmé. L'allié garde son bonus pendant ce temps. Ce verrou ne ralentit pas la partie (simulation : aucun sauvetage retardé pour le joueur type), il garantit seulement d'être équipé. Un verrou plus dur, sur l'équipement total, retardait des sauvetages de 12 h ou bloquait la partie.
- Chances estimées de gagner du premier coup (calcul, joueur équipé ; 250 à 400 ms de réaction, quelques départs anticipés) : environ 96 / 92 / 78 / 83 / 39 %. À ajuster en jouant.
- **Défaite** : réessai possible au bout de 60 s, sans rien perdre.
- **Victoire** : l'allié gagne un niveau, pas d'argent. Une victoire de sauvetage ne compte pas pour le Chasseur de primes, mais compte pour les succès de duel.
- Le ravisseur a l'une des cinq allures de 9.4 : pour le premier, une allure et des couleurs propres à chaque allié, puis cousin (le Prêcheur, ou le Trappeur), tante (la Veuve), grand-père (le Colonel), mère (la Veuve).
- Décor : l'allié en pied, bâillonné et ligoté à un poteau à côté du ravisseur, gigote pendant l'attente ; une fois sauvé, il s'avance, libre, avec son objet.

### 9.6 Mur des primes

Une collection d'affiches « Wanted », ouverte par le bouton **Primes** (touche W). Elle est **permanente** : rien ne se perd au prestige.

- **27 affiches en 6 séries** : les 13 chefs de gang, rangés par allure (Balafrés 3, Trappeurs 2, Veuves 4, Colonels 2, Prêcheurs 2), et les 14 premiers ravisseurs.
- **En plus, « Les Ravisseurs de la Ligne »** (v1.35, 3 affiches, visibles dès la gare des Rocheuses) : +10 % de primes comme les autres séries, mais elle ne compte ni pour le mur complet ni pour la poule en or. Un mur déjà fini le reste.
- Un chef battu en duel donne son affiche ; les victoires suivantes ajoutent au tampon « VAINCU ×n ». L'affiche d'un ravisseur vient avec le premier sauvetage de son allié : les parties existantes les ont donc déjà. Les chefs battus avant la v1.5 n'étaient pas notés : ils sont à rebattre.
- Une affiche manquante montre une silhouette et « ??? ».
- **Bonus** : **primes +10 %** par série complète (soit +60 % en tout), et **production ×1,25** quand le mur est complet.
- Pour que la fin ne traîne pas, un défi sur deux au moins vient d'un chef qui manque encore ; la fiche du défi le signale (« Manque à ton mur ! »).
- Données dans `content/bosses.ts` (`BOSSES`, `WALL`), calcul dans `core/engine/wall.ts`, noms et crimes dans `i18n/fr.ts`. Le joueur simulé remplit aussi son mur : les cibles de la section 12 en tiennent compte.

### 9.7 Carte WANTED à partager

- Bouton « Ma carte WANTED à partager » en haut du mur des primes. C'est une image de 1 120 × 1 480 pixels : Billy de trois quarts dos avec son équipement et son cheval, devant la **vraie ville du joueur**.
- Elle affiche le nom choisi (22 caractères au plus, « Dusty Billy » par défaut), la fortune amassée depuis toujours, la ville, le meilleur temps en duel, les bandits abattus, les affiches, les alliés sauvés, les succès, et l'adresse du jeu.
- Trois sorties : copier l'image, la télécharger, ou la partager (seulement si l'appareil le permet, surtout les téléphones). Tout est dessiné dans le navigateur, rien n'est envoyé.
- Contenu dans `core/engine/wantedCard.ts`, dessin dans `ui/panels/wantedImage.ts`.

---

### 9.8 Rivaux (classement entre amis)

Facultatif, et présent seulement si le serveur est configuré (15.10). Un joueur crée un groupe et envoie le lien `…#groupe=CODE` (code de 8 caractères) ; les autres choisissent un nom et rejoignent.

- **Six classements** : fortune amassée, duel le plus rapide, villes fondées, affiches, bandits abattus, succès. À égalité, même rang. Le premier de chaque porte un titre (« Le plus riche », « La gâchette la plus rapide »…), dès que le groupe compte deux joueurs.
- **Photo de profil** : la tête de Billy dans la tenue du joueur, skin compris ; en tenue normale, on voit son équipement. Un joueur dont le jeu n'est pas à jour a un Billy sans équipement.
- **Aucun bonus de jeu** : le classement ne donne que la gloire. Le groupe sert aussi au siège en coop, qui, lui, rapporte (9.12).
- **Mise à jour** : à l'ouverture du panneau et toutes les 5 minutes quand on regarde le jeu.
- **Vie privée** : le groupe voit le nom, la ville, les scores et la dernière activité. Quitter le groupe efface la ligne. Un joueur absent 90 jours est retiré.
- **Triche** : le jeu calcule ses scores lui-même, donc un bricoleur peut mentir. On l'accepte entre amis. Le serveur refuse seulement les valeurs absurdes, et 🐞 signale qui a ouvert le mode debug.
- **Identité** : un secret par joueur, rangé dans la partie (`permanent.league`), empêche d'écrire le score d'un autre. Il suit la synchro et survit à « Tout effacer » (le score repart alors de zéro).
- **Limites** : 50 joueurs par groupe, 5 000 au total.
- **Code** : `server/src/league.ts`, `src/sync/league.ts`, `store/leagueStore.ts`, `LeaguePanel.tsx`.

### 9.9 Skins de Billy

Purement cosmétiques : aucun bonus, pour que chacun porte ce qui lui plaît. Un skin remplace toute la tenue, mais **l'arme reste celle du joueur**. « Tenue normale » montre l'équipement du moment. Visible dans la rue, en duel et sur la carte WANTED.

| Skin | Condition | Dessin |
|---|---|---|
| La Rouquine | 1 chef de gang battu en duel | tresse, corset rouge, jupe d'écuyère à franges, plume au chapeau |
| Sac à patates | 10 duels perdus | toile de jute rapiécée, casserole sur la tête, pieds nus |
| Ronin | un duel gagné en 300 ms ou moins | chapeau conique, kimono à vagues, hakama, katana au côté |
| La Girafe | 100 événements attrapés | pelage à taches, long cou, bandana, chapeau trop petit coincé entre les cornes |
| Poussière | 50 duels gagnés | pistolero original, façon western spaghetti : mal rasé, yeux en fente, veste indigo, cartouchières croisées, chapeau couleur de sable, bottes poussiéreuses |
| Croque-mort | 10 000 bandits abattus | haut-de-forme, redingote, mètre ruban dans la poche |
| Déguisé en cactus | 30 nuits passées en jeu (6 h) | cactus fleuri, dans son pot |
| Bandit masqué | chaque chef de gang battu une fois | foulard rouge, maillot rayé, sac de butin |
| Costume de poulet | tous les compagnons | combinaison de plumes, crête, bec |
| Banquier véreux | 1 000 lingots gagnés au total | costume rayé, melon, monocle, cigare, billets qui dépassent |
| Fantôme de l'Ouest | 10 villes fondées | spectre bleuté, trou dans le chapeau, traîne de brume |
| Billy en or | 12 accessoires au niveau 5 | l'équipement du moment, coulé dans l'or |
| Cavalier de braise | la gare du Pacifique | long manteau noir fendu de lave, chapeau en feu, pas de visage : deux yeux qui brûlent |
| Marshal | 15 médailles (9.12) | long manteau blanc, pèlerine, étoile d'argent dans le dos |
| Billy à vapeur | 45 médailles (9.12) | automate en cuivre, foyer dans le dos, tuyau de poêle en guise de chapeau |

- **Cavalier de braise** : son chapeau et son écharpe brûlent, des braises montent autour de lui, et ses tirs crachent une grande flamme (`Embers.tsx`). Immobile en mode allégé et en animations réduites.
- Débloqués par des compteurs qui ne redescendent jamais, donc calculés sur la partie : rien à sauvegarder à part le choix, et les exploits passés comptent. Exception : les skins à médailles s'achètent, et se montrent avant l'achat.
- **Garde-robe** : dans le menu déroulant (touche V). Skins verrouillés en silhouette, avec condition et avancée. Notification au déblocage.

### 9.10 Attaque du train

Des bandits pillent un train : « Foncer ! » ou « Laisser filer ». Le train s'arrête dans la rue, deux secondes pour lire la consigne, puis **15 secondes pour cliquer le plus vite possible** (souris, doigts ou Espace).

- **Un clic = un sac** = `max(6 s de production, 7 primes)`, sans les bonus temporaires (9.1). Aucun palier : plus on clique, plus on gagne.
- Repères : 40 sacs valent une diligence dorée ; un joueur type en ramasse 68 à 112, soit 7 à 11 min de production.
- **Aucune limite de clics** (choix du joueur) : un clic automatique en profite donc à fond, on l'accepte entre amis. Maintenir Espace ne compte qu'une fois.
- Refuser ou ne rien ramasser ne coûte rien. Pendant l'attaque, événements, compagnon et série attendent, comme en duel.
- Fiche de fin : sacs, gain, record personnel. Stats : trains attaqués, record de sacs.
- La diligence dorée passe du poids 30 à 20 : les autres événements gardent la même fréquence.
- **Code** : `HEIST` dans `content/events.ts`, `heistStore.ts`, `HeistCast.tsx`, `HeistOverlay.tsx`, dessin dans `sprites/heist.ts`.

### 9.11 Duels de légende

Un gardien par gare de la Ligne (10.8), chacun avec sa règle. Commun à tous : trois touches, 30 ms de plus par défaite (maximum 900 ms), une grande entrée en scène.

#### Le Sourd (gare 1)
 **Ni son ni texte au moment de tirer** : tout se lit sur ses mains.

- Trois touches, sans se faire toucher. La Veste de niveau 4 ou plus encaisse une balle, comme en sauvetage.
- Attente de 2,5 à 6,5 s, coupée de **fausses pistes** de 0,75 s : il touche son chapeau, ou lève son cornet acoustique. Toujours 0,45 s de calme avant le vrai geste. Tirer trop tôt = duel perdu.
- Il tire 720 ms après avoir sorti son arme, 40 ms de moins à chaque touche reçue. Chaque défaite lui coûte 30 ms (maximum 900 ms).
- Défaite : rien n'est perdu, revanche immédiate.
- **Entrée en scène** (11,6 s, un clic ou Espace la passe), montée comme un western :
  1. le ciel rougit, un virevoltant traverse, les passants s'enfuient ;
  2. sa silhouette grandit devant un soleil géant ;
  3. sa botte tombe dans la poussière, l'éperon tourne ;
  4. sa main tremble au-dessus de l'étui ;
  5. les regards se croisent et se plissent, puis quatre coupes de plus en plus rapides et serrées ;
  6. noir, puis son nom claque, criblé de trois balles.

  Pour une revanche, seulement le nom (1,9 s). Avec les animations réduites, le duel commence tout de suite.
- **Une nouvelle légende demande** les poses de chaque tireur, ses deux regards, ses plans `boot`, `spur`, `hand`, `handTense` (un test le vérifie), et deux fonds `cinema.sun.<gare>` et `cinema.dirt.<gare>`.
- **Regards** (`sprites/gazes.ts`) : un dessin par skin de Billy, et en tenue normale le chapeau suit l'équipement. Un dessin par allure de chef, recoloré pour chacun des treize chefs et des ravisseurs. Un nouveau skin ou une nouvelle allure demande donc aussi son regard.
- **Pendant le duel** : chaque touche fait trembler la rue et flasher l'écran. À la dernière, la balle traverse l'écran au ralenti (1,3 s), son chapeau s'envole, il vacille et s'écroule au ralenti, puis la fiche de victoire apparaît.
- Équité : pas de battement de cœur ni de teinte à l'écran ; les quatre poses sont chargées d'avance ; la nuit ne l'assombrit pas.
- **Code** : `LEGEND` (commun) et `LEGENDS` (une fiche par gare) dans `content/line.ts`, `duelStore.ts` (`startLegend`), `DuelIntro.tsx`, `DuelLooks.tsx` et `LegendCast` dans `Scene.tsx`. Dessins : `legends.ts`, `legendBrothers.ts`, `legendTrapper.ts` et `cinema.ts` dans `sprites/`.

#### La Fratrie (gare 2)

Trois frères, **un par manche**. Signal « DÉGAINEZ ! » normal : la difficulté est de changer de rythme.

| Frère | Attente | Il tire en | Particularité |
|---|---|---|---|
| Primo, l'aîné | 5 à 9 s | 560 ms | il fait durer |
| Secundo, le farceur | 3,5 à 7 s | 600 ms | crie de faux signaux (« DÉJEUNEZ ! »…) |
| Tertio, le benjamin | 0,9 à 2,6 s | 480 ms | tire presque tout de suite |

- Pas d'échauffement d'une touche à l'autre : chacun a sa vitesse. Un frère touché s'envole, le suivant prend sa place pendant la pause.
- Entrée en scène : trois silhouettes et des bisons devant le soleil, trois bottes en cadence, trois mains, trois regards.

#### Le Trappeur blanc (gare 3)

**Aucun signal**, et la neige le cache une seconde sur deux.

- On le voit 1 s, une bourrasque le cache 0,7 à 1,3 s, de une à quatre fois. Il ne dégaine **qu'en réapparaissant** : tirer quand il est visible sans fusil, ou caché, est une faute.
- 7 fois sur 10, il réapparaît avec autre chose en main (piège à loup, gourde). Il tire en 740 ms, 40 ms de moins par touche reçue.
- Entrée en scène dans le blizzard : sa silhouette disparaît et réapparaît, chaque fois plus près.

#### Le Mirage (gare 4)

**Aucun signal, trois images.** Seul le vrai a une **ombre sombre** sous les pieds.

- Attente de 4 à 9 s. Une fausse image dégaine (0,75 s), la brume les cache toutes (0,6 s), puis le vrai a changé de place. Toujours 1 s de calme pour retrouver l'ombre avant le vrai tir.
- Il tire en 780 ms, le temps de vérifier qui dégaine. Le texte rappelle la règle pendant tout le duel.

#### La Dynamiteuse (gare 5)

**Une mèche à la place du signal** : tirer quand l'étincelle est dans la zone rouge (de 82 % au bout).

- L'étincelle avance par à-coups et atteint la zone en 0,9 à 2,8 s, à allure régulière sur les dernières 0,25 s. Il reste 270 ms pour tirer, 40 ms de moins à chaque touche (donc 230, puis 190), 30 ms de plus par défaite. Durci deux fois avant la sortie : le joueur trouvait 460, puis 340 ms trop simples.
- Comme on la voit venir, ce n'est pas un temps de réaction : il n'est ni affiché, ni compté comme record.
- La mèche bouge même avec les animations réduites : c'est la règle, pas un décor.

#### Ton double (gare 6)

Billy dans **la tenue du moment du joueur**, en violet, **vu de face**, les yeux rouges : chaque skin a donc aussi un dessin de face (`OUTFITS` dans `legendDouble.ts`), et une nouvelle tenue en demande un. Les règles déjà apprises reviennent, une par manche.

| Manche | Il tire en | Règle |
|---|---|---|
| Les faux signaux | 560 ms | crie de faux signaux, comme Secundo |
| Le silence | 680 ms | aucun signal, deux feintes (fait tourner son arme, salue) : tirer quand il pointe son arme |
| Ton propre record | record + 130 ms, entre 390 et 520 ms | signal normal |

- **Code** des trois : `images`, `fuse`, `silent` et `record` dans `LEGENDS` ; dessins `legendMirage.ts`, `legendBlaster.ts`, `legendDouble.ts` ; `FoeSprite.tsx` habille le double.

### 9.12 Siège en coop

Un ennemi énorme que tout le groupe de Rivaux (9.8) use ensemble, **sans chrono ni rendez-vous**. Jusqu'à la v1.28, c'était un combat de 90 s, une fois par heure : trop court et trop rare selon le joueur, qui voulait « un long combat que tu peux reprendre quand tu veux », sans pause entre deux.

- **Au repaire des bandits** : le siège se passe loin de la ville, dans un canyon en cul-de-sac (grottes, passerelles, pont de corde, camp), de jour comme de nuit. Un court fondu fait le trajet. Demandé par le joueur : la ville derrière le fort n'avait pas de sens.
- **On entre et on sort quand on veut** : pastille au bas de la rue, ou panneau Rivaux ; bouton doré « Revenir en ville » pendant le combat. Les dégâts restent, des jours s'il le faut. Pendant qu'on se bat, événements et compagnon attendent ; après 3 min sans un tir, on rentre en ville tout seul.
- **Dès que l'ennemi tombe, n'importe qui lance le suivant.** Le fort, le gang et le train blindé (v1.40) se relaient ; un des 13 chefs du Mur des primes, tiré au sort, commande.
- **Quatre étapes**, et l'ennemi se casse à vue d'œil :

| Étape | Fort Sans-Loi | Le gang au complet | Le train blindé | Vie par combattant | Médailles |
|---|---|---|---|---|---|
| 1 | Palissade | Roues | Fourgon de queue | 9 000 | 2 |
| 2 | Tours | Blindage | Wagon-canon | 10 500 | 2 |
| 3 | Porte | Mitrailleuse | Wagon-coffre | 12 000 | 2 |
| 4 | Le chef, dans le portail béant | Le chef, sur l'épave | Le chef, sur la locomotive | 13 500 | 6 |

**Combat** : chaque clic ou Espace est un tir, sans limite, et tout le monde frappe pareil, riche ou fauché. La **cible jaune** change de place toutes les 3 s et vaut **5 tirs, 6 dès qu'un ami est présent**. Une **salve** toutes les 17 s en moyenne : après 1,1 s d'avertissement, tirer pendant 1,5 s laisse sonné 3 s. Les canons se taisent 4 s à l'arrivée et après chaque étape. Les amis présents sont dans la rue, dans leur tenue ; une cloche annonce un renfort.

**Le train blindé** (v1.40) : même vie, mêmes étapes, mêmes récompenses ; c'est le geste qui change.
- *La poursuite* : elle se passe dans la grande plaine, de jour comme de nuit. Tout le monde est au galop, dans sa tenue : Billy sur son cheval (à défaut, une mule empruntée), les amis derrière lui.
- *La cible court* sur les toits, d'un wagon à l'autre : 1,9 s de course (110 pixels de la scène par seconde au plus), puis 1,1 s d'arrêt. Elle est portée par un bandit masqué, et par le chef à la dernière étape. La zone à toucher fait 32 px de rayon au moins, contre 24 ailleurs.
- *Les tunnels remplacent les salves*, au même rythme : coup de sifflet de 1,1 s, puis 1,5 s derrière la colline. Tirer dans la roche laisse sonné 3 s.
- *Chaque étape décroche un wagon*, qui reste en arrière ; le suivant prend sa place. À moitié de sa vie, un wagon montre ses trous.
- *Vérifié* en visant avec 0,18 s de retard : toutes les balles touchent la cible, sur PC comme sur téléphone. La durée reste donc celle du fort.
- Pour tous les ennemis, une salve commencée pendant le répit d'arrivée ne compte plus : on n'arrive jamais au milieu.

**Vie** : 45 000 par combattant attendu, soit une demi-heure de tir, durée voulue par le joueur (repère : 7 clics/s, 70 % sur la cible, salves évitées, 22 à 27 dégâts/s ; un cliqueur très rapide mettra moins). Elle est fixée au lancement et ne bouge plus.
- *Combattants attendus* : ceux qui ont fait au moins 5 % des dégâts du siège précédent ; au tout premier, les membres du groupe vus ces 3 derniers jours.
- *De plus en plus coriace* : +5 % par siège, jusqu'à moitié plus.

**Récompenses**, étape par étape, à tous ceux qui y ont tiré, **même absents quand elle tombe** (notification au retour) :
- Dollars au prorata des dégâts : max(30 min de production, 1 500 primes) pour 22 500 dégâts, un quart d'heure de tir.
- Médailles du tableau, échangées contre deux skins (9.9) : 12 par siège, cinq sièges pour tout avoir.
- 1 malle à la première victoire du jour.

**Simulation** (dix villes, deux parties par profil ; d'une partie à l'autre, le hasard pèse autant que le siège) :

| Siège par heure de jeu | Type | Actif |
|---|---|---|
| Aucun | 21,5 et 23,9 h | 15,3 et 13,0 h |
| 5 min | 21,4 et 22,7 h | 15,0 et 13,4 h |
| 15 min | 20,8 et 20,0 h | 14,6 et 13,1 h |
| Sans arrêt | 19,4 et 20,0 h | 16,4 et 12,3 h |

- **Réseau** : le serveur garde les étapes passées et les dégâts de chacun à chaque étape. Le jeu envoie son total toutes les 2 s (5 s sans tirer), montre ses propres tirs tout de suite et garde ceux d'une coupure tant que la page reste ouverte. Hors du combat, il regarde une fois par minute, toutes les 15 s si un ami se bat. Salves et cibles se calculent à partir de l'heure : tout le monde voit les mêmes sans rien échanger. Quitter le groupe retire ses dégâts du siège en cours.
- **Triche** : le serveur écarte seulement plus de 100 dégâts par seconde ; les récompenses sont calculées par le jeu. Accepté entre amis.
- **Code** : règles partagées dans `content/raid.ts`, `RAID_REWARD` dans `content/events.ts`, `core/engine/raids.ts`, `store/raidStore.ts`, `RaidCast.tsx`, `RaidOverlay.tsx`, `StageBar.tsx`, `RaidBanner.tsx`, `RaidCard.tsx`, `server/src/raid.ts`. Le train : `runner` dans `content/raid.ts`, `sprites/raidTrain.ts`, `street/chase.ts` (sol qui défile, colline, cavaliers), galop dans `sprites/horse.ts`, `RaidTrain.tsx`. Debug : « Essai du siège » (ou « Essai du train blindé ») lance une répétition sans récompense, à la vraie durée, avec trois faux équipiers ; elle garde ses dégâts quand on repart en ville. « Étape suivante » saute une étape, « Arrêter l'essai » la termine. Décor : `assets/street/hideout.ts`, paroi `hideout` dans `skyline.ts`.

## 10. Prestige : « Fonder une nouvelle ville »

### 10.1 Lingots gagnés

On note `L` les **dollars gagnés depuis le début de la partie**, toutes villes confondues.

```
lingotsTotaux(L) = floor( 10 × (L / (2,5 × 10^13))^0,4 )
gainAuPrestige = lingotsTotaux(L) − lingotsDéjàGagnés
```

| Dollars gagnés au total | Lingots totaux |
|---|---|
| 80 milliards | 1 |
| 2,5 billions | 3 |
| 25 billions | 10 |
| 250 billions | 25 |
| 2,5 billiards | 63 |
| 25 billiards | 158 |
| 250 billiards | 398 |
| 250 trillions (2,5 × 10^20) | ≈ 6 300 |
| 250 trilliards (2,5 × 10^23) | 100 000 |
| 250 quadrillions (2,5 × 10^26) | ≈ 1,58 million |

La constante `2,5 × 10^13` (« seuil des lingots ») est **le principal réglage du rythme** : elle vit dans un seul fichier de configuration (`content/balance.ts`). La modifier demande une migration des lingots déjà gagnés (v3 et v5 en sont les modèles). La multiplier par 10 rallonge chaque ville d'environ 40 à 50 % (voir 12.4).

- Le bouton « Fonder une nouvelle ville » est actif dès que le gain est ≥ 1 lingot.
- L'écran de prestige affiche le gain, les lingots en poche, les nœuds qu'on pourra s'offrir juste après la fondation, et un conseil : « Les pionniers avisés attendent de doubler leurs lingots. »
- Précisions (étape 7) : une barre montre l'avancée vers le lingot suivant ; l'aperçu cite les améliorations accessibles, ancêtres à acheter compris. La fondation demande une confirmation qui rappelle ce qu'on perd et ce qu'on garde, et elle est impossible pendant un duel. Les avis d'enlèvement en attente sont annoncés de nouveau à l'arrivée.

### 10.2 Reset

| Perdu | Conservé |
|---|---|
| Dollars | Lingots (non dépensés) et lingots gagnés au total |
| Bâtiments | Arbre de prestige |
| Équipement (sauf les pièces mythiques, 5.10) | Succès, pièces mythiques et dollars versés dans la Forge |
| Buffs en cours | Niveaux des alliés et avis d'enlèvement en attente |
| | Statistiques « depuis le début » |
| Stats « cette ville » | Historique des villes, réglages |

### 10.3 Rôle des lingots d'or

Les lingots d'or sont **uniquement une monnaie** (décision D2) :

- on ne les gagne **qu'en fondant une nouvelle ville** ;
- les posséder **ne donne aucun bonus** : ni production, ni prime ;
- ils servent **seulement** à acheter des améliorations permanentes dans l'arbre de prestige (10.5).

Conséquence d'équilibrage : l'arbre porte toute l'accélération d'une ville à l'autre. Il est donc dimensionné en conséquence, avec des nœuds à beaucoup de niveaux.

### 10.4 Noms de villes

Génération : `préfixe + suffixe`, sans doublon dans l'historique (retirage, puis suffixe numérique « II », « III » en dernier recours).

- Préfixes : Dusty, Rattlesnake, Coyote, Buzzard, Dead Mule, Whiskey, Cactus, Lonesome, Sidewinder, Broken Spur, Greasy, Muddy, Lucky, Tumbleweed, Bouse, Saint-Crotale, Trou-Perdu, Poussière…
- Suffixes : Gulch, Creek, Springs, Flats, Canyon, Junction, Ridge, Hollow, Bend, Mesa, Gap, Wells, City, -sur-Sable, -les-Bains…
- Historique : liste `{ nom, numéro, fondéeLe, duréeDeLaVille, dollarsGagnés, lingotsGagnés }`, affichée dans l'onglet Prestige. La ville de départ s'appelle **Dusty Gulch**.

### 10.5 Arbre de prestige (22 nœuds, 129 niveaux)

Racine unique, puis 4 branches. Coûts en lingots d'or.

- Un nœud peut avoir **plusieurs niveaux** (`niveauMax`). Coût du niveau n : `coûtNiv1 × croissance^(n−1)`, arrondi à l'entier.
- Les effets se cumulent par niveau : les multiplicateurs se **multiplient** (G1 niveau 4 = prime ×1,4⁴ ≈ ×3,8), les ajouts s'**additionnent**.
- Les nœuds de renommée et de prime restent mesurés : en simulation, des nœuds trop forts faisaient exploser le clic et tomber les villes à moins de 20 min.
- Un nœud s'achète dès que son parent a **au moins 1 niveau**, à tout moment (pas seulement juste après une fondation).
- Les achats sont définitifs : pas de remboursement (proposition).
- Q5 allonge aussi l'avis de recherche (75 bandits au lieu de 50), mais pas les virevoltants. P3 et Q3 s'ajoutent après les limites de temps de réaction des duels.

| ID | Nom | Effet par niveau | Niv. max | Coût niv. 1 | Croissance | Effet au max | Parent |
|---|---|---|---|---|---|---|---|
| R0 | Charte de la ville | production et prime ×1,5 | 1 | 1 | — | ×1,5 | — |
| **Économie** | | | | | | | |
| E1 | Bureau de poste | production ×1,25 | 25 | 3 | ×2,2 | ×265 | R0 |
| E2 | Main-d'œuvre pas chère | coût des bâtiments ×0,95 | 5 | 25 | ×4 | −23 % | E1 |
| E3 | Ruée vers l'or | production ×1,5 | 10 | 30 | ×3,5 | ×57,7 | E2 |
| E4 | Grenier à blé | production ×1,5 | 3 | 300 | ×4 | ×3,4 | E3 |
| E5 | Capitale du Far West | production ×2 | 1 | 2 000 | — | ×2 | E4 |
| **Gâchette** | | | | | | | |
| G1 | Poudre de qualité | prime ×1,4 | 20 | 3 | ×2,2 | ×837 | R0 |
| G2 | Œil de lynx | critique +1 % ; série pleine +5 % | 5 | 25 | ×3 | +5 % ; +25 % | G1 |
| G3 | Balles en argent | prime ×2,8 ; chaque tir +0,2 % de la production | 5 | 40 | ×3,5 | ×172 ; +1 % | G2 |
| G4 | Stand de tir | prime ×1,8 ; série pleine +10 % | 3 | 400 | ×5 | ×5,8 ; +30 % | G3 |
| G5 | Main la plus rapide de l'Ouest | critique +10 %, plafond porté à 85 % ; la série tient 3 s de plus | 1 | 3 000 | — | | G4 |
| G6 | Légende vivante | prime ×5 | 1 | 50 000 | — | ×5 | G5 |
| **Primes** | | | | | | | |
| P1 | Affiches « Wanted » | prime ×1,25 ; bandit en or +0,5 s | 20 | 4 | ×2,2 | ×86,7 ; +10 s | R0 |
| P2 | Réputation sulfureuse | prime ×1,5 ; bandits en or ×1,25 plus fréquents | 3 | 100 | ×5 | ×3,4 ; ×1,95 | P1 |
| P3 | Duelliste | chef de gang +25 ms de réaction ; gains de duel ×1,5 | 4 | 300 | ×3 | +100 ms ; ×5,1 | P2 |
| P4 | Tête mise à prix | prime ×2 ; bandit en or +2 s | 5 | 150 | ×3,5 | ×32 ; +10 s | P3 |
| **Pionnier** | | | | | | | |
| Q1 | Écurie | plafond hors-ligne +2 h | 6 | 10 | ×3 | +12 h | R0 |
| Q2 | Almanach du fermier | fréquence des événements ×1,1 | 5 | 50 | ×3 | ×1,61 | Q1 |
| Q3 | Négociateur | ravisseurs +25 ms de réaction en duel de sauvetage | 2 | 200 | ×10 | +50 ms | Q2 |
| Q4 | Pension du pionnier | taux hors-ligne +10 points (plafonné à 100 %) | 2 | 500 | ×4 | +20 points | Q3 |
| Q5 | Bonne étoile | événements visibles et buffs ×1,5 plus longs | 1 | 1 500 | — | ×1,5 | Q4 |
| Q6 | Grand Ouest | plafond hors-ligne +12 h | 1 | 25 000 | — | +12 h | Q5 |

Repères de coût : la 1ʳᵉ ville rapporte environ 10 lingots, de quoi acheter R0 et 2 ou 3 premiers niveaux. Le niveau 15 d'E1 coûte environ 190 000 lingots ; le niveau 25 dépasse 10^9, il n'est pas atteignable dans la couche 1 et laisse de la marge pour la 2ᵉ couche. En simulation, un joueur type possède environ 500 000 lingots vers la 16ᵉ ville, avec E1 au niveau 15, E3 au niveau 7, G1 au niveau 12 et P1 au niveau 11.

Quand un niveau est abordable, son bouton brille dans l'arbre et l'écran de prestige l'annonce, pour que dépenser ses lingots reste un moment plaisant.

Interface : nœuds en cercles reliés par des cordes, niveau affiché « 3/10 », info-bulle avec l'effet actuel, l'effet au niveau suivant et le coût.

### 10.6 Architecture prête pour une 2ᵉ couche

- L'état est découpé en **portées de reset** : `run` (remis à zéro par la couche 1), `layer1` (lingots, arbre, historique : remis à zéro en changeant de territoire, 10.7), `permanent` (succès, niveaux des alliés et avis d'enlèvement, stats globales, réglages).
- La fondation est une fonction pure (`core/engine/prestige.ts`) qui recrée la seule portée `run`. Le départ du Gouverneur (`core/engine/governor.ts`) recrée `run` et `layer1`. Les deux partagent l'arrivée en ville (`arrive`).

### 10.7 Le Gouverneur : changer de territoire (v1.38)

**Quand** : dès que la gare du Pacifique est construite (≈ 40 h de jeu actif, vers la 21ᵉ ville). Facultatif : on peut rester aussi longtemps qu'on veut. Le bureau du Gouverneur est dans le Menu (touche U) ; il brille jusqu'à la première visite.

**Fiction** : une ligne entière jusqu'à l'océan, l'Union remarque Billy. Elle lui propose un territoire vierge, où il fonde des villes selon ses propres lois.

**Ce qu'on laisse** : dollars, bâtiments, équipement ordinaire, lingots, arbre d'améliorations, liste des villes (résumée dans les archives). **Ce qu'on garde** : alliés, compagnons, mythiques, étoiles, équipement mythique, Forge, accessoires, malles, skins, affiches, médailles, succès, statistiques, la Ligne et ses six gares. Tout ce qui s'ouvrait à un nombre de villes ou de lingots compte ceux de tous les territoires : rien ne se referme.

**Une terre plus rude** : à partir du deuxième territoire, les bonus de production et de prime gardés (succès, alliés, gares, affiches, étoiles, pièces mythiques, accessoires) pèsent 10 000 fois moins :
```
bonusEffectif = 1 + bonusGardés / 10 000
```
Équipement, arbre, série, bonus temporaires et lois comptent en entier. On ne gagne donc jamais moins qu'en débutant une partie neuve : une première version divisait tout, et la première prime tombait à 0 $. Sans cette rudesse, ce qu'on garde ferait défiler le territoire en deux heures.

**Signatures** : une à 100 000 lingots gagnés dans le territoire, puis une à chaque triplement (300 000, 900 000…). Elles sont données au départ.
```
signatures = 1 + floor( log3( lingotsGagnésIci / 100 000 ) )
```

**Lois** : on en vote deux par départ, valables jusqu'au suivant. Chacune a un avantage et un défaut. Une loi payante se débloque une fois pour toutes, avec les signatures en poche et celles du départ en cours.

| Loi | Avantage | Défaut | Coût |
|---|---|---|---|
| Mains propres | production ×4 | les tirs ne paient plus (sauf tant qu'on n'a aucun bâtiment) | libre |
| Gâchette facile | primes ×10, la série ne retombe jamais | production ÷2 | libre |
| Monopole | un bâtiment au choix ×20 | tous les autres ÷2 | libre |
| Couvre-feu | toujours nuit, bandits en or ×3 | gains hors du jeu ÷2 | 2 |
| Loi du duel | un chef de gang toutes les 5 min, payé ×3 ; 3 malles en plus toutes les 5 victoires | aucun autre événement | 2 |
| Petites villes | bâtiments à moitié prix | 200 exemplaires de chaque au plus | 2 |

Mains propres et Gâchette facile s'excluent. Les lois en vigueur sont rappelées sous l'argent ; un clic ouvre le bureau. Le Couvre-feu l'emporte sur le réglage jour / nuit.

**Réglage** (`sim/governor.ts`, trois parties menées jusqu'au Pacifique, joueur type) : première signature en 1 à 2 h, deuxième en 2 à 4 h 30, troisième en 5 h 30 à une dizaine d’heures, parfois plus. Les premières villes défilent en quelques minutes, puis le rythme retombe vers la dixième. Valeurs de la proposition changées : rudesse de 10 000 sur les seuls bonus gardés, au lieu de ÷1 000 sur toutes les recettes, primes ×10 au lieu de ×5, 200 exemplaires au lieu de 100 (la partie se bloquait vers la 11ᵉ ville), et la Loi du duel paie ×3 au lieu d'une malle par victoire, que chaque chef donne déjà.

**Technique** : fonctions pures dans `core/engine/governor.ts` et `core/formulas/territory.ts`, contenu dans `content/laws.ts`. Les lingots se calculent sur `layer1.earned` (dollars gagnés dans le territoire), plus sur le total de la partie. Sauvegarde version 7.

**Décrets** : signés une fois, valables dans tous les territoires. Ils se paient avec les signatures en poche (pas celles du départ en cours).

| Décret | Effet | Coût |
|---|---|---|
| Prospecteurs | chaque nouvelle ville démarre avec 10 exemplaires des 3 premiers bâtiments, en plus de ceux de Dynamite Dan mythique | 1 |
| Contremaître | achète les bâtiments tout seul, jeu ouvert | 1 |
| Tailleur | achète l'équipement ordinaire tout seul, jeu ouvert ; inutile une fois les huit pièces mythiques (le bureau le dit) | 2 |
| Troisième siège | on peut voter trois lois ; deux restent permises | 4 |

Tout avoir coûte 14 signatures, lois comprises. Ensuite, les signatures ne servent plus à rien.

- **Contremaître** (`core/engine/decrees.ts`) : deux passages par seconde, dix achats au plus. Il vise le bâtiment qui se rembourse le plus vite, attente comprise, donc il économise au lieu de tout dépenser en petits achats. Le Tailleur passe avant lui.
- **Consignes** : une fenêtre, ouverte depuis l'onglet Bâtiments ou le bureau, liste les bâtiments connus ; un clic accepte ou refuse chacun, « Tout accepter » et « Tout refuser » vont plus vite. Les refusés sont ignorés aussi pour l'attente : il n'économise jamais pour eux. Tout est accepté au départ, un bâtiment nouveau aussi. Le choix suit la partie de ville en ville.
- **Réserve** commune : rien (par défaut), 1, 5 ou 10 minutes de production. Mesuré : avec 10 minutes, une ville neuve met environ deux heures à atteindre ce qu'elle atteint sinon en moins d'une heure ; une réserve d'une heure la bloquait, elle n'est pas proposée.
- Chacun se met en pause depuis le bureau ou depuis son onglet de la boutique. Ils travaillent sans bruitage.
- **Synchro** : leurs achats sont comptés à part (`governor.autoBuilt`, `run.tailored`) et ne passent pas pour des gestes du joueur ; un PC resté allumé ne crée donc pas de conflit avec le téléphone (15.10).
- À l'arrivée avec de quoi signer un décret, le menu brille jusqu'à la prochaine visite du bureau.
- **Rythme** (Mains propres + Monopole, deux parties) : inchangé avec les Prospecteurs (première signature en 1 h 10 à 1 h 50), et un peu plus rapide avec trois lois (1 h 05 à 1 h 20, deuxième vers 3 h).

### 10.8 La Ligne du Pacifique

Une voie ferrée de six gares, **permanente** : fonder une ville n'y touche pas. Le chantier ouvre à la **10ᵉ ville fondée**.

1. **Payer** : dollars et lingots, en autant de versements qu'on veut (10 %, 50 % ou tout ce qu'on peut verser : la bourse, ou ce qui manque si on a plus). Un versement ne prend jamais plus que ce qui manque et n'est jamais perdu.
2. **Se battre** : une fois le chantier payé, une légende bloque la voie, avec un duel à sa façon.
3. **Ouvrir** : bonus de production permanent, décor, nouveauté et 3 malles.

| Gare | Légende | Nouveauté | État |
|---|---|---|---|
| 1. Grand Canyon | Le Sourd (9.11) | contrats du jour (10.9) | **jouable** : 5 × 10^19 $ et 1 000 lingots, production ×2 |
| 2. Grandes Plaines | La Fratrie (9.11) | deux compagnons à la fois (6.7) | **jouable** : 5 × 10^20 $ et 2 500 lingots, production ×2 |
| 3. Rocheuses | Le Trappeur blanc (9.11) | 11ᵉ bâtiment, le Télégraphe (4.1) | **jouable** : 2 × 10^22 $ et 10 000 lingots, production ×2 |
| 4. Lac salé | Le Mirage (9.11) | 4ᵉ emplacement d'accessoire (5.9) | **jouable** : 2 × 10^24 $ et 25 000 lingots, production ×2 |
| 5. Sierra | La Dynamiteuse (9.11) | 12ᵉ bâtiment, la Fabrique de dynamite (4.1) | **jouable** : 1,5 × 10^26 $ et 60 000 lingots, production ×2 |
| 6. Pacifique | Ton double (9.11) | la fin, un 13ᵉ bâtiment, les Routes (4.1), et le skin Cavalier de braise (9.9) | **jouable** : 5 × 10^27 $ et 150 000 lingots, production ×3 |

- **Rythme simulé** (joueur type, 2 parties) : la gare 1 ouvre ≈ 3 h après la 10ᵉ ville. Les villes 11 à 13 durent ensuite ≈ 8 h, 5 h et 7 h, contre 9 h, 8 h et 13 h sans elle.
- **Gares 2 et 3** (joueur type, 2 parties) : ouvertes ≈ 8 h 30 et ≈ 24 h 30 après la première ; joueur actif, ≈ 5 h et ≈ 14 h 30. Les lingots ne partent alors plus dans le chantier et les villes suivantes accélèrent : ≈ 1 h 30 à 2 h 30 pour les villes 14 à 16, puis ≈ 6 h la 17ᵉ. Sans le Télégraphe, la même partie donne ≈ 2 h 30 à 6 h 30, puis ≈ 14 h.
- **Gares 4 à 6** (joueur type, 3 parties) : ≈ 4 h, 7 h et 13 h après la gare précédente ; joueur actif (2 parties), ≈ 2 h, 4 h et 9 h ; joueur tranquille (1 partie), ≈ 13 h, 27 h et 40 h. Premiers prix trop hauts, baissés avant la sortie : la gare 4 coûtait ×100 la précédente et le joueur tranquille attendait plus de 100 h la gare 5. L'équipement mythique (5.10) accélérant la fin de partie, les prix en dollars ont été remontés (×4, ×10 et ×10). Mesuré avec ces prix sur une partie de joueur actif : ≈ 2 h, 4 h et 8 h après la gare précédente. Les autres durées ci-dessus datent d'avant l'équipement mythique.
- **Décors** : falaises rouges en gradins ; collines d'herbe et bisons ; sommets, sapins et neige sur les toits, avec des flocons ; désert de sel et montagnes mauves ; pins et pics de granit ; océan au couchant. Posé à l'ouverture, on peut revenir à celui de sa ville. La rue et la mine ne changent pas.
- **Panneau « La Ligne »** : dans le menu (touche N), visible seulement une fois le chantier ouvert. Il brille tant qu'on n'a rien versé, et quand la légende attend.
- **Code** : `content/line.ts`, `core/engine/line.ts`, `LinePanel.tsx` ; sauvegarde dans `permanent.line`. Lointains : `street/skyline.ts`. Debug : « Payer la gare » (reste le duel), « Ouvrir la gare » (sans duel) et « Ligne à zéro ».

### 10.9 Contrats du jour

Ouverts par la gare 1. **Trois petites missions par jour**, une par famille, les mêmes pour tout le monde. Elles changent à minuit, heure du joueur.

| Famille | Contrats possibles |
|---|---|
| Action | 1 500 bandits · 250 coups critiques · 300 tirs du compagnon |
| Ville | 200 bâtiments achetés · 45 minutes de jeu |
| Chance | 6 événements · 5 virevoltants · 1 duel gagné |

- Paie versée aussitôt : `max(10 min de production, 1 500 primes)`, sans les bonus temporaires. Les trois remplis donnent une malle.
- Chaque contrat compte depuis la première partie du jour ; ce qui n'est pas fini à minuit est perdu, sans pénalité.
- **Code** : `content/contracts.ts`, `core/engine/contracts.ts` ; sauvegarde dans `permanent.contracts`.

### 10.10 Expéditions (v1.39)

Quinze compagnons, deux au travail au mieux : les autres dormaient. Une expédition les envoie quelque part pendant que le joueur fait autre chose, **même jeu fermé**. Ouvertes par la gare 1.

- **Le groupe** : un guide (allié libéré, dont le bonus continue : partir ne coûte jamais rien) et deux compagnons **au repos**. Un seul suffit si les autres sont pris. Le jeu propose un groupe d'office : le dernier guide, un animal du coin, puis le plus proche de son rodéo.
- **La destination** : une par gare ouverte, chacune avec sa durée et ses animaux du coin. Les quinze ont la leur.

| Destination | Durée | Animaux du coin |
|---|---|---|
| Grand Canyon | 1 h | mule, vautour, corbeau |
| Grandes Plaines | 4 h | buffle, coyote, girafe |
| Rocheuses | 8 h | grizzly, raton laveur |
| Lac salé | 1 h | serpent à sonnette, tatou |
| Sierra | 4 h | castor, opossum, moufette |
| Pacifique | 8 h | tortue, poule en or |

| Durée | Complicité, par animal | Dollars | Malle |
|---|---|---|---|
| 1 h | 500 | max(5 min de production, 750 primes) | non |
| 4 h | 1 800 | max(15 min, 2 250 primes) | une chance sur deux |
| 8 h | 3 500 | max(25 min, 3 750 primes) | oui |

- **Animal du coin** : s'il y en a au moins un, complicité et dollars +25 %. Il est indiqué, rien à deviner.
- **Aucun échec, aucune limite** : le groupe rentré attend au camp sans rien perdre. Les dollars suivent la production au moment de l'accueil, donc mieux vaut accueillir avant de fonder une ville.
- **Une à la fois, deux pour un Gouverneur** (dès le premier territoire quitté). Un voyage survit à une nouvelle ville comme à un changement de territoire.
- Un compagnon en voyage ne peut ni travailler, ni tenter son rodéo.
- **Horloge** : celle de l'appareil. Si elle recule, le voyage repart de maintenant au lieu de durer des jours. L'avancer triche, comme pour le hors-ligne : accepté entre amis.
- **Repère** : 20 000 de complicité pour un rodéo, soit six nuits de 8 h, ou environ 3 h de travail au niveau 9. Jouer reste plus rapide.
- **Simulation** (joueur type, 3 parties, expéditions d'une heure relancées sans arrêt, le cas le plus favorable) : 14,6 à 17,2 h entre les gares 1 et 6, contre 18,7 à 21,5 h sans.
- **Interface** : panneau « Expéditions » (menu, touche X), paysages tirés des décors de gare. Il brille tant que personne n'est jamais parti, puis à chaque retour, annoncé aussi par une notification. Le jeu ne prévient pas quand il est fermé. Au retour, un court récit parmi trois par destination.
- **Synchro** : départs et accueils comptent comme des actions du joueur (15.10).
- **Code** : `content/expeditions.ts`, `core/engine/expeditions.ts`, `ExpeditionsPanel.tsx`, `Landscape.tsx` ; sauvegarde dans `permanent.expeditions`. Debug : « Expéditions : tout le monde rentre ».

---

## 11. Progression hors-ligne

- Au chargement, si `maintenant − dernièreSauvegarde > 60 s` :
  `gain = P_sans_buffs × min(absence, plafond) × taux`
- `P_sans_buffs` : production au moment de la sauvegarde, **sans** buffs temporaires.
- Plafond : 8 h de base, porté par le Cheval (jusqu'à 24 h), plus Q1 (+2 h par niveau) et Q6 (+12 h) : 48 h au maximum. Taux : 50 % de base, Cheval jusqu'à 100 %, Q4 +10 points par niveau, plafonné à 100 %.
- Pas de clic, pas d'événements hors-ligne. Seule la tortue (6.7) tire, dans la limite du plafond ; sa part est indiquée dans la fenêtre de retour.
- Fenêtre au retour : « Pendant ton absence, tu as gagné… **X $** » avec la durée créditée, la durée réelle si elle dépasse le plafond (« ton cheval s'est endormi au bout de 8 h ») et un bouton « Yeehaw ! ».
- Onglet masqué : la boucle continue à 1 Hz (les navigateurs ralentissent les timers), **à 100 %** (le jeu est ouvert).
- **Ordinateur en veille ou onglet figé, jeu ouvert** (proposition) : un trou de plus de 2 min est rattrapé en un seul pas. La **première heure compte à 100 %**, le reste suit les règles hors-ligne (taux, plafond, fenêtre de retour). Sinon, laisser l'ordinateur dormir avec le jeu ouvert rendrait le Cheval inutile. Cette première heure compte comme du temps de jeu.
- Les bonus temporaires sont figés pendant l'absence et reprennent au retour.
- Les gains hors-ligne comptent dans les dollars gagnés (succès, déblocages, lingots). Le temps d'absence crédité a sa propre statistique et ne compte pas comme temps de jeu.
- Une horloge système reculée ne rapporte et ne retire rien. L'avancer triche : accepté, c'est un jeu entre amis.
- Deux absences successives non lues sont additionnées dans la même fenêtre. Entrée, Espace ou Échap la ferment. Sans aucun gain, elle ne s'affiche pas.

---

## 12. Équilibrage : cibles de rythme et simulation

### 12.1 Joueur type (pour la simulation)

- Achète l'option au meilleur retour sur investissement : `score = temps pour pouvoir payer + coût / gain de revenu`.
- Clique en moyenne **1,5 clic/s** sur le temps de jeu actif (profils testés aussi : 0,3 « idle » et 4 « actif »).
- Fonde une ville quand le gain ≥ max(10, lingots totaux), c'est-à-dire quand il double ses lingots.
- Juste après chaque fondation, dépense tous ses lingots dans l'arbre, niveau par niveau, en choisissant le meilleur gain de revenu par lingot (pondéré par la part production / clic de la ville précédente).
- Tire par rafales d'environ 3 tirs par seconde : sa série est pleine à 10 % (idle), 50 % (type) ou 100 % (actif) en moyenne.
- Achète aussi la Ceinture, selon ce que les événements lui ont rapporté dans la ville (depuis la v1.20 ; oubliée avant, elle rallongeait les mesures d'environ 20 %).
- Attrape une partie des événements et des virevoltants (30 % idle, 60 % type, 90 % actif), avec des tirages à graine fixe ; réagit en 250 à 400 ms face aux chefs de gang (`sim/events.ts`).
- À 5 exemplaires ou moins du prochain niveau d'une spécialité (4.6), il évalue aussi le lot qui l'atteint, puis l'achète un par un.
- Ouvre ses malles aussitôt, porte les trois accessoires qui rapportent le plus (5.9) et lance l'heure de gloire dès que possible (sauf idle).
- Variante « occasionnel » : deux sessions de 30 min par jour, le reste hors-ligne.

### 12.2 Résultats de la simulation de calibrage (prototype)

Version v0.4 : alliés permanents montés par sauvetages (seuils de 6.3, sauvetage immédiat dès l'avis), +1 % de production par succès, lingots sans bonus passif, arbre de prestige simulé (branches Économie, Gâchette et Primes ; la branche Pionnier n'est pas modélisée).

Ville 1, joueur type à 1,5 clic/s :

| Temps | $ gagnés | Production | Revenu du clic | Part du clic |
|---|---|---|---|---|
| 10 min | 69 000 | 250 $/s | 110 $/s | 30 % |
| 30 min | 1,7 million | 2 200 $/s | 2 100 $/s | 49 % |
| 1 h | 54 millions | 62 000 $/s | 4 600 $/s | 7 % |
| 2 h | 1,7 milliard | 710 000 $/s | 200 000 $/s | 22 % |
| 3 h | 22 milliards | 18 millions $/s | 200 000 $/s | 1 % |
| 4 h | 214 milliards | 106 millions $/s | 3,4 millions $/s | 3 % |
| 6 h | 5,5 billions | 2,6 milliards $/s | 4 millions $/s | < 1 % |

Joueur actif (4 clics/s) : le clic représente 47 % à 68 % du revenu entre 30 min et 2 h, puis 2 à 10 % au-delà de 3 h.

Premier achat de chaque bâtiment (minutes, joueur type) : Ranch 1 · Saloon 5 · Pompes funèbres 8 · Mine 19 · Magasin 40 · Relais 64 · Banque 106 · Shérif 172 · Chemin de fer 236.

Durée des villes successives (heures de jeu actif, joueur type, avec achats dans l'arbre) :
`6,1 · 3,2 · 2,7 · 2,7 · 2,5 · 3,5 · 3,1 · 3,7 · 6,9 · 9,0 · 11 · 13 · 30…`
Soit ≈ 17 h pour 5 villes et ≈ 44 h pour 10 villes (option B, décision D14 ; un seul sauvetage par allié et par ville). Les alliés permanents adoucissent les premières villes suivantes (ils sont déjà là au démarrage). Au-delà de la 10ᵉ ville environ, la progression ralentit nettement : c'est la fin de la couche 1 et l'emplacement prévu de la 2ᵉ couche (10.7). Les événements et la branche Pionnier raccourciront ces durées ; ce sera revérifié avec la vraie simulation à l'étape 9.

Le joueur simulé fonde sa ville dès qu'il double ses lingots, une stratégie rigide. En fin de couche, un vrai joueur fondera plus souvent avec des gains plus petits, ce qui adoucit le ralentissement.

### 12.4 Temps de jeu actif et temps réel

Les durées ci-dessus sont des **heures de jeu actif** (jeu ouvert en continu). Le jeu progresse aussi fermé (50 % de la production, jusqu'à 8 h au départ) : un joueur occasionnel (environ 1 h de jeu par jour, le reste hors-ligne) avance à peu près comme s'il jouait 4 à 6 h par jour.

| Option de rythme (seuil des lingots) | 1ʳᵉ ville | 10 villes (jeu actif) | Joueur occasionnel (estimation) |
|---|---|---|---|
| A (10^11) | 4 h | ≈ 22 h | moins d'une semaine |
| **B (10^12), retenue** | **6 h** | **≈ 44 h** | **≈ 2 semaines** |
| C (10^13) | 8 h 30 | ≈ 89 h | ≈ 3 semaines, mais villes de plus de 15 h dès la 8ᵉ |

Ce réglage se validera surtout **en jouant** : le mode debug (vitesse ×100) permet de sentir le rythme, et le seuil se corrige en une ligne.

### 12.3 Cibles vérifiées par la simulation (Vitest)

| # | Cible | Fourchette acceptée |
|---|---|---|
| C1 | 1ᵉʳ Orpailleur | < 1 min |
| C2 | Bâtiments 2 à 5 | chacun ≤ 12 min après le précédent |
| C3 | Chemin de fer | entre 1 h 45 et 4 h |
| C4 | Première ville « rentable » (≥ 10 lingots) | entre 3 h 30 et 6 h |
| C5 | Villes 2 à 8 | chacune entre 45 min et 5 h |
| C6 | 10ᵉ ville | entre 19 h et 50 h de jeu actif |
| C7 | Part du clic, joueur actif (4 clics/s), entre 30 min et 3 h | ≥ 15 % du revenu en moyenne |
| C8 | Part du clic, joueur idle (0,3 clic/s), après 1 h | ≤ 10 % du revenu |
| C9 | Aucun « mur » | jamais plus de 20 min sans achat possible pendant les 3 premières heures |
| C10 | Alliés = récompense | pas d'enlèvement avant 20 min en simulation (sans limite dans le code), quel que soit le profil (0,3 / 1,5 / 4 clics/s) |
| C11 | Premier enlèvement (joueur type) | entre 40 min et 3 h |
| C12 | Rythme des sauvetages | entre 1 sauvetage / 17 min et 1 / 60 min de jeu actif sur la couche 1 |
| C13 | Pas de vague à l'arrivée | au plus 1 sauvetage sur 10 pendant les 10 premiers % d'une ville (villes 2 à 10) |
| C14 | Chasseur de primes | au moins niveau 3 après 10 villes |
| C15 | Pas de longue économie forcée | jamais plus de 1 h 30 entre deux achats sur 10 villes |
| C16 | Joueur occasionnel | 10 villes en 10 à 25 jours réels |

La simulation réutilise **le vrai code de `core/`** (aucune formule dupliquée), avec un générateur aléatoire à graine fixe, et avance par sauts (« temps jusqu'au prochain achat ») pour tourner en quelques secondes. `npm run sim` affiche le rapport détaillé des 3 profils.

Chaque cible s'active quand le contenu dont elle dépend existe : C1 dès l'étape 2, C2 dès l'étape 3, **C3 dès l'étape 4** (avec les succès).

Mesure de l'étape 3 (bâtiments + équipement, joueur type) : Ranch 46 s, Saloon 5 min, Pompes funèbres 8 min, Mine 20 min (C2 respectée), Magasin 42 min, Relais 1 h 11, Banque 2 h 09, Shérif 3 h 49, **Chemin de fer 6 h 12** (cible C3 : 2 h 30–5 h ; prototype avec alliés et succès : 3 h 56). Part du clic : 65 % à 30 min, 10 % à 1 h, 21 % à 2 h, ≈ 0 % après 5 h. Joueur actif (4 clics/s) : Chemin de fer à 5 h 26. Plus longue attente sans achat dans les 3 premières heures : 25 min (cible C9 : 20 min, à revoir à l'étape 9). Aucune valeur n'est retouchée à ce stade : les alliés de bâtiment et les +1 % par succès doivent combler l'écart, ce que l'étape 5 vérifiera.

Mesure de l'étape 4 (bâtiments + équipement + succès ; la simulation estime tirs, bandits abattus et critiques pour les compter) : Chemin de fer à **4 h 47** pour le joueur type (C3 respectée), 5 h 14 pour l'idle, 4 h 14 pour l'actif ; environ 48 succès obtenus à ce moment-là, soit +48 % de production. Les alliés (étape 5) avanceront encore ce moment ; il faudra vérifier qu'il reste au-dessus de 2 h 30. **Point ouvert** : la plus longue attente sans achat est d'environ 30 min, juste avant le Chemin de fer (cible C9 : 20 min). À traiter à l'étape 9.

Mesure de l'étape 5 (avec les alliés, sauvés dès l'avis ; sans événements ni chefs de gang) : Chemin de fer à **4 h 19** pour le joueur type (C3 respectée), 4 h 45 pour l'idle, 3 h 29 pour l'actif. Premier enlèvement à 1 h 34 (type), 2 h 50 (idle), 37 min (actif) : C10 et C11 respectées et activées. Les enlèvements tombent à quelques minutes près sur le tableau de 6.3. **Point ouvert** (C9) : la plus longue attente sans achat descend à 23 min pour le joueur type (à 4 h 19), mais l'actif attend 46 min vers 5 h 43. À traiter à l'étape 9.

Mesure de l'étape 7 (villes successives, vrai code, sans événements ni branche Pionnier ; enlèvements selon la règle v0.12) :

| Joueur | Ville 1 | Villes 2 à 8 | Villes 9 et 10 | 10 villes | Sauvetages |
|---|---|---|---|---|---|
| idle | 6 h 13 | 2 h 37 à 4 h 33 | 8 h 48 · 9 h 00 | ≈ 47 h | 58 |
| type | 5 h 44 | 2 h 33 à 4 h 25 | 8 h 36 · 8 h 55 | ≈ 46 h | 62 |
| actif | 4 h 51 | 2 h 24 à 4 h 23 | 8 h 31 · 8 h 49 | ≈ 44 h | 62 |

C4, C5 et C6 sont respectées et activées, sans retouche des réglages. Le ralentissement attendu à partir de la 9ᵉ ville est bien là. Avec la première règle des enlèvements, 10 villes prenaient ≈ 38 h : la v0.12 ramène près des 44 h visées (D14). Les événements raccourciront un peu ces durées (à mesurer à l'étape 9).

**Mesure de la v1.20** (référence actuelle ; moyenne de 4 parties, joueur qui achète aussi la Ceinture) :

| Joueur | Ville 1 | Villes 2 à 8 | Villes 9 et 10 | 10 villes | 10 villes en v1.19 | Part du tir, série comprise (v1.19) |
|---|---|---|---|---|---|---|
| idle | 6,2 h | 2,1 à 4,9 h | 9,1 h · 12,8 h | ≈ 49 h | ≈ 47 h | ≈ 5 % |
| type | 4,3 h | 1,4 à 3,2 h | 4,8 h · 6,9 h | ≈ 30 h | ≈ 33 h | ≈ 19 % (5 %) |
| actif | 2,9 h | 1,0 à 2,1 h | 3,4 h · 4,4 h | ≈ 20 h | ≈ 22 h | ≈ 37 % (13 %) |

Les cibles C3 à C6 et C11 sont recalées : les anciennes étaient mesurées sans la Ceinture. Au même joueur, la 1ʳᵉ ville de la v1.19 durait déjà 4,4 h. Le seuil des lingots passe à 2,5 × 10^13 pour compenser en partie le tir. À la 10ᵉ ville, la branche Gâchette ajoute ≈ 19 % aux revenus d'un joueur actif et ≈ 6 % à ceux du joueur type (≈ 1 % avant) ; la branche Primes ≈ 4 % et ≈ 1 %.

**Mesure de l'étape 9** (historique : vrai code, événements, duels et branche Pionnier compris) :

| Joueur | Ville 1 | Villes 2 à 8 | Villes 9 et 10 | 10 villes | Sauvetages |
|---|---|---|---|---|---|
| idle | 6 h 40 | 2 h 26 à 6 h 00 | 10 h 16 · 17 h 39 | ≈ 60 h | 65 |
| type | 5 h 19 | 1 h 58 à 4 h 55 | 8 h 38 · 14 h 17 | ≈ 48 h | 69 |
| actif | 4 h 13 | 1 h 41 à 4 h 03 | 7 h 34 · 12 h 43 | ≈ 41 h | 69 |
| occasionnel (1 h par jour) | 2 jours | 1 à 2 jours | 3 à 4 jours | ≈ 20 jours | 66 |

Ce que la simulation complète a révélé, et les réglages choisis :
- **Les événements divisaient la durée du jeu par deux** (24 h pour 10 villes, 1ʳᵉ ville en 3 h 14). Diligence 10 → 4 min de production, virevoltant 30 → 15 s, duel 30 → 15 min, seuil des lingots 10^12 → 2 × 10^13.
- **Mur du Pantalon** : il fallait économiser 5 à 9 h pour ses niveaux 4 et 5 en fin de couche. Niveaux 3 à 5 moins chers ; attente maximale ≈ 1 h.
- **Chasseur de primes** presque jamais enlevé : chefs de gang deux fois plus fréquents, seuils 2 · 3 · 4 · 5 · 6.
- **Chefs de gang** : plancher de réaction 220 → 300 ms, injouable sinon après une quinzaine de victoires.
- **Clic** : Revolver 3 à 5 moins cher, pour garder 15 % du revenu au clic (C7).
- E4 et E5 un peu moins chers, pour adoucir les villes 9 et 10. La 10ᵉ reste longue : c'est la fin de la couche 1 (10.7).

Toutes les cibles C1 à C16 sont actives. Les mesures des étapes 2 à 7 ci-dessus et ci-dessous sont historiques.

Mesure de l'étape 2 (historique). Mesure de l'étape 2 (bâtiments seuls, joueur type) : Ranch 1 min, Saloon 6 min, Pompes funèbres 15 min, Mine 32 min, Magasin 1 h 03, Relais 2 h 11, Banque 5 h 06, Chemin de fer au-delà de 6 h ; le clic reste à 1 dégât et pèse moins de 1 % du revenu après 30 min. Les valeurs des bâtiments ne sont pas retouchées : c'est l'équipement (Veste, Pantalon, Chapeau, Revolver) qui doit combler l'écart.

---

## 13. Affichage des nombres

- **Jamais de notation scientifique**, à aucun endroit, même en débogage.
- Séparateur de milliers : espace fine insécable (U+202F). Virgule décimale.
- **< 1 million** : nombre entier groupé (« 12 345 »). En dessous de 100, une décimale si nécessaire (« 0,1 $/s », « 12,5 »).
- **≥ 1 million** : 3 chiffres significatifs + nom, au pluriel à partir de 2 : « 1,25 million », « 12,5 millions », « 125 milliards ».

Échelle longue :

| Puissance | Nom | Abrégé |
|---|---|---|
| 10^6 | million | M |
| 10^9 | milliard | Md |
| 10^12 | billion | Bn |
| 10^15 | billiard | Bd |
| 10^18 | trillion | Tn |
| 10^21 | trilliard | Td |
| 10^24 | quadrillion | Qan |
| 10^27 | quadrilliard | Qad |
| 10^30 | quintillion | Qin |
| 10^33 | quintilliard | Qid |
| 10^36 | sextillion | Sxn |
| 10^39 | sextilliard | Sxd |
| 10^42 | septillion | Spn |
| 10^45 | septilliard | Spd |
| 10^48 | octillion | On |
| 10^51 | octilliard | Od |
| 10^54 | nonillion | Nn |
| 10^57 | nonilliard | Nd |
| 10^60 | décillion | Dn |

- **Au-delà** (≥ 10^63) : lettres, un pas par ×1 000 : `aa` = 10^63, `ab` = 10^66, … `az` = 10^138, `ba` = 10^141, … `zz` = 10^2088, puis `aaa`, `aab`… Exemple : « 4,56 ab ».
- Deux formats : **long** (compteur principal, info-bulles) et **court** (boutons de boutique, listes : « 1,25 Md »).
- Info-bulle sur tout nombre ≥ 10^9 : nombre de zéros (« 1 billion = 10^12, soit 1 000 milliards ») pour aider les joueurs habitués à l'échelle courte. *(Ce texte d'aide est la seule exception tolérée à l'affichage des puissances, à confirmer, voir 17.)*
- Temps : « 1 j 4 h », « 12 min 5 s ».
- Implémentation pure (`core/numbers/format.ts`), entièrement testée, y compris arrondis aux frontières (999 999 → « 999 999 » ; 999 950 000 → « 1 milliard »).

---

## 14. Direction artistique et interface

### 14.1 Style

- **Pixel art à plat, dessiné par le code** puis converti en image : trois teintes nettes par matière, contour sombre, gros pixels, aucun rendu 3D sur les personnages. Silhouettes élancées. Grilles : bâtiments 128 × 60, bandits 46 × 66 (variables), chef de gang 72 × 92, Billy 42 × 80, chevaux 90 × 76, alliés 30 × 32, icônes 28 × 24.
- **Un seul écran** : une rue de western en perspective, le saloon au fond. Elle est à la fois la ville qui se construit, le champ de tir et le lieu des duels. **Billy de trois quarts dos au premier plan, l'adversaire en face** ; le cheval attend à gauche, l'otage est ligoté à côté du ravisseur.
- **Chaque ville a son ambiance** (ciel, sable, montagnes) : plein jour, couchant, aube mauve, turquoise, puis on recommence.
- Palette (à affiner) :

| Rôle | Couleur |
|---|---|
| Papier sépia (fond panneaux) | `#F1E0C5` |
| Sépia moyen | `#C9A97E` |
| Terre de Sienne | `#A0522D` |
| Sienne brûlée | `#8A3A1E` |
| Bois sombre / texte | `#3B2416` |
| Ciel haut | `#F28C38` |
| Ciel bas | `#FFC867` |
| Soleil | `#FFE29A` |
| Or | `#E8B923` |
| Vert cactus | `#6B8E3D` |
| Rouge « Wanted » | `#B3261E` |

- **Style** (Options, réglage `style`) : l'habillage de la boutique, des panneaux, des bulles, des fenêtres, des deux cartes de la rue (ville et bandit) et du panneau Debug. Six choix :

| Style | Matières |
|---|---|
| **Planches de saloon** (par défaut) | murs de planches cloutées, cadre en poutres, cartes en bois clair |
| **Cuir et laiton** | cuir brun, coutures, coins et plaque de titre en laiton |
| **Gazette de l'Ouest** | papier journal, filets doubles, encre noire ; bandeau « Prix : 2 cents » |
| **Velours et dorures** | tapisserie bordeaux, acajou, cadre doré |
| **Locomotive à vapeur** | tôle rivetée, tuyaux de cuivre, plaque émaillée rouge |
| **Vieux papier** | le style d'avant la v1.15 |

- Les textures sont dessinées par le code en pixels (`ui/looks/looks.ts`), à la première utilisation du style ; les règles sont dans `ui/looks/looks.css` et s'accrochent aux classes `ui-*` des composants. Ajouter un style = une ligne dans `PANEL_STYLES`, ses textures, ses règles, son aperçu et son nom.
- **Lumière** (Options) : claire par défaut, sombre, ou comme l'appareil. Le sombre n'est pas un filtre : chaque style a ses propres matières de nuit (`NIGHT` dans `looks.ts`). La rue, les affiches et les pancartes ne changent pas.

| Style | Version sombre |
|---|---|
| Planches de saloon | bois brûlé et noyer, titre et boutons éclairés à la lanterne |
| Cuir et laiton | cuir noir, coutures et coins en argent, turquoise |
| Gazette de l'Ouest | encre blanche sur papier noir, « Édition du soir » |
| Velours et dorures | velours bleu nuit, ébène et or |
| Locomotive à vapeur | fonte noire de suie, braises du foyer |
| Vieux papier | bois foncé et encre crème |

- Dans le code, l'interface utilise des couleurs **par rôle** (`surface`, `ink`, `line`, `bar`, `shade`, `highlight`, `accent`, `alert`, `good`, `coin`), que `theme-dark` redéfinit dans `index.css`. `theme-light` garde un élément toujours clair.

- Polices : une police pixel/western pour les titres (libre de droits, ex. « Rye » ou une police pixel), une police lisible pour le texte.

### 14.2 Assets isolés

- Chaque sprite est une **toile de pixels** (`src/assets/sprites/canvas.ts`). Personnages et objets : formes pleines à trois teintes (`sheet.ts`). Bâtiments : peinture en relief, où chaque pixel a une hauteur d'où viennent les ombres portées, les arêtes et les halos (`relief.ts`). Chaque sprite est dessiné à sa première utilisation, et enregistré dans un **registre** : `building.saloon.2`, `icon.hat.3`, `bandit.trainRobber`. Un test vérifie que chaque élément du jeu a son dessin.
- **La rue** (`src/assets/street/`) n'est pas un assemblage de sprites : un petit moteur de rendu (`engine.ts`) dessine en perspective des volumes simples, en 520 × 312 pixels, avec matières, ombres au sol, contours et halos des lanternes. Le calcul prend une à deux secondes : il se fait dans un **Web Worker**, pendant que le jeu continue. On ne redessine que si un palier visuel ou la ville change. Le ciel et les bâtiments sont deux images séparées, pour que le train passe entre les deux.
- **Bandits** : un corps commun, mais un chapeau et des accessoires propres à chaque type (poule volée, cache-poussière, lasso, clé anglaise, sac de billets).
- **Bâtiments de la boutique** : une maquette 3D de 64 × 50, le bâtiment de la rue vu de trois quarts sur un socle de sable (`sprites/models.ts`), dessinée à la demande et gardée en mémoire. La mine et le train reprennent leurs dessins de la rue. Elle suit les paliers visuels jusqu'à 200, sauf la mine (jusqu'à 25) et le train (toujours le même).
- **Icônes de bâtiments** (améliorations permanentes) : enseigne lisible (SALOON, BANQUE, GARE…) et détails ajoutés aux paliers 25 et 50 (vache et silo, tonneaux, caisses…).
- Le code de jeu ne référence que des **identifiants**. Remplacer un sprite par une image (PNG, WebP) revient à changer l'entrée du registre.
- **Dusty Billy** est vu de trois quarts dos, tourné vers le bandit, avec du volume, des plis et des tissus comme le cheval et les compagnons (`anatomy.ts`) ; seul le visage est dessiné au pixel. Chaque emplacement a six niveaux (0 à 5), décrits par une matière et parfois une forme : gilet rapiécé, veste, cache-poussière, poncho, veste à franges ; sabots ou bottes à éperons ; cartouchière ou conchos. Les icônes de l'onglet Équipement ont leurs propres dessins, avec les mêmes matières. Registre : `billy.horse.<niveau>`, `icon.<emplacement>.<niveau>`.

### 14.3 Mise en page (la rue et la boutique)

```
┌─────────────────────────────────────────────┬─────────────────┐
│ LA RUE (fluide)                             │ BOUTIQUE 29 %   │
│ ┌ Ville ─────┐   train       ┌ Bandit ────┐ │ Bât|Éq|All|Comp │
│ │ 12,5 M $   │  ══════════   │ Prime 907 $  │ │  ×1 ×10 ×100 Max│
│ └────────────┘    mine d'or  └────────────┘ │  liste d'achats │
│ MAGASIN  BANQUE   SALOON   RANCH RELAIS     │                 │
│          (alliés devant)            SHÉRIF  │                 │
│                                             │                 │
│   cheval           bandit                   │ Prestige Succès │
│            BILLY                            │ Stats  Options  │
└─────────────────────────────────────────────┴─────────────────┘
```

- **La rue** : sur le ciel, le nom de la ville, le compteur, les $/s et les bonus actifs à gauche ; la fiche du bandit à droite. Les bâtiments forment une **grand-rue** : deux rangées de façades alignées, face à face, que le saloon ferme au fond. Les enseignes de la banque, des pompes funèbres, du relais et du ranch sont suspendues au-dessus du trottoir, face au joueur, pour rester lisibles. Leurs lettres sont posées en pixels entiers, jamais déformées par la perspective. Chaque bâtiment a un emplacement fixe : saloon au fond ; magasin, banque et pompes funèbres à gauche ; shérif, relais et ranch à droite ; chariot bâché de l'orpailleur garé le long du trottoir de gauche, avec sa table de lavage ; mine dans la montagne ; train sur le viaduc. Le nombre possédé est affiché dessus, et le terrain du prochain bâtiment porte une pancarte « À VENDRE » (sauf la mine et le train). Panneaux, événements et duels s'ouvrent par-dessus.
- **Le cheval** (`HitchedHorse`, `hitchCanvas`) : une barre en bois avec un abreuvoir (cerclé d'or au niveau 5) occupe le bord gauche de la rue, à la place de la clôture ; elle est vide au départ, puis la monture y est attachée dès l'achat. Toutes les 2 à 5 s, elle boit (une fois sur trois), balance la queue ou tourne une oreille. Elle regarde vers l'extérieur, pour laisser le centre au duel. Immobile si les animations sont réduites.
- **Téléphone** (moins de 640 px, refait en v1.33) : **la rue prend tout l'écran**. En haut, un bandeau : ville, $, $/s, bonus. En bas, cinq gros boutons : Ville, Tenue, Alliés, Animaux, Menu. La boutique et le menu s'ouvrent en **tiroir** au-dessus d'eux et se ferment du même bouton ; les panneaux prennent tout l'écran. Le tir reste possible dans la rue. Notifications en haut, sauf en duel (en bas). Code : `ui/phone/`, `panels/menu.ts`, `uiStore.drawer`.
- **Paliers visuels** (1, 25, 50, 100, 200, 300, 400, 500) : drapeau et tonneaux (25) ; étage supplémentaire, lanternes ou annexe (50) ; toit sépia (100) ; toit et moulures dorés (200) ; guirlandes de lampions, allumées la nuit (300) ; agrandissement propre à chaque bâtiment (400 : tours du saloon, dôme de la banque, mirador du shérif, éolienne du ranch…) ; façade de luxe et statue dorée de Billy (500). La mine gagne un wagonnet (25), un chevalement (50), des filons (100), des dorures (200), des lampions (300), un tas d'or (400) et un cadre en or (500) ; le train gagne des wagons (5 au plus), des wagons dorés (400), puis une locomotive dorée (500), et le viaduc des lampions (300). Les vignettes de la boutique ne changent plus après 200.
- **Habitants** : cinq petits passants au plus, un par bâtiment à partir de 25 exemplaires (saloon, ranch, banque, relais, magasin). Ils attendent devant chez eux : ils respirent, regardent ailleurs, saluent. Ils ne sont pas cliquables.
- **Vie de la rue** (`TownLife`, purement décorative) : jusqu'à sept passants, d'autant plus nombreux qu'il y a de bâtiments, marchent d'une porte à l'autre (`walks.ts`) et grandissent en approchant. Neuf silhouettes : cow-boy, dame à l'ombrelle, cliente, gentleman, mineur, porteur, guitariste, deux enfants qui courent. Un trajet sur deux environ, ils s'arrêtent pour saluer ou penser à quelque chose (bulle). La nuit, un tiers seulement reste dehors, avec une lueur de lanterne. Un chien dès deux bâtiments, trois poules devant le ranch (le jour). Au premier coup de feu après 8 s de calme, tout le monde sursaute. La rue se vide face à une légende ; passants et animaux sont absents du siège.
- **Vent et musique** : drapeaux qui claquent, fumée aux cheminées du relais et du ranch (à partir de 50), notes devant le saloon (trois fois plus la nuit), vol d'oiseaux derrière les toits.
- **Alliés** : ils n'apparaissent pas dans la rue, qui serait trop chargée. On les voit dans l'onglet Alliés, et en pied (52 × 74) pendant leur duel de sauvetage. Un avis d'enlèvement est cloué au bureau du shérif et ouvre l'onglet Alliés.
- **Droite** : onglets boutique ; en bas, boutons Prestige et Malles, puis un menu déroulant (La Ligne une fois ouverte, Garde-robe, Succès, Primes, Rivaux, Stats, Options) ; ils ouvrent des panneaux en surimpression sur la rue.
- Info-bulles riches sur chaque achat : effet, coût, production actuelle, part de la production totale.
- **Au doigt**, il n'y a pas de survol (`ui/common/WithTooltip.tsx`). Écran tactile ou étroit : chaque carte de bâtiment ou d'équipement affiche ce que l'achat apporte (« +8,2 $/s », « Prime des bandits ×2,8 ») et un bouton « i » qui ouvre l'info-bulle ; toucher le reste de la carte achète toujours. Pour les nœuds du Prestige, le premier appui montre l'info-bulle, avec un bouton « Améliorer » : on ne dépense plus de lingots à l'aveugle. Pour les succès, un appui montre le détail. La bulle se ferme en touchant ailleurs ou en faisant défiler, et reste toujours entière à l'écran (`placeBubble.ts`).
- La scène du téléphone est recadrée autour de Billy et du bandit (`stage.ts`).

### 14.4 Animations

| Animation | Détail |
|---|---|
| Billets qui tombent | 3 à 12 billets (selon log de la prime) jaillissent du bandit, tombent avec gravité et rotation, disparaissent en 1,2 s |
| Nombre qui s'envole | « +1 250 $ » monte de 40 px et s'estompe en 1 s ; doré et plus gros en cas de critique |
| Coup normal | le bandit recule de 2 px, flash rouge 80 ms |
| Critique | flash blanc, tremblement 150 ms, texte « CRITIQUE ! » |
| Billy | respire, cligne des yeux ; quand on ne tire plus, il tourne la tête ou fait tournoyer son revolver (niveaux 0 à 2, jamais en duel) |
| Tir | recul de Billy, flamme et fumée au bout du canon, douille éjectée |
| Bandit debout | respire, cligne des yeux, braque Billy, tripote son butin ; le bandit en or scintille |
| Bandit abattu | quatre chutes au hasard (0,6 s) : en tournoyant, à la renverse, projeté au loin, en toupie ; son chapeau vole à part si le tir précédent date de plus de 0,45 s |
| Bandit suivant | arrive en courant, d'un saut ou d'un bond (0,2 s) ; on peut l'abattre dès la première image |
| Achat d'un bâtiment | l'étiquette du nombre rebondit |
| Travaux | seulement quand le bâtiment change d'allure : au premier exemplaire, puis à 25, 50, 100, 200, 300, 400 et 500 : échafaudage, bâche, coups de marteau et poussière pendant que la rue est redessinée (au moins 1,6 s), puis le bâtiment apparaît dans un nuage de poussière. On peut continuer à tirer |
| Décor | le train arrive, s'arrête puis file dans le tunnel ; les passants vivent leur vie (14.3) |
| Duel | le perdant bascule |
| Tumbleweed | roule, rebondit, rotation continue ; nuage de poussière quand on l'attrape |
| Production | petits « +X $ » discrets au-dessus des bâtiments, toutes les 5 s : le montant gagné pendant ces 5 s (désactivable) |

- Animations en CSS (transform/opacity) ou via une petite couche de particules hors de l'état de jeu. Au plus 60 particules simultanées.
- Les poses de Billy et des bandits sont calculées à partir du dessin fini (`sprites/puppet.ts`) : un nouveau skin ou un nouveau bandit est animé sans rien redessiner. Elles sont préparées une par une, et affichées sans passer par une image PNG (`PixelCanvas`), dont la fabrication prenait une quinzaine de millisecondes à chaque nouveau bandit.
- Option « Réduire les animations » (et respect de `prefers-reduced-motion`) : ni billets, ni gains flottants, ni tremblements, ni flammes, ni fumée, décor immobile, ni passants ni animaux ; les textes de combat s'estompent sur place et la diligence dorée reste immobile, donc toujours cliquable.

### 14.5 Options

- **Affichage** : style et lumière (14.1), format des nombres (« 33,2 milliards » ou « 33,2 Md »), gains au-dessus des bâtiments, jour et nuit, réduire les animations, **animations** (automatique, toutes, allégées ; 15.4).
- **Son** : bruitages oui ou non, volume.
- Les réglages d'affichage et de son survivent à une réinitialisation.
- **Export** : fichier texte à télécharger (`dust-and-dollars-<ville>-<date>.txt`), ou copie dans le presse-papiers ; si le navigateur refuse, le texte reste affiché pour une copie à la main.
- **Import** : un fichier ou un texte collé, d'abord lu et résumé (ville, $, succès, date), puis confirmé. La partie remplacée est mise de côté (v1.37.2) : les Options listent les cinq dernières, avec ville, fortune et date. En reprendre une met celle en cours de côté à sa place ; seul « Tout effacer » vide la liste.
- **Réinitialisation complète** : double confirmation (« Tu vas tout perdre, même ton chapeau. »).

### 14.6 Son

- **Bruitages seulement, pas de musique**, fabriqués par le code avec Web Audio (`src/audio/sound.ts`) : aucun fichier à charger.
- **Sons** : tir (légèrement différent à chaque fois), ricochet sur un critique, bandit abattu, achat, équipement, pièces, événement, défi, battement de cœur puis cloche en duel, victoire, défaite, succès, enlèvement, affiche clouée, marteaux du chantier, bâtiment terminé (il se pose, puis quelques notes de banjo), sifflet du train (un passage sur trois), coyote à la tombée de la nuit, coq au lever du jour, fondation d'une ville.
- **Tir et coq** sont calculés échantillon par échantillon (`src/audio/samples.ts`) : détonation, coup sourd et écho sur les façades pour l'un, « co-co-ri-cooo » éraillé pour l'autre. En tir rapide, chaque coup étouffe l'écho du précédent.
- **Muet** : bouton haut-parleur en bas à droite de la rue, touche M, ou Options (avec le volume, 60 % par défaut).
- Rien avant le premier clic (règle des navigateurs), rien quand l'onglet est caché. Deux sons identiques sont espacés d'un délai minimal, et un limiteur évite la saturation au tir rapide.
- `src/audio/soundtrack.ts` écoute les stores : les moteurs et les composants ne savent pas que le son existe (sauf le chantier et le train, propres à l'interface).

### 14.7 Jour et nuit

- **Un cycle dure 12 min de jeu** : 5 min 30 de jour, 1 min de crépuscule, 4 min de nuit, 1 min d'aube, puis 30 s de jour. Purement décoratif : aucun effet sur les gains.
- De nuit : ciel étoilé et lune, façades bleutées ; les vitrines, les lanternes et l'enseigne du saloon éclairent autour d'elles. Les personnages s'assombrissent aussi.
- La rue est calculée une seule fois en deux versions, jour et nuit, puis fondue de l'une à l'autre : le cycle ne coûte aucun nouveau calcul (`content/daylight.ts`).
- Se désactive dans Options (toujours jour).

### 14.8 Mini-tuto

- Une bulle sous le compteur, **une étape à la fois, jamais bloquante**. L'élément à cliquer est désigné : flèche au-dessus du bandit, contour qui pulse dans la boutique et les menus.
- **Début (4 étapes)** : tirer sur le bandit → acheter un Orpailleur → acheter le Chapeau → la suite (événements, gains hors-ligne). Les actions valident leur étape toutes seules ; les conseils ont un bouton « Suivant ».
- **Deux conseils tardifs**, chacun au bon moment : premier allié qu'on peut sauver (comment marche le duel), et première ville qui rapporte 10 lingots (à quoi sert le prestige).
- « Passer le tuto » masque tout, conseils tardifs compris. « Revoir le tuto » (Options, section Aide) refait défiler le début.
- Une partie déjà avancée ne revoit pas le début. État dans `permanent.tutorial`, étapes dans `core/engine/tutorial.ts`.

---

## 15. Architecture technique

### 15.1 Stack

Vite + React + TypeScript (strict), Zustand, Tailwind CSS, break_infinity.js, Vitest. Déploiement GitHub Pages via GitHub Actions. Aucune autre dépendance d'exécution sans mise à jour de ce document.

### 15.2 Arborescence

```
src/
  core/                    # logique pure : aucun import de React, du DOM ni de Zustand
    numbers/               # Decimal (break_infinity), format.ts, time.ts
    state/                 # GameState, portées de reset, état initial
    formulas/              # buildings, combat, production, prestige, offline, events
    engine/
      tick.ts              # tick(state, dtMs, rng) → state
      actions.ts           # clickBandit, buy, buyEquipment, levelAlly, foundTown…
      achievements.ts      # évaluation des succès
    prestige/layers.ts     # déclaration des couches de prestige
    save/                  # serialize, codec (export/import), migrations
    rng.ts                 # générateur à graine (mulberry32)
  content/                 # données typées : balance (constantes de rythme), buildings, equipment, allies, bandits,
                           # achievements, events, prestigeTree, townNames
  i18n/
    fr.ts                  # tous les textes ; clés typées
    index.ts               # t('buildings.saloon.name'), pluriels, interpolation
  store/
    gameStore.ts           # Zustand : état + actions qui appellent core/
    loop.ts                # boucle à tick fixe
  ui/
    scene/  shop/  panels/  effects/  common/
  assets/sprites/          # sprites dessinés par le code + registre
  assets/street/           # moteur de la rue, bâtiments, alliés en pied, worker
  audio/                   # bruitages Web Audio et leur branchement sur les stores
  debug/                   # panneau debug
sim/
  player.ts                # joueur type
  balance.test.ts          # vérification des cibles C1–C11
.github/workflows/deploy.yml
```

### 15.3 Principes

- **Contenu piloté par les données** : chaque entrée est un objet typé (`BuildingDef`, `EquipmentSlotDef`, `AllyDef`, `BanditTypeDef`, `AchievementDef`, `EventDef`, `PrestigeNodeDef`). Les effets sont des données déclaratives : `{ type: 'prodMult', value: 1.5 }`, `{ type: 'critAdd', value: 0.05 }`, `{ type: 'allyStartLevel', ally: 'mayor', level: 2 }`… Un seul module (`formulas/modifiers.ts`) agrège tous les modificateurs de toutes les sources.
- **Logique pure** : toutes les fonctions de `core/` prennent un état et renvoient un nouvel état ou une valeur. Le temps et l'aléatoire sont **injectés** (pas de `Date.now()` ni de `Math.random()` dans `core/`). Tests unitaires sur chaque formule.
- **Textes** : aucun texte en dur dans les composants ; tout passe par `t()`. Les fichiers de contenu ne portent que des **clés** de traduction.

### 15.4 Boucle de jeu

- **Tick fixe de 100 ms** (10 Hz) avec accumulateur, sur `setInterval` : il mesure le temps écoulé et exécute autant de ticks que nécessaire (au plus 50 par passage ; au-delà, un seul pas de rattrapage). Pas de `requestAnimationFrame`, qui oblige la page à refaire son image 60 fois par seconde pour rien.
- **Battement** (`store/beat.ts`) : juste après le tick, tout ce qui s'anime image par image avance d'un coup. La page se redessine une fois par battement, pas une fois par animation.
- **Boutique et panneaux** (`store/calm.ts`) : redessinés deux fois par seconde quand seul le temps passe, tout de suite quand le joueur agit.
- **Affichage allégé** (`store/lite.ts`) : même jeu, moins de mouvement dans la rue. En automatique, il s'active si l'appareil reste sous 25 images par seconde, et l'appareil s'en souvient.
- Onglet masqué : l'intervalle passe à 1 s. Un trou de plus de 2 min passe par le rattrapage de la section 11.
- Le clic est une **action** immédiate (pas attendue au tick).
- Multiplicateur de vitesse (debug) : `dt × vitesse`.

### 15.5 Sauvegarde

- Format : `{ version: number, savedAt: ISO, state: GameStateSérialisé }` ; les `Decimal` sont sérialisés en chaînes.
- **Autosave** toutes les 30 s, à chaque prestige, et sur `visibilitychange` / `beforeunload`. Clé `localStorage` : `dust-and-dollars:save`. Copie de secours de la sauvegarde précédente (`:backup`).
- **Un seul onglet à la fois** : le dernier onglet ouvert prend la main (clé `dust-and-dollars:owner`). Les autres s'arrêtent, n'écrivent plus et proposent « Jouer ici ». Sans cela, deux onglets écrasent la partie l'un de l'autre.
- **Export / import** : chaîne `DD1.` + base64(JSON) + `.` + somme de contrôle courte. Import refusé proprement si la chaîne est invalide (message humoristique, aucun écrasement).
- **Rappel** : la partie ne vit que dans ce navigateur. Une bulle propose de la télécharger après 1 h de jeu, puis 5 h de jeu après chaque export ; « Plus tard » la repousse de 2 h (`core/engine/backup.ts`).
- **Migrations** : tableau ordonné `migrations[v] : (ancien) → nouveau`. Au chargement, on applique toutes les migrations depuis la version lue. Chaque migration a son test avec une sauvegarde d'exemple figée (`core/save/__fixtures__/`).
- Les champs inconnus sont ignorés, les champs manquants complétés par l'état initial (robustesse lors de l'ajout de contenu).

### 15.6 Raccourcis clavier

| Touche | Action |
|---|---|
| 1 / 2 / 3 / 4 | mode d'achat ×1 / ×10 / ×100 / Max |
| B / E / A / C | onglets Bâtiments / Équipement / Alliés / Compagnons |
| P / S / W / R / L / V / N / U / T / O | Prestige / Succès / Primes / Rivaux / Malles / Garde-robe / La Ligne / Gouverneur / Stats / Options |
| G | Lancer l'heure de gloire |
| M | couper ou remettre le son |
| Espace | tirer sur le bandit ; dégainer en duel |
| Échap | fermer le panneau ouvert |

Les raccourcis sont ignorés quand un champ de saisie a le focus ; maintenir une touche n'en répète pas l'action (sauf Espace en mode debug, voir 3.5). Liste affichée dans Options.

### 15.7 Mode debug

- Actif automatiquement en développement (`import.meta.env.DEV`).
- En production : taper **« yeehaw »** au clavier (code caché), puis confirmer. Débloque le succès secret « Shérif corrompu ».
- Tir continu en maintenant Espace (20 tirs/s).
- Panneau : ajouter des $ (×10, ×1 000 ou montant saisi en notation de jeu), ajouter des lingots, vitesse ×1 / ×10 / ×100, avancer de 1 h / 8 h (simule le hors-ligne), tout débloquer, maxer l'équipement, remplir la Forge, donner une pièce mythique partout, vider la Forge, déclencher chaque événement, lancer un duel contre un chef, provoquer l'enlèvement d'un allié au choix, lancer le grand duel d'un allié, essayer un mini-jeu, rendre tous les alliés mythiques ou aucun, faire apparaître une pépite, afficher le niveau du bandit et les modificateurs détaillés, réinitialiser.

### 15.8 Tests

- Unitaires (Vitest) : formules, formatage des nombres, coûts multiples et Max, niveau de bandit, lingots, migrations, codec d'export, génération de noms, déterminisme du tick (même graine → même état).
- Simulation d'équilibrage : `sim/balance.test.ts` (section 12).
- Composants : quelques tests ciblés (achat qui désactive le bouton, panneau hors-ligne).

### 15.9 Déploiement

- `vite.config.ts` avec `base: './'` (chemins relatifs) : le jeu fonctionne quel que soit le nom du dépôt, sans configuration.
- Workflow GitHub Actions : sur push sur `main` → installation, tests, build, publication avec `actions/upload-pages-artifact` + `actions/deploy-pages`.
- Le README expliquera pas à pas : création du dépôt, activation de Pages (« Source : GitHub Actions »), premier push, URL à partager.

---

### 15.10 Synchro entre appareils

Facultative : sans elle, le jeu n'envoie rien. Elle n'apparaît dans les Options que si `VITE_SYNC_URL` est définie à la construction.

- **Identité** : pas de compte. « Activer la synchro » tire au hasard un code de 20 caractères (100 bits), et un code = une partie. L'autre appareil se relie avec le lien `…#sync=CODE` ou en tapant le code. Le serveur ne garde que l'empreinte SHA-256 du code, la partie, un numéro de version et une date. Un code perdu n'est pas récupérable, sauf depuis un appareil encore relié.
- **Échanges** : l'appareil qu'on regarde envoie sa partie à l'ouverture, toutes les minutes et en partant. Un onglet masqué n'envoie plus rien.
- **Conflits** : chaque envoi cite la version dont il part ; le serveur refuse s'il en a une plus récente et la renvoie. Trois cas (v1.37.2) :
  - rien fait ici depuis le dernier échange : la partie en ligne est reprise sans question, sauf si elle recule (autre partie, moins de villes, de tirs, de bâtiments achetés, d'événements ou de duels) ;
  - rien fait là-bas (appareil resté ouvert tout seul) : la partie d'ici la remplace, sauf si l'autre a gagné plus de 1,5 fois sa fortune ;
  - sinon, une fenêtre compare les deux (ville, fortune, succès, temps de jeu) et le joueur choisit. Celle qui n'est pas choisie est mise de côté sur cet appareil, quel que soit le choix. Les reprises sans question n'occupent qu'une place de plus.
- **Panne** : après cinq minutes d'échecs, ou si la page est trop ancienne, une bulle prévient que la partie n'est plus enregistrée en ligne et propose un fichier.
- **Sécurités** : un envoi sans réponse est reconnu au suivant ; une partie d'une version plus récente du jeu n'est jamais écrasée ; « Tout effacer » délie l'appareil au lieu de vider la partie en ligne ; le code n'est jamais dans la partie exportée. Le rappel de sauvegarde (15.5) se tait sur un appareil relié.
- **Serveur** (`server/`) : un Worker Cloudflare et une base D1. Garde-fous : 60 ko par partie, 2 000 parties, 60 requêtes par minute et par adresse. Offre gratuite au 2026-12-22 : 100 000 requêtes et 100 000 écritures par jour, 5 Go. Le siège en coop (9.12) a sa propre limite, 300 requêtes par minute et par adresse, pour plusieurs joueurs sous le même toit ; un quart d'heure de siège coûte environ 450 requêtes et autant d'écritures par joueur.
- **Code** : règles dans `src/sync/`, déroulement dans `store/syncStore.ts`, écrans `SyncDialog.tsx` et `SyncOptions.tsx`.

## 16. Roadmap

Chaque étape se termine par un jeu jouable, des tests verts et la mise à jour de ce document.

| Étape | Contenu | Jouable à la fin |
|---|---|---|
| **0. GDD** | ce document | — (validation) |
| **1. MVP** | Projet Vite/React/TS/Tailwind/Zustand/Vitest ; `Decimal` + formatage complet des nombres ; état, tick fixe, boucle ; bandit cliquable (niveaux, PV, critique de base 2 %, prime, billets et nombre qui s'envole) ; 3 bâtiments (Orpailleur, Ranch, Saloon) avec paliers, silhouettes et achat ×1/×10/×100/Max ; autosave localStorage versionnée (v1 + moteur de migrations) ; i18n ; layout 3 colonnes avec sprites provisoires ; mini-debug (ajouter des $) | oui |
| **2. Ville** | 10 bâtiments ; ville qui grandit avec paliers visuels ; raccourcis clavier ; harnais de simulation (cible C1, C2–C3 prêtes) ; workflow GitHub Pages + README | oui, en ligne |
| **3. Cowboy** | 8 emplacements d'équipement ; Dusty Billy en couches ; 5 types de bandits et noms générés ; feedback critique ; activation de la cible C2 | oui |
| **4. Succès** | 131 succès (+1 % de production chacun), notifications, stats ; activation de la cible C3 | oui |
| **5. Événements et alliés** | 5 événements + buffs ; tumbleweed ; duel ; ceinture ; 14 alliés otages (enlèvements, duels de sauvetage, niveaux permanents) ; re-vérification de C3 | oui |
| **6. Hors-ligne** | calcul, cheval, fenêtre de retour, gestion de l'onglet masqué | oui |
| **7. Prestige** | lingots, fondation, reset par portées, noms de villes, historique, arbre de 22 nœuds à niveaux | oui, boucle complète |
| **8. Confort** | export/import, options, mode debug complet, réduction des animations | oui |
| **9. Équilibrage** | simulation complète C1–C11 avec arbre et événements ; ajustements ; mise à jour des tables | oui |
| **10. Finition** | sprites définitifs, polish des animations, relecture des textes | v1.0 |

---

## 17. Décisions et journal

### 17.1 Décisions arrêtées

| # | Sujet | Décision | Statut |
|---|---|---|---|
| D1 | Choix du bandit | Un tir abat toujours le bandit ; son niveau suit la renommée, 5 types par tranches, étoiles au-delà | Validée (revue en v1.12) |
| D2 | Rôle des lingots | **Monnaie pure** : obtenus seulement en fondant une ville, aucun bonus passif, dépensés dans l'arbre d'améliorations permanentes | Validée (corrigée en v0.3) |
| D3 | Formule des lingots | `floor(10 × (L / (2,5 × 10^13))^0,4)` sur les dollars gagnés au total | Validée (seuil revu en v0.5, v0.14 et v1.20) |
| D4 | Taux hors-ligne | 50 % de base, jusqu'à 100 % avec le cheval | Validée |
| D5 | Récompense des succès | **+1 % de production par succès** | Validée (alternative retenue) |
| D6 | Revente de bâtiments | Non | Validée |
| D7 | Cadence de clic | **Aucune limite** pour l'instant (jeu entre amis) | Validée (alternative retenue) |
| D8 | Échelle longue | Info-bulle « = 10^12 » pour lever l'ambiguïté billion/billiard | Validée |
| D9 | Duel | Gain = max(15 min de production, 2 000 primes), chef de 600 ms à 300 ms ; équilibrage laissé à la simulation | Validée (revue en v0.14) |
| D10 | Fin de contenu | Après ≈ 15 villes, la progression ralentit : la Ligne du Pacifique prend le relais dès la 10ᵉ (10.8) | Validée (revue en v1.25) |
| D11 | Monnaie de prestige | **Lingots d'or** (à la place des pesos) | Validée |
| D12 | Alliés | **Otages** : jamais achetés, chaque niveau se gagne par un duel de sauvetage ; niveaux **permanents** ; enlèvements à des seuils fixes (6.3) | Validée (v0.4, remplace le déblocage par succès et l'achat en dollars du brief initial) |
| D13 | Arbre de prestige | Nœuds à plusieurs niveaux (22 nœuds, 129 niveaux) | Validée |
| D14 | Rythme du prestige | Option B : 1ʳᵉ ville ≈ 5 à 6 h, 10 villes ≈ 44 h de jeu actif, ≈ 2 à 3 semaines pour un joueur occasionnel ; seuil des lingots à 2 × 10^13 depuis la v0.14 pour garder ce rythme avec les événements | Validée |

### 17.2 Points ouverts

| # | Sujet | Proposition | À trancher |
|---|---|---|---|
| O1 | Gares 2 à 6 | Contenu prévu en 10.8 ; prix et bonus à simuler une gare à la fois | Après les retours sur la gare 1 |

### 17.3 Journal

| Date | Décision |
|---|---|
| 2026-12-21 | v0.1 : premier brouillon. Valeurs calibrées par une simulation prototype (achat glouton au meilleur retour, 0,3 / 1,5 / 4 clics/s). |
| 2026-12-21 | v0.2 : retours du joueur intégrés. Pesos renommés lingots d'or ; alliés débloqués tardivement (seuils relevés, cibles C10–C11) ; +1 % de production par succès ; pas de limite de clics ; arbre de prestige à niveaux ; proposition de 2ᵉ couche. Simulation prototype relancée : 1ʳᵉ ville en 3 h 50, 10 villes ≈ 23 h, 15 villes ≈ 40 h (sans arbre). |
| 2026-12-21 | v0.3 : les lingots d'or deviennent une monnaie pure, sans bonus passif. Arbre redimensionné et simulé avec dépense des lingots (129 niveaux ; nœuds de dégâts et de prime adoucis pour éviter l'emballement du clic). 10 villes ≈ 18 h, ralentissement vers la 12ᵉ ville. Tir continu avec Espace maintenu en mode debug. Concessions de la 2ᵉ couche alignées sur le même principe (monnaie pure, Loi du Trésor). |
| 2026-12-21 | v0.4 : alliés otages. Les alliés ne s'achètent plus : chaque niveau se gagne en duel de sauvetage (9.5) contre un ravisseur ; niveaux permanents (jamais réinitialisés) ; enlèvements à seuils fixes (6.3), déclenchés quand le joueur le veut. Nœuds « démarre au niveau » remplacés (E4, G4, P2 en multiplicateurs ; Q3 Négociateur). Simulation : ≈ 50 sauvetages sur la couche 1, 10 villes ≈ 21 h. |
| 2026-12-21 | v0.4.1 : un seul sauvetage par allié et par ville (niveau 5 au plus tôt en ville 5), pour éviter de maxer les alliés dans la 1ʳᵉ ville. |
| 2026-12-21 | v0.5 : rythme ralenti (option B). Seuil des lingots 10^11 → 10^12 ; cibles C4–C6 revues ; seuil des Concessions ramené à 5 000 lingots (2ᵉ couche vers la 10ᵉ ville) ; ajout de la section 12.4 (temps actif / temps réel). |
| 2026-12-21 | v0.5.1 : MVP livré (étape 1). Précisions prises pendant l’implémentation : nombres affichés tronqués (jamais arrondis vers le haut) ; une décimale sous 100 ; noms de bandits générés (prénom + surnom) ; la ville dessine au plus 12 bâtiments par rangée puis « +N » ; panneau debug = $ ×10, +1 milliard, vitesse ×1/×10/×100, tout effacer ; un écart de plus d’1 h onglet ouvert est plafonné en attendant le hors-ligne (étape 6). |
| 2026-12-21 | v0.6 : étape 2 livrée. 10 bâtiments ; ville en rangées à emplacements fixes avec décorations par palier (14.3) ; raccourcis B/E/A, P/S/T/O, Échap ; panneaux Stats et Options fonctionnels (Prestige et Succès en attente) ; boutons de menu en bas de la colonne droite ; harnais de simulation (`sim/`, `npm run sim`). Constat : sans équipement, le rythme est plus lent que le calibrage (Chemin de fer au-delà de 6 h) ; C2–C3 sont reportées à l'étape 3 (12.3). Déploiement avec `base: './'` (15.9). En développement, `?slot=nom` utilise une sauvegarde séparée. |
| 2026-12-21 | v0.7 : étape 3 livrée. 8 emplacements d'équipement (achat, effets sur dégâts, critique et production ; Ceinture et Cheval achetables, effets aux étapes 5 et 6) ; déblocage en silhouette comme les bâtiments ; noms comiques du niveau 0 ; Dusty Billy en couches et cheval ; nombre de billets selon la prime (3 à 12). Agrégation des modificateurs dans `core/formulas/modifiers.ts`. Simulation avec équipement : C2 respectée et activée ; Chemin de fer à 6 h 12 (C3 reportée à l'étape 5, avec les alliés et les succès). |
| 2026-12-21 | v0.8 : étape 4 livrée. 131 succès générés depuis les données, +1 % de production chacun ; vérification à chaque changement d'état, attribution rétroactive au chargement ; notifications regroupées au-delà de 3 ; onglet Succès en badges ; secrets « Arrête de me chatouiller », « Shérif corrompu », « Le vrai idle ». Stats : dollars dépensés, bâtiments achetés, taux réel de critique, nombre de succès. Compteurs des étapes 5 à 7 déjà présents. Simulation : C3 respectée (4 h 47) et activée. |
| 2026-12-22 | v0.9 : étape 5 livrée. 6 événements définis en données, 4 bonus temporaires, virevoltant, duels de chef de gang et de sauvetage, 14 alliés avec portraits, ravisseurs et répliques ; Ceinture active. Gains d'événements calculés hors bonus temporaires ; rien n'apparaît onglet masqué. Simulation avec sauvetages : C3 toujours respectée (4 h 19), C10 et C11 activées. Debug : déclencher un événement, enlever un allié. Corrections : info-bulles de la boutique coupées par le cadre de la liste (depuis l'étape 1), multiplicateurs d'équipement affichés avec leurs deux décimales. |
| 2026-12-22 | v0.10 : étape 6 livrée. Gains hors-ligne au chargement, Cheval actif (plafond et taux), fenêtre de retour, veille de l'ordinateur (1 h à 100 %, puis règles hors-ligne), stats hors-ligne, absences simulées en debug. |
| 2026-12-22 | v0.11 : étape 7 livrée. Lingots, fondation avec confirmation, noms de villes sans doublon, historique, arbre de 22 nœuds branché sur toutes les formules, stats et debug. Simulation de villes successives, cibles C4 à C6 activées. Correction : deux onglets ouverts pouvaient écraser la sauvegarde. |
| 2026-12-22 | v0.12 : retour du joueur : les alliés se faisaient enlever dès l'arrivée dans une nouvelle ville. Les avis ne sont plus mis de côté ; il faut atteindre un seuil plus haut dans la nouvelle ville ; compteurs remis à zéro après un sauvetage ; seuils revus et cibles C12, C13 ajoutées. Sauvegarde v2 : les avis reportés sont retirés. |
| 2026-12-22 | v0.12.1 : retour du joueur : la règle « un sauvetage par ville » ne vaut plus que pour les alliés de bâtiment. Les alliés globaux peuvent être enlevés plusieurs fois dans la même ville ; leur compteur repart à chaque sauvetage ; seuils revus. |
| 2026-12-22 | v0.13 : étape 8 livrée. Export et import avec résumé, confirmation et annulation (14.5) ; format court des nombres ; gains au-dessus des bâtiments ; animations réduites (14.4) ; mode debug complet, « yeehaw » demande confirmation (15.7). |
| 2026-12-22 | v0.14 : étape 9 livrée. Simulation complète (événements, duels, absences) ; événements moins généreux, seuil des lingots relevé avec migration des sauvegardes (v3), Pantalon et Revolver moins chers en fin de gamme, chefs de gang plus fréquents et jamais injouables, seuils du Chasseur de primes ; cibles C7 à C9 activées, C14 à C16 ajoutées. |
| 2026-12-22 | **v1.0** : étape 10 livrée. Sprites définitifs (bâtiments redessinés en 64 × 30, bandits distincts, contours et volume, icônes dédiées) ; animations de tir, de chute, d'achat et de décor (14.4) ; textes relus : tutoiement partout, textes inutilisés retirés ; icône de l'onglet. |
| 2026-12-22 | **v1.1** : direction artistique refaite après essais. Pixel art à plat et silhouettes élancées ; Billy vu de dos, adversaire en face, dans une rue commune au tir et aux duels ; les 10 bâtiments passent en 128 × 60 avec ombres portées ; bandits, alliés, chevaux, icônes, événements et décorations redessinés ; veste niveau 4 : « Poncho du pistolero sans nom » (effet inchangé). |
| 2026-12-22 | **v1.2** : écran unique, sur une idée du joueur. La ville devient une rue de western en perspective, qui se construit derrière le combat ; duels au même endroit ; alliés devant leur bâtiment ou au balcon du saloon ; travaux pendant le dessin ; ambiance différente à chaque ville. Règles, équilibrage et sauvegarde inchangés. |
| 2026-12-22 | v1.2.1 : retours du joueur. Les 14 alliés redessinés en pied, plus grands et devant les façades ; un seul passant au lieu de vingt ; montagne plus haute et tunnel plus petit ; la diligence dorée roule sur le sable, entre les bâtiments et le bandit. |
| 2026-12-22 | v1.2.2 : l'otage des duels de sauvetage est redessiné en pied, ligoté à un poteau, dans le style des nouveaux alliés. |
| 2026-12-22 | v1.2.3 : retour du joueur. Les alliés quittent la rue et le balcon, trop chargés une fois tous sauvés ; cinq petits habitants au plus à leur place. |
| 2026-12-22 | v1.2.4 : le chef de gang a son propre dessin (72 × 92, contre 46 × 66 pour un bandit) : manteau à col de fourrure, chapeau à crâne et plume, cache-œil, cigare, cartouchières croisées, deux revolvers. Difficulté du duel inchangée. |
| 2026-12-22 | v1.3 : cinq chefs au lieu d'un, partagés entre les duels de gang et les enlèvements ; l'ancien ravisseur disparaît. Deux prénoms ajoutés : Gros Jim et Pâle Sam. |
| 2026-12-22 | v1.4 : retours du joueur. Chevaux redessinés (72 × 60). Quatre des cinq chefs refaits en figures de l'Ouest (Trappeur, Veuve, Colonel, Prêcheur) et Balafré assagi. Mine redessinée, qui grandit avec son palier ; entrée du tunnel en relief (`src/assets/street/mountain.ts`). Bandits variés d'après leur nom : vêtements, chapeau, visage, carrure ; dix surnoms se voient sur le personnage. |
| 2026-12-22 | **v1.5** : sons, jour et nuit, mur des primes. Une vingtaine de bruitages fabriqués par le code, avec bouton muet et volume (14.6). Cycle de 12 min, vitrines éclairées la nuit (14.7). Treize chefs à nom et couleurs fixes, 27 affiches en 6 séries : primes +10 % par série, production ×1,25 pour le mur complet (9.6). La sauvegarde reste en version 3 : les champs nouveaux sont complétés au chargement. |
| 2026-12-22 | **v1.5.1** : coup de revolver et chant du coq refaits, bruitage à la fin d'un chantier (14.6), après écoute du joueur. |
| 2026-12-22 | **v1.6** : duels de sauvetage plus durs (9.5) : 1 à 5 touches, ravisseurs plus rapides, faux signaux, Revolver et Veste utiles en duel, Revolver requis pour chaque niveau. |
| 2026-12-22 | v1.6.1 : chantiers aux paliers de production au-delà de 200 exemplaires essayés puis retirés, à la demande du joueur : pas de travaux si le bâtiment ne change pas d'allure. |
| 2026-12-22 | **v1.7** : mini-tuto (14.8), à la demande du joueur après la mise en ligne : quatre étapes au début, deux conseils plus tard, à passer ou à revoir. |
| 2026-12-22 | v1.7.1 : barre qui se vide pour chaque bonus temporaire (9.2) ; étape du tuto sur la hausse des prix retirée. |
| 2026-12-22 | v1.7.2 : la limite cachée « aucun enlèvement avant 20 min » est supprimée : elle passait pour un bug quand toutes les conditions affichées étaient remplies. |
| 2026-12-22 | **v1.8** : partie à télécharger et rappel de sauvegarde (15.5), alerte quand un allié redevient sauvable (6.6), carte WANTED à partager (9.7), trois nouvelles allures par bâtiment à 300, 400 et 500 exemplaires (14.2). |
| 2026-12-22 | **v1.9** : synchro automatique entre appareils, sans compte (15.10). Serveur en ligne sur Cloudflare. |
| 2026-12-22 | **v1.10** : panneau « Rivaux », classement entre amis par groupe (9.8). |
| 2026-12-22 | **v1.10.1** : on tire en cliquant n'importe où dans la scène (3.1). |
| 2026-12-22 | **v1.11** : thème sombre au choix dans les Options (14.1). |
| 2026-12-22 | **v1.11.1** : plus de bande de sable au milieu du ciel dans les fenêtres étroites et hautes. |
| 2026-12-23 | **v1.12** : un tir = un bandit. Plus de barre de vie ; les dégâts deviennent de la prime (3.2) ; critique ×10 ; chaque tir rapporte 1 % de la production par seconde, 10 tirs par seconde au plus. Avis de recherche porté à 50 bandits, seuils de l'Armurier et des succès « bandits » relevés. Sauvegardes v4 : bandits abattus recomptés sur les tirs déjà faits, succès gardés. Simulation : 10 villes en ≈ 46 h pour le joueur type (≈ 45 h avant), ≈ 35 h pour l’actif (≈ 38 h avant) ; nouvel événement « Café du cow-boy », production ×4 pendant 2 min (retour de joueur : ×7 trop court, ×2 trop long) ; en fin de 1ʳᵉ ville, le tir pèse ≈ 5 % (type) et ≈ 14 % (actif) du revenu, contre 1 % avant. |
| 2026-12-23 | **v1.13** : compagnons (6.7), sur une idée du joueur : sept animaux qui tirent tout seuls, chacun avec son attaque, son talent et sa condition ; expérience commune et permanente (un premier essai en lingots, à un tir toutes les 5 s, a été écarté par le joueur) ; nouvel onglet. Simulation : 10 villes en ≈ 41 h (type), ≈ 34 h (actif), ≈ 56 h (idle), contre 46 h, 35 h et 58 h en v1.12. La part de production d'un tir ne s'affiche plus tant qu'elle vaut moins de 0,1 $. |
| 2026-12-23 | **v1.14** : trois compagnons de plus (6.7) : vautour, moufette et poule en or secrète. Le talent du vautour porte sur tout le tir et pas seulement sur la prime, devenue négligeable en fin de partie. Accord corrigé sur le mur des primes (« 1 affiche »). |
| 2026-12-23 | **v1.15** : six styles d'interface au choix dans les Options (14.1), « Planches de saloon » par défaut. Dans la boutique, les bâtiments sont des maquettes 3D de ceux de la rue (14.2). Les succès ont un logo et leur palier à la place des étoiles (8.1). |
| 2026-12-23 | **v1.16** : la rue devient une vraie grand-rue, façades alignées des deux côtés au lieu d'être tournées une à une vers le joueur ; enseignes suspendues ; habitants, étiquettes et chantiers replacés ; la tente de l'orpailleur devient un chariot bâché ; la voie ferrée entre jusque dans le tunnel (14.3). |
| 2026-12-23 | **v1.17** : vrai mode sombre, avec des matières et des couleurs propres à chaque style au lieu d'une lumière baissée (14.1). |
| 2026-12-23 | **v1.18** : les cinq montures redessinées en plus réaliste (vraies proportions, muscles, six teintes par robe) avec `sprites/anatomy.ts`, qui sculpte des volumes puis les rend en pixels nets (14.1) ; la monture est attachée à une barre, boit à l'abreuvoir, chasse les mouches et bouge les oreilles (14.3) ; sur téléphone, la ville est dézoomée pour montrer presque toute la rue, avec des compteurs plus petits (14.3) ; les dix compagnons passent au même style réaliste, dans toutes leurs poses (attaque, opossum qui fait le mort, coyote qui hurle, œuf, nuage) (6.7, 14.1). |
| 2026-12-23 | **v1.19** : nouvelle progression d'armes. Billy commence avec un pistolet rouillé au lieu de tirer à mains nues, puis colt, colt en or, fusil à canon scié (tenu à la hanche), Winchester et Winchester en or, tenues à deux mains (5.5). Billy est tourné vers la droite, de trois quarts dos, redessiné en plus réaliste, avec une nouvelle coiffure (14.2). Prix et bonus inchangés. L'emplacement s'appelle « Arme ». |
| 2026-12-23 | **v1.20** : le tir reste utile en fin de partie (retour du joueur). Série de tirs qui augmente la production (3.6), part de production qui grandit avec la renommée (3.2), bandits en or (3.7) ; les branches Gâchette et Primes les renforcent (10.5). Seuil des lingots 2 × 10^13 → 2,5 × 10^13, sauvegardes v5. Le joueur simulé achète la Ceinture ; cibles C3 à C6 et C11 recalées (12.3). |
| 2026-12-23 | **v1.21** : une spécialité par bâtiment (4.6), sur une idée du joueur (les donner aux dix, et le prix des bâtiments pour le Chemin de fer). But : garder une raison d'acheter les petits bâtiments en fin de partie. Simulation : première ville inchangée, 10 villes environ 13 % plus vite (type 30 → 26 h, actif 19 → 17 h, idle 48 → 42 h), surtout les villes 8 à 10, jugées trop lentes. Planchers abaissés : C5 à 1 h 10, C6 à 22 h. |
| 2026-12-23 | **v1.22** : malles et douze accessoires (5.9), sur une idée des testeurs. Premier essai trop généreux (une malle pour 10 bandits en or : 17 % plus rapide) ; réglé à 1 sur 25, Gourde et Lanterne réduites. Simulation : 10 villes 4 à 9 % plus vite (type 26 → 24 h, actif 16,6 → 15,1 h, idle 42 → 41 h), collection presque complète à la 10ᵉ ville pour un joueur type. Première idée de l'Étoile (série qui ne redescend plus) écartée par le joueur. Planchers de C5, C6 et C12 abaissés : le tirage des malles fait varier la durée (21,6 à 25,4 h sur 8 parties, joueur type). Ouverture des malles mise en scène en plein écran, à la demande du joueur. Barre du bas réduite à Prestige, Malles et un menu déroulant. Sauvegardes v6. |
| 2026-12-23 | **v1.23** : dix skins cosmétiques et la Garde-robe (9.9), demandés par le joueur ; le ronin pour l'un de ses amis. Texte des cartes verrouillées rendu lisible (Garde-robe et Malles). |
| 2026-12-23 | **v1.24** : attaque du train (9.10), photo de profil dans Rivaux (9.8), et trois pistes de fin de jeu à choisir (FIN_DE_JEU.md). |
| 2026-12-24 | **v1.25** : la Ligne du Pacifique, choisie par le joueur parmi les trois pistes. Gare 1, le Grand Canyon : chantier (10.8), duel contre Le Sourd et son entrée en scène (9.11), décor et contrats du jour (10.9). |
| 2026-12-24 | **v1.26** : face-à-face des regards avant les duels ordinaires (9.4, 9.5), grande scène de western et balle au ralenti pour les duels de légende (9.11). |
| 2026-12-24 | **v1.27** : combat en coop toutes les heures (9.12), deux skins à médailles (9.9). Le serveur gagne une route et deux tables (15.10). |
| 2026-12-24 | **v1.28** : gares 2 et 3 de la Ligne (10.8). La Fratrie et le Trappeur blanc (9.11), deux compagnons à la fois (6.7), le Télégraphe (4.1), deux décors. Premiers prix trop hauts (la gare 2 arrivait 38 h après la première) ; Télégraphe affaibli après simulation (production ÷3, +1 % au lieu de +2 %). Debug : trois boutons pour la Ligne. |
| 2026-12-24 | **v1.29** : le combat en coop devient un long siège en quatre étapes, d'une demi-heure, au repaire des bandits, à reprendre quand on veut et à relancer aussitôt (9.12). Le serveur change de route et gagne trois tables (15.10). |
| 2026-12-24 | **v1.30** : grande passe sur les animations. Billy et les bandits vivent, quatre chutes et trois arrivées (14.4) ; passants, chien, poules, drapeaux, fumée et musique dans la rue (14.3). |
| 2026-12-24 | **v1.31** : infos accessibles au doigt sur téléphone, pour les bâtiments, l'équipement, le Prestige et les succès (14). |
| 2026-12-24 | **v1.32** : deux skins, la Girafe et Poussière, avec leurs regards de duel (9.9). |
| 2026-12-28 | **v1.33** : jeu allégé (15.4), duels au doigt réparés (9.4), version téléphone refaite (14.3), 8 accessoires de plus (5.9), gares 4 à 6 : la Ligne est finie (9.11, 10.8), avec la Fabrique de dynamite, les Routes et le skin Cavalier de braise. Équipement mythique et la Forge, à financer au fil des villes (5.10) ; prix des gares 4 à 6 remontés en conséquence. |
| 2026-12-28 | **v1.34** : alliés mythiques (6.8). Un allié au niveau 5 peut devenir mythique pour toujours : un objectif, un grand duel contre son premier ravisseur, puis l'un des quatre mini-jeux de libération. 14 pouvoirs, 14 nouvelles tenues, 2 succès de plus (150). |
| 2026-12-28 | **v1.35** : trois alliés pour les bâtiments de la Ligne (6.4) avec leurs pouvoirs mythiques (6.8), leur série d'affiches à part (9.6), et cinq compagnons (6.7) : serpent à sonnette, tortue, castor, mule, grizzly. Le joueur simulé finit de payer la Forge et les gares en un seul pas (il tournait en boucle après la 9ᵉ ville). Planchers C6 (20 → 19 h) et C12 (18 → 17 min) : sur quatre tirages, la 10ᵉ ville tombe entre 19,5 et 20,6 h, l'ancien seuil était en plein milieu. |
| 2026-12-28 | **v1.36** : compagnons mythiques (6.7), sur une idée du joueur : complicité par animal, rodéo de huit secondes, tenue, talent doublé et étoiles sans fin. Rythme presque inchangé : 10ᵉ ville entre 19,2 et 20,4 h sur quatre parties simulées. |
| 2026-12-28 | **v1.37** : étoiles sans limite pour les alliés mythiques (6.8), à la demande du joueur. Rythme des dix premières villes inchangé en simulation. Corrigé : la morsure du serpent mythique annonçait ×2 au lieu de ×3. |
| 2026-12-28 | **v1.37.1** : le délai après un duel perdu contre un ravisseur ne comptait que le temps de jeu ouvert ; il s'écoule maintenant aussi pendant une absence ou un rechargement. |
| 2026-12-29 | **v1.37.2** : un ami a perdu une partie en changeant d'appareil. La synchro ne reprend plus sans question une partie moins avancée, un PC resté ouvert ne provoque plus de faux choix, les cinq dernières parties remplacées sont récupérables (15.5) et une panne de synchro se voit (15.10). |
| 2026-12-29 | **v1.38** : le Gouverneur (10.7). Après le Pacifique, on peut quitter le territoire contre des signatures et voter deux lois parmi six pour le suivant. Quatre décrets permanents et cinq succès. |
| 2026-12-29 | **v1.39** : expéditions (10.10). Un allié libéré et deux compagnons au repos partent 1, 4 ou 8 h, même jeu fermé, et rapportent complicité, dollars et parfois une malle. |
| 2026-12-29 | **v1.40** : troisième ennemi en coop, le train blindé (9.12). On le poursuit à cheval, la cible court sur les toits et les tunnels remplacent les salves. Rien ne change côté serveur ni côté récompenses. |
