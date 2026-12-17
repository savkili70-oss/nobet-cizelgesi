/* Nöbet Çizelgesi · 12-uygulama.js
   Mobil uygulama arayüzü: üst çubuk, alt menü (masaüstünde sol şerit), hesap menüsü ve ekranlar.
     Bugün    : selam, sıradaki nöbet/mesai, bu ayın özeti, yaklaşanlar, bugün çalışan ekip, izin bakiyesi
     Çizelge  : Gün (tarih şeridi + o gün çalışanlar) · Takvimim (kişinin ay takvimi) · Tablo (tam ay tablosu ve araçlar)
     Talepler : nöbet değişimi, yıllık izin ve boş gün talepleri, pazar listesi tercihi
     İzin     : yıllık izin bakiyesi
     Yönetim  : kullanıcılar, yetkiler, toplu kurulum (yalnız yönetici)
   İş kuralları ve formlar önceki dosyalardaki işlevlerdir; burada yalnız ekran düzeni kurulur.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
const U_IC = {
  nobetlerim:
    '<circle cx="9" cy="7.5" r="3.2"/><path d="M3.5 20c0-3.6 2.5-6 5.5-6 1.2 0 2.3.3 3.2.9"/><circle cx="17" cy="16.5" r="4.2"/><path d="M17 14.3v2.4l1.6 1"/>',
  ana: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-5.5h4V20"/>',
  cizelge:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M7.5 13.5h2M11 13.5h2M14.5 13.5h2M7.5 17h2M11 17h2"/>',
  talep: '<path d="M7 4 3.5 7.5 7 11M3.5 7.5h13M17 13l3.5 3.5L17 20M20.5 16.5h-13"/>',
  izin: '<path d="M12 20v-8"/><path d="M4 11a8 8 0 0 1 16 0z"/><path d="M12 3v1"/><path d="M5 20h14"/>',
  yonetim:
    '<circle cx="9" cy="8" r="3.3"/><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0"/><path d="M16.5 5.2a3.3 3.3 0 0 1 0 5.6M18.5 14.2a6.5 6.5 0 0 1 3 5.3"/>',
  sag: '<path d="m9 5 7 7-7 7"/>',
  sol: '<path d="m15 5-7 7 7 7"/>',
  zil: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  takas: '<path d="M7 4 3.5 7.5 7 11M3.5 7.5h13M17 13l3.5 3.5L17 20M20.5 16.5h-13"/>',
  takvim: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>',
  anahtar: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M16.5 6.5l3 3M14 9l2 2"/>',
  yazi: '<path d="M4 19 9 5l5 14M5.8 14h6.4"/><path d="M15 19l3-8 3 8M15.9 16.5h4.2"/>',
  cikis: '<path d="M9 20.5H5.5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2H9"/><path d="M15.5 16.5 20 12l-4.5-4.5"/><path d="M20 12H9"/>',
  saat: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  yukle: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  hazirla:
    '<rect x="5" y="3.5" width="14" height="17.5" rx="2.5"/><path d="M9 3.5V2.5h6v1M8.5 9.5h7M8.5 13h7M8.5 16.5h4"/>',
  kitap: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>'
};
const uSvg = (d, w) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const U_GUN_UZ = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const uEkle = (t, n) => {
  const d = new Date(t + "T12:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const uFark = (t, bug) => Math.round((new Date(t + "T12:00") - new Date(bug + "T12:00")) / 864e5);
const uKalan = (t, bug) => {
  const n = uFark(t, bug);
  return n === 0 ? "Bugün" : n === 1 ? "Yarın" : `${n} gün sonra`;
};
const uTarihUzun = t => `${+t.slice(8, 10)} ${AYLAR[+t.slice(5, 7) - 1]} ${U_GUN_UZ[ecWd(t)]}`;
const uBas = ad =>
  String(ad || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0])
    .slice(0, 2)
    .join("")
    .toLocaleUpperCase("tr");
function uBen() {
  try {
    return ndBen();
  } catch (_) {
    return null;
  }
}
function uAd() {
  const b = uBen(),
    c = kulCur();
  if (b) return b.ad;
  if (!c) return "";
  if (c.adSoyad) return c.adSoyad;
  /* çizelgede gizli kişi (ör. hekim): bağlı ekip kaydında ad varsa onu kullan */
  const x = [...(S.ekU || new Map()).values()].find(v => v.hesap === c.id && v.ad);
  if (x) return x.ad;
  /* son çare: kullanıcı adından (ad.soyad) okunur ad */
  return String(c.ad || "")
    .split(/[._\s]+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toLocaleUpperCase("tr") + w.slice(1))
    .join(" ");
}
function uRol() {
  const c = kulCur();
  if (!c) return "";
  if (kulBt(c)) return "BT yöneticisi";
  if (kulYon(c)) return "Yönetici";
  try {
    if (ndSorKul(c)) return "Nöbet sorumlusu";
  } catch (_) {}
  const g = kulGrup(c);
  return (g && g.ad) || c.unvan || "Personel";
}
/* bir kişinin bir günü: nöbet / mesai / izin / yazılı-gelmez */
function uGun(u, t) {
  const g = ecGun(u.key, t);
  if (g && EC_YOK.includes(g.tur))
    return { tip: "izin", tur: g.tur, etiket: EC_TUR[g.tur][0], kisa: { i: "İ", r: "R", g: "G", y: "Yİ" }[g.tur] };
  const p = ecPlan(u, t);
  if (p) {
    const ps = ecSureP(p.b, p.t);
    return p.nb
      ? { tip: "nobet", etiket: ps === 1440 ? "24 saat nöbet" : "Nöbet", saat: `${p.b}–${p.t}`, kisa: "N", sure: ps }
      : { tip: "mesai", etiket: "Gündüz mesaisi", saat: `${p.b}–${p.t}`, kisa: "G", sure: ps };
  }
  if (g && g.yz) return { tip: "yz", etiket: "Yazılı, gelmez", kisa: "Y" };
  return null;
}
const uCip = (x, key) =>
  `<span class="u-cip ${x.tip}${x.tur ? " t-" + x.tur : ""}"${key ? ` style="${kisiStil(key)}"` : ""}>${esc(x.kisa)}</span>`;
const uAv = (u, sinif) => `<span class="${sinif || "u-av"}" style="${kisiStil(u.key)}">${esc(uBas(u.ad))}</span>`;

