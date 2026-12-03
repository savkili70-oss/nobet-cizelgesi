/* Nöbet Çizelgesi · 14-liste-olustur.js
   Kurallara göre otomatik aylık nöbet listesi (yalnız nöbet sorumlusu):
     Sağlık personeli: her gün 2 kişi 24 saat; PAZAR günü 1 kişi tek çalışır, bir önceki pazar tek çalışan kişi
       "yazılı, gelmez" olur ve o pazarın çevresinde 6 gün (Cuma–Çarşamba) nöbet almaz. Pazar sırası: en uzun
       süredir pazar tek çalışmamış kişi sıradaki olur (7 kişilik döngü kendiliğinden sürer).
     Ambulans şoförü: her gün 1 kişi, eşit dağıtım.
     Herkes için: izinli güne nöbet yok, art arda nöbet yok, ayda en fazla 2 gün aşırı, ay geçişi kuralı (ecGaGecis),
       nöbet sayıları ve hafta sonları eşit.
   Liste kurallarla kurulduktan SONRA boş gün talepleri değerlendirilir: pazar sırası ve 6 günlük boşluklar sabit kalır,
   istenen gün kişiye kapatılıp liste aynı kurallarla yeniden dağıtılır; olabiliyorsa karşılanır, olmuyorsa (o günü
   alabilecekler 6 günlük boşlukta, izinde…) gerekçesiyle reddedilir.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
const LO_GRUP = [
  { unvan: "Sağlık Personeli", gun: 2, pazar: true },
  { unvan: "Ambulans Şoförü", gun: 1, pazar: false }
];
const loT = (ay, d) => ecT(ay, d);
const loHs = t => ecWd(t) >= 5 || !!ecTatil(t);
function loUyeler(unvan, ay) {
  return ecUyeler().filter(u => !u.kul && !u.gizli && ecAktif(u, ay) && norm(u.unvan) === norm(unvan));
}
/* kişinin mevcut çizelgede bir gün nöbeti var mı / izinli mi */
const loIzin = (u, t) => {
  const g = ecGun(u.key, t);
  return !!(g && EC_YOK.includes(g.tur));
};
const loNbVar = (u, t) => {
  if (loIzin(u, t)) return false;
  const p = ecPlan(u, t);
  return !!(p && p.nb);
};
/* son tek çalışılan pazar: o pazar grupta nöbetli tek kişi (ya da yazılı-gelmez ile birlikte tek çalışan) */
function loSonTekPazar(U, once) {
  const son = {};
  let t = once;
  while (ecWd(t) !== 6) t = ndEk(t, -1);
  for (let i = 0; i < 40; i++, t = ndEk(t, -7)) {
    const c = U.filter(u => loNbVar(u, t));
    if (c.length === 1 && !son[c[0].key]) son[c[0].key] = t;
  }
  return son;
}
/* ayın planı: { gunler: {t: {grupUnvan: [key…], yz: [key…]}}, pazar: [{t, tek, yz}], sayim, uyari, talep } */
function loPlanla(ay) {
  const [y, m] = ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate(),
    G = Array.from({ length: n }, (_, i) => loT(ay, i + 1)),
    sonraki = loT(ay, n + 1),
    plan = { ay, n, gunler: {}, pazar: [], sayim: {}, uyari: [], gruplar: [], talep: [] };
  G.forEach(t => (plan.gunler[t] = { nb: [], yz: [] }));

  for (const gr of LO_GRUP) {
    const U = loUyeler(gr.unvan, ay);
    if (!U.length) continue;
    plan.gruplar.push({ unvan: gr.unvan, U });
    /* kişi başına gün numaraları (önceki ayın son 2 günü -1/0 olarak) */
    const L = {},
      kor = {},
      say = {},
      hs = {};
    U.forEach(u => {
      L[u.key] = [-1, 0].filter(d => loNbVar(u, loT(ay, d)));
      kor[u.key] = new Set();
      say[u.key] = 0;
      hs[u.key] = 0;
    });
    const yer = (u, d) => {
      L[u.key].push(d);
      say[u.key]++;
      if (loHs(loT(ay, d))) hs[u.key]++;
      plan.gunler[loT(ay, d)].nb.push(u.key);
    };
    /* 1) pazar sırası */
    if (gr.pazar) {
      const sonTek = loSonTekPazar(U, loT(ay, 0));
      /* sıra: en uzun süredir pazar tek çalışmamış önce; hiç tek çalışmamış (yeni gelen) sıranın sonuna eklenir */
      const sira = [...U].sort((a, b) => String(sonTek[a.key] || "9999").localeCompare(String(sonTek[b.key] || "9999")) || (a.sira ?? 1e9) - (b.sira ?? 1e9));
      /* ayın ilk pazarından önceki pazarın tek çalışanı: ilk pazarın yazılı-gelmez kişisi */
      let onceki = (() => {
        let t = loT(ay, 0);
        while (ecWd(t) !== 6) t = ndEk(t, -1);
        const c = U.filter(u => loNbVar(u, t));
        return c.length === 1 ? c[0] : null;
      })();
      /* önceki ayın son pazarında yazılı-gelmez olan kişinin boşluğu (Cuma–Çarşamba) bu ayın ilk günlerine taşabilir:
         ör. 31 Ocak pazar yazılı-gelmez → 1, 2, 3 Şubat nöbet yok. Kişi kayıttan (yz) bulunur; kayıt yoksa kuraldan
         (bir önceki pazar tek çalışan ve o pazar nöbetli olmayan) */
      {
        let p0 = loT(ay, 0);
        while (ecWd(p0) !== 6) p0 = ndEk(p0, -1);
        const d0 = -(ndGunNo(loT(ay, 0)) - ndGunNo(p0));
        if (d0 + 3 >= 1) {
          let yz0 = U.find(u => {
            const g = ecGun(u.key, p0);
            return !!(g && g.yz);
          });
          if (!yz0) {
            const p1 = ndEk(p0, -7),
              c = U.filter(u => loNbVar(u, p1));
            if (c.length === 1 && !loNbVar(c[0], p0)) yz0 = c[0];
          }
          if (yz0) for (let k = -2; k <= 3; k++) if (d0 + k >= 1) kor[yz0.key].add(d0 + k);
        }
      }
      const pazarlar = G.filter(t => ecWd(t) === 6);
      /* sonraki ayın ilk pazarı da (son pazarın tek çalışanı oraya yazılı-gelmez olacak; boşluğu bu aya taşabilir) */
      let sp = sonraki;
      while (ecWd(sp) !== 6) sp = ndEk(sp, 1);
      const tekler = [];
      pazarlar.forEach(t => {
        const d = +t.slice(8);
        let tek = null;
        for (let i = 0; i < sira.length && !tek; i++) {
          const u = sira[i];
          if (loIzin(u, t) || (onceki && u.key === onceki.key) || kor[u.key].has(d)) continue;
          if (L[u.key].includes(d - 1) || L[u.key].includes(d + 1)) continue;
          tek = u;
          sira.splice(i, 1);
          sira.push(u);
        }
        if (!tek) plan.uyari.push(`${ndTR(t)} pazar: tek çalışacak uygun kişi yok.`);
        if (onceki) {
          plan.gunler[t].yz.push(onceki.key);
          for (let k = -2; k <= 3; k++) kor[onceki.key].add(d + k);
        }
        plan.pazar.push({ t, tek: tek && tek.key, yz: onceki && onceki.key });
        if (tek) tekler.push([tek, d]);
        onceki = tek;
      });
      /* son pazarın tek çalışanı: sonraki ayın ilk pazarında yazılı-gelmez → bu aya düşen boşluk günleri */
      if (onceki) {
        const dSp = n + (ndGunNo(sp) - ndGunNo(sonraki)) + 1;
        for (let k = -2; k <= 3; k++) kor[onceki.key].add(dSp + k);
      }
      /* tek çalışanları yerleştir; cumartesi ve pazartesi onlara ayrılmaz (art arda olmasın) */
      tekler.forEach(([u, d]) => yer(u, d));
    }
    /* 2) eşit dağıtım: aynı kurallarla birçok deneme yapılır, en iyisi seçilir. Tek geçişli yerleştirme bazen ayın sonunda
       çıkmaza girip kuralı gevşetmek zorunda kalıyordu; denemeler eşitlikleri farklı bozarak bunu önler.
       Sıralama: kural gevşetme / boş kalan yer yok → nöbet sayıları dengeli → hafta sonları dengeli → en az gün aşırı.
       blok: kişiye kapatılmış günler (karşılanan boş gün talepleri). */
    const blok = {};
    U.forEach(u => (blok[u.key] = new Set()));
    const uygunL = (LL, u, d, gevsek) => {
      const t = loT(ay, d);
      if (loIzin(u, t) || kor[u.key].has(d) || blok[u.key].has(d)) return false;
      const A = LL[u.key];
      if (A.includes(d) || A.includes(d - 1) || A.includes(d + 1)) return false;
      if (gevsek) return true;
      const B = [...A, d];
      if (ecGunAsiri(B, 1, n) > 2) return false;
      if (ecGaGecis(B)) return false;
      return true;
    };
    const kiyas = (a, b) => {
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
      return 0;
    };
    const puanL = (st, u, d, r) => {
      const A = st.L[u.key].filter(x => x < d),
        son = A.length ? Math.max(...A) : -9,
        dinlen = d - son;
      return [st.say[u.key], loHs(loT(ay, d)) ? st.hs[u.key] : 0, r ? -Math.min(dinlen, 3 + Math.floor(r() * 4)) : -dinlen, r ? r() : u.sira ?? 1e9];
    };
    /* tekrarlanabilir rastgele sayı (aynı veriyle her hesap aynı listeyi verir) */
    const tohum = k => {
      let x = (k * 2654435761) >>> 0 || 1;
      return () => {
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        return (x >>> 0) / 4294967296;
      };
    };
    const doldur = k => {
      const r = k ? tohum(k) : null,
        st = { L: {}, say: { ...say }, hs: { ...hs }, ek: {}, uyari: [], gev: 0, eks: 0 };
      U.forEach(u => (st.L[u.key] = [...L[u.key]]));
      for (let d = 1; d <= n; d++) {
        const t = loT(ay, d),
          gerek = gr.pazar && ecWd(t) === 6 ? 1 : gr.gun;
        let var_ = plan.gunler[t].nb.filter(x => U.some(u => u.key === x)).length;
        while (var_ < gerek) {
          let A = U.filter(u => uygunL(st.L, u, d, false)),
            gevsek = false;
          if (!A.length) {
            A = U.filter(u => uygunL(st.L, u, d, true));
            gevsek = true;
          }
          if (!A.length) {
            st.uyari.push(`${ndTR(t)} ${EC_GUN[ecWd(t)]}: ${gr.unvan} için uygun kişi yok (${var_}/${gerek}).`);
            st.eks += gerek - var_;
            break;
          }
          const P = new Map(A.map(u => [u.key, puanL(st, u, d, r)]));
          A.sort((a, b) => kiyas(P.get(a.key), P.get(b.key)));
          const u = A[0];
          if (gevsek) {
            st.gev++;
            st.uyari.push(`${ndTR(t)}: ${u.ad} gün aşırı sınırı aşılarak yazıldı (başka uygun kişi yok).`);
          }
          st.L[u.key].push(d);
          st.say[u.key]++;
          if (loHs(t)) st.hs[u.key]++;
          (st.ek[d] = st.ek[d] || []).push(u.key);
          var_++;
        }
      }
      const kare = o => U.reduce((a, u) => a + o[u.key] * o[u.key], 0);
      st.skor = [st.gev + st.eks, kare(st.say), kare(st.hs), U.reduce((a, u) => a + ecGunAsiri(st.L[u.key], 1, n), 0)];
      return st;
    };
    const enIyi = adet => {
      let en = null;
      for (let k = 0; k < adet; k++) {
        const st = doldur(k);
        if (!en || kiyas(st.skor, en.skor) < 0) en = st;
      }
      return en;
    };
    let en = enIyi(160);

    /* 3) boş gün talepleri: liste kurallarla kurulduktan SONRA. Pazar sırası ve 6 günlük boşluklar sabit kalır;
       talep edilen gün kişiye kapatılıp liste aynı kurallarla yeniden dağıtılır. Kural gevşetmeden ya da boş yer
       bırakmadan olabiliyorsa talep karşılanır; olmuyorsa (o günü alabilecekler 6 günlük boşlukta, izinde vb.) reddedilir.
       Sıra: önceki aylarda talebi daha az karşılanan önce, sonra talebin giriliş zamanı. */
    const T = [...(S.ntL || new Map()).values()]
      .filter(r => r.ay === ay && U.some(u => u.key === r.uye) && Array.isArray(r.gunler) && r.gunler.length)
      .map(r => {
        let o = 0;
        try {
          const k = ntKarsilama(r.uye, ay, 3);
          o = k.ist - k.kar;
        } catch (_) {}
        return { r, o };
      })
      .sort((a, b) => b.o - a.o || String(a.r.zaman || "").localeCompare(String(b.r.zaman || "")))
      .map(x => x.r);
    const isteyen = {};
    T.forEach(r => r.gunler.forEach(t => (isteyen[t] = isteyen[t] || new Set()).add(r.uye)));
    const tekK = {},
      en0 = en,
      degisen = [];
    plan.pazar.forEach(p => p.tek && (tekK[p.t] = p.tek));
    for (const r of T) {
      const u = U.find(x => x.key === r.uye),
        sonuc = {};
      for (const t of [...r.gunler].sort()) {
        if (t.slice(0, 7) !== ay) continue;
        const d = +t.slice(8);
        if (tekK[t] === u.key) {
          sonuc[t] = { k: "red", n: "pazar tek çalışma sırası; değişim talebi açın" };
          continue;
        }
        if (!en.L[u.key].includes(d)) {
          blok[u.key].add(d);
          sonuc[t] = { k: "kabul", n: "o gün nöbetiniz yok" };
          continue;
        }
        blok[u.key].add(d);
        const yeni = enIyi(80);
        if (yeni.skor[0] === 0) {
          en = yeni;
          sonuc[t] = { k: "kabul", n: "" };
          degisen.push([sonuc[t], d]);
        } else {
          blok[u.key].delete(d);
          const bos = U.filter(c => c.key !== u.key && !(en.ek[d] || []).includes(c.key) && !loIzin(c, t) && !(isteyen[t] && isteyen[t].has(c.key)));
          sonuc[t] = {
            k: "red",
            n: bos.some(c => kor[c.key].has(d)) ? "o günü alabilecek kişi 6 günlük boşluğunda" : "o güne kurallara uyan başka kişi yok"
          };
        }
      }
      plan.talep.push({ r, u, sonuc });
    }
    /* "yerine …": son listede o gün nöbette olup ilk listede olmayanlar (ara hesaplar değil) */
    degisen.forEach(([x, d]) => {
      const once = new Set(en0.ek[d] || []),
        alan = (en.ek[d] || []).filter(k => !once.has(k)).map(k => (U.find(c => c.key === k) || {}).ad || k);
      x.n = alan.length ? `yerine ${alan.join(", ")}` : "liste yeniden düzenlendi";
    });
    U.forEach(u => {
      L[u.key] = en.L[u.key];
      say[u.key] = en.say[u.key];
      hs[u.key] = en.hs[u.key];
    });
    Object.entries(en.ek).forEach(([d, K]) => plan.gunler[loT(ay, +d)].nb.push(...K));
    plan.uyari.push(...en.uyari);
    U.forEach(u => (plan.sayim[u.key] = { n: say[u.key], hs: hs[u.key], yz: G.filter(t => plan.gunler[t].yz.includes(u.key)).length, gr: gr.unvan }));
  }
  return plan;
}

