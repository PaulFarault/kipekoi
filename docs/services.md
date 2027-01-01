# Intermarché et Tricount

Aucun des deux n'a d'API officielle. Voici ce qu'on sait, et qui peut changer sans prévenir.

## Intermarché

Les tickets sont sur `https://www.intermarche.com/gestion-de-compte/mes-courses?tab=tickets`. La liste
n'est chargée que dans cet onglet.

Sous `https://www.intermarche.com/api/service/consommateur` :

| Quoi | Requête |
|---|---|
| Liste | `POST /v2/customers/<client>/transactions` |
| Détail | `GET /v1/customers/<client>/transactions/<transaction>` |
| PDF | `GET /v1/customers/<client>/receipts/<receiptId>` |

- La liste affichée n'a pas d'identifiants. On relie chaque ligne à la réponse du site, lue au
  passage, par la date, l'heure et le montant.
- Les tickets sont rangés sous le nom de leur mois (« Décembre 2026 »). On le reconnaît à son texte ;
  sans lui, pas de total du mois.
- La page ajoute ses propres en-têtes (`x-oauth`, `x-red-*`…). On les réutilise, en mémoire seulement,
  et les requêtes partent de la page elle-même (`content.fetch`) : les autres peuvent être refusées.
- Dans le détail, `RECEIPT_TRANSACTION` est le ticket et `CREDIT_CARD_RECEIPT` le reçu de carte
  bancaire.
- Les dates sont en UTC ou en heure locale. On essaie les deux.
- Le PDF contient du vrai texte : pas besoin de reconnaissance de caractères.
- Un navigateur automatisé est refusé. Les essais sur le vrai site se font à la main.

## Tricount

On fait comme l'application Android, d'après
[tricount-api](https://github.com/elrandar/tricount-api) (MIT).

- Si Tricount refuse la version de l'application, augmentez `APP` dans `src/tricount/api.ts`.
- Il refuse les requêtes qui viennent d'un navigateur. L'arrière-plan retire `Origin` et
  `Sec-Fetch-*`.
- Un appareil reçoit un jeton à sa première connexion, et doit le redonner aux suivantes.
- Les dépenses sont des montants négatifs. Ajouter deux fois le même identifiant ne fait rien.
