<div align="center">

# <img src="src/icon.png" width="36" align="top" alt=""> Kipékoi

**Partagez vos tickets Intermarché dans Tricount.**

Cochez les articles, l'extension Firefox fait les comptes et crée la dépense.

[![Installer dans Firefox](https://img.shields.io/badge/Installer_dans_Firefox-00665a?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/fr/firefox/addon/kipekoi/)

[![Tests](https://github.com/PaulFarault/kipekoi/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/PaulFarault/kipekoi/actions/workflows/check.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-00665a)](LICENSE)

[Signaler un problème](https://github.com/PaulFarault/kipekoi/issues) · [Contribuer](CONTRIBUTING.md)

<img src="docs/images/apercu.webp" width="860" alt="Deux fenêtres. Dans la première, un ticket de caisse : six articles sont cochés, quatre sont barrés. Dans la seconde, la dépense de 25,29 € est divisée entre Léa, Sam et Noé, 8,43 € chacun.">

</div>

> [!WARNING]
> **Extension non officielle, sans lien avec Intermarché ni Tricount.** Elle peut
> cesser de fonctionner, ou être retirée, à tout moment.

## Ce que ça fait

**Comment je partage un ticket ?**<br>
Sur le site d'Intermarché, cliquez sur « Ventiler » devant le ticket, cochez, vérifiez, publiez. La
liste affiche ensuite ce que les courses vous ont vraiment coûté.

**Il faut tout cocher à chaque fois ?**<br>
Non, Kipékoi retient ce que vous partagez d'habitude.

**Et si on ne partage pas en parts égales ?**<br>
Divisez en parts ou en montants, pour tout le ticket ou article par article.

**Mes colocs verront tout ce que j'achète ?**<br>
Non, vos achats personnels sont masqués sur l'image du ticket jointe à la dépense.

**Mes colocs doivent installer quelque chose ?**<br>
Non, ils voient une dépense comme une autre.

**Et si je me trompe ?**<br>
Supprimez la dépense dans Tricount et rouvrez le ticket. Kipékoi ne modifie et ne supprime jamais
rien dans Tricount.

## Commencer

Il vous faut Firefox 142 ou plus récent, sur ordinateur, et un compte Intermarché avec les tickets
dématérialisés.

1. Installez l'extension et cliquez sur son icône dans la barre de Firefox.
2. Collez le lien de partage de votre Tricount et choisissez votre nom.
3. Cliquez sur « Voir mes tickets ».

Un ticket n'a pas de bouton ? Rechargez la page. S'il n'apparaît toujours pas, Kipékoi n'est pas sûr
de le reconnaître, et préfère ne rien proposer.

## Vos données

**Aucune donnée collectée.** Pas de compte, pas de serveur, pas de statistiques : l'auteur ne reçoit
rien. Vos tickets et vos choix restent dans Firefox.

À l'installation, Firefox signale des « informations financières et de paiement » : ce sont les
dépenses que vous publiez, envoyées directement à Tricount avec l'image du ticket. Le détail est dans
l'extension, sous « Confidentialité et mentions ».

Désinstaller l'extension efface tout : pensez à exporter vos choix depuis les réglages.

## Licence

[MIT](LICENSE) : faites-en ce que vous voulez. Kipékoi utilise [Preact](https://preactjs.com) (MIT),
[pdf.js](https://mozilla.github.io/pdf.js/) (Apache 2.0) et deux émojis de
[Noto Emoji](https://github.com/googlefonts/noto-emoji) ([OFL 1.1](src/icon-LICENSE)). L'accès à
Tricount doit beaucoup à [tricount-api](https://github.com/elrandar/tricount-api).
