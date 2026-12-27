/* ==========================================================================
   RÉGLAGES DU SITE — le seul fichier à modifier pour la mise en service.
   Voir README, « Mise en service ».

   Tant qu'une valeur est vide, le site fonctionne en mode démonstration :
   rien n'est envoyé ni payé, et la page de confirmation l'indique.
   ========================================================================== */

window.REGLAGES = {

  /* Clé Web3Forms : reçue par e-mail après inscription sur web3forms.com
     avec l'adresse du moniteur. Les demandes de réservation arrivent
     dans cette boîte. Exemple : "1a2b3c4d-1234-5678-9abc-def012345678" */
  cleFormulaire: "",

  /* Liens de paiement Stripe des bons cadeaux : un par offre et par formule.
     Pour les liens « Collectif », régler la quantité minimum à 2 dans Stripe
     (le prix collectif est par personne, à partir de 2 personnes).
     Exemple : "https://buy.stripe.com/xxxxxxxx" */
  paiement: {
    bonBaptemeIndividuel: "",          // 110 €
    bonBaptemeCollectif: "",           // 75 € par personne
    bonCoursIndividuel: "",            // 110 €
    bonCoursCollectif: "",             // 80 € par personne
    bonN1AnmpIndividuel: "",           // 600 €
    bonN1AnmpCollectif: "",            // 450 € par personne
    bonOwdSsiIndividuel: "",           // 520 €
    bonOwdSsiCollectif: "",            // 370 € par personne
    bonApneeDecouverteIndividuel: "",  // 110 €
    bonApneeDecouverteCollectif: "",   // 80 € par personne
    bonApneeAisanceIndividuel: "",     // 110 €
    bonApneeAisanceCollectif: "",      // 80 € par personne
    bonApneePass5Individuel: "",       // 500 €
    bonApneePass5Collectif: ""         // 350 € par personne
  },

  /* Montant de l'acompte, en euros et par personne. Le modifier ici suffit :
     toutes les pages, le panier et l'e-mail reçu par Gaël suivent. */
  acompte: {
    seance: 30,      // baptême, cours, découverte, aisance, nitrox, vêtement sec
    formation: 100   // Niveau 1, Open Water Diver, pass 5 séances d'apnée
  }

  /* Acompte des séances : Gaël envoie le lien de paiement Stripe par e-mail,
     une fois le créneau vérifié. Le reste se règle sur place, le jour J
     (espèces, ou carte via l'application Stripe Dashboard). */
};
