/* Nöbet Çizelgesi · 15-yillik-liste.js
   Nöbet listesi ve yönetici işlemleri; hesaplamayı 14-nobet-motoru.js (NM) yapar.
     · Hazırla: talepler toplanınca ayın listesini kur (bütün talepler birlikte karara bağlanır), listeyi yayınla, denetle/onar
     · Çizelge › Yıl: yılın tamamı, yıllık nöbet sayıları, pazar sırası; güne dokununca yer değiştirme (yan panel)
     · Taslak ve yayın: yeni kurulan liste taslaktır; personel, yönetici "Personele yayınla" deyince görür (ekipAyar/yayin)
     · Gün aşırı istisnası: kişi ve ay için yalnız yönetici verir (ekipAyar/gaIstisna; kural sunucuda da aynı)
     · Kurulan her ay için nobetAy/{YYYY-AA}: { ay, devir, taban, kisiler, pazarYok, durum, ad, kul, zaman } (devir: ay başlamadan
       önceki artı/eksi · taban: hesabın başladığı ay · kisiler: listede yeri olanlar · pazarYok: pazar listesinde olmayanlar · durum: "yaziliyor" | "tamam")
   Şimdilik yalnız sağlık personeli planlanır; ambulans şoförlerinin kayıtlarına dokunulmaz.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ilk grup otomatik planlanır; şoförler şimdilik elle girilir (yalnız elle düzenlemede günde 1 kişi uyarısı için durur) */
const LO_GRUP = [
  { unvan: "Sağlık Personeli", gun: 2, pazar: true },
  { unvan: "Ambulans Şoförü", gun: 1, pazar: false }
];
const loIzin = (u, t) => {
  const g = ecGun(u.key, t);
  return !!(g && EC_YOK.includes(g.tur));
};
const loNbVar = (u, t) => {
  if (loIzin(u, t)) return false;
  const p = ecPlan(u, t);
  return !!(p && p.nb);
};

/* ---------- kayıtlar geldi mi (10-baslat.js: ekAralikYukle, ekHazir) ---------- */
const ylYuklu = (bas, son, kati) => typeof ekAralikYukle !== "function" || ekAralikYukle(bas, son, kati);
/* motoru kullanan ekran ve düğmeler listenin tamamı gelmeden çalışmaz: eksik kayıtla hesap yanlış olurdu */
const ylHazir = () => typeof ekHazir !== "function" || ekHazir();
const YL_YUK = `<section class="u-kart"><p class="u-not yl-bek">Kayıtlar yükleniyor…</p></section>`;
/* bağlantı yokken cihazdaki kayıtlar gösterilir: eksik olabileceği söylenir */
const ylEksikHTML = (bas, son) => (ylYuklu(bas, son, true) ? "" : `<p class="u-not yl-uy">Sunucuya ulaşılamıyor. Cihazdaki son kayıtlar gösteriliyor; eksik ya da eski olabilir.</p>`);
/* çizelgeyi değiştiren düğmeler: sunucunun doğruladığı tam kayıt gelmeden işlem yapılmaz (t: değişecek gün) */
function ylDogru(t) {
  const ay = t && t.slice(0, 7);
  if (ylHazir() && (!ay || ylYuklu(ay + "-01", ay + "-31", true))) return true;
  toast(navigator.onLine === false ? "İnternet bağlantısı yok; kayıtlar doğrulanamadığı için işlem yapılmadı." : "Kayıtlar sunucudan doğrulanıyor; birkaç saniye sonra yeniden deneyin.");
  return false;
}
/* ---------- kurulmuş aylar ----------
   nobetAy belgesi olan ya da en az 24 gününde grup nöbeti yazılı ay (ör. Excel'den yüklenmiş) kuruludur; tek tük elle yazılmış nöbet
   bir ayı kurulu yapmaz. Yazımı yarıda kalmış ay (durum "yaziliyor") kurulmamış sayılır: sıra ondan ileri gitmez, yeniden kurulur */
const AY_DOLU = 24;
const ylAyBelge = ay => (S.ayL || new Map()).get(ay) || null;
const ylGunSay = () =>
  ylSakla("gunSay", () => {
    const n = {};
    for (const t of new Set(ylGrupGunleri())) n[t.slice(0, 7)] = (n[t.slice(0, 7)] || 0) + 1;
    return n;
  });
const ylAyVar = ay => (ylAyBelge(ay) ? ylAyBelge(ay).durum !== "yaziliyor" : (ylGunSay()[ay] || 0) >= AY_DOLU);
/* sıradaki ay: bu aydan başlayarak listesi olmayan ilk ay */
function ylSiradaki() {
  let a = gzToday().slice(0, 7);
  while (ylAyVar(a)) a = ntAyEk(a, 1);
  return a;
}
/* kurulabilecek aylar: sıradaki ay ve (başlamadıysa) bu düzenle kurulmuş son ay. Daha öncekiler kurulsaydı sonraki ayın listesi bozulurdu */
function ylKurulur(ay) {
  const s = ylSiradaki(),
    son = ntAyEk(s, -1);
  return ay === s || (ay === son && !!ylAyBelge(son) && son > gzToday().slice(0, 7));
}
/* artı/eksi hesabının başladığı gün: yılın bu düzenle kurulmuş ilk ayı. Hiç yoksa (eski liste) yıl başı; aralıkta ayın başı */
const ylDuzen = a => !!ylAyBelge(a) && ylAyBelge(a).kaynak !== "excel";
const ylIlkAy = ay => [...(S.ayL || new Map()).keys()].filter(a => a.slice(0, 4) === ay.slice(0, 4) && a <= ay && ylDuzen(a)).sort()[0] || null;
/* ilk ayın belgesi hesabın nereden başladığını saklar (taban: aynı yılın ondan önceki eski listeli ayları da sayıldıysa ilk onlar) */
const ylTabanAy = ilk => (ilk && ylAyBelge(ilk).taban) || ilk;
function ylTaban(t) {
  const y = t.slice(0, 4),
    ilk = ylTabanAy(ylIlkAy(t.slice(0, 7)));
  return ilk ? ilk + "-01" : t.slice(5, 7) === "12" ? t.slice(0, 7) + "-01" : y + "-01-01";
}
/* bas ayından önceki ayın kapanışında kişi başı artı/eksi. İlk ay ya da yıl başı için önceki yılın kayıtları gerekir */
const ylOnceki = bas => ntAyEk(bas.slice(0, 7), -1);
const ylKapanisVar = bas => !!ylIlkAy(ylOnceki(bas));
function ylKapanis(bas) {
  const o = ylOnceki(bas);
  if (!ylKapanisVar(bas)) return {};
  return ylSakla("kapanis" + bas, () => Object.fromEntries(NM.dagilim(NM.kur(ylVeri(ylTaban(o + "-01"), aySonu(o), aySonu(o)))).filter(x => x.devir).map(x => [x.key, x.devir])));
}
/* kurulan ay için hesabın başı. Bu düzenin ilk ayıysa aynı yılın ondan önceki kesintisiz dolu ayları (eski yöntem, Excel) da sayılır */
function ylUretBas(ay) {
  let b = ylTabanAy(ylIlkAy(ay)) || ay;
  if (b === ay && !ylAyBelge(ay)) while (b.slice(5) !== "01" && ylAyVar(ntAyEk(b, -1))) b = ntAyEk(b, -1);
  return b + "-01";
}
/* ay kurulurken gereken kayıtlar: hesabın başından ayın sonuna; yılın ilk iki ayında önceki yıl da (kapanış, aralığın son günleri
   bittikten sonra bir kez daha hesaplanır) */
function ylUretAralik(ay) {
  const b = ylUretBas(ay);
  return [ndEk(ylKapanisVar(b) && ay <= ntAyEk(b.slice(0, 7), 1) ? ylTaban(ylOnceki(b) + "-01") : b, -28), aySonu(ay)];
}
const ylUretHazir = ay => ylHazir() && ylYuklu(...ylUretAralik(ay), true) && (S.ntOk !== false && S.ayOk !== false);

/* ---------- yetki ---------- */
const ylYonetici = () => {
  if (ND_ON) return false;
  try {
    return !kulL().length || kulYon(kulCur());
  } catch (_) {
    return false;
  }
};
/* ---------- taslak / yayın ----------
   ekipAyar/yayin.son: personelin görebildiği son gün (hep bir ayın son günü). Sonrası taslaktır: yalnız düzenleyenler (yönetici ve
   nöbet sorumlusu) görür. Kural sunucudadır (firestore.rules); buradaki kod yalnız ekranı ona uydurur. Belge yoksa taslak yoktur */
const yayinSon = () => (S.yayin && /^\d{4}-\d\d-\d\d$/.test(S.yayin.son) ? S.yayin.son : "9999-12-31");
const yayinTaslak = t => t > yayinSon();
/* bu hesap t gününü göremez mi */
const yayinGizli = t => yayinTaslak(t) && !ecYazar();
const YAYIN_BEKLER = "liste yayınlanınca görünecek";
const aySonu = ay => ndEk(ntAyEk(ay, 1) + "-01", -1);
function yayinBelge(son) {
  const k = ndKim();
  S.yayin = { son, ad: k.ad, kul: k.id, zaman: k.zaman };
  return ["ekipAyar/yayin", S.yayin];
}
/* yeni liste kurulurken sınır: bu aydan başlayıp kesintisiz listesi olan (personelin zaten gördüğü) aylar görünür kalır, gerisi
   taslak olur. İleri tarihe elle yazılmış tek tük nöbet bir ayı "listesi var" yapmaz: sınır oraya kadar açılsaydı yeni liste
   yönetici yayınlamadan görünürdü */
function yayinKur() {
  const gun = ylGunSay();
  let a = gzToday().slice(0, 7);
  for (let s = ntAyEk(a, 1); (gun[s] || 0) >= AY_DOLU; s = ntAyEk(s, 1)) a = s;
  return aySonu(a) < yayinSon() ? aySonu(a) : yayinSon();
}
/* sağlık grubunun nöbet yazılı günleri */
const ylGrupGunleri = () => {
  const K = new Set(ecUyeler().filter(ylGrupMu).map(u => u.key));
  return [...(S.ekG || new Map()).values()].filter(g => g && g.nb && K.has(g.uye)).map(g => g.tarih);
};
/* sınır bütün grupları kapsar: şoför ya da gündüz kaydı girilmiş en ileri gün de yayınlanabilmelidir */
const yayinSonKayit = () =>
  ylSakla("yySon", () => {
    let s = "";
    for (const g of (S.ekG || new Map()).values()) if (g && (g.nb || g.yz || g.pb) && !EC_YOK.includes(g.tur) && g.tarih > s) s = g.tarih;
    return s;
  });
function yayinBilgi() {
  const bu = gzToday().slice(0, 7),
    l = yayinSonKayit().slice(0, 7),
    aylar = [];
  for (let a = bu; a <= l; a = ntAyEk(a, 1)) aylar.push(a);
  const taslak = aylar.filter(a => yayinTaslak(a + "-01"));
  /* acik: geri çekilebilecek aylar (içinde bulunulan ay hep açık kalır) · acele: personelin göreceği liste bir hafta içinde bitiyor */
  return { taslak, acik: aylar.filter(a => a > bu && !taslak.includes(a)), acele: taslak.length > 0 && ndEk(gzToday(), 7) > yayinSon() };
}
/* Hazırla ve yıl görünümündeki yayın kutusu (yalnız düzenleyenlere) */
function yayinHTML() {
  const B = yayinBilgi(),
    yon = ylYonetici(),
    sec = (L, v, ad, et) => `<select class="in" ${ad} aria-label="${et}">${L.map(a => `<option value="${a}"${a === v ? " selected" : ""}>${ntAyAd(a)}</option>`).join("")}</select>`;
  let h = "";
  if (B.taslak.length) {
    const v = B.taslak.includes(S.yyAy) ? S.yyAy : B.taslak[B.taslak.length - 1],
      arm = S.arm === "yy:" + v;
    h += `<p class="${B.acele ? "yl-uy" : "u-not"}">${B.acele ? (yayinTaslak(gzToday()) ? "Personel bu ayın listesini göremiyor. " : `Personelin gördüğü liste ${ylGn(yayinSon())} günü bitiyor. `) : ""}<b>${ntAyAd(B.taslak[0])}</b>${B.taslak.length > 1 ? ` – <b>${ntAyAd(B.taslak[B.taslak.length - 1])}</b>` : ""} taslak: yalnız yönetici ve nöbet sorumlusu görüyor.</p>`;
    h += yon
      ? `<div class="yy-s"><label><span>Hangi ayın sonuna kadar</span>${sec(B.taslak, v, "data-yyay", "Yayınlanacak son ay")}</label><button type="button" class="btn pri${arm ? " arm" : ""}" data-act="yyYayinla" data-ay="${v}">${arm ? `${ntAyAd(v)} sonuna kadar personele açılsın mı?` : "Personele yayınla"}</button></div><p class="u-not">Yayın bütün grupları kapsar; şoförlerin o aylardaki nöbetleri de birlikte açılır. Yayından sonraki değişiklikleri personel hemen görür.</p>`
      : `<p class="u-not">Listeyi personele yönetici yayınlar.</p>`;
  } else h += `<p class="u-not">Personel listenin tamamını görüyor.</p>`;
  if (yon && B.acik.length) {
    const v = B.acik.includes(S.yyGeri) ? S.yyGeri : B.acik[0],
      arm = S.arm === "yg:" + v;
    h += `<details class="u-bosk"${arm || S.yyGeri ? " open" : ""}><summary>Yayını geri çek</summary><div class="yy-s"><label><span>Hangi aydan başlayarak gizlensin</span>${sec(B.acik, v, "data-yygeri", "Gizlenecek ilk ay")}</label><button type="button" class="btn${arm ? " arm" : ""}" data-act="yyGeri" data-ay="${v}">${arm ? `${ntAyAd(v)} ve sonrası personelden gizlensin mi?` : "Taslağa çek"}</button></div></details>`;
  }
  return h;
}
/* personel: yayınlanmamış ay ya da yıl */
const yayinYokHTML = ad => `<section class="u-kart u-bos">${uSvg(U_IC.cizelge)}<p>${esc(ad)} listesi henüz yayınlanmadı. Yönetici yayınlayınca burada görünür.</p></section>`;
/* düzenleyenler: açık olan ay taslaksa söylenir */
const yayinNotHTML = ay => (yayinTaslak(ay + "-01") && ecYazar() && ay <= yayinSonKayit().slice(0, 7) ? `<p class="u-not yy-n"><b>Taslak</b> · personel bu ayı görmüyor.</p>` : "");

/* kişinin o ayki gün aşırı hakkı: 2; yönetici istisna verdiyse daha fazla */
const gaSinir = (key, ay) => {
  const x = S.gaI && S.gaI.liste && S.gaI.liste[key + "|" + ay];
  return Math.max(2, (x && +x.n) || 2);
};

