/* Nöbet Çizelgesi · 04-izin-bakiyesi.js
   Yıllık izin bakiyesi: hak, kullanılan, kalan; kişi yalnız kendi bakiyesini görür.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---- yıllık izin bakiyesi ---- */
const IZ_DUS = {
  p: "Pazar ve resmî tatiller",
  cp: "Cumartesi, pazar ve resmî tatiller",
  v: "Yalnız resmî tatiller (vardiyalı çalışma)"
};
function izHak(k, yas) {
  let h = k >= 15 ? 26 : k > 5 ? 20 : k >= 1 ? 14 : 0;
  if (yas && h && h < 20) h = 20;
  return h;
}
function izGun(t, dus) {
  if (ecTatil(t)) return 0;
  const w = ecWd(t);
  if (dus !== "v") {
    if (w === 6) return 0;
    if (dus === "cp" && w === 5) return 0;
  }
  return EC_AREFE[t] ? 0.5 : 1;
}
function izHesap(u, bug) {
  const z = u.iz || {},
    r = {
      var: !!u.iz,
      devir: +z.devir || 0,
      duz: +z.duz || 0,
      hak: 0,
      kul: 0,
      plan: 0,
      kidem: null,
      sonraki: null,
      bas: z.bas || `${bug.slice(0, 4)}-01-01`
    };
  if (/^\d{4}-\d{2}-\d{2}$/.test(z.giris || "")) {
    const gy = +z.giris.slice(0, 4),
      md = z.giris.slice(4);
    let k = +bug.slice(0, 4) - gy;
    if (bug.slice(4) < md) k--;
    r.kidem = Math.max(0, k);
    for (let j = 1; j <= 60; j++) {
      const A = `${gy + j}${md}`;
      if (A > bug) {
        r.sonraki = { t: A, gun: izHak(j, z.yas) };
        break;
      }
      if (A > r.bas) r.hak += izHak(j, z.yas);
    }
  }
  (S.ekG || new Map()).forEach(g => {
    if (g.uye !== u.key || g.tur !== "y" || !g.tarih || g.tarih < r.bas) return;
    const v = izGun(g.tarih, z.dus);
    if (g.tarih <= bug) r.kul += v;
    else r.plan += v;
  });
  r.kalan = r.devir + r.hak + r.duz - r.kul;
  return r;
}
const izG = v => (Math.round(v * 2) / 2).toLocaleString("tr-TR");
/* ---------- Yıllık izin bakiyesi görünümü: herkes yalnız kendi bakiyesini görür; tüm ekibi yalnız yönetici ve nöbet sorumlusu görür ve düzenler ---------- */
function izHepsi() {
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
  return !!u && (kulYon(u) || ndSorKul(u));
}
function izKendiOz(r) {
  return r.var
    ? `Kalan <b${r.kalan < 0 ? ' class="ec-ek"' : ""}>${izG(r.kalan)} gün</b>${r.plan ? ` · planlanan ${izG(r.plan)} gün` : ""}`
    : "Bakiyeniz henüz girilmedi";
}
function izBenHTML({ r }) {
  const k = (a, b, c) => `<div${c ? ` class="${c}"` : ""}><dt>${a}</dt><dd>${b}</dd></div>`;
  return `<div class="iz-ben"><div class="iz-bk${r.var && r.kalan < 0 ? " neg" : ""}"><span>Kalan</span><b>${r.var ? izG(r.kalan) : "—"}</b><small>${r.var ? "gün" : "bakiye henüz girilmedi"}</small></div>
   <dl class="iz-bl">${k("Kıdem", r.kidem != null ? `${r.kidem} yıl` : "—")}${k("Devreden", r.var ? izG(r.devir) : "—")}${k("Hak edilen", r.hak ? "+" + izG(r.hak) : "0")}${k("Düzeltme", r.duz ? (r.duz > 0 ? "+" : "") + izG(r.duz) : "—")}${k("Kullanılan", r.kul ? "−" + izG(r.kul) : "0")}${k("Planlanan", r.plan ? izG(r.plan) : "—")}${k("Sonraki hak", r.sonraki ? `${esc(ndTR(r.sonraki.t))} · +${r.sonraki.gun}` : '<span class="muted">giriş tarihi yok</span>', "iz-gen")}</dl></div>`;
}
function izHTML(o) {
  const hep = !(o && o.kendi) && izHepsi(),
    ben = hep ? null : ndBen(),
    U = ecUyeler().filter(u => !u.gizli && ecAktif(u, gzToday().slice(0, 7)) && (hep || (!!ben && u.key === ben.key))),
    bug = gzToday(),
    rw = S.canWrite && hep;
  if (!U.length) return "";
  const R = U.map(u => ({ u, r: izHesap(u, bug) }));
  const ac =
      (o && o.uygulama) ||
      (S.izAcik ??
        (() => {
          try {
            return localStorage.getItem("mtg-iz-acik") === "1";
          } catch (_) {
            return false;
          }
        })()),
    vr = R.filter(x => x.r.var).length,
    ng = R.filter(x => x.r.var && x.r.kalan < 0).length;
  if (!ac)
    return `<section class="card sec iz-kap" id="izin-bakiye"><div class="sec-h iz-hd"><button type="button" class="iz-ac" data-act="izAc" aria-expanded="false"><h3>${hep ? "Yıllık izin bakiyeleri" : "Yıllık izin bakiyem"}</h3><span class="muted">${hep ? `${vr}/${U.length} kişinin bakiyesi girildi${ng ? ` · <b class="ec-ek">${ng} kişide eksi bakiye</b>` : ""}` : izKendiOz(R[0].r)}</span><em>Aç ▾</em></button></div></section>`;
  return `<section class="card sec" id="izin-bakiye"><div class="sec-h iz-hd">${o && o.uygulama ? '<div class="iz-ac">' : '<button type="button" class="iz-ac" data-act="izAc" aria-expanded="true">'}<h3>${hep ? "Yıllık izin bakiyeleri" : "Yıllık izin bakiyem"}</h3><span class="muted">${esc(ndTR(bug))} itibarıyla</span>${o && o.uygulama ? "</div>" : "<em>Gizle ▴</em></button>"}</div>
   <p class="iz-not">${hep ? "" : "<b>Yalnız kendi bakiyenizi görürsünüz;</b> bakiyeyi nöbet sorumlusu girer. "}Kalan = devreden + hak edilen ± düzeltme − kullanılan. Kullanılan gün, çizelgede <b>Yıllık izin</b> işaretlenen günlerden sayılır; pazar ve resmî tatiller düşülmez, arefe yarım gün sayılır. Hak, işe giriş yıl dönümlerinde eklenir: 1–5 yıl 14, 5–15 yıl 20, 15 yıl ve üstü 26 gün; 18 yaş ve altı ile 50 yaş ve üstüne en az 20 gün (4857 sayılı İş Kanunu md. 53).</p>
   ${hep ? `<div class="ec-ttw"><table class="iz-t"><thead><tr><th>Kişi</th><th>Kıdem</th><th>Devreden</th><th>Hak edilen</th><th>Düzeltme</th><th>Kullanılan</th><th>Kalan</th><th>Planlanan</th><th>Sonraki hak</th>${rw ? "<th></th>" : ""}</tr></thead><tbody>${R.map(({ u, r }) => `<tr class="${S.izE === u.key ? "on" : ""}"><th><b>${esc(u.ad)}</b>${u.unvan ? `<small>${esc(u.unvan)}</small>` : ""}</th><td>${r.kidem != null ? `${r.kidem} yıl` : "—"}</td><td class="mono">${r.var ? izG(r.devir) : "—"}</td><td class="mono">${r.hak ? "+" + izG(r.hak) : "0"}</td><td class="mono">${r.duz ? (r.duz > 0 ? "+" : "") + izG(r.duz) : "—"}</td><td class="mono">${r.kul ? "−" + izG(r.kul) : "0"}</td><td class="mono"><b class="${r.var && r.kalan < 0 ? "neg" : ""}">${r.var ? izG(r.kalan) : "—"}</b></td><td class="mono">${r.plan ? izG(r.plan) : "—"}</td><td>${r.sonraki ? `${esc(ndTR(r.sonraki.t))} · +${r.sonraki.gun}` : '<span class="muted">giriş tarihi yok</span>'}</td>${rw ? `<td><button type="button" class="btn sm" data-act="izDuz" data-k="${esc(u.key)}">${r.var ? "Düzenle" : "Başlat"}</button></td>` : ""}</tr>`).join("")}</tbody></table></div>` : izBenHTML(R[0])}
   ${S.izE && rw ? izFormHTML(U) : ""}</section>`;
}
function izFormHTML(U) {
  const u = U.find(x => x.key === S.izE),
    f = S.izF;
  if (!u || !f) return "";
  return `<div class="ec-f" id="iz-f"><div class="ec-fh"><b>${esc(u.ad)}</b><span class="muted">yıllık izin bilgisi</span><span style="flex:1"></span><button type="button" class="ec-x" data-act="izKapat" aria-label="Kapat">×</button></div>
   <div class="iz-fr"><label class="fld"><span>İşe giriş (kıdem başlangıcı)</span><input class="in" type="date" data-izf="giris" value="${esc(f.giris || "")}"></label><label class="fld"><span>Takip başlangıcı</span><input class="in" type="date" data-izf="bas" value="${esc(f.bas || "")}"></label><label class="fld"><span>O tarihte kalan izin (gün)</span><input class="in mono" type="number" step="0.5" inputmode="decimal" data-izf="devir" value="${esc(f.devir ?? "")}"></label><label class="fld"><span>Düzeltme (± gün)</span><input class="in mono" type="number" step="0.5" inputmode="decimal" data-izf="duz" value="${esc(f.duz ?? "")}"></label></div>
   <div class="iz-fr"><label class="fld iz-genis"><span>Düzeltme açıklaması</span><input class="in" data-izf="not" value="${esc(f.not || "")}" placeholder="ör. sisteme geçmeden kullanılan izin"></label><label class="fld"><span>İzinden düşülmeyen günler</span><select class="in" data-izf="dus">${Object.entries(
     IZ_DUS
   )
     .map(([k, v]) => `<option value="${k}"${(f.dus || "p") === k ? " selected" : ""}>${v}</option>`)
     .join("")}</select></label></div>
   <label class="iz-yas"><input type="checkbox" data-izf="yas"${f.yas ? " checked" : ""}> 18 yaş ve altı ya da 50 yaş ve üstü (yıllık en az 20 gün)</label>
   <div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="izKaydet">Kaydet</button><button type="button" class="btn" data-act="izKapat">Vazgeç</button></div></div>`;
}
Object.assign(GIRACT, {
  ecNbT() {
    if (!S.ecF) return;
    S.ecF.nb = !S.ecF.nb;
    if (S.ecF.nb) S.ecF.yz = false;
    render();
  },
  ecYzT() {
    if (!S.ecF) return;
    S.ecF.yz = !S.ecF.yz;
    if (S.ecF.yz) S.ecF.nb = false;
    render();
  },
  ecNpAc(b) {
    if (!S.canWrite) return;
    const ac = !!(b && b.dataset && b.dataset.ac === "1");
    if (S.ecNp && !ac) {
      S.ecNp = null;
      S.arm = null;
      render();
      return;
    }
    if (!S.ecNp) {
      let t = "";
      try {
        t = localStorage.getItem("mtg-np-talep") || "";
      } catch (_) {}
      S.ecNp = { gec: 6, kim: {}, talep: t };
    }
    S.ecUP = false;
    S.ecSel = null;
    S.ecF = null;
    render();
    requestAnimationFrame(() =>
      document.getElementById("ec-np")?.scrollIntoView({ block: "start", behavior: "smooth" })
    );
  },
  ecNpGec(b) {
    if (!S.ecNp) return;
    S.ecNp.gec = +b.dataset.v || 6;
    render();
  },
  ecNpOrn(b) {
    const N = S.ecNp,
      o = EC_NP_ORN[+b.dataset.i];
    if (!N || !o) return;
    const t = String(N.talep || "").trim();
    N.talep = t ? t + "\n" + o[1] : o[1];
    try {
      localStorage.setItem("mtg-np-talep", N.talep);
    } catch (_) {}
    render();
  },
  async ecNpGonder() {
    const N = S.ecNp;
    if (!N || N.busy || !S.canWrite) return;
    const c = ecNpCtx();
    if (c.err) {
      N.err = c.err;
      render();
      return;
    }
    const talep = String(N.talep || "").trim();
    if (!talep && !(c.TL && c.TL.length)) {
      N.err = "Önce talebinizi yazın: hangi günler kaç kişi, hangi saatler, kimler izinli gibi.";
      render();
      return;
    }
    if (!S.sample) {
      N.err = "Yapay zekâ planlayıcı kapalı: sunucu işlevi ve ANTHROPIC_API_KEY kurulmalı, js/ayar.js içinde yapayZeka: true yapılmalı (KURULUM.md).";
      render();
      return;
    }
    c.talep = ecKodla(
      talep || "Ek talep yok: son 31 günün düzenini koru ve personelin boş gün taleplerini karşıla.",
      c.tum
    );
    N.busy = true;
    N.err = "";
    N.tas = null;
    S.arm = null;
    render();
    try {
      const r = await S.sample.json(ecNpPrompt(c), { modelTier: "complex", cache: false });
      if (S.ecNp !== N) return;
      const { T, uy } = ecNpIsle(r, c);
      if (!c.G.some(x => Object.keys(T[x.u.key]).length)) throw { code: "invalid_json" };
      const ai = (Array.isArray(r.uyarilar) ? r.uyarilar : [])
        .map(s => ecKodCoz(String(s || "").slice(0, 300), c.tum).trim())
        .filter(Boolean)
        .slice(0, 8);
      N.tas = {
        ay: c.ay,
        y: c.y,
        m: c.m,
        bas: c.bas,
        n: c.n,
        G: c.G.map(x => ({ key: x.u.key, kod: x.kod })),
        T,
        uy: [...ai, ...uy],
        ozet: ecKodCoz(String(r.ozet || "").slice(0, 900), c.tum).trim(),
        giden: c.talep,
        gec: Object.fromEntries(c.G.map(x => [x.u.key, x.gec]))
      };
    } catch (e) {
      if (S.ecNp !== N) return;
      N.err =
        e && e.code === "not_granted"
          ? "Planlayıcıyı yalnız nöbet sorumlusu kullanabilir."
          : e && e.code === "rate_limited"
            ? "Şu an çok fazla istek var; biraz sonra yeniden deneyin."
            : "Çizelge önerisi alınamadı; talebi sadeleştirip yeniden deneyin.";
    }
    N.busy = false;
    render();
  },
  ecNpUygula() {
    const N = S.ecNp,
      tz = N && N.tas;
    if (!tz || !S.canWrite || !ylDogru()) return;
    if (S.arm !== "ecnp") {
      S.arm = "ecnp";
      render();
      return;
    }
    S.arm = null;
    S.ekG = S.ekG || new Map();
    const U = ecUyeler(),
      rec = [];
    tz.G.forEach(({ key }) => {
      const u = U.find(x => x.key === key);
      if (!u) return;
      for (let d = tz.bas; d <= tz.n; d++) {
        const t = ecT(tz.ay, d),
          id = ecId(key, t),
          g = S.ekG.get(id) || null;
        if (g && EC_IZN.includes(g.tur)) continue;
        const a = ecMevcut(u, t),
          b = tz.T[key][d] || null;
        if (ecPlanEs(a, b)) continue;
        const o = { ...(g || { uye: key, tarih: t }) };
        delete o.id;
        delete o.pb;
        delete o.pt;
        delete o.nb;
        delete o.pyok;
        delete o.yz;
        const h = u.hafta && u.hafta[ecWd(t) + 1],
          sab = !!(h && h.b && h.t && !ecTatil(t));
        if (b && b.b) {
          o.pb = b.b;
          o.pt = b.t;
          if (b.nb) o.nb = true;
        } else {
          if (sab) o.pyok = true;
          if (b && b.yz) o.yz = true;
        }
        rec.push([id, g ? { ...g } : null]);
        const bos = !o.pb && !o.pt && !o.pyok && !o.yz && !o.gb && !o.gt && !o.tur && !o.not && !o.nb;
        if (bos) {
          S.ekG.delete(id);
          enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).delete());
        } else {
          S.ekG.set(id, { id, ...o });
          const data = { ...o };
          enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).set(data));
        }
      }
    });
    S.ecNpGeri = { ay: tz.ay, rec };
    N.tas = null;
    render();
    toast(`Nöbet planı çizelgeye yazıldı: ${rec.length} gün güncellendi.`);
  },
  ecNpAt() {
    if (!S.ecNp) return;
    S.ecNp.tas = null;
    S.arm = null;
    render();
  },
  ecNpGeri() {
    const G = S.ecNpGeri;
    if (!G || !S.canWrite) return;
    S.ekG = S.ekG || new Map();
    G.rec.forEach(([id, prev]) => {
      if (prev) {
        const { id: _x, ...d } = prev;
        S.ekG.set(id, { ...prev, id });
        enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).set(d));
      } else {
        S.ekG.delete(id);
        enqueue("ekipGun/" + id, () => S.db.doc("ekipGun/" + id).delete());
      }
    });
    S.ecNpGeri = null;
    render();
    toast("Nöbet planı geri alındı.");
  },
  izDuz(b) {
    if (!S.canWrite) return;
    const u = ecUyeler().find(x => x.key === b.dataset.k);
    if (!u) return;
    const z = u.iz || {};
    S.izE = u.key;
    S.izF = {
      giris: z.giris || "",
      bas: z.bas || `${gzToday().slice(0, 4)}-01-01`,
      devir: z.devir ?? "",
      duz: z.duz || "",
      not: z.not || "",
      dus: z.dus || "p",
      yas: !!z.yas
    };
    render();
    requestAnimationFrame(() =>
      document.getElementById("iz-f")?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    );
  },
  izKaydet() {
    const k = S.izE,
      f = S.izF;
    if (!k || !f || !S.canWrite) return;
    const u = ecUyeler().find(x => x.key === k);
    if (!u) return;
    const num = v => {
        const x = parseFloat(String(v ?? "").replace(",", "."));
        return isFinite(x) ? Math.round(x * 2) / 2 : 0;
      },
      dt = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : "");
    const iz = {
      giris: dt(f.giris),
      bas: dt(f.bas) || `${gzToday().slice(0, 4)}-01-01`,
      devir: num(f.devir),
      duz: num(f.duz),
      not: String(f.not || "")
        .trim()
        .slice(0, 200),
      dus: IZ_DUS[f.dus] ? f.dus : "p",
      yas: !!f.yas
    };
    ecUyeKaydet(k, u.kul ? { kul: u.kulId, iz } : { iz });
    S.izE = null;
    S.izF = null;
    render();
    toast("Yıllık izin bilgisi kaydedildi.");
  },
  izKapat() {
    S.izE = null;
    S.izF = null;
    render();
  },
  izAc() {
    const a = !(
      S.izAcik ??
      (() => {
        try {
          return localStorage.getItem("mtg-iz-acik") === "1";
        } catch (_) {
          return false;
        }
      })()
    );
    S.izAcik = a;
    try {
      localStorage.setItem("mtg-iz-acik", a ? "1" : "0");
    } catch (_) {}
    if (!a) {
      S.izE = null;
      S.izF = null;
    }
    render();
  }
});
