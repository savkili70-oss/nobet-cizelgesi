/* Nöbet Çizelgesi · pwa.js
   1. Service worker kaydı (uygulama cihaza kurulabilir ve çevrimdışı açılır).
   2. Kurulum yardımı: Android/Chrome/Edge'de "Uygulamayı yükle" düğmesi;
      iPhone/iPad'de Safari'nin "Paylaş → Ana Ekrana Ekle" yönergesi. Kapatılınca bir daha gösterilmez. */
(function () {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(e => console.warn("Service worker kaydedilemedi:", e));
    });
    /* yeni sürüm gelince giriş ekranındaki eski sayfa yenilenir (çalışan kişinin sayfasına dokunulmaz) */
    const eski = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (eski && typeof girisGerek === "function" && girisGerek() === "gir" && !S.telAdim) location.reload();
    });
  }

  const KAPALI = "nobet-kur-kapali";
  const kurulu = () => {
    try {
      return window.navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
    } catch (_) {
      return false;
    }
  };
  const kapatildi = () => {
    try {
      return localStorage.getItem(KAPALI) === "1";
    } catch (_) {
      return false;
    }
  };
  if (kurulu()) return;

  const stil = document.createElement("style");
  stil.textContent = `
  .pwa-ser{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:2147483000;margin:0 auto;max-width:520px;
    display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--surface,#fff);color:var(--ink,#13201f);
    box-shadow:0 8px 28px rgba(0,0,0,.22);border:1px solid var(--line,#d5dfdd);font:14px/1.4 "Atkinson Hyperlegible",system-ui,sans-serif}
  .pwa-ser img{width:36px;height:36px;border-radius:9px;flex:none}
  .pwa-ser p{margin:0;flex:1}
  .pwa-ser b{font-family:Archivo,system-ui,sans-serif}
  .pwa-ser button{font:inherit;border:0;border-radius:10px;padding:8px 12px;cursor:pointer}
  .pwa-ser .pwa-y{background:var(--accent,#1c5a62);color:var(--accent-ink,#fff);font-weight:700}
  .pwa-ser .pwa-x{background:transparent;color:inherit;opacity:.7;padding:6px 8px;font-size:18px;line-height:1}
  .pwa-pay{display:inline-block;vertical-align:-3px;width:16px;height:16px}`;
  document.head.appendChild(stil);

  function goster(html, yukle) {
    if (kapatildi() || document.querySelector(".pwa-ser")) return null;
    const el = document.createElement("div");
    el.className = "pwa-ser";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Uygulamayı yükle");
    el.innerHTML = `<img src="icons/icon-192.png" alt=""><p>${html}</p>${yukle ? '<button type="button" class="pwa-y">Yükle</button>' : ""}<button type="button" class="pwa-x" aria-label="Kapat">✕</button>`;
    el.querySelector(".pwa-x").onclick = () => {
      try {
        localStorage.setItem(KAPALI, "1");
      } catch (_) {}
      el.remove();
    };
    if (yukle) el.querySelector(".pwa-y").onclick = yukle;
    document.body.appendChild(el);
    return el;
  }

  /* Android, Windows, ChromeOS: tarayıcının kendi kurulum penceresi */
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    const el = goster("<b>Nöbet Çizelgesi</b>’ni telefonunuza uygulama olarak yükleyin.", async () => {
      el && el.remove();
      e.prompt();
      try {
        await e.userChoice;
      } catch (_) {}
    });
  });

  /* iPhone / iPad: Apple, web sitelerinin kurulum penceresi açmasına izin vermez; yönerge gösterilir */
  const ios =
    /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) {
    const PAY =
      '<svg class="pwa-pay" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
    const safari = /safari/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent);
    window.addEventListener("load", () =>
      setTimeout(
        () =>
          goster(
            safari
              ? `<b>Uygulama olarak yükleyin:</b> alttaki ${PAY} <b>Paylaş</b> düğmesine, sonra <b>Ana Ekrana Ekle</b>’ye dokunun.`
              : `<b>Uygulama olarak yükleyin:</b> ${PAY} <b>Paylaş</b> menüsünden <b>Ana Ekrana Ekle</b>’yi seçin (görünmüyorsa sayfayı Safari’de açın).`
          ),
        1500
      )
    );
  }
})();