/* ---------- veri → motor ---------- */
const ylGrupMu = u => !!u && norm(u.unvan) === norm(LO_GRUP[0].unvan);
/* haric: "key|tarih" kümesi; talepten doğmuş izinler ay yeniden kurulurken talep olarak ele alınır */
function ylVeri(bas, son, don, haric) {
  const a0 = bas.slice(0, 7),
    a1 = son.slice(0, 7),
    U = ecUyeler().filter(u => !u.gizli && ylGrupMu(u) && !(u.son && u.son < a0) && !(u.ilk && u.ilk > a1)),
    K = new Set(U.map(u => u.key)),
    g0 = ndEk(bas, -28),
    g1 = ndEk(son, 14),
    V = { bas, son, don, kisiler: U.map(u => ({ key: u.key, ad: u.ad, ilk: u.ilk, son: u.son })), nb: {}, yz: {}, izin: [], bos: [], istek: [], kilit: [], tatil: [], sinir: {}, sonTek: {}, pazarYok: [], paysiz: [], acil: [], devir0: (ylAyBelge(a0) || {}).devir || {} };
  const tek = {};
  for (const g of (S.ekG || new Map()).values()) {
    const t = g && g.tarih;
    if (!t || !K.has(g.uye) || t > g1) continue;
    if (EC_YOK.includes(g.tur)) {
      if (t >= g0 && !(haric && haric.has(g.uye + "|" + t))) V.izin.push([g.uye, t]);
      continue;
    }
    if (g.nb) {
      if (t < bas && ecWd(t) === 6) (tek[t] = tek[t] || []).push(g.uye);
      if (t >= g0) {
        (V.nb[t] = V.nb[t] || []).push(g.uye);
        if (g.el) V.kilit.push([g.uye, t]);
        if (g.acl) V.acil.push([g.uye, t]);
      }
    } else if (t >= g0) {
      if (g.yz) V.yz[t] = g.uye;
      else if (g.pb || g.pt) {
        /* gündüz görevi: o gün ve (24 saatlik nöbet ertesi sabah bittiği için) bir önceki gün nöbet yazılmaz */
        V.bos.push([g.uye, t], [g.uye, ndEk(t, -1)]);
      }
    }
  }
  for (const t of Object.keys(tek).sort()) if (tek[t].length === 1) V.sonTek[tek[t][0]] = t;
  for (const r of (S.ntL || new Map()).values())
    if (r && K.has(r.uye)) {
      /* kabul edilmiş yıllık izin çizelgede Yİ olarak durur; izin oradan silinince gün de açılır */
      for (const t of ntKabul(r)) if (t >= g0 && t <= g1 && !ntIzin(r, t) && !(haric && haric.has(r.uye + "|" + t))) V.bos.push([r.uye, t]);
      /* karar bekleyenler listeyi değiştirmez; yalnız düzeltme yapılırken o günlere yeni nöbet yazılmamaya çalışılır */
      for (const t of ntBekleyen(r)) if (t > gzToday() && t <= g1) V.istek.push([r.uye, t]);
    }
  /* onaylı değişimde verdiği gün kişiye kapalıdır: liste düzeltilirken ya da yeniden kurulurken geri yazılmasın */
  for (const r of (S.ndL || new Map()).values())
    if (r && r.durum === "onay")
      for (const [k, t] of [
        [r.a, r.ta],
        [r.b, r.tb]
      ])
        if (t && K.has(k) && t > gzToday() && t <= g1 && !loNbVar(ecUyeler().find(u => u.key === k), t)) V.bos.push([k, t]);
  /* pazar listesinde olmayanlar: kurulmuş ayda o günkü hâl, sonrasında kişinin şimdiki seçimi */
  for (let a = a0; a <= a1; a = ntAyEk(a, 1)) {
    const x = ylAyBelge(a);
    /* liste kurulduktan sonra ekibe eklenen o aydan borçlu başlamaz */
    if (x && Array.isArray(x.kisiler)) for (const u of U) if (!x.kisiler.includes(u.key)) V.paysiz.push([u.key, a]);
    if (x || a >= gzToday().slice(0, 7)) for (const k of x ? x.pazarYok || [] : U.filter(u => u.pazarYok).map(u => u.key)) V.pazarYok.push([k, a]);
  }
  for (let t = bas; t <= son; t = ndEk(t, 1)) if (ecTatil(t)) V.tatil.push(t);
  for (const k of Object.keys((S.gaI && S.gaI.liste) || {})) V.sinir[k] = gaSinir(...k.split("|"));
  return V;
}
/* listenin son günü (grupta nöbet yazılı en ileri tarih) */
function ylSonGun() {
  return ylSakla("sonGun", () => {
    const K = new Set(ecUyeler().filter(ylGrupMu).map(u => u.key));
    let s = "";
    for (const g of (S.ekG || new Map()).values()) if (g && g.nb && g.tarih > s && K.has(g.uye)) s = g.tarih;
    return s;
  });
}
/* veri değişmedikçe hesap saklanır */
function ylSakla(ad, f) {
  const B = [S.ekG, S.ntL, S.ekU, S.gaI, S.ayL, S.ndL, S.yayin, S.giris, S.ndVer, (S.ekG || { size: 0 }).size, gzToday()];
  if (!S._yl || S._yl.B.some((x, i) => x !== B[i])) S._yl = { B, m: new Map() };
  if (!S._yl.m.has(ad)) S._yl.m.set(ad, f());
  return S._yl.m.get(ad);
}
/* t gününü kapsayan mevcut liste modeli; artı/eksi hesabının başından listenin sonuna */
function ylModel(t) {
  const bas = ylTaban(t),
    son = ylSonGun();
  if (!son || son < t) return null;
  return ylSakla("m" + bas, () => NM.kur(ylVeri(bas, son, gzToday())));
}
/* ---------- motor → veritabanı ---------- */
/* karar ve izin kayıtları tek pakette gider: kural kararı reddederse (talep bu arada değişmiş) izin de yazılmaz ya da silinmez */
const ylPaket = W =>
  enqueue(W[0][0], () => {
    const b = FB.db.batch();
    for (const [yol, v] of W) v ? b.set(FB.db.doc(yol), v) : b.delete(FB.db.doc(yol));
    return b.commit();
  });
/* kabul edilen yıllık izin günü: çizelgede Yİ (izin bakiyesi buradan sayılır). tl: talepten doğdu; karar geri alınınca silinir.
   Otomatik planlanmayan grupta (şoför) o günkü nöbet kaydı durur, yerine kişi yazılana kadar Hazırla uyarır (ylAsili) */
function ylIzinKaydi(key, t) {
  const id = ecId(key, t),
    { id: _i, nb, pb, pt, el, acl, yz, pyok, gb, gt, ...kal } = S.ekG.get(id) || {},
    grup = ylGrupMu(ecUyeler().find(u => u.key === key)),
    v = { uye: key, tarih: t, ...kal, ...(!grup && nb && !yayinTaslak(t) ? { nb, pb, pt } : {}), tur: "y", tl: true };
  S.ekG.set(id, { id, ...v });
  return ["ekipGun/" + id, v];
}
/* karar geri alındı ya da izin artık kabul değil: talepten doğmuş Yİ silinir, altındaki nöbet kaydı (şoför) kalır */
function ylIzinSil(key, t) {
  const id = ecId(key, t),
    g = S.ekG.get(id);
  if (!g || g.tur !== "y" || !g.tl) return null;
  const { id: _i, tur, tl, ...v } = g,
    bos = !Object.keys(v).some(k => !["uye", "tarih"].includes(k));
  bos ? S.ekG.delete(id) : S.ekG.set(id, { id, ...v });
  return ["ekipGun/" + id, bos ? null : v];
}
/* u, t günü için yıllık izin istemiş ve reddedilmemiş mi */
const ylIzinIster = (u, t) => {
  const r = ntGet(t.slice(0, 7), u.key);
  return !!r && (r.gunler || []).includes(t) && ntIzin(r, t) && !(r.sonuc && r.sonuc[t] && r.sonuc[t].k !== "kabul");
};
/* t'den k yönünde (±1) yalnız bakiyeden düşmeyen günler (pazar, tatil) geçilerek bir izin gününe varılıyor mu: aradaki günler, yoksa null */
function ylAraYol(u, t, k, izinMi) {
  const o = [];
  for (let x = ndEk(t, k), i = 0; i < 9; x = ndEk(x, k), i++) {
    if (izinMi(x)) return o;
    if (izGun(x, (u.iz || {}).dus)) return null;
    o.push(x);
  }
  return null;
}
/* Y izin günlerine bitişik ara günler (iki yanı da izin): izne katılır, o gün nöbet yazılmaz. Personel çoğu kez pazarı işaretlemez */
function ylIzinAra(u, Y) {
  const S2 = new Set(Y),
    izinMi = t => S2.has(t) || loIzin(u, t) || ylIzinIster(u, t),
    o = new Set();
  for (const t of Y) for (const k of [-1, 1]) for (const x of ylAraYol(u, t, k, izinMi) || []) o.add(x);
  return [...o].filter(t => t > gzToday()).sort();
}
/* karar geri alınınca iki yanı artık izin olmayan ara günlerin kaydı da silinir (r: kişinin talebi) */
function ylAraSil(r) {
  const u = btUye(r),
    ara = t => !!(ecGun(r.uye, t) || {}).tl && !((ntGet(t.slice(0, 7), r.uye) || {}).gunler || []).includes(t),
    /* öteki ayın bekleyen izin talebi de izni sürdürür */
    izinMi = t => (loIzin(u, t) && !ara(t)) || (t.slice(0, 7) !== r.ay && ylIzinIster(u, t));
  return u
    ? [...S.ekG.values()]
        .filter(g => g && g.uye === r.uye && g.tarih.slice(0, 7) === r.ay && ara(g.tarih) && [-1, 1].some(k => !ylAraYol(u, g.tarih, k, izinMi)))
        .map(g => ylIzinSil(r.uye, g.tarih))
        .filter(Boolean)
    : [];
}
/* elle girilmiş izin, rapor ya da "gelmedi" kaydı: talep kararı onu değiştirmez */
const ylElleYok = (key, t) => {
  const g = ecGun(key, t);
  return !!g && EC_YOK.includes(g.tur) && !g.tl;
};
/* M: yeni liste · F: NM.fark çıktısı · el: elle yerleştirilen hücreler · ek: aynı işlemde yazılacak diğer belgeler [[yol, veri, önce]] ·
   izin: yıllık izni kabul edilen günler [[key, tarih]] */
function ylYaz(M, F, el, ek, izin) {
  const E = new Set((el || []).map(x => x.join("|"))),
    hucre = new Map(F.filter(f => f.t <= M.V.son).map(f => [f.key + "|" + f.t, f])),
    W = [];
  E.forEach(k => hucre.has(k) || hucre.set(k, { key: k.split("|")[0], t: k.split("|")[1] }));
  const D = NM.duz(M);
  S.ekG = S.ekG || new Map();
  /* yazılı-gelmez kayıtları kurala uydurulur: eksik olan yazılır, hakkı başkasına geçmiş bayat kayıt silinir
     (o gün izni, nöbeti ya da gündüz görevi olanın kaydına dokunulmaz) */
  for (const t of Object.keys(D))
    if (D[t].yz && D[t].nb.length && t > gzToday())
      for (const k of M.V.kisiler) {
        const g = S.ekG.get(ecId(k.key, t));
        if (k.key === D[t].yz ? !g || !(g.yz || g.tur || g.nb || g.pb || g.pt) : g && g.yz) hucre.set(k.key + "|" + t, { key: k.key, t });
      }
  /* izne çıkanın nöbeti başkasına geçtiyse izin kaydındaki eski nöbet bilgisi de düşer: izin sonradan silinirse nöbet geri gelmesin */
  for (const t of new Set(F.filter(f => f.ne === "nb+").map(f => f.t)))
    for (const k of M.V.kisiler) {
      const g = S.ekG.get(ecId(k.key, t));
      if (g && g.nb && EC_YOK.includes(g.tur)) hucre.set(k.key + "|" + t, { key: k.key, t });
    }
  /* nöbet saatleri: 12 saatlik bir nöbet el değiştirince de 12 saat kalır */
  const saat = {};
  for (const f of F)
    if (f.ne === "nb-") {
      const g = S.ekG.get(ecId(f.key, f.t));
      if (g && g.pb && g.pt) (saat[f.t] = saat[f.t] || []).push([g.pb, g.pt]);
    }
  for (const { key, t } of hucre.values()) {
    const id = ecId(key, t),
      eski = S.ekG.get(id) || null,
      nb = !!(D[t] && D[t].nb.includes(key)),
      yz = !nb && !!D[t] && D[t].yz === key,
      kal = {};
    if (eski) for (const k of ["gb", "gt", "tur", "tl", "pyok"]) if (eski[k] !== undefined) kal[k] = eski[k];
    /* kişinin o güne ait notu kalır; yalnız değişim işleminin kendi yazdığı not nöbetle birlikte düşer */
    const not = String((eski && eski.not) || "").split(" · ").filter((x, i, L) => !(x === "Değişim" || (L[i - 1] === "Değişim" && / yerine$/.test(x)))).join(" · ");
    if (not) kal.not = not;
    /* yazılı-gelmez olduğu pazara gündüz görevi girilmişse görev kalır */
    if (eski && !eski.nb && (eski.pb || eski.pt)) Object.assign(kal, { pb: eski.pb || "", pt: eski.pt || "" });
    /* izinli kişinin kaydı korunur; yalnız nöbet bilgisi düşer */
    let yeni = null;
    if (nb) {
      delete kal.pyok;
      delete kal.tur;
      delete kal.tl;
      const [pb, pt] = (eski && eski.nb && eski.pb && eski.pt && [eski.pb, eski.pt]) || (saat[t] || []).shift() || ["08:00", "08:00"];
      yeni = { uye: key, tarih: t, ...kal, nb: true, pb, pt, ...(E.has(key + "|" + t) || (eski && eski.el) ? { el: true } : {}), ...(eski && eski.nb && eski.acl ? { acl: true } : {}) };
    } else if (yz && !kal.tur && !kal.pb && !kal.pt) yeni = { uye: key, tarih: t, yz: true, ...kal };
    else if (Object.keys(kal).length) yeni = { uye: key, tarih: t, ...kal };
    if (!yeni && !eski) continue;
    W.push(["ekipGun/" + id, yeni]);
    if (yeni) S.ekG.set(id, { id, ...yeni });
    else S.ekG.delete(id);
  }
  /* aynı belge pakette iki kez geçerse sonuncusu geçerlidir: izin kaydı nöbetin silinmesinden sonra gelir */
  for (const [k, t] of izin || []) W.push(ylIzinKaydi(k, t));
  /* yayın sınırı ilk pakette, kayıtlardan önce gider: taslak bir an bile personele görünmesin */
  (ek || []).forEach(x => (x[0] === "ekipAyar/yayin" || x[2] ? W.unshift(x) : W.push(x)));
  S.ndVer = (S.ndVer || 0) + 1;
  const P = [];
  for (let i = 0; i < W.length; i += 400) {
    const b = FB.db.batch();
    W.slice(i, i + 400).forEach(([yol, v]) => (v ? b.set(FB.db.doc(yol), v) : b.delete(FB.db.doc(yol))));
    P.push(b.commit());
  }
  return { n: W.length, soz: Promise.all(P) };
}
/* pazar tek çalışanı gün formundan değişince (ör. hastalananın yerine gelen) ertesi pazarın yazılı-gelmez kaydı gerçekten
   çalışana geçer. Kaydı olan kişinin karşılığını almadığı başka bir pazarı varsa ona dokunulmaz. Yeni kişiyi döndürür */
function ylPazarDevir(t) {
  const s2 = ndEk(t, 7);
  if (ecWd(t) !== 6 || s2 <= gzToday()) return null;
  const G = ecUyeler().filter(u => !u.gizli && ylGrupMu(u) && ecAktif(u, s2.slice(0, 7))),
    yzV = (u, s) => !!(ecGun(u.key, s) || {}).yz,
    tek = G.filter(u => loNbVar(u, t)),
    eski = G.find(u => yzV(u, s2)),
    /* s pazarının hakkı: yazılıysa kullanılmıştır; önceki pazarı tek çalışmış ama o pazar kimseye yazılmamışsa (izindeydi) da geçmiştir */
    hakli = u => {
      for (let k = 1; k <= 8; k++) {
        const s = ndEk(s2, -7 * k);
        if (yzV(u, s) || (ndPazarTek(u, ndEk(s, -7)) && !G.some(x => yzV(x, s)))) return false;
        if (ndPazarTek(u, s)) return true;
      }
      return false;
    };
  if (tek.length !== 1 || yzV(tek[0], s2) || (eski && hakli(eski))) return null;
  const g2 = ecGun(tek[0].key, s2);
  /* ertesi pazarda kimsenin kaydı yoksa hak yalnız o pazarın listesi hazırsa yazılır */
  if (!eski && ((g2 && (g2.nb || g2.tur || g2.pb || g2.pt)) || !G.some(u => loNbVar(u, s2)))) return null;
  const yaz = (u, yz) => {
    const id = ecId(u.key, s2),
      { id: _i, yz: _y, ...o } = S.ekG.get(id) || { uye: u.key, tarih: s2 },
      v = yz ? { ...o, yz: true } : Object.keys(o).length > 2 ? o : null;
    v ? S.ekG.set(id, { id, ...v }) : S.ekG.delete(id);
    enqueue("ekipGun/" + id, () => (v ? S.db.doc("ekipGun/" + id).set(v) : S.db.doc("ekipGun/" + id).delete()));
  };
  if (eski) yaz(eski, false);
  if (!(g2 && (g2.nb || g2.tur || g2.pb || g2.pt))) yaz(tek[0], true);
  return tek[0];
}
/* yöneticinin gün aşırı istisnası: kişi × ay */
function ylIstisnaBelge(I, gerekce) {
  const k = ndKim(),
    L = { ...((S.gaI && S.gaI.liste) || {}) };
  for (const x of I) {
    const a = x.key + "|" + x.ay;
    L[a] = { n: Math.max(3, x.tip === "ga" ? x.sayi : 3, (L[a] && L[a].n) || 0), ger: String(gerekce || "").trim().slice(0, 300), ad: k.ad, kul: k.id, zaman: k.zaman };
  }
  S.gaI = { liste: L };
  return ["ekipAyar/gaIstisna", { liste: L }];
}

