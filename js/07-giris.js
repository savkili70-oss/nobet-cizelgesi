/* Nöbet Çizelgesi · 07-giris.js
   Giriş ekranı: Google ya da telefonla (SMS) giriş, ilk girişte listeden adını seçme, ilk kurulum.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ===================== Giriş ekranı · gözetim sayfasından birebir (yalnız işyeri listesini bekleme koşulu çıkarıldı) ===================== */
/* Oturum Google hesabı ya da telefon numarasıyladır (Firebase Authentication).
   bekle: yükleniyor · gir: Google düğmesi · sec: hesap henüz bir ada bağlı değil, listeden adını seçer
   kur: hiç kullanıcı yok, ilk yönetici oluşturulur · yok: bağlı olduğu kişi listeden çıkarılmış */
function girisGerek() {
  if (S.noDb) return false;
  if (!S.authHazir) return "bekle";
  if (!S.fbUser) return "gir";
  if (S.baglanti === undefined) return "bekle";
  if (S.baglanti === null) return S.kurulu === false ? "kur" : S.kurulu == null || !S.secL ? "bekle" : "sec";
  if (!S.girisOk) return "bekle";
  return kulCur() ? false : "yok";
}
const grAz = () => {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (_) {
    return false;
  }
};
const GR_G =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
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
        <li><span>${ik('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>')}</span><div><b>Yıllık izin ve boş gün</b><small>Ayın 28'ine kadar isteyin; sonraki ayın listesi taleplere göre kurulur.</small></div></li>
      </ul>
      ${kil("")}
    </div>
    <div class="gr-k"></div>
    ${kil(" gr-kil-alt")}
  </div></div>`;
}
/* lamba kartı hedefler: başın açısı, kartın ortasına bakacak şekilde hesaplanır; aynı açı kartın üzerindeki ışık/gölge maskesine de verilir */
function grYak(el, on) {
  if (!el) return;
  on = !!on;
  el.classList.toggle("isik", on);
  const b = el.querySelector(".gr-ip");
  if (b) {
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? "Lambayı söndür" : "Lambayı yak");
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
  const K = el.querySelector(".gr-k"),
    sec = g === "sec" ? S.secL.find(k => k.id === S.secK) : null;
  const key = [g, S.telAdim || "", S.girisErr || "", sec ? sec.id : "", g === "sec" ? S.secL.map(k => k.id + k.ad + (S.secDolu.has(k.id) ? 1 : 0)).join() : ""].join("|");
  if (el.dataset.k === key) {
    K.querySelectorAll(".gr-b,.gr-ad").forEach(b => (b.disabled = !!S.girisBusy || b.dataset.dolu === "1"));
    return;
  }
  el.dataset.k = key;
  grYak(el, true);
  const ust = `<div class="gr-ust"><div class="gr-m"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="M9 12h6M12 9v6"/></svg></div><span class="gr-ey">Nöbet Çizelgesi · Sağlık birimi</span></div>`,
    err = S.girisErr ? `<p class="gr-e" role="alert">${esc(S.girisErr)}</p>` : "",
    dis = S.girisBusy ? " disabled" : "",
    /* yanlış hesapla girildiyse değiştirme yolu */
    hesap = S.fbUser ? `<p class="gr-n">${S.fbUser.eposta ? "Google hesabınız" : "Telefonunuz"}: <b>${esc(S.fbUser.eposta || S.fbUser.telefon)}</b> <button class="gr-unut" type="button" data-gr="cik">Başka hesapla gir</button></p>` : "";
  if (g === "bekle") K.innerHTML = `<div class="gr-c">${ust}<h1>Nöbet Çizelgesi</h1>${err ? err + hesap : `<p class="muted">Yükleniyor…</p>`}</div>`;
  else if (g === "yok")
    K.innerHTML = `<div class="gr-c">${ust}<h1>Erişim yok</h1><p>Adınız kullanıcı listesinden çıkarılmış. Bir yöneticiye başvurun.</p>${err}${hesap}</div>`;
  else if (g === "kur")
    K.innerHTML = `<form class="gr-c" id="gr-f">${ust}<h1>İlk kullanıcı</h1><p class="muted">Henüz kullanıcı tanımlı değil. Siz yönetici olursunuz; diğer kişileri sonra eklersiniz.</p>
    <label class="fld"><span>Ad soyad</span><input class="in" id="gr-un" autocomplete="name" maxlength="80" value="${esc(S.fbUser.adi || "")}" required></label>
    <label class="fld"><span>Unvan</span><input class="in" id="gr-unv" list="kul-unv" value="İşyeri hekimi"></label>${kulUnvDL()}
    ${err}<button class="btn pri gr-b" type="submit"${dis}>Yönetici olarak başla</button>${hesap}</form>`;
  else if (g === "sec" && sec)
    K.innerHTML = `<div class="gr-c">${ust}<h1>${esc(sec.ad)}</h1><p>Bu ad ${S.fbUser.eposta ? "Google hesabınıza" : "telefon numaranıza"} bağlanacak. Bundan sonra hep aynı yolla girin; doğrudan kendi nöbetleriniz açılır.</p>
    ${err}<button class="btn pri gr-b" type="button" data-gr="kaydol"${dis}>Evet, bu benim</button><button class="btn gr-l" type="button" data-gr="geri">← Başka ad seç</button>${hesap}</div>`;
  else if (g === "sec")
    K.innerHTML = `<div class="gr-c">${ust}<h1>Adınızı seçin</h1><p class="muted">Yalnız ilk girişte sorulur.</p>${err}
    ${S.secL.length ? `<div class="gr-adl" role="group" aria-label="Ad listesi">${S.secL.map(k => { const d = S.secDolu.has(k.id); return `<button type="button" class="gr-ad" data-gr="sec" data-id="${esc(k.id)}"${d ? ' data-dolu="1" disabled' : dis}>${esc(k.ad)}${d ? "<small>kayıtlı</small>" : ""}</button>`; }).join("")}</div>` : `<p>Ad listesi boş. Yöneticinize başvurun.</p>`}
    <p class="muted">Adınız yoksa ya da başkası seçtiyse yöneticinize haber verin.</p>${hesap}</div>`;
  else if (S.telAdim) {
    const kod = S.telAdim === "kod";
    K.innerHTML = `<form class="gr-c" id="gr-t">${ust}<h1>${kod ? "Kodu yazın" : "Telefonla giriş"}</h1><p class="muted">${kod ? `<b>${esc(S.telNo)}</b> numarasına SMS ile 6 haneli kod gönderdik.` : "Cep telefonunuza SMS ile bir kod göndereceğiz."}</p>
    ${kod ? `<label class="fld"><span>SMS kodu</span><input class="in" id="gr-kod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></label>` : `<label class="fld"><span>Cep telefonu</span><input class="in" id="gr-tel" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="05XX XXX XX XX" value="${esc(S.telNo || "")}" required></label>`}
    ${err}<button class="btn pri gr-b" type="submit"${dis}>${kod ? "Giriş yap" : "Kod gönder"}</button><button class="btn gr-l" type="button" data-gr="${kod ? "tel" : "geri"}">${kod ? "Numarayı değiştir ya da yeni kod iste" : "← Geri"}</button></form>`;
    K.querySelector("input").focus();
  } else {
    const T = FB.AYAR.telefon,
      and = /Android/i.test(navigator.userAgent),
      iceri = FB.gomulu()
        ? `<div class="gr-ic" role="alert"><b>Sayfa bir uygulamanın içinde açıldı.</b> Google burada girişe izin vermez (403 hatası). ${and ? "Chrome’da" : "Safari’de"} açın:
        <div class="gr-icb"><a class="btn pri" href="${esc(FB.disariBaglanti())}">${and ? "Chrome’da aç" : "Safari’de aç"}</a><button class="btn" type="button" data-gr="kopya">Bağlantıyı kopyala</button></div>
        <small>Olmazsa ${and ? "sağ üstteki ⋮ menüsünden “Tarayıcıda aç”" : "menüden ya da pusula simgesinden “Safari’de aç”"} seçin.</small></div>`
        : "";
    K.innerHTML = `<div class="gr-c">${ust}<h1>Hoş geldiniz</h1><p class="muted">Nöbetlerinizi görmek için Gmail (Google) hesabınızla${T ? " ya da telefon numaranızla" : ""} girin.</p>${iceri}${err}
    <div id="gr-google"></div><button class="btn gr-b gr-gb" type="button" data-gr="google"${dis}${FB.AYAR.googleIstemci ? " hidden" : ""}>${GR_G}Google ile giriş yap</button>
    ${T ? `<button class="btn gr-b gr-tb" type="button" data-gr="tel"${dis}>Telefon numarasıyla gir</button>` : ""}
    <p class="gr-n">İlk girişte listeden adınızı seçersiniz. Ayrı bir kullanıcı adı ya da şifre yoktur.</p></div>`;
    const b = K.querySelector(".gr-gb");
    FB.googleDugme(K.querySelector("#gr-google"), grHata).then(ok => (b.hidden = ok));
  }
}
/* baglanti belgesi: hangi Gmail ya da telefonun hangi kişiye ait olduğu (kurallar alanları oturumla karşılaştırır) */
const grBag = (kul, zaman) => ({ kul, zaman, ...(S.fbUser.eposta ? { eposta: S.fbUser.eposta } : { telefon: S.fbUser.telefon }) });
/* telefonla giriş: numara → SMS kodu → oturum (onAuthStateChanged gerisini yapar) */
document.addEventListener("submit", async e => {
  if (e.target.id !== "gr-t") return;
  e.preventDefault();
  if (S.girisBusy) return;
  const kod = S.telAdim === "kod";
  if (!kod) {
    const ham = String(document.getElementById("gr-tel")?.value || "").trim(),
      no = FB.telefonNo(ham);
    S.telNo = no || ham;
    if (!no) return grHata({ code: "auth/invalid-phone-number" });
  }
  const deger = kod ? String(document.getElementById("gr-kod")?.value || "").replace(/\D/g, "") : "";
  S.girisBusy = 1;
  S.girisErr = "";
  girisGate();
  try {
    if (kod) await S.telOnay.confirm(deger);
    else {
      S.telOnay = await FB.telefonKod(S.telNo);
      S.telAdim = "kod";
    }
    S.girisBusy = 0;
    girisGate();
  } catch (e2) {
    grHata(e2);
  }
});
function grHata(e) {
  S.girisBusy = 0;
  S.girisErr = FB.authHata(e);
  girisGate();
  grSalla();
}
document.addEventListener("submit", async e => {
  if (e.target.id !== "gr-f") return;
  e.preventDefault();
  if (girisGerek() !== "kur" || S.girisBusy) return;
  const al = (id, n) => String(document.getElementById(id)?.value || "").trim().replace(/\s+/g, " ").slice(0, n),
    ad = al("gr-un", 80),
    unv = al("gr-unv", 60);
  if (!ad) {
    S.girisErr = "Adınızı yazın.";
    girisGate();
    return;
  }
  const uid = S.fbUser.authUid,
    zaman = new Date().toISOString(),
    u = { id: uid, ad, adSoyad: ad, h: { is: "duz", kisi: "duz", pn: "gor", yon: "duz" }, ky: true, ...(unv ? { unvan: unv } : {}) },
    b = FB.db.batch();
  b.set(FB.db.doc("giris/ayar"), { kul: [u], grup: [] });
  b.set(FB.db.doc("yetki/liste"), { uids: [uid], yon: [uid], duz: [] });
  b.set(FB.db.doc("durum/kurulum"), { kurulu: true, zaman });
  b.set(FB.db.doc("baglanti/" + uid), grBag(uid, zaman));
  b.set(FB.db.doc("sahiplik/" + uid), { uid });
  S.girisBusy = 1;
  girisGate();
  try {
    await b.commit();
    S.girisErr = "";
    /* baglanti dinleyicisi (10-baslat.js) verileri yükler */
  } catch (e2) {
    S.girisErr = e2 && e2.code === "permission-denied" ? "Kurulum daha önce yapılmış. Sayfayı yenileyin." : FB.authHata(e2);
  }
  S.girisBusy = 0;
  girisGate();
});
/* seçilen adı bu hesaba bağlar. İki kayıt birlikte yazılır; ad o arada alındıysa sunucu kuralı reddeder */
async function grKaydol() {
  const k = S.secL && S.secL.find(x => x.id === S.secK);
  if (!k || S.girisBusy) return;
  const b = FB.db.batch();
  b.set(FB.db.doc("baglanti/" + S.fbUser.authUid), grBag(k.id, new Date().toISOString()));
  b.set(FB.db.doc("sahiplik/" + k.id), { uid: S.fbUser.authUid });
  S.girisBusy = 1;
  S.girisErr = "";
  girisGate();
  try {
    await b.commit();
    toast(`Hoş geldiniz, ${k.ad}.`);
  } catch (e) {
    S.secK = "";
    S.girisErr =
      e && e.code === "permission-denied"
        ? `${k.ad} adı bu hesaba bağlanamadı: başkası seçmiş ya da yöneticiye ayrılmış. Yöneticinize başvurun.`
        : "Kaydedilemedi. İnternet bağlantınızı kontrol edip yeniden deneyin.";
  }
  S.girisBusy = 0;
  girisGate();
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#giris [data-gr]");
  if (!b || b.disabled) return;
  e.preventDefault();
  const ne = b.dataset.gr;
  if (ne === "kaydol") return void grKaydol();
  if (ne === "kopya") {
    const adres = location.origin + location.pathname;
    (navigator.clipboard ? navigator.clipboard.writeText(adres) : Promise.reject()).then(
      () => (b.textContent = "Kopyalandı"),
      () => prompt("Bağlantıyı kopyalayın:", adres)
    );
    return;
  }
  S.girisErr = "";
  if (ne === "cik") return void FB.cikis();
  if (ne === "google") {
    S.girisBusy = 1;
    girisGate();
    FB.googleGiris().then(() => (S.girisBusy = 0), grHata);
    return;
  }
  if (ne === "tel" || (ne === "geri" && S.telAdim)) {
    S.telAdim = ne === "tel" ? "no" : "";
    S.girisBusy = 0;
    girisGate();
    return;
  }
  S.secK = ne === "sec" ? b.dataset.id : "";
  girisGate();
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
