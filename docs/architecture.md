# Comment c'est fait

Du TypeScript, [Preact](https://preactjs.com) pour les écrans, [pdf.js](https://mozilla.github.io/pdf.js/)
pour lire les tickets, et esbuild pour assembler le tout (`scripts/build.ts`).

## Où sont les choses

Ce qui tourne dans Firefox :

- `src/content/` : sur le site d'Intermarché, les boutons de la liste et la fenêtre.
- `src/review/` : dans cette fenêtre, le tri d'un ticket. `ReviewModel` contient l'état et les
  actions ; les composants ne font qu'afficher.
- `src/settings/` : l'onglet des réglages, des articles, des groupes et de la confidentialité.
- `src/popup/` : le menu de l'icône.
- `src/background/` : en arrière-plan, observe les requêtes du site et suit les dépenses publiées.

Ce qu'ils partagent :

- `src/domain/` : les règles, sans navigateur ni réseau. Lire un ticket, reconnaître les produits,
  diviser. Presque tous les tests sont là.
- `src/intermarche/` et `src/tricount/` : ce qui est propre à chaque service. Ils n'utilisent que
  `domain`.
- `src/storage/` : ce qui est gardé dans le navigateur (IndexedDB).
- `src/messages.ts` : ce que les programmes se demandent entre eux.

## Les règles à ne pas casser

- **Rien plutôt que faux.** Un ticket qui ne correspond pas à ses propres totaux est refusé. Une ligne
  du site qui peut désigner deux tickets n'a pas de bouton. Si un achat personnel ou la carte de
  fidélité risque d'apparaître, il n'y a pas d'image.
- **Aucune habitude cachée dans le code.** `products/usual-rules.ts` ne donne que les groupes de départ,
  que l'utilisateur modifie. Ce qu'aucun groupe ne reconnaît est demandé.
- **Des centimes entiers.** Les parts font toujours exactement le total.
- **Rien ne part tout seul.** Une dépense à la fois, montrée avant, sur un clic. Son identifiant est
  enregistré avant l'envoi et Tricount n'ajoute pas deux fois le même : on peut réessayer sans risque.
- **Le lien du Tricount est un secret.** Il suffit pour tout lire et tout modifier. Il n'est ni
  exporté, ni journalisé, ni affiché dans une erreur.
- **Le site ne pilote pas l'extension.** Les boutons sont dans des shadow roots fermés, et la fenêtre
  refuse de s'ouvrir sur un autre site.
- **Le site est peu sollicité.** Seulement sur un clic, à 5 secondes d'intervalle, avec un arrêt au
  premier refus. Un CAPTCHA n'est jamais contourné.

## Les données des utilisateurs

Des gens ont leurs choix dans l'extension : les données enregistrées, le fichier d'export et
l'identifiant de l'extension doivent rester compatibles. Leur forme est dans
`src/storage/database.ts` et `src/domain/choice.ts`. Deux champs portent un ancien nom : `note` est le
titre, `split` le partage choisi pour un produit, absent s'il suit son groupe.
Un « groupe d'articles » est une `Rule` dans le code, où `Group` est un groupe de personnes.
`sharedCategories` vient d'avant ces groupes : `habitsFrom` sait le lire.

Si ce qui est envoyé ou gardé change, mettez aussi à jour `src/settings/privacy-page.tsx`.
