/* ============================================================
   Lecture d'un texte + controle de taille pour le lecteur
   ============================================================ */
(function () {
  const params = new URLSearchParams(location.search);
  const id = params.get("t");
  const chargement = document.getElementById("chargement");
  const article = document.getElementById("article");
  const introuvable = document.getElementById("introuvable");

  // Controle de la taille de lecture
  const tailles = document.getElementById("tailles");
  const corps = document.getElementById("lCorps");
  if (tailles) {
    tailles.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        tailles.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
        corps.classList.remove("t-petit", "t-grand", "t-immense");
        const t = b.getAttribute("data-t");
        if (t) corps.classList.add(t);
      });
    });
  }

  async function charger() {
    if (!id || !DB) { echouer(); return; }
    const ent = await entrepriseId();
    if (!ent) { echouer(); return; }

    const { data, error } = await DB.from("articles")
      .select("*").eq("id", id).eq("entreprise_id", ent).eq("publie", true).maybeSingle();

    if (error || !data) { echouer(); return; }
    afficher(data);
  }

  function afficher(t) {
    document.title = t.titre + " — PsyChanAbysses";
    const cat = document.getElementById("lCat");
    cat.textContent = t.categorie || "";
    cat.setAttribute("data-cat", t.categorie || "");
    document.getElementById("lTitre").textContent = t.titre;
    document.getElementById("lDate").textContent = dateFr(t.created_at);

    if (t.image_url) {
      const ph = document.getElementById("lPhoto");
      ph.src = t.image_url;
      ph.style.display = "block";
    }

    // Le contenu est du HTML (venu de l'editeur riche)
    document.getElementById("lCorps").innerHTML = t.contenu || ("<p>" + esc(t.extrait || "") + "</p>");

    if (chargement) chargement.style.display = "none";
    article.style.display = "block";
  }

  function echouer() {
    if (chargement) chargement.style.display = "none";
    if (introuvable) introuvable.style.display = "block";
  }

  charger();
})();
