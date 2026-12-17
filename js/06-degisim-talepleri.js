/* Nöbet Çizelgesi · 06-degisim-talepleri.js
   Nöbet değişim talebi: kurallar, onay akışı, form; ortak giriş/değişim olay dinleyicileri.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---- Nöbet değişim talebi: talep eden → karşı taraf → sağlık birimi sorumlusu → çizelge ---- */
const ND_DUR = {
  karsi: ["Karşı tarafın yanıtı bekleniyor", "warn"],
  sorumlu: ["Son onay bekleniyor", "warn"],
  onay: ["Onaylandı · çizelgeye işlendi", "ok"],
  red: ["Reddedildi", "crit"],
  iptal: ["Geri çekildi", "na"]
};
const ndEk = (t, k) =>
  new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10) + k)).toISOString().slice(0, 10);
const ndGunNo = t => Math.round(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)) / 864e5);
const ndArl = (t, p) => {
  const s = ndGunNo(t) * 1440 + ecDk(p.b);
  return [s, s + (ecSureP(p.b, p.t) || 0)];
};
const ndGun = t => `${ndTR(t).slice(0, 5)} ${EC_GUN[ecWd(t)]}`;
/* nöbet grubu: çizelgedeki unvan (Sağlık Personeli, Ambulans Şoförü…); değişim yalnız aynı grup içinde */
const ndGrup = u => norm((u && u.unvan) || ""),
  ndAyniGrup = (a, b) => !!a && !!b && ndGrup(a) === ndGrup(b);
function ndNobet(K, t) {
  const g = ecGun(K.key, t);
  if (g && EC_YOK.includes(g.tur)) return null;
  const p = ecPlan(K, t);
  return p && p.b ? { b: p.b, t: p.t, nb: !!p.nb } : null;
}
function ndListe() {
  return [...(S.ndL || new Map()).values()].sort((a, b) => String(b.zaman || "").localeCompare(String(a.zaman || "")));
}
/* ana yetkili önizlemesi: ND_ON bir kişinin anahtarıyken ekran o kişinin gözünden çizilir (salt okunur) */
let ND_ON = null;
function ndHesap(u) {
  let L = [];
  try {
    L = kulL();
  } catch (_) {}
  return u && u.kulId ? L.find(k => k.id === u.kulId) || null : null;
}
function ndKulCur() {
  if (ND_ON) return ndHesap(ecUyeler().find(x => x.key === ND_ON));
  let c = null;
  try {
    c = kulCur();
  } catch (_) {}
  return c;
}
function ndAdm() {
  if (ND_ON) return false;
  let c = null;
  try {
    c = kulCur();
  } catch (_) {}
  return !!c && kulYon(c);
}
/* nöbet sorumlusu: "Nöbet sorumlusunu seç" ile işaretlenen kişiler ve seçilen görev grubundakiler; değişim taleplerine son onayı verir ve nöbet listesini hazırlar */
function ndSorKul(u) {
  if (!u) return false;
  const A = S.ekA || {},
    sl = Array.isArray(A.sorumlu) ? A.sorumlu : [];
  return (!!A.onayGrup && u.grup === A.onayGrup) || sl.includes(u.id);
}
function ndSorAd() {
  let L = [];
  try {
    L = kulL();
  } catch (_) {}
  const U = ecUyeler();
  return L.filter(ndSorKul)
    .map(k => (U.find(x => x.kulId === k.id) || {}).ad || k.ad)
    .join(", ");
}
/* nöbet sorumluları (kişi olarak seçilenler ve seçilen görev grubundakiler) */
function ndSorL() {
  let L = [];
  try {
    L = kulL();
  } catch (_) {}
  return L.filter(ndSorKul);
}
/* nöbet listesini (çizelge, ayın listesi, izin ve boş gün kararları, yer değiştirme, Excel'den yükleme, ekip, izin bakiyeleri) NÖBET SORUMLUSU ve
   YÖNETİCİ düzenler. firestore.rules duz() ile aynı kural. */
function ecYazar() {
  if (!S._cw) return false;
  let L = [];
  try {
    L = kulL();
  } catch (_) {}
  if (!L.length) return true;
  if (ND_ON) return false;
  let u = null;
  try {
    u = kulCur();
  } catch (_) {}
  return !!u && (ndSorKul(u) || kulYon(u));
}
function ndBen() {
  if (ND_ON) return ecUyeler().find(u => u.key === ND_ON && !u.gizli) || null;
  let c = null;
  try {
    c = kulCur();
  } catch (_) {}
  return c ? ecUyeler().find(u => u.kulId === c.id && !u.gizli) || null : null;
}
/* son onay: ayarlanan görev grubu ve/veya kişiler; talebin tarafları kendi talebini onaylayamaz; kimse kalmazsa kullanıcı yönetimi yetkisi olanlar */
function ndOnaylayanlar(r) {
  let L = [];
  try {
    L = kulL();
  } catch (_) {}
  const A = S.ekA || {},
    sl = Array.isArray(A.sorumlu) ? A.sorumlu : [],
    U = ecUyeler(),
    tr = new Set(r ? [r.a, r.b].map(k => (U.find(x => x.key === k) || {}).kulId).filter(Boolean) : []);
  /* acil talep: gün aşırı sınırı da aşılıyorsa yalnız yönetici, değilse nöbet sorumlusu ya da yönetici onaylar */
  if (r && r.acil) return L.filter(u => (kulYon(u) || (r.acil.yon === false && ndSorKul(u))) && !tr.has(u.id));
  let O = L.filter(u => ((A.onayGrup && u.grup === A.onayGrup) || sl.includes(u.id)) && !tr.has(u.id));
  /* yönetici yalnız hiç nöbet sorumlusu yokken onaylar (listeye yazma yetkisi de o zaman yöneticidedir) */
  if (!O.length && !ndSorL().length) O = L.filter(u => kulYon(u) && !tr.has(u.id));
  /* BT yöneticisi her talebi sonuçlandırabilir (kendisininki hariç) */
  return [...O, ...L.filter(u => kulBt(u) && !tr.has(u.id) && !O.includes(u))];
}
function ndOnayAd(r) {
  const U = ecUyeler();
  return ndOnaylayanlar(r)
    .map(k => (U.find(x => x.kulId === k.id) || {}).ad || k.ad)
    .join(", ");
}
function ndSorumluMu(r) {
  let c = null,
    L = [];
  try {
    c = ndKulCur();
    L = kulL();
  } catch (_) {}
  if (!L.length) return true;
  if (!c) return false;
  return ndOnaylayanlar(r).some(u => u.id === c.id);
}
function ndRol(r) {
  let c = null;
  try {
    c = ndKulCur();
  } catch (_) {}
  const ben = ndBen();
  return {
    talep: !!ben && ben.key === r.a,
    olusturan: !!c && r.olusturan && r.olusturan.id === c.id,
    karsi: !!ben && ben.key === r.b,
    sor: ndSorumluMu(r),
    vek: false
  };
}
function ndBekleyen() {
  return ndListe().filter(r => {
    const R = ndRol(r);
    return (r.durum === "karsi" && (R.karsi || R.vek)) || (r.durum === "sorumlu" && R.sor);
  }).length;
}
/* bir kişinin bir aydaki nöbet günleri (önceki ayın son iki günü -1 ve 0 olarak dahil); chg = {ver, al, p}: değişim uygulanmış hâli */
function ndGaL(K, ay, chg) {
  /* değişim denetimi aynı kişi ve ayı yüzlerce kez sorar: çizelgedeki hâl saklanır, değişim üstüne işlenir */
  const L = ylSakla(`ga${K.key}|${ay}`, () => {
    const [y, m] = ay.split("-").map(Number),
      n = new Date(y, m, 0).getDate(),
      o = [];
    for (let d = -1; d <= n; d++) if ((ndNobet(K, ecT(ay, d)) || {}).nb) o.push(d);
    return { n, o, ilk: ndGunNo(ay + "-01") - 1 };
  });
  if (!chg) return L.o;
  const ver = chg.ver ? ndGunNo(chg.ver) - L.ilk : null,
    al = ndGunNo(chg.al) - L.ilk,
    o = L.o.filter(d => d !== ver && d !== al);
  if (al !== ver && al >= -1 && al <= L.n && chg.p.nb) o.push(al);
  return o.sort((a, b) => a - b);
}
/* bir ay içindeki gün aşırı sayısı (ay geçişindeki çift sayılmaz) */
function ndGa(K, ay, chg) {
  const [y, m] = ay.split("-").map(Number);
  return ecGunAsiri(ndGaL(K, ay, chg), 1, new Date(y, m, 0).getDate());
}
/* kurallar: geçmiş tarih yok, iki taraf da o gün nöbetli, alan kişi o gün boş ve izinli değil, 11 saat dinlenme, ayda en fazla 2 gün aşırı;
   ay geçişindeki gün aşırı 2 hakka sayılmaz ama ardından gelen nöbet gün aşırı olamaz (ecGaGecis) */
/* Acil durum: gerekçe yazılırsa esnetilebilen kurallar (gün aşırı sınırı, 6 günlük pazar izni, onaylı boş gün) aşılabilir ve nöbet
   karşılıksız devredilebilir (tb boş): artı/eksi sonraki ayın listesinde dengelenir. Esnemeyenler: o gün izinli/raporlu ya da görevli olmak,
   bir önceki ya da sonraki gün nöbetli olmak (en az 11 saat dinlenme). Son onay: ndOnaylayanlar */
const ndAcilOk = r => !!(r && r.acil && String(r.acil.gerekce || "").trim().length >= 10);
/* pazar tek çalışma kuralı (14-nobet-motoru.js ile aynı): pazar günü grupta tek nöbetçi olur; bir sonraki pazar o kişi
   yazılı-gelmez (yz) olur ve o pazarı içine alan kesintisiz en az 6 gün (cumartesi ve pazartesi dahil) nöbet almaz. */
