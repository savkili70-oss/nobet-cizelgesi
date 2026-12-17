/* Nöbet Çizelgesi · 01-temel.js
   Durum, yardımcılar, ölçek, şifre özeti, kullanıcılar ve yetkiler; ana çizim render().
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
try {
  document.documentElement.lang = "tr";
} catch (_) {}
/* =====================================================================================================
   Nöbet Çizelgesi (30.11.2026): gözetim sayfasındaki "Sağlık birimi · Nöbetçi listesi" bölümü ayrı sayfa olarak.
   Nöbet bölümünün ve giriş ekranının kodu gözetim sayfasındakiyle birebir aynıdır (aşağıda "birebir" diye işaretli).
   Bu sayfaya yalnızca çalışması için gereken altyapı eklendi: kayıt, kullanıcı girişi, görünüm ve kullanıcı yönetimi.
   Kayıtlar bu sayfanın kendi veritabanındadır (gözetim sayfasından kopyalandı); iki sayfa birbirini güncellemez.
   ===================================================================================================== */

/* ---------- Durum ---------- */
const S = {
  db: null,
  dbRoot: null,
  sample: null,
  loaded: false,
  noDb: false,
  arm: null,
  q: {},
  pending: false,
  giris: null,
  girisOk: false,
  isOwner: false,
  ekU: new Map(),
  ekG: new Map(),
  ndL: new Map(),
  ntL: new Map(),
  ayL: new Map(), // kurulmuş aylar (nobetAy)
  ekA: {},
  kulO: false,
  kulErr: "",
  /* Firebase */
  fbUser: null,
  authHazir: false,
  kurulu: null,
  /* baglanti: undefined yükleniyor · null hesap bir ada bağlı değil · dizge: kişinin kimliği.
     bag: (yalnız yönetici) kişi kimliği → { uid, eposta }; telefonla kaydolanda eposta yerinde numara */
  baglanti: undefined,
  bag: null,
  yetki: null,
  yetkiOk: false,
  ekAOk: false
};
const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
/* karşılaştırma için sadeleştirilmiş yazı; aynı birkaç unvan ve ad binlerce kez sorulduğu için sonuç saklanır */
const NORM = new Map();
const norm = s => {
  s = String(s || "");
  let n = NORM.get(s);
  if (n === undefined) {
    n = s.toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();
    if (NORM.size < 2000) NORM.set(s, n);
  }
  return n;
};
const kulNorm = s => norm(s).replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "");
const ICO_I =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
function patronla(m) {
  /* hitap kaldırıldı: bildirimler olduğu gibi gösterilir */
  return String(m ?? "");
  m = String(m ?? "");
  if (!m.trim() || /patron/i.test(m)) return m;
  const k = m.match(/^([\s\S]*?)([.!?…]*)\s*$/);
  return k[1] + " patron" + (k[2] || ".");
}
function toast(msg) {
  msg = patronla(msg);
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), 4200);
}
function errMsg(e) {
  const c = e && e.code;
  if (c === "quota_exceeded") return "Depolama sınırı doldu; bazı kayıtları silip tekrar deneyin.";
  if (c === "invalid_argument" || c === "permission-denied" || c === "invalid-argument")
    return "Bu kaydı değiştirme yetkiniz yok ya da kayıt geçersiz.";
  if (c === "unavailable") return "İnternet bağlantısı yok; değişiklik bağlantı gelince gönderilecek.";
  if (c === "rate_limited" || c === "resource_exhausted")
    return "Çok hızlı işlem yapıldı; birkaç saniye sonra tekrar deneyin.";
  return "Kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.";
}
/* yazma hemen verilir: Firestore aynı cihazdaki yazmaların sırasını korur. Önceki yazmanın sunucu onayı beklenseydi, çevrimdışıyken
   sıradaki yazma sonradan yapılan toplu yazmanın (ylYaz) arkasına kalıp onu ezerdi */
