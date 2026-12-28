/** What users must know. To change along with what the extension sends or keeps. */
export function PrivacyPage() {
  return (
    <>
      <h1>Confidentialité et mentions</h1>
      <section>
        <h2>Aucune donnée collectée</h2>
        <p>
          L'auteur de l'extension ne reçoit rien : ni données, ni statistiques. Il n'y a pas de
          serveur intermédiaire. Les « informations financières et de paiement » signalées par
          Firefox sont les dépenses que vous publiez, envoyées directement à Tricount.
        </p>
      </section>
      <section>
        <h2>Ce qui est envoyé à Tricount</h2>
        <p>L'extension envoie des données à Tricount, et seulement pour les actions suivantes :</p>
        <ul class="bullets">
          <li>
            Quand vous publiez une dépense : son titre, sa date, sa catégorie, son montant, qui a
            payé, la part de chacun, et l'image du ticket où les articles non partagés sont masqués.
            Tout vous est montré avant, et les participants du Tricount le verront.
          </li>
          <li>
            Pour connecter le Tricount, publier vos dépenses et vérifier ensuite leur état : son
            lien de partage, et un identifiant créé au hasard pour ce navigateur.
          </li>
        </ul>
        <p>
          Tricount traite ces données selon ses propres règles. Pour retirer une dépense,
          supprimez-la dans Tricount.
        </p>
      </section>
      <section>
        <h2>Ce qui est demandé à Intermarché</h2>
        <p>
          Le détail et le PDF d'un ticket, quand vous l'ouvrez, avec la session de votre navigateur.
          L'extension lit aussi la liste des tickets que le site affiche, pour y placer ses boutons.
          Elle ne connaît pas votre mot de passe.
        </p>
      </section>
      <section>
        <h2>Ce qui reste dans ce navigateur</h2>
        <p>
          Les tickets ouverts, vos choix, les produits et le lien du Tricount. Désinstaller
          l'extension les efface, sauf les fichiers que vous avez enregistrés.
        </p>
      </section>
      <section>
        <h2>Mentions</h2>
        <p>
          Cette extension n'a aucun lien avec Intermarché ni Tricount. Elle peut cesser de
          fonctionner, ou être retirée, à tout moment.
        </p>
        <p>
          Elle est gratuite, libre (<a href="licenses/kipekoi.txt">licence MIT</a>) et fournie sans
          garantie. Vérifiez chaque dépense avant de la publier. Intermarché et Tricount sont des
          marques de leurs propriétaires, citées seulement pour dire à quoi sert l'extension.
        </p>
        <p>
          Elle utilise <a href="licenses/preact.txt">Preact</a> (licence MIT) et{" "}
          <a href="licenses/pdfjs.txt">pdf.js</a> (licence Apache 2.0). L'icône assemble deux émojis
          de <a href="licenses/icon.txt">Noto Emoji</a>, de Google (licence OFL 1.1).
        </p>
        <p>
          Un problème, une question ou une demande de retrait ?{" "}
          <a href="https://github.com/PaulFarault/kipekoi/issues">Écrivez sur GitHub</a>, sans y
          mettre le lien de votre Tricount ni vos tickets : tout y est public.
        </p>
      </section>
    </>
  );
}