/* ---------- metin ---------- */
const ylAd = k => ylSakla("adlar", () => new Map(ecUyeler().map(u => [u.key, u.ad]))).get(k) || k;
const ylIlk = k => esc(String(ylAd(k)).split(" ")[0]);
const ylGn = t => `${+t.slice(8)} ${AYLAR[+t.slice(5, 7) - 1].slice(0, 3)} ${EC_GUN[ecWd(t)]}`;
function ylIhlalMetin(x) {
  const a = x.key ? ylAd(x.key) : "";
  return {
    eksik: () => `${ylGn(x.t)}: ${x.n} kişi nöbette, ${x.gerek} olmalı`,
    fazla: () => `${ylGn(x.t)}: ${x.n} kişi nöbette, ${x.gerek} olmalı`,
    izin: () => (x.yok ? `${a}: ${ylGn(x.t)} nöbeti var ama o ay ekipte değil` : `${a}: ${ylGn(x.t)} günü izinli`),
    bos: () => {
      const m = [x.t, ndEk(x.t, 1)].find(t => {
        const g = ecGun(x.key, t);
        return !!g && !g.nb && !g.yz && !!(g.pb || g.pt);
      });
      return m ? `${a}: ${ylGn(x.t)} nöbeti ${ylGn(m)} gündüz göreviyle çakışıyor` : `${a}: ${ylGn(x.t)} günü onaylı boş günü`;
    },
    bosluk: () => `${a}: ${ylGn(x.t)} nöbeti yazılı-gelmez olduğu hafta sonuna denk geliyor`,
    izin6: () => `${a}: ${ylGn(x.t)} nöbetiyle yazılı-gelmez izni ${x.gun} güne iniyor (en az ${NM.IZIN_GUN} olmalı)`,
    ardisik: () => `${a}: ${ylGn(x.t)} art arda nöbet`,
    ga: () => `${a}: ${AYLAR[+x.ay.slice(5) - 1]} ayında ${x.sayi}. kez gün aşırı (sınır ${gaSinir(x.key, x.ay)})`,
    gecis: () => `${a}: ay geçişinden sonra ${ylGn(x.t)} de gün aşırı`
  }[x.tip]();
}
/* değişiklik listesi: gün gün kim çıktı, kim girdi */
function ylFarkHTML(F) {
  const G = {};
  F.forEach(f => (G[f.t] = G[f.t] || []).push(f));
  const ad = L => L.map(f => `<b style="${kisiStil(f.key)}">${ylIlk(f.key)}</b>`).join(", ");
  return `<ul class="yl-fark">${Object.keys(G)
    .sort()
    .map(t => {
      const c = n => G[t].filter(f => f.ne === n),
        nb = c("nb-").length || c("nb+").length ? `<span>${ad(c("nb-")) || "—"} <i>→</i> ${ad(c("nb+")) || "boş"}</span>` : "",
        yz = c("yz+").length ? `<span class="yl-yz">yazılı, gelmez: ${ad(c("yz+"))}</span>` : "";
      return nb || yz ? `<li><time>${ylGn(t)}</time>${nb}${yz}</li>` : "";
    })
    .join("")}</ul>`;
}
/* gün aşırı sınırını aşanlar (yönetici istisnası ister) ve öteki kural dışılıklar */
const ylIst = I => I.filter(x => x.tip === "ga" || x.tip === "gecis"),
  ylDiger = I => I.filter(x => x.tip !== "ga" && x.tip !== "gecis");
/* istisna kutusu: yöneticiye gerekçe alanı, nöbet sorumlusuna açıklama */
const ylIstHTML = (I, ger) =>
  `<div class="yl-ist"><b>Gün aşırı sınırı aşılıyor · yönetici onayı gerekir</b><ul>${I.map(x => `<li>${esc(ylIhlalMetin(x))}</li>`).join("")}</ul>${
    ylYonetici()
      ? `<label class="fld" style="margin:0"><span>İstisna gerekçesi <small class="muted">· zorunlu (en az 5 karakter), kayda geçer</small></span><textarea class="in" rows="2" maxlength="300" data-ylger placeholder="ör. ekipte uzun rapor var">${esc(ger || "")}</textarea></label>`
      : `<p class="u-not">Bu sınırı yalnız yönetici esnetebilir. Yönetici aynı işlemi kendi hesabından onaylayabilir.</p>`
  }</div>`;
/* sonuç kutusu + (gerekirse) yönetici istisnası alanı */
function ylSonucHTML(r, ger) {
  let h = "";
  if (!r.ok) return `<ul class="nd-e"><li>${esc(r.neden || "Bu işlem yapılamıyor.")}</li></ul>`;
  h += r.fark.length
    ? `<p class="u-alt">Listede değişecekler <span>${new Set(r.fark.map(f => f.t)).size} gün</span></p>${ylFarkHTML(r.fark)}`
    : `<p class="nd-uy">✓ Liste değişmiyor; kişi o gün zaten nöbetli değil. Onaylanınca gün kapatılır.</p>`;
  if (r.ihlal.length) h += `<ul class="nd-e">${r.ihlal.map(x => `<li>${esc(ylIhlalMetin(x))}</li>`).join("")}</ul>`;
  if (r.istisna.length) h += ylIstHTML(r.istisna, ger);
  else if (r.fark.length && !r.ihlal.length && !(r.kalan && r.kalan.length)) h += `<p class="nd-uy">✓ Tüm kurallara uygun.</p>`;
  return h;
}
const ylGerOk = g => String(g || "").trim().length >= 5;

/* ---------- talepler: onay kuyruğu ----------
   Sağlık personelinin listesi kurulmamış aya ait talepleri toplanır, liste kurulurken birlikte karara bağlanır (sıra kuralı ancak öyle
   işler). Tek tek karar: listesi kurulmuş aylar, otomatik planlanmayan gruplar ve şimdiden bilinmesi gereken yıllık izinler */
const btBekGun = r => {
  const bug = gzToday();
  return (r.gunler || []).filter(t => t > bug && !(r.sonuc && r.sonuc[t])).sort();
};
function btTumu() {
  if (!ecYazar()) return [];
  const K = new Set(ecUyeler().filter(u => !u.gizli).map(u => u.key));
  return [...(S.ntL || new Map()).values()].filter(r => r && K.has(r.uye) && btBekGun(r).length).sort((a, b) => btBekGun(a)[0].localeCompare(btBekGun(b)[0]) || String(a.zaman || "").localeCompare(String(b.zaman || "")));
}
const btUye = r => ecUyeler().find(u => u.key === r.uye),
  btTek = r => !ylGrupMu(btUye(r)) || ylAyVar(r.ay),
  btKuyruk = () => btTumu().filter(btTek),
  btToplanan = () => btTumu().filter(r => !btTek(r));
/* talepte şu anda karar verilebilecek günler */
const btGunler = r => (btTek(r) ? btBekGun(r) : btBekGun(r).filter(t => ntIzin(r, t)));
const btKendi = r => (ndBen() || {}).key === r.uye;
/* sıradaki ayın talep süresi doldu ama listesi kurulmadı */
const ylSuresiDoldu = () => {
  const a = ylSiradaki();
  return a === gzToday().slice(0, 7) || (a === ntAyEk(gzToday().slice(0, 7), 1) && !ntAcik(a));
};
/* Hazırla simgesindeki sayı: karar bekleyen talepler (kendi talebi hariç) + listedeki kural dışı durumlar + kurulması gereken liste */
const ylBekleyen = () => {
  try {
    if (!ecYazar()) return 0;
    const hz = ylHazir(),
      dn = hz ? ylDenetim() : null;
    return btKuyruk().filter(r => !btKendi(r)).length + (dn ? dn.I.length : 0) + ylAsili().length + (dn && ylYonetici() && yayinBilgi().acele ? 1 : 0) + (hz && ylSuresiDoldu() ? 1 : 0);
  } catch (_) {
    return 0;
  }
};
function btHesap(f, r) {
  const G = btGunler(r).filter(t => !f.cik.has(t));
  if (!G.length) return null;
  const izin = G.filter(t => ntIzin(r, t));
  return ylSakla("bt" + r.id + G.join() + "|" + izin.join(), () => {
    const u = btUye(r),
      /* yazilan: Yİ kaydı yazılacak günler (aradaki pazar ve tatillerle) */
      ara = izin.length ? ylIzinAra(u, izin).filter(t => !G.includes(t)) : [],
      yazilan = [...izin, ...ara].filter(t => !ylElleYok(r.uye, t));
    /* şoför vb.: liste otomatik düzenlenmez, onay yalnız talebi sonuçlandırır */
    if (!ylGrupMu(u)) return { ok: true, bosListe: true, disi: true, G, izin, yazilan };
    const M = ylAyVar(r.ay) ? ylModel(G[0]) : null;
    if (!M) return { ok: true, bosListe: true, G, izin, yazilan };
    return { ...NM.talep(M, r.uye, [...G, ...ara], yazilan), G, izin, yazilan };
  });
}
/* istenen günlerin bir gün öncesinde nöbeti kalan günler */
const btArife = (x, key) => {
  const D = NM.duz(x.M);
  return x.G.map(t => ndEk(t, -1)).filter(t => !x.G.includes(t) && D[t] && D[t].nb.includes(key));
};
/* aynı gruptan o günlerde izinli, onaylı boş günlü ya da aynı günü isteyen kişiler */
function btAyni(r, G) {
  const u = btUye(r),
    o = [];
  for (const x of ecUyeler().filter(x => !x.gizli && x.key !== r.uye && ndAyniGrup(x, u))) {
    const q = ntGet(r.ay, x.key),
      L = G.filter(t => loIzin(x, t) || ntKabul(q).includes(t)),
      B = G.filter(t => !L.includes(t) && ntBekleyen(q).includes(t)),
      gun = L => L.map(t => +t.slice(8)).join(", ");
    if (L.length) o.push(`${esc(x.ad)} ${gun(L)} (kapalı)`);
    if (B.length) o.push(`${esc(x.ad)} ${gun(B)} (istiyor)`);
  }
  return o;
}
function btKartHTML(r) {
  const u = btUye(r) || { key: r.uye, ad: r.ad },
    G = btBekGun(r),
    K = btGunler(r),
    tek = btTek(r),
    f = S.btF && S.btF.id === r.id ? S.btF : null,
    kendi = btKendi(r),
    cip = t => {
      const nb = loNbVar(u, t),
        ac = K.includes(t),
        sec = ac && (!f || !f.cik.has(t)),
        tur = ntTur(r, t);
      return `<button type="button" class="bt-g${sec ? " on" : ""}${nb ? " nb" : ""} t-${tur || "yok"}" data-act="btGun" data-id="${esc(r.id)}" data-t="${esc(t)}" aria-pressed="${sec}" title="${nb ? "O gün nöbetli" : "O gün nöbeti yok"}"${f && ac ? "" : " disabled"}><b>${+t.slice(8)} ${AYLAR[+t.slice(5, 7) - 1].slice(0, 3)}</b><small>${EC_GUN[ecWd(t)]} · ${esc(NT_TUR[tur].ad)}${tek ? ` · ${nb ? "nöbetli" : "boş"}` : ""}</small></button>`;
    };
  let h = `<div class="bt-k${f ? " ac" : ""}"><div class="bt-ust">${uAv(u)}<span class="u-li-m"><strong>${esc(u.ad)}</strong><small>${r.not ? "“" + esc(r.not) + "” · " : ""}${ndSaat(r.zaman)}</small></span>${f || !K.length ? "" : `<button type="button" class="btn sm${tek ? " pri" : ""}" data-act="btAc" data-id="${esc(r.id)}">${tek ? "İncele" : "İzni şimdiden karara bağla"}</button>`}</div><div class="bt-gl">${G.map(cip).join("")}</div>`;
  if (f) {
    const x = btHesap(f, r),
      kapat = `<button type="button" class="btn" data-act="btKapat">Kapat</button>`;
    /* karar, ekranda gösterilen sonuca verilir (btOnay bunu denetler) */
    f.x = x;
    if (kendi) h += `<p class="u-not">Kendi talebinizi onaylayamazsınız; başka bir yetkili onaylamalı.</p><div class="adder bt-ey">${kapat}</div>`;
    else if (!x) h += `<p class="u-not">Karar vermek için en az bir gün seçin.</p><div class="adder bt-ey">${kapat}</div>`;
    else {
      const nbL = x.disi ? x.G.filter(t => loNbVar(u, t)) : [];
      h += x.disi
        ? `<p class="u-not">Bu grubun listesi otomatik düzenlenmiyor.${x.izin.length ? " Onaylanan yıllık izin çizelgeye Yİ olarak işlenir." : ""}</p>${nbL.length ? `<p class="yl-uy">${nbL.map(ylGn).join(", ")} günü nöbeti var. Onayladıktan sonra bu günlere başka kişi yazın.</p>` : ""}`
        : x.bosListe
          ? `<p class="nd-uy">✓ Bu ayın listesi henüz kurulmadı. Onaylanan izin çizelgeye işlenir, liste bu günlere nöbet yazmadan kurulur.</p>`
          : ylSonucHTML(x, f.ger);
      const ayni = x.disi || x.bosListe ? btAyni(r, x.G) : [];
      if (ayni.length) h += `<p class="u-not">Aynı günlerde: ${ayni.join(" · ")}</p>`;
      if (x.izin.length) {
        const z = izHesap(u, gzToday()),
          n = x.izin.reduce((a, t) => a + izGun(t, (u.iz || {}).dus), 0);
        h += `<p class="${z.var && n > z.kalan - z.plan ? "yl-uy" : "u-not"}">Yıllık izin: ${izG(n)} gün düşer${z.var ? `, kalan ${izG(z.kalan - z.plan)} gün` : "; izin bakiyesi girilmemiş"}.</p>`;
      }
      const arife = x.ok && x.M ? btArife(x, r.uye) : [];
      if (arife.length) h += `<p class="u-not">Bilgi: ${esc(ylIlk(r.uye))} ${arife.map(ylGn).join(", ")} nöbetinde; bu nöbet istenen günün sabahı 08:00'de biter.</p>`;
      const ist = x.ok && !x.bosListe && x.istisna.length,
        engel = !x.ok || (!x.bosListe && x.ihlal.length) || (ist && !ylYonetici());
      h += `<div class="adder bt-ey"><button type="button" class="btn pri" data-act="btOnay" data-id="${esc(r.id)}"${engel || (ist && !ylGerOk(f.ger)) ? " disabled" : ""}${ist && !engel ? " data-ylbekle" : ""}>${ist ? "İstisnayı onayla, listeyi güncelle" : x.bosListe || !x.ok || !x.fark.length ? "Onayla" : "Onayla, listeyi güncelle"}</button><button type="button" class="btn dng${S.arm === "bt:" + r.id ? " arm" : ""}" data-act="btRed" data-id="${esc(r.id)}">${S.arm === "bt:" + r.id ? "Reddedilsin mi?" : "Reddet"}</button>${kapat}</div>`;
    }
  }
  return h + `</div>`;
}
function btKuyrukHTML() {
  const L = btKuyruk(),
    T = btToplanan(),
    gun = T.reduce((a, r) => a + btBekGun(r).length, 0);
  return (
    (L.length ? `<div class="bt-l">${L.map(btKartHTML).join("")}</div>` : `<p class="u-not">Tek başına karar bekleyen talep yok.</p>`) +
    (T.length ? `<details class="u-bosk"${S.btF && T.some(r => r.id === S.btF.id) ? " open" : ""}><summary>Toplanan talepler (${new Set(T.map(r => r.uye)).size} kişi, ${gun} gün)</summary><p class="u-not">Ayın listesi kurulurken hepsi birlikte değerlendirilir. Yalnız yıllık izin şimdiden karara bağlanabilir.</p><div class="bt-l">${T.map(btKartHTML).join("")}</div></details>` : "") +
    btKararHTML()
  );
}
/* karar verilmiş gelecek günler: yanlış karar geri alınabilir (gün yeniden bekleyen olur; liste kendiliğinden değişmez) */
function btKararHTML() {
  const bug = gzToday(),
    L = [...(S.ntL || new Map()).values()]
      .map(r => ({ r, G: (r.gunler || []).filter(t => t > bug && r.sonuc && r.sonuc[t]).sort() }))
      .filter(x => x.G.length && !btKendi(x.r))
      .sort((a, b) => a.G[0].localeCompare(b.G[0]));
  if (!L.length) return "";
  return `<details class="u-bosk"${S.arm && S.arm.startsWith("btg:") ? " open" : ""}><summary>Karar verilenler (${L.reduce((a, x) => a + x.G.length, 0)} gün)</summary><ul class="yl-il">${L.map(
    ({ r, G }) =>
      `<li><b>${esc(ylAd(r.uye) === r.uye ? r.ad || "" : ylAd(r.uye))}</b>${ntSatirlar(r, G)
        .map(({ k: s, tur, L }) => {
          const t = L.join(),
            arm = S.arm === `btg:${r.id}|${t}`;
          return `<div class="bt-kr"><span class="st st-${s.k === "kabul" ? "ok" : "crit"}">${L.length > 1 ? `${ylGn(L[0])} – ${ylGn(L[L.length - 1])}` : ylGn(L[0])} · ${esc(NT_TUR[tur].ad)} · ${s.k === "kabul" ? "onaylandı" : "reddedildi"}</span><small>${esc(s.n || "")}</small><button type="button" class="btn sm${arm ? " arm" : ""}" data-act="btGeri" data-id="${esc(r.id)}" data-t="${esc(t)}">${arm ? "Karar geri alınsın mı?" : "Kararı geri al"}</button></div>`;
        })
        .join("")}</li>`
  ).join("")}</ul></details>`;
}
/* talebin kaydına gün gün karar yazar */
function btKarar(r, G, k, n) {
  const { id, ...d } = r,
    kim = ndKim(),
    sonuc = { ...(d.sonuc || {}) };
  G.forEach(t => (sonuc[t] = { k, n: typeof n === "function" ? n(t) : n || "", ad: kim.ad, zaman: kim.zaman }));
  const y = { ...d, sonuc };
  S.ntL.set(id, { id, ...y });
  return ["nobetTalep/" + id, y];
}

