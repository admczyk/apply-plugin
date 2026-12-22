"use strict";
// Shared by the content script and injected by the background script into other tabs.
function toast(msg, withStars = true) {
  if (!document.body) return;
  const box = document.createElement("div");
  box.textContent = msg;
  box.style.cssText = "position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:2147483647;" +
    "background:#1d2226;color:#fff;padding:10px 22px;border-radius:999px;font:600 15px system-ui,sans-serif;" +
    "box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:none";
  document.body.appendChild(box);
  box.animate([{ opacity: 0, transform: "translate(-50%,-10px)" }, { opacity: 1, transform: "translate(-50%,0)" }],
    { duration: 180, fill: "forwards" });

  if (withStars) {
    const symbols = ["⭐", "✨", "🌟"];
    const rect = box.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const star = document.createElement("span");
      star.textContent = symbols[i % symbols.length];
      const x = rect.left + (rect.width * (i + 0.5)) / 8;
      star.style.cssText = `position:fixed;left:${x}px;top:${rect.top + rect.height / 2}px;font-size:${14 + (i % 3) * 4}px;` +
        "z-index:2147483647;pointer-events:none";
      document.body.appendChild(star);
      const dx = (Math.random() - 0.5) * 120;
      const anim = star.animate(
        [{ transform: "translate(0,0) scale(.6)", opacity: 1 },
         { transform: `translate(${dx}px,-${70 + Math.random() * 60}px) scale(1.2) rotate(${dx}deg)`, opacity: 0 }],
        { duration: 1100 + Math.random() * 500, delay: i * 60, easing: "ease-out", fill: "both" });
      anim.onfinish = () => star.remove();
    }
  }
  setTimeout(() => {
    box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" }).onfinish = () => box.remove();
  }, 2000);
}