/* ---------- sekmeler ---------- */
function uSekmeler() {
  let ben = null,
    tam = false,
    iz = false,
    yon = false;
  try {
    ben = uBen();
  } catch (_) {}
  try {
    tam = kulHak("nb");
  } catch (_) {}
  try {
    iz = izHepsi() || !!ben;
  } catch (_) {}
  try {
    yon = kulYon(kulCur());
  } catch (_) {}
  let haz = false;
  try {
    haz = ecYazar();
  } catch (_) {}
  /* rol başına yalnız gereken ekranlar:
     nöbet sorumlusu: Ana sayfa · Hazırla · Çizelge · Talepler · İzin
     yönetici: Ana sayfa · Hazırla · Çizelge · Talepler · İzin · Yönetim (ikisi de nöbet tutuyorsa Nöbetlerim de)
     personel: Ana sayfa · Nöbetlerim · Çizelge · Talepler · İzin (şoför: Çizelge yok)
     görüntüleyici (çizelgede adı yok): Ana sayfa · Çizelge */
  const L = [["ana", "Ana sayfa"]];
  if (haz) L.push(["hazirla", "Hazırla"]);
  if (ben && (!haz || ndNobetci(ben.key))) L.push(["nobetlerim", "Nöbetlerim"]);
  if (tam) L.push(["cizelge", "Çizelge"]);
  if (ben || haz || yon) L.push(["talep", "Talepler"]);
  if (iz) L.push(["izin", "İzin"]);
  if (yon) L.push(["yonetim", "Yönetim"]);
  return L;
}
function uSekme() {
  if (!S.tab) {
    try {
      S.tab = localStorage.getItem("nb-sekme") || "ana";
    } catch (_) {
      S.tab = "ana";
    }
  }
  if (S.tab === "bugun") S.tab = "ana";
  /* yetkiler (ör. sorumlu listesi) geç gelebilir: seçili sekmeyi ezmeden bu çizim için geçerli sekmeyi döndür */
  return uSekmeler().some(x => x[0] === S.tab) ? S.tab : "ana";
}
function uSekmeGit(s) {
  S.tab = s;
  S.uMenu = false;
  try {
    localStorage.setItem("nb-sekme", s);
  } catch (_) {}
  render();
  window.scrollTo({ top: 0 });
}
function uSelam() {
  const h = new Date().getHours();
  return h < 5 ? "İyi geceler" : h < 12 ? "Günaydın" : h < 18 ? "İyi günler" : "İyi akşamlar";
}