/* ---------- yan panel: yer değiştirme ---------- */
const ydModel = f => ylModel(f.tb && f.tb < f.t ? f.tb : f.t);
/* her aday için kısa durum (s: sıralama; küçük olan iyi) */
function ydDurum(r) {
  if (!r.ok) return { c: "crit", x: r.neden, s: 9 };
  const sert = r.ihlal.find(x => x.tip === "izin" || x.tip === "ardisik"),
    yum = r.ihlal[0];
  if (sert) return { c: "crit", x: { izin: "izinli", ardisik: "art arda" }[sert.tip], s: 5 };
  if (yum) return { c: "warn", x: { bosluk: "6 gün izni bozulur", izin6: "6 gün izni bozulur", bos: "onaylı boş günü" }[yum.tip] || "kural dışı", s: 3 };
  if (r.istisna.length) return { c: "warn", x: "gün aşırı sınırı", s: 2 };
  return { c: "ok", x: "uygun", s: 0 };
}
/* tam: yalnız olduğu gibi uyanlar değil, çevredeki nöbetler az oynatılınca uyanlar da aranır */
function ydAdaylar(f, tam) {
  return ylSakla(["yd", f.a, f.t, f.mod, !!tam].join("|"), () => {
    const M = ylModel(f.t);
    if (!M) return [];
    const D = NM.duz(M),
      pz = ecWd(f.t) === 6,
      O = [];
    for (const k of M.V.kisiler) {
      if (k.key === f.a) continue;
      if (f.mod === "ver") {
        O.push({ b: k.key, uz: 0 });
        continue;
      }
      for (let i = -35; i <= 35; i++) {
        const t = ndEk(f.t, i);
        if (t > gzToday() && t !== f.t && D[t] && D[t].nb.includes(k.key)) O.push({ b: k.key, tb: t, uz: Math.abs(i), pz: pz && ecWd(t) === 6 });
      }
    }
    const M2 = x => (x.tb ? ydModel({ t: f.t, tb: x.tb }) : M),
      is = x => ({ a: f.a, ta: f.t, b: x.b, tb: x.tb });
    O.forEach(x => Object.assign(x, M2(x) ? ydDurum(NM.elle(M2(x), is(x))) : { s: 9 }));
    /* olduğu gibi kurala uymayanlar: çevredeki nöbetler az oynatılınca uyuyor mu (hızlı deneme; seçilince tam hesaplanır).
       Pazar nöbetinde bütün pazarlar, ötekilerde en yakın günler denenir */
    const dene = O.filter(x => x.s && x.s < 9).sort((a, b) => !!b.pz - !!a.pz || a.uz - b.uz);
    dene.slice(0, tam ? Math.max(16, dene.filter(x => x.pz).length + 6) : 0).forEach(x => {
      const r = NM.elle(M2(x), is(x), true, 12000),
        y = ydDurum(r);
      if (y.s >= x.s) return;
      const al = r.fark.find(q => q.key === f.a && q.ne === "nb+" && q.t !== x.tb);
      Object.assign(x, y.s ? y : { c: "ok", x: "düzenlemeyle uygun", s: 1 }, { al: al && al.t });
    });
    /* art arda ya da izinli güne denk gelenler takas listesinde gösterilmez */
    /* pazarın karşılığı önce pazardır: kişi başı pazar sayısı bozulmaz */
    const sira = x => (x.pz && x.s <= 1 ? -1 : x.s);
    return O.filter(x => x.s < (f.mod === "ver" ? 9 : 5)).sort((a, b) => sira(a) - sira(b) || a.s - b.s || a.uz - b.uz);
  });
}
function ydSonuc(f) {
  return ylSakla(["yds", f.a, f.t, f.b, f.tb || ""].join("|"), () => {
    const M = ydModel(f);
    return M ? NM.elle(M, { a: f.a, ta: f.t, b: f.b, tb: f.tb }, true) : { ok: false, neden: "Bu gün için liste yok." };
  });
}
function ydHTML() {
  const f = S.yd;
  if (!f) return "";
  const t = f.t,
    U = ecUyeler().filter(u => !u.gizli && ecAktif(u, t.slice(0, 7))),
    G = U.filter(ylGrupMu),
    nb = G.filter(u => loNbVar(u, t)),
    yz = G.filter(u => (ecGun(u.key, t) || {}).yz),
    diger = U.filter(u => !ylGrupMu(u) && loNbVar(u, t)),
    yazar = ecYazar() && t > gzToday(),
    tat = ecTatil(t);
  let h = `<header class="yp-b"><div><h2>${+t.slice(8)} ${AYLAR[+t.slice(5, 7) - 1]} ${U_GUN_UZ[ecWd(t)]}</h2><p>${tat ? esc(tat) + " · " : ""}${ecWd(t) === 6 ? "Pazar · tek nöbetçi" : "İki nöbetçi"}</p></div><button type="button" class="u-ib" data-act="ydKapat" aria-label="Kapat">×</button></header><div class="yp-i">`;
  h += nb.length
    ? `<ul class="yp-l">${nb
        .map(
          u =>
            `<li class="${f.a === u.key ? "on" : ""}">${uAv(u)}<span class="u-li-m"><strong>${esc(u.ad)}</strong><small>${(x => esc(x.etiket + (x.etiket === "24 saat nöbet" ? "" : ` ${x.saat}`)))(uGun(u, t) || { etiket: "Nöbet", saat: "" })}${(ecGun(u.key, t) || {}).el ? " · elle yerleştirildi" : ""}</small></span>${yazar ? `<button type="button" class="btn sm${f.a === u.key ? "" : " pri"}" data-act="ydSec" data-k="${esc(u.key)}">${f.a === u.key ? "Vazgeç" : "Yer değiştir"}</button>` : ""}</li>`
        )
        .join("")}</ul>`
    : `<p class="u-not">Bu gün için sağlık personeli nöbeti yok.${yazar ? ` <button type="button" class="lk-link" data-act="ylGunAc" data-t="${t}">Günü aç, kişi ekle</button>` : ""}</p>`;
  if (yazar && nb.length && nb.length < (ecWd(t) === 6 ? 1 : LO_GRUP[0].gun)) h += `<p class="u-not">Bu günde bir kişi eksik. <button type="button" class="lk-link" data-act="ylGunAc" data-t="${t}">Günü aç, kişi ekle</button></p>`;
  if (yz.length) h += `<p class="u-not">Yazılı, gelmez: <b>${yz.map(u => esc(u.ad)).join(", ")}</b> · bu pazarı içeren en az 6 gün nöbeti yok</p>`;
  if (diger.length) h += `<p class="u-not">Diğer nöbet: ${diger.map(u => `${esc(u.ad)} (${esc(u.unvan)})`).join(", ")}</p>`;
  if (!yazar && ecYazar()) h += `<p class="u-not">Geçmiş ve bugünkü nöbet buradan değiştirilemez.</p>`;
  if (f.a && yazar && !ylHazir()) h += `<p class="u-not yl-bek">Kayıtlar yükleniyor…</p>`;
  else if (f.a && yazar) {
    h += `<div class="u-seg" role="tablist"><button type="button" role="tab" aria-selected="${f.mod !== "ver"}" class="${f.mod !== "ver" ? "on" : ""}" data-act="ydMod" data-v="takas">Karşılıklı değiş</button><button type="button" role="tab" aria-selected="${f.mod === "ver"}" class="${f.mod === "ver" ? "on" : ""}" data-act="ydMod" data-v="ver">Nöbeti devret</button></div>`;
    if (!f.b) {
      const L = ydAdaylar(f, f.tam),
        goster = f.hep ? L : L.slice(0, 12);
      h += `<p class="u-alt">${f.mod === "ver" ? "Kime devredilecek" : `${ylIlk(f.a)} hangi nöbeti alsın`} <span>${L.length}</span></p>`;
      h += L.length
        ? `<ul class="yp-l">${goster
            .map(
              x =>
                `<li><button type="button" class="yp-a" data-act="ydHedef" data-k="${esc(x.b)}" data-t="${x.tb || ""}">${uAv({ key: x.b, ad: ylAd(x.b) })}<span class="u-li-m"><strong>${esc(ylAd(x.b))}</strong><small>${x.tb ? ylGn(x.tb) + " nöbetiyle" : x.al ? `${ylIlk(f.a)} yerine ${ylGn(x.al)} nöbetini alır` : "karşılıksız devir"}</small></span><span class="st st-${x.c}">${esc(x.x)}</span></button></li>`
            )
            .join("")}</ul>${L.length > goster.length ? `<button type="button" class="btn" data-act="ydHep">Tümünü göster (${L.length})</button>` : ""}`
        : f.tam ? `<p class="u-not">Uygun seçenek bulunamadı.</p>` : "";
      if (!f.tam) h += `<p class="u-not yl-bek">Listeyi az düzenleyerek uyan seçenekler aranıyor…</p>`;
    } else {
      const r = (f.x = ydSonuc(f)),
        sert = !r.ok || r.ihlal.some(x => ["izin", "ardisik", "eksik", "fazla"].includes(x.tip)),
        yum = r.ok && !sert && r.ihlal.length,
        ist = r.ok && r.istisna.length,
        engel = sert || (ist && !ylYonetici());
      h += `<p class="yp-oz"><b>${esc(ylAd(f.a))}</b> ${ylGn(f.t)} <i>⇄</i> <b>${esc(ylAd(f.b))}</b> ${f.tb ? ylGn(f.tb) : "(devir)"}</p>${ylSonucHTML(r, f.ger)}`;
      h += `<div class="adder bt-ey"><button type="button" class="btn pri" data-act="ydUygula"${engel || (ist && !ylGerOk(f.ger)) ? " disabled" : ""}${ist && !engel ? " data-ylbekle" : ""}>${ist ? "İstisnayı onayla ve uygula" : yum ? "Yine de uygula" : "Uygula"}</button><button type="button" class="btn" data-act="ydGeri">Başka seçenek</button></div>`;
    }
  }
  return h + `</div>`;
}
/* yan panel #main dışında durur (masaüstünde sağda 440 px, telefonda alttan açılır) */
function ydCiz(zorla) {
  let e = document.getElementById("yan");
  if (!e) {
    e = document.createElement("aside");
    e.id = "yan";
    e.setAttribute("role", "dialog");
    e.setAttribute("aria-label", "Gün ayrıntısı");
    e.tabIndex = -1;
    const a = document.createElement("div");
    a.id = "yan-arka";
    a.dataset.act = "ydKapat";
    document.body.append(a, e);
  }
  const a = document.activeElement;
  if (!zorla && a && a.tagName === "TEXTAREA" && e.contains(a)) return;
  const h = ydHTML(),
    ac = !!h;
  document.documentElement.classList.toggle("yan-acik", ac);
  if (e._h === h) return;
  const ust = (e.querySelector(".yp-i") || {}).scrollTop || 0,
    yeni = ac && !e._h;
  e._h = h;
  e.innerHTML = h;
  e.inert = !ac;
  if (yeni) e.focus({ preventScroll: true });
  const i = e.querySelector(".yp-i");
  if (i && !zorla) i.scrollTop = ust;
}
{
  const _r = render;
  render = function () {
    _r.apply(this, arguments);
    try {
      if (S.loaded && typeof ekIste === "function") ekIste();
      if (S.yd && !kulHak("nb")) S.yd = null;
      ydCiz(S._ydZ);
    } catch (e) {
      console.error(e);
    }
    S._ydZ = false;
  };
}

/* ---------- Çizelge › Yıl ---------- */
function ylYil() {
  if (!S.ylY) S.ylY = +(ylSonGun() || gzToday()).slice(0, 4);
  return S.ylY;
}
function ylOzetTablo(O, aylar) {
  const ay = aylar ? Array.from({ length: 12 }, (_, i) => i) : [];
  return `<div class="av-tw"><table class="av-t"><thead><tr><th>Kişi</th><th>Nöbet</th><th title="Yazılı, gelmez: pazar çalışanın ertesi pazarı da nöbet sayılır">Y. gelmez</th><th title="Nöbet + yazılı-gelmez pazar">Sayılan</th><th>Cmt</th><th>Pazar</th><th>Tatil</th><th>Gün aşırı</th><th>Ort. ara</th>${ay.map(i => `<th class="av-ay">${AYLAR[i].slice(0, 3)}</th>`).join("")}</tr></thead><tbody>${O.map(
    o =>
      `<tr><td><span class="yl-kn" style="${kisiStil(o.key)}"></span><b>${esc(o.ad)}</b></td><td><b>${o.n}</b></td><td>${o.yz}</td><td><b>${o.say}</b></td><td>${o.cmt}</td><td>${o.paz}</td><td>${o.tat}</td><td>${o.ga}</td><td>${o.ara.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} gün</td>${ay
        .map(i => `<td class="av-ay">${Object.entries(o.aylar).reduce((a, [k, n]) => a + (+k.slice(5) === i + 1 ? n : 0), 0) || "—"}</td>`)
        .join("")}</tr>`
  ).join("")}</tbody></table></div>`;
}
/* 12 ay (ya da yalnız tekAy) takvimi: D = {t:{nb,yz}} */
function ylTakvimHTML(Y, D, kisi, tikla, tekAy) {
  const bug = gzToday();
  let h = `<div class="yl-aylar">`;
  for (let m = tekAy || 1; m <= (tekAy || 12); m++) {
    const ay = `${Y}-${String(m).padStart(2, "0")}`,
      n = new Date(Y, m, 0).getDate(),
      dolu = Array.from({ length: n }, (_, i) => ecT(ay, i + 1)).some(t => D[t] && D[t].nb.length);
    h += `<section class="yl-ay${dolu ? "" : " yok"}"><h4>${AYLAR[m - 1]}${tikla && yayinTaslak(ay + "-01") ? `<small class="yy-r">${ecYazar() ? (dolu ? "taslak" : "") : "yayınlanmadı"}</small>` : ""}</h4><div class="yl-tk">${EC_GUN.map(g => `<span class="yl-g0">${g}</span>`).join("")}${"<span></span>".repeat(ecWd(ay + "-01"))}`;
    for (let d = 1; d <= n; d++) {
      const t = ecT(ay, d),
        x = D[t] || { nb: [] },
        w = ecWd(t),
        tt = ecTatil(t),
        ben = kisi && x.nb.includes(kisi),
        yz = kisi && x.yz === kisi;
      const ti = `${+d} ${AYLAR[m - 1]} ${U_GUN_UZ[w]}${tt ? " · " + tt : ""}: ${x.nb.map(ylAd).join(", ") || "nöbetçi yok"}${x.yz ? " · yazılı, gelmez: " + ylAd(x.yz) : ""}`;
      h += `<button type="button" class="yl-g${w === 6 ? " pz" : w === 5 ? " ct" : ""}${tt ? " tat" : ""}${t === bug ? " bug" : ""}${t < bug ? " ge" : ""}${kisi && !ben ? " sn" : ""}${yz ? " yz" : ""}"${tikla ? ` data-act="ydAc" data-t="${t}"` : " disabled"} title="${esc(ti)}" aria-label="${esc(ti)}"><b>${d}</b><span>${x.nb.map(k => `<i style="${kisiStil(k)}"${kisi && k !== kisi ? ' class="sn"' : ""}>${esc(String(ylAd(k)).slice(0, 2).toLocaleUpperCase("tr"))}</i>`).join("")}</span></button>`;
    }
    h += `</div></section>`;
  }
  return h + `</div>`;
}
function ylKayittan(Y) {
  return ylSakla("kayit" + Y, () => {
    const U = ecUyeler().filter(ylGrupMu),
      K = new Set(U.map(u => u.key)),
      gizli = new Set(U.filter(u => u.gizli).map(u => u.key)),
      bug = gzToday(),
      D = {};
    for (const g of (S.ekG || new Map()).values()) {
      /* çizelgeden çıkarılan kişinin geçmişi durur, gelecekteki nöbetleri sayılmaz */
      if (g && gizli.has(g.uye) && g.tarih > bug) continue;
      if (!g || !K.has(g.uye) || String(g.tarih).slice(0, 4) !== String(Y) || EC_YOK.includes(g.tur)) continue;
      const x = (D[g.tarih] = D[g.tarih] || { nb: [], yz: null });
      if (g.nb) x.nb.push(g.uye);
      else if (g.yz) x.yz = g.uye;
    }
    return D;
  });
}
function ylPazarHTML(D, Y, kisi) {
  const P = Object.keys(D)
    .filter(t => ecWd(t) === 6 && t.slice(0, 4) === String(Y) && D[t].nb.length)
    .sort();
  if (!P.length) return "";
  const bug = gzToday();
  return `<ol class="yl-pz">${P.map(t => {
    const b = kisi && !D[t].nb.includes(kisi) && D[t].yz !== kisi;
    return `<li class="${t < bug ? "ge" : ""}${b ? " sn" : ""}"><time>${+t.slice(8)} ${AYLAR[+t.slice(5, 7) - 1].slice(0, 3)}</time><span>${D[t].nb.map(k => `<b style="${kisiStil(k)}">${ylIlk(k)}</b>`).join(", ")}</span><small>${D[t].yz ? ylIlk(D[t].yz) + " yazılı, gelmez" : ""}</small></li>`;
  }).join("")}</ol>`;
}
/* ---------- yıllık nöbet sayıları ----------
   Her kişinin ay ay yazılacağı sayı baştan bellidir (NM.hedef): kurulmuş aylarda gerçekleşen, ilerideki aylarda plan. Plandan fazla yazılan
   ertesi ay o kadar eksik yazılır. Personel, yayınlanmamış ayı plan olarak görür */
