// Runs before the page paints: lets the CSS hide what main.js will animate in.
// If main.js or Motion never loads, the content shows anyway after 2.5s.
document.documentElement.classList.add("js");
setTimeout(() => {
  if (!window.__esReady) document.documentElement.classList.remove("js");
}, 2500);