/* ---------- Ana sayfa: bugünün nöbetçileri + gelen talepler ---------- */
function uAnaHTML() {
  const bug = gzToday(),
    ben = uBen(),
    tam = kulHak("nb"),
    ad = (uAd() || "").split(" ")[0];
  let h = `<section class="u-selam"><p>${esc(uTarihUzun(bug))}${ecTatil(bug) ? ` · ${esc(ecTatil(bug))}` : ""}</p><h2>${uSelam()}, ${esc(ad)}</h2></section>`;
  /* kayıtlar gelmeden "nöbetçi yok" denmez; doğrulanmamışsa uyarı çıkar */
  const gun2 = uEkle(bug, 1);
  if (!ylYuklu(bug, gun2)) return h + YL_YUK + uGelenHTML();
  h += ylEksikHTML(bug, gun2);
  if (tam) h += uNobetcilerHTML();
  else if (ben) h += uBenGunHTML(ben, bug);
  h += uRolKartHTML();
  h += uTalepHatirlatHTML(ben);
  h += uGelenHTML();
  if (ben && tam) h += uSiradakiKisaHTML(ben, bug);
  if (!ben && !tam)
    h += `<section class="u-kart u-bos">${uSvg(U_IC.cizelge)}<p>Hesabınız henüz çizelgedeki bir kişiye bağlanmamış. Nöbet sorumlusu bağladığında nöbetleriniz burada görünür.</p></section>`;
  return h;
}
/* belirgin kart: seçilen günün (bugün / yarın) nöbetçileri, gündüz çalışanlar ve izinliler */
function uNobetcilerHTML() {
  const bug = gzToday(),
    yarin = S.anaGun === "yarin",
    t = yarin ? uEkle(bug, 1) : bug,
    benK = (uBen() || {}).key,
    G = ecUyeler().filter(u => !u.gizli && ecAktif(u, t.slice(0, 7))),
    X = G.map(u => ({ u, x: uGun(u, t) })).filter(o => o.x),
    nb = X.filter(o => o.x.tip === "nobet"),
    gd = X.filter(o => o.x.tip === "mesai"),
    iz = X.filter(o => o.x.tip === "izin"),
    gr = [...new Set(nb.map(o => o.u.unvan || ""))];
  const kisi = o =>
    `<li class="${o.u.key === benK ? "ben" : ""}">${uAv(o.u, "u-nbc-av")}<span class="u-li-m"><strong>${esc(o.u.ad)}${o.u.key === benK ? ' <em class="u-siz">siz</em>' : ""}</strong><small>${esc(o.x.etiket)}${o.x.saat ? " · " + esc(o.x.saat) : ""}</small></span></li>`;
  let h = `<section class="u-nbc" aria-label="${yarin ? "Yarının" : "Bugünün"} nöbetçileri"><div class="u-nbc-bas"><div><h2>${yarin ? "Yarının" : "Bugünün"} nöbetçileri</h2><p>${esc(uTarihUzun(t))}${ecTatil(t) ? " · " + esc(ecTatil(t)) : ""}</p></div>
    <div class="u-nbc-sec" role="tablist"><button type="button" role="tab" aria-selected="${!yarin}" class="${yarin ? "" : "on"}" data-act="uAnaGun" data-v="bugun">Bugün</button><button type="button" role="tab" aria-selected="${yarin}" class="${yarin ? "on" : ""}" data-act="uAnaGun" data-v="yarin">Yarın</button></div></div>`;
  if (!nb.length) h += `<p class="u-nbc-yok">${yayinGizli(t) ? `${yarin ? "Yarının" : "Bugünün"} listesi henüz yayınlanmadı.` : ylYuklu(t, t, true) ? "Bu gün için çizelgede nöbetçi yok." : "Nöbetçi bilgisi henüz alınamadı."}</p>`;
  h += gr
    .map(
      g =>
        `<div class="u-nbc-g"><p>${esc(g || "Nöbet")}</p><ul>${nb
          .filter(o => (o.u.unvan || "") === g)
          .map(kisi)
          .join("")}</ul></div>`
    )
    .join("");
  if (gd.length) h += `<div class="u-nbc-g u-nbc-gd"><p>Gündüz</p><ul>${gd.map(kisi).join("")}</ul></div>`;
  if (iz.length) h += `<div class="u-nbc-iz">${iz.map(o => `<span>${esc(o.u.ad)} · ${esc(o.x.etiket)}</span>`).join("")}</div>`;
  return h + `<button type="button" class="u-nbc-link" data-act="uSekme" data-s="cizelge">Tüm çizelgeyi aç ${uSvg(U_IC.sag, 2.2)}</button></section>`;
}
/* yalnız kendi nöbetlerini görenler için: bugün ve yarın kendi durumu */
function uBenGunHTML(ben, bug) {
  const satir = (t, bas) => {
    const x = uGun(ben, t);
    return `<li><span class="u-tg"><b>${+t.slice(8, 10)}</b><small>${esc(AYLAR[+t.slice(5, 7) - 1].slice(0, 3))}</small></span><span class="u-li-m"><strong>${bas}</strong><small>${x ? esc(x.etiket) + (x.saat ? " · " + esc(x.saat) : "") : yayinGizli(t) ? "Liste henüz yayınlanmadı" : "Boş gün"}</small></span>${x ? uCip(x) : ""}</li>`;
  };
  return `<section class="u-kart"><div class="u-kart-b"><h3>Bugün ve yarın</h3><button type="button" class="u-link" data-act="uSekme" data-s="nobetlerim">Nöbetlerim ${uSvg(U_IC.sag, 2.2)}</button></div><ul class="u-liste">${satir(bug, "Bugün")}${satir(uEkle(bug, 1), "Yarın")}</ul></section>`;
}
/* gelen talepler: yanıtı / onayı beklenenler (işlem düğmeleriyle) ve kişinin kendi açık talepleri */
function uGelenHTML() {
  let L = [];
  try {
    L = ndListe();
  } catch (_) {}
  const acik = r => ["karsi", "sorumlu"].includes(r.durum);
  const bek = L.filter(r => {
    const R = ndRol(r);
    return (r.durum === "karsi" && (R.karsi || R.vek)) || (r.durum === "sorumlu" && R.sor);
  });
  const benim = L.filter(r => {
    if (!acik(r) || bek.includes(r)) return false;
    const R = ndRol(r);
    return R.talep || R.olusturan || R.karsi;
  });
  let h = `<section class="u-kart u-gelen"><div class="u-kart-b"><h3>Gelen talepler${bek.length ? ` <span class="u-say">${bek.length}</span>` : ""}</h3><button type="button" class="u-link" data-act="uSekme" data-s="talep">Tümü ${uSvg(U_IC.sag, 2.2)}</button></div>`;
  h += bek.length ? `<div class="nd-l">${bek.map(ndKartHTML).join("")}</div>` : `<p class="u-not">Yanıtınızı bekleyen talep yok.</p>`;
  if (benim.length) h += `<p class="u-alt">Taleplerim · sonuç bekleniyor</p><div class="nd-l">${benim.map(ndKartHTML).join("")}</div>`;
  return h + `</section>` + (uBen() && S._cw ? ntTaleplerimHTML(uBen(), true) : "");
}
/* talep süresinin son 10 günü: sonraki ay için henüz talep girmemiş kişiye hatırlatma */
function uTalepHatirlatHTML(ben) {
  const ay = ntAyEk(gzToday().slice(0, 7), 1);
  if (!ben || !S._cw || ND_ON || !ylGrupMu(ben) || !ntAcik(ay) || ntGet(ay, ben.key) || ntSonGun(ay) - +gzToday().slice(8) > 10) return "";
  return `<button type="button" class="u-kart u-sira" data-act="uBosGun"><span class="u-hz-i">${uSvg(U_IC.takvim)}</span><span class="u-li-m"><strong>${ntAyAd(ay)} için izin ya da boş gün isteyin</strong><small>Son gün ${ntSonGun(ay)} ${AYLAR[+ntAyEk(ay, -1).slice(5) - 1]}. Liste, talepler toplanınca kurulur.</small></span>${uSvg(U_IC.sag, 2.2)}</button>`;
}
function uSiradakiKisaHTML(ben, bug) {
  let sir = null;
  for (let i = 0; i < 120 && !sir; i++) {
    const t = uEkle(bug, i),
      x = uGun(ben, t);
    if (x && (x.tip === "nobet" || x.tip === "mesai")) sir = { t, ...x };
  }
  if (!sir) return "";
  return `<button type="button" class="u-kart u-sira" data-act="uTakvimeGit"><span class="u-tg ${sir.tip}" style="${kisiStil(ben.key)}"><b>${+sir.t.slice(8, 10)}</b><small>${esc(AYLAR[+sir.t.slice(5, 7) - 1].slice(0, 3))}</small></span><span class="u-li-m"><strong>${sir.tip === "nobet" ? "Sıradaki nöbetin" : "Sıradaki mesain"} · ${esc(uKalan(sir.t, bug))}</strong><small>${esc(U_GUN_UZ[ecWd(sir.t)])} · ${esc(sir.etiket)} · ${esc(sir.saat)}</small></span>${uSvg(U_IC.sag, 2.2)}</button>`;
}

