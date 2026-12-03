/* Nöbet Çizelgesi · 07-giris.js
   Giriş ekranı: kullanıcı adı/şifre, ilk kurulum, şifre değiştirme.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ===================== Giriş ekranı · gözetim sayfasından birebir (yalnız işyeri listesini bekleme koşulu çıkarıldı) ===================== */
/* Firebase sürümü: oturum Firebase Authentication'dadır.
   bekle: yükleniyor · kur: hiç kullanıcı yok, ilk yönetici oluşturulur · gir: giriş formu
   yok: Firebase'de oturum var ama kullanıcı listesinde değil (silinmiş) · degis: ilk girişte şifre değiştirme */
function girisGerek() {
  if (S.noDb) return false;
  if (!S.authHazir) return "bekle";
  if (!S.fbUser) return S.kurulu === false ? "kur" : S.kurulu == null ? "bekle" : "gir";
  if (S.kuruluyor || !S.girisOk) return "bekle";
  const c = kulCur();
  if (!c) return "yok";
  return c.sifreDegis || S.sifreModu ? "degis" : false;
}
/* giriş kartı: kullanıcı adı ve şifre alanları açılışta doğrudan, aydınlık hâliyle gelir */
const grAz = () => {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (_) {
    return false;
  }
};
const GR_IK = {
  kul: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>',
  kilit:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10.5" width="16" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  goz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  gozK: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  unv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5h6v2M3 13h18"/></svg>'
};
/* giriş: solda marka paneli (uygulamayı tanıtır), sağda form kartı; telefonda üst üste */
function grSahneHTML() {
  const ik = d =>
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
    renk = i => `oklch(64% 0.15 ${Math.round((i * 137.508 + 8) % 360)})`,
    G = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"],
    K = [[0, 1], [2, 3], [4, 5], [6, 0], [1, 2], [3, 4], [5]],
    bg = (new Date().getDay() + 6) % 7,
    hafta = G.map((g, i) => `<div${i === bg ? ' class="bug"' : ""}><span>${g}</span>${K[i].map(k => `<i style="--k:${renk(k)}"></i>`).join("")}</div>`).join(""),
    kil = s => `<a class="gr-kil${s}" href="kilavuz.html" target="_blank" rel="noopener">${ik('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>')}Kullanım kılavuzu</a>`;
  return `<div class="gr-sahne gr-yalin gr-yeni"><div class="gr-dz">
    <div class="gr-marka">
      <div class="gr-marka-ust"><div class="gr-logo">${ik('<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="M9 12h6M12 9v6"/>')}</div><span>Sağlık birimi</span></div>
      <h2>Nöbet <em>Çizelgesi</em></h2>
      <p>Nöbet listesi, değişim ve boş gün talepleri tek yerde. Herkes kendi rengiyle; kim nöbette bir bakışta.</p>
      <div class="gr-hafta" aria-hidden="true">${hafta}</div>
      <ul class="gr-ozl">
        <li><span>${ik('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>')}</span><div><b>Bugünün nöbetçileri</b><small>Ana sayfada kim nöbette, kim gündüzde, kim izinde.</small></div></li>
        <li><span>${ik('<path d="M7 7h11l-3-3M17 17H6l3 3"/>')}</span><div><b>Nöbet değişimi</b><small>Arkadaşınıza teklif edin; kabul edince sorumlu onaylar.</small></div></li>
        <li><span>${ik('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>')}</span><div><b>Boş gün talebi</b><small>Gelecek ay için gerekçesiyle isteyin; liste kurallara göre oluşur.</small></div></li>
      </ul>
      ${kil("")}
    </div>
    <div class="gr-k"></div>
    ${kil(" gr-kil-alt")}
  </div></div>`;
}
/* lamba kartı hedefler: başın açısı, kartın ortasına bakacak şekilde hesaplanır; aynı açı kartın üzerindeki ışık/gölge maskesine de verilir */
function grYak(el, on, o) {
  if (!el) return;
  on = !!on;
  el.classList.toggle("isik", on);
  const b = el.querySelector(".gr-ip");
  if (b) {
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? "Lambayı söndür" : "Lambayı yak");
  }
  if (on && o && o.odak) {
    let dok = false;
    try {
      dok = matchMedia("(pointer:coarse)").matches;
    } catch (_) {}
    if (!dok)
      setTimeout(() => {
        if (!el.isConnected || !el.classList.contains("isik")) return;
        const u = document.getElementById("gr-un"),
          p = document.getElementById("gr-pw"),
          h = u && !u.value ? u : p && !p.value ? p : null;
        if (h) h.focus({ preventScroll: true });
      }, 450);
  }
}
function grSahneKur(el) {
  el.classList.add("isik");
}
function grSalla() {
  if (grAz()) return;
  const c = document.querySelector("#giris .gr-c");
  if (c && c.animate)
    c.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-9px)" },
        { transform: "translateX(7px)" },
        { transform: "translateX(-4px)" },
        { transform: "translateX(0)" }
      ],
      { duration: 360, easing: "ease-out" }
    );
}
function girisGate() {
  let el = document.getElementById("giris");
  const g = girisGerek();
  if (el && el.classList.contains("cikis")) {
    if (!g) return;
    el.remove();
    el = null;
  }
  if (!g) {
    document.documentElement.classList.remove("giris-on");
    if (el) {
      if (grAz() || !el.querySelector(".gr-sahne")) el.remove();
      else {
        el.classList.add("cikis");
        setTimeout(() => el.remove(), 500);
      }
    }
    return;
  }
  if (!el) {
    el = document.createElement("div");
    el.id = "giris";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Giriş");
    if (S._grGel) {
      el.classList.add("gr-gel");
      S._grGel = 0;
    }
    document.body.appendChild(el);
  }
  if (!el.querySelector(".gr-sahne")) {
    el.innerHTML = grSahneHTML();
    grSahneKur(el);
  }
  document.documentElement.classList.add("giris-on");
  const um = g === "gir" && S.girisMod === "unut",
    K = el.querySelector(".gr-k");
  const key = g + "|" + (um ? "u" : "") + "|" + (S.girisErr || "") + "|" + (S.girisMsg || "");
  if (el.dataset.k === key) {
    const bt = K.querySelector("#gr-f .gr-b");
    if (bt) bt.disabled = !!S.girisBusy;
    return;
  }
  el.dataset.k = key;
  const yan = el.classList.contains("isik");
  const ust = `<div class="gr-ust"><div class="gr-m"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="M9 12h6M12 9v6"/></svg></div><span class="gr-ey">Nöbet Çizelgesi · Sağlık birimi</span></div>`;
  if (um) {
    if (!yan) grYak(el, true);
    const L = kulL();
    K.innerHTML = false
      ? `<form class="gr-c" id="gr-r">${ust}<h1>Şifre sıfırlama</h1><p class="muted">Sayfa sahibi olarak bir kullanıcının şifresini yenileyebilirsiniz.</p>
    <label class="fld"><span>Kullanıcı</span><select class="in" id="gr-ru">${L.map(u => `<option value="${esc(u.id)}">${esc(u.ad)}${kulYon(u) ? " · yönetici" : ""}</option>`).join("")}</select></label>
    <label class="fld"><span>Yeni şifre</span><input class="in" type="password" id="gr-rp" autocomplete="new-password" required></label>
    <label class="fld"><span>Yeni şifre tekrar</span><input class="in" type="password" id="gr-rp2" autocomplete="new-password" required></label>
    ${S.girisErr ? `<p class="gr-e" role="alert">${esc(S.girisErr)}</p>` : ""}<button class="btn pri gr-b" type="submit">Şifreyi değiştir</button><button class="btn gr-l" type="button" data-gr="geri">← Girişe dön</button></form>`
      : `<div class="gr-c">${ust}<h1>Şifremi unuttum</h1><p>Şifrenizi unuttuysanız <b>yöneticinize</b> haber verin; şifreniz sıfırlanınca yeniden <b>kullanıcı adınızla</b> girer ve yeni şifrenizi belirlersiniz.</p><p class="muted">Kullanıcı adınız ad.soyad biçimindedir, Türkçe harf kullanılmaz (ör. ayse.yilmaz).</p><button class="btn gr-l" type="button" data-gr="geri">← Girişe dön</button></div>`;
    setTimeout(() => document.getElementById("gr-rp")?.focus(), 30);
    return;
  }
  if (g === "yok") {
    if (!yan) grYak(el, true);
    K.innerHTML = `<div class="gr-c">${ust}<h1>Erişim yok</h1><p>Bu hesap kullanıcı listesinde bulunmuyor ya da erişimi kaldırılmış. Bir yöneticiye başvurun.</p>${S.girisErr ? `<p class="gr-e" role="alert">${esc(S.girisErr)}</p>` : ""}<button class="btn gr-l" type="button" data-gr="cik">Çıkış</button></div>`;
    return;
  }
  const kur = g === "kur";
  if (g === "degis") {
    if (!yan) grYak(el, true);
    const c = kulCur(),
      gonullu = !!S.sifreModu && !(c && c.sifreDegis);
    K.innerHTML = `<form class="gr-c" id="gr-d">${ust}<h1>${gonullu ? "Şifrenizi değiştirin" : "Şifrenizi belirleyin"}</h1><p class="muted">${gonullu ? "Yeni şifrenizi iki kez yazın." : `Hoş geldiniz${c ? ", " + esc(c.ad) : ""}. İlk şifreniz kullanıcı adınızdı; kendinize yeni bir şifre belirleyin. Bundan sonra bu şifreyle girersiniz.`}</p>
    <label class="fld"><span>Yeni şifre <small class="muted">(en az 6 karakter)</small></span><input class="in" type="password" id="gr-dp" autocomplete="new-password" required></label>
    <label class="fld"><span>Yeni şifre tekrar</span><input class="in" type="password" id="gr-dp2" autocomplete="new-password" required></label>
    ${S.girisErr ? `<p class="gr-e" role="alert">${esc(S.girisErr)}</p>` : ""}<button class="btn pri gr-b" type="submit">Şifreyi kaydet${gonullu ? "" : " ve devam et"}</button><button class="btn gr-l" type="button" data-gr="${gonullu ? "vazgec" : "cik"}">${gonullu ? "Vazgeç" : "Çıkış"}</button></form>`;
    setTimeout(() => document.getElementById("gr-dp")?.focus(), 30);
    return;
  }
  K.innerHTML =
    g === "bekle"
      ? `<div class="gr-c">${ust}<h1>Nöbet Çizelgesi</h1><p class="muted">Yükleniyor…</p></div>`
      : `<form class="gr-c" id="gr-f" autocomplete="on">${ust}<h1>${kur ? "İlk kullanıcı" : "Hoş geldiniz"}</h1><p class="muted">${kur ? "Henüz kullanıcı tanımlı değil. İlk kullanıcıyı (tam yetkili) oluşturun; bundan sonra sayfa her açıldığında kullanıcı adı ve şifre sorulur." : "Nöbetlerinizi görmek için hesabınızla giriş yapın."}</p>
    <div class="gr-a"><label for="gr-un">Kullanıcı adı</label><div class="gr-in">${GR_IK.kul}<input class="in" id="gr-un" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Kullanıcı adınız" required></div></div>
    <div class="gr-a"><div class="gr-al"><label for="gr-pw">Şifre</label>${g === "gir" ? `<button class="gr-unut" type="button" data-gr="unut">Şifremi unuttum</button>` : ""}</div><div class="gr-in goz">${GR_IK.kilit}<input class="in" type="password" id="gr-pw" name="password" autocomplete="${kur ? "new-password" : "current-password"}" placeholder="Şifreniz" required><button class="gr-goz" type="button" aria-label="Şifreyi göster" aria-pressed="false">${GR_IK.goz}</button></div></div>
    ${kur ? `<div class="gr-a"><label for="gr-pw2">Şifre tekrar</label><div class="gr-in">${GR_IK.kilit}<input class="in" type="password" id="gr-pw2" autocomplete="new-password" required></div></div><div class="gr-a"><label for="gr-unv">Unvan</label><div class="gr-in">${GR_IK.unv}<input class="in" id="gr-unv" list="kul-unv" value="İşyeri hekimi"></div>${kulUnvDL()}</div>` : ""}
    ${S.girisErr ? `<p class="gr-e" role="alert">${esc(S.girisErr)}</p>` : ""}${S.girisMsg ? `<p class="gr-ok" role="status">${esc(S.girisMsg)}</p>` : ""}
    <button class="btn pri gr-b" type="submit"${S.girisBusy ? " disabled" : ""}>${kur ? "Kullanıcı oluştur ve gir" : "Giriş"}<span class="ok" aria-hidden="true">→</span></button>
    <p class="gr-n">${kur ? "Bu kişi yönetici olur; diğer kullanıcıları sonra o ekler." : "İlk girişte şifreniz kullanıcı adınızdır; giriş yapınca yenisini belirlemeniz istenir."}</p></form>`;
  if (yan)
    setTimeout(() => {
      const u = document.getElementById("gr-un");
      if (u && !u.value) u.focus();
    }, 30);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#giris .gr-goz");
  if (!b) return;
  e.preventDefault();
  const ac = b.getAttribute("aria-pressed") !== "true";
  ["gr-pw", "gr-pw2"].forEach(id => {
    const i = document.getElementById(id);
    if (i) i.type = ac ? "text" : "password";
  });
  b.setAttribute("aria-pressed", String(ac));
  b.setAttribute("aria-label", ac ? "Şifreyi gizle" : "Şifreyi göster");
  b.innerHTML = ac ? GR_IK.gozK : GR_IK.goz;
});
document.addEventListener("submit", async e => {
  if (e.target.id !== "gr-f") return;
  e.preventDefault();
  const g = girisGerek(),
    ad = String(document.getElementById("gr-un")?.value || "")
      .trim()
      .replace(/\s+/g, " "),
    pw = String(document.getElementById("gr-pw")?.value || "");
  if (g === "kur") {
    const pw2 = String(document.getElementById("gr-pw2")?.value || "");
    const er = !ad
      ? "Kullanıcı adını yazın."
      : pw.length < 6
        ? "Şifre en az 6 karakter olmalı."
        : pw !== pw2
          ? "Şifreler aynı değil."
          : "";
    if (er) {
      S.girisErr = er;
      girisGate();
      return;
    }
    const unv = String(document.getElementById("gr-unv")?.value || "")
      .trim()
      .slice(0, 60);
    S.girisBusy = 1;
    S.kuruluyor = true;
    girisGate();
    try {
      const cr = await FB.auth.createUserWithEmailAndPassword(FB.eposta(ad), pw);
      const uid = cr.user.uid;
      const u = { id: uid, ad, h: { is: "duz", kisi: "duz", pn: "gor", yon: "duz" }, ky: true, ...(unv ? { unvan: unv } : {}) };
      const b = FB.db.batch();
      b.set(FB.db.doc("giris/ayar"), { kul: [u], grup: [] });
      b.set(FB.db.doc("yetki/liste"), { uids: [uid], yon: [uid], duz: [] });
      b.set(FB.db.doc("durum/kurulum"), { kurulu: true, zaman: new Date().toISOString() });
      await b.commit();
      S.kuruluyor = false;
      S.girisBusy = 0;
      S.girisErr = "";
      fbAboneOl();
      toast(`${ad} tam yetkiyle oluşturuldu.`);
    } catch (e) {
      S.kuruluyor = false;
      S.girisBusy = 0;
      S.girisErr =
        e && e.code === "permission-denied"
          ? "Kurulum daha önce yapılmış. Sayfayı yenileyip kullanıcı adınızla girin."
          : FB.authHata(e);
      if (FB.auth.currentUser) {
        try {
          await FB.auth.currentUser.delete();
        } catch (_) {}
      }
      girisGate();
    }
    return;
  }
  if (g !== "gir") return;
  if (!ad || !pw) {
    S.girisErr = "Kullanıcı adı ve şifreyi yazın.";
    girisGate();
    return;
  }
  S.girisBusy = 1;
  S.girisErr = "";
  girisGate();
  try {
    await FB.auth.signInWithEmailAndPassword(FB.eposta(ad), pw);
    S.girisBusy = 0;
    S.girisErr = "";
    S.girisMsg = "";
    /* onAuthStateChanged verileri yükler ve giriş ekranını kapatır */
  } catch (e) {
    S.girisBusy = 0;
    S.girisErr = FB.authHata(e);
    girisGate();
    grSalla();
    const u2 = document.getElementById("gr-un");
    if (u2) u2.value = ad;
    const p2 = document.getElementById("gr-pw");
    if (p2) {
      p2.value = "";
      p2.focus();
    }
  }
});

