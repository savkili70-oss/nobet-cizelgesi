/* Nöbet Çizelgesi · 09-sayfa.js
   Sayfa düzeni, üst bölüm, tıklama yönlendirici (data-act → GIRACT).
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---------- Sayfa ---------- */
const NB_IC =
  '<circle cx="9" cy="7.5" r="3.2"/><path d="M3.5 20c0-3.6 2.5-6 5.5-6 1.2 0 2.3.3 3.2.9"/><circle cx="17" cy="16.5" r="4.2"/><path d="M17 14.3v2.4l1.6 1"/>';
/* üst bölüm: gözetim sayfasındaki "Sağlık birimi · nöbetçi listesi" başlığı; kutular bu sayfanın bölümlerine götürür */
function nbHeadHTML(tam) {
  const rw = S.canWrite,
    izH = izHepsi(),
    izB = izH ? null : ndBen(),
    ic = d =>
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const t1 = (() => {
    try {
      const G = ecUyeler().filter(u => !u.gizli),
        ay = gzToday().slice(0, 7);
      if (!G.length) return "<b>—</b> ekip seçilmedi";
      const Z = G.map(u => ecOzet(u, ay)),
        pl = Z.reduce((t, o) => t + o.pl, 0),
        nb = Z.reduce((t, o) => t + o.nb, 0);
      return nb ? `<b>${G.length}</b> kişi · bu ay ${nb} nöbet` : `<b>${G.length}</b> kişi · bu ay ${ecSa(pl)} sa`;
    } catch (_) {
      return "ekip çalışma çizelgesi";
    }
  })();
  const t2 = (() => {
    try {
      const L = ndListe(),
        a = L.filter(r => ["karsi", "sorumlu"].includes(r.durum)).length,
        n = ndBekleyen();
      return (
        (a ? `<b>${a}</b> açık talep` : "<b>—</b> açık talep yok") +
        (n ? ` · <b class="ec-ek">${n} sizi bekliyor</b>` : "")
      );
    } catch (_) {
      return "değişim talepleri";
    }
  })();
  const t3 = (() => {
    try {
      if (!izH) {
        if (!izB) return "";
        const r = izHesap(izB, gzToday());
        return r.var
          ? `Kalan <b${r.kalan < 0 ? ' class="ec-ek"' : ""}>${izG(r.kalan)}</b> gün`
          : "<b>—</b> bakiyeniz girilmedi";
      }
      const U = ecUyeler().filter(u => !u.gizli),
        bug = gzToday(),
        R = U.map(u => izHesap(u, bug)),
        v = R.filter(r => r.var).length,
        ng = R.filter(r => r.var && r.kalan < 0).length;
      return U.length
        ? `<b>${v}/${U.length}</b> kişinin bakiyesi girildi${ng ? ` · <b class="ec-ek">${ng} eksi</b>` : ""}`
        : "<b>—</b> ekip yok";
    } catch (_) {
      return "yıllık izin";
    }
  })();
  const tiles = tam
    ? [
        ["ekip-cizelge", "t5", "Nöbetçi listesi", NB_IC, t1],
        [
          "nobet-degisim",
          "t2",
          "Değişim talepleri",
          '<path d="M7 4 3.5 7.5 7 11M3.5 7.5h13M17 13l3.5 3.5L17 20M20.5 16.5h-13"/>',
          t2
        ],
        ...(izH || izB
          ? [
              [
                "izin-bakiye",
                "t4",
                izH ? "Yıllık izin bakiyeleri" : "Yıllık izin bakiyem",
                '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3v4M15.5 3v4M9 15l2 2 4-4"/>',
                t3
              ]
            ]
          : [])
      ]
    : [];
  return `<section class="gir yph${tiles.length ? "" : " nb-tek"}" aria-label="Sağlık birimi"><div class="gir-top"><div class="gir-gz"><div class="gir-gzt" style="cursor:default"><span class="eyebrow">Sağlık birimi · nöbetçi listesi</span><h2>${tam ? "Nöbetçi listesi" : "Nöbetleriniz"}</h2><p>${tam ? "Ekibin aylık nöbet ve çalışma çizelgesi: kim hangi gün hangi saatlerde çalışıyor, izin ve rapor günleri. Takvimde yazan, o gün çalışılan sayılır." : "Yaklaşan nöbetleriniz, sonraki ay için izin ve boş gün talebiniz, nöbet değişim talepleriniz."}</p></div>
     ${rw && tam ? `<button class="gir-go" data-act="ecNpAc" data-ac="1">${EC_NP_IC}<span><b>Nöbet planla</b><small>Claude ile, hakkaniyetle</small></span></button>` : ""}</div>
    ${tiles.length ? `<div class="gir-ts yph-ts nb-ts${tiles.length === 2 ? " nb-ts2" : ""}">${tiles.map(([k, tc, ad, svg, stt]) => `<button class="tile ${tc} gir-t" data-act="nbGit" data-k="${k}"><span class="ti">${ic(svg)}</span><h3>${ad}</h3><small>${stt}</small></button>`).join("")}</div>` : ""}</div>
   <div class="prh-how"><span class="gir-n">${tam ? (rw ? "“Ekip ve haftalık plan” ile çizelgede kimlerin olacağını ve haftalık düzenini bir kez girin; ay kendiliğinden dolar. Değişen günü tıklayıp saatini, nöbeti, izin ya da raporu işleyin." : "Nöbet listesini yönetici ve nöbet sorumlusu hazırlar. Çizelgede kendi nöbetlerinizi görürsünüz; değişim talebini çizelgenin üstündeki “⇄ Nöbet değişim talebi” ile açarsınız.") : "Nöbet listesini yönetici ve nöbet sorumlusu hazırlar. Değişim talebini kendi nöbet grubunuzdan biriyle açarsınız; önce karşı tarafa, kabul ederse son onaya gider."}</span></div></section>`;
}
function nbPageHTML() {
  if (girisGerek()) return "";
  const tam = kulHak("nb");
  let h = nbHeadHTML(tam);
  if (tam) h += ecHTML(+gzToday().slice(0, 4)) + ndHTML() + izHTML();
  else {
    const x = ndHTML({ kompakt: true });
    h +=
      (x ? x + izHTML({ kendi: true }) : "") ||
      `<section class="card sec"><p class="muted nb-bos">Çizelgede hesabınıza bağlı bir kayıt yok. Nöbet listesini yönetici ve nöbet sorumlusu hazırlar; hesabınızın çizelgedeki adınıza bağlanması için onlarla görüşün.</p></section>`;
  }
  return h + kulPanelHTML();
}
Object.assign(GIRACT, {
  nbUst() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  },
  nbGit(b) {
    const k = b.dataset.k;
    if (k === "nobet-degisim") S.ndBolAc = true;
    if (k === "izin-bakiye" && !S.izAcik) {
      S.izAcik = true;
      try {
        localStorage.setItem("mtg-iz-acik", "1");
      } catch (_) {}
    }
    render();
    requestAnimationFrame(() => document.getElementById(k)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  },
  /* gözetim sayfasında Yönetim › Sağlık birimi sekmesine götüren düğme: burada çizelgeye götürür */
  yonGit() {
    render();
    requestAnimationFrame(() =>
      document.getElementById("ekip-cizelge")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  }
});
/* tıklama: data-act → işlev. Onay bekleyen (silinsin mi?) düğme dışında bir yere basılınca onay sorusu kapanır */
const ARM_KAL = [
  "ecSil",
  "ecUyeSil",
  "ecNpUygula",
  "ndKarsiRed",
  "ndOnayla",
  "ndSorRed",
  "ndIptal",
  "ntSil",
  "grpSil",
  "kulDel"
];
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-act]");
  if (!b || b.disabled) return;
  if (S.arm && !ARM_KAL.includes(b.dataset.act)) S.arm = null;
  const f = GIRACT[b.dataset.act];
  if (f) f(b, e);
});