/* ---------- panel ---------- */
function loPanelHTML() {
  const F = S.loF;
  if (!F) return "";
  if (!ecYazar()) return `<section class="u-kart"><p class="u-not">Listeyi yalnız nöbet sorumlusu oluşturabilir.</p></section>`;
  /* veri değişince (yeni talep, izin, elle düzeltme) plan yeniden hesaplanır; eski plan çizelgeye yazılmaz */
  if (!F.plan || F.plan.ay !== F.ay || F.vG !== S.ekG || F.vT !== S.ntL || F.vU !== S.ekU) {
    F.plan = loPlanla(F.ay);
    F.vG = S.ekG;
    F.vT = S.ntL;
    F.vU = S.ekU;
  }
  const P = F.plan,
    [y, m] = F.ay.split("-").map(Number),
    U = Object.fromEntries(ecUyeler().map(u => [u.key, u])),
    ad = k => esc((U[k] || {}).ad || k),
    kisa = k => esc(String((U[k] || {}).ad || k).split(" ")[0]),
    mevcut = Object.keys(P.gunler).some(t => P.gruplar.some(g => g.U.some(u => loNbVar(u, t))));
  let h = `<section class="u-kart lo" id="lo-panel"><div class="u-kart-b"><h3>Otomatik liste oluştur</h3><button type="button" class="u-ib" data-act="loKapat" aria-label="Kapat">×</button></div>
    <div class="u-ay"><button type="button" class="u-ib" data-act="loAy" data-d="-1" aria-label="Önceki ay">‹</button><b>${AYLAR[m - 1]} ${y}</b><button type="button" class="u-ib" data-act="loAy" data-d="1" aria-label="Sonraki ay">›</button></div>
    <p class="u-not">Kurallar: sağlık personelinde her gün 2 kişi, pazar 1 kişi tek çalışır; bir önceki pazar tek çalışan yazılı-gelmez olur ve 6 gün (Cuma–Çarşamba) nöbet almaz. Şoförlerde her gün 1 kişi. İzinler korunur; art arda nöbet yok, ayda en fazla 2 gün aşırı. Ardından boş gün talepleri değerlendirilir: istenen gün kişiye kapatılır, liste aynı kurallarla yeniden dağıtılır; olmuyorsa (o günü alabilecekler 6 günlük boşlukta ya da izinde) talep gerekçesiyle reddedilir.</p>`;
  if (P.pazar.length)
    h += `<p class="u-alt">Pazar sırası</p><div class="lo-tw"><table class="lo-t"><thead><tr><th>Pazar</th><th>Tek çalışan</th><th>Yazılı, gelmez · 6 gün boşluk</th></tr></thead><tbody>${P.pazar
      .map(p => `<tr><td>${esc(ndTR(p.t).slice(0, 5))}</td><td><b>${p.tek ? ad(p.tek) : "—"}</b></td><td>${p.yz ? ad(p.yz) : "—"}</td></tr>`)
      .join("")}</tbody></table></div>`;
  h += `<p class="u-alt">Kişi başı</p><div class="lo-tw"><table class="lo-t"><thead><tr><th>Kişi</th><th>Nöbet</th><th>Hafta sonu</th><th>Yazılı-gelmez</th></tr></thead><tbody>${Object.entries(P.sayim)
    .map(([k, s]) => `<tr><td>${ad(k)} <small class="muted">${esc(s.gr)}</small></td><td><b>${s.n}</b></td><td>${s.hs}</td><td>${s.yz || ""}</td></tr>`)
    .join("")}</tbody></table></div>`;
  if (P.talep.length)
    h += `<p class="u-alt">Boş gün talepleri</p><ul class="lo-tl">${P.talep
      .map(
        x =>
          `<li><b>${esc(x.u.ad)}</b>${x.r.not ? ` <small class="muted">“${esc(x.r.not)}”</small>` : ""}<div>${Object.entries(x.sonuc)
            .map(([t, s]) => `<span class="lo-s ${s.k}">${+t.slice(8)} · ${s.k === "kabul" ? "karşılandı" : "reddedildi"}<small>${esc(s.n)}</small></span>`)
            .join("")}</div></li>`
      )
      .join("")}</ul>`;
  h += `<p class="u-alt">Günler</p><div class="lo-tw"><table class="lo-t lo-g"><thead><tr><th>Gün</th>${P.gruplar.map(g => `<th>${esc(g.unvan)}</th>`).join("")}</tr></thead><tbody>${Object.keys(P.gunler)
    .map(t => {
      const gn = P.gunler[t];
      return `<tr class="${loHs(t) ? "hs" : ""}"><td>${+t.slice(8)} ${EC_GUN[ecWd(t)]}</td>${P.gruplar
        .map(
          g =>
            `<td>${gn.nb
              .filter(k => g.U.some(u => u.key === k))
              .map(kisa)
              .join(", ")}${gn.yz.filter(k => g.U.some(u => u.key === k)).map(k => ` <span class="lo-y">${kisa(k)} · Y</span>`).join("")}</td>`
        )
        .join("")}</tr>`;
    })
    .join("")}</tbody></table></div>`;
  if (P.uyari.length) h += `<ul class="nd-w">${P.uyari.map(u => `<li>${esc(u)}</li>`).join("")}</ul>`;
  const arm = S.arm === "lo:yaz";
  h += `<div class="adder" style="margin:10px 0 0"><button type="button" class="btn pri${arm ? " arm" : ""}" data-act="loYaz"${F.busy ? " disabled" : ""}>${F.busy ? "Yazılıyor…" : arm ? `${AYLAR[m - 1]} nöbetleri değiştirilsin mi?` : "Çizelgeye işle"}</button><button type="button" class="btn" data-act="loYeni">Yeniden hesapla</button><button type="button" class="btn" data-act="loKapat">Vazgeç</button></div>
   ${mevcut ? `<p class="muted" style="margin:6px 0 0;font-size:12.5px">Bu ayda çizelgede nöbet kayıtları var; işlenince bu gruplardaki nöbet ve yazılı-gelmez kayıtları yeni listeyle değiştirilir (izinler korunur).</p>` : ""}</section>`;
  return h;
}
Object.assign(GIRACT, {
  loAc() {
    const bug = gzToday();
    S.loF = { ay: loT(bug.slice(0, 7), new Date(+bug.slice(0, 4), +bug.slice(5, 7), 0).getDate() + 1).slice(0, 7) };
    S.exF = null;
    if (S.tab !== "hazirla" && typeof uSekmeGit === "function") uSekmeGit("hazirla");
    else render();
  },
  loKapat() {
    S.loF = null;
    S.arm = null;
    render();
  },
  loAy(b) {
    if (!S.loF) return;
    const [y, m] = S.loF.ay.split("-").map(Number),
      d = new Date(y, m - 1 + +b.dataset.d, 1);
    S.loF = { ay: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` };
    S.arm = null;
    render();
  },
  loYeni() {
    if (S.loF) S.loF.plan = null;
    render();
  },
  async loYaz() {
    const F = S.loF;
    if (!F || !F.plan || F.busy || !ecYazar()) return;
    if (S.arm !== "lo:yaz") {
      S.arm = "lo:yaz";
      render();
      return;
    }
    S.arm = null;
    F.busy = true;
    render();
    const P = F.plan,
      W = [];
    for (const g of P.gruplar)
      for (const u of g.U)
        for (const t of Object.keys(P.gunler)) {
          const id = ecId(u.key, t),
            eski = ecGun(u.key, t),
            nb = P.gunler[t].nb.includes(u.key),
            yz = P.gunler[t].yz.includes(u.key);
          if (eski && EC_YOK.includes(eski.tur)) continue;
          const kal = eski ? Object.fromEntries(Object.entries(eski).filter(([k]) => ["gb", "gt", "not"].includes(k))) : {};
          let yeni = null;
          if (nb) yeni = { uye: u.key, tarih: t, nb: true, pb: "08:00", pt: "08:00", ...kal };
          else if (yz) yeni = { uye: u.key, tarih: t, yz: true, ...kal };
          else if (eski && (eski.nb || eski.yz || eski.pb || eski.pt)) yeni = kal.gb || kal.gt ? { uye: u.key, tarih: t, ...kal } : null;
          else continue;
          const { id: _i, ...e } = eski || {};
          if (yeni && eski && JSON.stringify(Object.entries(e).sort()) === JSON.stringify(Object.entries(yeni).sort())) continue;
          W.push(yeni ? ["set", id, yeni] : ["sil", id]);
          S.ekG = S.ekG || new Map();
          if (yeni) S.ekG.set(id, { id, ...yeni });
          else S.ekG.delete(id);
        }
    /* talep sonuçları talebin kaydına */
    for (const x of P.talep) {
      const { id, ...d } = x.r;
      W.push(["set", "nobetTalep:" + id, { ...d, sonuc: x.sonuc }]);
    }
    try {
      for (let i = 0; i < W.length; i += 400) {
        const b = FB.db.batch();
        W.slice(i, i + 400).forEach(([tur, id, v]) => {
          const ref = id.startsWith("nobetTalep:") ? FB.db.doc("nobetTalep/" + id.slice(11)) : FB.db.doc("ekipGun/" + id);
          tur === "sil" ? b.delete(ref) : b.set(ref, v);
        });
        await b.commit();
      }
      toast(`${AYLAR[+P.ay.slice(5) - 1]} listesi oluşturuldu: ${W.length} kayıt.`);
      S.ecAy = P.ay;
      S.loF = null;
    } catch (e) {
      F.busy = false;
      toast(errMsg(e));
    }
    render();
  }
});
