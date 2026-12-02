/* Nöbet Çizelgesi · 00-firebase.js
   Firebase bağlantısı (claude.ai'deki window.claude katmanının yerine geçer):
     - Firestore : veritabanı. Sayfanın kullandığı arayüz (collection().onSnapshot, doc().set/update/delete) Firestore'un kendisidir.
     - Auth      : kullanıcı adı + şifre. Kullanıcı adı "ad@<epostaAlani>" biçiminde e-postaya çevrilir; şifreyi Firebase tutar.
     - Functions : (isteğe bağlı) yöneticinin şifre sıfırlaması / hesap silmesi ve yapay zekâ planlayıcı.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
const FB = (() => {
  const AYAR = Object.assign({ bolge: "europe-west1", yapayZeka: false, fonksiyonlar: false, epostaAlani: "nobet.local" }, window.NOBET_AYAR || {});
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

  /* kullanıcı adı → Firebase e-postası (yalnız a-z, 0-9 ve - kalır; diğerleri _xx olarak kodlanır) */
  function eposta(ad) {
    const n = String(ad || "")
      .toLocaleLowerCase("tr")
      .replace(/ı/g, "i")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[^a-z0-9-]/g, c => "_" + c.charCodeAt(0).toString(16));
    return n + "@" + AYAR.epostaAlani;
  }

  function authHata(e) {
    const c = String((e && e.code) || "");
    if (/wrong-password|user-not-found|invalid-credential|invalid-login|invalid-email/.test(c))
      return "Kullanıcı adı ya da şifre hatalı.";
    if (/too-many-requests/.test(c)) return "Çok fazla deneme yapıldı; birkaç dakika sonra yeniden deneyin.";
    if (/network/.test(c)) return "İnternet bağlantısı yok. Bağlanınca yeniden deneyin.";
    if (/weak-password/.test(c)) return "Şifre en az 6 karakter olmalı.";
    if (/email-already-in-use/.test(c))
      return "Bu kullanıcı adı Firebase'de zaten kayıtlı. Silinmiş bir kullanıcıysa Firebase Console → Authentication'dan silip yeniden deneyin.";
    if (/requires-recent-login/.test(c)) return "Güvenlik için çıkış yapıp yeniden girin, sonra tekrar deneyin.";
    if (/operation-not-allowed/.test(c))
      return "Firebase Console → Authentication → Sign-in method bölümünde E-posta/Şifre girişini açın.";
    return "İşlem yapılamadı" + (c ? ` (${c})` : "") + ".";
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

  /* yönetici yeni hesap açar: ikinci bir Firebase örneğiyle, böylece yöneticinin kendi oturumu kapanmaz */
  async function hesapOlustur(ad, sifre) {
    const ikinci = firebase.apps.find(a => a.name === "ikincil") || firebase.initializeApp(app.options, "ikincil");
    const a2 = ikinci.auth();
    try {
      await a2.setPersistence(firebase.auth.Auth.Persistence.NONE);
    } catch (_) {}
    const c = await a2.createUserWithEmailAndPassword(eposta(ad), sifre);
    const uid = c.user.uid;
    try {
      await a2.signOut();
    } catch (_) {}
    return uid;
  }

  /* sunucu işlevi: kullanıcı yönetimi (Blaze + functions gerekir) */
  async function yonet(veri) {
    if (!fn) throw { code: "functions-yok" };
    try {
      const r = await fn.httpsCallable("kullaniciYonet")(veri);
      return r.data;
    } catch (e) {
      const c = String((e && e.code) || "");
      if (/not-found|internal|unavailable/.test(c) && !(e && e.details)) throw { code: "functions-yok", asil: e };
      throw e;
    }
  }
  function yonetHata(e) {
    if (e && e.code === "functions-yok")
      return "Bu işlem için sunucu işlevleri (Cloud Functions) kurulu değil. KURULUM.md → 'Şifre sıfırlama' bölümüne bakın.";
    return (e && e.message) || "İşlem yapılamadı.";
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

  return { AYAR, app, auth, db, fn, eposta, authHata, kurulu, hesapOlustur, yonet, yonetHata, sample, cikis };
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
/* kulDurum/{uid}.sifreDegis: ilk girişte şifre değiştirme bayrağı */
function kulDurumYaz(uid, deger) {
  S.kulDurum = S.kulDurum || new Map();
  S.kulDurum.set(uid, { sifreDegis: !!deger });
  S._kulLc = null;
  const d = { sifreDegis: !!deger, zaman: new Date().toISOString() };
  enqueue("kulDurum/" + uid, () => FB.db.doc("kulDurum/" + uid).set(d));
}
