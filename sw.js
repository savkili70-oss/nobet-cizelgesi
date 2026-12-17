/* Nöbet Çizelgesi · sw.js (service worker)
   Uygulama dosyalarını cihazda saklar; internet yokken de uygulama açılır ve son görülen çizelge
   (Firestore'un kendi çevrimdışı önbelleğinden) gösterilir.
   Strateji: önce ağ, ağ yoksa önbellek. Böylece yeni sürüm yayınlandığında bir sonraki açılışta hemen gelir.
   Önbelleği tamamen yenilemek için SURUM'ü değiştirin. */
const SURUM = "nobet-v14";
const FB_SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
const KABUK = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "css/uygulama.css",
  "js/ayar.js",
  "js/00-firebase.js",
  "js/01-temel.js",
  "js/02-cizelge.js",
  "js/03-planlayici.js",
  "js/04-izin-bakiyesi.js",
  "js/05-bos-gun-talepleri.js",
  "js/06-degisim-talepleri.js",
  "js/07-giris.js",
  "js/08-kullanicilar.js",
  "js/11-toplu-kurulum.js",
  "js/09-sayfa.js",
  "js/12-uygulama.js",
  "js/10-baslat.js",
  "js/pwa.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon-32.png",
  "js/13-excel-aktar.js",
  "js/14-nobet-motoru.js",
  "js/15-yillik-liste.js",
  "css/petrol.css",
  "css/excel-aktar.css",
  "kilavuz.html",
  "icons/icon-maskable-512.png",
  FB_SDK + "firebase-app-compat.js",
  FB_SDK + "firebase-auth-compat.js",
  FB_SDK + "firebase-firestore-compat.js",
  FB_SDK + "firebase-functions-compat.js"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches
      .open(SURUM)
      .then(c => Promise.all(KABUK.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches
      .keys()
      .then(k => Promise.all(k.filter(x => x !== SURUM).map(x => caches.delete(x))))
      .then(() => self.clients.claim())
  );
});

const onbellekle = (istek, yanit) => {
  if (yanit && (yanit.ok || yanit.type === "opaque")) {
    const kopya = yanit.clone();
    caches.open(SURUM).then(c => c.put(istek, kopya));
  }
  return yanit;
};

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  /* Firebase'in kendi uç noktaları (giriş, veritabanı, işlevler) hiç ele alınmaz */
  if (u.pathname.startsWith("/__/auth/")) return;
  const ayniKaynak = u.origin === self.location.origin;
  const izinli =
    ayniKaynak ||
    r.url.startsWith(FB_SDK) ||
    u.hostname === "fonts.googleapis.com" ||
    u.hostname === "fonts.gstatic.com";
  if (!izinli) return;

  if (r.mode === "navigate") {
    e.respondWith(
      fetch(r)
        .then(y => onbellekle(r, y))
        .catch(() =>
          caches
            .match(r, { ignoreSearch: true })
            .then(y => y || caches.match(new URL("index.html", self.registration.scope).href))
            .then(y => y || caches.match(self.registration.scope))
        )
    );
    return;
  }
  /* kendi dosyalarımız sunucuya sorularak alınır: GitHub 10 dakika eski dosya kullandırıyor */
  e.respondWith(
    fetch(r, ayniKaynak ? { cache: "no-cache" } : undefined)
      .then(y => (y.ok || y.type === "opaque" ? onbellekle(r, y) : caches.match(r, { ignoreSearch: true }).then(c => c || y)))
      .catch(() => caches.match(r, { ignoreSearch: true }))
  );
});
