/* Nöbet Çizelgesi · 10-baslat.js
   Başlatma (Firebase sürümü): oturum durumu, ardından canlı veri abonelikleri.
   Oturum yokken hiçbir koleksiyon okunmaz; Firestore kuralları da buna izin vermez.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
let FB_ABONE = [];
function fbAboneKapat() {
  FB_ABONE.forEach(f => {
    try {
      f();
    } catch (_) {}
  });
  FB_ABONE = [];
}
/* ---------- gün kayıtları (ekipGun) ----------
   Yılda 800 kadar gün kaydı birikir; ücretsiz planda günde 50.000 okuma sınırı var. Bu yüzden herkes her kaydı okumaz:
     A = iki ay öncesinden dört ay sonrasına (her ekranın olağan ihtiyacı; değişim talebi 92 gün ileriye bakar)
     B = bütün izin günleri (izin bakiyesi)
     C = geri kalanı, gerektikçe: ekranda açılan ay ya da yıl (ekAralikYukle), listeyi düzenleyenlerde listenin tamamı (ekHazir)
   Hepsi canlı dinlenir: bir kez okunup bırakılan kayıt, sonradan düzeltilince ekranda eski hâline dönerdi.
   Yayın sınırı (ekipAyar/yayin): personel yalnız o güne kadarki listeyi okuyabilir (kural sunucudadır); sınırın ötesini isteyen
   sorgunun tamamı reddedilir. Bu yüzden A penceresi de sınırda biter, düzenleyenler gerisini C ile alır */
