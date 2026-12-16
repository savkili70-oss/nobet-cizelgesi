/* Nöbet Çizelgesi · 15-yillik-liste.js
   Yıllık nöbet listesi ve yönetici işlemleri; hesaplamayı 14-nobet-motoru.js (NM) yapar.
     · Hazırla: yılın listesini oluştur, boş gün taleplerini onayla (liste kendiliğinden şekillenir), listeyi denetle/onar
     · Çizelge › Yıl: yılın tamamı, pazar sırası, kişi başı sayılar; güne dokununca yer değiştirme (yan panel)
     · Taslak ve yayın: yeni kurulan liste taslaktır; personel, yönetici "Personele yayınla" deyince görür (ekipAyar/yayin)
     · Gün aşırı istisnası: kişi ve ay için yalnız yönetici verir (ekipAyar/gaIstisna; kural sunucuda da aynı)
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
/* yılın listesi kurulurken yılın tamamı ve önceki dört hafta gerekir (aralıkta bu yıl yeniden hesaplanırken ocak–temmuz da) */
const ylUretHazir = y => ylHazir() && ylYuklu(ndEk(y + "-01-01", -28), y + "-12-31", true);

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
  const gun = {};
  for (const t of new Set(ylGrupGunleri())) gun[t.slice(0, 7)] = (gun[t.slice(0, 7)] || 0) + 1;
  let a = gzToday().slice(0, 7);
  for (let s = ntAyEk(a, 1); (gun[s] || 0) >= 24; s = ntAyEk(s, 1)) a = s;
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
function ylVeri(bas, son, don) {
  const a0 = bas.slice(0, 7),
    a1 = son.slice(0, 7),
    U = ecUyeler().filter(u => !u.gizli && ylGrupMu(u) && !(u.son && u.son < a0) && !(u.ilk && u.ilk > a1)),
    K = new Set(U.map(u => u.key)),
    g0 = ndEk(bas, -28),
    g1 = ndEk(son, 14),
    V = { bas, son, don, kisiler: U.map(u => ({ key: u.key, ad: u.ad, ilk: u.ilk, son: u.son })), nb: {}, yz: {}, izin: [], bos: [], istek: [], kilit: [], tatil: [], sinir: {}, sonTek: {} };
  const tek = {};
  for (const g of (S.ekG || new Map()).values()) {
    const t = g && g.tarih;
    if (!t || !K.has(g.uye) || t > g1) continue;
    if (EC_YOK.includes(g.tur)) {
      if (t >= g0) V.izin.push([g.uye, t]);
      continue;
    }
    if (g.nb) {
      if (t < bas && ecWd(t) === 6) (tek[t] = tek[t] || []).push(g.uye);
      if (t >= g0) {
        (V.nb[t] = V.nb[t] || []).push(g.uye);
        if (g.el) V.kilit.push([g.uye, t]);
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
      for (const t of ntKabul(r)) if (t >= g0 && t <= g1) V.bos.push([r.uye, t]);
      /* karar bekleyenler listeyi değiştirmez; yalnız düzeltme yapılırken o günlere yeni nöbet yazılmamaya çalışılır */
      for (const t of ntBekleyen(r)) if (t > gzToday() && t <= g1) V.istek.push([r.uye, t]);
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
  const B = [S.ekG, S.ntL, S.ekU, S.gaI, S.yayin, S.giris, S.ndVer, (S.ekG || { size: 0 }).size, gzToday()];
  if (!S._yl || S._yl.B.some((x, i) => x !== B[i])) S._yl = { B, m: new Map() };
  if (!S._yl.m.has(ad)) S._yl.m.set(ad, f());
  return S._yl.m.get(ad);
}
/* t gününü kapsayan mevcut liste modeli. Aralıkta t varsa sonraki yılla geçiş de hesaba katılır */
function ylModel(t) {
  const bas = t.slice(5, 7) === "12" ? t.slice(0, 7) + "-01" : t.slice(0, 4) + "-01-01",
    son = ylSonGun();
  if (!son || son < t) return null;
  return ylSakla("m" + bas, () => NM.kur(ylVeri(bas, son, gzToday())));
}
const ylAyVar = ay => ylSakla("ay" + ay, () => {
  const K = new Set(ecUyeler().filter(ylGrupMu).map(u => u.key));
  for (const g of (S.ekG || new Map()).values()) if (g && g.nb && K.has(g.uye) && g.tarih.slice(0, 7) === ay) return true;
  return false;
});

/* ---------- motor → veritabanı ---------- */
/* M: yeni liste · F: NM.fark çıktısı · el: elle yerleştirilen hücreler · ek: aynı işlemde yazılacak diğer belgeler [[yol, veri]] */
function ylYaz(M, F, el, ek) {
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
    if (eski) for (const k of ["gb", "gt", "tur", "pyok"]) if (eski[k] !== undefined) kal[k] = eski[k];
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
      const [pb, pt] = (eski && eski.nb && eski.pb && eski.pt && [eski.pb, eski.pt]) || (saat[t] || []).shift() || ["08:00", "08:00"];
      yeni = { uye: key, tarih: t, ...kal, nb: true, pb, pt, ...(E.has(key + "|" + t) || (eski && eski.el) ? { el: true } : {}) };
    } else if (yz && !kal.tur && !kal.pb && !kal.pt) yeni = { uye: key, tarih: t, yz: true, ...kal };
    else if (Object.keys(kal).length) yeni = { uye: key, tarih: t, ...kal };
    if (!yeni && !eski) continue;
    W.push(["ekipGun/" + id, yeni]);
    if (yeni) S.ekG.set(id, { id, ...yeni });
    else S.ekG.delete(id);
  }
  /* yayın sınırı ilk pakette, kayıtlardan önce gider: taslak bir an bile personele görünmesin */
  (ek || []).forEach(x => (x[0] === "ekipAyar/yayin" ? W.unshift(x) : W.push(x)));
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

/* ---------- boş gün talepleri: onay kuyruğu ---------- */
const btBekGun = r => {
  const bug = gzToday();
  return (r.gunler || []).filter(t => t > bug && !(r.sonuc && r.sonuc[t])).sort();
};
function btKuyruk() {
  if (!ecYazar()) return [];
  const K = new Set(ecUyeler().filter(u => !u.gizli).map(u => u.key));
  return [...(S.ntL || new Map()).values()]
    .filter(r => r && K.has(r.uye) && btBekGun(r).length)
    .sort((a, b) => btBekGun(a)[0].localeCompare(btBekGun(b)[0]) || String(a.zaman || "").localeCompare(String(b.zaman || "")));
}
const btKendi = r => (ndBen() || {}).key === r.uye;
/* Hazırla simgesindeki sayı: karar bekleyen talepler (kendi talebi hariç) + listedeki kural dışı durumlar */
const ylBekleyen = () => {
  try {
    if (!ecYazar()) return 0;
    const dn = ylHazir() ? ylDenetim() : null;
    return btKuyruk().filter(r => !btKendi(r)).length + (dn ? dn.I.length : 0) + ylAsili().length + (dn && ylYonetici() && yayinBilgi().acele ? 1 : 0);
  } catch (_) {
    return 0;
  }
};
function btHesap(f, r) {
  const G = btBekGun(r).filter(t => !f.cik.has(t));
  if (!G.length) return null;
  const ad = "bt" + r.id + G.join();
  return ylSakla(ad, () => {
    /* şoför vb.: liste otomatik düzenlenmez, onay yalnız talebi sonuçlandırır */
    if (!ylGrupMu(ecUyeler().find(u => u.key === r.uye))) return { ok: true, bosListe: true, disi: true, G };
    const M = ylAyVar(r.ay) ? ylModel(G[0]) : null;
    if (!M) return { ok: true, bosListe: true, G };
    return { ...NM.talep(M, r.uye, G), G };
  });
}
/* istenen günlerin bir gün öncesinde nöbeti kalan günler */
const btArife = (x, key) => {
  const D = NM.duz(x.M);
  return x.G.map(t => ndEk(t, -1)).filter(t => !x.G.includes(t) && D[t] && D[t].nb.includes(key));
};
function btKartHTML(r) {
  const u = ecUyeler().find(x => x.key === r.uye) || { key: r.uye, ad: r.ad },
    G = btBekGun(r),
    f = S.btF && S.btF.id === r.id ? S.btF : null,
    kendi = btKendi(r),
    cip = t => {
      const nb = loNbVar(u, t),
        sec = !f || !f.cik.has(t);
      return `<button type="button" class="bt-g${sec ? " on" : ""}${nb ? " nb" : ""}" data-act="btGun" data-id="${esc(r.id)}" data-t="${esc(t)}" aria-pressed="${sec}" title="${nb ? "O gün nöbetli" : "O gün nöbeti yok"}"${f ? "" : " disabled"}><b>${+t.slice(8)} ${AYLAR[+t.slice(5, 7) - 1].slice(0, 3)}</b><small>${EC_GUN[ecWd(t)]} · ${nb ? "nöbetli" : "boş"}</small></button>`;
    };
  let h = `<div class="bt-k${f ? " ac" : ""}"><div class="bt-ust">${uAv(u)}<span class="u-li-m"><strong>${esc(u.ad)}</strong><small>${r.not ? "“" + esc(r.not) + "”" : "gerekçe yok"} · ${ndSaat(r.zaman)}</small></span>${f ? "" : `<button type="button" class="btn sm pri" data-act="btAc" data-id="${esc(r.id)}">İncele</button>`}</div><div class="bt-gl">${G.map(cip).join("")}</div>`;
  if (f) {
    const x = btHesap(f, r),
      kapat = `<button type="button" class="btn" data-act="btKapat">Kapat</button>`;
    /* karar, ekranda gösterilen sonuca verilir (btOnay bunu denetler) */
    f.x = x;
    if (kendi) h += `<p class="u-not">Kendi talebinizi onaylayamazsınız; başka bir yetkili onaylamalı.</p><div class="adder bt-ey">${kapat}</div>`;
    else if (!x) h += `<p class="u-not">Karar vermek için en az bir gün seçin.</p><div class="adder bt-ey">${kapat}</div>`;
    else {
      h += x.disi ? `<p class="u-not">Bu grubun listesi şimdilik otomatik düzenlenmiyor. Onay talebi sonuçlandırır; nöbeti varsa günü Çizelge'den elle düzenleyin.</p>` : x.bosListe ? `<p class="nd-uy">✓ Bu ayın listesi henüz yok. Onaylanan günlere liste oluşturulurken nöbet yazılmaz.</p>` : ylSonucHTML(x, f.ger);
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
  const L = btKuyruk();
  return (L.length ? `<div class="bt-l">${L.map(btKartHTML).join("")}</div>` : `<p class="u-not">Karar bekleyen boş gün talebi yok.</p>`) + btKararHTML();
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
      `<li><b>${esc(ylAd(r.uye) === r.uye ? r.ad || "" : ylAd(r.uye))}</b>${G.map(t => {
        const s = r.sonuc[t],
          arm = S.arm === `btg:${r.id}|${t}`;
        return `<div class="bt-kr"><span class="st st-${s.k === "kabul" ? "ok" : "crit"}">${ylGn(t)} · ${s.k === "kabul" ? "onaylandı" : "reddedildi"}</span><small>${esc(s.n || "")}</small><button type="button" class="btn sm${arm ? " arm" : ""}" data-act="btGeri" data-id="${esc(r.id)}" data-t="${esc(t)}">${arm ? "Karar geri alınsın mı?" : "Kararı geri al"}</button></div>`;
      }).join("")}</li>`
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
  return `<div class="av-tw"><table class="av-t"><thead><tr><th>Kişi</th><th>Nöbet</th><th>Cmt</th><th>Pazar</th><th>Tatil</th><th title="Yazılı, gelmez (en az 6 gün izin)">Y. gelmez</th><th>Gün aşırı</th><th>Ort. ara</th>${ay.map(i => `<th class="av-ay">${AYLAR[i].slice(0, 3)}</th>`).join("")}</tr></thead><tbody>${O.map(
    o =>
      `<tr><td><span class="yl-kn" style="${kisiStil(o.key)}"></span><b>${esc(o.ad)}</b></td><td><b>${o.n}</b></td><td>${o.cmt}</td><td>${o.paz}</td><td>${o.tat}</td><td>${o.yz}</td><td>${o.ga}</td><td>${o.ara.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} gün</td>${ay
        .map(i => `<td class="av-ay">${Object.entries(o.aylar).reduce((a, [k, n]) => a + (+k.slice(5) === i + 1 ? n : 0), 0) || "—"}</td>`)
        .join("")}</tr>`
  ).join("")}</tbody></table></div>`;
}
/* 12 ay takvimi: D = {t:{nb,yz}} */
function ylTakvimHTML(Y, D, kisi, tikla) {
  const bug = gzToday();
  let h = `<div class="yl-aylar">`;
  for (let m = 1; m <= 12; m++) {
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
  if (!T.length && yayinGizli(`${Y}-12-31`)) return h + yayinYokHTML(String(Y));
  if (!T.length)
    return h + `<section class="u-kart u-bos">${uSvg(U_IC.cizelge)}<p>${Y} için sağlık personeli listesi henüz oluşturulmadı.</p>${ecYazar() ? `<button type="button" class="btn pri" data-act="uSekme" data-s="hazirla">Listeyi oluştur</button>` : ""}</section>`;
  const M = ylSakla("ozet" + Y, () => NM.kur(ylVeri(T[0].slice(0, 7) + "-01", T[T.length - 1], bug < T[0] ? ndEk(T[0], -1) : bug))),
    O = NM.ozet(M).filter(o => o.n),
    n = O.map(o => o.n),
    sirada = T.find(t => t >= bug && ecWd(t) === 6),
    ben = (uBen() || {}).key,
    kisi = S.ylK === undefined ? null : S.ylK;
  if (yayinGizli(`${Y}-12-31`)) h += `<p class="u-not">${ntAyAd(yayinSon().slice(0, 7))} sonuna kadar yayınlanan bölüm gösteriliyor.</p>`;
  if (ecYazar() && T.some(yayinTaslak)) h += `<section class="u-kart yy-k"><div class="u-kart-b"><h3>Taslak liste</h3></div>${yayinHTML()}</section>`;
  h += `<section class="av-hero"><p>${uSvg(U_IC.cizelge)} ${Y} nöbet listesi · sağlık personeli</p><strong>${T.reduce((a, t) => a + D[t].nb.length, 0).toLocaleString("tr-TR")} nöbet</strong><div class="av-form"><span>Kişi başı <b>${Math.min(...n) === Math.max(...n) ? n[0] : Math.min(...n) + "–" + Math.max(...n)}</b></span><span>Pazar <b>${T.filter(t => ecWd(t) === 6).length}</b></span>${sirada ? `<span>Sıradaki pazar <b>${ylGn(sirada)} · ${D[sirada].nb.map(ylIlk).join(", ")}</b></span>` : ""}</div></section>`;
  h += `<div class="yl-suz" role="group" aria-label="Kişiye göre vurgula"><button type="button" class="chip${kisi ? "" : " on"}" data-act="ylKisi" data-k="">Herkes</button>${U.map(u => `<button type="button" class="chip${kisi === u.key ? " on" : ""}" data-act="ylKisi" data-k="${esc(u.key)}" aria-pressed="${kisi === u.key}"><span class="yl-kn" style="${kisiStil(u.key)}"></span>${ylIlk(u.key)}${u.key === ben ? " (siz)" : ""}</button>`).join("")}</div>`;
  h += ylTakvimHTML(Y, D, kisi, true);
  h += `<section class="u-kart"><div class="u-kart-b"><h3>Kişi başı dağılım</h3></div>${ylOzetTablo(O, true)}</section>`;
  h += `<section class="u-kart"><div class="u-kart-b"><h3>Pazar sırası</h3></div><p class="u-not">Pazar tek çalışan, ertesi pazar yazılır ama gelmez ve o pazarı içine alan kesintisiz en az 6 gün nöbet almaz.</p>${ylPazarHTML(D, Y, kisi)}</section>`;
  return h;
}

/* ---------- Hazırla ---------- */
function ylUretPanel() {
  const F = S.ylF;
  if (!F) return "";
  let h = `<div class="yl-ur"><div class="u-ay"><button type="button" class="u-ib" data-act="ylFY" data-d="-1" aria-label="Önceki yıl">${uSvg(U_IC.sol, 2.2)}</button><b>${F.y}</b><button type="button" class="u-ib" data-act="ylFY" data-d="1" aria-label="Sonraki yıl">${uSvg(U_IC.sag, 2.2)}</button></div>`;
  if (F.hata) h += `<ul class="nd-e"><li>${esc(F.hata)}</li></ul>`;
  if (!ylUretHazir(F.y)) return h + `<p class="u-not yl-bek">Kayıtlar yükleniyor…</p></div>`;
  if (F.hesap) return h + `<p class="u-not yl-bek">${F.y} listesi hesaplanıyor…</p></div>`;
  /* yazılırken kayıtlar zaten değişir: o sırada "yeniden hesaplayın" denmez */
  const ayni = F.M && (F.busy || F.imza === ylImza());
  if (!F.M || !ayni) {
    const bug = gzToday(),
      d0 = bug >= `${F.y}-01-01` ? ndEk(bug, 1) : `${F.y}-01-01`,
      K = new Set(ecUyeler().filter(ylGrupMu).map(u => u.key)),
      var_ = [...(S.ekG || new Map()).values()].filter(g => g && g.nb && K.has(g.uye) && g.tarih >= d0 && g.tarih.slice(0, 4) === String(F.y)),
      kl = var_.filter(g => g.el).length,
      kim = ylUretV(F.y).kisiler;
    return (
      h +
      `${F.M ? `<p class="u-not">Kayıtlar değişti; listeyi yeniden hesaplayın.</p>` : ""}<p class="u-not">${ylGn(d0)} – 31 Aralık ${F.y} arası, <b>${kim.length} sağlık personeli</b> için kurulur: ${kim.map(k => esc(k.ad) + (k.ilk && k.ilk > `${F.y}-01` ? ` (${AYLAR[+k.ilk.slice(5) - 1]} ayından)` : "") + (k.son && k.son < `${F.y}-12` ? ` (${AYLAR[+k.son.slice(5) - 1]} sonuna kadar)` : "")).join(", ")}. Eksik ya da fazla varsa önce <button type="button" class="lk-link" data-act="hzEkip">Ekip ve haftalık plan</button>'ı düzeltin.</p><p class="u-not">Girilmiş izinler, onaylı boş günler${kl ? ` ve elle yerleştirilen ${kl} nöbet` : ""} korunur. Önce önizleme gelir, çizelge değişmez.</p>${btKuyruk().some(r => btBekGun(r).some(t => t >= d0 && t.slice(0, 4) === String(F.y))) ? `<p class="u-not">Karar bekleyen boş gün talepleri var. Şimdi karar verirseniz liste onaylanan günlere göre kurulur; sonradan onaylarsanız liste kendiliğinden düzelir.</p>` : ""}${var_.length > kl ? `<p class="yl-uy">Bu aralıkta yazılı ${var_.length - kl} nöbet var; işlediğinizde yeni listeyle değişir.</p>` : ""}<div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="ylHesapla">Listeyi hesapla</button><button type="button" class="btn" data-act="ylFKapat">Vazgeç</button></div></div>`
    );
  }
  const O = F.ozet,
    I = ylDiger(F.ihlal),
    ist = ylIst(F.ihlal),
    engel = ist.length && !ylYonetici(),
    arm = S.arm === "yl:yaz";
  h += I.length ? `<ul class="nd-e">${I.slice(0, 12).map(x => `<li>${esc(ylIhlalMetin(x))}</li>`).join("")}${I.length > 12 ? `<li>… ve ${I.length - 12} uyarı daha</li>` : ""}</ul>` : ist.length ? "" : `<p class="nd-uy">✓ Kuralların tamamına uygun: art arda nöbet yok, ayda en fazla 2 gün aşırı, yazılı-gelmez izinleri en az 6 gün.</p>`;
  if (ist.length) h += ylIstHTML(ist, F.ger);
  h += ylOzetTablo(O, false);
  h += `<details class="u-bosk"><summary>Takvim önizlemesi</summary>${ylTakvimHTML(F.y, F.duz, null, false)}</details>`;
  {
    const s = yayinKur(),
      /* bugün görünen ama sınır konunca gizlenecek öteki grup kayıtları */
      G = new Set([...(S.ekG || new Map()).values()].filter(g => g && (g.nb || g.pb) && !EC_YOK.includes(g.tur) && g.tarih > s && !yayinTaslak(g.tarih)).map(g => (ecUyeler().find(u => u.key === g.uye) || {}).unvan || "").filter(x => x && norm(x) !== norm(LO_GRUP[0].unvan)));
    if (G.size) h += `<p class="yl-uy">${ntAyAd(s.slice(0, 7))} sonrasına girilmiş ${[...G].map(esc).join(", ")} kayıtları da liste yayınlanana kadar personelden gizlenecek.</p>`;
    h += s > F.M.V.don ? `<p class="yl-uy">${ntAyAd(s.slice(0, 7))} sonuna kadarki bölüm yayında: işlediğinizde personel değişikliği hemen görür.${s < F.M.V.son ? " Sonrası taslak kalır." : ""}</p>` : `<p class="u-not">Liste taslak olarak kaydedilir. Personel, yönetici yayınlayana kadar görmez.</p>`;
  }
  h += `<div class="adder" style="margin:0"><button type="button" class="btn pri${arm ? " arm" : ""}" data-act="ylIsle"${F.busy || engel || (ist.length && !ylGerOk(F.ger)) ? " disabled" : ""}${ist.length && !engel && !F.busy ? " data-ylbekle" : ""}>${F.busy ? "Yazılıyor…" : arm ? `${F.fark.length} kayıt değişecek, işlensin mi?` : ist.length ? "İstisnayı onayla, çizelgeye işle" : "Çizelgeye işle"}</button><button type="button" class="btn" data-act="ylFKapat"${F.busy ? " disabled" : ""}>Vazgeç</button></div>`;
  return h + `</div>`;
}
/* hesaplanan listenin dayandığı kayıtların özeti: araya başka değişiklik girerse eski liste yazılmaz */
function ylImza() {
  return ylSakla("imza" + S.ylF.y, () => {
    const V = ylUretV(S.ylF.y);
    return JSON.stringify([V.don, V.kisiler, Object.entries(V.nb).sort(), Object.entries(V.yz).sort(), V.izin.map(String).sort(), V.bos.map(String).sort(), V.kilit.map(String).sort(), Object.entries(V.sinir).sort()]);
  });
}
function ylUretV(y) {
  const bas = `${y}-01-01`,
    bug = gzToday();
  return ylVeri(bas, `${y}-12-31`, bug >= bas ? bug : ndEk(bas, -1));
}
function ylDenetim() {
  return ylSakla("denetim", () => {
    const t = ndEk(gzToday(), 1),
      M = ylModel(t);
    return M ? { M, I: NM.denetle(M, M.don + 1) } : null;
  });
}
/* otomatik planlanmayan gruplarda (şoför) onaylanan boş güne rağmen duran nöbetler: elle düzenlenmeyi bekler */
function ylAsili() {
  return ylSakla("asili", () => {
    const bug = gzToday(),
      O = [];
    for (const r of (S.ntL || new Map()).values()) {
      const u = r && ecUyeler().find(x => x.key === r.uye);
      if (u && !ylGrupMu(u)) for (const t of ntKabul(r)) if (t > bug && loNbVar(u, t)) O.push({ u, t });
    }
    return O.sort((a, b) => a.t.localeCompare(b.t));
  });
}
function uHazirlaHTML() {
  if (!ylHazir()) return navigator.onLine === false ? `<section class="u-kart"><p class="u-not">İnternet bağlantısı yok. Talepler ve liste, bağlantı gelince buradan düzenlenir.</p></section>` : YL_YUK;
  const bug = gzToday(),
    sonGun = ntSonGun(),
    son = ylSonGun(),
    hedefY = +bug.slice(0, 4) + (+bug.slice(5, 7) >= 10 ? 1 : 0),
    var_ = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].every(m => `${hedefY}-${String(m).padStart(2, "0")}` < bug.slice(0, 7) || ylAyVar(`${hedefY}-${String(m).padStart(2, "0")}`)),
    bt = btKuyruk().filter(r => !btKendi(r)),
    dn = ylDenetim(),
    as = ylAsili();
  let bek = [];
  try {
    bek = ndListe().filter(r => r.durum === "sorumlu" && ndRol(r).sor);
  } catch (_) {}
  const kart = (no, durum, baslik, ic) =>
    `<section class="u-kart hz-adim ${durum}"><div class="hz-bas"><span class="hz-no">${durum === "tamam" ? "✓" : no}</span><div><h3>${baslik}</h3></div></div>${ic}</section>`;
  let h = kart(
    1,
    var_ ? "tamam" : "aktif",
    `${hedefY} nöbet listesi`,
    S.ylF
      ? ylUretPanel()
      : `<p class="u-not">${var_ ? `Liste ${ndTR(son)} tarihine kadar hazır. Talep onayı ve yer değiştirme listeyi kendiliğinden günceller; yeniden oluşturmak gerekmez.` : `${hedefY} yılının sağlık personeli listesi henüz yok. Pazar sırası, 6 günlük izin ve eşit dağıtım kurallarıyla tek seferde kurulur.`}</p><div class="adder" style="margin:0"><button type="button" class="btn${var_ ? "" : " pri"}" data-act="ylFAc" data-y="${hedefY}">${var_ ? "Yeniden oluştur" : `${hedefY} listesini oluştur`}</button>${son ? `<button type="button" class="btn${var_ ? " pri" : ""}" data-act="ylGoster" data-y="${var_ ? hedefY : son.slice(0, 4)}">Yıl görünümünü aç</button>` : ""}</div>`
  );
  if (yayinSonKayit().slice(0, 7) > bug.slice(0, 7) || yayinTaslak(bug)) {
    const tas = yayinBilgi().taslak.length > 0;
    h += kart(2, tas ? "aktif" : "tamam", tas ? "Yayın · liste taslak" : "Yayın", yayinHTML());
  }
  h += kart(
    3,
    bt.length ? "aktif" : "tamam",
    `Boş gün talepleri${bt.length ? ` <span class="u-say">${bt.length}</span>` : ""}`,
    `${btKuyrukHTML()}<label class="hz-son"><span>Sonraki ay için talepler her ayın</span><input class="in" type="number" min="1" max="28" value="${sonGun}" data-ntson aria-label="Talep son günü"><span>gününe kadar açık; daha ileri aylar hep açık</span></label>`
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
      if (I.length > 15) ic += `<p class="u-not">Bu kadar çok uyarı çoğunlukla ekip değişince çıkar (ayrılan ya da çıkarılan kişi). Böyle durumda yukarıdaki <b>Yeniden oluştur</b> daha dengeli sonuç verir; geçmiş günler ve elle yerleştirilenler korunur.</p>`;
      if (S.onF) ic += ylOnarHTML(dn);
      else if (S.isF && ist.length)
        ic += `${ylIstHTML(ist, S.isF.ger)}<div class="adder bt-ey"><button type="button" class="btn pri" data-act="ylIstOnay"${!ylYonetici() || !ylGerOk(S.isF.ger) ? " disabled" : ""}${ylYonetici() ? " data-ylbekle" : ""}>İstisnayı onayla</button><button type="button" class="btn" data-act="ylOnarKapat">Vazgeç</button></div>`;
      else
        ic += `<p class="u-not">“Düzeltme öner” nöbetleri en az değişiklikle yeniden yerleştirir; önce ne değişeceğini gösterir.</p><div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="ylOnarAc">Düzeltme öner</button>${ist.length && ylYonetici() ? `<button type="button" class="btn" data-act="ylIstAc">Olduğu gibi kalsın, istisna ver</button>` : ""}</div>`;
    } else if (dn) ic = `<p class="u-not">Yarından listenin sonuna kadar kural dışı bir durum yok.</p>`;
    if (as.length)
      ic += `<ul class="nd-e">${as.map(x => `<li>${esc(x.u.ad)}: ${ylGn(x.t)} günü onaylı boş günü ama nöbeti duruyor (${esc(x.u.unvan || "")} listesi elle düzenlenir). <button type="button" class="lk-link" data-act="ylGunAc" data-t="${x.t}">Günü aç</button></li>`).join("")}</ul>`;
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
      const [yol, v] = btKarar(r, x.G, "kabul", x.disi ? "" : "liste oluşturulurken dikkate alınacak");
      S.btF = null;
      enqueue(yol, () => S.db.doc(yol).set(v));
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
    const o = ylYaz(x.M, x.fark, [], ek);
    S.btF = null;
    ylBitir(o, x.fark.length ? `${ad} için ${x.G.length} gün onaylandı, liste güncellendi.` : `${ad} için ${x.G.length} gün onaylandı.`);
  },
  btRed(b) {
    const f = S.btF,
      r = f && S.ntL.get(b.dataset.id);
    if (!r || f.id !== r.id || !ecYazar() || (ndBen() || {}).key === r.uye) return;
    const G = btBekGun(r).filter(t => !f.cik.has(t)),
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
      t = b.dataset.t;
    if (!r || !r.sonuc || !r.sonuc[t] || !ecYazar() || btKendi(r)) return;
    const a = `btg:${r.id}|${t}`;
    if (S.arm !== a) {
      S.arm = a;
      render();
      return;
    }
    S.arm = null;
    const { id, ...d } = r,
      sonuc = { ...r.sonuc };
    delete sonuc[t];
    const v = { ...d, sonuc };
    if (!Object.keys(sonuc).length) delete v.sonuc;
    S.ntL.set(id, { id, ...v });
    enqueue("nobetTalep/" + id, () => S.db.doc("nobetTalep/" + id).set(v));
    render();
    toast("Karar geri alındı; gün yeniden karar bekliyor. Liste değişmedi.");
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
  /* yıl üretimi */
  ylFAc(b) {
    S.ylF = { y: +b.dataset.y };
    S.exF = null;
    render();
  },
  ylFKapat() {
    S.ylF = null;
    S.arm = null;
    render();
  },
  ylFY(b) {
    if (!S.ylF || S.ylF.busy || S.ylF.hesap) return;
    const y = S.ylF.y + +b.dataset.d,
      bu = +gzToday().slice(0, 4);
    if (y < bu || y > bu + 2) return;
    S.ylF = { y };
    S.arm = null;
    render();
  },
  ylHesapla() {
    const F = S.ylF;
    if (!F || !ecYazar() || !ylUretHazir(F.y)) return;
    const V = ylUretV(F.y);
    if (V.kisiler.length < 5) {
      S.ylF = { y: F.y, hata: "Listeyi kurmak için en az 5 sağlık personeli gerekir." };
      render();
      return;
    }
    S.ylF = { y: F.y, hesap: true };
    render();
    /* önce "hesaplanıyor" çizilsin */
    setTimeout(() => {
      const G = S.ylF;
      if (!G || !G.hesap) return;
      try {
        const V = ylUretV(G.y),
          M = NM.uret(V);
        /* çizelgeden çıkarılmış ya da ayrılmış sağlık personelinin bu aralıkta kalmış nöbetleri de silinir */
        const K = new Set(ecUyeler().filter(ylGrupMu).map(u => u.key)),
          eski = [...S.ekG.values()].filter(g => g && (g.nb || g.yz) && K.has(g.uye) && !M.ix.has(g.uye) && g.tarih > V.don && g.tarih <= V.son).map(g => ({ t: g.tarih, key: g.uye, ne: g.nb ? "nb-" : "yz-" }));
        S.ylF = { y: G.y, M, ger: "", duz: NM.duz(M), ozet: NM.ozet(M), ihlal: NM.denetle(M, M.don + 1), fark: [...NM.fark(NM.kur(V), M).filter(f => f.t <= V.son), ...eski] };
        S.ylF.imza = ylImza();
      } catch (e) {
        console.error(e);
        S.ylF = { y: G.y, hata: "Liste hesaplanamadı; sayfayı yenileyip yeniden deneyin." };
      }
      render();
    }, 60);
  },
  async ylIsle() {
    const F = S.ylF;
    if (!F || !F.M || F.busy || !ecYazar() || !ylUretHazir(F.y) || F.imza !== ylImza()) return render();
    const ist = ylIst(F.ihlal);
    if (ist.length && (!ylYonetici() || !ylGerOk(F.ger))) return;
    if (S.arm !== "yl:yaz") {
      S.arm = "yl:yaz";
      render();
      return;
    }
    S.arm = null;
    F.busy = true;
    const sinir = yayinKur(),
      ek = ist.length ? [ylIstisnaBelge(ist, F.ger)] : [];
    if (sinir < yayinSon()) ek.push(yayinBelge(sinir));
    const o = ylYaz(F.M, F.fark, [], ek);
    render();
    try {
      const tamam = await ylBekle(o);
      S.ylF = null;
      S.ylY = F.y;
      S.cGor = "yil";
      uSekmeGit("cizelge");
      S.cGor = "yil";
      render();
      toast(tamam ? `${F.y} listesi oluşturuldu: ${F.fark.length} kayıt.${yayinTaslak(F.y + "-12-31") ? ` Taslak: ${yayinTaslak(F.y + "-01-31") ? "personel henüz görmüyor." : `personel ${ntAyAd(ntAyEk(yayinSon().slice(0, 7), 1))} ve sonrasını henüz görmüyor.`}` : ""}` : YL_SIRADA);
    } catch (e) {
      F.busy = false;
      render();
      toast(errMsg(e));
    }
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
ARM_KAL.push("ylIsle", "btRed", "btGeri", "ylIstSil", "yyYayinla", "yyGeri");
document.addEventListener("change", e => {
  const d = e.target.dataset;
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
