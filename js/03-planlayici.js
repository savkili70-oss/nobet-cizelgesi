/* Nöbet Çizelgesi · 03-planlayici.js
   Nöbet planlayıcı: yapay zekâ ile aylık plan önerisi, hakkaniyet ve kurallara göre ayıklama.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---- Nöbet planlayıcı (Claude ile, hakkaniyetle) ve yıllık izin bakiyeleri ---- */
const EC_NP_ORN = [
  ["Her gün 24 saat nöbet", "Her gün 08:00–08:00 arası 24 saatlik nöbet tutulsun."],
  [
    "Geçen ayın düzenini koru",
    "Geçen ayki düzeni koru: her gün kaç kişinin ve hangi gruptan nöbette olduğu aynı kalsın."
  ],
  ["Nöbet ertesi dinlenme", "24 saat nöbet tutan kişi ertesi gün görev almasın."],
  ["Pazar ikinci kişi yazılı", "Pazar günleri ikinci kişi listede yazılı olsun ama nöbete gelmesin (Y, sayılmaz)."]
];
const EC_NP_IC =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>';
const ecT = (ay, d) => {
  if (d >= 1 && d <= 28) return `${ay}-${d < 10 ? "0" : ""}${d}`;
  const [y, m] = ay.split("-").map(Number),
    x = new Date(y, m - 1, d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
function ecAralik(L) {
  const o = [];
  let s = null,
    p = null;
  L.forEach(d => {
    if (s == null) {
      s = p = d;
      return;
    }
    if (d === p + 1) {
      p = d;
      return;
    }
    o.push(s === p ? `${s}` : `${s}–${p}`);
    s = p = d;
  });
  if (s != null) o.push(s === p ? `${s}` : `${s}–${p}`);
  return o.join(", ");
}
const ecGeceMi = (b, t) => {
  const x = ecDk(b),
    y = ecDk(t);
  return x != null && y != null && (y <= x || x >= 1200);
};
const ecYuk0 = () => ({ gun: 0, dk: 0, nb: 0, hs: 0, tat: 0, gece: 0 });
function ecYukEkle(o, t, p) {
  if (!p || !p.b) return;
  o.gun++;
  o.dk += ecSureP(p.b, p.t) || 0;
  if (p.nb) o.nb++;
  if (ecWd(t) >= 5) o.hs++;
  if (ecTatil(t)) o.tat++;
  if (ecGeceMi(p.b, p.t)) o.gece++;
}
function ecAylar(ay, n) {
  const [y, m] = ay.split("-").map(Number),
    o = [];
  for (let i = n; i >= 1; i--) {
    const d = new Date(y, m - 1 - i, 1);
    o.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return o;
}
/* geçmiş yük: önceki n ay + planlanan ayın başlangıçtan önceki günleri; izin/rapor/gelmedi ve "yazılı, gelmez" günler sayılmaz */
function ecGecmis(u, ay, n, bas) {
  const o = ecYuk0(),
    T = [];
  ecAylar(ay, n).forEach(a => {
    const [y, m] = a.split("-").map(Number),
      k = new Date(y, m, 0).getDate();
    for (let d = 1; d <= k; d++) T.push(`${a}-${String(d).padStart(2, "0")}`);
  });
  for (let d = 1; d < bas; d++) T.push(ecT(ay, d));
  T.forEach(t => {
    const g = ecGun(u.key, t);
    if (g && EC_YOK.includes(g.tur)) return;
    ecYukEkle(o, t, ecPlan(u, t));
  });
  return o;
}
/* görünenler önce: kodlar tablo sırasıyla K1, K2… */
function ecTum() {
  const U = ecUyeler();
  return [...U.filter(u => !u.gizli), ...U.filter(u => u.gizli)].map((u, i) => ({ u, ad: u.ad, kod: "K" + (i + 1) }));
}
/* talepteki isimleri koda çevirir: tam ad, sonra tek olan ad ve soyadlar */
function ecKodla(txt, tum) {
  const low = s => {
      let o = "";
      for (let i = 0; i < s.length; i++) {
        const l = s[i].toLocaleLowerCase("tr");
        o += l.length === 1 ? l : s[i];
      }
      return o;
    },
    P = [];
  tum.forEach(x => {
    const a = low(String(x.ad || ""))
      .trim()
      .replace(/\s+/g, " ");
    if (a.length >= 3) P.push([a, x.kod, !a.includes(" ")]);
  });
  for (const i of [0, 1]) {
    const M = new Map();
    tum.forEach(x => {
      const p = low(String(x.ad || ""))
          .trim()
          .split(/\s+/),
        k = i === 0 ? p[0] : p.length > 1 ? p[p.length - 1] : "";
      if (k && k.length >= 3) M.set(k, [...(M.get(k) || []), x.kod]);
    });
    M.forEach((v, k) => {
      if (v.length === 1 && !P.some(q => q[0] === k)) P.push([k, v[0], true]);
    });
  }
  P.sort((a, b) => b[0].length - a[0].length);
  let s = String(txt || ""),
    lw = low(s);
  for (const [p, k, tek] of P) {
    const re = new RegExp(
      "(?<![\\p{L}\\p{N}])" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+") + "(?![\\p{L}\\p{N}])",
      "gu"
    );
    let out = "",
      ol = "",
      i = 0,
      m;
    while ((m = re.exec(lw))) {
      if (tek) {
        const c0 = s[m.index];
        if (c0 === c0.toLocaleLowerCase("tr")) continue;
      }
      out += s.slice(i, m.index) + k;
      ol += lw.slice(i, m.index) + k.toLowerCase();
      i = m.index + m[0].length;
      if (!m[0].length) re.lastIndex++;
    }
    out += s.slice(i);
    ol += lw.slice(i);
    s = out;
    lw = ol;
  }
  return s;
}
const ecKodCoz = (s, tum) =>
  String(s || "").replace(/\bK(\d{1,3})\b/g, (m, n) => {
    const x = tum[+n - 1];
    return x ? x.ad : m;
  });
function ecNpCtx() {
  const N = S.ecNp || {},
    bug = gzToday(),
    cur = bug.slice(0, 7),
    ay = S.ecAy || cur,
    [y, m] = ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate();
  if (ay < cur) return { err: "Geçmiş bir ay planlanamaz; ‹ › ile bu aya ya da ileri bir aya geçin." };
  const bas = ay === cur ? +bug.slice(8) : 1,
    tum = ecTum(),
    gec = N.gec || 6,
    K = N.kim || {},
    G = tum.filter(x => !x.u.gizli && K[x.u.key] !== false);
  if (!G.length) return { err: "Nöbete katılacak en az bir kişi seçin." };
  G.forEach(x => (x.gec = ecGecmis(x.u, ay, gec, bas)));
  const TL = N.tlp
    ? ntAyL(ay)
        .map(r => {
          const x = G.find(z => z.u.key === r.uye);
          return x
            ? {
                x,
                gunler: [...new Set((r.gunler || []).map(t => +String(t).slice(8)))]
                  .filter(d => d >= bas && d <= n)
                  .sort((a, b) => a - b),
                not: N.tlpNot
                  ? String(r.not || "")
                      .trim()
                      .slice(0, 200)
                  : "",
                k: ntKarsilama(r.uye, ay, 3)
              }
            : null;
        })
        .filter(o => o && (o.gunler.length || o.not))
    : [];
  return { ay, y, m, n, bas, tum, G, gec, TL };
}
function ecGunOzet(G, t) {
  return G.map(x => {
    const g = ecGun(x.u.key, t);
    if (g && EC_YOK.includes(g.tur)) return EC_IZN.includes(g.tur) ? `${x.kod} İ` : "";
    if (g && g.yz && !(g.pb || g.pt)) return `${x.kod} Y`;
    const p = ecPlan(x.u, t);
    return p ? `${x.kod} ${p.b}-${p.t}${p.nb ? "N" : ""}` : "";
  })
    .filter(Boolean)
    .join(", ");
}
function ecNpPrompt(c) {
  const AYK = `${AYLAR[c.m - 1]} ${c.y}`,
    G = c.G;
  const gun = [];
  for (let d = c.bas; d <= c.n; d++) {
    const t = ecT(c.ay, d),
      tt = ecTatil(t);
    gun.push(
      `${d} ${EC_GUN[ecWd(t)]}${tt ? ` (RESMÎ TATİL: ${tt})` : EC_AREFE[t] ? " (arefe, 13.00'ten sonra tatil)" : ""}`
    );
  }
  const ekip = G.map(x => {
    const h = x.u.hafta || {},
      s = EC_GUN.map((g, i) => {
        const q = h[i + 1];
        return q && q.b && q.t ? `${g} ${q.b}-${q.t}` : "";
      })
        .filter(Boolean)
        .join(", ");
    return `${x.kod} · ${x.u.unvan || "unvan belirtilmemiş"} · olağan haftalık plan: ${s || "yok (yalnız çizelgeyle çalışır)"}`;
  }).join("\n");
  const izin =
    G.map(x => {
      const L = [];
      for (let d = c.bas; d <= c.n; d++) {
        const g = ecGun(x.u.key, ecT(c.ay, d));
        if (g && EC_IZN.includes(g.tur)) L.push(d);
      }
      return L.length ? `${x.kod}: ${ecAralik(L)}` : "";
    })
      .filter(Boolean)
      .join("\n") || "yok";
  const elle =
    G.map(x => {
      const L = [];
      for (let d = c.bas; d <= c.n; d++) {
        const g = ecGun(x.u.key, ecT(c.ay, d));
        if (!g || EC_YOK.includes(g.tur)) continue;
        if (g.pb || g.pt) L.push(`${d}: ${g.pb}-${g.pt}${g.nb ? "N" : ""}`);
        else if (g.yz) L.push(`${d}: Y`);
      }
      return L.length ? `${x.kod} → ${L.join("; ")}` : "";
    })
      .filter(Boolean)
      .join("\n") || "yok";
  const son = [];
  for (let k = 31; k >= 1; k--) {
    const t = ecT(c.ay, c.bas - k);
    son.push(
      `${t.slice(8)}.${t.slice(5, 7)} ${EC_GUN[ecWd(t)]}${ecTatil(t) ? " (tatil)" : ""}: ${ecGunOzet(G, t) || "—"}`
    );
  }
  const gec = G.map(x => {
    const o = x.gec;
    return `${x.kod}: nöbet ${o.nb}, hafta sonu ${o.hs} gün, resmî tatil ${o.tat} gün, gece ${o.gece}, toplam ${ecSa(o.dk)} saat`;
  }).join("\n");
  const ornek = JSON.stringify({
    plan: {
      [G[0].kod]: {
        [String(c.bas)]: "08:00-08:00N",
        [String(Math.min(c.bas + 2, c.n))]: "08:00-17:00",
        [String(Math.min(c.bas + 4, c.n))]: "Y"
      }
    },
    ozet: "Dağıtımı ve hakkaniyeti 2-4 cümleyle açıkla.",
    uyarilar: ["Karşılanamayan bir istek varsa buraya yaz."]
  });
  return `Sen bir işyeri sağlık biriminin nöbet ve çalışma çizelgesi planlayıcısısın. ${AYK} için ${c.bas > 1 ? `${c.bas}. günden ay sonuna kadar` : "ayın tamamı için"} ekip çizelgesini hazırla.

PLANLANACAK GÜNLER (gün no · gün adı):
${gun.join("; ")}

EKİP (kod · unvan · olağan haftalık plan):
${ekip}

KAYITLI İZİN / RAPOR GÜNLERİ (bu günlerde görev verme):
${izin}

ÖNCEDEN ELLE GİRİLMİŞ GÜNLER (talep aksini söylemedikçe aynen koru):
${elle}

SON 31 GÜNÜN ÇİZELGESİ (düzeni örnek al; N = nöbet, Y = yazılı ama gelmez, İ = izin/rapor):
${son.join("\n")}

GEÇMİŞ YÜK (hakkaniyet için; son ${c.gec} ay${c.bas > 1 ? " ve bu ayın geçen günleri" : ""}):
${gec}

KULLANICININ TALEBİ:
"""
${c.talep}
"""
${ntPrompt(c)}
KURALLAR:
1. Bir kişiye bir günde en fazla bir görev ver. Biçim "SS:DD-SS:DD" (24 saat). Bitiş başlangıçtan küçük ya da eşitse ertesi güne sarkar; "08:00-08:00" 24 saattir.
2. Nöbet sayılan görevin sonuna N ekle ("08:00-08:00N"); olağan mesaiye ekleme.
3. "Y": kişi o gün listede yazılı ama nöbete gelmez ve sayılmaz. Yalnız talep ya da son 31 günün düzeni gerektiriyorsa kullan.
4. Talep aksini söylemedikçe kişilerin olağan haftalık planını mesai olarak koru; resmî tatillerde olağan plan uygulanmaz.
5. İzin/rapor günlerine görev verme.
6. Talep aksini söylemedikçe iki görev arasında en az 11 saat dinlenme bırak ve aynı kişiye art arda iki gün nöbet verme.
7. Talep aksini söylemedikçe son 31 günün düzenini (her gün kaç kişinin ve hangi kişi gruplarından nöbette olduğu) koru.
8. Hakkaniyet: nöbet, hafta sonu, resmî tatil ve gece görevlerini dağıtırken geçmiş yükü hesaba kat; geçmişte daha çok yük almış kişiye bu ay daha az ver. Hedef, geçmiş + bu ay toplamlarının aynı gruptaki kişiler arasında olabildiğince eşit olması.
9. Karşılanamayan ya da çelişen bir istek olursa en yakın çözümü uygula ve uyarilar'a yaz.
10. Bir kişiye aynı ay içinde en fazla 2 kez gün aşırı (arada tek boş günle) nöbet ver; 3. kez gün aşırıya izin verme. Üç nöbetlik gün aşırı zinciri (ör. 3–5–7) 2 kez sayılır. Ay geçişindeki gün aşırı (önceki ayın son günlerinden bu ayın 1. ya da 2. gününe; SON 31 GÜN bloğuna bak) bu 2 hakka SAYILMAZ; ama o kişinin bu aydaki bir sonraki nöbeti gün aşırı OLAMAZ (ör. önceki ayın 31'inde ve bu ayın 2'sinde nöbetliyse 4'ünde nöbet verme).
11. Yalnızca şu kodları kullan: ${G.map(x => x.kod).join(", ")}. İsim yazma.${
    c.TL && c.TL.length
      ? `
12. PERSONEL BOŞ GÜN TALEPLERİ'ndeki günlerde o kişiye görev verme; talepleri mümkün olduğunca karşıla ve yükü yine hakkaniyetle dağıt. Aynı güne düşen talepler nöbet düzenini ya da 6., 8. ve 10. kuralları bozmadan birlikte karşılanamıyorsa TALEP ÖNCELİĞİ sırasına uy: önceki talebi karşılanmamış kişinin talebi önce karşılanır, önceki talebi karşılanmış olanınki ertelenir. Bir talebi karşılamak için kuralları çiğneme. Karşılanamayan her talebi uyarilar'a "kod: gün" biçiminde yaz.`
      : ""
  }

YANIT: Yalnızca geçerli JSON ver, başka metin yazma:
${ornek}
"plan" içinde her kişi için yalnızca görevi olan günleri gün numarasıyla yaz; yazılmayan gün boş (görev yok) sayılır. Olağan haftalık plandan gelen mesai günlerini de yaz.`;
}
/* Claude'un yanıtı: geçersiz, izin gününe düşen ve dinlenmesi kısa görevler ayıklanır ya da uyarılır */
function ecNpIsle(r, c) {
  const P =
    r && typeof r === "object" && r.plan && typeof r.plan === "object" && !Array.isArray(r.plan) ? r.plan : null;
  if (!P) throw { code: "invalid_json" };
  const byK = new Map(c.G.map(x => [x.kod, x])),
    T = {},
    uy = [],
    AYK = AYLAR[c.m - 1];
  c.G.forEach(x => (T[x.u.key] = {}));
  for (const [k0, gl] of Object.entries(P)) {
    const kk = String(k0).trim().toUpperCase(),
      x = byK.get(kk);
    if (!x) {
      uy.push(
        c.tum.some(z => z.kod === kk)
          ? `${ecKodCoz(kk, c.tum)} seçili değildi; görevleri yok sayıldı.`
          : `Tanınmayan kod (${String(k0).slice(0, 12)}) yok sayıldı.`
      );
      continue;
    }
    if (!gl || typeof gl !== "object") continue;
    for (const [g0, v0] of Object.entries(gl)) {
      const d = parseInt(g0, 10);
      if (!(d >= c.bas && d <= c.n)) continue;
      const t = ecT(c.ay, d),
        g = ecGun(x.u.key, t),
        v = String(v0 ?? "").trim();
      if (g && EC_IZN.includes(g.tur)) {
        uy.push(`${x.ad} ${d} ${AYK}: izinli/raporlu olduğu için görev yazılmadı.`);
        continue;
      }
      if (/^Y$/i.test(v)) {
        T[x.u.key][d] = { yz: true };
        continue;
      }
      const mm = v.match(/^(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})\s*(N)?$/i);
      if (!mm || +mm[1] > 23 || +mm[3] > 24 || +mm[2] > 59 || +mm[4] > 59) {
        uy.push(`${x.ad} ${d} ${AYK}: anlaşılamayan değer (${v.slice(0, 20)}) atlandı.`);
        continue;
      }
      const hh = s => String(+s === 24 ? 0 : +s).padStart(2, "0");
      T[x.u.key][d] = { b: `${hh(mm[1])}:${mm[2]}`, t: `${hh(mm[3])}:${mm[4]}`, nb: !!mm[5] };
    }
  }
  c.G.forEach(x => {
    const L = [];
    for (let d = c.bas - 2; d < c.bas; d++) {
      const t = ecT(c.ay, d),
        g = ecGun(x.u.key, t);
      if (g && EC_YOK.includes(g.tur)) continue;
      const p = ecPlan(x.u, t);
      if (p) L.push({ d, p });
    }
    Object.keys(T[x.u.key])
      .map(Number)
      .sort((a, b) => a - b)
      .forEach(d => {
        const p = T[x.u.key][d];
        if (p.b) L.push({ d, p });
      });
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1],
        b = L[i];
      if (b.d < c.bas) continue;
      const ea = (a.d - 1) * 1440 + ecDk(a.p.b) + (ecSureP(a.p.b, a.p.t) || 0),
        sb = (b.d - 1) * 1440 + ecDk(b.p.b),
        dn = sb - ea;
      if (dn < 660)
        uy.push(
          `${x.ad}: ${a.d < 1 ? ndTR(ecT(c.ay, a.d)).slice(0, 5) : a.d} → ${b.d} ${AYK} arası ${dn < 0 ? "görevler çakışıyor" : "dinlenme " + ecSa(dn) + " saat"}.`
        );
    }
    const nbG = [];
    for (let d = -1; d <= c.n; d++) {
      if (d >= c.bas) {
        const p = T[x.u.key][d];
        if (p && p.nb) nbG.push(d);
        continue;
      }
      const t = ecT(c.ay, d),
        g = ecGun(x.u.key, t);
      if (g && EC_YOK.includes(g.tur)) continue;
      const p = ecPlan(x.u, t);
      if (p && p.nb) nbG.push(d);
    }
    const ga = ecGunAsiri(nbG, 1, c.n);
    if (ga > 2) uy.push(`${x.ad}: ${AYK} ayında ${ga} kez gün aşırı nöbet var (en fazla 2).`);
    const gz = ecGaGecis(nbG);
    if (gz)
      uy.push(
        `${x.ad}: ${ndTR(ecT(c.ay, gz[0])).slice(0, 5)} → ${gz[1]} ${AYK} ay geçişinde gün aşırı; ${gz[2]} ${AYK} nöbeti de gün aşırı olamaz.`
      );
  });
  if (c.TL && c.TL.length) {
    let ist = 0,
      kar = 0;
    const K = [];
    c.TL.forEach(o =>
      o.gunler.forEach(d => {
        ist++;
        const p = T[o.x.u.key] && T[o.x.u.key][d];
        if (p && p.b) K.push(`${o.x.ad}: ${d} ${AYK} boş gün talebi karşılanamadı.`);
        else kar++;
      })
    );
    if (ist) uy.unshift(`Boş gün talepleri: ${kar}/${ist} gün karşılandı.`, ...K);
  }
  return { T, uy };
}
/* gün aşırı: art arda iki nöbet arasında tam bir boş gün; ikisi de [d1,d2] (aynı ay) içinde olanlar sayılır. 3–5–7 zinciri 2 kez sayılır.
   Ay geçişindeki çift (ör. 31 Ara–2 Oca, 29 Kas–1 Ara) ayın "en fazla 2" hakkından SAYILMAZ; onun yerine ecGaGecis kuralı uygulanır. */
