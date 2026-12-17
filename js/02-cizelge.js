/* Nöbet Çizelgesi · 02-cizelge.js
   Ekip çalışma çizelgesi: üyeler, haftalık şablon, gün kayıtları, tatiller, aylık toplamlar.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ===================== Nöbet bölümü · gözetim sayfasından birebir ===================== */
/* ---- Ekip çalışma çizelgesi (yıllık planın başında): kim hangi gün ve saatte çalışıyor — planlanan ve gerçekleşen, aylık toplam ----
   üyeler: sistem kullanıcıları (unvanlarıyla) + elle eklenenler · haftalık şablon planı doldurur, gün kaydı şablonu geçersiz kılar */
const EC_GUN = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"],
  EC_TUR = {
    c: ["Normal", "ok"],
    y: ["Yıllık izin", "ok"],
    i: ["Diğer izin", "na"],
    r: ["Raporlu", "warn"],
    g: ["Gelmedi", "crit"]
  },
  EC_YOK = ["i", "r", "g", "y"],
  EC_IZN = ["i", "r", "y"];
const EC_TATIL = {
  "01-01": "Yılbaşı",
  "04-23": "Ulusal Egemenlik ve Çocuk Bayramı",
  "05-01": "Emek ve Dayanışma Günü",
  "05-19": "Gençlik ve Spor Bayramı",
  "07-15": "Demokrasi ve Millî Birlik Günü",
  "08-30": "Zafer Bayramı",
  "10-29": "Cumhuriyet Bayramı"
};
/* dinî bayramlar (Diyanet takvimi; yeni yıllar eklendikçe genişletin) ve arefeler (13.00'ten sonra tatil) */
const EC_TATIL_T = {
  "2025-03-30": "Ramazan Bayramı",
  "2025-03-31": "Ramazan Bayramı",
  "2025-04-01": "Ramazan Bayramı",
  "2025-06-06": "Kurban Bayramı",
  "2025-06-07": "Kurban Bayramı",
  "2025-06-08": "Kurban Bayramı",
  "2025-06-09": "Kurban Bayramı",
  "2026-03-20": "Ramazan Bayramı",
  "2026-03-21": "Ramazan Bayramı",
  "2026-03-22": "Ramazan Bayramı",
  "2026-05-27": "Kurban Bayramı",
  "2026-05-28": "Kurban Bayramı",
  "2026-05-29": "Kurban Bayramı",
  "2026-05-30": "Kurban Bayramı",
  "2027-03-09": "Ramazan Bayramı",
  "2027-03-10": "Ramazan Bayramı",
  "2027-03-11": "Ramazan Bayramı",
  "2027-05-16": "Kurban Bayramı",
  "2027-05-17": "Kurban Bayramı",
  "2027-05-18": "Kurban Bayramı",
  "2027-05-19": "Kurban Bayramı"
};
const EC_AREFE = {
  "2025-03-29": "Ramazan Bayramı arefesi",
  "2025-06-05": "Kurban Bayramı arefesi",
  "2026-03-19": "Ramazan Bayramı arefesi",
  "2026-05-26": "Kurban Bayramı arefesi",
  "2026-10-28": "Cumhuriyet Bayramı arefesi",
  "2027-03-08": "Ramazan Bayramı arefesi",
  "2027-05-15": "Kurban Bayramı arefesi",
  "2027-10-28": "Cumhuriyet Bayramı arefesi"
};
const ecTatil = t => EC_TATIL[String(t).slice(5)] || EC_TATIL_T[t] || "";
const ecDk = v => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || "").trim());
  return m ? +m[1] * 60 + +m[2] : null;
};
const ecSa = dk => (dk == null ? "—" : (Math.round(dk / 6) / 10).toLocaleString("tr-TR"));
const ecSure = (b, t) => {
  const x = ecDk(b),
    y = ecDk(t);
  if (x == null || y == null) return null;
  return y >= x ? y - x : y + 1440 - x;
};
/* plan süresi: başlangıç = bitiş ise 24 saat (ör. 08:00–08:00 nöbet); gerçekleşen aynı saatlerse ve plan 24 saatse 24 saat */
const ecSureP = (b, t) => {
  const x = ecDk(b),
    y = ecDk(t);
  if (x == null || y == null) return null;
  return y > x ? y - x : y + 1440 - x;
};
const ecGs = (g, p) => {
  if (!g) return null;
  const s = ecSure(g.gb, g.gt);
  return s === 0 && p && ecSureP(p.b, p.t) === 1440 ? 1440 : s;
};
const EC_IDK = new Map();
const ecId = (k, t) => {
  let s = EC_IDK.get(k);
  if (s === undefined) EC_IDK.set(k, (s = String(k).replace(/[^\w-]/g, "_")));
  return s + "_" + t;
};
const ecWd = t => {
  const d = new Date(t + "T12:00");
  return (d.getDay() + 6) % 7;
};
/* kişi rengi: her kişiye sabit, birbirinden ayrık bir renk (eklenme sırasına göre altın açıyla ton);
   ekipUye.renk varsa o kullanılır. CSS'te --k (renk) olarak verilir. */
