/* Nöbet Çizelgesi · 00-firebase.js
   Firebase bağlantısı (claude.ai'deki window.claude katmanının yerine geçer):
     - Firestore : veritabanı. Sayfanın kullandığı arayüz (collection().onSnapshot, doc().set/update/delete) Firestore'un kendisidir.
     - Auth      : Google hesabı (Gmail) ya da telefon numarası (SMS kodu). Şifre yoktur. Hesap ilk girişte listedeki bir ada bağlanır:
                   baglanti/<hesap uid> = { kul, eposta | telefon, zaman } ve sahiplik/<kul> = { uid } (bir ad yalnız bir hesabındır).
     - Functions : (isteğe bağlı) yapay zekâ planlayıcı.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
const FB = (() => {
  const AYAR = Object.assign({ bolge: "europe-west1", yapayZeka: false, googleIstemci: "", telefon: false }, window.NOBET_AYAR || {});
  let app = null,
    auth = null,
    db = null,
    fn = null;
  try {
    if (window.firebase) {
      if (firebase.apps && firebase.apps.length) app = firebase.app();
      else if (window.NOBET_FIREBASE) app = firebase.initializeApp(window.NOBET_FIREBASE);
    }
  } catch (e) {
    console.error("Firebase başlatılamadı:", e);
  }
  if (app) {
    auth = firebase.auth();
    db = firebase.firestore();
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch (_) {}
    /* çevrimdışı önbellek: çizelge internet yokken de son hâliyle açılır; çıkışta silinir */
    try {
      db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    } catch (_) {}
    try {
      if (typeof app.functions === "function") fn = app.functions(AYAR.bolge);
    } catch (_) {}
  }

  function authHata(e) {
    const c = String((e && e.code) || "");
    if (/popup-closed|cancelled-popup|user-cancelled/.test(c)) return "Google penceresi kapandı. Yeniden deneyin.";
    if (/popup-blocked/.test(c)) return "Tarayıcı Google penceresini engelledi. Açılır pencerelere izin verip yeniden deneyin.";
    if (/too-many-requests/.test(c)) return "Çok fazla deneme yapıldı; birkaç dakika sonra yeniden deneyin.";
    if (/network/.test(c)) return "Giriş servisine ulaşılamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.";
    if (/unauthorized-domain/.test(c))
      return "Bu site adresi Firebase'de izinli değil (Authentication → Settings → Authorized domains).";
    if (/operation-not-allowed/.test(c)) return "Bu giriş yöntemi kapalı (Firebase Console → Authentication → Sign-in method; SMS için ayrıca SMS region policy).";
    if (/user-disabled/.test(c)) return "Bu hesap kapatılmış. Yöneticinize başvurun.";
    if (/invalid-phone-number|missing-phone-number/.test(c)) return "Telefon numarası geçersiz. 05 ile başlayan cep numaranızı yazın.";
    if (/invalid-verification-code|missing-verification-code/.test(c)) return "Kod yanlış. SMS'teki 6 haneli kodu yeniden yazın.";
    if (/code-expired|session-expired/.test(c)) return "Kodun süresi doldu. Yeni kod isteyin.";
    if (/captcha-check-failed|invalid-app-credential|missing-app-credential/.test(c)) return "Güvenlik doğrulaması tamamlanmadı. Sayfayı yenileyip yeniden deneyin.";
    if (/quota-exceeded/.test(c)) return "Bugünkü SMS sınırı doldu. Gmail ile girin ya da yarın yeniden deneyin.";
    if (/billing-not-enabled/.test(c)) return "SMS gönderimi henüz açılmamış. Gmail ile girin.";
    return "Giriş yapılamadı" + (c ? ` (${c})` : "") + ".";
  }

  /* Firebase'in açılır penceresiyle giriş */
  function googleGiris() {
    const g = new firebase.auth.GoogleAuthProvider();
    g.setCustomParameters({ prompt: "select_account" });
    return auth.signInWithPopup(g);
  }
  /* Google'ın kendi düğmesi (AYAR.googleIstemci doluysa). Yüklenemezse false döner, açılır pencere düğmesi kalır */
  let gis = null,
    gisHata = () => {};
  function googleDugme(kutu, hata) {
    if (!AYAR.googleIstemci) return Promise.resolve(false);
    gisHata = hata;
    gis =
      gis ||
      new Promise((ok, red) => {
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true;
        /* betik hiç gelmezse ya da eksik gelirse açılır pencere düğmesi görünür kalsın */
        setTimeout(() => red(new Error("gsi-zaman")), 8000);
        s.onload = () => {
          if (!(window.google && google.accounts && google.accounts.id)) return red(new Error("gsi-bos"));
          google.accounts.id.initialize({
            client_id: AYAR.googleIstemci,
            auto_select: false,
            callback: y => auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(y.credential)).catch(e => gisHata(e))
          });
          ok();
        };
        s.onerror = () => red(new Error("gsi"));
        document.head.appendChild(s);
      });
    return gis.then(
      () => {
        if (!kutu.isConnected) return false;
        google.accounts.id.renderButton(kutu, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "signin_with",
          shape: "rectangular",
          locale: "tr",
          width: Math.min(400, Math.max(200, kutu.clientWidth || 300))
        });
        return true;
      },
      () => {
        gis = null;
        return false;
      }
    );
  }

  /* ilk kurulum yapılmış mı (herkese açık tek bayrak) */
  async function kurulu() {
    try {
      const s = await db.doc("durum/kurulum").get();
      return s.exists;
    } catch (_) {
      return true; // okunamazsa (çevrimdışı vb.) giriş ekranını göster
    }
  }

  /* WhatsApp, Instagram, Facebook gibi uygulamaların kendi içindeki tarayıcı: Google burada girişi engeller
     ("Hata 403: disallowed_useragent"). Safari ve Chrome'un uygulama içinde açılan sekmeleri (Custom Tabs, SFSafariViewController)
     engellenmez ve burada sayılmaz */
  function gomulu() {
    const ua = navigator.userAgent || "";
    if (/\b(FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|MicroMessenger|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|Telegram|WhatsApp)/i.test(ua)) return true;
    if (/Android/i.test(ua)) return /; wv\)/.test(ua);
    const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return ios && navigator.standalone !== true && !/Safari\//.test(ua);
  }
  /* sayfayı telefonun asıl tarayıcısında açan bağlantı (Android: Chrome; iOS 17+: Safari) */
  function disariBaglanti() {
    const u = location.origin + location.pathname;
    return /Android/i.test(navigator.userAgent)
      ? `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u)};end`
      : "x-safari-" + u;
  }

  /* 05xx…, 5xx…, 905xx…, +905xx…, 00905xx… → +905XXXXXXXXX; cep numarası değilse "" */
  function telefonNo(s) {
    const n = String(s || "").replace(/\D/g, "").replace(/^00/, "").replace(/^90(?=5\d{9}$)/, "").replace(/^0(?=5\d{9}$)/, "");
    return /^5\d{9}$/.test(n) ? "+90" + n : "";
  }
  /* SMS kodu ister; dönen nesnenin confirm(kod) işlevi oturumu açar. Robot denetimi görünmezdir, gerekirse Google soru sorar */
  let robot = null;
  async function telefonKod(no) {
    if (robot) {
      try {
        robot.clear();
      } catch (_) {}
    }
    document.getElementById("tel-robot")?.remove();
    const k = document.createElement("div");
    k.id = "tel-robot";
    document.body.appendChild(k);
    auth.languageCode = "tr";
    robot = new firebase.auth.RecaptchaVerifier(k, { size: "invisible" });
    return auth.signInWithPhoneNumber(no, robot);
  }

  /* yeni kişinin kimliği: Google hesabından bağımsızdır; kişi ilk girişte adını seçince hesabı buna bağlanır */
  function yeniKimlik() {
    return "p_" + [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join("");
  }

  /* yapay zekâ (Nöbet planlayıcı): sayfanın beklediği arayüz → json(istem) */
  const sample =
    AYAR.yapayZeka && fn
      ? {
          async json(istem) {
            try {
              const r = await fn.httpsCallable("yapayZeka", { timeout: 540000 })({ istem });
              return r.data;
            } catch (e) {
              const c = String((e && e.code) || "");
              throw {
                code: /resource-exhausted/.test(c)
                  ? "rate_limited"
                  : /permission-denied|unauthenticated/.test(c)
                    ? "not_granted"
                    : "invalid_json"
              };
            }
          }
        }
      : null;

  async function cikis() {
    try {
      await auth.signOut();
    } catch (_) {}
    try {
      await db.terminate();
      await db.clearPersistence();
    } catch (_) {}
    location.reload();
  }

  return { AYAR, app, auth, db, fn, authHata, kurulu, googleGiris, googleDugme, telefonNo, telefonKod, gomulu, disariBaglanti, yeniKimlik, sample, cikis };
})();