document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#giris [data-gr]");
  if (!b) return;
  e.preventDefault();
  if (b.dataset.gr === "vazgec") {
    S.sifreModu = false;
    S.girisErr = "";
    girisGate();
    render();
    return;
  }
  if (b.dataset.gr === "cik") {
    S.girisErr = "";
    FB.cikis();
    return;
  }
  S.girisMod = b.dataset.gr === "unut" ? "unut" : "";
  S.girisErr = "";
  S.girisMsg = "";
  girisGate();
});
document.addEventListener("submit", async e => {
  if (e.target.id !== "gr-d") return;
  e.preventDefault();
  const c = kulCur();
  if (!c) return;
  const pw = String(document.getElementById("gr-dp")?.value || ""),
    pw2 = String(document.getElementById("gr-dp2")?.value || "");
  const er =
    pw.length < 6
      ? "Şifre en az 6 karakter olmalı."
      : pw !== pw2
        ? "Şifreler aynı değil."
        : kulNorm(pw) === kulNorm(c.ad)
          ? "Yeni şifreniz kullanıcı adınızla aynı olamaz."
          : "";
  if (er) {
    S.girisErr = er;
    girisGate();
    return;
  }
  try {
    await FB.auth.currentUser.updatePassword(pw);
  } catch (e2) {
    S.girisErr = FB.authHata(e2);
    girisGate();
    return;
  }
  S.girisErr = "";
  S.sifreModu = false;
  if (c.sifreDegis) kulDurumYaz(c.id, false);
  girisGate();
  render();
  toast("Şifreniz kaydedildi.");
});
document.addEventListener("submit", async e => {
  if (e.target.id !== "gr-r") return;
  e.preventDefault();
  if (!S.isOwner) return;
  const id = document.getElementById("gr-ru")?.value,
    pw = String(document.getElementById("gr-rp")?.value || ""),
    pw2 = String(document.getElementById("gr-rp2")?.value || "");
  const er = !id
    ? "Kullanıcı seçin."
    : pw.length < 4
      ? "Şifre en az 4 karakter olmalı."
      : pw !== pw2
        ? "Şifreler aynı değil."
        : "";
  if (er) {
    S.girisErr = er;
    girisGate();
    return;
  }
  const L = kulL().map(u => ({ ...u })),
    u = L.find(x => x.id === id);
  if (!u) return;
  u.salt = pwSalt();
  u.hash = await pwHash(pw, u.salt);
  kulSave("", L);
  S.girisMod = "";
  S.girisErr = "";
  S.girisMsg = `${u.ad} için şifre değiştirildi; yeni şifreyle giriş yapın.`;
  girisGate();
  const n = document.getElementById("gr-un");
  if (n) n.value = u.ad;
  document.getElementById("gr-pw")?.focus();
});
{
  const _r = render;
  render = function () {
    _r.apply(this, arguments);
    try {
      girisGate();
    } catch (_) {}
  };
}
/* ===================== Giriş ekranı sonu ===================== */