function kisiRenk(key) {
  const U = S.ekU || new Map(),
    x = U.get(key);
  if (x && x.renk) return x.renk;
  if (!S._renkS || S._renkS.U !== U) {
    /* aynı listede yan yana görünenler (aynı görev grubu, hâlâ ekipte) renk çemberine eşit aralıkla dağılır */
    const bu = gzToday().slice(0, 7),
      gr = new Map();
    [...U.values()]
      .filter(v => v.elle && !(v.son && v.son < bu))
      .sort((a, b) => (a.sira ?? 1e9) - (b.sira ?? 1e9) || String(a.id).localeCompare(String(b.id)))
      .forEach(v => {
        const g = norm(v.unvan);
        gr.set(g, [...(gr.get(g) || []), v.id]);
      });
    const ton = new Map();
    gr.forEach(L => L.forEach((id, i) => ton.set(id, [(i * 360) / L.length + 25, i])));
    S._renkS = { U, ton };
  }
  let [h, i] = S._renkS.ton.get(key) || [];
  if (h == null) {
    i = [...String(key)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 97;
    h = i * 137.508 + 8;
  }
  /* oklch: üzerindeki beyaz yazı okunur; tek/çift sırada açıklık farkı */
  return `oklch(${i % 2 ? 58 : 48}% 0.14 ${Math.round(h % 360)})`;
}
const kisiStil = key => `--k:${kisiRenk(key)}`;
/* hesabın görünen adı: ad soyad; yoksa kullanıcı adından (ad.soyad → Ad Soyad) */
const kulGorAd = u =>
  (u && u.adSoyad) ||
  String((u && u.ad) || "")
    .split(/[._\s]+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toLocaleUpperCase("tr") + w.slice(1))
    .join(" ") ||
  "Kullanıcı";
/* ekip listesi; bir çizimde yüzlerce kez istendiği için veri değişmedikçe saklanır (dönen kişiler salt okunurdur) */
function ecUyeler() {
  const B = [S.ekU, S.ekU ? S.ekU.size : 0, S.giris, S.bag, S.ndVer];
  if (!S._uyeC || S._uyeC.B.some((x, i) => x !== B[i])) S._uyeC = { B, L: ecUyeKur() };
  return S._uyeC.L.slice();
}
function ecUyeKur() {
  const U = S.ekU || new Map(),
    o = [];
  let L = [];
  try {
    L = kulL();
  } catch (_) {}
  const bag = new Set([...U.values()].filter(x => x.elle && x.hesap).map(x => x.hesap));
  L.forEach(u => {
    if (bag.has(u.id)) return;
    const a = U.get("k_" + u.id) || {};
    o.push({
      key: "k_" + u.id,
      kulId: u.id,
      ad: kulGorAd(u),
      unvan: u.unvan || "",
      kul: true,
      gizli: !!a.gizli,
      hafta: a.hafta || {},
      iz: a.iz || null,
      ...(a.pazarYok ? { pazarYok: true } : {}),
      ...(a.ilk ? { ilk: a.ilk } : {}),
      ...(a.son ? { son: a.son } : {})
    });
  });
  [...U.values()]
    .filter(x => x.elle)
    .sort((a, b) => (a.sira ?? 1e9) - (b.sira ?? 1e9) || String(a.ad || "").localeCompare(String(b.ad || ""), "tr"))
    .forEach(x =>
      o.push({
        key: x.id,
        kulId: x.hesap || null,
        ad: x.ad || "Ekip üyesi",
        unvan: x.unvan || "",
        kul: false,
        gizli: !!x.gizli,
        hafta: x.hafta || {},
        iz: x.iz || null,
        ...(x.pazarYok ? { pazarYok: true } : {}),
        ...(x.ilk ? { ilk: x.ilk } : {}),
        ...(x.son ? { son: x.son } : {})
      })
    );
  return o;
}
/* kişi o ay ekipte mi: ekipUye.ilk / .son (YYYY-AA) varsa o aralık dışında çizelgede gösterilmez (geçmiş kayıtlar durur) */
const ecAktif = (u, ay) => !(u.ilk && ay < u.ilk) && !(u.son && ay > u.son);
const ecGun = (k, t) => (S.ekG || new Map()).get(ecId(k, t)) || null;
function ecPlan(u, t) {
  const g = ecGun(u.key, t),
    nb = !!(g && g.nb);
  if (g && (g.pb || g.pt)) return { b: g.pb || "", t: g.pt || "", kay: "gun", nb };
  if (g && g.gb && g.gt && !g.pyok && !g.yz) return { b: g.gb, t: g.gt, kay: "gun", nb };
  if (g && (g.pyok || g.yz)) return null;
  if (ecTatil(t)) return null;
  const h = u.hafta && u.hafta[ecWd(t) + 1];
  return h && h.b && h.t ? { b: h.b, t: h.t, kay: "sablon", nb } : null;
}
function ecOzet(u, ay) {
  const [y, m] = ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate();
  let pl = 0,
    izn = 0,
    nb = 0,
    nbh = 0;
  for (let d = 1; d <= n; d++) {
    const t = `${ay}-${String(d).padStart(2, "0")}`,
      g = ecGun(u.key, t),
      yok = !!(g && EC_YOK.includes(g.tur)),
      p = yok ? null : ecPlan(u, t);
    if (p) {
      pl += ecSureP(p.b, p.t) || 0;
      if (p.nb) {
        nb++;
        if (ecWd(t) >= 5) nbh++;
      }
    }
    if (g && EC_IZN.includes(g.tur)) izn++;
  }
  return { pl, ge: 0, eks: 0, izn, nb, nbh };
}
function ecHucre(u, t, bug) {
  const g = ecGun(u.key, t);
  if (g && EC_YOK.includes(g.tur))
    return {
      c: "tur-" + g.tur,
      x: { i: "İ", r: "R", g: "G", y: "Yİ" }[g.tur],
      ti: EC_TUR[g.tur][0] + (g.not ? " · " + g.not : "")
    };
  const p = ecPlan(u, t);
  if (p) {
    const ps = ecSureP(p.b, p.t);
    return {
      c: "pl" + (p.nb ? " nb" : ""),
      x: p.nb && ps === 1440 ? "N" : ecSa(ps),
      ti: `${p.nb ? "Nöbet" : "Çalışma"} ${p.b}–${p.t} (${ecSa(ps)} sa)${g && g.not ? " · " + g.not : ""}`
    };
  }
  if (g && g.yz)
    return {
      c: "yz",
      x: "Y",
      ti: "Listede yazılı · nöbete gelmez (sayılmaz)" + (g.not && !/gelmez/i.test(g.not) ? " · " + g.not : "")
    };
  return { c: "", x: "", ti: "Boş · tıklayıp ekleyin" };
}
function ecHTML(Y, eo) {
  const bug = gzToday(),
    cy = +bug.slice(0, 4);
  let ay = S.ecAy;
  if (!ay) {
    ay = cy === +Y ? bug.slice(0, 7) : `${Y}-01`;
    S.ecAy = ay;
  }
  const [y, m] = ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate(),
    U = ecUyeler(),
    G = U.filter(u => !u.gizli && ecAktif(u, ay)),
    rw = S.canWrite && !(eo && eo.ro),
    benK = (() => {
      try {
        const b = ndBen();
        return b ? b.key : null;
      } catch (_) {
        return null;
      }
    })();
  const D = [...Array(n)].map((_, i) => {
    const t = `${ay}-${String(i + 1).padStart(2, "0")}`,
      w = ecWd(t);
    return { t, n: i + 1, w, hs: w >= 5, tat: ecTatil(t) || "", bug: t === bug, ge: t < bug };
  });
  const O = G.map(u => ({ u, o: ecOzet(u, ay) })),
    top = {
      pl: O.reduce((a, x) => a + x.o.pl, 0),
      ge: O.reduce((a, x) => a + x.o.ge, 0),
      eks: O.reduce((a, x) => a + x.o.eks, 0),
      nb: O.reduce((a, x) => a + x.o.nb, 0)
    },
    gV = false,
    grV = G.some(u => u.unvan);
  let h = `<section class="card sec ec" id="ekip-cizelge"><div class="sec-h ec-hd"><h3>Ekip çalışma çizelgesi</h3><p>${AYLAR[m - 1]} ${y} · ${G.length} kişi${top.nb ? ` · ${top.nb} nöbet` : ""} · ${ecSa(top.pl)} saat</p></div>`;
  {
    const nbB = G.map(u => ({ u, g: ecGun(u.key, bug) }))
      .filter(x => !(x.g && EC_YOK.includes(x.g.tur)))
      .map(x => ({ ...x, p: ecPlan(x.u, bug) }))
      .filter(x => x.p && x.p.nb);
    if (nbB.length) {
      const ay1 = nbB.every(x => x.p.b === nbB[0].p.b && x.p.t === nbB[0].p.t),
        gr = [...new Set(nbB.map(x => x.u.unvan || ""))];
      h += `<div class="ec-nbb"><b>Bugünün nöbetçileri</b>${ay1 ? `<small class="mono">${esc(nbB[0].p.b)}–${esc(nbB[0].p.t)}</small>` : ""}${gr
        .map(
          g =>
            `<span>${g ? `<i>${esc(g)}</i> ` : ""}${nbB
              .filter(x => (x.u.unvan || "") === g)
              .map(x => esc(x.u.ad) + (ay1 ? "" : ` <small class="mono">${esc(x.p.b)}–${esc(x.p.t)}</small>`))
              .join(", ")}</span>`
        )
        .join("")}</div>`;
    }
  }
  h += `<div class="ec-tb"><div class="ec-ay"><button type="button" class="btn sm" data-act="ecAy" data-d="-1" aria-label="Önceki ay">‹</button><b>${AYLAR[m - 1]} ${y}</b><button type="button" class="btn sm" data-act="ecAy" data-d="1" aria-label="Sonraki ay">›</button>${ay !== bug.slice(0, 7) ? `<button type="button" class="btn sm ghost-b" data-act="ecAy" data-d="0">Bu ay</button>` : ""}</div><span style="flex:1"></span>${(() => {
    const b = ndBen(),
      uye = !!b && !!S._cw,
      Y = uye ? ndSecenek(b.key).length : 0,
      n = ndBekleyen(),
      ro = !!(eo && eo.ro);
    let x = "";
    if (!ro && (rw || n || !uye) && uSekmeler().some(x => x[0] === "talep"))
      x += `<button type="button" class="btn sm" data-act="ndGit">⇄ Değişim talepleri${n ? ` <b class="ec-ek">${n}</b>` : ""}</button>`;
    if (uye)
      x += `<button type="button" class="btn sm${rw ? "" : " pri"}" data-act="ndYeni"${Y ? "" : ` disabled title="${yayinTaslak(ndEk(gzToday(), 92)) ? "Yayınlanmış listede" : "Önümüzdeki 3 ayda"} nöbetiniz yok"`}>⇄ Nöbet değişim talebi</button><button type="button" class="btn sm${S.ntAc ? " on" : ""}" data-act="ntAc" aria-expanded="${!!S.ntAc}" title="Yıllık izin ve boş gün isteyin">İzin / boş gün talebi · ${ntAyBilgi().ad}</button>`;
    return x;
  })()}${rw && S.sample ? `<button type="button" class="btn sm ec-npb${S.ecNp ? " on" : ""}" data-act="ecNpAc" aria-expanded="${!!S.ecNp}">${EC_NP_IC}<span>Nöbet planla</span></button>` : ""}${rw ? `<button type="button" class="btn sm${S.ecUP ? " on" : ""}" data-act="ecUP" aria-expanded="${!!S.ecUP}">Ekip ve haftalık plan</button>` : ""}</div>`;
  if (
    !rw &&
    !(eo && eo.ro) &&
    S._cw &&
    (() => {
      try {
        return kulL().length > 0;
      } catch (_) {
        return false;
      }
    })()
  ) {
    const x = ndSorAd();
    h += `<p class="note ec-ro">${ICO_I}<span>Nöbet listesini nöbet sorumlusu${x ? ` (<b>${esc(x)}</b>)` : ""} hazırlar; siz görüntülersiniz.</span></p>`;
  }
  if (S.ntAc && !(eo && eo.ro) && ndBen()) h += ntPanelHTML();
  if (S.ecUP && rw) h += ecUyePanelHTML(U);
  if (S.ecNp && rw) h += ecNpHTML(G, ay, y, m);
  if (!G.length)
    return (
      h +
      `<div class="empty">Çizelgede kimse yok. ${rw ? "“Ekip ve haftalık plan” ile kullanıcıları seçin ya da ekip üyesi ekleyin." : ""}</div></section>`
    );
  const cell = (u, d) => {
    const x = ecHucre(u, d.t, bug),
      sel = S.ecSel && S.ecSel.k === u.key && S.ecSel.t === d.t;
    return `<td class="ec-c${d.hs ? " hs" : ""}${d.tat ? " tat" : ""}${d.bug ? " bug" : ""}${d.ge ? " ge" : ""}"><button type="button" class="ec-h ${x.c}${sel ? " sel" : ""}" data-act="ecSec" data-k="${esc(u.key)}" data-t="${d.t}" title="${esc(u.ad)} · ${esc(ndTR(d.t))} ${EC_GUN[d.w]} — ${esc(x.ti)}"${rw ? "" : " disabled"}>${x.x}</button></td>`;
  };
  h += `<div class="ec-tw"><table class="ec-t"><thead><tr><th class="ec-u">Ekip</th>${D.map(d => `<th class="${d.hs ? "hs" : ""}${d.tat ? " tat" : ""}${d.bug ? " bug" : ""}"${d.tat ? ` title="${esc(d.tat)}"` : ""}><span>${d.n}</span><small>${EC_GUN[d.w].slice(0, 2)}</small></th>`).join("")}<th class="ec-tp">Nöbet</th><th class="ec-tp">Saat</th>${gV ? '<th class="ec-tp">Gerçek</th>' : ""}</tr></thead>
   <tbody>${O.map(({ u, o }, i) => `${grV && (i === 0 || (O[i - 1].u.unvan || "") !== (u.unvan || "")) ? `<tr class="ec-gr"><th class="ec-u">${esc(u.unvan || "Unvanı girilmemiş")} <small>${O.filter(x => (x.u.unvan || "") === (u.unvan || "")).length}</small></th><td colspan="${D.length + (gV ? 3 : 2)}"></td></tr>` : ""}<tr style="${kisiStil(u.key)}"${u.key === benK ? ' class="ec-ben"' : ""}><th class="ec-u"><b>${esc(u.ad)}</b>${u.key === benK ? '<small class="ec-siz">● siz</small>' : ""}${u.unvan && !grV ? `<small>${esc(u.unvan)}</small>` : ""}</th>${D.map(d => cell(u, d)).join("")}<td class="ec-tp mono"><b>${o.nb || "—"}</b>${o.nbh ? `<small class="mut">${o.nbh} h.sonu</small>` : ""}</td><td class="ec-tp mono">${ecSa(o.pl)}</td>${gV ? `<td class="ec-tp mono">${!u.kul && !o.ge ? '<span class="muted">—</span>' : `<b>${ecSa(o.ge)}</b>${o.pl ? `<small class="${o.ge < o.pl ? "neg" : ""}">${o.ge - o.pl >= 0 ? "+" : "−"}${ecSa(Math.abs(o.ge - o.pl))}</small>` : ""}`}${o.eks ? `<small class="ec-ek">${o.eks} eksik</small>` : ""}</td>` : ""}</tr>`).join("")}</tbody></table></div>
   <p class="ec-lg"><span><i class="ec-h pl"></i>çalışma (saat)</span><span><i class="ec-h pl nb"></i>N nöbet (24 saat)</span><span><i class="ec-h yz"></i>yazılı, gelmez</span><span><i class="ec-h tur-y"></i>Yİ yıllık izin · İ diğer izin · R rapor · G gelmedi</span><span><i class="ec-lt"></i>hafta sonu / resmî tatil</span></p>`;
  /* telefonda: gün gün liste (planı ya da kaydı olan günler) */
  {
    const gn = D.filter(d => d.ge).length;
    if (gn)
      h += `<div class="ec-lsg"><button type="button" class="btn sm" data-act="ecGecG" aria-expanded="${!!S.ecGecG}">${S.ecGecG ? "Geçmiş günleri gizle" : `Geçmiş ${gn} günü göster`}</button></div>`;
  }
  h += `<div class="ec-ls">${
    D.filter(d => (S.ecGecG || !d.ge) && (d.bug || G.some(u => ecPlan(u, d.t) || ecGun(u.key, d.t))))
      .map(
        d =>
          `<div class="ec-ld${d.bug ? " bug" : ""}"><div class="ec-ldh"><b>${d.n} ${AYLAR[m - 1].slice(0, 3)}</b><span>${EC_GUN[d.w]}${d.tat ? " · " + esc(d.tat) : ""}</span></div>${
            G.map(u => {
              const x = ecHucre(u, d.t, bug),
                g = ecGun(u.key, d.t),
                p = ecPlan(u, d.t);
              if (!x.c) return "";
              return `<button type="button" class="ec-li${u.key === benK ? " ben" : ""}" data-act="ecSec" data-k="${esc(u.key)}" data-t="${d.t}"${rw ? "" : " disabled"}><span class="ec-ln">${esc(u.ad)}${u.key === benK ? ' <small class="ec-siz">● siz</small>' : ""}</span><span class="ec-lv">${g && EC_YOK.includes(g.tur) ? `<i class="ec-h tur-${g.tur}">${x.x}</i> ${EC_TUR[g.tur][0]}` : p ? `<i class="ec-h ${x.c}">${x.x}</i> ${p.nb && ecSureP(p.b, p.t) === 1440 ? "24 saat nöbet" : `${p.nb ? "nöbet" : "çalışma"} ${esc(p.b)}–${esc(p.t)}`}` : g && g.yz ? '<i class="ec-h yz">Y</i> yazılı, gelmez' : '<span class="muted">boş</span>'}</span></button>`;
            }).join("") || '<p class="muted ec-lbos">Plan yok</p>'
          }</div>`
      )
      .join("") || '<p class="muted" style="margin:0">Bu ay plan ya da kayıt yok.</p>'
  }</div>`;
  if (S.ecSel && rw) h += ecFormHTML(G);
  return h + `</section>`;
}
const ecFormImza = f => [f.pb, f.pt, !!f.nb, !!f.yz, f.tur || "c"].join("|");
function ecFormHTML(G) {
  const { k, t } = S.ecSel,
    u = G.find(x => x.key === k);
  if (!u) return "";
  const f = S.ecF || {},
    ps = ecSureP(f.pb, f.pt),
    /* uyarı, gösterildiği hâl için geçerlidir: form değişince (ör. nöbet yerine izin) kalkar */
    ist = f.ist && f.istI === ecFormImza(f) ? f.ist : [],
    g = ecGun(k, t);
  return `<div class="ec-f" id="ec-f"><div class="ec-fh"><b>${esc(u.ad)}</b><span class="muted">${esc(ndTR(t))} ${EC_GUN[ecWd(t)]}${ecTatil(t) ? " · " + esc(ecTatil(t)) : EC_AREFE[t] ? " · " + esc(EC_AREFE[t]) : ""}</span><span style="flex:1"></span><button type="button" class="ec-x" data-act="ecKapat" aria-label="Kapat">×</button></div>
   <div class="ec-fr"><div class="ec-fg"><span>Çalışma saati</span><div class="ec-ti"><input class="in mono" type="time" data-ecf="pb" value="${esc(f.pb || "")}" aria-label="Başlangıç"><i>–</i><input class="in mono" type="time" data-ecf="pt" value="${esc(f.pt || "")}" aria-label="Bitiş"></div><small class="muted">${ps != null ? ecSa(ps) + " sa" : "boş bırakılırsa o gün çalışma yok"}${f._sab ? " · haftalık plandan" : ""}</small><div class="ec-qb"><button type="button" class="chip${f.nb ? " on" : ""}" data-act="ecNbT" aria-pressed="${!!f.nb}">Nöbet</button><button type="button" class="chip${f.yz ? " on" : ""}" data-act="ecYzT" aria-pressed="${!!f.yz}" title="Listede yazılı ama nöbete gelmez; saate ve nöbet sayısına katılmaz">Yazılı, gelmez</button><button type="button" class="chip hz" data-act="ecHazir" data-b="08:00" data-t="08:00" data-nb="1" title="Saatleri 08:00–08:00 yapar ve nöbet olarak işaretler">+ 24 saat nöbet</button></div></div></div>
   <div class="ec-fg"><span>Durum</span><div class="og-seg" role="group" aria-label="Durum">${Object.entries(EC_TUR)
     .map(
       ([v, [l]]) =>
         `<button type="button" class="${(f.tur || "c") === v ? "on" : ""}" data-act="ecTur" data-v="${v}" aria-pressed="${(f.tur || "c") === v}">${l}</button>`
     )
     .join("")}</div></div>
   <label class="fld" style="margin:0"><span>Not</span><input class="in" data-ecf="not" value="${esc(f.not || "")}" placeholder="ör. saha ziyareti, eğitim, nöbet değişimi"></label>
   ${ist.length ? ylIstHTML(ist, f.ger) : ""}<div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="ecKaydet"${ist.length ? (ylYonetici() ? ` data-ylbekle${ylGerOk(f.ger) ? "" : " disabled"}` : " disabled") : ""}>${ist.length ? "İstisnayı onayla ve kaydet" : "Kaydet"}</button><button type="button" class="btn" data-act="ecKapat">Vazgeç</button>${g && g.nb && f.nb && !EC_YOK.includes(g.tur) && ylGrupMu(u) && t > gzToday() ? `<button type="button" class="btn" data-act="ydAc" data-t="${t}" data-k="${esc(k)}">⇄ Yer değiştir</button>` : ""}<span style="flex:1"></span>${ecGun(k, t) ? `<button type="button" class="btn sm dng${S.arm === "ec:" + k + t ? " arm" : ""}" data-act="ecSil">${S.arm === "ec:" + k + t ? "Silinsin mi?" : "Günü temizle"}</button>` : ""}</div></div>`;
}
function ecUyePanelHTML(U) {
  const f = S.ecYeni || {},
    KL = (() => {
      try {
        return kulL();
      } catch (_) {
        return [];
      }
    })(),
    sorL = (S.ekA && S.ekA.sorumlu) || [];
  return `<div class="ec-up"><p class="muted" style="margin:0;font-size:12.5px">Haftalık planı bir kez girin; ayın planlanan saatleri buradan dolar. Tek bir günü değiştirmek için çizelgede o güne tıklayın. Ekibe yeni katılan ya da ayrılan kişinin ilk/son ayını girin: nöbet sayısı buna göre hesaplanır.</p>
   ${KL.length ? `<div class="ec-fg nd-sor"><span>Nöbet sorumlusu · son onay ve liste</span><b>${esc(ndOnayAd() || "—")}</b><small class="muted">${ndAdm() ? "Değiştirmek için aşağıdaki Nöbet değişim talepleri bölümünde “Nöbet sorumlusunu seç”." : "Nöbet sorumlusunu yönetici seçer."}</small></div>` : ""}
   <div class="ec-ut"><table><thead><tr><th>Kişi</th><th>Çizelgede</th><th title="Boşsa hep ekipte. Liste kişiyi yalnız bu aylar arasında planlar">Ekipte olduğu aylar</th>${EC_GUN.map(g => `<th>${g}</th>`).join("")}<th></th></tr></thead><tbody>${U.map(
     u =>
       `<tr class="${u.gizli ? "gz" : ""}"><th><b>${esc(u.ad)}</b>${u.kul ? `<small>${esc(u.unvan || "kullanıcı")}</small>` : `<input class="in ec-unv" data-ecun="${esc(u.key)}" value="${esc(u.unvan || "")}" placeholder="unvan" aria-label="${esc(u.ad)} unvanı" list="kul-unv">${KL.length ? `<select class="in ec-unv" data-echs="${esc(u.key)}" aria-label="${esc(u.ad)} kullanıcı hesabı" title="Bağlanan hesapla giriş yapan kişi kendi nöbetlerini ve değişim taleplerini görür"><option value="">hesap bağlı değil</option>${KL.map(k => `<option value="${esc(k.id)}"${u.kulId === k.id ? " selected" : ""}>hesap: ${esc(k.ad)}</option>`).join("")}</select>` : ""}`}</th><td><input type="checkbox" data-ecg="${esc(u.key)}"${u.gizli ? "" : " checked"} aria-label="${esc(u.ad)} çizelgede görünsün"></td><td class="ec-ea">${[
         ["ilk", "ilk ay"],
         ["son", "son ay"]
       ]
         .map(([a, l]) => `<label><small>${l}</small><input class="in" type="month" data-ecay="${esc(u.key)}|${a}" value="${esc(u[a] || "")}" aria-label="${esc(u.ad)} ekipteki ${l}ı"></label>`)
         .join("")}</td>${EC_GUN.map(
         (g, i) => {
           const x = (u.hafta || {})[i + 1] || {};
           return `<td class="ec-sb"><input class="in mono" type="time" data-ecs="${esc(u.key)}|${i + 1}|b" value="${esc(x.b || "")}" aria-label="${esc(u.ad)} ${g} başlangıç"><input class="in mono" type="time" data-ecs="${esc(u.key)}|${i + 1}|t" value="${esc(x.t || "")}" aria-label="${esc(u.ad)} ${g} bitiş"></td>`;
         }
       ).join(
         ""
       )}<td>${u.kul ? "" : `<button type="button" class="btn sm dng${S.arm === "ecu:" + u.key ? " arm" : ""}" data-act="ecUyeSil" data-k="${esc(u.key)}">${S.arm === "ecu:" + u.key ? "Silinsin mi?" : "Sil"}</button>`}</td></tr>`
   ).join("")}</tbody></table></div>
   <div class="ec-yeni"><label class="fld" style="margin:0"><span>Ekip üyesi ekle (sistemi kullanmayan)</span><input class="in" data-ecy="ad" value="${esc(f.ad || "")}" placeholder="Ad soyad"></label><label class="fld" style="margin:0;max-width:240px"><span>Unvan</span><input class="in" data-ecy="unvan" value="${esc(f.unvan || "")}" placeholder="ör. Fizyoterapist" list="kul-unv"></label>${kulUnvDL()}<button type="button" class="btn" data-act="ecUyeEkle">Ekle</button></div></div>`;
}
/* u'nun t gününe d kaydı yazılırsa yeni oluşan gün aşırı aşımları (motordaki ga ve gecis kurallarıyla aynı) */
function ecIstisna(u, t, d) {
  const id = ecId(u.key, t),
    eski = S.ekG.get(id),
    /* nöbet günü iki gün sonraki ayın geçiş kuralını da etkileyebilir */
    AY = [...new Set([t.slice(0, 7), ndEk(t, 2).slice(0, 7)])],
    olc = () => AY.map(ay => [ndGa(u, ay, null), ecGaGecis(ndGaL(u, ay, null))]),
    once = olc();
  /* geçici olarak yazılıp ölçülür; ndVer: saklanan hesaplar yenilensin */
  S.ekG.set(id, { id, ...d });
  S.ndVer = (S.ndVer || 0) + 1;
  const sonra = olc();
  eski ? S.ekG.set(id, eski) : S.ekG.delete(id);
  S.ndVer++;
  return AY.flatMap((ay, i) => {
    const L = gaSinir(u.key, ay),
      [n, g] = sonra[i];
    return [
      ...(n > L && n > once[i][0] ? [{ tip: "ga", key: u.key, ay, sayi: n, t }] : []),
      ...(g && !once[i][1] && L <= 2 ? [{ tip: "gecis", key: u.key, ay, sayi: 3, t: ecT(ay, g[2]) }] : [])
    ];
  });
}
function ecUyeKaydet(key, data) {
  S.ekU = S.ekU || new Map();
  const var_ = S.ekU.has(key);
  S.ekU.set(key, { ...(S.ekU.get(key) || {}), ...data, id: key });
  /* var olan kayıtta yalnız değişen alanlar yazılır: kişinin bu arada değiştirdiği pazar tercihi eski kopyayla ezilmesin */
  enqueue("ekipUye/" + key, () => (var_ ? S.db.doc("ekipUye/" + key).update(data) : S.db.doc("ekipUye/" + key).set(data)));
}
Object.assign(GIRACT, {
  ecAy(b) {
    const d = +b.dataset.d;
    if (!d) {
      S.ecAy = gzToday().slice(0, 7);
    } else {
      let [y, m] = (S.ecAy || gzToday().slice(0, 7)).split("-").map(Number);
      m += d;
      if (m < 1) {
        m = 12;
        y--;
      }
      if (m > 12) {
        m = 1;
        y++;
      }
      S.ecAy = `${y}-${String(m).padStart(2, "0")}`;
    }
    S.ecSel = null;
    S.ecF = null;
    render();
  },
  ecUP() {
    S.ecUP = !S.ecUP;
    render();
  },
  ecSec(b) {
    if (!S.canWrite) return;
    const k = b.dataset.k,
      t = b.dataset.t,
      u = ecUyeler().find(x => x.key === k);
    if (!u) return;
    const g = ecGun(k, t),
      p = ecPlan(u, t);
    S.ecSel = { k, t };
    S.ecF = {
      pb: p ? p.b : "",
      pt: p ? p.t : "",
      _sab: !!(p && p.kay === "sablon"),
      gb: (g && g.gb) || "",
      gt: (g && g.gt) || "",
      tur: (g && g.tur) || "c",
      not: (g && g.not) || "",
      nb: !!(p && p.nb),
      yz: !!(g && g.yz && !(g.pb || g.pt))
    };
    S.arm = null;
    render();
    requestAnimationFrame(() =>
      document.getElementById("ec-f")?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    );
  },
  ecKapat() {
    S.ecSel = null;
    S.ecF = null;
    render();
  },
  ecTur(b) {
    if (!S.ecF) return;
    S.ecF.tur = b.dataset.v;
    if (b.dataset.v !== "c") {
      S.ecF.gb = "";
      S.ecF.gt = "";
    }
    render();
  },
  ecHazir(b) {
    const f = S.ecF;
    if (!f) return;
    f.pb = b.dataset.b;
    f.pt = b.dataset.t;
    f.nb = b.dataset.nb === "1";
    f.yz = false;
    f._sab = false;
    f.tur = "c";
    render();
  },
  ecPlanaGore() {
    const f = S.ecF;
    if (!f) return;
    f.gb = f.pb;
    f.gt = f.pt;
    f.tur = "c";
    render();
  },
  ecSimdi(b) {
    const f = S.ecF;
    if (!f) return;
    const d = new Date();
    f[b.dataset.k] = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    f.tur = "c";
    render();
  },
  ecKaydet() {
    const sel = S.ecSel,
      f = S.ecF;
    if (!sel || !f || !ecYazar() || !ylDogru(sel.t)) return;
    const u = ecUyeler().find(x => x.key === sel.k);
    if (!u) return;
    const id = ecId(sel.k, sel.t),
      d = { uye: sel.k, tarih: sel.t },
      tr = v => String(v || "").trim();
    const sab = u.hafta && u.hafta[ecWd(sel.t) + 1] && !ecTatil(sel.t) ? u.hafta[ecWd(sel.t) + 1] : null;
    if (tr(f.pb) || tr(f.pt)) {
      if (!(sab && sab.b === tr(f.pb) && sab.t === tr(f.pt))) {
        d.pb = tr(f.pb);
        d.pt = tr(f.pt);
      }
    } else if (sab) d.pyok = true;
    if (f.yz) {
      delete d.pb;
      delete d.pt;
      if (sab) d.pyok = true;
      d.yz = true;
    } else if (f.nb && !d.pyok && (d.pb || d.pt || sab)) {
      d.nb = true;
      /* el: elle yerleştirildi, otomatik düzenleme oynatmaz. Var olan nöbetin yalnız notu/saati değiştiyse kilitlenmez */
      const g0 = ecGun(sel.k, sel.t);
      if (!(g0 && g0.nb) || g0.el) d.el = true;
    }
    if (f.tur && f.tur !== "c") d.tur = f.tur;
    {
      /* yalnız not değişince işaretler kalır: acil değişimle alınmış nöbet, talepten doğmuş izin */
      const g0 = ecGun(sel.k, sel.t);
      if (d.nb && g0 && g0.nb && g0.acl) d.acl = true;
      if (d.tur === "y" && g0 && g0.tur === "y" && g0.tl) d.tl = true;
    }
    /* izin kayıtlarını (bakiye için) bütün personel okur: taslak güne girilen izin, o günkü nöbeti ele vermesin */
    if (EC_IZN.includes(d.tur) && yayinTaslak(sel.t)) for (const k of ["nb", "pb", "pt", "el", "yz"]) delete d[k];
    if (tr(f.not)) d.not = tr(f.not);
    S.ekG = S.ekG || new Map();
    const bos = !d.pb && !d.pt && !d.pyok && !d.gb && !d.gt && !d.tur && !d.not && !d.nb && !d.yz,
      ist = d.nb ? ecIstisna(u, sel.t, d) : [];
    /* gün aşırı sınırını aşan nöbeti yalnız yönetici, gerekçesini yazarak kaydeder */
    if (ist.length && !(f.ist && f.istI === ecFormImza(f) && JSON.stringify(f.ist) === JSON.stringify(ist) && ylYonetici() && ylGerOk(f.ger))) {
      f.ist = ist;
      f.istI = ecFormImza(f);
      render();
      toast(ylYonetici() ? "Gün aşırı sınırı aşılıyor: gerekçeyi yazıp yeniden kaydedin." : "Kaydedilmedi: gün aşırı sınırını yalnız yönetici esnetebilir.");
      return;
    }
    if (ist.length) {
      const [yol, v] = ylIstisnaBelge(ist, f.ger);
      enqueue(yol, () => S.db.doc(yol).set(v));
    }
    if (bos) {
      if (S.ekG.has(id)) {
        S.ekG.delete(id);
        enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).delete());
      }
    } else {
      S.ekG.set(id, { id, ...d });
      enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).set(d));
    }
    S.ecSel = null;
    S.ecF = null;
    render();
    toast("Çizelge kaydedildi.");
  },
  ecSil() {
    const sel = S.ecSel;
    if (!sel || !ecYazar() || !ylDogru(sel.t)) return;
    const key = "ec:" + sel.k + sel.t;
    if (S.arm !== key) {
      S.arm = key;
      render();
      return;
    }
    S.arm = null;
    const id = ecId(sel.k, sel.t);
    if (S.ekG) S.ekG.delete(id);
    enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).delete());
    S.ecSel = null;
    S.ecF = null;
    render();
    toast("Günün kaydı silindi; haftalık plan geçerli.");
  },
  ecBugun(b) {
    if (!S.canWrite) return;
    const c = (() => {
      try {
        return kulCur();
      } catch (_) {
        return null;
      }
    })();
    if (!c) return;
    const me = ecUyeler().find(u => u.kulId === c.id),
      key = me ? me.key : "k_" + c.id,
      t = gzToday(),
      id = ecId(key, t),
      d = new Date(),
      hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    S.ekG = S.ekG || new Map();
    const o = { ...(S.ekG.get(id) || { uye: key, tarih: t }), [b.dataset.k]: hm };
    delete o.tur;
    S.ekG.set(id, { ...o, id });
    const { id: _i, ...data } = o;
    enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).set(data));
    render();
    toast(b.dataset.k === "gb" ? `Giriş ${hm} olarak kaydedildi.` : `Çıkış ${hm} olarak kaydedildi.`);
  },
  ecUyeEkle() {
    if (!ecYazar()) return;
    const f = S.ecYeni || {},
      ad = String(f.ad || "").trim();
    if (!ad) {
      toast("Ekip üyesinin adını yazın.");
      return;
    }
    const ref = S.db.collection("ekipUye").doc(),
      /* ilk: yeni gelenin nöbet payı katıldığı aydan başlar (yılın geçen ayları borç yazılmaz) */
      data = { elle: true, ad, unvan: String(f.unvan || "").trim(), hafta: {}, ilk: gzToday().slice(0, 7) };
    S.ekU = S.ekU || new Map();
    S.ekU.set(ref.id, { id: ref.id, ...data });
    enqueue("ekipUye/" + ref.id, () => ref.set(data));
    S.ecYeni = {};
    render();
    toast(`${ad} ekibe eklendi.`);
  },
  ecUyeSil(b) {
    if (!ecYazar()) return;
    const k = b.dataset.k;
    if (S.arm !== "ecu:" + k) {
      S.arm = "ecu:" + k;
      render();
      return;
    }
    S.arm = null;
    if (S.ekU) S.ekU.delete(k);
    enqueue("ekipUye/" + k, () => S.db.doc("ekipUye/" + k).delete());
    render();
    toast("Ekip üyesi çizelgeden silindi; girilmiş günleri kayıtta kalır.");
  }
});
