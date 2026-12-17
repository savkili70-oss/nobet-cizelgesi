/* Nöbet Çizelgesi · 14-nobet-motoru.js
   Nöbet dağıtım motoru (ekrandan ve veritabanından bağımsız; testte Node ile de çalışır: test/motor-test.mjs).

   Liste AY AY kurulur (aylik): ayın talepleri toplanır, hepsi birlikte değerlendirilir, o ayın nöbetleri dağıtılır.

   KURALLAR
     · Her gün 2 kişi 24 saat; PAZAR günü 1 kişi tek çalışır.
     · Pazar tek çalışan, bir sonraki pazar listede yazılır ama gelmez (yz) ve o pazarı içine alan kesintisiz en az
       6 gün nöbet almaz; cumartesi ve pazartesi de hep boştur. Sıra: en uzun süredir pazar tek çalışmamış kişi.
       Pazar listesinden çıkan kişi (pazarYok) pazar tek çalışmaz, bu izni de almaz.
     · Art arda nöbet yok. Ayda en fazla 2 gün aşırı (3-5-7 zinciri 2 sayılır); ay geçişindeki gün aşırının ardından
       gelen nöbet de gün aşırı olamaz. Bu sınır yalnız yöneticinin o kişi ve ay için verdiği istisnayla aşılır.
     · İzinli güne ve onaylanmış boş güne nöbet yazılmaz.
     · Elle yerleştirilen nöbetler (kilit) ve geçmiş günler yerinden oynamaz.
     · Tercih (kural değil): boş günün ya da iznin bir gün öncesine nöbet yazılmaz; o nöbet izin sabahı 08:00'de biter.
       Liste düzeltilirken, karar bekleyen boş gün talebinin gününe de yeni nöbet yazılmaz.
   ADALET (hedef): sayılan nöbet = tutulan nöbet + yazılı-gelmez pazar. Aylık plan kişi başı tam sayıdır ve yıl boyunca eşit gider;
     plandan fazla tutan ertesi ay o kadar eksik, eksik tutan fazla tutar (devir). Pazar çalışan bu yüzden gerçekte daha az nöbet tutar.
     Hafta sonu, resmî tatil ve hafta içi günleri de yıl boyunca dengelenir; nöbet araları düzenlidir (3–4 gün).
     Yıllık izindeki kişinin payı izinli olduğu gün kadar azalır; boş gün talebi payı azaltmaz (başka gün tutar).

   YÖNTEM (aylik): 1) pazar sırası ve 6 günlük izinler 2) kayıtlı izinler 3) talepler: yıllık izin, önemli mazeret, diğer mazeret,
   mazeretsiz; aynı önemde sıra son aylarda talebi daha az kabul edilmiş olanındır (art arda mazeret bildirenin önceliği her ay bir
   basamak iner) 4) benzetimli tavlama ile denge. Rastgelelik
   sabit tohumludur: aynı veriyle her cihaz aynı listeyi üretir. */