function ylDagilim(Y) {
  const bu = gzToday().slice(0, 7),
    duzen = ylIlkAy(Y + "-12"),
    /* bu yıl henüz ay kurulmadıysa plan, sıradaki aydan başlar */
    ilk = ylTabanAy(duzen) || (String(Y) > bu.slice(0, 4) ? Y + "-01" : ylSiradaki().slice(0, 4) === String(Y) ? ylSiradaki() : null);
  if (!ilk) return null;
  return ylSakla("dagilim" + Y, () => {
    let acik = ilk;
    while (acik.slice(0, 4) === String(Y) && ylAyVar(acik) && !yayinGizli(acik + "-01")) acik = ntAyEk(acik, 1);
    const V = ylVeri(ilk + "-01", Y + "-12-31", ndEk(acik + "-01", -1));
    if (!V.kisiler.length) return null;
    V.tahmin = true;
    if (ecYazar() && !ylAyBelge(ilk) && ylKapanisVar(ilk + "-01") && ylYuklu(ylTaban(ylOnceki(ilk + "-01") + "-01"), aySonu(ylOnceki(ilk + "-01")), true)) V.devir0 = ylKapanis(ilk + "-01");
    return { ilk, acik, L: NM.dagilim(NM.kur(V)), pz: new Set(V.pazarYok.filter(x => x[1] === (acik.slice(0, 4) === String(Y) ? acik : Y + "-12")).map(x => x[0])) };
  });
}
const ylArti = n => (n > 0 ? "+" + n : n < 0 ? "−" + -n : "0");
function ylDagilimHTML(Y) {
  const G = ylDagilim(Y);
  if (!G) return "";
  const A = Object.keys(G.L[0].aylar).filter(a => a >= G.ilk),
    ben = (uBen() || {}).key,
    topla = (o, f) => A.reduce((t, a) => t + f(o.aylar[a]), 0);
  return `<section class="u-kart"><div class="u-kart-b"><h3>Yıllık nöbet sayıları</h3></div><p class="u-not">Koyu sayılar kurulmuş ayların, açık renkliler ilerideki ayların planı. Pazar tek çalışanın yazılıp gelmediği ertesi pazar da sayılır: <b>8+1</b>, 8 nöbet tuttu, 1 pazar yazıldı demektir. Plandan fazla yazılan ertesi ay o kadar eksik yazılır.</p>
    <div class="av-tw"><table class="av-t yd-t"><thead><tr><th>Kişi</th>${A.map(a => `<th class="av-ay">${AYLAR[+a.slice(5) - 1].slice(0, 3)}</th>`).join("")}<th title="Kurulmuş aylarda sayılan + ilerideki ayların planı">Toplam</th><th title="Kurulmuş aylarda gerçekten tutulan">Tutulan</th><th title="Plana göre fazla (+) ya da eksik (−); sonraki aya aktarılır">Artı/eksi</th></tr></thead><tbody>${G.L.map(
      o =>
        `<tr class="${o.key === ben ? "ben" : ""}"><td><span class="yl-kn" style="${kisiStil(o.key)}"></span><b>${esc(o.ad)}</b>${G.pz.has(o.key) ? ' <small class="muted">pazarsız</small>' : ""}</td>${A.map(a => {
          const x = o.aylar[a];
          return `<td class="av-ay${x.acik ? " pl" : ""}">${x.acik ? x.hedef : x.yz ? `${x.nb}<small>+${x.yz}</small>` : x.nb}</td>`;
        }).join("")}<td><b>${topla(o, x => (x.acik ? x.hedef : x.say))}</b></td><td>${topla(o, x => (x.acik ? 0 : x.nb))}</td><td class="${o.devir ? "dv" : ""}">${ylArti(o.devir)}</td></tr>`
    ).join("")}</tbody></table></div></section>`;
}
function ylGorunumHTML() {
  const Y = ylYil(),
    bug = gzToday();
  const yuklu = ylYuklu(`${Y}-01-01`, `${Y}-12-31`),
    D = ylKayittan(Y),
    T = Object.keys(D).filter(t => D[t].nb.length).sort(),
    U = ecUyeler().filter(u => ylGrupMu(u) && !u.gizli && T.some(t => D[t].nb.includes(u.key)));
  let h = `<div class="u-ay"><button type="button" class="u-ib" data-act="ylYilGit" data-d="-1" aria-label="Önceki yıl">${uSvg(U_IC.sol, 2.2)}</button><b>${Y}</b><button type="button" class="u-ib" data-act="ylYilGit" data-d="1" aria-label="Sonraki yıl">${uSvg(U_IC.sag, 2.2)}</button></div>`;
  if (!yuklu) return h + YL_YUK;
  h += ylEksikHTML(`${Y}-01-01`, `${Y}-12-31`);
  if (!T.length && !ylYuklu(`${Y}-01-01`, `${Y}-12-31`, true)) return h;
  if (!T.length && yayinGizli(`${Y}-12-31`)) return h + yayinYokHTML(String(Y)) + ylDagilimHTML(Y);
  if (!T.length)
    return h + `<section class="u-kart u-bos">${uSvg(U_IC.cizelge)}<p>${Y} için kurulmuş liste yok. Liste, talepler toplandıktan sonra ay ay kurulur.</p>${ecYazar() ? `<button type="button" class="btn pri" data-act="uSekme" data-s="hazirla">Liste hazırlamaya git</button>` : ""}</section>` + ylDagilimHTML(Y);
  const M = ylSakla("ozet" + Y, () => NM.kur(ylVeri(T[0].slice(0, 7) + "-01", T[T.length - 1], bug < T[0] ? ndEk(T[0], -1) : bug))),
    O = NM.ozet(M).filter(o => o.n),
    n = O.map(o => o.n),
    sirada = T.find(t => t >= bug && ecWd(t) === 6),
    ben = (uBen() || {}).key,
    kisi = S.ylK === undefined ? null : S.ylK;
  if (yayinGizli(`${Y}-12-31`)) h += `<p class="u-not">${ntAyAd(yayinSon().slice(0, 7))} sonuna kadar yayınlanan bölüm gösteriliyor.</p>`;
  if (ecYazar() && T.some(yayinTaslak)) h += `<section class="u-kart yy-k"><div class="u-kart-b"><h3>Taslak liste</h3></div>${yayinHTML()}</section>`;
  h += `<section class="av-hero"><p>${uSvg(U_IC.cizelge)} ${Y} nöbet listesi · sağlık personeli</p><strong>${T.reduce((a, t) => a + D[t].nb.length, 0).toLocaleString("tr-TR")} nöbet</strong><div class="av-form"><span>Kişi başı tutulan <b>${Math.min(...n) === Math.max(...n) ? n[0] : Math.min(...n) + "–" + Math.max(...n)}</b></span><span>Pazar <b>${T.filter(t => ecWd(t) === 6).length}</b></span>${sirada ? `<span>Sıradaki pazar <b>${ylGn(sirada)} · ${D[sirada].nb.map(ylIlk).join(", ")}</b></span>` : ""}</div></section>`;
  h += `<div class="yl-suz" role="group" aria-label="Kişiye göre vurgula"><button type="button" class="chip${kisi ? "" : " on"}" data-act="ylKisi" data-k="">Herkes</button>${U.map(u => `<button type="button" class="chip${kisi === u.key ? " on" : ""}" data-act="ylKisi" data-k="${esc(u.key)}" aria-pressed="${kisi === u.key}"><span class="yl-kn" style="${kisiStil(u.key)}"></span>${ylIlk(u.key)}${u.key === ben ? " (siz)" : ""}</button>`).join("")}</div>`;
  h += ylTakvimHTML(Y, D, kisi, true);
  h += ylDagilimHTML(Y);
  h += `<section class="u-kart"><div class="u-kart-b"><h3>Kişi başı dağılım</h3></div>${ylOzetTablo(O, true)}</section>`;
  h += `<section class="u-kart"><div class="u-kart-b"><h3>Pazar sırası</h3></div><p class="u-not">Pazar tek çalışan, ertesi pazar yazılır ama gelmez ve o pazarı içine alan kesintisiz en az 6 gün nöbet almaz.</p>${ylPazarHTML(D, Y, kisi)}</section>`;
  return h;
}

/* ---------- Hazırla: ayın listesi ---------- */
/* kurulacak ayın talepleri motorun diliyle. Yeniden kurulumda önceden kabul edilenler kabul kalır (kuran değiştirebilir), reddedilenler
   yeniden değerlendirilir. Yıllık izin günleri arasındaki pazar ve tatiller izne katılır (bakiyeden düşmez): izin bölünmesin */
function ylIstekler(ay) {
  const bug = gzToday(),
    b1 = ay + "-01",
    son = aySonu(ay),
    kurulu = !!ylAyBelge(ay),
    istek = [],
    zorla = {},
    haric = new Set(),
    /* kararı baştan belli günler (o gün zaten izinli) */
    hazir = [],
    ben = (ndBen() || {}).key;
  for (const u of ecUyeler().filter(u => !u.gizli && ylGrupMu(u) && ecAktif(u, ay))) {
    const r = ntGet(ay, u.key),
      ne = {};
    if (kurulu) for (let t = b1; t <= son; t = ndEk(t, 1)) if ((ecGun(u.key, t) || {}).tl) haric.add(u.key + "|" + t);
    for (const t of (r && r.gunler) || []) {
      const k = r.sonuc && r.sonuc[t],
        kabul = !!k && k.k === "kabul",
        tur = ntTur(r, t);
      if (t <= bug) continue;
      /* elle girilmiş rapor ya da izin talepten önce gelir: gün zaten boştur, kayıt olduğu gibi kalır */
      if (ylElleYok(u.key, t)) {
        if (!k) hazir.push({ key: u.key, t, kod: tur, k: "kabul", neden: "izinli" });
        continue;
      }
      /* ilk kurulumda karar verilmiş gün: kabul edilen izin zaten çizelgededir, reddedilen kapanmıştır. Açık kalmış eski sürümden (v13)
         onaylanan izin çizelgeye yazılmamıştır, notundan tanınır ve şimdi yazılır (çizelgeden elle silinmiş izin geri gelmez) */
      if (k && !kurulu && !(kabul && tur === "y" && k.n === "liste oluşturulurken dikkate alınacak" && !loIzin(u, t))) continue;
      /* boş günü kabul edildikten sonra o günün nöbetini değişimle almış (ya da elle yazılmış): yeni karar nöbettir */
      if (kabul && loNbVar(u, t) && ecGun(u.key, t).el) continue;
      /* kuranın kendi talebine başkasının verdiği ret de kalır */
      if (k && !kabul && u.key === ben) continue;
      ne[t] = tur;
      haric.add(u.key + "|" + t);
      if (kabul) zorla[u.key + "|" + t] = "kabul";
    }
    const izinli = t => loIzin(u, t) && !haric.has(u.key + "|" + t),
      izinMi = t => ne[t] === "y" || izinli(t) || (t.slice(0, 7) !== ay && ylIzinIster(u, t)),
      Y = Object.keys(ne).filter(t => ne[t] === "y").sort(),
      ara = new Map();
    let devam = false;
    for (const t of Y) {
      const g = ylAraYol(u, t, -1, izinMi),
        d = ylAraYol(u, t, 1, izinMi),
        once = g && ndEk(t, -g.length - 1);
      /* önceki ay başlamış izin en önce yerleştirilir; aynı kesintisiz izne ait sonraki günler de */
      devam = !!once && (once < b1 ? izinli(once) : devam);
      for (const x of [...(g || []), ...(d || [])]) if (x >= b1 && x <= son && x > bug && ne[x] === undefined && !izinli(x)) ara.set(x, { devam, zor: zorla[u.key + "|" + t] });
      istek.push({ key: u.key, t, kod: "y", sinif: 3, devam });
    }
    for (const [x, o] of ara) {
      istek.push({ key: u.key, t: x, kod: "y", sinif: 3, devam: o.devam, ara: true });
      haric.add(u.key + "|" + x);
      if (o.zor) zorla[u.key + "|" + x] = o.zor;
    }
    for (const t of Object.keys(ne)) if (ne[t] !== "y") istek.push({ key: u.key, t, kod: ne[t], sinif: NT_TUR[ne[t]].s });
  }
  return { istek: istek.sort((a, b) => (a.key + a.t < b.key + b.t ? -1 : 1)), zorla, haric, hazir };
}
/* sonuçlanmış bütün talepler: sıra bunlardan hesaplanır. c: o gün sırası başkasına gitti (gelecek çakışmada öne geçer) */
const ylGecmisKarar = () =>
  [...(S.ntL || new Map()).values()].flatMap(r => Object.entries((r && r.sonuc) || {}).filter(([t, k]) => (r.gunler || []).includes(t) && k).map(([t, k]) => ({ key: r.uye, t, k: k.k === "kabul" ? "kabul" : "red", c: !!k.c, izin: ntIzin(r, t), maz: NT_TUR[ntTur(r, t)].s > 0 })));
function ylUretV(ay) {
  const bas = ylUretBas(ay),
    bug = gzToday(),
    b1 = ay + "-01",
    I = ylIstekler(ay),
    V = ylVeri(bas, aySonu(ay), bug >= b1 ? bug : ndEk(b1, -1), I.haric);
  /* kapanış kayıtları yüklüyse yeniden hesaplanır; değilse ilk ayın belgesindeki değer geçerlidir */
  if (ylKapanisVar(bas) && ylYuklu(ylTaban(ylOnceki(bas) + "-01"), aySonu(ylOnceki(bas)), true)) V.devir0 = ylKapanis(bas);
  else if (bas === b1 && !ylKapanisVar(bas)) {
    /* bu düzenle kurulan ilk ay: önceki ayda karşılıksız (acil) devredilen nöbetler dengelenir */
    V.devir0 = {};
    for (const r of (S.ndL || new Map()).values())
      if (r && r.durum === "onay" && !r.tb && r.ta.slice(0, 7) === ylOnceki(bas) && V.kisiler.some(k => k.key === r.a) && V.kisiler.some(k => k.key === r.b)) {
        V.devir0[r.b] = (V.devir0[r.b] || 0) + 1;
        V.devir0[r.a] = (V.devir0[r.a] || 0) - 1;
      }
  }
  /* kurulan ayın pazar listesi: kişilerin şimdiki seçimi */
  V.paysiz = V.paysiz.filter(x => x[1] !== ay);
  V.pazarYok = V.pazarYok.filter(x => x[1] !== ay).concat(ecUyeler().filter(u => u.pazarYok && V.kisiler.some(k => k.key === u.key)).map(u => [u.key, ay]));
  return { V, I, sira: NM.siraPuani(ylGecmisKarar(), ay) };
}
/* hesaplanan listenin dayandığı kayıtların özeti: araya başka değişiklik girerse eski liste yazılmaz */
function ylImza() {
  const F = S.ylF;
  return ylSakla("imza" + F.ay, () => {
    const { V, I, sira } = ylUretV(F.ay),
      d = L => L.map(String).sort();
    return JSON.stringify([V.bas, V.don, V.kisiler, Object.entries(V.nb).sort(), Object.entries(V.yz).sort(), d(V.izin), d(V.bos), d(V.kilit), d(V.acil), d(V.pazarYok), Object.entries(V.devir0).sort(), Object.entries(V.sinir).sort(), I.istek, I.zorla, I.hazir, sira, (ylAyBelge(F.ay) || {}).zaman || ""]);
  });
}
/* kararın nedeni. ylNeden: listeyi kurana (ayrıntılı) · ylKararNotu: talebin kaydına; herkes okuyabildiği için yayınlanmamış listeyi ele vermez */
const ylAdlar = L => (L || []).map(k => String(ylAd(k)).split(" ")[0]).join(", ");
const ylNeden = k =>
  ({
    elle: () => (k.k === "kabul" ? "kabul kaldı" : "siz reddettiniz"),
    kisi: () => `${ylGn(k.gun)} çalışabilecek yeterli kişi kalmıyor${k.kim.length ? `; kapalı: ${ylAdlar(k.kim)}` : ""}`,
    sira: () => `yakın günlerde önceliği olan: ${ylAdlar(k.kim)}`,
    pazar: () => `${ylGn(k.gun)} pazar sırası bu kişide`,
    kilit: () => `${ylGn(k.gun)} nöbeti elle yerleştirilmiş`,
    izinli: () => "o gün zaten izinli ya da raporlu",
    kural: () => "nöbet aralıkları ve pazar izinleriyle bu gün boşaltılamıyor"
  })[k.neden || (k.k === "kabul" ? "" : "kural")]?.() || "";