function ecGunAsiri(L, d1, d2) {
  const A = [...new Set(L)].sort((a, b) => a - b);
  let n = 0;
  for (let i = 1; i < A.length; i++) if (A[i] - A[i - 1] === 2 && A[i - 1] >= d1 && A[i] <= d2) n++;
  return n;
}
/* ay geçişi kuralı: önceki aydan gün aşırı gelen kişinin (önceki ayın son günleri ≤ 0 → bu ayın ilk nöbeti) bir sonraki nöbeti
   de gün aşırı olamaz (ör. 31 Ara, 2 Oca nöbetliyse 4 Ocak'a nöbet yazılamaz). L: ayın gün numaraları, önceki ay için -1 ve 0.
   İhlal varsa [a, b, c] gün numaralarını, yoksa null döndürür. */
function ecGaGecis(L) {
  const A = [...new Set(L)].sort((a, b) => a - b);
  for (let i = 1; i + 1 < A.length; i++)
    if (A[i - 1] <= 0 && A[i] >= 1 && A[i] - A[i - 1] === 2 && A[i + 1] - A[i] === 2) return [A[i - 1], A[i], A[i + 1]];
  return null;
}
const ecPlanEs = (a, b) => {
  const A = a && (a.b || a.yz) ? a : null,
    B = b && (b.b || b.yz) ? b : null;
  if (!A && !B) return true;
  if (!A || !B) return false;
  if (A.yz || B.yz) return !!A.yz === !!B.yz;
  return A.b === B.b && A.t === B.t && !!A.nb === !!B.nb;
};
function ecMevcut(u, t) {
  const g = ecGun(u.key, t);
  if (g && g.yz && !(g.pb || g.pt)) return { yz: true };
  return ecPlan(u, t);
}
function ecNpHTML(G, ay, y, m) {
  const N = S.ecNp;
  if (!N) return "";
  const bug = gzToday(),
    cur = bug.slice(0, 7),
    n = new Date(y, m, 0).getDate(),
    gec = N.gec || 6,
    AYK = AYLAR[m - 1];
  let h = `<div class="ec-np" id="ec-np"><div class="ec-fh"><b>${EC_NP_IC} Nöbet planlayıcı</b><span class="muted">${AYK} ${y}</span><span style="flex:1"></span><button type="button" class="ec-x" data-act="ecNpAc" aria-label="Kapat">×</button></div>`;
  /* geçmiş yük hesabı için bakılan ayların kayıtları */
  if (!ylYuklu(ecAylar(ay, gec)[0] + "-01", ay + "-31", true)) return h + `<p class="ec-npn">Kayıtlar yükleniyor…</p></div>`;
  if (ay < cur)
    return h + `<p class="ec-npn">Geçmiş bir ay planlanamaz; ‹ › ile bu aya ya da ileri bir aya geçin.</p></div>`;
  const bas = ay === cur ? +bug.slice(8) : 1,
    K = N.kim || {},
    sec = G.filter(u => K[u.key] !== false),
    gy = sec.map(u => ({ u, o: ecGecmis(u, ay, gec, bas) }));
  h += `<p class="ec-npn">Talebinizi yazın; Claude ${bas > 1 ? `${bas}–${n} ${AYK} günlerinin` : `${AYK} ayının`} çizelgesini son ${gec} ayın nöbet yükünü dengeleyerek hazırlar. Önce taslak gelir; siz uygulamadan çizelgeye hiçbir şey yazılmaz. Claude'a isimler değil K1, K2 gibi kodlar gider.</p>
   <div class="ec-npr"><div class="ec-fg"><span>Kimler nöbet tutar · ${sec.length}/${G.length}</span><div class="ec-npk">${G.map(u => `<label class="ec-npc${K[u.key] === false ? "" : " on"}"><input type="checkbox" data-ecnk="${esc(u.key)}"${K[u.key] === false ? "" : " checked"}> ${esc(u.ad)}${u.unvan ? ` <small>${esc(u.unvan)}</small>` : ""}</label>`).join("") || '<span class="muted">Çizelgede kimse yok.</span>'}</div></div>
    <div class="ec-fg"><span>Hakkaniyet için geriye bakılacak süre</span><div class="og-seg" role="group" aria-label="Geçmiş süre">${[3, 6, 12].map(v => `<button type="button" class="${gec === v ? "on" : ""}" data-act="ecNpGec" data-v="${v}" aria-pressed="${gec === v}">${v} ay</button>`).join("")}</div></div></div>
   ${ntNpHTML(ay, G)}
   <label class="fld" style="margin:0"><span>Talebiniz</span><textarea class="in" rows="4" data-ecnp="talep" placeholder="ör. Her gün 24 saat nöbet: A grubundan 2, B grubundan 1 kişi. Pazar günleri ikinci kişi yazılı olsun, gelmesin. Ayşe 14–18 Aralık yıllık izinde.">${esc(N.talep || "")}</textarea></label>
   <div class="ec-npq">${EC_NP_ORN.map(([l], i) => `<button type="button" class="chip" data-act="ecNpOrn" data-i="${i}">+ ${esc(l)}</button>`).join("")}</div>
   <details class="ec-npg"><summary>Geçmiş yük · son ${gec} ay${bas > 1 ? " ve bu ayın geçen günleri" : ""} (Claude bunu dengeler)</summary>${gy.length ? `<div class="ec-ttw"><table class="ec-npf"><thead><tr><th>Kişi</th><th>Nöbet</th><th>Hafta sonu</th><th>Resmî tatil</th><th>Gece</th><th>Saat</th></tr></thead><tbody>${gy.map(({ u, o }) => `<tr><th>${esc(u.ad)}</th><td>${o.nb}</td><td>${o.hs}</td><td>${o.tat}</td><td>${o.gece}</td><td class="mono">${ecSa(o.dk)}</td></tr>`).join("")}</tbody></table></div>` : ""}<p class="muted" style="margin:6px 0 0;font-size:12px">Çizelgedeki plan kayıtlarından sayılır; izinli, raporlu ve “yazılı, gelmez” günler sayılmaz.</p></details>
   <div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="ecNpGonder"${N.busy || !S.sample ? " disabled" : ""}>${N.busy ? "Claude hazırlıyor…" : N.tas && N.tas.ay === ay ? "Yeniden iste" : "Claude'a gönder"}</button>${N.busy ? '<span class="ep-busy ec-npw"><i class="ft-sp"></i>Ekip büyüklüğüne göre bir iki dakika sürebilir.</span>' : ""}${S.sample ? "" : '<span class="muted">Yapay zekâ planlayıcı kapalı (KURULUM.md → Yapay zekâ).</span>'}</div>
   ${N.err ? `<p class="ec-npe" role="alert">${esc(N.err)}</p>` : ""}`;
  if (N.tas && N.tas.ay === ay) h += ecNpTaslakHTML(N.tas);
  if (S.ecNpGeri && S.ecNpGeri.ay === ay)
    h += `<div class="ec-npok"><span>Nöbet planı uygulandı · ${S.ecNpGeri.rec.length} gün güncellendi.</span><button type="button" class="btn sm" data-act="ecNpGeri">Geri al</button></div>`;
  return h + `</div>`;
}
function ecNpTaslakHTML(tz) {
  const U = ecUyeler(),
    AYK = AYLAR[tz.m - 1],
    D = [];
  for (let d = 1; d <= tz.n; d++) {
    const t = ecT(tz.ay, d),
      w = ecWd(t);
    D.push({ d, t, w, hs: w >= 5, tat: ecTatil(t) });
  }
  const met = [
    ["nb", "Nöbet"],
    ["hs", "Hafta sonu"],
    ["tat", "Resmî tatil"],
    ["gece", "Gece"]
  ];
  const rows = tz.G.map(({ key }) => {
    const u = U.find(x => x.key === key);
    if (!u) return null;
    const o = ecYuk0(),
      gc = tz.gec[key] || ecYuk0();
    let deg = 0;
    const cells = D.map(x => {
      if (x.d < tz.bas) return `<td class="ec-c gec${x.hs ? " hs" : ""}"></td>`;
      const g = ecGun(key, x.t),
        iz = !!(g && EC_IZN.includes(g.tur)),
        p = iz ? null : tz.T[key][x.d] || null,
        a = iz ? null : ecMevcut(u, x.t),
        ch = !iz && !ecPlanEs(a, p);
      if (ch) deg++;
      if (p && p.b) ecYukEkle(o, x.t, p);
      const cls = iz ? "tur-" + g.tur : p ? (p.yz ? "yz" : "pl" + (p.nb ? " nb" : "")) : "",
        tx = iz
          ? { i: "İ", r: "R", y: "Yİ" }[g.tur]
          : p
            ? p.yz
              ? "Y"
              : p.nb && ecSureP(p.b, p.t) === 1440
                ? "N"
                : ecSa(ecSureP(p.b, p.t))
            : "",
        ti = iz
          ? EC_TUR[g.tur][0]
          : p
            ? p.yz
              ? "Yazılı, gelmez (sayılmaz)"
              : `${p.nb ? "Nöbet" : "Görev"} ${p.b}–${p.t}`
            : "Boş";
      return `<td class="ec-c${x.hs ? " hs" : ""}${x.tat ? " tat" : ""}"><span class="ec-h ${cls}${ch ? " dg" : ""}" title="${esc(u.ad)} · ${x.d} ${AYK} — ${esc(ti)}${ch ? " (değişiyor)" : ""}">${tx}</span></td>`;
    }).join("");
    return { u, o, gc, deg, cells };
  }).filter(Boolean);
  const top = rows.reduce((a, r) => a + r.deg, 0),
    fark = k => {
      const v = rows.map(r => r.gc[k] + r.o[k]);
      return v.length > 1 ? Math.max(...v) - Math.min(...v) : 0;
    };
  return `<div class="ec-npt"><div class="ec-npo"><b>Claude'un önerisi</b>${tz.ozet ? `<p>${esc(tz.ozet)}</p>` : ""}</div>
   ${tz.uy.length ? `<ul class="ec-npu">${tz.uy.map(s => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
   <div class="ec-ttw ec-ttb"><table class="ec-t ec-tt"><thead><tr><th class="ec-u">Ekip</th>${D.map(x => `<th class="${x.hs ? "hs" : ""}${x.tat ? " tat" : ""}"${x.tat ? ` title="${esc(x.tat)}"` : ""}><span>${x.d}</span><small>${EC_GUN[x.w].slice(0, 2)}</small></th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr><th class="ec-u"><b>${esc(r.u.ad)}</b>${r.u.unvan ? `<small>${esc(r.u.unvan)}</small>` : ""}</th>${r.cells}</tr>`).join("")}</tbody></table></div>
   <p class="ec-lg ec-lgt"><span><i class="ec-h pl nb"></i>nöbet</span><span><i class="ec-h pl"></i>diğer görev</span><span><i class="ec-h yz"></i>yazılı, gelmez</span><span><i class="ec-h pl dg"></i>değişecek gün</span><span><i class="ec-h tur-y"></i>izinli / raporlu (dokunulmaz)</span></p>
   <div class="ec-ttw"><table class="ec-npf"><thead><tr><th>Hakkaniyet</th>${met.map(([, l]) => `<th>${l}<small>önceki + bu ay</small></th>`).join("")}<th>Bu ay saat</th></tr></thead><tbody>${rows.map(r => `<tr><th>${esc(r.u.ad)}</th>${met.map(([k]) => `<td>${r.gc[k]} + <b>${r.o[k]}</b> = ${r.gc[k] + r.o[k]}</td>`).join("")}<td class="mono">${ecSa(r.o.dk)}</td></tr>`).join("")}<tr class="ec-npfk"><th>En çok − en az</th>${met.map(([k]) => `<td>${fark(k)}</td>`).join("")}<td></td></tr></tbody></table></div>
   <details class="ec-npg"><summary>Claude'a giden talep</summary><p class="ec-npgd">${esc(tz.giden)}</p></details>
   <div class="adder" style="margin:0"><button type="button" class="btn pri${S.arm === "ecnp" ? " arm" : ""}" data-act="ecNpUygula"${top ? "" : " disabled"}>${S.arm === "ecnp" ? `Evet, ${top} günü değiştir` : "Çizelgeye uygula"}</button><button type="button" class="btn" data-act="ecNpAt">Taslağı at</button><span class="muted">${top ? `${top} günde değişiklik var` : "Mevcut çizelgeyle aynı"}</span></div></div>`;
}
