/* ============================================================
   L'atelier - ecriture, gestion, mots recus, reglages
   ============================================================ */
(function () {
  const $ = (id) => document.getElementById(id);
  const show = (el, m, t) => { if (el) { el.textContent = m; el.className = "msg on " + (t || ""); } };
  const BUCKET = "Images";
  let editId = null;

  if (!PRET) { const s = $("setup"); if (s) s.style.display = "block"; return; }

  /* ---------- ONGLETS (independant de la session) ---------- */
  document.querySelectorAll(".onglet").forEach(function (tab) {
    tab.addEventListener("click", function () {
      const t = tab.getAttribute("data-tab");
      document.querySelectorAll(".onglet").forEach(function (x) { x.classList.toggle("on", x === tab); });
      ["ecrire", "textes", "mots", "reglages"].forEach(function (k) {
        const el = $("tab-" + k);
        if (el) el.style.display = (t === k) ? "block" : "none";
      });
    });
  });

  /* ---------- CONNEXION ---------- */
  async function refresh() {
    const { data: { session } } = await DB.auth.getSession();
    $("vueConnexion").style.display = session ? "none" : "block";
    $("panneau").style.display = session ? "block" : "none";
    if (session) {
      chargerTextes();
      chargerMots();
      chargerReglages();
    }
  }

  $("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const m = $("loginMsg");
    show(m, "Connexion…", "");
    const { error } = await DB.auth.signInWithPassword({
      email: $("lEmail").value.trim(),
      password: $("lPass").value
    });
    if (error) { show(m, "Email ou mot de passe incorrect.", "err"); return; }
    show(m, "", "");
    refresh();
  });

  $("sortir").addEventListener("click", async function () {
    await DB.auth.signOut();
    refresh();
  });

  async function monEntreprise() {
    const { data: prof } = await DB.from("profils").select("entreprise_id").maybeSingle();
    if (!prof) return null;
    const { data: ent } = await DB.from("entreprises").select("id, slug").eq("id", prof.entreprise_id).maybeSingle();
    return ent || null;
  }

  /* ============================================================
     L'EDITEUR RICHE
     ============================================================ */
  const zone = $("zone");
  const barre = $("barre");
  let sauvegarde = null;

  // Memoriser la selection tant qu'on est dans la zone
  function memoriser() {
    const sel = document.getSelection();
    if (!sel.rangeCount) return;
    const n = sel.anchorNode;
    if (n && (zone === n || zone.contains(n))) {
      sauvegarde = sel.getRangeAt(0).cloneRange();
    }
  }
  zone.addEventListener("keyup", memoriser);
  zone.addEventListener("mouseup", memoriser);
  zone.addEventListener("focus", memoriser);

  function selectionValide() {
    const sel = document.getSelection();
    if (!sel.rangeCount) return false;
    const n = sel.anchorNode;
    return n && (zone === n || zone.contains(n));
  }

  function restaurer() {
    // Si une selection dans la zone est deja active, on la garde
    if (selectionValide()) return;
    if (!sauvegarde) { zone.focus(); return; }
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(sauvegarde);
  }

  function cmd(command, val) {
    // Si la zone n'a pas le focus, le lui rendre PUIS restaurer la selection sauvee
    if (document.activeElement !== zone) {
      zone.focus();
      restaurerForce();
    }
    if (command === "formatBlock" && val && val.charAt(0) !== "<") val = "<" + val + ">";
    document.execCommand(command, false, val || null);
    memoriser();
    setTimeout(majBoutons, 0);
  }

  function restaurerForce() {
    if (!sauvegarde) return;
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(sauvegarde);
  }

  barre.querySelectorAll("button[data-cmd]").forEach(function (b) {
    // preventDefault sur mousedown : empeche le bouton de prendre le focus,
    // donc la zone reste l'element actif et execCommand s'y applique.
    b.addEventListener("mousedown", function (e) { e.preventDefault(); });
    b.addEventListener("click", function () {
      const c = b.getAttribute("data-cmd");
      const v = b.getAttribute("data-val");
      if (c === "formatBlock") {
        cmd("formatBlock", isBlock(v) ? "<p>" : "<" + v + ">");
      } else {
        cmd(c, v);
      }
    });
  });

  function isBlock(tag) {
    let n = document.getSelection().anchorNode;
    while (n && n !== zone) {
      if (n.nodeType === 1 && n.tagName.toLowerCase() === tag) return true;
      n = n.parentNode;
    }
    return false;
  }

  function majBoutons() {
    barre.querySelectorAll("button[data-cmd]").forEach(function (b) {
      const c = b.getAttribute("data-cmd");
      const v = b.getAttribute("data-val");
      let actif = false;
      try {
        if (c === "bold" || c === "italic" || c === "insertUnorderedList") actif = document.queryCommandState(c);
        else if (c === "formatBlock" && v) actif = isBlock(v);
      } catch (e) {}
      b.classList.toggle("on", actif);
    });
  }
  zone.addEventListener("keyup", majBoutons);
  zone.addEventListener("mouseup", majBoutons);

  // Raccourcis clavier
  zone.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey) {
      if (e.key === "b") { e.preventDefault(); cmd("bold"); }
      if (e.key === "i") { e.preventDefault(); cmd("italic"); }
    }
  });

  // Coller en texte brut (evite le HTML sale venu de Word)
  zone.addEventListener("paste", function (e) {
    e.preventDefault();
    const txt = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, txt);
  });

  // Inserer une image DANS le texte
  $("btnImg").addEventListener("click", function () { $("imgInline").click(); });
  $("imgInline").addEventListener("change", async function () {
    const file = this.files[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { show($("texteMsg"), "Image trop lourde (max 4 Mo).", "err"); return; }
    show($("texteMsg"), "Envoi de l'image…", "");
    const ent = await monEntreprise();
    if (!ent) return;
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const chemin = ent.slug + "/inline/" + Date.now() + "." + ext;
    const up = await DB.storage.from(BUCKET).upload(chemin, file);
    if (up.error) { show($("texteMsg"), "Échec de l'image.", "err"); return; }
    const { data: pub } = DB.storage.from(BUCKET).getPublicUrl(chemin);
    zone.focus();
    document.execCommand("insertHTML", false, '<img src="' + pub.publicUrl + '" alt="">');
    show($("texteMsg"), "", "");
    this.value = "";
  });

  /* ---------- PHOTO DE COUVERTURE ---------- */
  let photoFile = null;
  $("tPhoto").addEventListener("change", function () {
    photoFile = this.files[0] || null;
    const ap = $("apercuPhoto");
    if (photoFile) {
      const url = URL.createObjectURL(photoFile);
      ap.innerHTML = '<img src="' + url + '" alt="">';
    } else {
      ap.innerHTML = '<span class="vide-txt">Aucune photo</span>';
    }
  });

  /* ---------- PUBLIER / MODIFIER ---------- */
  $("texteForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const m = $("texteMsg");
    const btn = $("tSubmit");
    const titre = $("tTitre").value.trim();
    if (!titre) { show(m, "Le titre manque.", "err"); return; }
    const contenu = zone.innerHTML.trim();
    if (!contenu || contenu === "<br>") { show(m, "Le texte est vide.", "err"); return; }

    btn.disabled = true;
    show(m, "Enregistrement…", "");

    const ent = await monEntreprise();
    if (!ent) { show(m, "Entreprise introuvable.", "err"); btn.disabled = false; return; }

    const champs = {
      entreprise_id: ent.id,
      titre: titre,
      categorie: $("tCat").value,
      extrait: $("tExtrait").value.trim() || null,
      contenu: contenu,
      publie: $("tPublie").checked
    };

    // Photo de couverture (optionnelle)
    if (photoFile) {
      if (photoFile.size > 4 * 1024 * 1024) { show(m, "Photo trop lourde (max 4 Mo).", "err"); btn.disabled = false; return; }
      const ext = (photoFile.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const chemin = ent.slug + "/couv/" + Date.now() + "." + ext;
      const up = await DB.storage.from(BUCKET).upload(chemin, photoFile);
      if (up.error) { show(m, "Échec de la photo.", "err"); btn.disabled = false; return; }
      const { data: pub } = DB.storage.from(BUCKET).getPublicUrl(chemin);
      champs.image_url = pub.publicUrl;
      champs.image_chemin = chemin;
    }

    const res = editId
      ? await DB.from("articles").update(champs).eq("id", editId)
      : await DB.from("articles").insert(champs);

    if (res.error) { show(m, "Erreur : " + res.error.message, "err"); btn.disabled = false; return; }

    show(m, editId ? "Texte modifié." : "Texte publié.", "ok");
    btn.disabled = false;
    reinit();
    chargerTextes();
  });

  $("tAnnuler").addEventListener("click", reinit);

  function reinit() {
    editId = null;
    photoFile = null;
    $("texteForm").reset();
    zone.innerHTML = "";
    $("apercuPhoto").innerHTML = '<span class="vide-txt">Aucune photo</span>';
    $("formTitre").textContent = "Nouveau texte";
    $("tSubmit").textContent = "Publier";
    $("tAnnuler").style.display = "none";
    $("tPublie").checked = true;
    show($("texteMsg"), "", "");
  }

  /* ---------- MES TEXTES ---------- */
  async function chargerTextes() {
    const liste = $("tListe"), cmp = $("tCompte");
    const { data, error } = await DB.from("articles").select("*").order("created_at", { ascending: false });
    if (error) { cmp.textContent = "Erreur."; return; }
    cmp.textContent = data.length === 0 ? "Aucun texte." : data.length + " texte" + (data.length > 1 ? "s" : "");
    if (data.length === 0) { liste.innerHTML = "<p style='color:var(--plomb);font-style:italic'>Rien encore.</p>"; return; }

    liste.innerHTML = data.map(function (a) {
      const d = new Date(a.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
      const vig = a.image_url
        ? '<img class="vig" src="' + esc(a.image_url) + '" alt="">'
        : '<div class="vig-vide">✦</div>';
      return '<div class="ligne">' + vig
        + '<div class="info"><b>' + esc(a.titre) + '</b>'
        + '<span class="meta">' + esc(a.categorie || "") + ' · ' + d + (a.publie ? "" : " · brouillon") + '</span></div>'
        + '<div class="act"><button data-edit="' + a.id + '">Modifier</button>'
        + '<button data-del="' + a.id + '">Supprimer</button></div></div>';
    }).join("");

    liste.querySelectorAll("[data-edit]").forEach(function (b) {
      b.onclick = function () { editer(data.find(function (x) { return x.id === b.getAttribute("data-edit"); })); };
    });
    liste.querySelectorAll("[data-del]").forEach(function (b) {
      b.onclick = function () { supprimer(b.getAttribute("data-del")); };
    });
  }

  function editer(a) {
    if (!a) return;
    editId = a.id;
    photoFile = null;
    $("tTitre").value = a.titre || "";
    $("tCat").value = a.categorie || "Poésie";
    $("tExtrait").value = a.extrait || "";
    zone.innerHTML = a.contenu || "";
    $("tPublie").checked = a.publie !== false;
    $("apercuPhoto").innerHTML = a.image_url
      ? '<img src="' + esc(a.image_url) + '" alt="">'
      : '<span class="vide-txt">Aucune photo</span>';
    $("formTitre").textContent = "Modifier le texte";
    $("tSubmit").textContent = "Enregistrer";
    $("tAnnuler").style.display = "inline-flex";
    document.querySelector('.onglet[data-tab="ecrire"]').click();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function supprimer(id) {
    if (!confirm("Supprimer ce texte ? C'est définitif.")) return;
    const { data: a } = await DB.from("articles").select("image_chemin").eq("id", id).maybeSingle();
    if (a && a.image_chemin) await DB.storage.from(BUCKET).remove([a.image_chemin]);
    const { error } = await DB.from("articles").delete().eq("id", id);
    if (error) alert("Erreur : " + error.message);
    else { if (editId === id) reinit(); chargerTextes(); }
  }

  /* ---------- LES MOTS RECUS ---------- */
  async function chargerMots() {
    const liste = $("mListe"), cmp = $("mCompte");
    const { data, error } = await DB.from("enregistrements").select("*")
      .eq("type", "mot").order("created_at", { ascending: false });
    if (error) { cmp.textContent = "Erreur."; return; }
    cmp.textContent = data.length === 0 ? "Aucun mot." : data.length + " mot" + (data.length > 1 ? "s" : "");
    if (data.length === 0) { liste.innerHTML = "<p style='color:var(--plomb);font-style:italic'>Personne n'a encore écrit.</p>"; return; }

    liste.innerHTML = data.map(function (r) {
      const d = r.donnees || {};
      const quand = new Date(r.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
      return '<div class="recu"><div class="recu-tete"><b>' + esc(d.nom || "—") + '</b>'
        + '<span class="quand">' + quand + '</span></div>'
        + '<p>' + esc(d.mot || "") + '</p>'
        + '<span class="de">→ ' + esc(d.contact || "") + '</span></div>';
    }).join("");
  }

  /* ---------- REGLAGES ---------- */
  async function chargerReglages() {
    const ent = await monEntreprise();
    if (!ent) return;
    const { data } = await DB.from("reglages").select("email, telephone").eq("entreprise_id", ent.id).maybeSingle();
    if (data) {
      $("rEmail").value = data.email || "";
      $("rTel").value = data.telephone || "";
    }
  }

  $("regForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const m = $("regMsg");
    show(m, "Enregistrement…", "");
    const ent = await monEntreprise();
    if (!ent) { show(m, "Erreur.", "err"); return; }
    const { error } = await DB.from("reglages").upsert({
      entreprise_id: ent.id,
      email: $("rEmail").value.trim() || null,
      telephone: $("rTel").value.trim() || null,
      updated_at: new Date().toISOString()
    }, { onConflict: "entreprise_id" });
    if (error) { show(m, "Erreur : " + error.message, "err"); return; }
    show(m, "Enregistré.", "ok");
  });

  refresh();
})();