const ylKararNotu = k => (k.k === "kabul" ? "" : { elle: "uygun bulunmadı", kisi: "o gün yeterli kişi kalmıyor", sira: "aynı günlerde önceliği olan talepler vardı" }[k.neden] || "nöbet kuralları bu günün boşaltılmasına izin vermedi");
/* kararlar: kişi → aynı sonuçlu art arda günler */
function ylKararSatir(F) {
  const o = [];
  for (const k of [...F.r.karar].sort((a, b) => ylAd(a.key).localeCompare(ylAd(b.key), "tr") || (a.t < b.t ? -1 : 1))) {
    const s = o[o.length - 1],
      im = [k.key, k.kod, k.k, k.neden || "", k.kim || "", k.sigan || ""].join("|");
    if (s && s.im === im && s.G[s.G.length - 1] === ndEk(k.t, -1)) s.G.push(k.t);
    else o.push({ im, k, G: [k.t] });
  }
  return o;
}
function ylKararHTML(F) {
  const L = ylKararSatir(F),
    ben = (ndBen() || {}).key;
  const once = ecUyeler()
      .filter(u => ylGrupMu(u) && !F.r.karar.some(k => k.key === u.key))
      .map(u => ({ u, G: ntKabul(ntGet(F.ay, u.key)).sort() }))
      .filter(x => x.G.length),
    onc = once.length ? `<p class="u-not">Önceden onaylanan: ${once.map(x => `<b>${esc(x.u.ad)}</b> ${ntGunOzet(x.G, t => ntTur(ntGet(F.ay, x.u.key), t))}`).join(" · ")}</p>` : "";
  if (!L.length) return onc || `<p class="u-not">Bu ay için talep girilmemiş.</p>`;
  const istenen = F.r.karar.filter(k => !F.ara.has(k.key + "|" + k.t)),
    kab = istenen.filter(k => k.k === "kabul").length;
  return `<p class="u-not">İstenen ${istenen.length} günden <b>${kab}</b> gün karşılanıyor. Sıra: yıllık izin, önemli mazeret, diğer mazeret, mazeretsiz; aynı önemde, son çakışmada günü alamamış olan önce gelir.</p>${onc}<ul class="kr-l">${L.map(({ k, G }) => {
    const gun = G.length > 1 ? `${ylGn(G[0])} – ${ylGn(G[G.length - 1])}` : ylGn(G[0]),
      secili = F.zorla[k.key + "|" + G[0]] || "oto";
    return `<li class="${k.k}"><span class="kr-k"><b style="${kisiStil(k.key)}">${esc(ylAd(k.key))}</b><small>${esc(gun)} · ${esc(NT_TUR[k.kod].ad)}</small>${k.k === "red" || k.neden === "izinli" ? `<small class="kr-n">${esc(ylNeden(k))}</small>` : ""}${k.sigan && k.key !== ben ? `<button type="button" class="lk-link" data-act="ylKararKirp" data-k="${esc(k.key)}" data-g="${G.join()}" data-a="${k.sigan[0]}" data-b="${k.sigan[1]}">${esc(ylGn(k.sigan[0]))} – ${esc(ylGn(k.sigan[1]))} sığıyor, bu kadarını kabul et</button>` : ""}${k.key === ben ? `<small class="kr-n">Kendi talebiniz: liste buna göre kurulur, kararı başka bir yetkili verir.</small>` : ""}</span><span class="st st-${k.k === "kabul" ? "ok" : "crit"}">${k.k === "kabul" ? "kabul" : "ret"}</span><select class="in" data-ylkarar="${esc(k.key)}" data-g="${G.join()}" aria-label="${esc(ylAd(k.key))} kararı"${F.busy || k.key === ben || k.neden === "izinli" ? " disabled" : ""}>${[
      ["oto", "Sıraya göre"],
      ["kabul", "Kabul et"],
      ["red", "Reddet"]
    ]
      .map(([v, a]) => `<option value="${v}"${secili === v ? " selected" : ""}>${a}</option>`)
      .join("")}</select></li>`;
  }).join("")}</ul>`;
}
/* kişi başı: plan → önceki aydan artı/eksi → bu ay hedef → yazılan */
function ylAyTablo(F) {
  const M = F.r.M,
    G = NM.dagilim(M),
    D = F.duz,
    T = Object.keys(D).filter(t => t.slice(0, 7) === F.ay);
  return `<div class="av-tw"><table class="av-t"><thead><tr><th>Kişi</th><th title="Yılın planında bu aya düşen sayı">Plan</th><th title="Önceki aylardan fazla (+) ya da eksik (−)">Devir</th><th title="Bu ay tuttuğu nöbet">Nöbet</th><th title="Yazılı, gelmez">Y. gelmez</th><th title="Nöbet + yazılı-gelmez pazar">Sayılan</th><th title="Sonraki aya geçecek artı/eksi">Sonraki aya</th><th>Cmt</th><th>Pazar</th></tr></thead><tbody>${G.map(o => {
    const x = o.aylar[F.ay],
      n = f => T.filter(t => D[t].nb.includes(o.key) && f(ecWd(t))).length,
      py = M.V.pazarYok.some(q => q[0] === o.key && q[1] === F.ay);
    return `<tr><td><span class="yl-kn" style="${kisiStil(o.key)}"></span><b>${esc(o.ad)}</b>${py ? ' <small class="muted">pazarsız</small>' : ""}</td><td>${x.plan}</td><td>${ylArti(o.devir)}</td><td><b>${x.nb}</b></td><td>${x.yz || "—"}</td><td><b>${x.say}</b></td><td class="${o.devir + x.say - x.plan ? "dv" : ""}">${ylArti(o.devir + x.say - x.plan)}</td><td>${n(w => w === 5)}</td><td>${n(w => w === 6)}</td></tr>`;
  }).join("")}</tbody></table></div>`;
}
function ylPazarListe(F) {
  const py = F.r.M.V.pazarYok.filter(x => x[1] === F.ay).map(x => x[0]),
    zor = F.r.pazar.filter(x => x.gonulsuz),
    kalan = F.r.M.V.kisiler.length - py.length;
  return `<ol class="yl-pz">${Object.keys(F.duz)
    .filter(t => t.slice(0, 7) === F.ay && ecWd(t) === 6)
    .map(t => `<li><time>${ylGn(t).slice(0, -4)}</time><span>${F.duz[t].nb.map(k => `<b style="${kisiStil(k)}">${ylIlk(k)}</b>`).join(", ") || "boş"}</span><small>${F.duz[t].yz ? ylIlk(F.duz[t].yz) + " yazılı, gelmez" : ""}</small></li>`)
    .join("")}</ol>${py.length ? `<p class="${kalan < 4 ? "yl-uy" : "u-not"}">Pazar listesinde olmayan: ${esc(ylAdlar(py))}.${kalan < 4 ? ` Listede yalnız ${kalan} kişi kaldı; pazarlar onlara sık gelir.` : ""}</p>` : ""}${zor.length ? `<p class="yl-uy">Pazar listesinde yeterli kişi yok: ${zor.map(x => `${ylGn(x.t)} ${x.key ? ylIlk(x.key) : "boş kaldı"}`).join(", ")} istemediği hâlde yazıldı.</p>` : ""}`;
}
function ylUretPanel() {
  const F = S.ylF;
  if (!F) return "";
  let h = `<div class="yl-ur"><div class="u-ay"><b>${ntAyAd(F.ay)}</b></div>`;
  if (F.hata) h += `<ul class="nd-e"><li>${esc(F.hata)}</li></ul>`;
  if (!ylUretHazir(F.ay)) return h + `<p class="u-not yl-bek">${navigator.onLine === false ? "İnternet bağlantısı yok; liste bağlantı gelince kurulabilir." : "Kayıtlar yükleniyor…"}</p><div class="adder" style="margin:0"><button type="button" class="btn" data-act="ylFKapat">Vazgeç</button></div></div>`;
  if (F.hesap) return h + `<p class="u-not yl-bek">Talepler değerlendiriliyor, ${ntAyAd(F.ay)} listesi kuruluyor…</p></div>`;
  /* yazılırken kayıtlar zaten değişir: o sırada "yeniden hesaplayın" denmez */
  const ayni = F.r && (F.busy || F.imza === ylImza());
  if (!ayni) {
    const { V, I } = ylUretV(F.ay),
      d0 = ndEk(V.don, 1),
      kl = V.kilit.filter(x => x[1] >= d0 && x[1].slice(0, 7) === F.ay).length,
      say = new Set(I.istek.map(x => x.key)).size;
    return (
      h +
      `${F.r ? `<p class="yl-uy">Talepler ya da kayıtlar bu arada değişti; listeyi yeniden hesaplayın.</p>` : ""}${ntAcik(F.ay) ? `<p class="yl-uy">Talepler ${ntSonGun(F.ay)} ${AYLAR[+ntAyEk(F.ay, -1).slice(5) - 1]} gününe kadar açık. Listeyi şimdi kurarsanız sonradan gelen talepler tek tek değerlendirilir.</p>` : ""}<p class="u-not">${ylGn(d0)} – ${ylGn(V.son)} arası, <b>${V.kisiler.length} sağlık personeli</b>: ${V.kisiler.map(k => esc(k.ad)).join(", ")}. Eksik ya da fazla varsa önce <button type="button" class="lk-link" data-act="hzEkip">Ekip ve haftalık plan</button>'ı düzeltin.</p><p class="u-not">${I.istek.length ? `<b>${say} kişinin ${I.istek.filter(x => !x.ara).length} günlük talebi</b> birlikte değerlendirilecek.` : "Bu ay için bekleyen talep yok."} Önce pazar sırası ve 6 günlük boşluklar, sonra yıllık izin ve mazeretler yerleştirilir.${kl ? ` Elle yerleştirilen ${kl} nöbet korunur.` : ""} Önce önizleme gelir, çizelge değişmez.</p><div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="ylHesapla">Talepleri değerlendir, listeyi hesapla</button><button type="button" class="btn" data-act="ylFKapat">Vazgeç</button></div></div>`
    );
  }
  const I = ylDiger(F.r.ihlal),
    ist = ylIst(F.r.ihlal),
    engel = ist.length && !ylYonetici(),
    arm = S.arm === "yl:yaz",
    bol = (ad, ic) => `<section class="kr-b"><h4>${ad}</h4>${ic}</section>`;
  h += I.length ? `<ul class="nd-e">${I.slice(0, 12).map(x => `<li>${esc(ylIhlalMetin(x))}</li>`).join("")}${I.length > 12 ? `<li>… ve ${I.length - 12} uyarı daha</li>` : ""}</ul>` : ist.length ? "" : `<p class="nd-uy">✓ Kuralların tamamına uygun: art arda nöbet yok, ayda en fazla 2 gün aşırı, yazılı-gelmez izinleri en az 6 gün.</p>`;
  if (ist.length) h += ylIstHTML(ist, F.ger);
  h += bol("Talepler", ylKararHTML(F)) + bol("Pazar sırası", ylPazarListe(F)) + bol("Kişi başı nöbet", ylAyTablo(F)) + bol("Takvim", ylTakvimHTML(+F.ay.slice(0, 4), F.duz, null, false, +F.ay.slice(5)));
  {
    const s = yayinKur(),
      /* bugün görünen ama sınır konunca gizlenecek öteki grup kayıtları */
      G = new Set([...(S.ekG || new Map()).values()].filter(g => g && (g.nb || g.pb) && !EC_YOK.includes(g.tur) && g.tarih > s && !yayinTaslak(g.tarih)).map(g => (ecUyeler().find(u => u.key === g.uye) || {}).unvan || "").filter(x => x && norm(x) !== norm(LO_GRUP[0].unvan)));
    if (G.size) h += `<p class="yl-uy">${ntAyAd(s.slice(0, 7))} sonrasına girilmiş ${[...G].map(esc).join(", ")} kayıtları da liste yayınlanana kadar personelden gizlenecek.</p>`;
    h += s > F.r.M.V.don ? `<p class="yl-uy">Bu ay yayında: işlediğinizde personel değişikliği hemen görür.</p>` : `<p class="u-not">Liste taslak olarak kaydedilir; personel, yönetici yayınlayınca görür. Talep kararlarını kişiler hemen görür.</p>`;
  }
  h += `<div class="adder" style="margin:0"><button type="button" class="btn pri${arm ? " arm" : ""}" data-act="ylIsle"${F.busy || engel || (ist.length && !ylGerOk(F.ger)) ? " disabled" : ""}${ist.length && !engel && !F.busy ? " data-ylbekle" : ""}>${F.busy ? "Yazılıyor…" : arm ? `${F.r.karar.length ? "Kararlar ve liste" : "Liste"} kaydedilsin mi?` : ist.length ? "İstisnayı onayla, çizelgeye işle" : "Çizelgeye işle"}</button><button type="button" class="btn" data-act="ylFKapat"${F.busy ? " disabled" : ""}>Vazgeç</button></div>`;
  return h + `</div>`;
}
/* bu düzenden önce (yıllık olarak) kurulmuş ileri aylar: kaldırılmadan o aylar taleplerle kurulamaz */
const ylEskiAylar = () => Object.keys(ylGunSay()).filter(a => a > gzToday().slice(0, 7) && ylGunSay()[a] >= AY_DOLU && !ylAyBelge(a)).sort();
function ylEskiKayit() {
  const A = new Set(ylEskiAylar()),
    K = new Set(ecUyeler().filter(ylGrupMu).map(u => u.key));
  return [...(S.ekG || new Map()).values()].filter(g => g && (g.nb || g.yz) && !g.el && K.has(g.uye) && A.has(g.tarih.slice(0, 7)));
}
/* ayın kartı: talepler toplanıyor → liste kurulabilir → kuruldu */
function ylAyKart() {
  const ay = ylSiradaki(),
    bu = gzToday().slice(0, 7),
    acik = ntAcik(ay),
    onceki = ntAyEk(ay, -1),
    T = btToplanan().filter(r => r.ay === ay),
    gun = T.reduce((a, r) => a + btBekGun(r).length, 0),
    yari = !!ylAyBelge(ay), // yazımı yarıda kalmış
    eski = ylEskiAylar(),
    ilk = acik ? "toplaniyor" : "kurulur";
  let h = "";
  if (S.ylF) return ["aktif", `${ntAyAd(S.ylF.ay)} nöbet listesi`, ylUretPanel()];
  if (yari) h += `<p class="yl-uy">${ntAyAd(ay)} listesinin yazımı tamamlanmadı. Yeniden kurup işleyin.</p>`;
  if (eski.length && onceki >= eski[0]) {
    const L = ylEskiKayit(),
      yayinda = eski.some(a => !yayinTaslak(a + "-01")),
      arm = S.arm === "yl:eski";
    h += `<p class="yl-uy"><b>${ntAyAd(eski[0])}${eski.length > 1 ? ` – ${ntAyAd(eski[eski.length - 1])}` : ""}</b> listesi eski yöntemle, taleplerden önce kurulmuş. Yeni düzende her ay, talepler toplandıktan sonra kurulur. Bunun için önce eski listeyi kaldırın.</p>${yayinda ? `<p class="u-not">Bu ayların bir bölümü yayında. Önce aşağıdaki Yayın bölümünden taslağa çekilmeli${ylYonetici() ? "" : " (yönetici)"}.</p>` : `<div class="adder" style="margin:0"><button type="button" class="btn dng${arm ? " arm" : ""}" data-act="ylEskiSil">${arm ? `${L.length} kayıt silinsin mi? Geri alınamaz` : "Eski listeyi kaldır"}</button></div><p class="u-not">İzinler ve elle yerleştirilmiş nöbetler kalır.</p>`}`;
  }
  /* yılın tamamı eski yöntemle kuruluysa sıradaki ay yanıltıcı olur: önce o kaldırılır */
  if (eski.length > 1 && onceki >= eski[0]) return ["aktif", "Nöbet listesi", h];
  h += `<p class="u-not">${ay === bu ? `${ntAyAd(ay)} listesi henüz kurulmadı.` : acik ? `Talepler <b>${ntSonGun(ay)} ${AYLAR[+onceki.slice(5) - 1]}</b> gününe kadar toplanıyor.` : `<b>Talep süresi doldu.</b> Liste kurulabilir.`} ${T.length ? `Şu ana kadar <b>${T.length} kişi ${gun} gün</b> istedi.` : "Karar bekleyen talep yok."}</p>`;
  const yeniden = ylKurulur(onceki) && !ylAyVar(ay);
  h += `<div class="adder" style="margin:0"><button type="button" class="btn${ilk === "kurulur" || ay === bu ? " pri" : ""}" data-act="ylFAc" data-ay="${ay}">${ntAyAd(ay)} listesini ${acik ? "şimdiden kur" : "kur"}</button>${yeniden ? `<button type="button" class="btn" data-act="ylFAc" data-ay="${onceki}">${ntAyAd(onceki)} listesini yeniden kur</button>` : ""}<button type="button" class="btn" data-act="ylGoster" data-y="${ay.slice(0, 4)}">Yıllık nöbet sayıları</button></div>`;
  return [ilk === "kurulur" || ay === bu || yari ? "aktif" : "tamam", `${ntAyAd(ay)} nöbet listesi`, h];
}
function ylDenetim() {
  return ylSakla("denetim", () => {
    const t = ndEk(gzToday(), 1),
      M = ylModel(t);
    return M ? { M, I: NM.denetle(M, M.don + 1) } : null;
  });
}
/* otomatik planlanmayan gruplarda (şoför) onaylanan boş güne rağmen duran ya da izinlinin üstünde kalıp yerine kimse yazılmamış nöbetler:
   elle düzenlenmeyi bekler */