/* ---------- Nöbetlerim: kişinin kendi nöbetleri ---------- */
function uNobetlerimHTML() {
  const ben = uBen(),
    bug = gzToday();
  if (!ben) return `<section class="u-kart u-bos">${uSvg(U_IC.cizelge)}<p>Hesabınız çizelgedeki bir kişiye bağlı değil.</p></section>`;
  if (!ylYuklu(bug, uEkle(bug, 60))) return YL_YUK;
  const eksik = ylEksikHTML(bug, uEkle(bug, 60));
  let sir = null;
  for (let i = 0; i < 120 && !sir; i++) {
    const t = uEkle(bug, i),
      x = uGun(ben, t);
    if (x && (x.tip === "nobet" || x.tip === "mesai")) sir = { t, ...x };
  }
  const degis = (() => {
    try {
      return S._cw && ndSecenek(ben.key).length > 0;
    } catch (_) {
      return false;
    }
  })();
  const eylem = `<div class="u-kh-eylem">${degis ? `<button type="button" class="u-kh-b" data-act="uDegis">${uSvg(U_IC.takas)}Değişim iste</button>` : ""}${S._cw ? `<button type="button" class="u-kh-b" data-act="uBosGun">${uSvg(U_IC.takvim)}İzin / boş gün</button>` : ""}</div>`;
  let h = eksik + (sir
    ? `<section class="u-kahraman ${sir.tip}" style="${kisiStil(ben.key)}"><div class="u-kh-ust"><span>${sir.tip === "nobet" ? "Sıradaki nöbetin" : "Sıradaki mesain"}</span><b>${esc(uKalan(sir.t, bug))}</b></div>
      <div class="u-kh-gun"><span class="u-kh-no">${+sir.t.slice(8, 10)}</span><div><strong>${esc(AYLAR[+sir.t.slice(5, 7) - 1])} · ${esc(U_GUN_UZ[ecWd(sir.t)])}</strong><span>${uSvg(U_IC.saat)}${esc(sir.etiket)} · ${esc(sir.saat)}</span></div></div>${eylem}</section>`
    : `<section class="u-kahraman bos"><div class="u-kh-ust"><span>Sıradaki nöbet</span></div><p class="u-kh-yok">${eksik ? "Nöbet bilgin henüz alınamadı." : "Önümüzdeki günlerde çizelgede nöbetin ya da mesain görünmüyor."}</p>${eylem}</section>`);
  S.ecAy = S.ecAy || bug.slice(0, 7);
  if (yayinGizli(uEkle(bug, 60))) h += `<p class="u-not">${ntAyAd(yayinSon().slice(0, 7))} sonrasının listesi henüz yayınlanmadı.</p>`;
  h += uAyBasHTML() + (yayinGizli(S.ecAy + "-01") ? yayinYokHTML(ntAyAd(S.ecAy)) : ylYuklu(S.ecAy + "-01", S.ecAy + "-31") ? (eksik ? "" : ylEksikHTML(S.ecAy + "-01", S.ecAy + "-31")) + uTakvimHTML(ben) : YL_YUK);
  const Y = [];
  for (let i = 1; i <= 60 && Y.length < 8; i++) {
    const t = uEkle(bug, i),
      x = uGun(ben, t);
    if (x && x.tip !== "mesai") Y.push({ t, ...x });
  }
  if (Y.length)
    h += `<section class="u-kart"><div class="u-kart-b"><h3>Yaklaşanlar</h3></div><ul class="u-liste">${Y.map(
      y =>
        `<li><span class="u-tg"><b>${+y.t.slice(8, 10)}</b><small>${esc(AYLAR[+y.t.slice(5, 7) - 1].slice(0, 3))}</small></span><span class="u-li-m"><strong>${esc(y.etiket)}</strong><small>${esc(U_GUN_UZ[ecWd(y.t)])}${y.saat ? " · " + esc(y.saat) : ""} · ${esc(uKalan(y.t, bug))}</small></span>${uCip(y)}</li>`
    ).join("")}</ul></section>`;
  try {
    const r = izHesap(ben, bug);
    if (r.var)
      h += `<button type="button" class="u-kart u-izk" data-act="uSekme" data-s="izin"><span class="u-izk-i">${uSvg(U_IC.izin)}</span><span class="u-li-m"><strong>Yıllık izin</strong><small>${r.plan ? `Planlanan ${izG(r.plan)} gün` : "Bakiyeniz"}</small></span><span class="u-izk-n${r.kalan < 0 ? " neg" : ""}"><b>${izG(r.kalan)}</b><small>gün kaldı</small></span></button>`;
  } catch (_) {}
  return h;
}