const ndPazarGrup = K => typeof LO_GRUP !== "undefined" && !!K && LO_GRUP.some(g => g.pazar && norm(g.unvan) === norm(K.unvan));
const ndGrupU = K => ecUyeler().filter(u => !u.gizli && norm(u.unvan) === norm(K.unvan));
/* s pazarında K grubunun tek nöbetçisi mi */
function ndPazarTek(K, s) {
  if (ecWd(s) !== 6 || !ndPazarGrup(K)) return false;
  const p = ndNobet(K, s);
  if (!p || !p.nb) return false;
  return !ndGrupU(K).some(u => u.key !== K.key && (ndNobet(u, s) || {}).nb);
}
/* s pazarının yazılı-gelmez kişisi: kayıttan; o pazar için liste henüz yoksa kuraldan (bir önceki pazarın tek çalışanı) */
function ndPazarYz(K, s) {
  const G = ndGrupU(K),
    k = G.find(u => {
      const g = ecGun(u.key, s);
      return !!(g && g.yz);
    });
  if (k) return k.key;
  if (G.some(u => (ndNobet(u, s) || {}).nb)) return null;
  const s1 = ndEk(s, -7),
    t = G.find(u => ndPazarTek(u, s1));
  return t ? t.key : null;
}
/* K'nin s pazarındaki 6 günlük izni tam mı. ekle: hesaba katılacak yeni nöbet günü · ver: aynı değişimde bıraktığı nöbet günü */
function ndYzTamam(K, s, ekle, ver) {
  const nb = t => t === ekle || (t !== ver && !!(ndNobet(K, t) || {}).nb);
  for (let k = NM.YZ_BAS; k <= NM.YZ_SON; k++) if (nb(ndEk(s, k))) return false;
  let a = 1,
    b = 1;
  while (a <= NM.IZIN_GUN && !nb(ndEk(s, -a))) a++;
  while (b <= NM.IZIN_GUN && !nb(ndEk(s, b))) b++;
  return a + b - 1 >= NM.IZIN_GUN;
}
/* K, t günü nöbet tutarsa yazılı-gelmez olduğu bir pazarın 6 günlük izni bozulur mu: o pazarı döndürür (yoksa null).
   haric: bu değişimle K'den çıkan yz pazarı */
