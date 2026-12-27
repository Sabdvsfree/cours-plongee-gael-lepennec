/* ==========================================================================
   Site du moniteur de plongée — script
   1. Menu sur mobile
   2. Formulaire de réservation : envoi de la demande au moniteur (Web3Forms)
   3. Bons cadeaux : boutons de paiement (liens Stripe)
   4. Page de confirmation

   Les réglages (clé du formulaire, liens de paiement) sont dans js/config.js.
   ========================================================================== */

(function () {
  "use strict";

  var reglages = window.REGLAGES || { cleFormulaire: "", paiement: {} };
  var parametres = new URLSearchParams(window.location.search);

  /* 1. Menu sur mobile --------------------------------------------------- */

  var boutonMenu = document.querySelector(".menu-bouton");
  var menu = document.getElementById("menu");

  if (boutonMenu && menu) {
    boutonMenu.addEventListener("click", function () {
      var ouvert = menu.classList.toggle("est-ouvert");
      boutonMenu.setAttribute("aria-expanded", ouvert ? "true" : "false");
    });

    menu.addEventListener("click", function (evenement) {
      if (evenement.target.closest("a")) {
        menu.classList.remove("est-ouvert");
        boutonMenu.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* 2. Réservation -------------------------------------------------------
     Les boutons du site pointent vers reservation.html?offre=bapteme
     (ou cours, n1-anmp, apnee-decouverte…), avec si besoin &formule=collectif
     et &fosse=antony, et reservation.html?bon=1 pour quelqu'un qui a reçu
     un bon cadeau.

     Règles de Gaël :
     - 4 élèves au maximum, en plongée comme en apnée ;
     - le collectif se réserve à partir de 2 personnes (panier minimum) ;
     - le nitrox a lieu uniquement à Villeneuve-la-Garenne. */

  /* Tarifs par personne : [individuel, collectif]. null = sur devis */
  var TARIFS = {
    "bapteme": [110, 75],
    "cours": [110, 80],
    "n1-anmp": [600, 450],
    "owd-ssi": [520, 370],
    "nitrox-anmp": [160, 130],
    "nitrox-ssi": [170, 140],
    "vetement-sec-anmp": [150, 120],
    "vetement-sec-ssi": [160, 130],
    "apnee-decouverte": [110, 80],
    "apnee-aisance": [110, 80],
    "apnee-pass5": [500, 350],
    "sur-mesure": null
  };
  /* Offres à l'acompte « formation » ; les autres sont à l'acompte « séance » */
  var ACOMPTE_FORMATION = ["n1-anmp", "owd-ssi", "apnee-pass5"];
  var acomptes = reglages.acompte || {};
  var MAX_ELEVES = 4;
  var NOMS_FOSSES = {
    villeneuve: "Villeneuve-la-Garenne",
    antony: "Antony",
    autre: "Autre lieu (mer, lac ou autre fosse)"
  };

  /* Anciennes adresses des boutons, toujours acceptées */
  var ALIAS = {
    "collectif": ["cours", "collectif"],
    "individuel": ["cours", "individuel"],
    "autre": ["sur-mesure", null],
    "apnee-collectif": ["apnee-aisance", "collectif"],
    "apnee-individuel": ["apnee-aisance", "individuel"]
  };

  function euros(montant) {
    return montant.toLocaleString("fr-FR") + "\u00a0€";
  }

  /* Montants de l'acompte affichés dans les textes : ceux de js/config.js */
  document.querySelectorAll("[data-acompte]").forEach(function (element) {
    var montant = acomptes[element.dataset.acompte];
    if (montant) {
      element.textContent = euros(montant);
    }
  });

  var formulaire = document.getElementById("formulaire-demande");

  if (formulaire) {
    var champs = formulaire.elements;
    var zoneErreurs = document.getElementById("erreurs");
    var blocCode = document.getElementById("champ-code");
    var boutonEnvoi = formulaire.querySelector('button[type="submit"]');
    var blocFormule = document.getElementById("champ-formule");
    var choixAntony = document.getElementById("choix-antony");
    var choixAutre = document.getElementById("choix-autre");
    var alerteNitrox = document.getElementById("alerte-nitrox");
    var aidePersonnes = document.getElementById("aide-personnes");
    var panierDetail = document.getElementById("panier-detail");
    var panierTotal = document.getElementById("panier-total");
    var panierPaiement = document.getElementById("panier-paiement");

    function cocher(nom, valeur) {
      var bouton = formulaire.querySelector('input[name="' + nom + '"][value="' + valeur + '"]');
      if (bouton && !bouton.disabled) {
        bouton.checked = true;
      }
    }

    function valeurCochee(nom) {
      var bouton = formulaire.querySelector('input[name="' + nom + '"]:checked');
      return bouton ? bouton.value : "";
    }

    /* Total, acompte et reste d'une demande. null = sur devis */
    function calculer(offre, formule, personnes) {
      var tarif = TARIFS[offre];
      if (!tarif) {
        return null;
      }
      var nombre = formule === "collectif" ? personnes : 1;
      var total = (formule === "collectif" ? tarif[1] : tarif[0]) * nombre;
      var acompte = (ACOMPTE_FORMATION.indexOf(offre) !== -1 ? acomptes.formation : acomptes.seance) * nombre;
      return { total: total, acompte: acompte, reste: total - acompte };
    }

    /* Préremplissage depuis l'adresse de la page */
    var offreDemandee = parametres.get("offre");
    var formuleDemandee = parametres.get("formule");
    if (offreDemandee && ALIAS[offreDemandee]) {
      formuleDemandee = formuleDemandee || ALIAS[offreDemandee][1];
      offreDemandee = ALIAS[offreDemandee][0];
    }
    if (offreDemandee && champs.offre.querySelector('option[value="' + offreDemandee + '"]')) {
      champs.offre.value = offreDemandee;
    }
    if (formuleDemandee) {
      cocher("formule", formuleDemandee);
      if (formuleDemandee === "collectif") {
        champs.personnes.value = "2";
      }
    }

    /* Met le formulaire en accord avec l'activité et la formule choisies */
    function mettreAJour() {
      var offre = champs.offre.value;
      var surMesure = offre === "sur-mesure";
      var nitrox = offre.indexOf("nitrox") === 0;

      /* Formule : sans objet pour le sur mesure */
      blocFormule.hidden = surMesure;

      /* Fosse : le nitrox est bloqué à Villeneuve-la-Garenne */
      var radioAntony = choixAntony.querySelector("input");
      radioAntony.disabled = nitrox;
      alerteNitrox.hidden = !nitrox;
      if (nitrox && radioAntony.checked) {
        cocher("fosse", "villeneuve");
      }
      choixAutre.hidden = !surMesure;
      if (!surMesure && valeurCochee("fosse") === "autre") {
        cocher("fosse", "villeneuve");
      }

      /* Nombre de personnes selon la formule */
      var formule = valeurCochee("formule");
      var personnes = parseInt(champs.personnes.value, 10) || 1;
      if (surMesure) {
        champs.personnes.min = "1";
        champs.personnes.removeAttribute("max");
        champs.personnes.readOnly = false;
        aidePersonnes.textContent = "Groupe : indiquez le nombre de participants.";
      } else if (formule === "collectif") {
        champs.personnes.min = "2";
        champs.personnes.max = String(MAX_ELEVES);
        champs.personnes.readOnly = false;
        if (personnes < 2) {
          champs.personnes.value = "2";
        } else if (personnes > MAX_ELEVES) {
          champs.personnes.value = String(MAX_ELEVES);
        }
        aidePersonnes.textContent = "De 2 à " + MAX_ELEVES + " personnes.";
      } else {
        champs.personnes.min = "1";
        champs.personnes.max = "1";
        champs.personnes.value = "1";
        champs.personnes.readOnly = true;
        aidePersonnes.textContent = "1 personne en individuel. À plusieurs ? Choisissez le collectif.";
      }

      /* Panier */
      var tarif = TARIFS[offre];
      personnes = parseInt(champs.personnes.value, 10) || 1;
      var prix = calculer(offre, formule, personnes);
      panierPaiement.textContent = !prix ? "Acompte précisé dans le devis, le reste sur place."
        : champs.a_un_bon.checked ? "Rien à payer."
        : "Acompte en ligne : " + euros(prix.acompte) + ". Reste sur place, le jour J : " + euros(prix.reste) + ".";
      if (!tarif) {
        panierDetail.textContent = "Sur mesure";
        panierTotal.textContent = "Sur devis";
      } else if (champs.a_un_bon.checked) {
        panierDetail.textContent = formule === "collectif" ? "Collectif, " + personnes + " personnes" : "Individuel";
        panierTotal.textContent = "Réglé par bon cadeau";
      } else if (formule === "collectif") {
        panierDetail.textContent = "Collectif : " + euros(tarif[1]) + " × " + personnes + " personnes";
        panierTotal.textContent = "Total : " + euros(tarif[1] * personnes);
      } else {
        panierDetail.textContent = "Individuel";
        panierTotal.textContent = "Total : " + euros(tarif[0]);
      }
    }

    var fossePreferee = parametres.get("fosse");
    if (fossePreferee) {
      cocher("fosse", fossePreferee);
    }

    champs.offre.addEventListener("change", mettreAJour);
    champs.personnes.addEventListener("change", mettreAJour);
    formulaire.querySelectorAll('input[name="formule"], input[name="fosse"]').forEach(function (bouton) {
      bouton.addEventListener("change", mettreAJour);
    });

    /* Bon cadeau : le champ du code n'apparaît que si la case est cochée */
    function afficherCode() {
      blocCode.hidden = !champs.a_un_bon.checked;
      mettreAJour();
    }
    champs.a_un_bon.checked = parametres.get("bon") === "1";
    champs.a_un_bon.addEventListener("change", afficherCode);
    afficherCode();

    /* Pas de date dans le passé */
    var aujourdHui = new Date();
    champs.date.min =
      aujourdHui.getFullYear() + "-" +
      String(aujourdHui.getMonth() + 1).padStart(2, "0") + "-" +
      String(aujourdHui.getDate()).padStart(2, "0");

    function montrerErreur(texte) {
      zoneErreurs.textContent = texte;
      zoneErreurs.hidden = false;
      zoneErreurs.scrollIntoView({ block: "nearest" });
    }

    formulaire.addEventListener("submit", function (evenement) {
      evenement.preventDefault();

      var offre = champs.offre.value;
      var surMesure = offre === "sur-mesure";
      var formule = surMesure ? "" : valeurCochee("formule");
      var fosse = valeurCochee("fosse");
      var nom = champs.prenom.value.trim();
      var email = champs.email.value.trim();
      var personnes = parseInt(champs.personnes.value, 10);
      var code = champs.code_bon.value.trim().toUpperCase();
      var avecBon = champs.a_un_bon.checked;
      var erreurs = [];

      if (!nom) {
        erreurs.push("Indiquez votre prénom et votre nom.");
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        erreurs.push("Indiquez une adresse e-mail valide : la confirmation y sera envoyée.");
      }
      if (!personnes || personnes < 1) {
        erreurs.push("Indiquez le nombre de personnes.");
      }
      if (formule === "collectif" && personnes < 2) {
        erreurs.push("Un cours collectif se réserve à partir de 2 personnes. Seul, choisissez la formule individuelle.");
      }
      if (formule === "collectif" && personnes > MAX_ELEVES) {
        erreurs.push(MAX_ELEVES + " élèves au maximum par cours, pour que chacun soit suivi. Pour un groupe plus grand, choisissez « Sur mesure ».");
      }
      if (formule === "individuel" && personnes > 1) {
        erreurs.push("Le cours individuel est pour 1 personne. À plusieurs, choisissez le collectif.");
      }
      if (offre.indexOf("nitrox") === 0 && fosse !== "villeneuve") {
        erreurs.push("La formation nitrox a lieu uniquement à la fosse de Villeneuve-la-Garenne.");
      }
      if (!fosse) {
        erreurs.push("Choisissez une fosse.");
      }
      if (champs.date.value && champs.date.value < champs.date.min) {
        erreurs.push("La date souhaitée est déjà passée.");
      }
      if (avecBon && !/^[A-Z0-9-]{4,20}$/.test(code)) {
        erreurs.push("Indiquez le code de votre bon cadeau, tel qu'il figure sur le bon.");
      }
      if (erreurs.length > 0) {
        montrerErreur(erreurs.join(" "));
        return;
      }
      zoneErreurs.hidden = true;

      var libelleOffre = champs.offre.options[champs.offre.selectedIndex].text;
      var libelleFormule = formule === "collectif" ? "Collectif" : formule === "individuel" ? "Individuel" : "Sur mesure";
      var libelleFosse = NOMS_FOSSES[fosse] || fosse;
      var dateLisible = champs.date.value ? champs.date.value.split("-").reverse().join("/") : "";
      var prix = calculer(offre, formule, personnes);
      function afficher(cle) {
        return !prix ? "sur devis" : avecBon ? "rien, bon cadeau" : euros(prix[cle]);
      }
      var montant = afficher("total");
      var acompte = afficher("acompte");
      var reste = afficher("reste");

      /* Ce que le moniteur lit dans son e-mail */
      var demande = {
        access_key: reglages.cleFormulaire,
        subject: "Nouvelle demande : " + libelleOffre + " (" + libelleFormule.toLowerCase() + ", " + libelleFosse + ") — " + nom + (avecBon ? " — BON CADEAU" : ""),
        from_name: "Site de réservation",
        "Activité": libelleOffre,
        "Formule": libelleFormule,
        "Fosse": libelleFosse,
        "Date souhaitée": dateLisible || "à convenir",
        "Nombre de personnes": String(personnes),
        "Prix total": montant,
        "Acompte à demander en ligne": acompte,
        "Reste à régler sur place": reste,
        name: nom,
        email: email,
        "Téléphone": champs.telephone.value.trim() || "non renseigné",
        "Bon cadeau": avecBon ? code : "non",
        "Précisions": champs.precisions.value.trim() || "aucune",
        botcheck: champs.botcheck.checked
      };

      var suite = new URLSearchParams({
        type: "reservation",
        nom: nom.split(" ")[0],
        offre: libelleOffre,
        formule: libelleFormule,
        fosse: libelleFosse,
        personnes: String(personnes),
        montant: montant,
        acompte: acompte,
        reste: reste
      });
      if (dateLisible) {
        suite.set("date", dateLisible);
      }
      if (avecBon) {
        suite.set("code", code);
      }

      /* Mode démonstration : aucune clé dans js/config.js */
      if (!reglages.cleFormulaire) {
        suite.set("demo", "1");
        window.location.href = "confirmation.html?" + suite.toString();
        return;
      }

      boutonEnvoi.disabled = true;
      boutonEnvoi.textContent = "Envoi en cours…";

      fetch(formulaire.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(demande)
      })
        .then(function (reponse) {
          return reponse.json();
        })
        .then(function (resultat) {
          if (!resultat.success) {
            throw new Error(resultat.message);
          }
          window.location.href = "confirmation.html?" + suite.toString();
        })
        .catch(function () {
          boutonEnvoi.disabled = false;
          boutonEnvoi.textContent = "Envoyer la demande";
          montrerErreur("La demande n'a pas pu être envoyée. Réessayez dans un instant, ou contactez Gaël au [TÉLÉPHONE].");
        });
    });
  }

  /* Questions : une adresse comme questions.html#anmp-ou-ssi ouvre la réponse */
  function ouvrirQuestion() {
    if (!window.location.hash) {
      return;
    }
    var cible = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    if (cible && cible.tagName === "DETAILS") {
      cible.open = true;
    }
  }
  ouvrirQuestion();
  window.addEventListener("hashchange", ouvrirQuestion);

  /* 3. Bons cadeaux ------------------------------------------------------
     Chaque bouton « Offrir » porte data-paiement="bonBaptemeIndividuel"
     (ou bonBaptemeCollectif, bonCoursIndividuel…). S'il a un lien Stripe
     dans js/config.js, il y mène ; sinon il reste en mode démonstration. */

  var paiementsManquants = 0;
  document.querySelectorAll("[data-paiement]").forEach(function (bouton) {
    var lien = (reglages.paiement || {})[bouton.dataset.paiement];
    if (lien) {
      bouton.href = lien;
    } else {
      paiementsManquants++;
    }
  });
  var avisDemoPaiement = document.getElementById("demo-paiement");
  if (avisDemoPaiement && paiementsManquants > 0) {
    avisDemoPaiement.hidden = false;
  }

  /* 4. Page de confirmation ---------------------------------------------- */

  var blocReservation = document.getElementById("bloc-reservation");
  var blocCadeau = document.getElementById("bloc-cadeau");

  if (blocReservation && blocCadeau) {
    var estCadeau = parametres.get("type") === "cadeau";
    blocReservation.hidden = estCadeau;
    blocCadeau.hidden = !estCadeau;
    document.getElementById("demo").hidden = parametres.get("demo") !== "1";

    var codeRecu = parametres.get("code");
    document.getElementById("recap-code").hidden = !codeRecu;
    document.getElementById("recap-acompte").hidden = Boolean(codeRecu);
    document.getElementById("recap-reste").hidden = Boolean(codeRecu);
    document.getElementById("suite-bon").hidden = !codeRecu;
    document.getElementById("suite-paiement").hidden = Boolean(codeRecu);

    document.querySelectorAll("[data-recap]").forEach(function (element) {
      var valeur = parametres.get(element.dataset.recap);
      if (valeur) {
        element.textContent = valeur;
      }
    });
  }
})();