function enqueue(path, fn) {
  S.ndVer = (S.ndVer || 0) + 1;
  let p;
  try {
    p = Promise.resolve(fn());
  } catch (e) {
    p = Promise.reject(e);
  }
  S.q[path] = Promise.all([S.q[path], p.catch(e => toast(errMsg(e)))]);
}
let rt = null;
function schedule() {
  clearTimeout(rt);
  rt = setTimeout(maybeRender, 250);
}
function maybeRender() {
  const a = document.activeElement;
  if (
    a &&
    a.closest &&
    a.closest("#main") &&
    /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) &&
    a.type !== "checkbox" &&
    a.type !== "radio" &&
    a.type !== "file"
  ) {
    S.pending = true;
    return;
  }
  render();
}
document.addEventListener("focusout", () => {
  if (S.pending) {
    S.pending = false;
    schedule();
  }
});
const GIRACT = {};
const gzToday = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
};
const AYLAR = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık"
];
const ndTR = t => {
  const m = String(t || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
};

/* ---------- Yazı ve görsel ölçeği: küçük / orta / büyük; seçim tarayıcıda hatırlanır (gözetim sayfasındakiyle aynı) ---------- */
const ZM_S = ["k", "o", "b"],
  ZM_AD = { k: "Küçük (%90)", o: "Orta (%100)", b: "Büyük (%112)" };
function zmApply(z) {
  if (ZM_S.includes(z)) document.documentElement.dataset.zm = z;
  else delete document.documentElement.dataset.zm;
  const b = document.getElementById("zm-tg");
  if (b) {
    const cur = z || "o";
    b.dataset.tip = "Yazı boyutu: " + ZM_AD[cur] + " (değiştirmek için basın)";
    b.setAttribute("aria-label", b.dataset.tip);
  }
}
try {
  zmApply(localStorage.getItem("mtg-zm3") || "");
} catch (_) {
  zmApply("");
}
Object.assign(GIRACT, {
  zmTg() {
    const cur = document.documentElement.dataset.zm || "o",
      nx = ZM_S[(ZM_S.indexOf(cur) + 1) % 3];
    try {
      localStorage.setItem("mtg-zm3", nx);
    } catch (_) {}
    zmApply(nx);
    toast("Yazı boyutu: " + ZM_AD[nx]);
  }
});

/* ---------- Şifre özeti: Firebase sürümünde giriş Firebase Authentication ile yapılır; bu işlevler yalnız rastgele kimlik üretiminde kullanılır ---------- */
async function pwHash(pw, salt) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pw));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function pwSalt() {
  return [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join("");
}

/* ---------- Kullanıcılar ve yetkiler: kayıt biçimi gözetim sayfasındakiyle aynı (giris/ayar · kul · grup).
   Bu sayfada yalnız nöbetle ilgili sonuçları kullanılır: yönetici (kullanıcı yönetimi), görev grubu ve nöbet listesini görme düzeyi. ---------- */
const KUL_ESKI = {
  gor: ["gor", "yok", "gor", 0],
  is: ["duz", "yok", "duz", 0],
  kisi: ["yok", "duz", "yok", 0],
  hepsi: ["duz", "duz", "duz", 0],
  yon: ["duz", "duz", "duz", 1]
};
const KUL_AGAC = {
  yon: [
    ["analiz", "İstatistikler"],
    ["yplan", "Yıllık plan"],
    ["yrapor", "Yıllık rapor"],
    ["butce", "Bütçe"],
    ["proje", "Projeler"],
    ["nobet", "Nöbetçi listesi"]
  ]
};
const KUL_UST = {},
  KUL_SIRA = { yok: 0, gor: 1, duz: 2 };
Object.entries(KUL_AGAC).forEach(([t, L]) =>
  L.forEach(([k, , C]) => {
    KUL_UST[k] = t;
    (C || []).forEach(([c]) => {
      KUL_UST[c] = k;
    });
  })
);
function kulDuz(H, k) {
  if (k === "is" || k === "kisi" || k === "pn" || k === "yon") return H[k] || "yok";
  const ust = KUL_UST[k];
  if (!ust) return "yok";
  const u = kulDuz(H, ust);
  if (u === "yok") return "yok";
  const o = H.alt && H.alt[k];
  return o && KUL_SIRA[o] != null && KUL_SIRA[o] < KUL_SIRA[u] ? o : u;
}
const kulGrL = () => (Array.isArray(S.giris && S.giris.grup) ? S.giris.grup : []);
function kulGrup(u) {
  return u && u.grup ? kulGrL().find(g => g.id === u.grup) || null : null;
}
function kulNbGoc(h) {
  h = { ...(h || {}) };
  const alt = { ...(h.alt || {}) };
  if (h.nb === "gor" && (h.yon || "yok") === "yok") {
    h.yon = "gor";
    ["analiz", "yplan", "yrapor", "butce", "proje"].forEach(k => {
      if (!alt[k]) alt[k] = "yok";
    });
  }
  delete h.nb;
  if (Object.keys(alt).length) h.alt = alt;
  else delete h.alt;
  return h;
}
function kulHx(h0) {
  const h = kulNbGoc(h0),
    is = h.is || "yok";
  return {
    is,
    kisi: h.kisi || "yok",
    pn: h.pn || (is !== "yok" ? "gor" : "yok"),
    yon: h.yon || "yok",
    alt: { ...(h.alt || {}) }
  };
}
function kulH(u) {
  if (!u) return { is: "yok", kisi: "yok", pn: "yok", yon: "yok", ky: false, alt: {} };
  const g = kulGrup(u);
  if (g) return { ...kulHx(g.h), ky: !!u.ky };
  if (u.h) return { ...kulHx(u.h), ky: !!u.ky };
  const M = KUL_ESKI[u.yetki] || KUL_ESKI.gor;
  return { is: M[0], kisi: M[1], pn: M[0] !== "yok" ? "gor" : "yok", yon: M[2], ky: !!M[3], alt: {} };
}
const kulYon = u => !!u && kulH(u).ky;
/* BT yöneticisi: yöneticinin ve nöbet sorumlusunun bütün yetkileri. araclar/bt-yonetici.mjs ile verilir; ekrandan kaldırılamaz.
   Sunucuda ayrı bir rol değildir: yetki/liste.yon içindedir. Kendi talebini o da onaylayamaz */
const kulBt = u => !!u && u.bt === true && kulYon(u);
/* kullanıcı listesi (giris/ayar.kul); yöneticide bağlı Gmail ya da telefon (eposta) ve "henüz kaydolmadı" (bekliyor) baglanti koleksiyonundan eklenir */
function kulL() {
  const K = Array.isArray(S.giris && S.giris.kul) ? S.giris.kul : [];
  if (S._kulLc && S._kulLc.k === K && S._kulLc.d === S.bag) return S._kulLc.L;
  const L = K.map(u => {
    const o = { ...u };
    delete o.bekliyor;
    delete o.eposta;
    if (S.bag) {
      const b = S.bag.get(u.id);
      if (b) o.eposta = b.eposta;
      else o.bekliyor = true;
    }
    return o;
  });
  S._kulLc = { k: K, d: S.bag, L };
  return L;
}
/* oturum Firebase Authentication'dadır: kulSes yalnız eski kodla uyum için durur */
function kulSes() {
  if (!S.kulS) S.kulS = {};
  return S.kulS;
}
function kulCur() {
  const id = S.fbUser && S.fbUser.uid;
  return id ? kulL().find(u => u.id === id) || null : null;
}
function kulLogin() {}
/* hak: nb = tüm nöbet listesini görür · yon = yönetim tarafına girer · ky = kullanıcı yönetimi (yönetici) */
function kulHak(h) {
  if (!kulL().length) return true;
  const u = kulCur();
  if (!u) return false;
  if (kulYon(u)) return true;
  const H = kulH(u);
  if (h === "yon") return H.yon !== "yok" || ndSorKul(u);
  if (h === "ky") return H.ky;
  if (h === "nb") return kulDuz(H, "nobet") !== "yok" || ndSorKul(u);
  return false;
}
function kulSave(k, L) {
  /* bağlı Gmail ya da telefon herkesin okuduğu listeye yazılmaz; yalnız baglanti'dadır */
  L = L.map(u => {
    const o = { ...u };
    delete o.salt;
    delete o.hash;
    delete o.bekliyor;
    delete o.eposta;
    return o;
  });
  S.giris = { ...(S.giris || {}), kul: L };
  S._kulLc = null;
  S.girisOk = true;
  const d = { ...S.giris };
  enqueue("giris/ayar", () => S.dbRoot.doc("giris/ayar").set(d));
  yetkiEsitle();
}
function grpSave(G) {
  S.giris = { ...(S.giris || {}), grup: G };
  kulSave(
    "",
    kulL().map(u => ({ ...u }))
  );
}
const KUL_UNV = {
  "İşyeri hekimi": ["duz", "duz", "duz", 1],
  "İşyeri hemşiresi": ["yok", "duz", "gor", 0],
  "Diğer sağlık personeli (DSP)": ["yok", "duz", "gor", 0],
  "Paramedik / ATT": ["yok", "duz", "yok", 0],
  "İSG uzmanı": ["duz", "yok", "duz", 0],
  Diyetisyen: ["yok", "duz", "yok", 0],
  Fizyoterapist: ["yok", "duz", "yok", 0],
  "İşveren / yönetici": ["gor", "yok", "gor", 0],
  "Sekreter / idari personel": ["gor", "yok", "yok", 0]
};
const kulUnvDL = () =>
  `<datalist id="kul-unv">${Object.keys(KUL_UNV)
    .map(u => `<option value="${esc(u)}">`)
    .join("")}</datalist>`;
/* düzenleme: nöbet listesini nöbet sorumlusu ve yönetici düzenler (ecYazar) */
Object.defineProperty(S, "canWrite", {
  configurable: true,
  enumerable: true,
  get() {
    return ecYazar();
  },
  set(v) {
    S._cw = v;
  }
});
/* ana çizim: #main'i durumdan (S) yeniden çizer. Sonraki dosyalar bu işlevi sarar (giriş denetimi, üst çubuk düğmeleri); bu yüzden burada tanımlıdır. */
function render() {
  {
    const b = $("#brand-sub");
    if (b) {
      let c = null;
      try {
        c = kulCur();
      } catch (_) {}
      b.textContent = "Sağlık birimi · nöbet ve çalışma çizelgesi" + (c ? " · " + c.ad : "");
    }
  }
  const m = $("#main");
  if (!m) return;
  m.innerHTML = S.noDb
    ? `<div class="empty">Veritabanına bağlanılamadı. Sayfa Firebase Hosting üzerinden açılmalı ya da js/ayar.js içinde NOBET_FIREBASE tanımlanmalı (KURULUM.md).</div>`
    : !S.loaded
      ? `<div class="empty">Kayıtlar yükleniyor…</div>`
      : nbPageHTML();
}