/* ---------- Çizelge ---------- */
function uAyBasHTML() {
  const [y, m] = S.ecAy.split("-").map(Number),
    bu = S.ecAy === gzToday().slice(0, 7);
  return `<div class="u-ay"><button type="button" class="u-ib" data-act="ecAy" data-d="-1" aria-label="Önceki ay">${uSvg(U_IC.sol, 2.2)}</button><b>${AYLAR[m - 1]} ${y}</b><button type="button" class="u-ib" data-act="ecAy" data-d="1" aria-label="Sonraki ay">${uSvg(U_IC.sag, 2.2)}</button>${bu ? "" : `<button type="button" class="u-cbtn" data-act="ecAy" data-d="0">Bugün</button>`}</div>`;
}
function uCizelgeHTML() {
  const tam = kulHak("nb"),
    G = [];
  if (tam) G.push(["gun", "Gün"], ["tablo", "Ay"], ["yil", "Yıl"]);
  if (!G.length)
    return `<section class="u-kart u-bos">${uSvg(U_IC.cizelge)}<p>Tüm nöbet listesini görme yetkiniz yok; kendi nöbetleriniz “Nöbetlerim” bölümündedir.</p></section>`;
  S.ecAy = S.ecAy || gzToday().slice(0, 7);
  let v = S.cGor;
  /* varsayılan görünüm her ekranda Gün; Tablo yalnız seçilince (ya da Tablo'ya götüren bir kısayolla) açılır */
  if (!G.some(x => x[0] === v)) v = "gun";
  S.cGor = v;
  const seg =
    G.length > 1
      ? `<div class="u-seg" role="tablist" aria-label="Görünüm">${G.map(([k, a]) => `<button type="button" role="tab" class="${k === v ? "on" : ""}" aria-selected="${k === v}" data-act="uGor" data-v="${k}">${a}</button>`).join("")}</div>`
      : "";
  /* nöbet sorumlusu: Excel'den liste yükleme (13-excel-aktar.js) */
  const ex = "";
  if (v === "yil") return seg + ylGorunumHTML();
  if (yayinGizli(S.ecAy + "-01")) return seg + uAyBasHTML() + yayinYokHTML(ntAyAd(S.ecAy));
  if (!ylYuklu(S.ecAy + "-01", S.ecAy + "-31")) return seg + uAyBasHTML() + YL_YUK;
  const eksik = ylEksikHTML(S.ecAy + "-01", S.ecAy + "-31") + yayinNotHTML(S.ecAy);
  if (v === "tablo") return seg + ex + eksik + `<div class="u-tablo">${ecHTML(+S.ecAy.slice(0, 4))}</div>`;
  return seg + ex + uAyBasHTML() + eksik + uGunHTML();
}
function uGunHTML() {
  const ay = S.ecAy,
    [y, m] = ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate(),
    bug = gzToday(),
    ben = uBen(),
    rw = !!S.canWrite;
  let sec = S.uGun;
  if (!sec || sec.slice(0, 7) !== ay) sec = bug.slice(0, 7) === ay ? bug : `${ay}-01`;
  S.uGun = sec;
  let h = `<div class="u-serit" role="listbox" aria-label="Gün seçin">`;
  for (let d = 1; d <= n; d++) {
    const t = `${ay}-${String(d).padStart(2, "0")}`,
      w = ecWd(t),
      x = ben ? uGun(ben, t) : null;
    h += `<button type="button" role="option" aria-selected="${t === sec}" class="u-sg${t === sec ? " on" : ""}${t === bug ? " bug" : ""}${w >= 5 || ecTatil(t) ? " hs" : ""}" data-act="uGunSec" data-t="${t}"><small>${EC_GUN[w]}</small><b>${d}</b>${x && x.tip !== "mesai" ? `<i class="u-nok ${x.tip}"></i>` : "<i></i>"}</button>`;
  }
  h += `</div>`;
  const tat = ecTatil(sec);
  h += `<div class="u-gun-bas"><h3>${esc(uTarihUzun(sec))}</h3>${tat ? `<span class="u-tatil">${esc(tat)}</span>` : ""}${sec === bug ? '<span class="u-bugun">Bugün</span>' : ""}</div>`;
  const U = ecUyeler().filter(u => !u.gizli && ecAktif(u, sec.slice(0, 7))),
    benK = (ben || {}).key,
    X = U.map(u => ({ u, x: uGun(u, sec) }));
  const satir = o =>
    `<button type="button" class="u-kisi${o.u.key === benK ? " ben" : ""}" data-act="ecSec" data-k="${esc(o.u.key)}" data-t="${sec}"${rw ? "" : " disabled"}>${uAv(o.u)}<span class="u-li-m"><strong>${esc(o.u.ad)}${o.u.key === benK ? ' <em class="u-siz">siz</em>' : ""}</strong><small>${o.x ? esc(o.x.etiket) + (o.x.saat ? " · " + esc(o.x.saat) : "") : rw ? "Kayıt yok · eklemek için dokunun" : "Kayıt yok"}</small></span>${o.x ? uCip(o.x, o.u.key) : ""}</button>`;
  const grup = (baslik, L) =>
    L.length ? `<p class="u-alt">${baslik} <span>${L.length}</span></p><div class="u-kisiler">${L.map(satir).join("")}</div>` : "";
  const nb = X.filter(o => o.x && o.x.tip === "nobet");
  const unv = [...new Set(nb.map(o => o.u.unvan || ""))];
  let ic = unv.map(g => grup("Nöbet" + (g ? " · " + esc(g) : ""), nb.filter(o => (o.u.unvan || "") === g))).join("");
  ic += grup("Gündüz", X.filter(o => o.x && o.x.tip === "mesai"));
  ic += grup("İzinli / raporlu", X.filter(o => o.x && o.x.tip === "izin"));
  ic += grup("Yazılı, gelmez", X.filter(o => o.x && o.x.tip === "yz"));
  const bos = X.filter(o => !o.x);
  if (!ic) ic = `<p class="u-not">Bu gün çizelgede kimse yok.</p>`;
  if (bos.length)
    ic += `<details class="u-bosk"${S.ecSel && bos.some(o => o.u.key === S.ecSel.k) ? " open" : ""}><summary>Kaydı olmayanlar (${bos.length})</summary><div class="u-kisiler">${bos.map(satir).join("")}</div></details>`;
  h += `<section class="u-kart u-gun">${ic}</section>`;
  if (rw && S.ecSel && S.ecSel.t === sec) h += `<div class="u-form">${ecFormHTML(U)}</div>`;
  return h;
}
function uTakvimHTML(ben) {
  const ay = S.ecAy,
    [y, m] = ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate(),
    bug = gzToday(),
    ilk = ecWd(`${ay}-01`),
    tam = kulHak("nb");
  let h = `<section class="u-kart u-takvim" style="${kisiStil(ben.key)}"><div class="u-tk-bas">${EC_GUN.map(g => `<span>${g}</span>`).join("")}</div><div class="u-tk">`;
  for (let i = 0; i < ilk; i++) h += `<span class="u-tk-g bos"></span>`;
  for (let d = 1; d <= n; d++) {
    const t = `${ay}-${String(d).padStart(2, "0")}`,
      x = uGun(ben, t),
      w = ecWd(t);
    h += `<button type="button" class="u-tk-g${t === bug ? " bug" : ""}${w >= 5 || ecTatil(t) ? " hs" : ""}${x ? " " + x.tip + (x.tur ? " t-" + x.tur : "") : ""}" data-act="uTakvimGun" data-t="${t}"${tam ? "" : " disabled"} title="${esc(uTarihUzun(t))}${x ? " · " + esc(x.etiket) + (x.saat ? " " + esc(x.saat) : "") : ""}"><b>${d}</b>${x ? `<i>${esc(x.kisa)}</i>` : ""}</button>`;
  }
  h += `</div><div class="u-lej"><span><i class="u-cip nobet">N</i>Nöbet</span><span><i class="u-cip mesai">G</i>Gündüz</span><span><i class="u-cip izin t-y">Yİ</i>İzin / rapor</span><span><i class="u-cip yz">Y</i>Yazılı, gelmez</span></div></section>`;
  const o = ecOzet(ben, ay),
    /* pazar tek çalışanın yazılıp gelmediği ertesi pazar da nöbet sayılır */
    yz = Array.from({ length: n }, (_, i) => ecGun(ben.key, ecT(ay, i + 1))).filter(g => g && g.yz && !EC_YOK.includes(g.tur)).length;
  h += `<div class="u-stat"><div><b>${o.nb}${yz ? `<small>+${yz}</small>` : ""}</b><span>Nöbet${yz ? " + pazar hakkı" : ""}</span></div><div><b>${o.nbh}</b><span>Hafta sonu</span></div><div><b>${ecSa(o.pl)}</b><span>Saat</span></div><div><b>${o.izn}</b><span>İzin günü</span></div></div>`;
  return h;
}

