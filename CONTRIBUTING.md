# Contribuer

Un ticket mal lu, une idée, une correction ? Ouvrez une
[issue](https://github.com/PaulFarault/kipekoi/issues) ou une pull request.

Tout y est public : ne joignez ni vrai ticket, ni lien de Tricount. Pour un ticket mal lu, le message
d'erreur et les lignes en cause suffisent.

## Lancer l'extension

Il faut Node 24 ou plus récent.

```sh
git clone https://github.com/PaulFarault/kipekoi.git
cd kipekoi
npm ci
npm run build
```

Dans Firefox, ouvrez `about:debugging#/runtime/this-firefox`, puis chargez `dist/manifest.json`.
`npm run watch` reconstruit à chaque changement.

Ou plus simplement, `npm start` l'ouvre dans un profil Firefox à part, sans toucher au vôtre. Vous y
restez connecté à Intermarché d'une fois à l'autre, mais l'extension repart de zéro. Pour retrouver
ses données : `npm start -- --keep`.

Faites vos essais dans un Tricount créé pour ça, pas dans celui de vos colocs.

## Avant de proposer un changement

```sh
npm run format    # met en forme
npm run check     # forme, types, tests, et l'outil de Mozilla
```

L'outil de Mozilla affiche six avertissements, sur `innerHTML` (Preact) et `import` (pdf.js). Ils sont
attendus ; les autres sont à corriger.

Le code est en anglais, les textes et la documentation en français. [Comment c'est
fait](docs/architecture.md) dit où vont les choses et les règles à ne pas casser.
[Intermarché et Tricount](docs/services.md) dit ce qu'on sait des deux services.

## Publier une version

```sh
./release.sh patch    # ou minor, major
```

Le script vérifie tout, augmente la version, l'envoie au catalogue de Mozilla, puis crée la release
GitHub. En cas d'échec de l'envoi, `./release.sh again` réessaie avec le même numéro. La fiche du
catalogue est dans `amo-metadata.json`.

Il lit les [clés de Mozilla](https://addons.mozilla.org/developers/addon/api/key/) dans `.env`, qui ne
va jamais dans git :

```sh
WEB_EXT_API_KEY=       # JWT issuer
WEB_EXT_API_SECRET=    # JWT secret
```
