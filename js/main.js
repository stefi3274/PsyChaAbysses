/* Menu mobile */
(function () {
  const b = document.getElementById("burger");
  const m = document.getElementById("menu");
  if (b && m) {
    b.addEventListener("click", function () {
      m.classList.toggle("open");
      b.textContent = m.classList.contains("open") ? "✕" : "☰";
    });
    m.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        m.classList.remove("open");
        b.textContent = "☰";
      });
    });
  }
})();