const NM = (() => {
  const GUN = 864e5;
  const no = t => Math.round(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)) / GUN);
  const tarih = n => new Date(n * GUN).toISOString().slice(0, 10);
  const hg = n => (((n + 3) % 7) + 7) % 7; // 0 = Pazartesi … 6 = Pazar
  const K_IZIN = 1,
    K_BOS = 2,
    K_ARA = 4,
    K_YOK = 8;
  const ZOR = 1000;
  /* yazılı-gelmez izni kısalırsa kaç ihlal sayılır. Gün aşırı sınırını aşmaktan (1) belirgin ağırdır: sıkışık haftada (ör. üç kişi
     aynı anda izinli) 6 günlük izin değil, yöneticinin esnetebildiği gün aşırı sınırı aşılır */
  const Z_IZIN6 = 4,
    /* art arda nöbet sonunda boş yere çevrilir (ardisikAc): arama onu boş yerden (5) ucuz sanmasın */
    Z_ARD = 6;
  /* yazılı-gelmez pazar: en az IZIN_GUN gün kesintisiz boşluk; YZ_BAS…YZ_SON (pazara göre gün) her durumda boş */
  const IZIN_GUN = 6,
    YZ_BAS = -1,
    YZ_SON = 1;
  /* nöbet arası maliyeti: 4 gün ideal; gün aşırı pahalı. Yazılı-gelmez haftasını içeren arada 7–8 gün doğal. */
  const ARA = [0, 60, 20, 1.5, 0, 0.6, 3, 7],
    ARA_YZ = g => (g <= 8 ? 0 : (g - 8) * (g - 8));
  /* adalet ağırlıkları: adil paydan sapmanın karesiyle çarpılır (toplam, pazar, hafta sonu, cumartesi, tatil, ay, gün aşırı sayısı, hafta içi günleri) */
  const A_TOP = 40,
    A_PAZ = 40,
    A_HS = 16,
    A_CMT = 8,
    A_TAT = 16,
    A_AY = 40,
    A_GA = 3,
    A_ARIFE = 300,
    A_ISTEK = 300,
    A_HG = [1, 1, 1, 1, 2];

  /* V: { bas, son, don, kisiler:[{key,ad,ilk,son}], nb:{t:[key]}, yz:{t:key}, izin:[[key,t]], bos:[[key,t]], istek:[[key,t]], kilit:[[key,t]],
          tatil:[t], sinir:{"key|YYYY-AA":n}, sonTek:{key:t}, pazarYok:[[key,"YYYY-AA"]], paysiz:[[key,"YYYY-AA"]], acil:[[key,t]],
          devir0:{key:n}, tahmin }
     bas–son: dengelenen aralık · don: son dondurulmuş gün (o gün ve öncesi değişmez) · pazarYok: o ay pazar listesinde olmayanlar ·
     paysiz: ayın listesi kurulduktan sonra katılanlar (o ay borç yazılmaz) · acil: acil değişimle alınmış nöbetler (6 günlük izni
     kısaltması kabul edilmiştir) · devir0: aralık başlamadan önceki devir ·
     tahmin: listesi olmayan günler de sayılır (yıllık dağılım tablosu) */
  function kur(V) {
    const n0 = no(V.bas) - 28,
      N = no(V.son) + 15 - n0,
      P = V.kisiler.length,
      ix = new Map(V.kisiler.map((k, i) => [k.key, i])),
      dizi = () => Array.from({ length: P }, () => new Uint8Array(N));
    const M = {
      V,
      n0,
      N,
      P,
      ix,
      ilk: 28,
      sonI: N - 15,
      don: V.don ? no(V.don) - n0 : 27,
      A: dizi(),
      K: dizi(),
      L: dizi(),
      H: dizi(), // boş günün / iznin bir gün öncesi
      I: dizi(), // karar bekleyen boş gün talebi
      E: dizi(), // acil değişimle alınan nöbet
      Z: new Int16Array(N).fill(-1),
      R: new Uint8Array(N).fill(IZIN_GUN), // yazılı-gelmez pazarın çevresinde boş kalması gereken gün (acil değişimle kısalmışsa kalan)
      AK: dizi(), // kapalı güne denk gelen ama acil değişimle kabul edilmiş nöbet
      w: new Uint8Array(N),
      ay: new Int32Array(N),
      tat: new Uint8Array(N),
      gerek: new Uint8Array(N),
      esnek: 0
    };
    const ayAd = [];
    for (let d = 0; d < N; d++) {
      const t = tarih(n0 + d),
        a = t.slice(0, 7);
      M.w[d] = hg(n0 + d);
      if (ayAd[ayAd.length - 1] !== a) ayAd.push(a);
      M.ay[d] = ayAd.length - 1;
      M.gerek[d] = d >= M.ilk && d <= M.sonI ? (M.w[d] === 6 ? 1 : 2) : 0;
    }
    M.ayAd = ayAd;
    const tek = (L, f) => (L || []).forEach(([k, t]) => {
      const p = ix.get(k),
        d = no(t) - n0;
      if (p !== undefined && d >= 0 && d < N) f(p, d);
    });
    (V.tatil || []).forEach(t => {
      const d = no(t) - n0;
      if (d >= 0 && d < N) M.tat[d] = 1;
    });
    for (const [t, L] of Object.entries(V.nb || {})) tek(L.map(k => [k, t]), (p, d) => (M.A[p][d] = 1));
    tek(V.izin, (p, d) => (M.K[p][d] |= K_IZIN));
    tek(V.bos, (p, d) => (M.K[p][d] |= K_BOS));
    tek(V.istek, (p, d) => (M.I[p][d] = 1));
    tek(V.acil, (p, d) => (M.E[p][d] = M.A[p][d]));
    /* elle yerleştirilen (ya da onaylı değişimle alınan) nöbet daha yeni bir karardır: o günün onaylı boş günü artık geçmez */
    tek(V.kilit, (p, d) => {
      if (!M.A[p][d]) return;
      M.L[p][d] = 1;
      M.K[p][d] &= ~K_BOS;
    });
    V.kisiler.forEach((k, p) => {
      for (let d = 0; d < N; d++) {
        const a = ayAd[M.ay[d]];
        if ((k.ilk && a < k.ilk) || (k.son && a > k.son)) M.K[p][d] |= K_YOK;
      }
    });
    const aylik2 = L => {
      const X = Array.from({ length: P }, () => new Uint8Array(ayAd.length));
      (L || []).forEach(([k, a]) => ix.has(k) && ayAd.includes(a) && (X[ix.get(k)][ayAd.indexOf(a)] = 1));
      return X;
    };
    M.PY = aylik2(V.pazarYok);
    M.PS = aylik2(V.paysiz);
    /* sınırlar: kişi × ay gün aşırı hakkı */
    M.lim = Array.from({ length: P }, (_, p) => Uint8Array.from(ayAd, a => Math.max(2, +((V.sinir || {})[V.kisiler[p].key + "|" + a] || 2))));
    /* yazılı-gelmez: kayıttan; kaydı olmayan pazarda bir önceki pazarın tek çalışanı */
    const yzK = V.yz || {};
    for (let d = 0; d < N; d++) {
      if (M.w[d] !== 6) continue;
      const k = yzK[tarih(n0 + d)],
        p = k !== undefined ? ix.get(k) : undefined;
      if (p !== undefined && (d <= M.don || d < 7 || yzHakli(M, p, d) || solo(M, d - 7) < 0)) M.Z[d] = p;
      else if (d >= 7) {
        /* o gün nöbetli görünse de: iki pazar üst üste tek çalışmak kural dışıdır, denetim bunu göstermeli */
        M.Z[d] = solo(M, d - 7);
      }
    }
    for (let p = 0; p < P; p++) arifeKur(M, p);
    /* acil değişimle alınan nöbet 6 günlük izni (kendisininkini ya da pazarı üstlendiyse ertesi haftakini) kısaltmışsa bu kabul
       edilmiştir: denetim yeniden sormaz, hak yine sayılır. Kabul yalnız bugünkü hâl içindir; izin bundan kısa olamaz */
    for (let d = 7; d < N; d++) {
      const p = M.Z[d];
      if (p < 0) continue;
      let a = 1,
        b = 1;
      while (a <= IZIN_GUN && d - a >= 0 && !M.A[p][d - a]) a++;
      while (b <= IZIN_GUN && d + b < N && !M.A[p][d + b]) b++;
      const E = M.E[p],
        acil = E[d - 7] || E[d] || (a <= IZIN_GUN && E[d - a]) || (b <= IZIN_GUN && d + b < N && E[d + b]);
      if (!acil || !(M.A[p][d] || a === 1 || b === 1 || a + b - 1 < IZIN_GUN)) continue;
      M.R[d] = M.A[p][d] ? 0 : a + b - 1;
      for (let k = YZ_BAS; k <= YZ_SON; k++) if (d + k < N && M.A[p][d + k]) M.AK[p][d + k] = 1;
    }
    araKur(M);
    return M;
  }
  function arifeKur(M, p) {
    const K = M.K[p],
      bos = K_BOS | K_IZIN;
    for (let d = 0; d + 1 < M.N; d++) M.H[p][d] = K[d + 1] & bos && !(K[d] & bos) ? 1 : 0;
  }
  /* d pazarında yazılı-gelmez yazılan p'nin karşılığını almadığı bir tek çalışması var mı (son 8 hafta). Yoksa kayıt bayattır:
     ör. o pazar hastalanmış, yerine başkası çalışmıştır; hak gerçekten çalışana geçer. Geçmiş görünmüyorsa kayda güvenilir */
  function yzHakli(M, p, d) {
    for (let s = d - 7; s >= d - 56; s -= 7) {
      if (s < 0) return true;
      if (M.Z[s] === p) return false;
      if (solo(M, s) === p) return true;
    }
    return false;
  }
  const kisiSay = (M, d) => {
    let n = 0;
    for (let p = 0; p < M.P; p++) n += M.A[p][d];
    return n;
  };
  function solo(M, d) {
    let s = -1;
    if (d < 0 || d >= M.N || M.w[d] !== 6) return -1;
    for (let p = 0; p < M.P; p++)
      if (M.A[p][d]) {
        if (s >= 0) return -1;
        s = p;
      }
    return s;
  }
  /* yazılı-gelmez pazarların kapalı günleri (YZ_BAS … YZ_SON) ve aralık sayaçları */
  function araKur(M) {
    M.PZ = M.PZ || Array.from({ length: M.P }, () => new Int16Array(M.N + 1));
    M.PI = M.PI || Array.from({ length: M.P }, () => new Int16Array(M.N + 1));
    for (let p = 0; p < M.P; p++) {
      const K = M.K[p];
      for (let d = 0; d < M.N; d++) K[d] &= ~K_ARA;
      for (let d = 0; d < M.N; d++)
        if (M.Z[d] === p) for (let k = YZ_BAS; k <= YZ_SON; k++) if (d + k >= 0 && d + k < M.N && !M.AK[p][d + k]) K[d + k] |= K_ARA;
      for (let d = 0; d < M.N; d++) {
        M.PZ[p][d + 1] = M.PZ[p][d] + (M.Z[d] === p ? 1 : 0);
        M.PI[p][d + 1] = M.PI[p][d] + (K[d] & (K_IZIN | K_YOK) ? 1 : 0);
      }
    }
    hedef(M); // pazar hakkı el değiştirince herkesin tutacağı sayı da değişir
  }
  /* x ve y ardışık nöbetleri arasında yazılı-gelmez pazar var ve boşluk gerekenden (M.R, olağan IZIN_GUN) kısa mı */
  const izinKisa = (M, p, x, y) => {
    if (y - x > IZIN_GUN || M.PZ[p][y] - M.PZ[p][x] <= 0) return false;
    let s = x;
    while (M.Z[s] !== p) s++;
    return y - x - 1 < M.R[s];
  };
  const cizelge = (P, n) => Array.from({ length: P }, () => new Float64Array(n));
  const musait = (M, p, d) => !(M.K[p][d] & (K_IZIN | K_YOK));
  /* d pazarında yazılı-gelmez sayılan kişi. Hak çalışılan pazarla kazanılmıştır: o gün izinli ya da raporlu olmak silmez */
  const yzSayilan = (M, d) => (M.Z[d] >= 0 && !(M.K[M.Z[d]][d] & K_YOK) ? M.Z[d] : -1);
  /* ---------- adil pay ve devir ----------
     Her gün 2 kişi yazılıdır: pazar günü biri çalışır, bir önceki pazarın çalışanı yazılır ama gelmez; ikisi de sayılır.
       plan[p][ay]  : o ay yazılacağı sayı (tam sayı). Günün yazılı yeri o gün ekipte ve izinsiz olanlara eşit bölünür, yıl başından beri
                      biriken küsurat en çok birikene verilir: yıl sonunda kimse ötekinden 1'den fazla ayrılmaz
       devir[p]     : açık aydan önce yazıldığı sayı − planı. Fazlası ilk açık ayda düşülür, eksiği eklenir (bir ayda en çok DEVIR_AY)
       hA[p][ay]    : gerçekte tutacağı nöbet = plan − devir − yazılı-gelmez pazarları */
  const DEVIR_AY = 3;
  function hedef(M) {
    const { P, w, ay, ilk, sonI, don } = M,
      A = M.ayAd.length,
      /* ilk açık ay: içinde değiştirilebilecek gün olan ilk ay. Öncesi gerçekleşmiş sayılır */
      acik = don + 1 > sonI ? A : ay[Math.max(ilk, don + 1)],
      pay = cizelge(P, A),
      say = cizelge(P, A),
      yz = cizelge(P, A),
      top = new Float64Array(A);
    for (let d = ilk; d <= sonI; d++) {
      const a = ay[d],
        y = w[d] === 6 ? yzSayilan(M, d) : -1;
      let n = 0,
        U = 0;
      for (let p = 0; p < P; p++) {
        if (M.A[p][d]) {
          n++;
          say[p][a]++;
        }
        if (musait(M, p, d) && !M.PS[p][a]) U++;
      }
      if (y >= 0) yz[y][a]++;
      if (!U) continue;
      const yer = a < acik || d <= don ? n + (y >= 0 ? 1 : 0) : M.V.tahmin && M.Z[d] < 0 ? 2 : M.gerek[d] + (y >= 0 ? 1 : 0);
      top[a] += yer;
      for (let p = 0; p < P; p++) if (musait(M, p, d) && !M.PS[p][a]) pay[p][a] += yer / U;
    }
    const plan = cizelge(P, A),
      hedefN = cizelge(P, A),
      hA = cizelge(P, A),
      devir = new Float64Array(P),
      bir = new Float64Array(P), // birikmiş pay − birikmiş plan
      S = [...Array(P).keys()];
    for (let a = 0; a < A; a++) {
      if (!top[a]) continue;
      let kal = Math.round(top[a]);
      for (const p of S) {
        bir[p] += pay[p][a];
        plan[p][a] = Math.max(0, Math.floor(bir[p] + 1e-6));
        kal -= plan[p][a];
      }
      const kusur = p => Math.round((bir[p] - plan[p][a]) * 1e6),
        /* tam eşitlikte sıra her yıl bir kişi kayar: fazlalık hep listenin başındakilere düşmesin */
        kay = p => (p + +M.V.bas.slice(0, 4)) % P,
        sira = S.filter(p => pay[p][a] > 0).sort((x, y) => kusur(y) - kusur(x) || kay(x) - kay(y));
      for (let i = 0; kal > 0 && sira.length; i++, kal--) plan[sira[i % sira.length]][a]++;
      for (let i = sira.length - 1; kal < 0 && i >= 0; i--) if (plan[sira[i]][a]) plan[sira[i]][a]--, kal++;
      for (const p of S) bir[p] -= plan[p][a];
    }
    M.hT = new Float64Array(P);
    for (const p of S) {
      let dv = +((M.V.devir0 || {})[M.V.kisiler[p].key] || 0);
      for (let a = 0; a < A; a++) {
        if (a === acik) devir[p] = dv;
        if (a < acik) {
          dv += say[p][a] + yz[p][a] - plan[p][a];
          hedefN[p][a] = say[p][a] + yz[p][a];
          hA[p][a] = say[p][a];
        } else {
          /* o ay hiç çalışamayacak kişinin devri bekler */
          const v = pay[p][a] ? Math.max(-DEVIR_AY, Math.min(DEVIR_AY, plan[p][a], dv)) : 0;
          hedefN[p][a] = plan[p][a] - v;
          dv -= v;
          hA[p][a] = hedefN[p][a] - yz[p][a];
        }
        M.hT[p] += hA[p][a];
      }
      if (acik >= A) devir[p] = dv;
    }
    Object.assign(M, { plan, hedefN, hA, devir, acik, yzN: yz });
    /* gün türleri (cumartesi, tatil, hafta içi): pazar listesinde olmayan hafta içinde daha çok nöbet tutar; payı da o oranda büyür */
    const s = () => new Float64Array(P);
    M.hH = s();
    M.hC = s();
    M.hB = s();
    M.hW = cizelge(P, 7);
    const pzPay = cizelge(P, A),
      gun = cizelge(P, A);
    for (let d = ilk; d <= sonI; d++) {
      const a = ay[d];
      if (w[d] !== 6) {
        for (let p = 0; p < P; p++) if (musait(M, p, d)) gun[p][a]++;
        continue;
      }
      let U = S.filter(p => musait(M, p, d) && !M.PY[p][a]);
      if (!U.length) U = S.filter(p => musait(M, p, d));
      for (const p of U) {
        M.hW[p][6] += 1 / U.length;
        M.hH[p] += 1 / U.length;
        pzPay[p][a] += (yzSayilan(M, d) >= 0 ? 2 : 1) / U.length;
      }
    }
    const agirlik = (p, d, a) => (musait(M, p, d) && gun[p][a] ? Math.max(0.5, (a < acik ? pay[p][a] : hedefN[p][a]) - pzPay[p][a]) / gun[p][a] : 0);
    for (let d = ilk; d <= sonI; d++) {
      if (w[d] === 6) continue;
      const a = ay[d];
      let t = 0;
      for (const p of S) t += agirlik(p, d, a);
      if (!t) continue;
      for (const p of S) {
        const x = (M.gerek[d] * agirlik(p, d, a)) / t;
        M.hW[p][w[d]] += x;
        if (w[d] === 5) {
          M.hH[p] += x;
          M.hC[p] += x;
        }
        if (M.tat[d]) M.hB[p] += x;
      }
    }
  }
  let _zor = 0;
  const _ga = new Int16Array(64),
    _ma = new Int16Array(64),
    _wa = new Int16Array(7);
  const kare = x => x * x;
  /* bir kişinin maliyeti: _zor = kural ihlali sayısı, dönen değer = adalet/aralık maliyeti */
  function kisi(M, p) {
    const a = M.A[p],
      K = M.K[p],
      H = M.H[p],
      { N, ilk, sonI, ay, w, tat } = M,
      lim = M.lim[p];
    _ga.fill(0);
    _ma.fill(0);
    _wa.fill(0);
    let zor = 0,
      yum = 0,
      son = -1,
      oSon = -1,
      T = 0,
      B = 0,
      G2 = 0;
    for (let d = 0; d < N; d++) {
      if (!a[d]) continue;
      if (d >= ilk) {
        if (K[d]) zor += 2;
        if (H[d]) yum += A_ARIFE;
        if (d <= sonI) {
          T++;
          _ma[ay[d]]++;
          _wa[w[d]]++;
          if (tat[d] && w[d] !== 6) B++;
        }
        if (son >= 0) {
          const g = d - son;
          if (g === 1) zor += Z_ARD;
          else if (g === 2) {
            if (d <= sonI && son >= ilk) G2++;
            if (ay[d] === ay[son]) {
              if (++_ga[ay[d]] > lim[ay[d]] + M.esnek) zor++;
            }
            if (oSon >= 0 && son - oSon === 2 && ay[oSon] !== ay[son] && lim[ay[son]] + M.esnek <= 2) zor++;
          }
          if (M.PZ[p][d] - M.PZ[p][son] > 0) {
            yum += ARA_YZ(g);
            if (izinKisa(M, p, son, d)) zor += Z_IZIN6;
          }
          else if (g > 4 && M.PI[p][d] - M.PI[p][son] > 0) yum += 0;
          else yum += g < 8 ? ARA[g] : 7 + (g - 7) * 5;
        }
      }
      oSon = son;
      son = d;
    }
    yum += A_TOP * kare(T - M.hT[p]) + A_PAZ * kare(_wa[6] - M.hW[p][6]) + A_HS * kare(_wa[5] + _wa[6] - M.hH[p]) + A_CMT * kare(_wa[5] - M.hC[p]) + A_TAT * kare(B - M.hB[p]) + A_GA * kare(G2);
    for (let i = 0; i < 5; i++) yum += A_HG[i] * kare(_wa[i] - M.hW[p][i]);
    for (let m = 0; m < M.ayAd.length; m++) if (M.hA[p][m] || _ma[m]) yum += A_AY * kare(_ma[m] - M.hA[p][m]);
    _zor = zor;
    return yum;
  }
  const maliyet1 = (M, p) => {
    const y = kisi(M, p);
    return y + _zor * ZOR;
  };
  function maliyet(M) {
    let t = 0;
    for (let p = 0; p < M.P; p++) t += maliyet1(M, p);
    return t + eksikSay(M) * 5 * ZOR;
  }
  function eksikSay(M) {
    let n = 0;
    for (let d = M.ilk; d <= M.sonI; d++) n += Math.max(0, M.gerek[d] - kisiSay(M, d));
    return n;
  }
  function zorSay(M) {
    let z = 0;
    for (let p = 0; p < M.P; p++) {
      kisi(M, p);
      z += _zor;
    }
    return z + eksikSay(M) * 5;
  }
  const kopya = M => ({
    ...M,
    A: M.A.map(a => a.slice()),
    K: M.K.map(a => a.slice()),
    H: M.H.map(a => a.slice()),
    L: M.L.map(a => a.slice()),
    Z: M.Z.slice(),
    lim: M.lim.map(a => a.slice()),
    PZ: null,
    PI: null
  });
  const kopyala = M => {
    const o = kopya(M);
    araKur(o);
    return o;
  };
  const tohum = k => {
    let x = (k * 2654435761) >>> 0 || 1;
    return () => {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      return (x >>> 0) / 4294967296;
    };
  };

  /* ---------- pazar sırası ----------
     G günlerindeki boş pazarlara kim yazılacak: sıra en uzun süredir pazar tek çalışmamış kişidedir. Sırayı bozmadan (aynı ay içinde
     yer değiştirerek) taleplere uyan dizilişler aranır; maliyeti en düşük birkaçı döner: [{ m, L: [[pazar, kişi, gönülsüz]] }].
     ist[p][d]: p'nin d günü için bekleyen talebinin önemi + 1 (0: talep yok) */
  const PZ_SIRA = 100, // sırada bir kişi atlamak
    PZ_ISTEK = [0, 150, 300, 900, 5000, 5000], // istenen pazara yazmak (mazeretsiz … yıllık izin, süren izin)
    PZ_PZT = [0, 40, 60, 120, 400, 400], // pazartesiyi isteyene pazar yazmak: nöbet istenen günün sabahı biter
    PZ_HAK = 600, // ertesi pazar izinde: 6 günlük hak boşa gider
    PZ_YOK = 1e4, // pazar listesinden çıkmış kişi (yalnız başka kimse yoksa)
    PZ_BOS = 1e6;
  function pazarPlan(M, G, ist, n) {
    /* pazar geçmişi bilinmeyen: yeni gelen, ekibe katıldığı ayın başında pazar tutmuş gibi sıraya girer; uzun süredir tutmamış olan
       (listeye dönen) başa geçer. Dayanak kurulan aya göre kaymamalı: kaysaydı yeni gelen her ay sona atılır, sıra hiç gelmezdi */
    const d0 = G[0],
      sonTek = new Float64Array(M.P);
    M.V.kisiler.forEach((k, p) => {
      const t = (M.V.sonTek || {})[k.key];
      sonTek[p] = t ? no(t) - M.n0 : k.ilk ? no(k.ilk + "-01") - M.n0 - 1 : -1e6;
    });
    for (let d = 0; d < d0; d++) {
      const s = solo(M, d);
      if (s >= 0) sonTek[s] = d;
    }
    const PZ = G.filter(d => M.w[d] === 6),
      istek = (p, d) => (ist && d < M.N ? ist[p][d] : 0),
      sabit = (p, d) => d >= 0 && d < M.N && M.A[p][d] && (M.L[p][d] || d <= M.don || d > M.sonI),
      yok = (p, d) => d < M.N && !!(M.K[p][d] & (K_IZIN | K_YOK)),
      EN = [];
    const ara = (i, once, m, L) => {
      if (EN.length >= n && m >= EN[EN.length - 1].m) return;
      if (i === PZ.length) {
        EN.push({ m, L });
        EN.sort((a, b) => a.m - b.m);
        if (EN.length > n) EN.pop();
        return;
      }
      const d = PZ[i],
        var_ = solo(M, d);
      /* elle yerleştirilmiş pazar: yerinde kalır, sırayı ilerletir */
      if (var_ >= 0 || kisiSay(M, d)) {
        const e = var_ >= 0 ? sonTek[var_] : 0;
        if (var_ >= 0) sonTek[var_] = d;
        ara(i + 1, var_, m, L);
        if (var_ >= 0) sonTek[var_] = e;
        return;
      }
      const uygun = p =>
          p !== once &&
          (i ? true : M.Z[d] !== p) &&
          !(M.K[p][d] & (K_IZIN | K_BOS | K_YOK)) &&
          !sabit(p, d - 1) &&
          !sabit(p, d + 1) &&
          !sabit(p, d + 7),
        S = [...Array(M.P).keys()].filter(uygun).sort((a, b) => sonTek[a] - sonTek[b] || a - b),
        katil = S.filter(p => !M.PY[p][M.ay[d]]),
        aday = (katil.length ? katil : S).map((p, sira) => [
          p,
          sira * PZ_SIRA +
            (katil.length ? 0 : PZ_YOK) +
            PZ_ISTEK[istek(p, d)] +
            PZ_PZT[istek(p, d + 1)] +
            /* bir sonraki pazar izindeyse "yazılı-gelmez" haftası boşa gider; o hafta sonu elle yerleştirilmiş nöbeti varsa izni bozulur */
            (yok(p, d + 7) || istek(p, d + 7) > 3 ? PZ_HAK : 0) +
            ([YZ_BAS, YZ_SON].some(k => sabit(p, d + 7 + k)) ? PZ_HAK : 0) -
            /* 6 günlük boşluğu zaten istediği günlere denk gelsin */
            [YZ_BAS, 0, YZ_SON].reduce((t, k) => t + (istek(p, d + 7 + k) && istek(p, d + 7 + k) < 4 ? 30 : 0), 0)
        ]);
      if (!aday.length) return ara(i + 1, -1, m + PZ_BOS, [...L, [d, -1, false]]);
      aday.sort((a, b) => a[1] - b[1]);
      for (const [p, f] of aday) {
        const e = sonTek[p];
        sonTek[p] = d;
        ara(i + 1, p, m + f, [...L, [d, p, !katil.length]]);
        sonTek[p] = e;
      }
    };
    ara(0, solo(M, d0 - 1 - ((M.w[d0 - 1] + 1) % 7)), 0, []);
    return EN;
  }
  /* pazar dizilişini listeye işler: çalışan, ertesi pazar yazılı-gelmez olur */
  function pazarIsle(M, G, L) {
    for (const [d, p] of L) if (p >= 0) M.A[p][d] = 1;
    for (const d of G) if (M.w[d] === 6 && d + 7 < M.N) M.Z[d + 7] = solo(M, d);
    araKur(M);
  }
  /* ---------- eksik yerleri doldur ---------- */
  function doldur(M, G) {
    for (const d of G) {
      while (kisiSay(M, d) < M.gerek[d]) {
        let en = -1,
          ep = Infinity;
        for (let p = 0; p < M.P; p++) {
          if (M.A[p][d] || M.K[p][d]) continue;
          if (M.w[d] === 6 && solo(M, d - 7) === p) continue;
          let son = d - 1,
            snr = d + 1,
            T = 0;
          while (son >= 0 && !M.A[p][son]) son--;
          while (snr < M.N && !M.A[p][snr]) snr++;
          for (let x = M.ilk; x < d; x++) T += M.A[p][x];
          const g = d - son,
            hf = (M.hT[p] * (d - M.ilk)) / Math.max(1, M.sonI - M.ilk + 1),
            kisa = (son >= 0 && izinKisa(M, p, son, d)) || (snr < M.N && izinKisa(M, p, d, snr)),
            pu = (g === 1 || M.A[p][d + 1] ? 1000 : kisa ? 500 : g === 2 ? 60 : 0) + (T - hf) * 8 - Math.min(g, 7) * 2;
          if (pu < ep) {
            ep = pu;
            en = p;
          }
        }
        if (en < 0) break;
        M.A[en][d] = 1;
      }
    }
  }
  /* ---------- artımlı maliyet ----------
     kisi() ile aynı sonucu verir ama tek bir gün değiştiğinde yalnız o günün çevresini ve sayaçları günceller
     (tavlama yüz binlerce deneme yapar). Eşitliği test/motor-test.mjs rastgele değişikliklerle denetler. */
  function sayac(M, p) {
    const a = M.A[p],
      s = { T: 0, B: 0, G2: 0, w: new Int16Array(7), m: new Int16Array(M.ayAd.length), g: new Int16Array(M.ayAd.length) };
    let son = -1;
    for (let d = 0; d < M.N; d++) {
      if (!a[d]) continue;
      if (d >= M.ilk) {
        if (d <= M.sonI) {
          s.T++;
          s.m[M.ay[d]]++;
          s.w[M.w[d]]++;
          if (M.tat[d] && M.w[d] !== 6) s.B++;
        }
        if (son >= 0 && d - son === 2) {
          if (d <= M.sonI && son >= M.ilk) s.G2++;
          if (M.ay[d] === M.ay[son]) s.g[M.ay[d]]++;
        }
      }
      son = d;
    }
    return s;
  }
  /* x ağırlığıyla (n − h)² teriminin n → n+v olunca değişimi */
  const kf = (x, n, h, v) => x * v * (2 * (n - h) + v);
  /* p kişisinin d gününü çevirir (nöbet varsa kaldırır, yoksa ekler); maliyet değişimini döndürür. d: ilk…sonI, pazar değil */
  function cevir(M, p, d, s) {
    const a = M.A[p],
      { ay, ilk, sonI, N } = M,
      PZ = M.PZ[p],
      PI = M.PI[p],
      lim = M.lim[p],
      esnek = M.esnek,
      v = a[d] ? -1 : 1;
    let p1 = d - 1,
      n1 = d + 1;
    while (p1 >= 0 && !a[p1]) p1--;
    while (n1 < N && !a[n1]) n1++;
    const onc = p1 >= 0,
      snr = n1 < N;
    /* ardışık iki nöbet arası: art arda cezası + aralık maliyeti */
    const cift = (x, y) => {
      const g = y - x;
      return (g === 1 ? Z_ARD * ZOR : 0) + (PZ[y] - PZ[x] > 0 ? ARA_YZ(g) + (izinKisa(M, p, x, y) ? Z_IZIN6 * ZOR : 0) : g > 4 && PI[y] - PI[x] > 0 ? 0 : g < 8 ? ARA[g] : 7 + (g - 7) * 5);
    };
    /* ay geçişindeki gün aşırının ardından ikinci gün aşırı: x, x+2, x+4 nöbetleri */
    const uclu = x => (x >= 0 && ay[x] !== ay[x + 2] && lim[ay[x + 2]] + esnek <= 2 ? ZOR : 0);
    let f = (M.K[p][d] ? 2 * ZOR : 0) + (M.H[p][d] ? A_ARIFE : 0);
    if (onc) f += cift(p1, d);
    if (snr) f += cift(d, n1);
    if (onc && snr && n1 >= ilk) f -= cift(p1, n1);
    const p2v = onc && d - p1 === 2,
      n2v = snr && n1 - d === 2;
    if (p2v && d >= 4 && a[d - 4] && !a[d - 3]) f += uclu(d - 4);
    if (p2v && n2v) f += uclu(d - 2);
    if (n2v && d + 4 < N && a[d + 4] && !a[d + 3]) f += uclu(d);
    const ortada = onc && snr && n1 - p1 === 2;
    if (ortada) {
      if (d >= 3 && a[d - 3] && !a[d - 2]) f -= uclu(d - 3);
      if (d + 3 < N && a[d + 3] && !a[d + 2]) f -= uclu(d - 1);
    }
    f *= v;
    /* gün aşırı sayaçları */
    let g2 = 0;
    const ga = (x, y, e) => {
      if (y < ilk) return;
      if (y <= sonI && x >= ilk) g2 += e;
      const m = ay[y];
      if (m !== ay[x]) return;
      const L = lim[m] + esnek,
        o = s.g[m];
      s.g[m] = o + e;
      f += ZOR * (Math.max(0, o + e - L) - Math.max(0, o - L));
    };
    if (p2v) ga(p1, d, v);
    if (n2v) ga(d, n1, v);
    if (ortada) ga(p1, n1, -v);
    if (g2) {
      f += kf(A_GA, s.G2, 0, g2);
      s.G2 += g2;
    }
    /* adil pay sayaçları */
    const m = ay[d],
      w = M.w[d];
    f += kf(A_TOP, s.T, M.hT[p], v) + kf(A_AY, s.m[m], M.hA[p][m], v);
    if (w === 5) f += kf(A_HS, s.w[5] + s.w[6], M.hH[p], v) + kf(A_CMT, s.w[5], M.hC[p], v);
    else f += kf(A_HG[w], s.w[w], M.hW[p][w], v);
    if (M.tat[d]) {
      f += kf(A_TAT, s.B, M.hB[p], v);
      s.B += v;
    }
    s.T += v;
    s.m[m] += v;
    s.w[w] += v;
    a[d] = v > 0 ? 1 : 0;
    return f;
  }
  /* ---------- benzetimli tavlama: yalnız G günlerinde, kilitli ve pazar nöbetlerine dokunmadan ----------
     O verilirse (mevcut liste) her değişen hücre cp kadar maliyetlidir: liste olabildiğince aynı kalır */
  function tavla(M, G, o) {
    const { adim, T0, T1, tohumNo, O, cp } = { adim: 100000, T0: 30, T1: 0.25, tohumNo: 1, O: null, cp: 0, ...o },
      r = tohum(tohumNo),
      D = G.filter(d => M.w[d] !== 6 && d > M.don && d >= M.ilk && d <= M.sonI);
    if (!D.length) return M;
    const { A, K, L, P } = M,
      S = A.map((_, p) => sayac(M, p)),
      fark = (p, d) => (O ? (A[p][d] !== O[p][d] ? -hucreF(M, O, p, d, cp) : hucreF(M, O, p, d, cp)) : 0);
    /* top: başlangıca göre maliyet; en iyi liste yalnız yeni en iyiden ayrılırken kopyalanır */
    let top = 0,
      en = 0,
      enA = A.map(a => a.slice()),
      enMi = true;
    const sec = (d, ic) => {
      let n = 0,
        s = -1;
      for (let p = 0; p < P; p++) if (ic ? A[p][d] && !L[p][d] : !A[p][d] && !K[p][d]) if (r() * ++n < 1) s = p;
      return s;
    };
    const ara = Math.max(1, Math.min(D.length, 24)),
      soguma = Math.pow(T1 / T0, 1 / adim);
    let T = T0;
    for (let i = 0; i < adim; i++) {
      T *= soguma;
      const i1 = Math.floor(r() * D.length),
        d = D[i1],
        a = sec(d, true);
      if (a < 0) continue;
      const b = sec(d, false);
      if (b < 0) continue;
      let d2 = -1;
      if (r() < 0.75) {
        d2 = D[(i1 + 1 + Math.floor(r() * ara)) % D.length];
        if (d2 === d || !A[b][d2] || L[b][d2] || A[a][d2] || K[a][d2]) continue;
      }
      let f = fark(a, d) + fark(b, d);
      if (d2 >= 0) f += fark(a, d2) + fark(b, d2);
      f += cevir(M, a, d, S[a]) + cevir(M, b, d, S[b]);
      if (d2 >= 0) f += cevir(M, b, d2, S[b]) + cevir(M, a, d2, S[a]);
      if (f <= 0 || r() < Math.exp(-f / T)) {
        if (f > 0 && enMi) {
          /* en iyi listeden ayrılıyoruz: sakla (az önceki değişikliği geri alarak) */
          for (let p = 0; p < P; p++) enA[p].set(A[p]);
          enA[a][d] = 1;
          enA[b][d] = 0;
          if (d2 >= 0) {
            enA[b][d2] = 1;
            enA[a][d2] = 0;
          }
          enMi = false;
        }
        top += f;
        if (top < en - 1e-6) {
          en = top;
          enMi = true;
        }
      } else {
        if (d2 >= 0) {
          cevir(M, a, d2, S[a]);
          cevir(M, b, d2, S[b]);
        }
        cevir(M, b, d, S[b]);
        cevir(M, a, d, S[a]);
      }
    }
    if (!enMi) for (let p = 0; p < P; p++) A[p].set(enA[p]);
    return M;
  }
  /* art arda nöbet hiçbir zaman listede bırakılmaz: çözülemezse yer boş kalır ve uyarı verilir */
  function ardisikAc(M, G) {
    for (const d of G)
      for (let p = 0; p < M.P; p++)
        if (M.A[p][d] && M.A[p][d - 1]) {
          if (!M.L[p][d] && M.w[d] !== 6) M.A[p][d] = 0;
          else if (!M.L[p][d - 1] && M.w[d - 1] !== 6 && d - 1 > M.don && d - 1 >= M.ilk) M.A[p][d - 1] = 0;
        }
  }
  const gunL = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

  /* ---------- ayın listesi ----------
     V.son ayın son günüdür; don'dan sonraki, kilitli olmayan her şey yeniden kurulur. T: {
       istek: [{ key, t, kod, sinif, devam }]  talepler (sinif: 3 yıllık izin, 2 önemli mazeret, 1 diğer mazeret, 0 mazeretsiz ·
              devam: önceki ay başlamış iznin süren bölümü, en önce yerleştirilir)
       sira:  siraPuani() çıktısı · zorla: { "key|t": "kabul" | "red" } listeyi kuranın elle verdiği kararlar }
     Dönen: { M, karar: [{ key, t, kod, k, neden, gun, kim, elle, sigan }], pazar: [{ t, key, gonulsuz }], ihlal }
     sigan: bölünmeden sığmayan yıllık iznin sığan en uzun parçası [ilk gün, son gün] (öneri) */
  const PLAN_SAY = 4, // denenecek pazar dizilişi
    PLAN_FARK = 2 * PZ_SIRA, // en iyi dizilişten bu kadar pahalısı denenmez: önce pazar sırası gelir
    SAPMA = [1, 1, 2, 2, 2]; // talep, kimsenin sayısını hedeften bundan fazla ayırmamalı (önemine göre)
  const sapma = M => {
    let en = 0;
    for (let p = 0; p < M.P; p++) {
      const n = new Float64Array(M.ayAd.length);
      for (let d = M.ilk; d <= M.sonI; d++) n[M.ay[d]] += M.A[p][d];
      for (let a = M.acik; a < M.ayAd.length; a++) en = Math.max(en, Math.abs(n[a] - M.hA[p][a]));
    }
    return en;
  };
  /* talep sırası (aynı önemdekiler arasında; yıllık izin ve boş gün ayrı tutulur):
       1) bu ay henüz günü kabul edilmemiş olan 2) son kararında sırası başkasına gitmiş olan (c) 3) en uzun süredir günü kabul edilmemiş
       olan (son: kaç ay önce) 4) son 12 ayda daha az günü kabul edilmiş olan (puan, eskidikçe hafifler).
     Böylece bu ay günü kabul edilen, gelecek ay çakışmada sırayı ötekine bırakır. maz: son 3 ayın kaçında mazeretle boş gün aldı.
     G: [{ key, t, k: "kabul" | "red", c: çakışmada kaybetti, izin, maz }] · ay: kurulacak ay */
  const SIRA_AY = 12,
    SIRA_ESKI = 0.75,
    MAZ_AY = 3;
  const ayNo = a => +a.slice(0, 4) * 12 + +a.slice(5, 7);
  function siraPuani(G, ay) {
    const o = {},
      M = new Set(),
      yeni = () => ({ c: 0, son: 99, puan: 0, karar: 99 });
    for (const g of G) {
      const f = ayNo(ay) - ayNo(g.t);
      if (f < 0 || f > SIRA_AY) continue;
      const k = (o[g.key] = o[g.key] || { izin: yeni(), bos: yeni(), maz: 0, ay: { izin: 0, bos: 0 } }),
        tur = g.izin ? "izin" : "bos",
        x = k[tur];
      if (!f) {
        if (g.k === "kabul") k.ay[tur]++;
        continue;
      }
      if (f < x.karar) Object.assign(x, { karar: f, c: 0 });
      if (g.k === "red") {
        if (g.c && f === x.karar) x.c = 1;
        continue;
      }
      x.son = Math.min(x.son, f);
      x.puan += SIRA_ESKI ** (f - 1);
      if (g.maz && f <= MAZ_AY && !M.has(g.key + f)) {
        M.add(g.key + f);
        k.maz++;
      }
    }
    return o;
  }
  function aylik(V, T, o) {
    const { istek = [], sira = {}, zorla = {} } = T || {},
      M0 = kur(V),
      /* tam eşitlikte sıra her ay bir kişi kayar */
      kayma = p => (p + ayNo(V.son)) % M0.P,
      istekSay = p => istek.reduce((n, x) => n + (M0.ix.get(x.key) === p ? 1 : 0), 0),
      rakip = b => istek.reduce((n, x) => n + (M0.ix.get(x.key) !== b.p && b.D.includes(no(x.t) - M0.n0) ? 1 : 0), 0),
      d0 = Math.max(M0.ilk, M0.don + 1),
      G = gunL(d0, M0.sonI),
      karar = [],
      adim = (o && o.adim) || 300000;
    for (const d of G) for (let p = 0; p < M0.P; p++) if (!M0.L[p][d]) M0.A[p][d] = 0;
    /* yazılı-gelmez kişi eski kayıttan değil kuraldan gelir */
    for (let d = d0; d < M0.N; d++) if (M0.w[d] === 6 && d - 7 <= M0.sonI) M0.Z[d] = d - 7 >= d0 ? -1 : solo(M0, d - 7) >= 0 ? solo(M0, d - 7) : M0.Z[d];
    /* yeni kurulan günlerde izinler yine tamdır */
    M0.R.fill(IZIN_GUN, d0);
    for (const a of M0.AK) a.fill(0, d0);
    araKur(M0);
    if (!G.length) return { M: M0, karar, pazar: [], ihlal: [] };

    /* talepler: aynı kişinin aynı türden art arda günleri bir birimdir. Yıllık izin bölünmez; ötekiler sığmazsa gün gün denenir */
    const B = [];
    for (const x of [...istek].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.t < b.t ? -1 : 1))) {
      const p = M0.ix.get(x.key),
        d = no(x.t) - M0.n0,
        z = zorla[x.key + "|" + x.t] || "";
      if (p === undefined || !(d >= d0 && d <= M0.sonI)) continue;
      const s = B[B.length - 1];
      if (s && s.p === p && s.kod === x.kod && s.z === z && s.D[s.D.length - 1] === d - 1) s.D.push(d);
      else {
        const izin = x.sinif === 3;
        /* art arda mazeret bildirenin önceliği her ay bir basamak iner: mazeret sırayı sürekli ezmesin */
        B.push({ p, D: [d], kod: x.kod, sinif: izin ? (x.devam ? 4 : 3) : Math.max(0, x.sinif - ((sira[x.key] || {}).maz || 0)), z, izin });
      }
    }
    const yaz = (L, b, k, ek) => b.D.forEach(d => L.push({ key: V.kisiler[b.p].key, t: tarih(M0.n0 + d), kod: b.kod, k, ...ek })),
      kapat = (M, b) => {
        for (const d of b.D) M.K[b.p][d] |= b.izin ? K_IZIN : K_BOS;
        arifeKur(M, b.p);
        if (b.izin) araKur(M);
      };
    for (const b of B) if (b.z === "red") yaz(karar, b, "red", { neden: "elle", elle: true });
    const elle = B.filter(b => b.z === "kabul"),
      bekleyen = B.filter(b => !b.z);
    /* listeyi kuranın elle kabul ettiği günler kayıtlı izin gibi baştan kapalıdır; kural dışılık doğarsa denetimde görünür */
    for (const b of elle) {
      kapat(M0, b);
      for (const d of b.D) if (M0.A[b.p][d]) M0.A[b.p][d] = M0.L[b.p][d] = 0;
      yaz(karar, b, "kabul", { neden: "elle", elle: true });
    }
    const ist = Array.from({ length: M0.P }, () => new Uint8Array(M0.N));
    for (const b of bekleyen) for (const d of b.D) ist[b.p][d] = b.sinif + 1;
    /* sonraki ayın şimdiden istenen izinleri: ayın son pazarını çalışanın hakkı boşa gitmesin */
    for (let p = 0; p < M0.P; p++) for (let d = M0.sonI + 1; d < M0.N; d++) if (M0.I[p][d]) ist[p][d] = 1;

    /* birini listeye sığdır: günü kapat, çevresini yeniden dağıt. Kural ihlali artmaz ve kimsenin sayısı fazla sapmazsa yeni liste döner */
    const DENE = [[11, 60, 25000], [23, 300, 40000], [35, 800, 70000]];
    /* b kabul edilirse günlerden birinde nöbete yetecek kişi kalmıyor mu (m: hangi nedenle kapalı olanlar sayılır) */
    const yetmez = (X, b, m) => b.D.some(d => !X.A.some((a, q) => q !== b.p && a[d] && X.L[q][d]) && X.K.reduce((n, K, q) => n + (q !== b.p && !(K[d] & m) ? 1 : 0), 0) < X.gerek[d]);
    const sigdir = (X, b, z0, tol) => {
      if (yetmez(X, b, K_IZIN | K_BOS | K_ARA | K_YOK)) return null;
      const bosalan = b.D.filter(d => X.A[b.p][d]);
      for (const [tn, T0, n] of DENE) {
        const Y = kopyala(X);
        for (const d of bosalan) Y.A[b.p][d] = 0;
        kapat(Y, b);
        doldur(Y, bosalan);
        tavla(Y, G, { adim: n, T0, T1: 1, tohumNo: tn });
        ardisikAc(Y, G);
        if (zorSay(Y) <= z0 && sapma(Y) <= tol) return Y;
        if (!bosalan.length && !b.izin) break;
      }
      return null;
    };
    /* b neden sığmadı: o gün çalışabilecek kaç kişi kalıyor, kimler kapalı */
    const neden = (X, b, kabul) => {
      for (const d of b.D) if (solo(X, d) === b.p) return { neden: "pazar", gun: tarih(X.n0 + d) };
      for (const d of b.D) if (X.A[b.p][d] && X.L[b.p][d]) return { neden: "kilit", gun: tarih(X.n0 + d) };
      for (const d of b.D) {
        const kim = [...Array(X.P).keys()].filter(q => q !== b.p && X.K[q][d]);
        if (X.P - 1 - kim.length < X.gerek[d] + 1) return { neden: "kisi", gun: tarih(X.n0 + d), kim: kim.map(q => V.kisiler[q].key) };
      }
      const ayni = [...new Set(kabul.filter(k => k.p !== b.p && k.D.some(d => b.D.some(e => Math.abs(d - e) < 2))).map(k => V.kisiler[k.p].key))];
      return ayni.length ? { neden: "sira", kim: ayni } : { neden: "kural" };
    };
    const dagit = L => {
      let X = kopyala(M0),
        en = null;
      pazarIsle(X, G, L);
      for (const [tn, T0] of [[7, 120], [17, 400], [27, 900]]) {
        const Y = kopyala(X);
        doldur(Y, G);
        tavla(Y, G, { adim: 60000, T0, T1: 1, tohumNo: tn });
        ardisikAc(Y, G);
        const z = zorSay(Y);
        if (!en || z < en.z) en = { Y, z };
        if (!z) break;
      }
      X = en.Y;
      const z0 = en.z,
        K = [],
        kabul = [],
        kalan = [],
        /* pazar sırası nasıl dizilirse dizilsin karşılanamayacak ret: başka diziliş denemek boşuna */
        caresiz = new Set(),
        buAy = {},
        puan = b => {
          const tur = b.izin ? "izin" : "bos",
            k = sira[V.kisiler[b.p].key],
            x = (k && k[tur]) || { c: 0, son: 99, puan: 0 };
          return [((k && k.ay[tur]) || 0) + (buAy[b.p + tur] || 0), -x.c, -x.son, x.puan, istekSay(b.p), kayma(b.p)];
        },
        /* önem → siraPuani sırası → bu ay daha az gün isteyen → her ay kayan sıra; kişinin kendi günlerinde en çok istenen önce */
        once = (a, b) => {
          if (a.sinif !== b.sinif) return b.sinif - a.sinif;
          if (a.p === b.p) return rakip(b) - rakip(a) || a.D[0] - b.D[0];
          const x = puan(a),
            y = puan(b);
          for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 1e-9) return x[i] - y[i];
          return a.p - b.p;
        };
      let Q = bekleyen.slice();
      while (Q.length) {
        Q.sort(once);
        const b = Q.shift(),
          engel = b.D.some(d => (X.A[b.p][d] && (X.L[b.p][d] || X.w[d] === 6)) || 0),
          /* başkasının kabulüyle oluşmuş sapma, sonrakilerin reddine gerekçe olmaz */
          Y = engel ? null : sigdir(X, b, z0, Math.max(sapma(X), SAPMA[b.sinif]));
        if (Y) {
          X = Y;
          kabul.push(b);
          const tur = b.p + (b.izin ? "izin" : "bos");
          buAy[tur] = (buAy[tur] || 0) + b.D.length;
          yaz(K, b, "kabul", {});
        } else if (b.D.length > 1 && !b.izin) Q.push(...b.D.map(d => ({ ...b, D: [d] })));
        else {
          yaz(K, b, "red", neden(X, b, kabul));
          if (yetmez(X, b, K_IZIN | K_BOS | K_YOK)) caresiz.add(b);
          else caresiz.add(null);
          if (b.izin) kalan.push(b);
        }
      }
      /* karşılaştırma: kural ihlali, gönülsüz pazar, sonra önem sırasıyla kabul edilen günler */
      const gun = c => kabul.reduce((t, b) => t + (Math.min(3, b.sinif) === c ? b.D.length : 0), 0);
      return { X, K, kalan, z0, olcu: [z0, L.filter(x => x[2] || x[1] < 0).length, -gun(3), -gun(2), -gun(1), -gun(0)], tam: !z0 && !caresiz.has(null) };
    };
    const PL = pazarPlan(M0, G, ist, PLAN_SAY);
    let en = null;
    for (const { m, L } of PL) {
      if (en && m > PL[0].m + PLAN_FARK) break;
      const r = dagit(L);
      const f = en ? r.olcu.reduce((t, x, i) => t || x - en.r.olcu[i], 0) : -1;
      if (f < 0) en = { r, L };
      if (en.r.tam) break;
    }
    const { r, L } = en;
    /* bölünmeden sığmayan yıllık izin: sonundan ya da başından en az kırpılarak sığan parçası öneri olarak döner */
    for (const b of r.kalan)
      for (let k = 1, D = null; !D && k < Math.min(5, b.D.length); k++) {
        D = [b.D.slice(0, -k), b.D.slice(k)].find(D => !D.some(d => r.X.A[b.p][d] && (r.X.L[b.p][d] || r.X.w[d] === 6)) && sigdir(r.X, { ...b, D }, r.z0, Math.max(sapma(r.X), SAPMA[b.sinif])));
        if (D) for (const x of r.K) if (x.key === V.kisiler[b.p].key && x.k === "red" && b.D.includes(no(x.t) - M0.n0)) x.sigan = [tarih(M0.n0 + D[0]), tarih(M0.n0 + D[D.length - 1])];
      }
    /* kabul edilen günler artık kapalı: kalan denge (aralık, hafta sonu, tatil, hafta içi) uzun aramayla iyileştirilir */
    tavla(r.X, G, { adim, T0: 120, T1: 1, tohumNo: 7 });
    ardisikAc(r.X, G);
    araKur(r.X);
    const t = d => tarih(M0.n0 + d),
      key = p => (p >= 0 ? V.kisiler[p].key : null);
    return { M: r.X, karar: [...karar, ...r.K].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0)), pazar: L.map(([d, p, g]) => ({ t: t(d), key: key(p), gonulsuz: g })), ihlal: denetle(r.X, d0) };
  }
  /* bas–son aralığını ay ay, talepsiz kurar (testler için; uygulama aylik ile her ayı ayrı kurar) */
  function uret(V, o) {
    const ayS = a => tarih(no((a.slice(5) === "12" ? +a.slice(0, 4) + 1 + "-01" : a.slice(0, 5) + String(+a.slice(5) + 1).padStart(2, "0")) + "-01") - 1),
      kl = new Set((V.kilit || []).map(x => x.join("|"))),
      don = V.don || tarih(no(V.bas) - 1),
      nb = {},
      yz = {};
    for (const [t, L] of Object.entries(V.nb || {})) {
      const K = t <= don ? L : L.filter(k => kl.has(k + "|" + t));
      if (K.length) nb[t] = K;
    }
    for (const [t, k] of Object.entries(V.yz || {})) if (t <= don) yz[t] = k;
    for (let a = tarih(no(don) + 1).slice(0, 7), b = don; b < V.son; ) {
      const son = ayS(a) < V.son ? ayS(a) : V.son,
        D = duz(aylik({ ...V, son, don: b, nb, yz }, null, o).M);
      for (const t of Object.keys(D))
        if (t > b) {
          nb[t] = D[t].nb;
          if (D[t].yz) yz[t] = D[t].yz;
        }
      b = son;
      a = tarih(no(son) + 1).slice(0, 7);
    }
    return kur({ ...V, nb, yz, don });
  }

  /* ---------- denetim: listedeki kural ihlalleri ---------- */
  function denetle(M, d0) {
    const I = [],
      b = Math.max(M.ilk, d0 ?? M.ilk),
      k = p => M.V.kisiler[p].key,
      t = d => tarih(M.n0 + d);
    for (let d = b; d <= M.sonI; d++) {
      const n = kisiSay(M, d);
      if (n < M.gerek[d]) I.push({ tip: "eksik", t: t(d), n, gerek: M.gerek[d] });
      if (n > M.gerek[d]) I.push({ tip: "fazla", t: t(d), n, gerek: M.gerek[d] });
    }
    for (let p = 0; p < M.P; p++) {
      const D = [],
        ga = {};
      for (let d = 0; d < M.N; d++) if (M.A[p][d]) D.push(d);
      D.forEach((d, i) => {
        if (d >= b) {
          const x = M.K[p][d];
          if (x & (K_IZIN | K_YOK)) I.push({ tip: "izin", key: k(p), t: t(d), ...(x & K_IZIN ? {} : { yok: true }) });
          if (x & K_BOS) I.push({ tip: "bos", key: k(p), t: t(d) });
          if (x & K_ARA) I.push({ tip: "bosluk", key: k(p), t: t(d) });
        }
        if (!i || d < M.ilk) return;
        const g = d - D[i - 1];
        /* 6 gün izin kısalmış (kapalı günün kendisine yazılmışsa yukarıda bildirildi) */
        if (d >= b && izinKisa(M, p, D[i - 1], d) && !(M.K[p][d] & K_ARA) && !(D[i - 1] >= b && M.K[p][D[i - 1]] & K_ARA)) I.push({ tip: "izin6", key: k(p), t: t(d), gun: g - 1 });
        if (g === 1 && d >= b) I.push({ tip: "ardisik", key: k(p), t: t(d) });
        if (g === 2) {
          const m = M.ay[d];
          if (m === M.ay[D[i - 1]]) {
            const L = (ga[m] = ga[m] || []);
            L.push(d);
          }
          if (i > 1 && D[i - 1] - D[i - 2] === 2 && M.ay[D[i - 2]] !== M.ay[D[i - 1]] && M.lim[p][M.ay[D[i - 1]]] <= 2 && d >= b)
            I.push({ tip: "gecis", key: k(p), t: t(d), ay: M.ayAd[M.ay[D[i - 1]]], sayi: 3 });
        }
      });
      for (const [m, L] of Object.entries(ga))
        if (L.length > M.lim[p][m] && L[L.length - 1] >= b) I.push({ tip: "ga", key: k(p), ay: M.ayAd[m], sayi: L.length, t: t(L[L.length - 1]) });
    }
    return I;
  }
  const iAnah = x => [x.tip, x.key || "", x.tip === "ga" ? x.ay + x.sayi : x.t, x.n ?? ""].join("|");
  /* M1'de olup M0'da olmayan ihlaller; ga/gecis → istisna gerektirir, kalanı kural ihlali */
  function yeniIhlal(M0, M1) {
    const L0 = denetle(M0, M0.don + 1),
      A = new Set(L0.map(iAnah)),
      /* zaten sınırın üstünde olan ayda sayı azaldıysa ya da aynıysa yeni bir aşım yoktur */
      ga = new Map(L0.filter(x => x.tip === "ga").map(x => [x.key + x.ay, x.sayi])),
      L = denetle(M1, M1.don + 1).filter(x => !A.has(iAnah(x)) && !(x.tip === "ga" && ga.get(x.key + x.ay) >= x.sayi));
    return { istisna: L.filter(x => x.tip === "ga" || x.tip === "gecis"), ihlal: L.filter(x => x.tip !== "ga" && x.tip !== "gecis") };
  }
  /* iki liste arasındaki hücre farkları */
  function fark(M0, M1) {
    const F = [];
    for (let d = M1.don + 1; d < M1.N; d++) {
      const t = tarih(M1.n0 + d);
      if (d >= M1.ilk && d <= M1.sonI)
        for (let p = 0; p < M1.P; p++)
          if (M0.A[p][d] !== M1.A[p][d]) F.push({ t, key: M1.V.kisiler[p].key, ne: M1.A[p][d] ? "nb+" : "nb-" });
      if (M0.Z[d] !== M1.Z[d] && d >= M1.ilk) {
        if (M0.Z[d] >= 0) F.push({ t, key: M1.V.kisiler[M0.Z[d]].key, ne: "yz-" });
        if (M1.Z[d] >= 0) F.push({ t, key: M1.V.kisiler[M1.Z[d]].key, ne: "yz+" });
      }
    }
    return F;
  }
  const sonuc = (M0, M1) => {
    M1.esnek = 0;
    return { ok: true, M: M1, fark: fark(M0, M1), ...yeniIhlal(M0, M1) };
  };
  /* değişen hücre sayısı da maliyettir: liste gereğinden fazla oynamaz. Karar bekleyen boş gün talebinin gününe yeni nöbet
     yazmak daha pahalıdır: bir onay nöbeti, birazdan onaylanacak komşu güne kaydırmasın */
  const CP = 40;
  function hucreF(M, O, p, d, cp) {
    return cp + (M.I[p][d] && !O[p][d] ? A_ISTEK : 0);
  }
  const toplam = (M, O) => {
    let f = 0;
    for (let p = 0; p < M.P; p++) for (let d = M.ilk; d <= M.sonI; d++) if (M.A[p][d] !== O[p][d]) f += hucreF(M, O, p, d, CP);
    return maliyet(M) + f + hakKaybi(M);
  };
  /* pazar tek çalışanın ertesi pazarı yıllık izne denk geliyorsa 6 günlük hakkı boşa gider: kural ihlali değildir ama
     başka çözüm varsa o seçilir */
  function hakKaybi(M) {
    let f = 0;
    for (let d = Math.max(M.ilk, M.don + 1); d <= M.sonI; d++) {
      const p = solo(M, d);
      if (p >= 0 && d + 7 < M.N && M.K[p][d + 7] & K_IZIN) f += 600;
    }
    return f;
  }

  /* p'nin d günündeki (pazar dışı) nöbetini en az değişiklikle başkasına geçir:
     karşılıklı değişim (p↔b), üçlü değişim (p→b→c→p) ya da yalnız devir; en düşük maliyetli olan uygulanır */
  const topN = (M, p) => {
    let n = 0;
    for (let d = M.ilk; d <= M.sonI; d++) n += M.A[p][d];
    return n;
  };
  function gunAl(M, p, d) {
    /* p'nin kapatılan güne denk gelen nöbeti kalkınca ihlal 2 azalmalı; daha azı yeni bir ihlal doğdu demektir */
    const z0 = zorSay(M) - 2,
      D = [];
    for (let x = Math.max(M.ilk, M.don + 1, d - 28); x <= Math.min(M.sonI, d + 28); x++) if (M.w[x] !== 6 && x !== d) D.push(x);
    const C0 = Array.from({ length: M.P }, (_, q) => maliyet1(M, q));
    const ADAY = [],
      M1 = kopyala(M);
    const degis = L => L.forEach(([q, x, v]) => (M.A[q][x] = v));
    const geri = L => L.forEach(([q, x, v]) => (M.A[q][x] = 1 - v));
    const dene = (L, Q, ek) => {
      let f = ek || 0;
      for (const [q, x] of L) f += hucreF(M, M.A, q, x, CP);
      degis(L);
      for (const q of Q) f += maliyet1(M, q) - C0[q];
      geri(L);
      ADAY.push({ f, L });
    };
    const ac = (q, x) => !M.A[q][x] && !M.K[q][x];
    for (let b = 0; b < M.P; b++) {
      if (b === p || !ac(b, d)) continue;
      const L0 = [
        [p, d, 0],
        [b, d, 1]
      ];
      /* karşılıksız devir yalnız yıl toplamını bozmuyorsa tercih edilir; yoksa kişi başka bir gün alır */
      dene(L0, [p, b], topN(M, p) - 1 < M.hT[p] - 0.5 || topN(M, b) + 1 > M.hT[b] + 0.5 ? 400 : 0);
      for (const x of D) {
        if (!M.A[b][x] || M.L[b][x]) continue;
        if (ac(p, x)) dene([...L0, [b, x, 0], [p, x, 1]], [p, b]);
        if (Math.abs(x - d) > 14) continue;
        for (let c = 0; c < M.P; c++) {
          if (c === p || c === b || !ac(c, x)) continue;
          for (const y of D) if (Math.abs(y - d) <= 14 && y !== x && M.A[c][y] && !M.L[c][y] && ac(p, y)) dene([...L0, [b, x, 0], [c, x, 1], [c, y, 0], [p, y, 1]], [p, b, c]);
        }
      }
    }
    /* en ucuzdan başlanır; listede başka bir yerde önceden duran bir ihlal uygun adayı gölgelemesin diye yeni ihlale bakılır */
    ADAY.sort((a, b) => a.f - b.f);
    for (const { L } of ADAY.slice(0, 60)) {
      degis(L);
      if (zorSay(M) <= z0) {
        const i = yeniIhlal(M1, M);
        if (!i.ihlal.length && (M.esnek || !i.istisna.length)) return true;
      }
      geri(L);
    }
    return false;
  }
  /* sıkışık haftada (aynı anda birkaç izinli) tek arama iyi çözümü kaçırabilir: olmadıysa başka başlangıçlarla yinelenir */
  const TOHUM = [11, 23, 35, 47, 59];
  /* çevreyi en az değişiklikle onar. Yüksek başlangıç sıcaklığı kural ihlalli çıkmazlardan çıkmak içindir;
     soğudukça değişen hücre maliyeti (CP) listeyi eski hâline geri çeker */
  function cevreOnar(M, G, O, adim, tohumNo, T0) {
    for (const d of G)
      if (d > M.don && M.w[d] !== 6)
        for (let p = 0; p < M.P; p++)
          if (M.A[p][d] && !M.L[p][d] && (M.K[p][d] || M.A[p][d - 1] || M.A[p][d + 1])) M.A[p][d] = 0;
    /* boş kalan pazar burada doldurulmaz: yazılı-gelmez hakkıyla birlikte pazarCoz verir */
    doldur(M, G.filter(d => d > M.don && M.w[d] !== 6));
    tavla(M, G, { adim: adim || 60000, T0: T0 || 400, T1: 1, tohumNo: tohumNo || TOHUM[0], O, cp: CP });
    ardisikAc(M, G);
  }
  const cevre = (M, L, a, b) => [...new Set(L.flatMap(d => gunL(Math.max(M.ilk, M.don + 1, d - a), Math.min(M.sonI, d + b))))].sort((x, y) => x - y);

  /* s pazarının tek çalışanını değiştirmenin yolları (p: o pazarı bırakan kişi, yoksa -1). Her seçenekte ertesi pazarın
     yazılı-gelmez kaydı da yeni çalışana geçer:
       · q ile pazar değişimi: q s'i, p q'nun pazarını alır   · s'i doğrudan q'ya verme
     Aynı kişi üst üste iki pazar tek çalışamaz, yazılı-gelmez olduğu pazar çalışamaz. En umut veren birkaçı döner. */
  function pazarSecenek(M, s, p) {
    const S = [],
      uygun = (X, L) => L.every(x => {
        const q = solo(X, x);
        return q < 0 || !X.K[q][x] || (solo(M, x) === q && !!M.K[q][x]); // komşu pazarda önceden duran ihlal engel değildir
      }),
      ekle = (X, L) => {
        araKur(X);
        if (uygun(X, L.flatMap(x => [x - 7, x, x + 7]).filter(x => x > X.don && x <= X.sonI))) S.push({ X, L, m: maliyet(X) + hakKaybi(X) + L.reduce((a, x) => a + (solo(X, x) < 0 ? 0 : hucreF(M, M.A, solo(X, x), x, 0)), 0) });
      };
    /* pazar listesinden çıkmış kişi yalnız başka seçenek yoksa */
    for (const py of [0, 1]) {
      if (py && S.length) break;
      for (let q = 0; q < M.P; q++) {
        if (q === p || M.A[q][s] || M.K[q][s] & ~K_ARA || M.PY[q][M.ay[s]] !== py) continue;
        const X = kopyala(M);
        if (p >= 0) X.A[p][s] = 0;
        X.A[q][s] = 1;
        if (s + 7 < X.N) X.Z[s + 7] = q;
        ekle(X, [s]);
      }
    }
    if (p >= 0)
      for (let s2 = s - 56; s2 <= s + 56; s2 += 7) {
        if (s2 === s || s2 <= M.don || s2 < M.ilk || s2 > M.sonI) continue;
        const q = solo(M, s2);
        if (q < 0 || q === p || M.L[q][s2] || M.K[q][s] & ~K_ARA || M.K[p][s2] & ~K_ARA || M.PY[p][M.ay[s2]]) continue;
        const X = kopyala(M);
        X.A[p][s] = 0;
        X.A[q][s] = 1;
        X.A[q][s2] = 0;
        X.A[p][s2] = 1;
        if (s + 7 < X.N) X.Z[s + 7] = q;
        if (s2 + 7 < X.N) X.Z[s2 + 7] = p;
        ekle(X, [s, s2]);
      }
    return S.sort((a, b) => a.m - b.m).slice(0, 7);
  }
  /* pazarları sırayla yerleştirir; her adımda en iyi birkaç liste taşınır. P: [[pazar, bırakan kişi]] */
  function pazarCoz(M, P, O, atla) {
    let aday = [M];
    for (const [s, p] of P) {
      const yeni = aday.flatMap(B => pazarSecenek(B, s, p));
      if (!yeni.length && atla) continue; // kimsenin alamadığı pazar ötekilerin düzelmesini engellemesin
      if (!yeni.length) return [];
      aday = yeni
        .map(({ X, L }) => {
          cevreOnar(X, cevre(X, L, 9, 13), O, 30000);
          return { X, m: toplam(X, O) };
        })
        .sort((a, b) => a.m - b.m)
        .slice(0, 2)
        .map(a => a.X);
    }
    return aday;
  }

  /* ---------- boş gün talebi: günler kişiye kapatılır, liste en az değişiklikle yeniden şekillenir ----------
     Önce kurallar aynen denenir; olmuyorsa gün aşırı sınırı bir artırılarak denenir (istisna → yönetici onayı gerekir).
     Başkalarının elle yerleştirilmiş nöbetleri yerinde kalır. izin: gunler içindeki yıllık izin günleri (payı da azaltır) */
  function talep(M0, key, gunler, izin) {
    const p = M0.ix.get(key);
    if (p === undefined) return { ok: false, neden: "Kişi nöbet grubunda değil." };
    const G = gunler.map(t => no(t) - M0.n0).filter(d => d > M0.don && d >= M0.ilk && d <= M0.sonI);
    const baz = kopyala(M0);
    for (const d of G) baz.K[p][d] |= (izin || []).includes(tarih(d + M0.n0)) ? K_IZIN : K_BOS;
    arifeKur(baz, p);
    araKur(baz);
    const isler = G.filter(d => M0.A[p][d]);
    if (!isler.length) return sonuc(M0, baz);
    /* kişinin o günkü nöbeti elle yerleştirilmiş olsa da onay daha yeni bir karardır: yalnız bu nöbetlerin kilidi kalkar */
    for (const d of isler) {
      baz.L[p][d] = 0;
      /* o güne yerine geçecek kişi önceden eklenmişse başka birini yazmaya gerek yoktur */
      if (kisiSay(baz, d) <= baz.gerek[d]) continue;
      baz.A[p][d] = 0;
      const s = solo(baz, d);
      if (s >= 0 && d + 7 < baz.N) baz.Z[d + 7] = s;
    }
    araKur(baz);
    const O = M0.A,
      hafta = isler.filter(d => M0.w[d] !== 6);
    for (const esnek of [0, 1]) {
      const b0 = kopyala(baz);
      b0.esnek = esnek;
      let en = null;
      /* 1) pazarlar 2) diğer günler: önce tek tek en ucuz değişim, yetmezse çevre onarımı */
      for (const B of pazarCoz(b0, isler.filter(d => M0.w[d] === 6 && baz.A[p][d]).map(d => [d, p]), O)) {
        for (const d of hafta) if (B.A[p][d]) gunAl(B, p, d);
        const bak = X => {
          const i = yeniIhlal(M0, X);
          return !i.ihlal.length && (esnek || !i.istisna.length) && isler.every(d => !X.A[p][d]);
        };
        let X = bak(B) ? B : null;
        for (const tn of X ? [] : TOHUM.slice(0, 2)) {
          const Y = kopyala(B);
          cevreOnar(Y, cevre(Y, isler, 12, 16), O, 200000, tn);
          if (bak(Y)) {
            X = Y;
            break;
          }
        }
        if (!X) continue;
        const m = toplam(X, O);
        if (!en || m < en.m) en = { B: X, m };
      }
      if (en) return sonuc(M0, en.B);
    }
    return { ok: false, neden: "Bu günü kurallara uyarak alabilecek kimse yok (izinler, 6 günlük izin kuralı ya da başka onaylı talepler)." };
  }

  /* ---------- listedeki ihlalleri en az değişiklikle gider (ör. nöbetli güne izin girilince) ---------- */
  function onar(M0) {
    const I = denetle(M0, M0.don + 1);
    if (!I.length) return sonuc(M0, kopyala(M0));
    const b0 = kopyala(M0),
      D = I.map(x => no(x.t) - M0.n0),
      P = [];
    /* gereğinden çok kişi yazılmış gün: elle yerleştirilmemiş olanlardan, çıkınca listeyi en az bozan çıkarılır */
    for (const d of new Set(I.filter(x => x.tip === "fazla").map(x => no(x.t) - M0.n0)))
      while (kisiSay(b0, d) > b0.gerek[d]) {
        let en = -1,
          ef = Infinity;
        for (let p = 0; p < b0.P; p++) {
          if (!b0.A[p][d] || b0.L[p][d]) continue;
          const f0 = maliyet1(b0, p);
          b0.A[p][d] = 0;
          const f = maliyet1(b0, p) - f0;
          b0.A[p][d] = 1;
          if (f < ef) {
            ef = f;
            en = p;
          }
        }
        if (en < 0) break;
        b0.A[en][d] = 0;
        /* pazar tek kişiye indi: ertesi pazarın yazılı-gelmez hakkı kalan kişinindir */
        const s = solo(b0, d);
        if (s >= 0 && d + 7 < b0.N && d + 7 > b0.don) {
          b0.Z[d + 7] = s;
          araKur(b0);
        }
      }
    /* tek çalışanı kalmayan ya da çalışamayacak birine denk gelen pazarlar yeniden atanır */
    for (const d of [...new Set(D)].filter(d => b0.w[d] === 6).sort((a, b) => a - b)) {
      let birakan = -1;
      for (let p = 0; p < b0.P; p++)
        if (b0.A[p][d] && !b0.L[p][d] && b0.K[p][d]) {
          b0.A[p][d] = 0;
          birakan = p;
        }
      if (kisiSay(b0, d)) continue;
      /* izne çıkanın nöbeti listede yoktur; kim olduğu ertesi pazarın yazılı-gelmez kaydından bilinir */
      if (birakan < 0 && d + 7 < b0.N) birakan = b0.Z[d + 7];
      P.push([d, birakan]);
    }
    let en = null;
    const aday = pazarCoz(b0, P, M0.A, true);
    const dene = (A0, L, tn, T0) => {
      const B = kopyala(A0);
      cevreOnar(B, cevre(B, L, 12, 16), M0.A, 200000, tn, T0);
      const m = toplam(B, M0.A);
      if (!en || m < en.m) en = { B, m };
    };
    for (const tn of TOHUM) {
      if (en && !zorSay(en.B)) break;
      /* dönüşümlü olarak daha sıcak başlanır: kural ihlalli çıkmazdan bazen ancak öyle çıkılır */
      for (const A0 of aday.length ? aday : [b0]) dene(A0, D, tn, TOHUM.indexOf(tn) % 2 ? 1500 : 400);
      /* bulunan en iyi listeden, kalan ihlallerin çevresinde bir kez daha */
      const K = denetle(en.B, M0.don + 1);
      if (K.length) dene(en.B, [...D, ...K.map(x => no(x.t) - M0.n0)], tn + 2);
    }
    /* hâlâ kural dışı bir şey kaldıysa yakındaki pazarlar da yer değiştirir: 6 günlük iznin başka haftaya kayması çoğu sıkışık
       haftayı tamamen çözer (kesin çözücüyle karşılaştırıldı: üç kişi izinliyken de sonuç en iyiye çok yakın) */
    for (let tur = 0; tur < 3; tur++) {
      const K = denetle(en.B, M0.don + 1);
      if (!K.length) break;
      const T = K.map(x => no(x.t) - M0.n0),
        B0 = en.B,
        m0 = en.m,
        S = new Set(T.flatMap(d => gunL(d - 13, d + 7)).filter(d => d > M0.don && d >= M0.ilk && d <= M0.sonI && M0.w[d] === 6 && solo(B0, d) >= 0 && !B0.L[solo(B0, d)][d]));
      [...S]
        .flatMap(d => pazarSecenek(B0, d, solo(B0, d)).map(({ X, L }) => ({ X, L })))
        .map(({ X, L }) => {
          const H = [...L, ...T],
            Y = kopyala(X);
          cevreOnar(Y, cevre(Y, H, 9, 13), M0.A, 40000);
          return { X, H, m: toplam(Y, M0.A) };
        })
        .sort((a, b) => a.m - b.m)
        .slice(0, 3)
        .forEach(({ X, H }, i) => dene(X, H, TOHUM[i]));
      if (en.m >= m0) break;
    }
    const r = sonuc(M0, en.B);
    r.kalan = denetle(en.B, M0.don + 1);
    r.ok = r.kalan.length < I.length || zorSay(en.B) < zorSay(kopyala(M0));
    return r;
  }

  /* ---------- yöneticinin elle yer değiştirmesi ----------
     islem: {a, ta, b, tb}: tb varsa karşılıklı değişim, yoksa a'nın ta nöbeti b'ye verilir. onar: zincirleme ihlalleri de düzelt */
  function elle(M0, islem, duzelt, adim) {
    const p = M0.ix.get(islem.a),
      q = M0.ix.get(islem.b),
      d = no(islem.ta) - M0.n0,
      e = islem.tb ? no(islem.tb) - M0.n0 : -1;
    if (p === undefined || q === undefined || p === q) return { ok: false, neden: "Kişi seçimi geçersiz." };
    for (const x of e >= 0 ? [d, e] : [d]) if (x <= M0.don || x < M0.ilk || x > M0.sonI) return { ok: false, neden: "Başlamış, geçmiş ya da liste dışı bir nöbet değiştirilemez." };
    if (!M0.A[p][d] || (e >= 0 && !M0.A[q][e])) return { ok: false, neden: "Seçilen nöbet artık listede yok." };
    if (M0.A[q][d] || (e >= 0 && M0.A[p][e])) return { ok: false, neden: "Kişi o gün zaten nöbetli." };
    const M = kopyala(M0),
      tekD = solo(M0, d) === p,
      tekE = e >= 0 && solo(M0, e) === q;
    M.A[p][d] = 0;
    M.A[q][d] = 1;
    M.L[p][d] = 0;
    M.L[q][d] = 1;
    if (e >= 0) {
      M.A[q][e] = 0;
      M.A[p][e] = 1;
      M.L[q][e] = 0;
      M.L[p][e] = 1;
    }
    if (tekD && d + 7 < M.N) M.Z[d + 7] = q;
    if (tekE && e + 7 < M.N) M.Z[e + 7] = p;
    araKur(M);
    /* onarım, yerinden alınan kişiyi aynı güne geri yazmasın */
    M.K[p][d] |= K_BOS;
    if (e >= 0) M.K[q][e] |= K_BOS;
    let r = sonuc(M0, M);
    r.sade = true;
    if (duzelt && (r.ihlal.length || r.istisna.length)) {
      const X = kopyala(M),
        D = [...r.ihlal, ...r.istisna].map(x => no(x.t) - M.n0);
      cevreOnar(X, cevre(X, [...D, d, ...(e >= 0 ? [e] : [])], 9, 13), M0.A, adim || 120000);
      const r2 = sonuc(M0, X);
      /* uygulanamaz ihlal (izinli, art arda, eksik kişi) ötekilerden ağırdır: onarım, yöneticinin yine de uygulayabileceği
         bir sonucu uygulanamaz hâle getirmesin */
      const yuk = x => x.ihlal.reduce((a, i) => a + (["izin", "ardisik", "eksik", "fazla"].includes(i.tip) ? 100 : 10), 0) + x.istisna.length;
      if (yuk(r2) < yuk(r)) r = r2;
    }
    return r;
  }

  /* ---------- özet: kişi başı sayılar ---------- */
  function ozet(M) {
    return M.V.kisiler.map((k, p) => {
      const o = { key: k.key, ad: k.ad, n: 0, cmt: 0, paz: 0, tat: 0, yz: 0, ga: 0, ara: 0, aylar: {}, say: 0, plan: M.plan[p].reduce((a, x) => a + x, 0), devir: M.devir[p], hedef: M.acik < M.ayAd.length ? M.hedefN[p][M.acik] : 0 };
      let son = -1,
        as = 0,
        an = 0;
      for (let d = 0; d < M.N; d++) {
        const ic = d >= M.ilk && d <= M.sonI;
        if (ic && M.w[d] === 6 && yzSayilan(M, d) === p) o.yz++;
        if (!M.A[p][d]) continue;
        if (ic) {
          o.n++;
          if (M.w[d] === 5) o.cmt++;
          if (M.w[d] === 6) o.paz++;
          if (M.tat[d] && M.w[d] !== 6) o.tat++;
          const a = M.ayAd[M.ay[d]];
          o.aylar[a] = (o.aylar[a] || 0) + 1;
          if (son >= M.ilk) {
            as += d - son;
            an++;
            if (d - son === 2 && M.ay[d] === M.ay[son]) o.ga++;
          }
        }
        son = d;
      }
      o.ara = an ? as / an : 0;
      o.say = o.n + o.yz;
      return o;
    });
  }
  /* yıllık dağılım: kişi başı ay ay plan (yazılacak sayı), sayılan (nöbet + yazılı-gelmez pazar) ve devir. Açık ayın hedefi devri içerir */
  function dagilim(M) {
    return M.V.kisiler.map((k, p) => {
      const o = { key: k.key, ad: k.ad, devir: M.devir[p], aylar: {} },
        nb = new Float64Array(M.ayAd.length);
      for (let d = M.ilk; d <= M.sonI; d++) nb[M.ay[d]] += M.A[p][d];
      M.ayAd.forEach((a, i) => {
        if (a >= M.V.bas.slice(0, 7) && a <= M.V.son.slice(0, 7)) o.aylar[a] = { plan: M.plan[p][i], hedef: M.hedefN[p][i], nb: nb[i], yz: M.yzN[p][i], say: nb[i] + M.yzN[p][i], acik: i >= M.acik };
      });
      return o;
    });
  }
  /* düz biçim: {t: {nb:[key], yz:key|null}} */
  function duz(M) {
    const o = {};
    for (let d = M.ilk; d <= M.sonI; d++)
      o[tarih(M.n0 + d)] = {
        nb: M.V.kisiler.filter((_, p) => M.A[p][d]).map(k => k.key),
        yz: M.Z[d] >= 0 && !M.A[M.Z[d]][d] ? M.V.kisiler[M.Z[d]].key : null
      };
    return o;
  }
  /* yalnız test: artımlı maliyetin tam hesapla eşitliği */
  const ic = { maliyet1, sayac, cevir, kopyala, pazarPlan, sapma, zorSay };
  return { IZIN_GUN, YZ_BAS, YZ_SON, ic, kur, aylik, siraPuani, dagilim, uret, denetle, talep, elle, onar, fark, ozet, duz, maliyet, no, tarih, hg };
})();
if (typeof module !== "undefined") module.exports = NM;
