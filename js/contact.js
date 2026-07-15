/* ============================================================
   Contact - enregistre un "mot recu" + charge les coordonnees
   ============================================================ */
(function () {
  // Charger les coordonnees personnalisees (si Stevenson les a changees)
  (async function () {
    if (!DB) return;
    const ent = await entrepriseId();
    if (!ent) return;
    const { data } = await DB.from("reglages").select("email, telephone").eq("entreprise_id", ent).maybeSingle();
    if (!data) return;
    if (data.email) {
      const e = document.getElementById("cEmail");
      if (e) { e.textContent = data.email; e.href = "mailto:" + data.email; }
    }
    if (data.telephone) {
      const t = document.getElementById("cTel");
      if (t) { t.textContent = data.telephone; t.href = "tel:" + data.telephone.replace(/\s/g, ""); }
    }
  })();

  const form = document.getElementById("motForm");
  if (!form) return;
  const msg = document.getElementById("motMsg");
  const show = (m, t) => { if (msg) { msg.textContent = m; msg.className = "msg on " + t; } };

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    const nom = form.nom.value.trim();
    const contact = form.contact.value.trim();
    const mot = form.mot.value.trim();
    if (!nom || !contact || !mot) { show("Il manque quelque chose.", "err"); return; }
    if (!DB) { show("Envoi indisponible pour le moment.", "err"); return; }

    btn.disabled = true;
    show("Envoi…", "");

    const ent = await entrepriseId();
    if (!ent) { show("Une erreur est survenue.", "err"); btn.disabled = false; return; }

    const { error } = await DB.from("enregistrements").insert({
      entreprise_id: ent,
      type: "mot",
      donnees: { nom: nom, contact: contact, mot: mot }
    });

    if (error) { show("Une erreur est survenue. Réessayez.", "err"); btn.disabled = false; return; }
    show("C'est envoyé. Merci.", "ok");
    form.reset();
    btn.disabled = false;
  });
})();