/* ---------- yetki/liste: Firestore kurallarının baktığı liste (tüm kullanıcılar, yöneticiler, nöbet sorumluları).
   Yalnız yöneticinin tarayıcısı yazar; kullanıcı ya da sorumlu değişince kendiliğinden eşitlenir. ---------- */
function yetkiHesap() {
  const L = kulL(),
    s = a => [...new Set(a)].sort();
  return {
    uids: s(L.map(u => u.id)),
    yon: s(L.filter(u => kulYon(u)).map(u => u.id)),
    duz: s(L.filter(u => ndSorKul(u)).map(u => u.id))
  };
}
function yetkiEsitle() {
  yetkiYaz();
  kayitEsitle();
}
function yetkiYaz() {
  try {
    if (!FB.db || !S.fbUser || !S.girisOk || !S.ekAOk || !S.yetkiOk) return;
    const me = kulCur();
    if (!me || !kulYon(me)) return;
    const y = yetkiHesap();
    if (!y.uids.length || !y.yon.length || !y.uids.includes(S.fbUser.uid)) return;
    const s = S.yetki || {};
    if (JSON.stringify(y) === JSON.stringify({ uids: s.uids || [], yon: s.yon || [], duz: s.duz || [] })) return;
    S.yetki = y;
    enqueue("yetki/liste", () => FB.db.doc("yetki/liste").set(y));
  } catch (e) {
    console.warn("yetki eşitlenemedi", e);
  }
}
/* kayit/liste: ilk girişte "adınızı seçin" ekranındaki adlar. Yalnız ad ve kimlik içerir; yöneticinin tarayıcısı eşitler */
function kayitEsitle() {
  try {
    if (!FB.db || !S.fbUser || !S.girisOk || !S.kayitOk || !kulYon(kulCur())) return;
    const kisiler = kulL().map(u => ({ id: u.id, ad: u.adSoyad || u.ad }));
    if (JSON.stringify(kisiler) === JSON.stringify(((S.kayit || {}).kisiler || []).map(k => ({ id: k.id, ad: k.ad })))) return;
    S.kayit = { kisiler };
    enqueue("kayit/liste", () => FB.db.doc("kayit/liste").set({ kisiler }));
  } catch (e) {
    console.warn("kayıt listesi eşitlenemedi", e);
  }
}
/* yönetici: kişinin hesap bağını kaldırır; ad yeniden seçilebilir olur, eski hesap hiçbir şey okuyamaz */
async function bagKaldir(kul) {
  const b = S.bag && S.bag.get(kul);
  if (!b) return;
  const y = FB.db.batch();
  y.delete(FB.db.doc("baglanti/" + b.uid));
  y.delete(FB.db.doc("sahiplik/" + kul));
  await y.commit();
}