function ndYzBosluk(K, t, haric, ver) {
  if (!ndPazarGrup(K)) return null;
  for (let k = -NM.IZIN_GUN; k <= NM.IZIN_GUN; k++) {
    const s = ndEk(t, k);
    if (ecWd(s) === 6 && s !== haric && ndPazarYz(K, s) === K.key && !ndYzTamam(K, s, t, ver)) return s;
  }
  return null;
}
function ndKontrol(r) {
  const U = ecUyeler(),
    A = U.find(x => x.key === r.a),
    B = U.find(x => x.key === r.b),
    E = [],
    W = [],
    GA = [],
    GI = [],
    bug = gzToday();
  if (!A || !B) {
    E.push("Kişi bulunamadı.");
    return { E, W };
  }
  if (A.key === B.key) E.push("Kişi kendisiyle nöbet değiştiremez.");
  else if (!ndAyniGrup(A, B))
    E.push(
      `Nöbet değişimi yalnız aynı nöbet grubundaki kişiyle yapılabilir (${A.unvan || "grupsuz"} ↔ ${B.unvan || "grupsuz"}).`
    );
  if (!r.tb && !r.acil) {
    E.push("Karşılığında alınacak nöbet seçilmedi.");
    return { E, W };
  }
  if (r.ta <= bug || (r.tb && r.tb <= bug))
    E.push("Başlamış ya da geçmiş bir nöbet değiştirilemez; en erken yarınki nöbet değiştirilebilir.");
  if (r.ta === r.tb) E.push("Aynı günün nöbetleri birbiriyle değiştirilemez.");
  /* yayını geri çekilen ay: nöbet silinmiş değildir, bu hesap göremiyordur */
  if (yayinGizli(r.ta) || yayinGizli(r.tb)) {
    E.push("Bu günlerin listesi şu anda yayında değil; yeniden yayınlanınca değerlendirilebilir.");
    return { E, W, gizli: true };
  }
  const pa = ndNobet(A, r.ta),
    pb = r.tb ? ndNobet(B, r.tb) : null;
  if (!pa) E.push(`${A.ad} için ${ndTR(r.ta)} tarihinde nöbet yok.`);
  if (r.tb && !pb) E.push(`${B.ad} için ${ndTR(r.tb)} tarihinde nöbet yok.`);
  if (E.length) return { E, W, pa, pb };
  for (const [K, ver, al, p] of [
    ...(r.tb ? [[A, r.ta, r.tb, pb]] : []),
    [B, r.tb || null, r.ta, pa]
  ]) {
    const g = ecGun(K.key, al);
    if (g && EC_YOK.includes(g.tur)) {
      E.push(`${K.ad} ${ndTR(al)} günü ${EC_TUR[g.tur][0].toLocaleLowerCase("tr")}; o gün nöbet alamaz.`);
      continue;
    }
    if (ecPlan(K, al)) {
      E.push(`${K.ad} ${ndTR(al)} günü zaten görevli.`);
      continue;
    }
    const plan = t => (t === ver ? null : ndNobet(K, t)),
      [s, e] = ndArl(al, p),
      yakin = [-2, -1, 1, 2]
        .map(k => {
          const t2 = ndEk(al, k),
            p2 = plan(t2);
          if (!p2) return null;
          const [s2, e2] = ndArl(t2, p2);
          return { t2, dn: k < 0 ? s - e2 : s2 - e };
        })
        .find(x => x && x.dn < 660);
    if (yakin) {
      E.push(
        `${K.ad}: ${ndTR(al)} nöbeti ${ndTR(yakin.t2)} göreviyle ${yakin.dn <= 0 ? "art arda geliyor (arada dinlenme yok)" : "arasında yalnız " + ecSa(yakin.dn) + " saat dinlenme bırakıyor (en az 11 saat)"}.`
      );
      continue;
    }
    /* buradan sonrası acil durumda aşılabilir (GA) */
    if (ntKabul(ntGet(al.slice(0, 7), K.key)).includes(al) && !ntIzin(ntGet(al.slice(0, 7), K.key), al)) GA.push(`${K.ad} için ${ndTR(al)} onaylı boş gün.`);
    /* 6 günlük izin: K yakındaki bir pazarın yazılı-gelmez kişisiyse alacağı nöbet iznini kısaltamaz.
       K kendi pazar tek nöbetini veriyorsa o nöbetin getirdiği yazılı-gelmez (bir sonraki pazar) karşı tarafa geçer. */
    const verTek = !!ver && ndPazarTek(K, ver),
      bos = ndYzBosluk(K, al, verTek ? ndEk(ver, 7) : null, ver);
    if (bos) GA.push(`${K.ad} ${ndTR(bos).slice(0, 5)} pazarı yazılı-gelmez; ${ndTR(al).slice(0, 5)} nöbetini alırsa 6 günlük izni bozulur.`);
    /* K karşı tarafın pazar tek nöbetini alıyorsa bir sonraki pazar yazılı-gelmez olur: 6 günlük izni tam olmalı */
    const digeri = K === A ? B : A;
    if (ndPazarTek(digeri, al)) {
      const s2 = ndEk(al, 7);
      if (!ndYzTamam(K, s2, al, ver)) GA.push(`${K.ad} ${ndTR(al).slice(0, 5)} pazar tek nöbetini alırsa ${ndTR(s2).slice(0, 5)} pazarı yazılı-gelmez olur; mevcut nöbetleriyle 6 günlük izni tamamlanmıyor.`);
    }
    /* değişen günler ve iki gün sonrası: ay sonuna denk gelen değişim sonraki ayın geçiş kuralını etkileyebilir */
    const AYL = new Set();
    for (const t of [ver, al]) for (const k of t ? [0, 1, 2] : []) AYL.add(ndEk(t, k).slice(0, 7));
    for (const ay of AYL) {
      const AY = AYLAR[+ay.slice(5) - 1];
      if ((ver && ay === ver.slice(0, 7)) || ay === al.slice(0, 7)) {
        const once = ndGa(K, ay, null),
          sonra = ndGa(K, ay, { ver, al, p });
        const sinir = gaSinir(K.key, ay);
        if (sonra > sinir && sonra > once) {
          GA.push(`${K.ad}: bu değişimle ${AY} ayında ${sonra}. kez gün aşırı nöbet oluşuyor; ayda en fazla ${sinir} olabilir.`);
          GI.push({ tip: "ga", key: K.key, ay, sayi: sonra });
        } else if (sonra > sinir)
          W.push(`${K.ad}: ${AY} ayında zaten ${sonra} kez gün aşırı nöbet var; bu değişim sayıyı artırmıyor.`);
      }
      const gOnce = ecGaGecis(ndGaL(K, ay, null)),
        gSonra = ecGaGecis(ndGaL(K, ay, { ver, al, p }));
      if (gSonra && gaSinir(K.key, ay) <= 2) {
        const m = `${K.ad}: ${ndTR(ecT(ay, gSonra[0])).slice(0, 5)}–${ndTR(ecT(ay, gSonra[1])).slice(0, 5)} ay geçişinde gün aşırı; ardından gelen ${ndTR(ecT(ay, gSonra[2])).slice(0, 5)} nöbeti de gün aşırı olamaz.`;
        if (!gOnce) {
          GA.push(m);
          GI.push({ tip: "gecis", key: K.key, ay, sayi: 3 });
        }
        else W.push(m.replace("olamaz.", "olamaz (bu durum değişimden önce de vardı)."));
      }
    }
  }
  /* son onayı verecek, talebin tarafı olmayan biri olmalı. Tek nöbet sorumlusu taraf ise değişim yalnız acil durumda istenebilir
     (yönetici onaylar); bu da talepte acil bilgisi gerektirdiği için aşılan kural gibi işlenir */
  if (["karsi", "sorumlu", undefined].includes(r.durum)) {
    const onay = acil => ndOnaylayanlar({ a: r.a, b: r.b, acil }).length > 0;
    if (!onay(null) && onay({ yon: true })) GA.push("Talebin tarafı olmayan nöbet sorumlusu yok; bu değişimi yalnız acil durumda yönetici onaylayabilir.");
    else if (!onay(r.acil ? { yon: r.acil.yon ?? GI.length > 0 } : null))
      E.push("Bu talebi onaylayacak, talebin tarafı olmayan bir nöbet sorumlusu yok; yöneticiden ikinci bir sorumlu seçmesini isteyin.");
  }
  if (GA.length) {
    if (ndAcilOk(r)) W.push(...GA);
    else E.push(...GA);
  }
  if (!ecYazar() && [r.ta, r.tb].some(t => t > ndEk(yayinSon(), -7))) W.push("Sonraki ayın listesi henüz yayınlanmadı; o aydaki nöbetlerle uyumuna son onayda bakılır.");
  return { E, W, pa, pb, GA, GI };
}
/* onayda çizelgeye işler: iki tarafın verdiği gün boşalır, aldığı gün nöbet olur */
function ndUygula(r) {
  const U = ecUyeler(),
    A = U.find(x => x.key === r.a),
    B = U.find(x => x.key === r.b);
  if (!A || !B) return false;
  S.ekG = S.ekG || new Map();
  const yaz = (K, t, p, not) => {
    const id = ecId(K.key, t),
      g = S.ekG.get(id) || null,
      o = { ...(g || { uye: K.key, tarih: t }) };
    delete o.id;
    delete o.pb;
    delete o.pt;
    delete o.nb;
    delete o.pyok;
    delete o.yz;
    delete o.el;
    delete o.acl;
    const h = K.hafta && K.hafta[ecWd(t) + 1],
      sab = !!(h && h.b && h.t && !ecTatil(t));
    if (p) {
      o.pb = p.b;
      o.pt = p.t;
      /* onaylanmış değişim: sonraki otomatik düzenlemeler bu nöbeti yerinden oynatmaz */
      if (p.nb) o.nb = o.el = true;
      /* acil değişim: kısalan 6 günlük izin kabul edilmiştir, denetim bunu yeniden sormaz */
      if (p.nb && r.acil) o.acl = true;
    } else if (sab) o.pyok = true;
    if (not) o.not = o.not ? `${o.not} · ${not}` : not;
    const bos = !o.pb && !o.pt && !o.pyok && !o.yz && !o.gb && !o.gt && !o.tur && !o.not && !o.nb;
    if (bos) {
      S.ekG.delete(id);
      enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).delete());
    } else {
      S.ekG.set(id, { id, ...o });
      const d = { ...o };
      enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).set(d));
    }
  };
  /* pazar tek nöbeti el değiştiriyorsa bir sonraki pazarın yazılı-gelmez kaydı da çalışan kişiye geçer
     (yazmadan ÖNCE belirlenir: değişim yazımı aynı pazarın kaydını değiştirebilir) */
  const devir = [
    [A, B, r.ta],
    [B, A, r.tb]
  ]
    .filter(([K, , t]) => t && ndPazarTek(K, t))
    .map(([K, Y, t]) => [K, Y, ndEk(t, 7)])
    .filter(([K, , s2]) => {
      const g = S.ekG.get(ecId(K.key, s2)),
        G = ndGrupU(K);
      /* veren kişi ertesi pazar izindeyse kaydı yoktur: o pazarın listesi hazırsa hak yine alan kişiye yazılır */
      return !!(g && g.yz) || (G.some(u => (ndNobet(u, s2) || {}).nb) && !G.some(u => (ecGun(u.key, s2) || {}).yz));
    });
  yaz(A, r.ta, null, "");
  yaz(B, r.ta, r.pa, `Değişim · ${A.ad} yerine`);
  if (r.tb) {
    yaz(B, r.tb, null, "");
    yaz(A, r.tb, r.pb, `Değişim · ${B.ad} yerine`);
  }
  for (const [K, Y, s2] of devir) {
    const idK = ecId(K.key, s2),
      gK = S.ekG.get(idK);
    if (gK && gK.yz) {
      const { id: _i, yz: _y, ...kal } = gK;
      if (!Object.keys(kal).some(k => !["uye", "tarih"].includes(k))) {
        S.ekG.delete(idK);
        enqueue("ekipGun/" + idK, () => S.db.doc("ekipGun/" + idK).delete());
      } else {
        S.ekG.set(idK, { id: idK, ...kal });
        enqueue("ekipGun/" + idK, () => S.db.doc("ekipGun/" + idK).set(kal));
      }
    }
    const idY = ecId(Y.key, s2),
      gY = S.ekG.get(idY);
    if (gY && (gY.nb || EC_YOK.includes(gY.tur))) continue;
    const oY = { ...(gY || { uye: Y.key, tarih: s2 }), yz: true };
    delete oY.id;
    delete oY.pb;
    delete oY.pt;
    S.ekG.set(idY, { id: idY, ...oY });
    enqueue("ekipGun/" + idY, () => S.db.doc("ekipGun/" + idY).set(oY));
  }
  return true;
}
function ndYazDurum(r, ek) {
  const o = { ...r, ...ek };
  S.ndL = S.ndL || new Map();
  S.ndL.set(r.id, o);
  const { id, ...d } = o;
  enqueue("nobetDegis/" + r.id, () => S.db.doc("nobetDegis/" + r.id).set(d));
}
function ndKim() {
  let c = null;
  try {
    c = kulCur();
  } catch (_) {}
  return { id: c ? c.id : "", ad: c ? c.ad || "" : "", zaman: new Date().toISOString() };
}
const ndSaat = z => {
  if (!z) return "";
  const d = new Date(z);
  return isNaN(d)
    ? ""
    : `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
function ndKartHTML(r) {
  const R = ndRol(r),
    [dl0, dc] = ND_DUR[r.durum] || ["?", "na"],
    dl = r.durum === "sorumlu" ? `${dl0} · ${esc(ndOnayAd(r) || "—")}` : dl0,
    yz = !!S._cw,
    acik = ["karsi", "sorumlu"].includes(r.durum),
    K = acik ? ndKontrol(r) : null,
    /* bu arada gün aşırı sınırı da aşıldıysa onay yönetici hesabından verilir */
    yonGerek = !!(K && r.durum === "sorumlu" && (K.GI || []).length && !ylYonetici()),
    eng = !!(K && K.E.length),
    pz = p => (p ? `${esc(p.b)}–${esc(p.t)}${p.nb ? " · nöbet" : ""}` : ""),
    ar = k => S.arm === "nd:" + r.id + ":" + k,
    ak = [];
  if (yz && r.durum === "karsi" && (R.karsi || R.vek)) {
    ak.push(
      `<button type="button" class="btn sm pri" data-act="ndKabul" data-id="${esc(r.id)}"${eng ? " disabled" : ""}>${R.karsi ? "Kabul ediyorum" : "Karşı taraf adına kabul"}</button>`,
      `<button type="button" class="btn sm dng${ar("kred") ? " arm" : ""}" data-act="ndKarsiRed" data-id="${esc(r.id)}">${ar("kred") ? "Reddedilsin mi?" : "Reddet"}</button>`
    );
  }
  if (yz && r.durum === "sorumlu" && R.sor) {
    ak.push(
      `<button type="button" class="btn sm pri${ar("onay") ? " arm" : ""}" data-act="ndOnayla" data-id="${esc(r.id)}"${eng || yonGerek ? " disabled" : ""}>${ar("onay") ? "Onaylansın ve çizelgeye işlensin mi?" : "Onayla ve çizelgeye işle"}</button>`,
      `<button type="button" class="btn sm dng${ar("sred") ? " arm" : ""}" data-act="ndSorRed" data-id="${esc(r.id)}">${ar("sred") ? "Reddedilsin mi?" : "Reddet"}</button>`
    );
  }
  if (yz && acik && (R.talep || R.olusturan))
    ak.push(
      `<button type="button" class="btn sm${ar("iptal") ? " arm" : ""}" data-act="ndIptal" data-id="${esc(r.id)}">${ar("iptal") ? "Geri çekilsin mi?" : "Talebi geri çek"}</button>`
    );
  /* adlar kayıttaki yazıdan değil ekip listesinden: karar, değişimin gerçekten uygulanacağı kişilere verilir */
  const adi = (k, yedek) => (ylAd(k) === k ? yedek || k : ylAd(k)),
    aAd = adi(r.a, r.aAd),
    bAd = adi(r.b, r.bAd);
  const iz = [
    `${ndSaat(r.zaman)} · ${esc(aAd)} talep etti${r.olusturan && r.olusturan.ad && !R.talep && r.olusturan.ad !== r.aAd ? ` (giren: ${esc(r.olusturan.ad)})` : ""}`
  ];
  if (r.karsi)
    iz.push(
      `${ndSaat(r.karsi.zaman)} · ${esc(bAd)} ${r.karsi.kabul ? "kabul etti" : "reddetti"}${r.karsi.vek ? ` (adına: ${esc(r.karsi.ad)})` : ""}`
    );
  if (r.sorumlu)
    iz.push(
      `${ndSaat(r.sorumlu.zaman)} · ${esc(r.sorumlu.ad || "Sorumlu")} ${r.sorumlu.onay ? "onayladı" : "reddetti"}`
    );
  if (r.durum === "iptal" && r.iptal) iz.push(`${ndSaat(r.iptal.zaman)} · ${esc(r.iptal.ad || "")} geri çekti`);
  return `<div class="nd-k nd-${esc(r.durum)}"><div class="nd-kh"><b>${esc(aAd)}</b><span class="nd-ok" aria-hidden="true">⇄</span><b>${esc(bAd)}</b><span class="st st-${dc}">${dl}</span></div>
   <div class="nd-kg"><div><small>${esc(aAd)} verir</small><b>${ndGun(r.ta)}</b><span>${pz(r.pa)}</span></div><div><small>${esc(bAd)} verir</small>${r.tb ? `<b>${ndGun(r.tb)}</b><span>${pz(r.pb)}</span>` : `<b>Karşılıksız</b>${ndDenge(r.a, r.ta) ? `<span>sonraki ayın listesinde dengelenir</span>` : ""}`}</div></div>
   ${r.acil ? `<div class="nd-acl"><b>Acil durum</b><p>“${esc(r.acil.gerekce || "")}”</p><small>${r.acil.yon === false ? "Son onayı nöbet sorumlusu ya da yönetici verir." : "Gün aşırı sınırını aştığı için yalnız yönetici onaylayabilir."}</small></div>` : ""}${r.not ? `<p class="nd-not">“${esc(r.not)}”</p>` : ""}<p class="nd-iz">${iz.join("<br>")}</p>
   ${eng ? `<ul class="nd-e">${K.E.map(e => `<li>${esc(e)}</li>`).join("")}</ul>${K.gizli ? "" : `<p class="nd-not">Çizelge ya da kurallar değiştiği için bu talep artık kurallara uymuyor; onaylanamaz.</p>`}` : ""}${K && K.W.length ? `<ul class="nd-w">${K.W.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}${yonGerek && R.sor ? `<p class="nd-not">Gün aşırı sınırı da aşılıyor; bu talebi yalnız yönetici onaylayabilir.</p>` : ""}
   ${ak.length ? `<div class="adder" style="margin:0">${ak.join("")}</div>` : ""}</div>`;
}
/* acil durumda seçilen değişim kuralları aşıyorsa: neyin aşıldığı ve zorunlu gerekçe; ikisi de talep kartında görünür */
function ndAcilHTML(f, K0) {
  const g = String((f.acil && f.acil.gerekce) || ""),
    ok = g.trim().length >= 10,
    W = K0.W || [];
  return `${K0.GA.length + W.length ? `<ul class="nd-w">${[...K0.GA, ...W].map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}${f.tb === ND_TEK ? `<p class="u-not">Nöbeti karşılıksız devredersiniz${ndDenge(f.a, f.ta) ? ": arkadaşınız bu ay bir fazla, sonraki ay bir eksik tutar; siz tersini." : ". Karşılığı kendiliğinden yazılmaz; gerekiyorsa nöbet sorumlusuyla konuşun."}</p>` : ""}
   <div class="nd-acil on"><label class="fld" style="margin:0"><span>Acil durumun gerekçesi <small class="muted">zorunlu · karşı taraf ve onaylayan görür</small></span><textarea class="in" data-ndacil rows="2" maxlength="300" placeholder="ör. ekipte ani rapor var, o gün başka uygun kişi yok">${esc(g)}</textarea></label><p class="nd-acn${ok ? " ok" : ""}" id="nd-acn">${ok ? ND_ACN : `Gerekçeyi en az 10 karakter yazın (${g.trim().length}/10).`}</p></div>`;
}
/* karşılıksız devredilen nöbetin farkı sonraki ayda kendiliğinden kapanır mı: yalnız bu düzenle kurulan sağlık personeli listesinde */
const ndDenge = (key, t) => ylGrupMu(ecUyeler().find(u => u.key === key)) && (ylDuzen(t.slice(0, 7)) || ntAyEk(t.slice(0, 7), 1) === ylSiradaki());
const ND_ACN = "✓ Karşı taraf kabul edince son onaya gider.",
  /* karşılıksız devir seçeneği (formda); kayıtta tb boş dizgedir */
  ND_TEK = "yok",
  ndIstek = f => ({ ...f, tb: f.tb === ND_TEK ? "" : f.tb });
function ndSecenek(key) {
  const u = ecUyeler().find(x => x.key === key);
  if (!u) return [];
  const bug = gzToday(),
    L = [];
  for (let k = 1; k <= 92; k++) {
    const t = ndEk(bug, k),
      p = ndNobet(u, t);
    if (p && p.nb && !yayinTaslak(t)) L.push({ t, p });
  }
  return L;
}
/* ---------- Değişim talebi formu: listelerde yalnız kurallara uyan seçenekler çıkar ----------
   Vermek istediğim nöbet: en az bir kişiyle kurallara uygun değişimi olan nöbetler · Kiminle: seçilen nöbet için uygun değişimi olan kişiler ·
   Karşılığında alacağım nöbet: yalnız o kişiyle kurallara uyan nöbetler. Kurallar aynıdır (ndKontrol): aynı nöbet grubu, art arda nöbet yok,
   en az 11 saat dinlenme, ayda en fazla 2 gün aşırı, 6 günlük pazar izni, onaylı boş günler. "Acil durum" açılınca, bir önceki ya da sonraki
   gün nöbetli olanlar (ve o gün izinli ya da görevli olanlar) dışında herkes çıkar; karşılığında alınacak uygun nöbet yoksa karşılıksız
   devir istenebilir. */
function ndOnbellek(f) {
  const g = gzToday();
  let C = f._c;
  if (
    !C ||
    C.a !== f.a ||
    C.ekG !== S.ekG ||
    C.ekU !== S.ekU ||
    C.giris !== S.giris ||
    C.ekA !== S.ekA ||
    C.ver !== S.ndVer ||
    C.gun !== g
  )
    C = f._c = {
      a: f.a,
      ekG: S.ekG,
      ekU: S.ekU,
      giris: S.giris,
      ekA: S.ekA,
      ver: S.ndVer,
      gun: g,
      sec: new Map(),
      d: new Map(),
      r: new Map()
    };
  return C;
}
function ndSecC(C, key) {
  if (!C.sec.has(key)) C.sec.set(key, ndSecenek(key));
  return C.sec.get(key);
}
function ndAdaylar(A, ay) {
  ay = ay || gzToday().slice(0, 7);
  return ecUyeler().filter(u => !u.gizli && ecAktif(u, ay) && u.key !== A.key && u.kulId && ndAyniGrup(A, u));
}
/* acil durumda u, ta nöbetini karşılıksız alabilir mi (yalnız esnetilebilen kurallar aşılıyor) */
const ndTekOlur = (a, ta, u) => {
  const K = ndKontrol({ a, ta, b: u.key, tb: "", acil: {} });
  return K.E.length === (K.GA || []).length;
};
/* bir nöbet için kişi kişi uygun (ok) ve yalnız acil durumda alınabilecek (ga) karşı nöbetler; tek: karşılıksız alabilir */
function ndTaSonuc(f, ta) {
  const C = ndOnbellek(f);
  if (C.r.has(ta)) return C.r.get(ta);
  const A = ecUyeler().find(x => x.key === f.a),
    R = new Map();
  if (A)
    for (const u of ndAdaylar(A, ta.slice(0, 7))) {
      const ok = [],
        ga = [];
      for (const y of ndSecC(C, u.key)) {
        if (y.t === ta) continue;
        const K = ndKontrol({ a: A.key, ta, b: u.key, tb: y.t, acil: null });
        if (!K.E.length) ok.push(y);
        else if (K.E.length === (K.GA || []).length) ga.push({ ...y, ne: K.GA });
      }
      const tek = ndTekOlur(A.key, ta, u);
      if (ok.length || ga.length || tek) R.set(u.key, { u, ok, ga, tek });
    }
  C.r.set(ta, R);
  return R;
}
/* vereceğim nöbetin en az bir uygun değişimi var mı (ilk uygunu bulunca durur) */
function ndTaDurum(f, ta) {
  const C = ndOnbellek(f);
  if (C.d.has(ta)) return C.d.get(ta);
  let ok = false,
    ga = false;
  if (C.r.has(ta)) {
    for (const r of C.r.get(ta).values()) {
      if (r.ok.length) ok = true;
      if (r.ga.length || r.tek) ga = true;
    }
  } else {
    const A = ecUyeler().find(x => x.key === f.a);
    if (A)
      dis: for (const u of ndAdaylar(A, ta.slice(0, 7)))
        for (const y of ndSecC(C, u.key)) {
          if (y.t === ta) continue;
          const K = ndKontrol({ a: A.key, ta, b: u.key, tb: y.t, acil: null });
          if (!K.E.length) {
            ok = true;
            break dis;
          }
          if (K.E.length === (K.GA || []).length) ga = true;
        }
    if (A && !ok && !ga) ga = ndAdaylar(A, ta.slice(0, 7)).some(u => ndTekOlur(A.key, ta, u));
  }
  const r = { ok, ga };
  C.d.set(ta, r);
  return r;
}
function ndFormHTML() {
  const f = S.ndF;
  if (!f) return "";
  const U = ecUyeler().filter(u => !u.gizli),
    ben = ndBen(),
    acG = !!f.acilGoster, // acil durum açık
    C = ndOnbellek(f);
  const tum = f.a ? ndSecC(C, f.a) : [],
    A = tum.filter(x => {
      const d = ndTaDurum(f, x.t);
      return d.ok || (acG && d.ga);
    }),
    gizliGa = tum.some(x => {
      const d = ndTaDurum(f, x.t);
      return !d.ok && d.ga;
    });
  if (f.ta && !A.some(x => x.t === f.ta)) {
    f.ta = "";
    f.b = "";
    f.tb = "";
  }
  const R = f.ta ? ndTaSonuc(f, f.ta) : new Map(),
    kisi = [...R.values()].filter(r => r.ok.length || (acG && (r.ga.length || r.tek)));
  if (f.b && !kisi.some(r => r.u.key === f.b)) {
    f.b = "";
    f.tb = "";
  }
  const rB = f.b ? R.get(f.b) : null,
    Bok = rB ? rB.ok : [],
    Bga = rB && acG ? rB.ga : [];
  const tek = !!(rB && acG && rB.tek);
  if (f.tb && !(f.tb === ND_TEK ? tek : [...Bok, ...Bga].some(x => x.t === f.tb))) f.tb = "";
  const K0 = f.a && f.ta && f.b && f.tb ? ndKontrol({ ...ndIstek(f), acil: f.tb === ND_TEK ? {} : null }) : null,
    gaY = !!(K0 && (f.tb === ND_TEK || K0.E.length) && K0.E.length === (K0.GA || []).length),
    ac = gaY && acG && !!f.acil,
    /* karşılıksız devir hiçbir kuralı aşmasa da acildir: gerekçesiz gitmez */
    K = K0 && ac ? (K => (ndAcilOk(f) ? K : { ...K, E: K.E.length ? K.E : ["Gerekçe yazılmadı."] }))(ndKontrol(ndIstek(f))) : K0,
    bA = U.find(u => u.key === f.b);
  const op = (x, sec, ek) =>
    `<option value="${x.t}"${sec === x.t ? " selected" : ""}>${esc(ndTR(x.t))} ${EC_GUN[ecWd(x.t)]} · ${x.p.b}–${x.p.t}${ek || ""}</option>`;
  const taAcil = x => {
    const d = ndTaDurum(f, x.t);
    return d.ok ? "" : " · yalnız acil";
  };
  return `<div class="ec-f nd-f${acG ? " acil" : ""}" id="nd-f"><div class="ec-fh"><b>Nöbet değişim talebi</b><span style="flex:1"></span><button type="button" class="ec-x" data-act="ndKapat" aria-label="Kapat">×</button></div>
   <button type="button" class="nd-acb${acG ? " on" : ""}" data-act="ndAcilGoster" aria-pressed="${acG}"><span class="nd-acx" aria-hidden="true">${acG ? "✓" : "!"}</span><span><b>Acil durum</b><small>${acG ? "Nöbetin önceki ya da sonraki gününde nöbetli olanlar dışında herkese istek gönderebilirsiniz. Kapatmak için yeniden basın." : "Uygun kişi yoksa basın: önceki ya da sonraki gün nöbetli olanlar dışında herkese istek gönderilebilir."}</small></span></button>
   <div class="nd-fr"><label class="fld"><span>Talep eden</span><b class="nd-ben">${esc(ben ? ben.ad : "—")}</b></label>
    <label class="fld"><span>Vermek istediğim nöbet</span><select class="in" data-ndf="ta"${f.a && A.length ? "" : " disabled"}><option value="">${!f.a ? "Önce kişiyi seçin" :  !tum.length ? (yayinTaslak(ndEk(gzToday(), 92)) ? "Yayınlanmış listede nöbet yok" : "Önümüzdeki 3 ayda nöbet yok") : A.length ? "Seçin" : gizliGa ? "Uygun değişim yok · acil durumu deneyin" : "Kurallara uygun değişimi olan nöbetiniz yok"}</option>${A.map(x => op(x, f.ta, acG ? taAcil(x) : "")).join("")}</select></label></div>
   <div class="nd-fr"><label class="fld"><span>Kiminle</span><select class="in" data-ndf="b"${f.ta && kisi.length ? "" : " disabled"}><option value="">${!f.ta ? "Önce vereceğiniz nöbeti seçin" : kisi.length ? "Seçin" : "Bu nöbet için uygun kişi yok"}</option>${kisi.map(r => `<option value="${esc(r.u.key)}"${f.b === r.u.key ? " selected" : ""}>${esc(r.u.ad)}${r.u.unvan ? " · " + esc(r.u.unvan) : ""} · ${[r.ok.length ? r.ok.length + " uygun nöbet" : "", acG && r.ga.length ? r.ga.length + " yalnız acil" : "", !r.ok.length && !r.ga.length ? "karşılıksız alabilir" : ""].filter(Boolean).join(" + ")}</option>`).join("")}</select></label>
    <label class="fld"><span>Karşılığında alacağım nöbet</span><select class="in" data-ndf="tb"${f.b && (Bok.length || Bga.length || tek) ? "" : " disabled"}><option value="">${!f.b ? "Önce kişiyi seçin" : Bok.length || Bga.length || tek ? "Seçin" : "Uygun nöbet yok"}</option>${tek ? `<option value="${ND_TEK}"${f.tb === ND_TEK ? " selected" : ""}>Karşılıksız devret</option>` : ""}${Bok.map(x => op(x, f.tb)).join("")}${Bga.length ? `<optgroup label="Yalnız acil durumda (olağan kuralları aşar)">${Bga.map(x => op(x, f.tb, " · acil")).join("")}</optgroup>` : ""}</select></label></div>
   <p class="muted nd-filt">${acG ? "O gün izinli ya da görevli olanlar ile bir önceki veya sonraki gün nöbetli olanlar çıkmaz. Olağan kuralları aşan seçenekler “yalnız acil” diye işaretlidir." : "Listelerde yalnız kurallara uyan seçenekler çıkar: aynı nöbet grubu, izin ve onaylı boş gün çakışması yok, art arda nöbet yok, ayda en fazla 2 gün aşırı, 6 günlük pazar izni tam."}</p>
   ${ac ? "" : `<label class="fld" style="margin:0"><span>Gerekçe (isteğe bağlı)</span><input class="in" data-ndf="not" value="${esc(f.not || "")}" placeholder="ör. ailevi durum, eğitim, sağlık randevusu" maxlength="200"></label>`}
   ${ac ? ndAcilHTML(f, K0) : K ? (K.E.length ? `<ul class="nd-e">${K.E.map(e => `<li>${esc(e)}</li>`).join("")}</ul><p class="nd-not">Bu değişim kurallara uymadığı için talep oluşturulamaz.</p>` : `<p class="nd-uy">✓ Kurallara uygun: art arda nöbet yok, dinlenme en az 11 saat, ayda en fazla 2 gün aşırı.</p>`) + (K.W.length ? `<ul class="nd-w">${K.W.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : "") : ""}
   <div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="ndGonder"${K && !K.E.length ? "" : " disabled"}>${ac ? "Acil talebi gönder" : "Talebi gönder"}</button><button type="button" class="btn" data-act="ndKapat">Vazgeç</button></div>
   <p class="nd-yol">Talep önce karşı tarafa${bA ? ` (${esc(bA.ad)})` : ""} gider; kabul ederse son onaya${(() => {
     const n = ndOnayAd({ a: f.a, b: f.b, ...(ac ? { acil: { yon: !!(K.GI || K0.GI || []).length } } : {}) });
     return n ? ` (${esc(n)})` : "";
   })()} düşer, onaylanınca çizelgeye işlenir. Listede yalnız kendi nöbet grubunuzdan${(() => {
     const a = U.find(x => x.key === f.a);
     return a && a.unvan ? ` (${esc(a.unvan)})` : "";
   })()}, kullanıcı hesabı olan kişiler çıkar.</p></div>`;
}
GIRACT.ndAcilGoster = () => {
  const f = S.ndF;
  if (!f) return;
  f.acilGoster = !f.acilGoster;
  f.acil = f.acilGoster ? { gerekce: (f.acil && f.acil.gerekce) || "" } : null;
  render();
};
/* nöbeti olmayan yönetici (ana yetkili) ya da son onaylayan: talepleri izler, kendisi talep açmaz */
function ndIzleyici() {
  if (ndBen()) return false;
  let c = null;
  try {
    c = kulCur();
  } catch (_) {}
  if (!c) return false;
  return kulYon(c) || ndOnaylayanlar().some(u => u.id === c.id);
}
/* kişi nöbet tutan biri mi: son 45 gün ya da önümüzdeki 92 günde nöbeti var */
function ndNobetci(key) {
  const u = ecUyeler().find(x => x.key === key);
  if (!u) return false;
  const bug = gzToday();
  for (let k = -45; k <= 92; k++) {
    const p = ndNobet(u, ndEk(bug, k));
    if (p && p.nb) return true;
  }
  return false;
}
function ndHTML(o) {
  o = o || {};
  const ben = ndBen(),
    iz = o.kompakt && ndIzleyici(),
    L = ndListe(),
    acik = r => ["karsi", "sorumlu"].includes(r.durum),
    gor =
      o.kompakt && !iz
        ? r => {
            const R = ndRol(r);
            return R.talep || R.karsi || R.olusturan || (R.sor && acik(r));
          }
        : () => true;
  const hk = o.oniz
      ? h => {
          const a = ndKulCur();
          if (!a) return false;
          if (kulYon(a)) return true;
          const H = kulH(a);
          return h === "nb"
            ? kulDuz(H, "nobet") !== "yok" || ndSorKul(a)
            : h === "yon"
              ? H.yon !== "yok" || ndSorKul(a)
              : H[h] !== "yok";
        }
      : kulHak,
    adm = ndAdm();
  const B = L.filter(r => acik(r) && gor(r)),
    Sn = L.filter(r => !acik(r) && gor(r)),
    n = ndBekleyen(),
    yeni = !!ben && !!S._cw && ndSecenek(ben.key).length > 0,
    tam = o.kompakt && !!ben && hk("nb");
  if (o.kompakt && !ben && !n && !B.length && !iz) return "";
  const kat = !o.kompakt && !o.oniz && !o.uygulama,
    bac = !kat || !!S.ndBolAc;
  let h =
    `<section class="card sec nd${kat ? " nd-kat" : ""}"${o.oniz ? "" : ` id="nobet-degisim"`}>` +
    (kat
      ? `<button type="button" class="nd-bolb" data-act="ndBol" aria-expanded="${bac}"><span class="nd-bt"><b>Nöbet değişim talepleri</b><small>${B.length ? `${B.length} açık talep` : "açık talep yok"}${Sn.length ? ` · ${Sn.length} sonuçlanan` : ""}</small></span>${n ? `<span class="nd-yan">${n} talep sizi bekliyor</span>` : ""}<span class="nd-ok">${bac ? "Kapat ▴" : "Aç ▾"}</span></button>`
      : `<div class="sec-h"><h3>${o.kompakt && ben ? "Nöbetleriniz ve değişim talepleri" : "Nöbet değişim talepleri"}</h3><p>${n ? `<b class="ec-ek">${n} talep sizi bekliyor</b>` : B.length ? `${B.length} açık talep` : "Açık talep yok"}</p></div>`);
  if (!bac) return h + `</section>`;
  if (o.kompakt && ben && !o.oniz && !o.uygulama) h += ntKisaHTML();
  if (o.kompakt && ben) {
    const Y = ndSecenek(ben.key).slice(0, 4);
    h += `<p class="nd-yak"><b>Yaklaşan nöbetleriniz:</b> ${Y.length ? Y.map(x => ndGun(x.t)).join(" · ") : "önümüzdeki 3 ayda nöbet yok"}</p>`;
  }
  if (iz) {
    const x = ndOnayAd();
    h += `<p class="nd-yak">Talebi nöbet tutan kişi kendi hesabıyla açar; önce karşı tarafa, kabul ederse son onaya${x ? ` (<b>${esc(x)}</b>)` : ""} düşer.</p>${kulHak("yon") ? `<div class="adder" style="margin:0 0 10px"><button type="button" class="btn sm" data-act="yonGit" data-v="yillik" data-t="nobet">Nöbetçi listesini aç</button></div>` : ""}`;
  }
  if (!S._cw && (ben || n))
    h += `<p class="note nd-izn">${ICO_I}<span>Bu hesapla sayfada değişiklik yapılamıyor; talep oluşturmak ve yanıtlamak için sayfanın size kullanma izniyle paylaşılması gerekir.</span></p>`;
  if (!o.kompakt)
    h += `<p class="nd-yol">Talebi yalnız kişinin kendisi, çizelgenin üstündeki <b>⇄ Nöbet değişim talebi</b> düğmesiyle ve kendi nöbet grubundan biriyle oluşturur (sağlık personeli sağlık personeliyle, ambulans şoförü ambulans şoförüyle). Talep önce değişilecek kişiye, kabul ederse son onaya${(() => {
      const x = ndOnayAd();
      return x ? ` (${esc(x)})` : "";
    })()} düşer; onaylanınca çizelgeye işlenir. Art arda nöbete ya da 11 saatten kısa dinlenmeye yol açan talep oluşturulamaz. Gün aşırı sınırını, 6 günlük pazar iznini ya da onaylı boş günü aşan talep yalnız “Acil durum” ile ve gerekçesiyle gönderilir; gün aşırı sınırını aşanı yalnız yönetici onaylayabilir.</p>`;
  if (adm && !o.kompakt) h += ndOnaySecHTML();
  if (S.ndF && !o.oniz) h += ndFormHTML();
  else if (yeni && o.kompakt && !o.uygulama)
    h += `<div class="adder" style="margin:0 0 10px"><button type="button" class="btn pri" data-act="ndYeni">Değişim talebi oluştur</button></div>`;
  else if (ben && S._cw && !yeni && ndNobetci(ben.key))
    h += `<p class="muted nd-yok">Yarından sonra çizelgede nöbetiniz olmadığı için şu an talep açılamıyor; yeni ayın çizelgesi girilince açılır.</p>`;
  else if (!o.kompakt && !ben)
    h += `<p class="muted" style="font-size:12.5px;margin:0 0 10px">Talebi yalnız nöbet tutan kişi kendi hesabıyla oluşturur; siz burada gelen talepleri izler ve son onay size düşüyorsa onaylarsınız.</p>`;
  if (B.length) h += `<div class="nd-l">${B.map(ndKartHTML).join("")}</div>`;
  if (Sn.length && !o.kompakt)
    h += `<details class="nd-son"><summary>Sonuçlanan talepler (${Sn.length})</summary><div class="nd-l">${Sn.slice(
      0,
      adm ? Sn.length : 20
    )
      .map(ndKartHTML)
      .join("")}</div></details>`;
  if (adm) h += ndAdmHTML(o);
  if (tam)
    h += `<div class="nd-tamb"><button type="button" class="btn" data-act="ndTam" aria-expanded="${!!S.ndTam}">${S.ndTam ? "Nöbet listesini gizle ▴" : "Tüm nöbet listesini göster ▾"}</button></div>${S.ndTam ? `<div class="nd-tam">${ecHTML(+(S.ecAy || gzToday()).slice(0, 4), { ro: true })}</div>${Sn.length ? `<details class="nd-son"><summary>Sonuçlanan talepleriniz (${Sn.length})</summary><div class="nd-l">${Sn.slice(0, 20).map(ndKartHTML).join("")}</div></details>` : ""}` : ""}`;
  return h + `</section>`;
}
/* son onaylayanı yalnız ana yetkili seçer: kişiler ve/veya görev grubu (ekipAyar/genel) */
/* giriş sayfası: nöbet ekibi ve değişim talepleri tek açılır şeritte; kapalı gelir, kişiyi bekleyen talep varsa şeritte uyarı yanar */
function ndAcikSay() {
  const iz = ndIzleyici();
  return ndListe().filter(
    r =>
      ["karsi", "sorumlu"].includes(r.durum) &&
      (iz ||
        (() => {
          const R = ndRol(r);
          return R.talep || R.karsi || R.olusturan || R.sor;
        })())
  ).length;
}
function ndGirisHTML() {
  const a = ndBugunHTML(),
    b = ndHTML({ kompakt: true });
  if (!a && !b) return "";
  const ac = !!S.ndAc,
    n = ndBekleyen(),
    na = ndAcikSay(),
    ben = ndBen(),
    bug = gzToday();
  const oz = [];
  if (ben) {
    const Y = ndSecenek(ben.key);
    if (Y.length) oz.push("sıradaki nöbetiniz " + ndGun(Y[0].t));
  }
  if (a) {
    const G = ecUyeler().filter(u => !u.gizli),
      nb = G.map(u => ({ u, g: ecGun(u.key, bug) }))
        .filter(x => !(x.g && EC_YOK.includes(x.g.tur)))
        .map(x => ({ ...x, p: ecPlan(x.u, bug) }))
        .filter(x => x.p && x.p.nb);
    oz.push(nb.length ? "bugün: " + nb.map(x => x.u.ad).join(", ") : "bugün çizelgede nöbetçi yok");
  }
  const yan = n
    ? `<span class="nd-yan">${n} talep sizi bekliyor</span>`
    : na
      ? `<span class="nd-yan yum">${na} açık talep</span>`
      : "";
  return `<div class="mod-nd"><button type="button" class="nd-bar${n ? " var" : ""}" data-act="ndAc" aria-expanded="${ac}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7.5" r="3.2"/><path d="M3.5 20c0-3.6 2.5-6 5.5-6 1.2 0 2.3.3 3.2.9"/><circle cx="17" cy="16.5" r="4.2"/><path d="M17 14.3v2.4l1.6 1"/></svg><span class="nd-bt"><b>Nöbet</b><small>ekibi ve değişim talepleri${oz.length ? " · " + esc(oz.join(" · ")) : ""}</small></span>${yan}<span class="nd-ok">${ac ? "Kapat ▴" : "Aç ▾"}</span></button>${ac ? `<div class="nd-acik">${a}${b}</div>` : ""}</div>`;
}
/* giriş sayfası: bugünün nöbet ekibi (tüm nöbet listesini görebilenlere) */
function ndBugunHTML() {
  if (!kulHak("nb")) return "";
  const G = ecUyeler().filter(u => !u.gizli);
  if (!G.length) return "";
  const bug = gzToday();
  const nb = G.map(u => ({ u, g: ecGun(u.key, bug) }))
    .filter(x => !(x.g && EC_YOK.includes(x.g.tur)))
    .map(x => ({ ...x, p: ecPlan(x.u, bug) }))
    .filter(x => x.p && x.p.nb);
  const sa = p => (ecSureP(p.b, p.t) === 1440 ? `${p.b} → yarın ${p.t}` : `${p.b}–${p.t}`),
    ay1 = nb.length > 0 && nb.every(x => x.p.b === nb[0].p.b && x.p.t === nb[0].p.t),
    gr = [...new Set(nb.map(x => x.u.unvan || ""))];
  return `<section class="card sec nd-bg"><div class="sec-h"><h3>Nöbet ekibi</h3><p>Bugün · ${esc(ndGun(bug))}${ay1 ? ` · <span class="mono">${esc(sa(nb[0].p))}</span>` : ""}</p></div>
   ${
     nb.length
       ? `<div class="nd-bgl">${gr
           .map(
             g =>
               `<div class="nd-bgg"><small>${esc(g || "Unvanı girilmemiş")}</small><div>${nb
                 .filter(x => (x.u.unvan || "") === g)
                 .map(
                   x =>
                     `<span class="nd-bgk">${esc(x.u.ad)}${ay1 ? "" : ` <small class="mono">${esc(sa(x.p))}</small>`}</span>`
                 )
                 .join("")}</div></div>`
           )
           .join("")}</div>`
       : `<p class="muted" style="margin:0">Bugün için çizelgede nöbetçi yok.</p>`
   }</section>`;
}
function ndOnaySecHTML() {
  const A = S.ekA || {},
    sl = Array.isArray(A.sorumlu) ? A.sorumlu : [],
    U = ecUyeler();
  let KL = [];
  try {
    KL = kulL();
  } catch (_) {}
  const ad = k => (U.find(x => x.kulId === k.id) || {}).ad || k.ad,
    grp = A.onayGrup ? (kulGrL().find(g => g.id === A.onayGrup) || {}).ad || "" : "",
    kim = ndOnayAd();
  let h = `<div class="nd-onayc"><span><b>Nöbet sorumlusu:</b> ${esc(kim || "—")}${grp ? ` <span class="muted">· ${esc(grp)} grubu</span>` : ""}${!grp && !sl.length ? ` <span class="muted">· seçilmedi, yönetici</span>` : ""}<small class="nd-sorn">değişim taleplerine son onayı verir ve nöbet listesini hazırlar</small></span>${S._cw ? `<button type="button" class="btn sm" data-act="ndOnS" aria-expanded="${!!S.ndOnS}">${S.ndOnS ? "Kapat" : "Nöbet sorumlusunu seç"}</button>` : ""}</div>`;
  if (!S.ndOnS || !S._cw) return h;
  return (
    h +
    `<div class="nd-onp"><div class="fld" style="margin:0"><span>Kişiler</span><div class="ec-npk">${KL.map(k => {
      const on = sl.includes(k.id),
        a = ad(k);
      return `<label class="ec-npc${on ? " on" : ""}"><input type="checkbox" data-ndsor="${esc(k.id)}"${on ? " checked" : ""}> ${esc(a)}${a !== k.ad ? ` <small>${esc(k.ad)}</small>` : ""}</label>`;
    }).join("")}</div></div>
   <label class="fld" style="margin:0;max-width:340px"><span>ya da görev grubu</span><select class="in" data-ndog aria-label="Nöbet sorumlusu görev grubu"><option value="">— grup seçilmedi —</option>${kulGrL()
     .map(g => `<option value="${esc(g.id)}"${A.onayGrup === g.id ? " selected" : ""}>${esc(g.ad)} grubu</option>`)
     .join("")}</select></label>
   <p class="muted" style="margin:0;font-size:12.5px">İşaretlenen kişiler ve seçilen gruptaki herkes <b>nöbet sorumlusudur</b>: değişim taleplerine son onayı verir ve nöbet listesini hazırlar (çizelge, nöbet planlayıcı, ekip ve haftalık plan, izin bakiyeleri). Yönetici dışında nöbet listesini yalnız nöbet sorumlusu düzenler; diğerleri görüntüler ve değişim talebi oluşturur. Talebin tarafları kendi talebini onaylayamaz. Hiçbiri seçilmezse yönetici onaylar.</p></div>`
  );
}
function ndOnizHTML(key) {
  const u = ecUyeler().find(x => x.key === key && !x.gizli);
  if (!u) return "";
  const a = ndHesap(u);
  let h = "";
  if (a) {
    ND_ON = key;
    try {
      h = ndHTML({ kompakt: true, oniz: true });
    } catch (_) {
      h = "";
    } finally {
      ND_ON = null;
    }
    h = h.replace(/<button /g, "<button disabled ").replace(/<select /g, "<select disabled ");
  }
  return `<div class="nd-on"><div class="nd-onh"><b>${esc(u.ad)} giriş sayfasında bunu görür</b><span class="muted">önizleme · düğmeler çalışmaz</span><span style="flex:1"></span><button type="button" class="ec-x" data-act="ndOniz" data-k="" aria-label="Önizlemeyi kapat">×</button></div>${!a ? `<p class="muted" style="margin:0">Kullanıcı hesabı yok; sisteme giremez, talep açamaz ve kendisine talep gönderilemez.</p>` : h || `<p class="muted" style="margin:0">Bu kişinin giriş sayfasında nöbet kartı çıkmaz.</p>`}</div>`;
}
function ndAdmHTML(o) {
  const U = ecUyeler().filter(u => !u.gizli),
    L = ndListe(),
    acik = r => ["karsi", "sorumlu"].includes(r.durum),
    ac = S.ndAdmAc === undefined ? !o.kompakt : !!S.ndAdmAc;
  let h = `<div class="nd-adm"><button type="button" class="nd-admb" data-act="ndAdmAc" data-def="${o.kompakt ? 0 : 1}" aria-expanded="${ac}">Ekip gözüyle <span class="muted">· yalnız ana yetkili görür · ${U.length} kişi</span><span style="flex:1"></span>${ac ? "▴" : "▾"}</button>`;
  if (!ac) return h + `</div>`;
  const rows = U.map(u => {
    const a = ndHesap(u),
      Y = ndSecenek(u.key),
      na = L.filter(r => acik(r) && (r.a === u.key || r.b === u.key)).length,
      gr = a && a.grup ? (kulGrL().find(g => g.id === a.grup) || {}).ad || "" : "",
      H = a ? kulH(a) : null,
      on = S.ndOn === u.key;
    const hs = !a
      ? `<span class="st st-na">hesap yok</span>`
      : a.bekliyor
        ? `<span class="st st-warn">henüz kaydolmadı</span>`
        : `<span class="st st-ok">aktif</span>`;
    return `<tr${on ? ' class="on"' : ""}><th>${esc(u.ad)}<small>${esc(gr || u.unvan || "")}</small></th><td>${hs}</td><td>${Y.length ? `${Y.length} · ilki ${esc(ndGun(Y[0].t))}` : "—"}</td><td>${!a ? "hayır · hesap yok" : !Y.length ? "hayır · yaklaşan nöbet yok" : "evet"}</td><td>${H ? (kulYon(a) || ndSorKul(a) ? "hazırlar" : kulDuz(H, "nobet") !== "yok" ? "tüm liste" : "yalnız kendi") : "—"}</td><td>${na || "—"}</td><td><button type="button" class="btn sm" data-act="ndOniz" data-k="${esc(u.key)}" aria-pressed="${on}">${on ? "Kapat" : "Gözüyle bak"}</button></td></tr>`;
  }).join("");
  return (
    h +
    `<div class="tw"><table class="pk-lt nd-at"><thead><tr><th>Kişi</th><th>Hesap</th><th>Yaklaşan nöbet</th><th>Talep açabilir</th><th>Nöbet listesi</th><th>Açık talep</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${S.ndOn ? ndOnizHTML(S.ndOn) : ""}</div>`
  );
}
Object.assign(GIRACT, {
  ndOnS() {
    if (!ndAdm()) return;
    S.ndOnS = !S.ndOnS;
    render();
  },
  ndOniz(b) {
    const k = b.dataset.k || "";
    S.ndOn = !k || S.ndOn === k ? null : k;
    render();
  },
  ndAdmAc(b) {
    const cur = S.ndAdmAc === undefined ? b.dataset.def === "1" : !!S.ndAdmAc;
    S.ndAdmAc = !cur;
    if (cur) S.ndOn = null;
    render();
  },
  ndYeni() {
    const ben = ndBen();
    if (!ben) return;
    S.ndBolAc = true;
    S.ndF = { a: ben.key, ta: "", b: "", tb: "", not: "" };
    S.arm = null;
    render();
    requestAnimationFrame(() =>
      document.getElementById("nd-f")?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    );
  },
  ndKapat() {
    S.ndF = null;
    render();
  },
  ntAc() {
    S.ntAc = !S.ntAc;
    if (S.ntAc) ntAcikAy();
    S.arm = null;
    const y = window.scrollY;
    render();
    if (S.ntAc)
      requestAnimationFrame(() =>
        document.getElementById("nt-p")?.scrollIntoView({ block: "nearest", behavior: "smooth" })
      );
    else window.scrollTo({ top: y });
  },
  ntGun(b) {
    const f = S.ntF,
      A = ntAyBilgi();
    if (!f || !A.acik || !S._cw || ND_ON || !ndBen()) return;
    const t = b.dataset.t,
      k = f.sec || "";
    if (!t || t.slice(0, 7) !== A.ay || ntKararli(ntGet(A.ay, f.kim)).has(t)) return;
    /* başka türde seçili güne dokunmak türünü değiştirir, aynı türdekine dokunmak seçimi kaldırır */
    if (f.gunler.has(t) && (f.maz[t] || "") === k) {
      f.gunler.delete(t);
      delete f.maz[t];
    } else {
      f.gunler.add(t);
      f.maz[t] = k;
    }
    f.kirli = true;
    const y = window.scrollY;
    render();
    window.scrollTo({ top: y });
  },
  /* dokunulacak günlerin türü: yıllık izin ya da mazeret. "bos": mazeret henüz seçilmedi; önce günleri, sonra türü seçen kişinin
     günleri de o türe geçer. "Mazeretsiz"i kendisi seçtiyse o günler öyle kalır */
  ntTurSec(b) {
    const f = S.ntF,
      k = b.dataset.k === "bos" ? undefined : b.dataset.k;
    if (!f || (k !== undefined && !Object.hasOwn(NT_TUR, k))) return;
    if (f.sec === undefined && k) {
      const r = ntGet(f.ay, f.kim),
        eski = new Set((r && r.gunler) || []),
        L = [...f.gunler].filter(t => !eski.has(t) && !f.maz[t]).sort();
      L.forEach(t => (f.maz[t] = k));
      if (L.length) toast(`Seçtiğiniz ${L.map(t => +t.slice(8)).join(", ")} ${AYLAR[+f.ay.slice(5) - 1]} de “${NT_TUR[k].ad}” oldu.`);
    }
    S.ntSec = f.sec = k;
    const y = window.scrollY;
    render();
    window.scrollTo({ top: y });
  },
  /* pazar tek nöbeti listesinden çık / geri dön (iki dokunuş) */
  pzDegis() {
    const ben = ndBen();
    if (!pzVar(ben) || ND_ON || !S._cw) return;
    if (S.arm !== "pz") {
      S.arm = "pz";
      render();
      return;
    }
    S.arm = null;
    const pazarYok = !ben.pazarYok,
      o = { ...((S.ekU || new Map()).get(ben.key) || (ben.kul ? { kul: ben.kulId } : {})), pazarYok, id: ben.key };
    S.ekU.set(ben.key, o);
    enqueue("ekipUye/" + ben.key, () => S.db.doc("ekipUye/" + ben.key).set(ben.kul ? { kul: ben.kulId, pazarYok } : { pazarYok }, { merge: true }));
    render();
    toast(pazarYok ? "Pazar listesinden çıktınız. Bundan sonra kurulacak aylarda geçerli." : "Pazar listesine döndünüz. Bundan sonra kurulacak aylarda sıranız gelince yazılırsınız.");
  },
  ntKaydet() {
    const f = S.ntF,
      ben = ndBen();
    if (!f || !ben || ND_ON || !S._cw) return;
    const dr = ntTaslak(ben.key),
      k = ndKim(),
      W = [];
    S.ntL = S.ntL || new Map();
    /* önce bütün aylar denetlenir, sonra yazılır */
    for (const x of [...dr, f]) {
      if (!x.kirli) continue;
      const ad = ntAyAd(x.ay),
        eski = ntGet(x.ay, ben.key),
        kr = ntKararli(eski),
        /* karar verilmiş günler talepten çıkarılamaz */
        gunler = [...new Set([...x.gunler, ...kr])].filter(t => t.slice(0, 7) === x.ay).sort(),
        maz = Object.fromEntries(gunler.map(t => [t, kr.has(t) ? ntTur(eski, t) : x.maz[t] || ""]).filter(g => g[1])),
        not = String(x.not || "")
          .trim()
          .slice(0, 300);
      if (!gunler.length) {
        if (eski) W.push({ ay: x.ay, id: ntId(x.ay, ben.key), v: null });
        continue;
      }
      if (!ntAcik(x.ay)) {
        toast(`${ad} talepleri kapandı; o ay için nöbet değişimi isteyin.`);
        return;
      }
      W.push({
        ay: x.ay,
        id: ntId(x.ay, ben.key),
        v: { uye: ben.key, ad: ben.ad, ay: x.ay, gunler, maz, not, zaman: k.zaman, kul: { id: k.id, ad: k.ad }, ...(eski && eski.sonuc ? { sonuc: eski.sonuc } : {}) }
      });
    }
    if (!W.length) {
      toast(f.gunler.size ? "Değişiklik yok; talebiniz zaten kayıtlı." : "Önce takvimden günleri seçin.");
      return;
    }
    for (const { id, v } of W) {
      v ? S.ntL.set(id, { id, ...v }) : S.ntL.delete(id);
      enqueue("nobetTalep/" + id, () => (v ? S.db.doc("nobetTalep/" + id).set(v) : S.db.doc("nobetTalep/" + id).delete()));
    }
    S.ntDr = new Map();
    S.ntSec = f.sec = undefined;
    f.kirli = false;
    render();
    const yazilan = W.filter(x => x.v);
    toast(yazilan.length ? `${yazilan.map(x => ntAyAd(x.ay)).join(", ")} talebiniz kaydedildi.` : "Talebiniz geri çekildi.");
  },
  ntAyGit(b) {
    const A = ntAyBilgi(),
      f = S.ntF;
    S.ntDr = S.ntDr || new Map();
    if (f && f.kirli) S.ntDr.set(f.ay, f);
    S.ntAy = ntAyEk(A.ay, +b.dataset.d);
    S.ntF = S.ntDr.get(S.ntAy) || null;
    S.ntDr.delete(S.ntAy);
    S.arm = null;
    render();
  },
  /* taleplerim listesinden ayı aç */
  ntAyAc(b) {
    const f = S.ntF;
    S.ntDr = S.ntDr || new Map();
    if (f && f.kirli) S.ntDr.set(f.ay, f);
    S.ntAy = b.dataset.ay;
    S.ntF = S.ntDr.get(S.ntAy) || null;
    S.ntDr.delete(S.ntAy);
    S.ntAc = true;
    uSekmeGit("talep");
    requestAnimationFrame(() => document.getElementById("nt-p")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  },
  ntSil() {
    const A = ntAyBilgi(),
      ben = ndBen(),
      r = ben && ntGet(A.ay, ben.key);
    /* karar verilmemiş gün, talep süresi dolduktan sonra da geri çekilebilir */
    if (!r || ND_ON || !S._cw || !ntBekleyen(r).length) return;
    if (S.arm !== "nt:sil") {
      S.arm = "nt:sil";
      render();
      return;
    }
    S.arm = null;
    const { id, ...d } = r,
      kr = ntKararli(r);
    if (kr.size) {
      /* karar verilmiş günler kayıtta kalır, yalnız bekleyenler geri çekilir */
      const v = { ...d, gunler: r.gunler.filter(t => kr.has(t)) };
      if (v.maz) v.maz = Object.fromEntries(Object.entries(v.maz).filter(([t]) => kr.has(t)));
      S.ntL.set(id, { id, ...v });
      enqueue("nobetTalep/" + id, () => S.db.doc("nobetTalep/" + id).set(v));
    } else {
      S.ntL.delete(id);
      enqueue("nobetTalep/" + id, () => S.db.doc("nobetTalep/" + id).delete());
    }
    S.ntF = null;
    render();
    toast("Bekleyen talebiniz geri çekildi.");
  },
  ntNpEkle() {
    const N = S.ecNp;
    if (!N || !S.canWrite) return;
    N.tlp = !N.tlp;
    N.err = "";
    render();
  },
  ndBol() {
    S.ndBolAc = !S.ndBolAc;
    render();
  },
  ndAc() {
    S.ndAc = !S.ndAc;
    render();
  },
  ndGit() {
    if (!S.ndBolAc) {
      S.ndBolAc = true;
      render();
    }
    requestAnimationFrame(() =>
      document.getElementById("nobet-degisim")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  },
  ndTam() {
    S.ndTam = !S.ndTam;
    render();
  },
  ecGecG() {
    S.ecGecG = !S.ecGecG;
    render();
  },
  ndGonder() {
    const f = S.ndF;
    if (!f) return;
    const ben = ndBen();
    if (!ben || ben.key !== f.a) return;
    const B0 = ecUyeler().find(x => x.key === f.b);
    if (!B0 || !B0.kulId) {
      toast("Karşı tarafın kullanıcı hesabı yok; talep ona ulaşamaz.");
      return;
    }
    /* değişim talebini herkes okur: taslak günün nöbeti oradan öğrenilmesin */
    const q = ndIstek(f);
    if (yayinTaslak(q.ta) || yayinTaslak(q.tb)) {
      toast("Henüz yayınlanmamış bir ayın nöbeti için değişim istenemez.");
      return;
    }
    const K = ndKontrol(q);
    if (!q.tb && !ndAcilOk(f)) K.E.push("Acil durumun gerekçesini yazın.");
    if (K.E.length) {
      toast(K.E[0]);
      render();
      return;
    }
    const U = ecUyeler(),
      A = U.find(x => x.key === f.a),
      B = U.find(x => x.key === f.b),
      ref = S.db.collection("nobetDegis").doc(),
      k = ndKim();
    const data = {
      a: A.key,
      aAd: A.ad,
      ta: f.ta,
      pa: K.pa,
      b: B.key,
      bAd: B.ad,
      tb: q.tb,
      pb: K.pb,
      not: String(f.not || "")
        .trim()
        .slice(0, 200),
      durum: "karsi",
      olusturan: { id: k.id, ad: k.ad },
      zaman: k.zaman
    };
    if (f.acil && ((K.GA || []).length || !q.tb) && ndAcilOk(f))
      data.acil = {
        yon: (K.GI || []).length > 0,
        gerekce: String(f.acil.gerekce).trim().slice(0, 300),
        ga: K.GA.slice(0, 6),
        ad: k.ad,
        zaman: k.zaman
      };
    S.ndL = S.ndL || new Map();
    S.ndL.set(ref.id, { id: ref.id, ...data });
    enqueue("nobetDegis/" + ref.id, () => ref.set(data));
    S.ndF = null;
    render();
    toast(`Talep ${B.ad} adlı kişiye gönderildi.`);
  },
  ndKabul(b) {
    const r = S.ndL && S.ndL.get(b.dataset.id);
    if (!r || r.durum !== "karsi") return;
    const R = ndRol(r);
    if (!R.karsi && !R.vek) return;
    const K = ndKontrol(r);
    if (K.E.length) {
      toast(K.E[0]);
      render();
      return;
    }
    const k = ndKim();
    ndYazDurum(r, { durum: "sorumlu", karsi: { ...k, kabul: true, vek: !R.karsi } });
    S.arm = null;
    render();
    toast(`Kabul edildi; talep son onaya gitti${ndOnayAd(r) ? ` (${ndOnayAd(r)})` : ""}.`);
  },
  ndKarsiRed(b) {
    const r = S.ndL && S.ndL.get(b.dataset.id);
    if (!r || r.durum !== "karsi") return;
    const R = ndRol(r);
    if (!R.karsi && !R.vek) return;
    const key = "nd:" + r.id + ":kred";
    if (S.arm !== key) {
      S.arm = key;
      render();
      return;
    }
    S.arm = null;
    const k = ndKim();
    ndYazDurum(r, { durum: "red", karsi: { ...k, kabul: false, vek: !R.karsi } });
    render();
    toast("Talep reddedildi.");
  },
  ndOnayla(b) {
    const r = S.ndL && S.ndL.get(b.dataset.id);
    if (!r || r.durum !== "sorumlu" || !ndSorumluMu(r)) return;
    const key = "nd:" + r.id + ":onay";
    if (S.arm !== key) {
      S.arm = key;
      render();
      return;
    }
    S.arm = null;
    if (!ylDogru()) return render();
    const K = ndKontrol(r);
    if (K.E.length) {
      toast(K.E[0]);
      render();
      return;
    }
    /* istisnayı yalnız yönetici verir */
    if ((K.GI || []).length && !ylYonetici()) return render();
    if (!ndUygula({ ...r, pa: K.pa, pb: K.pb })) return;
    if ((K.GI || []).length) {
      const [yol, v] = ylIstisnaBelge(K.GI, r.acil && r.acil.gerekce);
      enqueue(yol, () => S.db.doc(yol).set(v));
    }
    const k = ndKim();
    ndYazDurum(r, { durum: "onay", sorumlu: { ...k, onay: true } });
    render();
    toast("Değişim onaylandı ve çizelgeye işlendi.");
  },
  ndSorRed(b) {
    const r = S.ndL && S.ndL.get(b.dataset.id);
    if (!r || r.durum !== "sorumlu" || !ndSorumluMu(r)) return;
    const key = "nd:" + r.id + ":sred";
    if (S.arm !== key) {
      S.arm = key;
      render();
      return;
    }
    S.arm = null;
    const k = ndKim();
    ndYazDurum(r, { durum: "red", sorumlu: { ...k, onay: false } });
    render();
    toast("Talep reddedildi.");
  },
  ndIptal(b) {
    const r = S.ndL && S.ndL.get(b.dataset.id);
    if (!r || !["karsi", "sorumlu"].includes(r.durum)) return;
    const R = ndRol(r);
    if (!R.talep && !R.olusturan) return;
    const key = "nd:" + r.id + ":iptal";
    if (S.arm !== key) {
      S.arm = key;
      render();
      return;
    }
    S.arm = null;
    const k = ndKim();
    ndYazDurum(r, { durum: "iptal", iptal: k });
    render();
    toast("Talep geri çekildi.");
  }
});
document.addEventListener("input", e => {
  const d = e.target.dataset;
  if (!d) return;
  if (d.ndf === "not" && S.ndF) {
    S.ndF.not = e.target.value;
    return;
  }
  if (d.ntnot !== undefined && S.ntF) {
    S.ntF.not = e.target.value;
    S.ntF.kirli = true;
    return;
  }
  if (d.ndacil !== undefined && S.ndF && S.ndF.acil) {
    const v = e.target.value,
      n = v.trim().length,
      ok = n >= 10;
    S.ndF.acil.gerekce = v;
    const bt = document.querySelector("#nd-f [data-act=ndGonder]");
    if (bt) bt.disabled = !ok;
    const p = document.getElementById("nd-acn");
    if (p) {
      p.textContent = ok
        ? ND_ACN
        : `Gerekçeyi en az 10 karakter yazın (${n}/10).`;
      p.classList.toggle("ok", ok);
    }
    return;
  }
  if (d.ecnp && S.ecNp) {
    S.ecNp[d.ecnp] = e.target.value;
    try {
      localStorage.setItem("mtg-np-talep", e.target.value);
    } catch (_) {}
    return;
  }
  if (d.izf && S.izF) {
    S.izF[d.izf] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    return;
  }
  if (d.ecf && S.ecF) {
    S.ecF[d.ecf] = e.target.value;
    if (d.ecf === "pb" || d.ecf === "pt") S.ecF._sab = false;
    return;
  }
  if (d.ecy) {
    S.ecYeni = S.ecYeni || {};
    S.ecYeni[d.ecy] = e.target.value;
  }
});
document.addEventListener("change", e => {
  const d = e.target.dataset;
  if (!d) return;
  if (d.dfw && S.dfW) {
    const w = S.dfW,
      k = d.dfw === "lok" ? "loks" : "nodes",
      v = e.target.value || "";
    w[k] = w[k] || [];
    if (v && !w[k].includes(v)) w[k].push(v);
    render();
    return;
  }
  if (d.ntnpnot !== undefined && S.ecNp) {
    S.ecNp.tlpNot = !!e.target.checked;
    return;
  }
  if (d.ecf && S.ecF) {
    schedule();
    return;
  }
  if (d.ecnk && S.ecNp) {
    S.ecNp.kim = { ...(S.ecNp.kim || {}), [d.ecnk]: e.target.checked };
    render();
    return;
  }
  if (d.ndf && S.ndF) {
    const k = d.ndf,
      f = S.ndF;
    if (k === "not") return;
    f[k] = e.target.value;
    if (k === "a") {
      f.ta = "";
      f.b = "";
      f.tb = "";
    }
    if (k === "b" || k === "ta") f.tb = k === "ta" && f.tb === f.ta ? "" : f.tb;
    if (k === "b") f.tb = "";
    render();
    return;
  }
  if (d.ndog !== undefined) {
    if (!ndAdm()) {
      render();
      return;
    }
    S.ekA = { ...(S.ekA || {}), onayGrup: e.target.value || "" };
    const data = { ...S.ekA };
    enqueue("ekipAyar/genel", () => S.db.doc("ekipAyar/genel").set(data));
    render();
    return;
  }
  if (d.ndsor) {
    if (!ndAdm()) {
      render();
      return;
    }
    const L = new Set((S.ekA && S.ekA.sorumlu) || []);
    e.target.checked ? L.add(d.ndsor) : L.delete(d.ndsor);
    S.ekA = { ...(S.ekA || {}), sorumlu: [...L] };
    const data = { ...S.ekA };
    enqueue("ekipAyar/genel", () => S.db.doc("ekipAyar/genel").set(data));
    render();
    return;
  }
  if (d.echs) {
    if (!ecYazar()) {
      render();
      return;
    }
    const u = ecUyeler().find(x => x.key === d.echs);
    if (u && !u.kul) {
      ecUyeKaydet(d.echs, { hesap: e.target.value || "" });
      render();
    }
    return;
  }
  if (d.izf && S.izF) {
    S.izF[d.izf] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    return;
  }
  if (d.ecun) {
    if (!ecYazar()) {
      render();
      return;
    }
    const u = ecUyeler().find(x => x.key === d.ecun);
    if (u && !u.kul) {
      ecUyeKaydet(d.ecun, {
        unvan: String(e.target.value || "")
          .trim()
          .slice(0, 60)
      });
      schedule();
    }
    return;
  }
  if (d.ecg) {
    if (!ecYazar()) {
      render();
      return;
    }
    const k = d.ecg,
      u = ecUyeler().find(x => x.key === k);
    if (!u) return;
    ecUyeKaydet(k, u.kul ? { kul: u.kulId, gizli: !e.target.checked } : { gizli: !e.target.checked });
    render();
    return;
  }
  if (d.ecay) {
    if (!ecYazar()) {
      render();
      return;
    }
    const [k, a] = d.ecay.split("|"),
      u = ecUyeler().find(x => x.key === k),
      v = /^20\d{2}-(0[1-9]|1[0-2])$/.test(e.target.value) ? e.target.value : "";
    if (!u || !["ilk", "son"].includes(a)) return;
    const y = { ilk: u.ilk || "", son: u.son || "", [a]: v };
    if (y.ilk && y.son && y.ilk > y.son) {
      toast("Son ay, ilk aydan önce olamaz.");
      render();
      return;
    }
    ecUyeKaydet(k, u.kul ? { kul: u.kulId, [a]: v } : { [a]: v });
    render();
    toast(`${u.ad}: ekipteki ${a === "ilk" ? "ilk" : "son"} ay ${v ? `${AYLAR[+v.slice(5) - 1]} ${v.slice(0, 4)}` : "kaldırıldı"}. Bundan sonra kurulacak listelerde geçerlidir.`);
    return;
  }
  if (d.ecs) {
    if (!ecYazar()) {
      render();
      return;
    }
    const [k, w, f] = d.ecs.split("|"),
      u = ecUyeler().find(x => x.key === k);
    if (!u) return;
    const h = structuredClone(u.hafta || {});
    h[w] = { ...(h[w] || {}), [f]: e.target.value };
    if (!h[w].b && !h[w].t) delete h[w];
    ecUyeKaydet(k, u.kul ? { kul: u.kulId, hafta: h } : { hafta: h });
    schedule();
  }
});
/* ===================== Nöbet bölümü sonu ===================== */