/* ---------- Talepler, İzin, Yönetim ---------- */
function uTalepHTML() {
  const ben = uBen(),
    tam = kulHak("nb");
  S.ndBolAc = true;
  let h = "";
  if (ben && S._cw) {
    let n = 0;
    try {
      n = ndSecenek(ben.key).length;
    } catch (_) {}
    h += `<div class="u-hizli"><button type="button" class="u-hz" data-act="ndYeni"${n ? "" : " disabled"}><span class="u-hz-i">${uSvg(U_IC.takas)}</span><strong>Nöbet değişimi</strong><small>${n ? "Nöbetini bir arkadaşınla değiş" : "Değiştirilebilir nöbetin yok"}</small></button><button type="button" class="u-hz${S.ntAc ? " on" : ""}" data-act="ntAc" aria-expanded="${!!S.ntAc}"><span class="u-hz-i">${uSvg(U_IC.takvim)}</span><strong>Yıllık izin / boş gün</strong><small>${esc(ntAyBilgi().ad)} için</small></button></div>`;
    if (S.ntAc) h += ntPanelHTML();
    h += ntTaleplerimHTML(ben);
    h += pzKartHTML(ben);
  }
  h += ndHTML(tam ? { uygulama: true } : { kompakt: true, uygulama: true }) || "";
  if (!h)
    h = `<section class="u-kart u-bos">${uSvg(U_IC.talep)}<p>Henüz talep yok.</p></section>`;
  return h;
}
function uIzinHTML() {
  S.izAcik = true;
  let h = "";
  try {
    h = izHTML(izHepsi() ? { uygulama: true } : { kendi: true, uygulama: true });
  } catch (_) {}
  return h || `<section class="u-kart u-bos">${uSvg(U_IC.izin)}<p>İzin bakiyeniz henüz girilmedi. Nöbet sorumlusu girdiğinde burada görünür.</p></section>`;
}
function uYonetimHTML() {
  S.kulO = true;
  return kulPanelHTML() || "";
}

/* ---------- sayfa: önceki nbPageHTML'in yerine geçer ---------- */
nbPageHTML = function () {
  if (girisGerek()) return "";
  const s = uSekme();
  let h = "";
  try {
    h =
      s === "hazirla"
        ? uHazirlaHTML()
        : s === "nobetlerim"
        ? uNobetlerimHTML()
        : s === "cizelge"
        ? uCizelgeHTML()
        : s === "talep"
          ? uTalepHTML()
          : s === "izin"
            ? uIzinHTML()
            : s === "yonetim"
              ? uYonetimHTML()
              : uAnaHTML();
  } catch (e) {
    console.error(e);
    h = `<div class="empty">Bu ekran gösterilemedi; sayfayı yenileyin.</div>`;
  }
  return `<div class="u-ekran u-e-${s}">${h}</div><p class="u-imza">Nöbet Çizelgesi · Hazırlayan: Dr. Rıfat Serttaş – İşyeri Hekimi</p>`;
};

