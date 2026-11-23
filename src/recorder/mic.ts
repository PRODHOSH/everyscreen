// One-time microphone permission for EveryScreen recordings. The hidden recorder
// page can't show Chrome's permission prompt, so this small window asks instead.
const statusEl = document.getElementById("status")!;
document.getElementById("allow")!.addEventListener("click", async () => {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    statusEl.textContent = "Microphone allowed. You can close this window and turn the mic on again.";
    setTimeout(() => window.close(), 1200);
  } catch {
    statusEl.textContent = "Chrome blocked the microphone. Allow it from the icon in the address bar, then try again.";
  }
});

export {};