function ylAsili() {
  return ylSakla("asili", () => {
    const bug = gzToday(),
      O = [];
    for (const r of (S.ntL || new Map()).values()) {
      const u = r && ecUyeler().find(x => x.key === r.uye);
      if (u && !ylGrupMu(u)) for (const t of ntKabul(r)) if (t > bug && loNbVar(u, t) && !ecGun(u.key, t).acl) O.push({ u, t });
    }
    for (const g of (S.ekG || new Map()).values()) {
      if (!g || !(g.nb || g.tl) || !EC_YOK.includes(g.tur) || g.tarih <= bug) continue;
      const u = ecUyeler().find(x => x.key === g.uye),
        lo = u && !u.gizli && !ylGrupMu(u) && LO_GRUP.find(x => norm(x.unvan) === norm(u.unvan)),
        /* taslak günde izinlinin nöbet bilgisi saklanmaz (personel okuyabilirdi): o ayın grup listesi girilmişse boş gün yine bildirilir */
        listeli = () => g.nb || [...S.ekG.values()].some(x => x && x.nb && x.tarih.slice(0, 7) === g.tarih.slice(0, 7) && ndGrupU(u).some(y => y.key === x.uye));
      if (lo && listeli() && ndGrupU(u).filter(x => ecAktif(x, g.tarih.slice(0, 7)) && loNbVar(x, g.tarih)).length < lo.gun) O.push({ u, t: g.tarih, izin: true });
    }
    return O.sort((a, b) => a.t.localeCompare(b.t));
  });
}
function uHazirlaHTML() {
  if (!ylHazir()) return navigator.onLine === false ? `<section class="u-kart"><p class="u-not">İnternet bağlantısı yok. Talepler ve liste, bağlantı gelince buradan düzenlenir.</p></section>` : YL_YUK;
  const bug = gzToday(),
    sonGun = ntSonGun(),
    bt = btKuyruk().filter(r => !btKendi(r)),
    dn = ylDenetim(),
    as = ylAsili();
  let bek = [];
  try {
    bek = ndListe().filter(r => r.durum === "sorumlu" && ndRol(r).sor);
  } catch (_) {}
  const kart = (no, durum, baslik, ic) =>
    `<section class="u-kart hz-adim ${durum}"><div class="hz-bas"><span class="hz-no">${durum === "tamam" ? "✓" : no}</span><div><h3>${baslik}</h3></div></div>${ic}</section>`;
  let h = kart(1, ...ylAyKart());
  if (yayinSonKayit().slice(0, 7) > bug.slice(0, 7) || yayinTaslak(bug)) {
    const tas = yayinBilgi().taslak.length > 0;
    h += kart(2, tas ? "aktif" : "tamam", tas ? "Yayın · liste taslak" : "Yayın", yayinHTML());
  }
  h += kart(
    3,
    bt.length ? "aktif" : "tamam",
    `Talepler${bt.length ? ` <span class="u-say">${bt.length}</span>` : ""}`,
    `${btKuyrukHTML()}<label class="hz-son"><span>Sonraki ay için talepler her ayın</span><input class="in" type="number" min="1" max="28" value="${sonGun}" data-ntson aria-label="Talep son günü"><span>gününe kadar toplanır</span></label>`
  );
  h += kart(
    4,
    bek.length ? "aktif" : "tamam",
    `Değişim onayları${bek.length ? ` <span class="u-say">${bek.length}</span>` : ""}`,
    bek.length ? `<div class="nd-l">${bek.map(ndKartHTML).join("")}</div>` : `<p class="u-not">Onayınızı bekleyen değişim talebi yok.</p>`
  );
  if (dn || as.length) {
    const I = dn ? dn.I : [],
      n = I.length + as.length,
      ist = ylIst(I);
    let ic = "";
    if (I.length) {
      ic = `<ul class="nd-e">${I.slice(0, 10).map(x => `<li>${esc(ylIhlalMetin(x))}${x.tip === "eksik" || x.tip === "fazla" ? ` <button type="button" class="lk-link" data-act="ylGunAc" data-t="${x.t}">Günü aç</button>` : ""}</li>`).join("")}${I.length > 10 ? `<li>… ve ${I.length - 10} uyarı daha</li>` : ""}</ul>`;
      if (I.length > 15) ic += `<p class="u-not">Bu kadar çok uyarı çoğunlukla ekip değişince çıkar (ayrılan ya da çıkarılan kişi). Henüz başlamamış ayın listesini yukarıdan <b>yeniden kurmak</b> daha dengeli sonuç verir.</p>`;
      if (S.onF) ic += ylOnarHTML(dn);
      else if (S.isF && ist.length)
        ic += `${ylIstHTML(ist, S.isF.ger)}<div class="adder bt-ey"><button type="button" class="btn pri" data-act="ylIstOnay"${!ylYonetici() || !ylGerOk(S.isF.ger) ? " disabled" : ""}${ylYonetici() ? " data-ylbekle" : ""}>İstisnayı onayla</button><button type="button" class="btn" data-act="ylOnarKapat">Vazgeç</button></div>`;
      else
        ic += `<p class="u-not">“Düzeltme öner” nöbetleri en az değişiklikle yeniden yerleştirir; önce ne değişeceğini gösterir.</p><div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="ylOnarAc">Düzeltme öner</button>${ist.length && ylYonetici() ? `<button type="button" class="btn" data-act="ylIstAc">Olduğu gibi kalsın, istisna ver</button>` : ""}</div>`;
    } else if (dn) ic = `<p class="u-not">Yarından listenin sonuna kadar kural dışı bir durum yok.</p>`;
    if (as.length)
      ic += `<ul class="nd-e">${as.map(x => `<li>${esc(x.u.ad)}: ${x.izin ? `${ylGn(x.t)} günü izinli, o günkü nöbete başka kişi yazılmadı` : `${ylGn(x.t)} günü onaylı boş günü ama nöbeti duruyor`} (${esc(x.u.unvan || "")} listesi elle düzenlenir). <button type="button" class="lk-link" data-act="ylGunAc" data-t="${x.t}">Günü aç</button></li>`).join("")}</ul>`;
    h += kart(5, n ? "aktif" : "tamam", `Liste denetimi${n ? ` <span class="u-say">${n}</span>` : ""}`, ic);
  }
  const IS = Object.entries((S.gaI && S.gaI.liste) || {}).filter(([k]) => k.split("|")[1] >= bug.slice(0, 7));
  if (IS.length)
    h += `<section class="u-kart"><div class="u-kart-b"><h3>Gün aşırı istisnaları</h3></div><ul class="yl-il">${IS.sort((a, b) => a[0].split("|")[1].localeCompare(b[0].split("|")[1]))
      .map(([k, x]) => {
        const [u, a] = k.split("|");
        return `<li><b>${esc(ylAd(u))}</b> · ${AYLAR[+a.slice(5) - 1]} ${a.slice(0, 4)} · en fazla ${x.n}<small>${esc(x.ger || "")} — ${esc(x.ad || "")}</small>${ylYonetici() ? `<div class="bt-kr"><button type="button" class="btn sm${S.arm === "ist:" + k ? " arm" : ""}" data-act="ylIstSil" data-k="${esc(k)}">${S.arm === "ist:" + k ? "İstisna kaldırılsın mı?" : "İstisnayı kaldır"}</button></div>` : ""}</li>`;
      })
      .join("")}</ul></section>`;
  h += `<section class="u-kart"><div class="u-kart-b"><h3>Diğer araçlar</h3></div>
    ${
      S.exF && typeof exPanelHTML === "function"
        ? exPanelHTML()
        : `<div class="hz-arac">
      <button type="button" class="hz-a" data-act="exAc">${uSvg(U_IC.yukle)}<span><strong>Excel'den yükle</strong><small>Hazır çalışma listesini işle</small></span></button>
      <button type="button" class="hz-a" data-act="hzEkip">${uSvg(U_IC.yonetim)}<span><strong>Ekip ve haftalık plan</strong><small>Kişiler, gruplar, gündüz düzeni</small></span></button>
      <button type="button" class="hz-a" data-act="uSekme" data-s="izin">${uSvg(U_IC.izin)}<span><strong>İzin bakiyeleri</strong><small>Yıllık izinleri gir ve düzelt</small></span></button>
    </div>`
    }</section>`;
  return h;
}
const ylOnarSonuc = dn => ylSakla("onar", () => NM.onar(dn.M));
function ylOnarHTML(dn) {
  if (S.onF.bek) return `<p class="u-not yl-bek">En az değişiklikle düzeltme aranıyor…</p>`;
  const r = (S.onF.x = ylOnarSonuc(dn)),
    ist = r.istisna.length;
  if (!r.ok || !r.fark.length)
    return `<p class="u-not">Otomatik düzeltme bulunamadı. İlgili günü açıp elle düzenleyin.</p><div class="adder bt-ey">${ylIst(dn.I).length && ylYonetici() ? `<button type="button" class="btn pri" data-act="ylIstAc">Olduğu gibi kalsın, istisna ver</button>` : ""}<button type="button" class="btn" data-act="ylOnarKapat">Vazgeç</button></div>`;
  const engel = ist && !ylYonetici();
  return `${ylSonucHTML({ ...r, ihlal: [] }, S.onF.ger)}${r.kalan.length ? `<p class="u-not">Düzeltmeden sonra da kalacak: ${r.kalan.slice(0, 5).map(x => esc(ylIhlalMetin(x))).join("; ")}</p>` : ""}<div class="adder bt-ey"><button type="button" class="btn pri" data-act="ylOnarUygula"${engel || (ist && !ylGerOk(S.onF.ger)) ? " disabled" : ""}${ist && !engel ? " data-ylbekle" : ""}>Düzeltmeyi uygula</button><button type="button" class="btn" data-act="ylOnarKapat">Vazgeç</button></div>`;
}