/* ---------- üst çubuk, alt menü, hesap menüsü ---------- */
const U_BASLIK = {
  ana: ["Ana sayfa", "Bugünün nöbetçileri ve bekleyen işler"],
  hazirla: ["Liste hazırlama", "Ayın listesi, talepler ve denetim"],
  nobetlerim: ["Nöbetlerim", "Yaklaşan nöbetler ve ay takvimi"],
  cizelge: ["Nöbet çizelgesi", "Gün, ay ve yıl görünümü"],
  talep: ["Talepler", "Nöbet değişimi, yıllık izin ve boş gün"],
  izin: ["Yıllık izin", "Hak edilen, kullanılan ve kalan günler"],
  yonetim: ["Yönetim", "Kullanıcılar, gruplar ve yetkiler"]
};
/* geniş ekranda sol menünün üstü (marka, hızlı işlemler) ve altı (bugün nöbette); telefonda gizli */
function uYanUst(L, bt, n) {
  const var_ = k => L.some(x => x[0] === k),
    d = (c, act, ek, ic, ad, say) => `<button type="button" class="ys-d ${c}" data-act="${act}"${ek}>${uSvg(ic, 2.1)}<span>${ad}</span>${say ? `<kbd>${say}</kbd>` : ""}</button>`;
  let h = `<button type="button" class="ys-m" data-act="nbUst"><span class="ab-marka">${uSvg(U_IC.nobetlerim, 2.1)}</span><span><small>SAĞLIK BİRİMİ</small><b>Nöbet Çizelgesi</b></span></button>`;
  if (var_("hazirla")) h += `<div class="ys-h">${d("yes", "uSekme", ' data-s="hazirla"', U_IC.takvim, "Onaylar", bt + n)}${d("mav", "uYerDegis", "", U_IC.takas, "Değiştir")}</div>`;
  else if (uBen() && S._cw) h += `<div class="ys-h">${d("yes", "uBosGun", "", U_IC.takvim, "İzin iste")}${d("mav", "uDegis", "", U_IC.takas, "Değişim")}</div>`;
  return h;
}
function uYanAlt() {
  if (!kulHak("nb")) return "";
  const bug = gzToday(),
    N = ecUyeler().filter(u => !u.gizli && ecAktif(u, bug.slice(0, 7)) && (uGun(u, bug) || {}).tip === "nobet");
  return `<div class="ys-k"><small>BUGÜN NÖBETTE</small>${N.length ? N.map(u => `<p><b>${esc(u.ad)}</b><span>${esc((u.unvan || "").split(" ")[0])}</span></p>`).join("") : `<p><b>${!S.loaded ? "Yükleniyor…" : yayinGizli(gzToday()) ? "Liste yayınlanmadı" : "Kayıt yok"}</b></p>`}</div>`;
}
function uKabuk() {
  const nav = document.getElementById("altmenu"),
    mn = document.getElementById("u-menu"),
    av = document.getElementById("ab-hesap"),
    bas = document.getElementById("ab-baslik"),
    alt = document.getElementById("brand-sub");
  let c = null,
    g = true;
  try {
    c = kulCur();
    g = !!girisGerek();
  } catch (_) {}
  const acik = !!c && !g && !S.noDb;
  document.documentElement.classList.toggle("u-acik", acik);
  if (!acik) {
    if (nav) nav.hidden = true;
    if (av) av.hidden = true;
    if (mn) mn.hidden = true;
    return;
  }
  const L = uSekmeler(),
    s = uSekme();
  let n = 0;
  try {
    n = ndBekleyen();
  } catch (_) {}
  const bt = ylBekleyen();
  document.documentElement.dataset.sekme = s;
  document.documentElement.classList.toggle("u-genis", (s === "cizelge" && S.cGor !== "gun") || s === "hazirla" || s === "yonetim" || (s === "izin" && izHepsi()));
  if (nav) {
    nav.hidden = false;
    nav.innerHTML = uYanUst(L, bt, n) + L.map(
      ([k, a]) =>
        `<button type="button" class="am-b${k === s ? " on" : ""}" data-act="uSekme" data-s="${k}"${k === s ? ' aria-current="page"' : ""}><span class="am-i">${uSvg(U_IC[k])}${k === "talep" && n ? `<i class="am-r">${n}</i>` : k === "hazirla" && bt ? `<i class="am-r">${bt}</i>` : ""}</span><span>${a}</span></button>`
    ).join("") + uYanAlt();
  }
  const bb = U_BASLIK[s] || U_BASLIK.ana;
  if (bas) bas.textContent = bb[0];
  if (alt) alt.textContent = bb[1];
  if (av) {
    av.hidden = false;
    av.textContent = uBas(uAd());
    av.setAttribute("aria-expanded", String(!!S.uMenu));
  }
  if (mn) {
    mn.hidden = !S.uMenu;
    if (S.uMenu)
      mn.innerHTML = `<div class="um-arka" data-act="uMenu"></div><div class="um-p" role="dialog" aria-label="Hesap">
        <div class="um-k"><span class="u-av b">${esc(uBas(uAd()))}</span><div><strong>${esc(uAd())}</strong><small>${esc(uRol())} · <span class="mono">${esc(c.ad)}</span></small></div></div>
        <button type="button" class="um-b" data-act="zmTg">${uSvg(U_IC.yazi)}Yazı boyutu</button>
        <a class="um-b" href="kilavuz.html">${uSvg(U_IC.kitap)}Kullanım kılavuzu</a>
        <button type="button" class="um-b dng" data-act="cikTg">${uSvg(U_IC.cikis)}Çıkış yap</button></div>`;
  }
  /* gün şeridinde seçili günü ortala (yalnız seçim değişince) */
  if (s === "cizelge" && S.cGor === "gun" && S._uSerit !== S.uGun + "|" + S.ecAy) {
    S._uSerit = S.uGun + "|" + S.ecAy;
    requestAnimationFrame(() => {
      const e = document.querySelector(".u-serit .u-sg.on"),
        p = e && e.parentElement;
      if (p) p.scrollLeft = e.offsetLeft - p.clientWidth / 2 + e.clientWidth / 2;
    });
  }
}
{
  const _r = render;
  render = function () {
    _r.apply(this, arguments);
    try {
      uKabuk();
    } catch (e) {
      console.error(e);
    }
  };
}
Object.assign(GIRACT, {
  uSekme(b) {
    /* alt menüden / kısayoldan Çizelge'ye gelince hep Gün görünümüyle açılır */
    if (b.dataset.s === "cizelge" && S.tab !== "cizelge") S.cGor = "gun";
    uSekmeGit(b.dataset.s);
  },
  uGor(b) {
    S.cGor = b.dataset.v;
    S.ecSel = null;
    S.ecF = null;
    render();
  },
  uGunSec(b) {
    S.uGun = b.dataset.t;
    S.ecSel = null;
    S.ecF = null;
    render();
  },
  uTakvimGun(b) {
    if (!kulHak("nb")) return;
    S.uGun = b.dataset.t;
    S.cGor = "gun";
    uSekmeGit("cizelge");
  },
  uTakvimeGit() {
    uSekmeGit(uSekmeler().some(x => x[0] === "nobetlerim") ? "nobetlerim" : "cizelge");
  },
  uAnaGun(b) {
    S.anaGun = b.dataset.v === "yarin" ? "yarin" : "bugun";
    render();
  },
  /* yönetici: yıl görünümünde güne dokunup yer değiştirir */
  uYerDegis() {
    S.cGor = "yil";
    uSekmeGit("cizelge");
  },
  uDegis(b) {
    uSekmeGit("talep");
    GIRACT.ndYeni(b);
  },
  uBosGun() {
    S.ntAc = true;
    ntAcikAy();
    uSekmeGit("talep");
  },
  uMenu() {
    S.uMenu = !S.uMenu;
    uKabuk();
  },
  /* eski "Kullanıcılar ve şifreler" düğmesi: Yönetim ekranına götürür */
  kulGit() {
    uSekmeGit("yonetim");
  },
  /* eski "Nöbetçi listesini aç" bağlantısı: Çizelge › Tablo */
  yonGit() {
    S.cGor = "tablo";
    uSekmeGit("cizelge");
  },
  /* eski "Değişim talepleri" kısayolu: Talepler ekranına götürür */
  ndGit() {
    uSekmeGit("talep");
  },
  nbUst() {
    uSekmeGit("ana");
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && S.uMenu) {
    S.uMenu = false;
    uKabuk();
  }
});
/* değişim formu yalnız Talepler ekranında çizilir: başka ekrandan (ör. Tablo araç çubuğu) açılınca oraya geç */
{
  const _ndYeni = GIRACT.ndYeni;
  GIRACT.ndYeni = function (b) {
    if (S.tab !== "talep") uSekmeGit("talep");
    return _ndYeni.apply(this, arguments);
  };
  GIRACT.uDegis = b => GIRACT.ndYeni(b);
}
/* elle düzenlemede kural uyarısı (engellemez): art arda görev, ayda 2'den fazla gün aşırı, ay geçişi kuralı */
function ecKuralUyari(key, t) {
  const u = ecUyeler().find(x => x.key === key);
  if (!u) return [];
  const M = [],
    p = ndNobet(u, t);
  if (p) {
    const [s, e] = ndArl(t, p);
    for (const k of [-2, -1, 1, 2]) {
      const t2 = ndEk(t, k),
        p2 = ndNobet(u, t2);
      if (!p2) continue;
      const [s2, e2] = ndArl(t2, p2),
        dn = k < 0 ? s - e2 : s2 - e;
      if (dn < 660) {
        M.push(
          `${u.ad}: ${ndTR(t2).slice(0, 5)} göreviyle ${dn <= 0 ? "art arda (dinlenme yok)" : "arada yalnız " + ecSa(dn) + " saat dinlenme (en az 11)"}.`
        );
        break;
      }
    }
  }
  /* 6 günlük izin ve günlük kişi sayısı (otomatik liste kurallarıyla aynı) */
  try {
    if (p && p.nb) {
      const s = ndYzBosluk(u, t, null);
      if (s) M.push(`${u.ad}: ${ndTR(s).slice(0, 5)} pazarı yazılı-gelmez; ${ndTR(t).slice(0, 5)} nöbeti 6 günlük iznini bozuyor.`);
    }
    if (p && p.nb && ntOnayli(u.key, t)) M.push(`${u.ad}: ${ndTR(t).slice(0, 5)} onaylı boş günü; elle yazdığınız nöbet geçerli sayılır.`);
    const g = typeof LO_GRUP !== "undefined" && LO_GRUP.find(x => norm(x.unvan) === norm(u.unvan));
    if (g) {
      const gerek = g.pazar && ecWd(t) === 6 ? 1 : g.gun,
        var_ = ndGrupU(u).filter(x => ecAktif(x, t.slice(0, 7)) && (ndNobet(x, t) || {}).nb).length;
      if (var_ !== gerek) M.push(`${ndTR(t).slice(0, 5)}: ${g.unvan} için ${var_} kişi nöbette (olması gereken ${gerek}).`);
    }
  } catch (_) {}
  for (const ay of new Set([t.slice(0, 7), ndEk(t, 2).slice(0, 7)])) {
    const n = ndGa(u, ay, null);
    if (n > gaSinir(key, ay)) M.push(`${u.ad}: ${AYLAR[+ay.slice(5) - 1]} ayında ${n} kez gün aşırı (en fazla ${gaSinir(key, ay)}).`);
    const z = ecGaGecis(ndGaL(u, ay, null));
    if (z && gaSinir(key, ay) <= 2) M.push(`${u.ad}: ay geçişindeki gün aşırının ardından ${ndTR(ecT(ay, z[2])).slice(0, 5)} nöbeti de gün aşırı.`);
  }
  return [...new Set(M)];
}
/* gün kaydedilince de temizlenince de: pazar hakkı gerçekten çalışana geçer, kural uyarısı verilir */
for (const ad of ["ecKaydet", "ecSil"]) {
  const _f = GIRACT[ad];
  GIRACT[ad] = function () {
    const sel = S.ecSel ? { ...S.ecSel } : null;
    const r = _f.apply(this, arguments);
    /* form hâlâ açıksa kayıt yapılmamıştır */
    const u = sel && ecUyeler().find(x => x.key === sel.k),
      devir = sel && !S.ecSel && ylGrupMu(u) ? ylPazarDevir(sel.t) : null;
    if (devir) render();
    if (sel && !S.ecSel)
      setTimeout(() => {
        let m = [];
        try {
          m = ecKuralUyari(sel.k, sel.t);
        } catch (_) {}
        const bilgi = devir ? `${ndTR(ndEk(sel.t, 7)).slice(0, 5)} pazarının yazılı-gelmez hakkı ${devir.ad} adına geçti. ` : "";
        if (m.length) toast(`${bilgi}Uyarı: ${m.join(" ")}${ylGrupMu(u) && sel.t > gzToday() && m.some(x => !x.includes("onaylı boş günü")) ? " Hazırla › Liste denetimi'nden tek seferde düzeltebilirsiniz." : ""}`);
        else if (bilgi) toast(bilgi.trim());
      }, 60);
    return r;
  };
}

