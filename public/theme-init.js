// Applies the saved light/dark theme before first paint (extension pages forbid inline scripts).
(function () {
  try {
    var t = localStorage.getItem("everyscreen-theme") || "light";
    var d = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    var e = document.documentElement;
    e.classList.remove("light", "dark");
    e.classList.add(d ? "dark" : "light");
    e.style.colorScheme = d ? "dark" : "light";
  } catch (_) {}
})();