/* ---------- eylemler ---------- */
/* zayıf bağlantıda sunucu onayı gecikebilir: yazmalar cihazda sıradadır, ekran beklemez */
const ylBekle = o => {
  let gec = false;
  o.soz.catch(e => gec && toast("Değişiklik sunucuda kabul edilmedi; liste eski hâline döndü. " + errMsg(e)));
  return Promise.race([
    o.soz.then(() => true),
    new Promise(ok =>
      setTimeout(() => {
        gec = true;
        ok(false);
      }, 15000)
    )
  ]);
};
const YL_SIRADA = "Bağlantı zayıf: değişiklik cihazda sırada, bağlantı gelince gönderilecek.";
const ylBitir = (o, m) => {
  ylBekle(o).then(
    tamam => toast(tamam ? m : YL_SIRADA),
    e => toast(errMsg(e))
  );
  render();
};
/* ekranda gösterilen sonuç artık geçerli değil (talep ya da liste bu arada değişti): karar verilmez, yenisi gösterilir */
/* yan panel: önce olduğu gibi uyan seçenekler çizilir, ötekiler ardından aranır (telefonda bir iki saniye sürebilir) */
const ydAra = () => {
  const f = S.yd;
  if (f && f.a && !f.b && !f.tam)
    setTimeout(() => {
      if (S.yd !== f) return;
      f.tam = true;
      render();
    }, 40);
};
const ylDegisti = () => {
  S.arm = null;
  render();
  toast("Kayıtlar bu arada değişti; güncel sonucu kontrol edip yeniden basın.");
};
Object.assign(GIRACT, {
  ylGoster(b) {
    S.ylY = +b.dataset.y;
    S.cGor = "yil";
    uSekmeGit("cizelge");
    S.cGor = "yil";
  },
  ylYilGit(b) {
    S.ylY = ylYil() + +b.dataset.d;
    render();
  },
  ylKisi(b) {
    S.ylK = b.dataset.k || null;
    render();
  },
  /* yan panel */
  ydAc(b) {
    S.yd = { t: b.dataset.t, mod: "takas", ger: "" };
    if (b.dataset.k) S.yd.a = b.dataset.k;
    S.ecSel = null;
    S.ecF = null;
    S._ydZ = true;
    render();
    ydAra();
  },
  ydKapat() {
    S.yd = null;
    S._ydZ = true;
    render();
  },
  ydSec(b) {
    if (!S.yd) return;
    const k = b.dataset.k;
    S.yd = { t: S.yd.t, mod: S.yd.mod, ger: "", a: S.yd.a === k ? null : k };
    S._ydZ = true;
    render();
    ydAra();
  },
  ydMod(b) {
    if (!S.yd) return;
    S.yd = { t: S.yd.t, a: S.yd.a, ger: "", mod: b.dataset.v };
    S._ydZ = true;
    render();
    ydAra();
  },
  ydHep() {
    if (S.yd) S.yd.hep = true;
    render();
  },
  ydHedef(b) {
    if (!S.yd) return;
    S.yd.b = b.dataset.k;
    S.yd.tb = b.dataset.t || null;
    S._ydZ = true;
    render();
  },
  ydGeri() {
    if (!S.yd) return;
    S.yd.b = null;
    S.yd.tb = null;
    S._ydZ = true;
    render();
  },
  ydUygula() {
    const f = S.yd;
    if (!f || !f.b || !ecYazar() || !ylHazir()) return;
    const r = ydSonuc(f);
    if (r !== f.x) return ylDegisti();
    if (!r.ok || r.ihlal.some(x => ["izin", "ardisik", "eksik", "fazla"].includes(x.tip))) return;
    if (r.istisna.length && (!ylYonetici() || !ylGerOk(f.ger))) return;
    const ek = r.istisna.length ? [ylIstisnaBelge(r.istisna, f.ger)] : [],
      el = [[f.b, f.t], ...(f.tb ? [[f.a, f.tb]] : [])],
      o = ylYaz(r.M, r.fark, el, ek);
    S.yd = { t: f.t, mod: "takas", ger: "" };
    S._ydZ = true;
    ylBitir(o, "Yer değiştirildi, liste güncellendi.");
  },
  /* boş gün talepleri */
  btAc(b) {
    S.btF = { id: b.dataset.id, cik: new Set(), ger: "" };
    S.arm = null;
    render();
  },
  btKapat() {
    S.btF = null;
    render();
  },
  btGun(b) {
    const f = S.btF;
    if (!f || f.id !== b.dataset.id) return;
    const t = b.dataset.t;
    f.cik.has(t) ? f.cik.delete(t) : f.cik.add(t);
    render();
  },
  btOnay(b) {
    const f = S.btF,
      r = f && S.ntL.get(b.dataset.id);
    if (!r || f.id !== r.id || !ecYazar() || !ylHazir() || (ndBen() || {}).key === r.uye) return;
    const x = btHesap(f, r);
    if (x !== f.x) return ylDegisti();
    if (!x || !x.ok) return;
    const ad = ylAd(r.uye).split(" ")[0];
    if (x.bosListe) {
      const [yol, v] = btKarar(r, x.G, "kabul", "");
      S.btF = null;
      ylPaket([[yol, v], ...x.yazilan.map(t => ylIzinKaydi(r.uye, t))]);
      render();
      toast(`${ad} için ${x.G.length} gün onaylandı.`);
      return;
    }
    if (x.ihlal.length || (x.istisna.length && (!ylYonetici() || !ylGerOk(f.ger)))) return;
    /* kararın notu: yerine kim yazıldı, karşılığında talep sahibine hangi gün yazıldı */
    const hcr = ne => x.fark.filter(q => q.key === r.uye && q.ne === ne).map(q => q.t).sort(),
      aldi = hcr("nb+"),
      verdi = hcr("nb-").filter(t => x.G.includes(t));
    const yerine = t => {
      /* karar notunu talep sahibi görür: taslak liste oradan öğrenilmesin */
      if (yayinTaslak(t)) return YAYIN_BEKLER;
      const i = verdi.indexOf(t);
      if (i < 0) return "o gün nöbetiniz yok";
      const L = x.fark.filter(q => q.t === t && q.ne === "nb+").map(q => ylAd(q.key)),
        A = aldi.slice(i, i === verdi.length - 1 ? undefined : i + 1);
      const acik = A.filter(g => !yayinTaslak(g));
      return [L.length ? `yerine ${L.join(", ")}` : "", acik.length ? `size ${acik.map(ylGn).join(", ")} yazıldı` : "", acik.length < A.length ? "yeni nöbet gününüz liste yayınlanınca görünecek" : ""].filter(Boolean).join(" · ");
    };
    const ek = [btKarar(r, x.G, "kabul", yerine)];
    if (x.istisna.length) ek.push(ylIstisnaBelge(x.istisna, f.ger));
    const o = ylYaz(x.M, x.fark, [], ek, x.yazilan.map(t => [r.uye, t]));
    S.btF = null;
    ylBitir(o, x.fark.length ? `${ad} için ${x.G.length} gün onaylandı, liste güncellendi.` : `${ad} için ${x.G.length} gün onaylandı.`);
  },
  btRed(b) {
    const f = S.btF,
      r = f && S.ntL.get(b.dataset.id);
    if (!r || f.id !== r.id || !ecYazar() || (ndBen() || {}).key === r.uye) return;
    const G = btGunler(r).filter(t => !f.cik.has(t)),
      x = btHesap(f, r);
    if (x !== f.x) return ylDegisti();
    if (!G.length) return;
    if (S.arm !== "bt:" + r.id) {
      S.arm = "bt:" + r.id;
      render();
      return;
    }
    S.arm = null;
    const [yol, v] = btKarar(r, G, "red", x && !x.ok ? "kurallara uyan çözüm yok" : "uygun bulunmadı");
    S.btF = null;
    enqueue(yol, () => S.db.doc(yol).set(v));
    render();
    toast("Talep reddedildi.");
  },
  btGeri(b) {
    const r = S.ntL && S.ntL.get(b.dataset.id),
      G = String(b.dataset.t).split(",");
    if (!r || !r.sonuc || !G.every(t => r.sonuc[t]) || !ecYazar() || btKendi(r)) return;
    const a = `btg:${r.id}|${b.dataset.t}`;
    if (S.arm !== a) {
      S.arm = a;
      render();
      return;
    }
    S.arm = null;
    const { id, ...d } = r,
      sonuc = { ...r.sonuc };
    for (const t of G) delete sonuc[t];
    const v = { ...d, sonuc };
    if (!Object.keys(sonuc).length) delete v.sonuc;
    S.ntL.set(id, { id, ...v });
    /* kabul edilmiş yıllık iznin çizelgedeki kaydı da kalkar: bakiye geri gelir */
    const iz = G.filter(t => ntIzin(r, t)).map(t => ylIzinSil(r.uye, t)).filter(Boolean);
    if (iz.length) iz.push(...ylAraSil(r));
    ylPaket([["nobetTalep/" + id, v], ...iz]);
    render();
    toast(`Karar geri alındı; ${G.length > 1 ? "günler" : "gün"} yeniden karar bekliyor.${iz.length ? " Yıllık izin kaydı silindi." : ""} Nöbetler değişmedi.`);
  },
  /* gün aşırı istisnası: listede zaten olan aşımı onaylama ve verilmiş istisnayı kaldırma (yalnız yönetici) */
  ylIstAc() {
    S.isF = { ger: "" };
    S.onF = null;
    render();
  },
  ylIstOnay() {
    const dn = ylHazir() && ylDenetim(),
      I = dn ? ylIst(dn.I) : [];
    if (!S.isF || !I.length || !ylYonetici() || !ylGerOk(S.isF.ger)) return;
    const [yol, v] = ylIstisnaBelge(I, S.isF.ger);
    S.isF = null;
    enqueue(yol, () => S.db.doc(yol).set(v));
    render();
    toast("Gün aşırı istisnası kaydedildi.");
  },
  ylIstSil(b) {
    const k = b.dataset.k,
      L = { ...((S.gaI && S.gaI.liste) || {}) };
    if (!L[k] || !ylYonetici()) return;
    if (S.arm !== "ist:" + k) {
      S.arm = "ist:" + k;
      render();
      return;
    }
    S.arm = null;
    delete L[k];
    S.gaI = { liste: L };
    enqueue("ekipAyar/gaIstisna", () => S.db.doc("ekipAyar/gaIstisna").set({ liste: L }));
    render();
    toast("İstisna kaldırıldı; sınırı aşan nöbet varsa Liste denetimi'nde görünür.");
  },
  /* yayın: yalnız yönetici */
  yyYayinla(b) {
    const ay = b.dataset.ay;
    if (!ylYonetici() || !yayinBilgi().taslak.includes(ay) || !ylDogru()) return;
    if (S.arm !== "yy:" + ay) {
      S.arm = "yy:" + ay;
      render();
      return;
    }
    S.arm = null;
    S.yyAy = S.yyGeri = null;
    const [yol, v] = yayinBelge(aySonu(ay));
    enqueue(yol, () => S.db.doc(yol).set(v));
    render();
    toast(`Liste ${ntAyAd(ay)} sonuna kadar yayınlandı; personel artık görüyor.`);
  },
  yyGeri(b) {
    const ay = b.dataset.ay;
    if (!ylYonetici() || !yayinBilgi().acik.includes(ay) || !ylDogru()) return;
    if (S.arm !== "yg:" + ay) {
      S.arm = "yg:" + ay;
      render();
      return;
    }
    S.arm = null;
    S.yyAy = S.yyGeri = null;
    const [yol, v] = yayinBelge(aySonu(ntAyEk(ay, -1)));
    enqueue(yol, () => S.db.doc(yol).set(v));
    render();
    toast(`${ntAyAd(ay)} ve sonrası taslağa çekildi; personel artık görmüyor.`);
  },
  ylGunAc(b) {
    S.yd = null;
    S.ecAy = b.dataset.t.slice(0, 7);
    S.uGun = b.dataset.t;
    S.cGor = "gun";
    uSekmeGit("cizelge");
  },
  /* ayın listesi */
  ylFAc(b) {
    if (!ylKurulur(b.dataset.ay)) return;
    S.ylF = { ay: b.dataset.ay, zorla: {} };
    S.exF = null;
    S.arm = null;
    render();
  },
  ylFKapat() {
    if (S.ylF && S.ylF.busy) return;
    S.ylF = null;
    S.arm = null;
    render();
  },
  ylHesapla() {
    const F = S.ylF;
    if (!F || F.busy || !ecYazar() || !ylKurulur(F.ay) || !ylUretHazir(F.ay)) return;
    const G = (S.ylF = { ay: F.ay, zorla: F.zorla || {}, ger: F.ger || "", hesap: true });
    S.arm = null;
    render();
    /* önce "hesaplanıyor" çizilsin */
    setTimeout(() => {
      if (S.ylF !== G) return;
      try {
        const { V, I, sira } = ylUretV(G.ay);
        if (V.kisiler.filter(k => !(k.ilk > G.ay) && !(k.son && k.son < G.ay)).length < 5) S.ylF = { ay: G.ay, zorla: {}, hata: "Listeyi kurmak için en az 5 sağlık personeli gerekir." };
        else {
          /* F.zorla: kuranın bu önizlemede seçtikleri; "oto" önceki kararı da kaldırır */
          /* kuran kendi talebini öne geçiremez: yalnız başkasının verdiği kabul ya da sıra geçerlidir */
          const ben = (ndBen() || {}).key,
            zorla = Object.fromEntries(Object.entries({ ...I.zorla, ...Object.fromEntries(Object.entries(G.zorla).filter(x => x[0].split("|")[0] !== ben)) }).filter(x => x[1] !== "oto")),
            r = (x => ({ ...x, karar: [...x.karar, ...I.hazir] }))(NM.aylik(V, { istek: I.istek, sira, zorla })),
            K = new Set(ecUyeler().filter(ylGrupMu).map(u => u.key)),
            /* çizelgeden çıkarılmış ya da ayrılmış sağlık personelinin bu ayda kalmış nöbetleri de silinir */
            eski = [...S.ekG.values()].filter(g => g && (g.nb || g.yz) && K.has(g.uye) && !r.M.ix.has(g.uye) && g.tarih > V.don && g.tarih <= V.son).map(g => ({ t: g.tarih, key: g.uye, ne: g.nb ? "nb-" : "yz-" }));
          Object.assign(G, { hesap: false, r, istek: I.istek, haric: I.haric, ara: new Set(I.istek.filter(x => x.ara).map(x => x.key + "|" + x.t)), duz: NM.duz(r.M), fark: [...NM.fark(NM.kur(V), r.M), ...eski] });
          for (const k of Object.keys(zorla)) if (G.zorla[k] === undefined) G.zorla[k] = zorla[k];
          G.imza = ylImza();
        }
      } catch (e) {
        console.error(e);
        S.ylF = { ay: G.ay, zorla: {}, hata: "Liste hesaplanamadı; sayfayı yenileyip yeniden deneyin." };
      }
      render();
    }, 60);
  },
  /* sığan izin parçası: o günler kabul, kalanı ret */
  ylKararKirp(b) {
    const F = S.ylF;
    if (!F || !F.r || F.busy) return;
    for (const t of b.dataset.g.split(",")) F.zorla[b.dataset.k + "|" + t] = t >= b.dataset.a && t <= b.dataset.b ? "kabul" : "red";
    GIRACT.ylHesapla();
  },
  /* sıra: ay sahiplenilir → kararlar (talep bu arada değiştiyse durur) → liste ve izinler → ay tamamlandı. Yarıda kalırsa ay
     "yazımı tamamlanmadı" görünür ve yeniden kurulur; verilmiş kararlar geçerli kalır */
  async ylIsle() {
    const F = S.ylF;
    if (!F || !F.r || F.busy || !ecYazar() || !ylKurulur(F.ay) || !ylUretHazir(F.ay) || F.imza !== ylImza()) return render();
    const ist = ylIst(F.r.ihlal);
    if (ist.length && (!ylYonetici() || !ylGerOk(F.ger))) return;
    if (S.arm !== "yl:yaz") {
      S.arm = "yl:yaz";
      render();
      return;
    }
    S.arm = null;
    F.busy = true;
    render();
    const { ay } = F,
      M = F.r.M,
      kim = ndKim(),
      ben = (ndBen() || {}).key,
      yol = "nobetAy/" + ay,
      once = (ylAyBelge(ay) || {}).zaman || null,
      belge = { ay, devir: Object.fromEntries(NM.dagilim(M).filter(x => x.devir).map(x => [x.key, x.devir])), taban: M.V.bas.slice(0, 7), kisiler: M.V.kisiler.filter(k => !(k.ilk > ay) && !(k.son && k.son < ay)).map(k => k.key), pazarYok: M.V.pazarYok.filter(x => x[1] === ay).map(x => x[0]), ad: kim.ad, kul: kim.id, zaman: kim.zaman, durum: "yaziliyor" },
      kisi = new Map();
    for (const k of F.r.karar) if (k.key !== ben && !F.ara.has(k.key + "|" + k.t)) kisi.set(k.key, [...(kisi.get(k.key) || []), k]);
    const yaziyorum = v => {
      S.ayL = new Map(S.ayL || []).set(ay, v);
      S.ndVer = (S.ndVer || 0) + 1;
    };
    try {
      await FB.db.runTransaction(async tx => {
        const d = await tx.get(FB.db.doc(yol));
        if (((d.exists && d.data().zaman) || null) !== once) throw { code: "degisti", m: "Bu ayın listesini bu arada başka bir yetkili kurdu." };
        tx.set(FB.db.doc(yol), belge);
      });
      yaziyorum(belge);
      for (const [key, L] of kisi) {
        const r = ntGet(ay, key),
          ref = FB.db.doc("nobetTalep/" + r.id),
          sonuc = { ...(r.sonuc || {}) };
        for (const k of L) sonuc[k.t] = { k: k.k, n: ylKararNotu(k), ad: kim.ad, zaman: kim.zaman, ...(k.k === "red" && ["sira", "kisi"].includes(k.neden) ? { c: true } : {}) };
        await FB.db.runTransaction(async tx => {
          const d = await tx.get(ref),
            v = d.exists ? d.data() : {},
            im = x => JSON.stringify([[...(x.gunler || [])].sort(), Object.entries(x.maz || {}).sort()]);
          if (im(v) !== im(r)) throw { code: "degisti", m: `${ylAd(key)} talebini bu arada değiştirdi.` };
          tx.update(ref, { sonuc });
        });
        S.ntL.set(r.id, { ...r, sonuc });
      }
    } catch (e) {
      if (!e || e.code !== "degisti") console.warn("Liste işlenmedi", e);
      F.busy = false;
      render();
      return toast(e && e.m ? `${e.m} Liste işlenmedi; yeniden hesaplayın.` : navigator.onLine === false || (e && e.code === "unavailable") ? "İnternet bağlantısı yok; liste işlenmedi." : "Liste işlenmedi. " + errMsg(e));
    }
    const kabul = k => k.k === "kabul" && k.kod === "y" && k.key !== ben,
      /* elle girilmiş izin ya da rapor kaydı talebin kaydıyla değiştirilmez */
      izin = F.r.karar.filter(k => kabul(k) && !ylElleYok(k.key, k.t)).map(k => [k.key, k.t]),
      I = new Set(izin.map(x => x.join("|"))),
      /* yeniden kurulumda artık kabul olmayan izinler (haric: bu kurulumda talep olarak ele alınanlar; önceden onaylanmış izin kalır) */
      sil = [...S.ekG.values()].filter(g => g && g.tl && g.tarih > M.V.don && F.haric.has(g.uye + "|" + g.tarih) && g.uye !== ben && !I.has(g.uye + "|" + g.tarih)).map(g => ylIzinSil(g.uye, g.tarih)).filter(Boolean),
      ek = [...sil.map(x => [...x, true]), ...(ist.length ? [ylIstisnaBelge(ist, F.ger)] : [])],
      sinir = yayinKur();
    if (sinir < yayinSon()) ek.push(yayinBelge(sinir));
    /* yılın ilk ayının devri, önceki yıl kapandıktan sonra yeniden hesaplandıysa belgesi de düzelir */
    const b0 = M.V.bas.slice(0, 7),
      x0 = ylAyBelge(b0);
    if (b0 !== ay && x0 && JSON.stringify(Object.entries(x0.devir || {}).sort()) !== JSON.stringify(Object.entries(M.V.devir0).sort())) ek.push(["nobetAy/" + b0, (({ id, ...v }) => ({ ...v, devir: M.V.devir0 }))(x0)]);
    const son = { ...belge, durum: "tamam" };
    ek.push([yol, son]);
    const o = ylYaz(M, F.fark, [], ek, izin);
    yaziyorum(son);
    render();
    try {
      const tamam = await ylBekle(o);
      S.ylF = null;
      S.ecAy = ay;
      S.cGor = "tablo";
      uSekmeGit("cizelge");
      S.cGor = "tablo";
      render();
      const kn = F.r.karar.some(k => k.key === ben);
      toast(tamam ? `${ntAyAd(ay)} listesi kuruldu${kisi.size ? `, ${kisi.size} kişinin talebi karara bağlandı` : ""}.${yayinTaslak(ay + "-01") ? " Taslak: personel henüz görmüyor." : ""}${kn ? " Kendi talebinizi başka bir yetkili onaylamalı." : ""}` : YL_SIRADA);
    } catch (e) {
      F.busy = false;
      render();
      toast(errMsg(e));
    }
  },
  /* bu düzenden önce kurulmuş ileri ayların nöbetleri (yalnız taslaktaysa; iki dokunuş) */
  ylEskiSil() {
    const A = ylEskiAylar();
    if (!ecYazar() || !A.length || A.some(a => !yayinTaslak(a + "-01")) || !ylDogru()) return;
    if (S.arm !== "yl:eski") {
      S.arm = "yl:eski";
      render();
      return;
    }
    S.arm = null;
    const L = ylEskiKayit(),
      P = [];
    for (let i = 0; i < L.length; i += 400) {
      const b = FB.db.batch();
      for (const g of L.slice(i, i + 400)) {
        const { id, nb, yz, pb, pt, acl, ...v } = g,
          bos = !Object.keys(v).some(k => !["uye", "tarih"].includes(k));
        bos ? (S.ekG.delete(id), b.delete(FB.db.doc("ekipGun/" + id))) : (S.ekG.set(id, { id, ...v }), b.set(FB.db.doc("ekipGun/" + id), v));
      }
      P.push(b.commit());
    }
    S.ndVer = (S.ndVer || 0) + 1;
    ylBitir({ soz: Promise.all(P) }, "Eski liste kaldırıldı. Aylar artık talepler toplandıktan sonra kurulur.");
  },
  /* denetim */
  ylOnarAc() {
    /* sıkışık haftada arama birkaç saniye sürebilir: önce "aranıyor" çizilsin */
    const f = (S.onF = { ger: "", bek: true });
    S.isF = null;
    render();
    setTimeout(() => {
      if (S.onF !== f) return;
      f.bek = false;
      render();
    }, 60);
  },
  ylOnarKapat() {
    S.onF = null;
    S.isF = null;
    render();
  },
  ylOnarUygula() {
    if (!S.onF || S.onF.bek || !ecYazar() || !ylHazir()) return;
    const dn = ylDenetim();
    if (!dn) return;
    const r = ylOnarSonuc(dn);
    if (r !== S.onF.x) return ylDegisti();
    if (!r.ok || (r.istisna.length && (!ylYonetici() || !ylGerOk(S.onF.ger)))) return;
    const o = ylYaz(r.M, r.fark, [], r.istisna.length ? [ylIstisnaBelge(r.istisna, S.onF.ger)] : []);
    S.onF = null;
    ylBitir(o, "Liste düzeltildi.");
  }
});
ARM_KAL.push("ylIsle", "ylEskiSil", "btRed", "btGeri", "ylIstSil", "yyYayinla", "yyGeri", "pzDegis");
document.addEventListener("change", e => {
  const d = e.target.dataset;
  /* önizlemede elle karar: seçilen günler için geçerli, liste yeniden hesaplanır */
  if (d.ylkarar !== undefined) {
    const F = S.ylF;
    if (!F || !F.r || F.busy || d.ylkarar === (ndBen() || {}).key) return;
    for (const t of d.g.split(",")) F.zorla[d.ylkarar + "|" + t] = e.target.value;
    return GIRACT.ylHesapla();
  }
  if (d.yyay === undefined && d.yygeri === undefined) return;
  if (d.yyay !== undefined) S.yyAy = e.target.value;
  else S.yyGeri = e.target.value;
  S.arm = null;
  render();
});
/* istisna gerekçesi: yazarken yeniden çizmeden düğmeyi aç/kapat */
document.addEventListener("input", e => {
  if (e.target.dataset.ylger === undefined) return;
  const v = e.target.value,
    k = e.target.closest("#yan, .bt-k, .yl-ur, .ec-f, .hz-adim"),
    f = !k ? null : k.id === "yan" ? S.yd : k.matches(".bt-k") ? S.btF : k.matches(".yl-ur") ? S.ylF : k.matches(".ec-f") ? S.ecF : S.isF || S.onF;
  if (f) f.ger = v;
  const b = k && k.querySelector("[data-ylbekle]");
  if (b) b.disabled = !ylGerOk(v);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && S.yd) GIRACT.ydKapat();
});