const ekAyBas = n => {
  const b = gzToday(),
    d = new Date(+b.slice(0, 4), +b.slice(5, 7) - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};
const EK_SON = "9999-12-31";
/* id en sonda: belgenin içine yazılmış bir "id" alanı gerçek kimliğin yerine geçmesin */
const ekMap = snap => new Map(snap.docs.map(d => [d.id, { ...structuredClone(d.data()), id: d.id }]));
/* Firestore ilk yanıtı cihazdaki önbellekten verebilir ve o yanıt eksik olabilir (ör. yalnız izin günleri). x.ok: sunucu doğruladı.
   Ekranlar bağlantı yoksa ya da gecikirse eldeki kayıtları gösterir; listeyi değiştiren işlemler doğrulanmış kaydı bekler */
const EK_BEKLE = 4000,
  ekGoster = x => x.ok || (x.geldi && (navigator.onLine === false || Date.now() - x.t0 >= EK_BEKLE));
/* gün dinleyicileri ayrıca tutulur: yayın sınırı geri çekilince yalnız onlar yeniden kurulur */
const ekAbone = f => {
  FB_ABONE.push(f);
  if (S._ek) S._ek.L.push(f);
};
function ekDinle(x, sorgu, gelince, hata) {
  x.t0 = Date.now();
  setTimeout(gelince, EK_BEKLE + 100);
  ekAbone(
    sorgu.onSnapshot(
      { includeMetadataChanges: true },
      snap => {
        const ok = x.ok || !(snap.metadata && snap.metadata.fromCache),
          yeni = !x.geldi || !snap.docChanges || snap.docChanges().length > 0;
        if (!yeni && ok === x.ok) return;
        x.ok = ok;
        x.geldi = true;
        if (yeni) x.m = ekMap(snap);
        ekBirlestir();
        gelince();
      },
      hata
    )
  );
}
/* kopan dinleyici artan aralıkla yeniden denenir */
const ekSonra = E => Math.min(60000, 5000 * 2 ** Math.min(4, E.deneme++));
function ekBirlestir() {
  const E = S._ek,
    m = new Map(),
    kapsam = [[E.bas, E.son], ...[...E.C].filter(x => x[1].ok).map(x => x[0].split("|"))];
  /* izin sorgusu yalnız öteki sorguların kapsamadığı günlerde geçerlidir: silinen kayıt oradan geri gelmesin */
  E.B.forEach((v, k) => kapsam.some(([a, b]) => v.tarih >= a && v.tarih <= b) || m.set(k, v));
  E.C.forEach(c => c.m.forEach((v, k) => m.set(k, v)));
  E.m.forEach((v, k) => m.set(k, v));
  /* yetkisi kalkan ya da yayını geri çekilen cihazda taslak kalmasın */
  if (!ecYazar()) m.forEach((v, k) => v.tarih > yayinSon() && !EC_IZN.includes(v.tur) && m.delete(k));
  S.ekG = m;
}
/* bas–son aralığının kayıtlarını dinlemeye başlar (dinleniyorsa dokunmaz); gösterilebilir durumdaysa true.
   kati: sunucunun doğruladığı tam kayıt gerekir (listeyi değiştiren işlemler) */
function ekAralikYukle(bas, son, kati) {
  const E = S._ek;
  if (!E) return false; // dinleyiciler henüz kurulmadı (yayın sınırı bekleniyor)
  const hazir = x => (kati ? x.ok : ekGoster(x));
  /* personel için yayınlanmamış günler istenmez; ekranlar "henüz yayınlanmadı" der (yayinGizli) */
  if (!ecYazar() && son > yayinSon()) son = yayinSon();
  let tamam = hazir(E);
  for (const [x, y] of [
    [bas, son < E.bas ? son : ndEk(E.bas, -1)],
    [bas > E.son ? bas : ndEk(E.son, 1), son]
  ]) {
    if (x > y) continue;
    const k = [...E.C.keys()].find(k => k.slice(0, 10) <= x && k.slice(11) >= y) || `${x}|${y}`;
    if (!E.C.has(k)) {
      const c = { ok: false, geldi: false, m: new Map() };
      E.C.set(k, c);
      ekDinle(c, S.db.collection("ekipGun").where("tarih", ">=", x).where("tarih", "<=", y), schedule, () => {
        c.ok = false;
        setTimeout(() => {
          if (S._ek !== E) return;
          E.C.delete(k);
          ekBirlestir();
          schedule();
        }, ekSonra(E));
      });
    }
    if (!hazir(E.C.get(k))) tamam = false;
  }
  return tamam;
}
/* listeyi düzenleyenler: motor artı/eksi hesabının başından (pazar sırası için en az son 4 aydan) listenin sonuna kadar her kaydı görmeli */
function ekHazir() {
  if (S.ayGeldi === false) return false; // hesabın başı, kurulmuş aylardan bilinir
  const dort = ekAyBas(-4),
    tb = ylTaban(gzToday());
  return ekAralikYukle(dort < tb ? dort : tb, EK_SON, true);
}
/* her çizimde: kişinin rolüne gereken aralık dinleniyor mu (uygulama haftalarca açık kalırsa pencere ileri kayar) */
function ekIste() {
  if (ecYazar()) return ekHazir();
  const E = S._ek,
    son = yayinSon();
  /* sınır geri çekildi ya da düzenleme yetkisi kalktı: izin verilenden geniş dinleyiciler bırakılır */
  if (E && (E.son > son || [...E.C.keys()].some(k => k.slice(11) > son))) gunBaslat();
  return ekAralikYukle(ekAyBas(-2), ndEk(ekAyBas(5), -1));
}
/* gün kayıtlarını dinlemeye başlar (yeniden çağrılırsa baştan kurar). S._ekOk: ilk açılışın beklediği haber */
function gunBaslat() {
  const eski = S._ek,
    pencere = ndEk(ekAyBas(5), -1),
    son = yayinSon(),
    /* m: A penceresinin kayıtları · L: abonelikler */
    sn = pencere < son ? pencere : son,
    bs = ekAyBas(-2),
    /* sınır pencerenin gerisinde kaldıysa (aylarca yayın yapılmadı) aralık ters dönmesin */
    E = (S._ek = { bas: bs < sn ? bs : sn.slice(0, 7) + "-01", son: sn, ok: false, geldi: false, m: new Map(), B: new Map(), C: new Map(), deneme: 0, L: [] });
  if (eski) {
    eski.L.forEach(f => f());
    ekBirlestir();
  }
  const haber = () => (ekGoster(E) ? S._ekOk() : schedule()),
    anaDinle = () =>
      ekDinle(E, S.db.collection("ekipGun").where("tarih", ">=", E.bas).where("tarih", "<=", E.son), haber, e => {
        E.ok = false;
        S._ekOk();
        toast("Nöbet kayıtları güncellenemiyor; yeniden deneniyor." + (e && e.code ? ` (${e.code})` : ""));
        setTimeout(() => S._ek === E && anaDinle(), ekSonra(E));
      });
  anaDinle();
  ekAbone(
    S.db
      .collection("ekipGun")
      .where("tur", "in", EC_IZN)
      .onSnapshot(
        snap => {
          E.B = ekMap(snap);
          ekBirlestir();
          schedule();
        },
        () => {}
      )
  );
}
/* personelin kendi yazdığı kayıtlar (boş gün ve değişim talepleri): beklenen biçimde olmayan tarih ve saat ekrana ulaşmaz.
   Aynı denetim firestore.rules'ta da vardır; bu, kural öncesi kayıtlar için ikinci kattır */
const EK_TRH = /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  EK_SAAT = /^\d{1,2}:\d{2}$/;
function ekTalepTemiz(m) {
  m.forEach((r, id) => {
    if (typeof r.ay !== "string" || !EK_TRH.test(r.ay + "-01") || typeof r.uye !== "string") return m.delete(id);
    const G = Array.isArray(r.gunler) ? r.gunler.filter(t => typeof t === "string" && EK_TRH.test(t) && t.slice(0, 7) === r.ay) : [];
    if (!Array.isArray(r.gunler) || G.length !== r.gunler.length) r.gunler = G;
    if (typeof r.not !== "string") r.not = "";
    if (r.maz && (typeof r.maz !== "object" || Array.isArray(r.maz))) delete r.maz;
  });
  return m;
}
function ekDegisTemiz(m) {
  const sa = p => ({ b: EK_SAAT.test((p || {}).b) ? p.b : "", t: EK_SAAT.test((p || {}).t) ? p.t : "", nb: !!(p || {}).nb });
  m.forEach((r, id) => {
    /* karşılıksız (acil) değişimde tb boştur */
    if (!EK_TRH.test(r.ta) || !(EK_TRH.test(r.tb) || (r.tb === "" && r.acil))) return m.delete(id);
    r.pa = sa(r.pa);
    r.pb = r.tb ? sa(r.pb) : null;
  });
  return m;
}
/* giriş yapan kullanıcı için verileri dinlemeye başla */
function fbAboneOl() {
  if (!S.fbUser || !S.fbUser.uid) return;
  fbAboneKapat();
  const db = S.db,
    uid = S.fbUser.uid;
  const yetkiYok = e => e && e.code === "permission-denied";
  const gelen = new Set();
  const ok = k => {
    gelen.add(k);
    if (gelen.size >= 2 && !S.loaded) S.loaded = true;
    schedule();
  };
  const dinle = (ref, cb, hata) => FB_ABONE.push(ref.onSnapshot(cb, hata || (() => {})));
  let yonDinle = false;
  dinle(
    db.collection("giris"),
    snap => {
      const d = snap.docs.find(x => x.id === "ayar");
      S.giris = d ? structuredClone(d.data()) : {};
      S._kulLc = null;
      S.girisOk = true;
      /* yönetici: kim hangi Gmail ile kaydoldu; ilk girişte gösterilen ad listesi */
      const me = kulCur();
      if (me && kulYon(me) && !yonDinle) {
        yonDinle = true;
        dinle(db.collection("baglanti"), s => {
          S.bag = new Map(s.docs.map(x => [x.data().kul, { uid: x.id, eposta: x.data().eposta || x.data().telefon || "" }]));
          S._kulLc = null;
          schedule();
        });
        dinle(db.doc("kayit/liste"), s => {
          S.kayit = s.exists ? s.data() : null;
          S.kayitOk = true;
          kayitEsitle();
        });
      }
      girisGate();
      yetkiEsitle();
      schedule();
    },
    e => {
      S.girisOk = true;
      S.giris = {};
      S._kulLc = null;
      if (yetkiYok(e)) S.girisErr = "";
      girisGate();
      render();
    }
  );
  dinle(db.doc("yetki/liste"), s => {
    S.yetki = s.exists ? s.data() : null;
    S.yetkiOk = true;
    yetkiEsitle();
  });
  dinle(
    db.collection("ekipUye"),
    snap => {
      S.ekU = ekMap(snap);
      ok("uye");
    },
    e => {
      ok("uye");
      if (!yetkiYok(e)) toast("Ekip kayıtları okunamadı" + (e && e.code ? ` (${e.code})` : "") + ".");
    }
  );
  dinle(db.collection("nobetDegis"), snap => {
    S.ndL = ekDegisTemiz(ekMap(snap));
    schedule();
  });
  /* ok: sunucu doğruladı. Liste, önbellekteki eksik taleplerle kurulmasın */
  const dogrulanan = (kol, ad, cb) => {
    S[ad] = false;
    dinle({ onSnapshot: (f, hata) => db.collection(kol).onSnapshot({ includeMetadataChanges: true }, f, hata) }, snap => {
      const ok = !(snap.metadata && snap.metadata.fromCache),
        ilk = S[ad] === false && ok;
      S[ad] = S[ad] || ok;
      if (snap.metadata && snap.metadata.fromCache && navigator.onLine === false) S[ad] = false;
      if (!ilk && snap.docChanges && !snap.docChanges().length) return;
      cb(snap);
      schedule();
    }, e => {
      /* okunamadı: çizelge yine de açılır ama ok kalkmadığı için liste kurulamaz */
      S.ayGeldi = true;
      schedule();
      if (!yetkiYok(e)) toast("Kayıtlar okunamadı" + (e && e.code ? ` (${e.code})` : "") + ". Sayfayı yenileyin.");
    });
  };
  S.ayGeldi = false;
  dogrulanan("nobetTalep", "ntOk", snap => (S.ntL = ekTalepTemiz(ekMap(snap))));
  dogrulanan("nobetAy", "ayOk", snap => {
    S.ayL = ekMap(snap);
    S.ayGeldi = true;
  });
  /* yayın sınırı bilinmeden gün kayıtları istenmez. Önbellekteki ayar eski olabilir: sunucunun yanıtı kısa süre beklenir */
  S._ek = null;
  S._ekOk = () => ok("gun");
  const gunBasla = () => S.db === db && S.fbUser && S.fbUser.uid === uid && !S._ek && gunBaslat();
  setTimeout(gunBasla, 3000);
  dinle(
    { onSnapshot: (cb, hata) => db.collection("ekipAyar").onSnapshot({ includeMetadataChanges: true }, cb, hata) },
    snap => {
      const g = snap.docs.find(d => d.id === "genel");
      S.ekA = g ? structuredClone(g.data()) : {};
      const ga = snap.docs.find(d => d.id === "gaIstisna");
      S.gaI = ga ? structuredClone(ga.data()) : { liste: {} };
      const yy = snap.docs.find(d => d.id === "yayin");
      S.yayin = yy ? structuredClone(yy.data()) : null;
      S.ekAOk = true;
      if (!(snap.metadata && snap.metadata.fromCache) || navigator.onLine === false) gunBasla();
      yetkiEsitle();
      schedule();
    },
    () => {
      S.ekAOk = true;
      gunBasla();
    }
  );
  setTimeout(() => {
    if (!S.loaded) {
      S.loaded = true;
      render();
    }
  }, 10000);
}

/* ---------- Başlat ---------- */
render();
(async () => {
  S.db = FB.db;
  if (!S.db || !FB.auth) {
    S.noDb = true;
    render();
    return;
  }
  S.dbRoot = S.db;
  S.canWrite = true; // yazma yetkisini Firestore kuralları ve sayfanın kendi yetki kodu belirler
  S.isOwner = false;
  S.sample = FB.sample;
  let bagAbone = null;
  FB.auth.onAuthStateChanged(user => {
    const onceki = S.fbUser;
    if (bagAbone) bagAbone();
    bagAbone = null;
    if (!user) {
      S.fbUser = null;
      fbAboneKapat();
      if (onceki) {
        location.reload();
        return;
      }
      S.authHazir = true;
      girisGate();
      return;
    }
    /* Gmail'e geçmeden önce kullanıcı adı ve şifreyle açılmış oturum: kapatılır, cihazdaki kopya silinir */
    if (!(user.providerData || []).some(p => p && (p.providerId === "google.com" || p.providerId === "phone"))) return void FB.cikis();
    /* uid: kişinin kimliği (kayıtlar buna bağlıdır), authUid: giriş hesabınınki (Google ya da telefon) */
    S.fbUser = { uid: null, authUid: user.uid, eposta: user.email || "", telefon: user.phoneNumber || "", adi: user.displayName || "" };
    S.telAdim = S.telOnay = "";
    S.baglanti = undefined;
    S.authHazir = true;
    S.girisOk = false;
    girisGate();
    bagAbone = FB.db.doc("baglanti/" + user.uid).onSnapshot(
      { includeMetadataChanges: true },
      s => {
        const M = s.metadata || {};
        /* sunucu onaylamadan veri istenirse kurallar reddeder; önbellekte olmaması da kayıtsız demek değildir */
        if (M.hasPendingWrites || (!s.exists && M.fromCache)) return;
        const kul = s.exists ? s.data().kul : null;
        if (kul === S.baglanti) return;
        /* yönetici bağı kaldırdı: cihazdaki kopya da silinir */
        if (S.baglanti) return void FB.cikis();
        S.baglanti = kul;
        S.fbUser.uid = kul;
        S.girisErr = "";
        if (kul) fbAboneOl();
        else secDinle();
        girisGate();
        render();
      },
      e => {
        S.girisErr = "Kaydınız okunamadı" + (e && e.code ? ` (${e.code})` : "") + ". Sayfayı yenileyip yeniden deneyin.";
        girisGate();
      }
    );
  });
})();
/* kaydolmamış hesap: ad listesi ve alınmış adlar (fbAboneOl bu dinleyicileri kapatır) */
async function secDinle() {
  fbAboneKapat();
  S.secL = null;
  S.secDolu = new Set();
  S.secK = "";
  S.kurulu = await FB.kurulu();
  if (S.baglanti !== null) return;
  const hata = e => {
    S.girisErr = "Ad listesi okunamadı" + (e && e.code ? ` (${e.code})` : "") + ". Sayfayı yenileyin.";
    girisGate();
  };
  FB_ABONE.push(
    S.db.collection("sahiplik").onSnapshot(s => {
      S.secDolu = new Set(s.docs.map(x => x.id));
      if (S.secDolu.has(S.secK) && !S.girisBusy) S.secK = "";
      girisGate();
    }, hata),
    S.db.doc("kayit/liste").onSnapshot(s => {
      S.secL = ((s.exists && s.data().kisiler) || []).slice().sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
      girisGate();
    }, hata)
  );
}
