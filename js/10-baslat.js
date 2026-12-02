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
/* giriş yapan kullanıcı için verileri dinlemeye başla */
function fbAboneOl() {
  if (!S.fbUser || S.kuruluyor) return;
  fbAboneKapat();
  const db = S.db,
    uid = S.fbUser.uid;
  const map = snap => new Map(snap.docs.map(d => [d.id, { id: d.id, ...structuredClone(d.data()) }]));
  const yetkiYok = e => e && e.code === "permission-denied";
  let n = 0;
  const ok = () => {
    if (++n >= 2 && !S.loaded) S.loaded = true;
    schedule();
  };
  const dinle = (ref, cb, hata) => FB_ABONE.push(ref.onSnapshot(cb, hata || (() => {})));
  let kdKol = false;
  dinle(
    db.collection("giris"),
    snap => {
      const d = snap.docs.find(x => x.id === "ayar");
      S.giris = d ? structuredClone(d.data()) : {};
      S._kulLc = null;
      S.girisOk = true;
      /* yönetici bütün "ilk giriş" bayraklarını görür; diğerleri yalnız kendininkini */
      const me = kulCur();
      if (me && kulYon(me) && !kdKol) {
        kdKol = true;
        dinle(db.collection("kulDurum"), s => {
          S.kulDurum = new Map(s.docs.map(x => [x.id, x.data()]));
          S._kulLc = null;
          girisGate();
          schedule();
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
  dinle(db.doc("kulDurum/" + uid), s => {
    if (kdKol) return;
    S.kulDurum = new Map(s.exists ? [[uid, s.data()]] : []);
    S._kulLc = null;
    girisGate();
    schedule();
  });
  dinle(db.doc("yetki/liste"), s => {
    S.yetki = s.exists ? s.data() : null;
    S.yetkiOk = true;
    yetkiEsitle();
  });
  dinle(
    db.collection("ekipUye"),
    snap => {
      S.ekU = map(snap);
      ok();
    },
    e => {
      ok();
      if (!yetkiYok(e)) toast("Ekip kayıtları okunamadı" + (e && e.code ? ` (${e.code})` : "") + ".");
    }
  );
  dinle(
    db.collection("ekipGun"),
    snap => {
      S.ekG = map(snap);
      ok();
    },
    () => ok()
  );
  dinle(db.collection("nobetDegis"), snap => {
    S.ndL = map(snap);
    schedule();
  });
  dinle(db.collection("nobetTalep"), snap => {
    S.ntL = map(snap);
    schedule();
  });
  dinle(
    db.collection("ekipAyar"),
    snap => {
      const g = snap.docs.find(d => d.id === "genel");
      S.ekA = g ? structuredClone(g.data()) : {};
      S.ekAOk = true;
      yetkiEsitle();
      schedule();
    },
    () => {
      S.ekAOk = true;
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
  FB.auth.onAuthStateChanged(async user => {
    const onceki = S.fbUser && S.fbUser.uid;
    S.fbUser = user || null;
    if (!user) {
      fbAboneKapat();
      if (onceki) {
        location.reload();
        return;
      }
      S.authHazir = true;
      S.kurulu = null;
      girisGate();
      S.kurulu = await FB.kurulu();
      girisGate();
      return;
    }
    S.authHazir = true;
    S.girisOk = false;
    girisGate();
    if (!S.kuruluyor) fbAboneOl();
    render();
  });
})();
