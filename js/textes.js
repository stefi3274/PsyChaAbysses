/* ============================================================
   La cour - liste des textes, filtree par encre
   ============================================================ */
(function () {
  const grille = document.getElementById("textes");
  const vide = document.getElementById("vide");
  if (!grille) return;

  let tous = [], filtre = "tous";

  async function charger() {
    if (!DB) { montrer([]); return; }
    const ent = await entrepriseId();
    if (!ent) { montrer([]); return; }
    const { data, error } = await DB.from("articles")
      .select("*").eq("entreprise_id", ent).eq("publie", true)
      .order("created_at", { ascending: false });
    tous = (error || !data) ? [] : data;
    rendre();
  }

  function rendre() {
    const liste = filtre === "tous" ? tous : tous.filter(function (t) { return t.categorie === filtre; });
    montrer(liste);
  }

  function montrer(liste) {
    if (liste.length === 0) {
      grille.innerHTML = "";
      if (vide) {
        vide.style.display = "block";
        const p = vide.querySelector("p");
        if (p) p.textContent = (tous.length === 0)
          ? "La cour est encore vide. Le premier texte viendra."
          : "Rien sous cette encre. Pas encore.";
      }
      return;
    }
    if (vide) vide.style.display = "none";

    grille.innerHTML = liste.map(function (t) {
      const d = new Date(t.created_at);
      const jour = d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
      const an = d.getFullYear();
      return '<article class="texte" data-cat="' + esc(t.categorie || "") + '" data-id="' + t.id + '">'
        + '<div class="t-marge"><span class="t-encre"></span>'
        + '<span class="t-date">' + jour + '<br>' + an + '</span></div>'
        + '<div class="t-corps">'
        + '<span class="t-cat">' + esc(t.categorie || "") + '</span>'
        + '<h2 class="t-titre">' + esc(t.titre) + '</h2>'
        + (t.extrait ? '<p class="t-extrait">' + esc(t.extrait) + '</p>' : "")
        + (t.image_url ? '<img class="t-photo" src="' + esc(t.image_url) + '" alt="" loading="lazy">' : "")
        + '<span class="t-lire">Lire <span>&rarr;</span></span>'
        + '</div></article>';
    }).join("");

    grille.querySelectorAll(".texte").forEach(function (el) {
      el.addEventListener("click", function () {
        location.href = "texte.html?t=" + el.getAttribute("data-id");
      });
    });
  }

  document.querySelectorAll(".encre-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".encre-btn").forEach(function (x) { x.classList.toggle("on", x === b); });
      filtre = b.getAttribute("data-cat");
      rendre();
    });
  });

  charger();
})();