/* Hazırla ekranı: 15-yillik-liste.js (uHazirlaHTML) */
Object.assign(GIRACT, {
  hzCizelge(b) {
    S.ecAy = b.dataset.ay;
    S.cGor = "tablo";
    uSekmeGit("cizelge");
  },
  hzEkip() {
    S.cGor = "tablo";
    S.ecUP = true;
    uSekmeGit("cizelge");
  }
});
/* talep son günü (ekipAyar/genel.ntSon): nöbet sorumlusu ya da yönetici */
document.addEventListener("change", e => {
  if (e.target.dataset.ntson === undefined || !ecYazar()) return;
  const v = Math.max(1, Math.min(28, parseInt(e.target.value, 10) || NT_SON));
  S.ekA = { ...(S.ekA || {}), ntSon: v };
  enqueue("ekipAyar/genel", () => S.db.doc("ekipAyar/genel").set({ ntSon: v }, { merge: true }));
  render();
  toast(`Sonraki ayın talepleri artık her ayın ${v}. gününe kadar toplanır.`);
});

/* ---------- Ana sayfaya role göre kartlar ---------- */
function uRolKartHTML() {
  const c = kulCur();
  if (!c) return "";
  let h = "";
  if (ecYazar()) {
    const bt = btKuyruk().filter(r => !btKendi(r)).length,
      /* yayın uyarısı simgedeki sayıya girer ama denetim sorunu değildir: ayrı söylenir */
      ac = ylHazir() && ylYonetici() && yayinBilgi().acele,
      dol = ylHazir() && ylSuresiDoldu(),
      kd = ylBekleyen() - bt - (ac && ylDenetim() ? 1 : 0) - (dol ? 1 : 0),
      son = ylSonGun();
    h += `<button type="button" class="u-kart u-sira hz-kisa" data-act="uSekme" data-s="hazirla"><span class="u-hz-i">${uSvg(U_IC.hazirla)}</span><span class="u-li-m"><strong>${dol ? `${ntAyAd(ylSiradaki())} listesi kurulabilir` : bt ? `${bt} talep karar bekliyor` : "Nöbet listesini hazırla"}</strong><small>${!ylHazir() ? "Kayıtlar yükleniyor…" : son ? `Liste ${ndTR(son)} tarihine kadar hazır${kd > 0 ? ` · denetimde ${kd} sorun var` : ""}${ac ? " · personelin gördüğü liste bitiyor, yayınlayın" : ""}` : "Henüz liste yok"}</small></span>${uSvg(U_IC.sag, 2.2)}</button>`;
  }
  if (kulYon(c)) {
    const L = kulL(),
      bek = L.filter(u => u.bekliyor);
    h += `<button type="button" class="u-kart u-sira" data-act="uSekme" data-s="yonetim"><span class="u-hz-i">${uSvg(U_IC.yonetim)}</span><span class="u-li-m"><strong>${L.length} kullanıcı</strong><small>${bek.length ? `${bek.length} kişi henüz kaydolmadı` : "Herkes kaydoldu"}</small></span>${uSvg(U_IC.sag, 2.2)}</button>`;
  }
  return h;
}
