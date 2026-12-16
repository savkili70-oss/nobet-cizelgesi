/* Nöbet Çizelgesi · 08-kullanicilar.js
   Çıkış, kullanıcılar ve şifreler paneli, geçici şifre üretimi.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---------- Çıkış ---------- */
Object.assign(GIRACT, {
  kulOut() {
    /* Firebase oturumunu kapatır, cihazdaki önbelleği siler ve sayfayı yeniler */
    toast("Çıkış yapılıyor…");
    FB.cikis();
    return;
    S.ecSel = null;
    S.ecF = null;
    S.ecNp = null;
    S.ecUP = false;
    S.ndF = null;
    S.ntF = null;
    S.ntAc = false;
    S.izE = null;
    S.izF = null;
    S.kulO = false;
    S.kulPw = "";
    S.sfF = null;
    S.sfListe = null;
    S.arm = null;
    render();
    window.scrollTo({ top: 0 });
    toast("Çıkış yapıldı.");
  },
  cikTg() {
    if (!kulCur()) return;
    S._grGel = 1;
    GIRACT.kulOut();
  }
});
{
  const _r = render;
  render = function () {
    _r.apply(this, arguments);
    try {
      const b = document.getElementById("cik-tg");
      if (b) {
        let ok = false;
        try {
          ok = kulL().length > 0 && !!kulCur();
        } catch (_) {}
        b.hidden = !ok;
      }
    } catch (_) {}
  };
}
/* üst çubuktaki "Kullanıcılar ve şifreler" düğmesi: yalnız yönetici görür; paneli açıp oraya götürür */
{
  const _r = render;
  render = function () {
    _r.apply(this, arguments);
    try {
      const b = document.getElementById("kul-tg");
      if (b) {
        let ok = false;
        try {
          ok = !!S._cw && !girisGerek() && kulL().length > 0 && kulYon(kulCur());
        } catch (_) {}
        b.hidden = !ok;
        b.setAttribute("aria-pressed", String(!!S.kulO));
      }
    } catch (_) {}
  };
}
GIRACT.kulGit = () => {
  S.kulO = true;
  S.kulErr = "";
  render();
  requestAnimationFrame(() =>
    document.getElementById("kullanicilar")?.scrollIntoView({ behavior: "smooth", block: "start" })
  );
};

/* ---------- Kullanıcılar ve yetkiler (yalnız yönetici görür): hesap, unvan, görev grubu, nöbet listesini görme düzeyi, şifre.
   Gözetim sayfasındaki paneldir; bu sayfada yalnız nöbetle ilgili sütunlar bırakıldı. Kayıt biçimi aynıdır. ---------- */
const KUL_KOD = { yok: "–", gor: "G", duz: "D" };
const KUL_IC_PW =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M16.5 6.5l3 3M14 9l2 2"/></svg>',
  KUL_IC_SIL =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
function kulKod(v, nm, at, O, ad, dis) {
  return `<span class="ks${dis ? " ks-dis" : ""}" role="radiogroup" aria-label="${esc(ad)}"${dis ? ` title="${esc(dis)}"` : ""}>${O.map(
    o => {
      const y = o[0],
        t = o[1],
        c = o[2] != null ? o[2] : KUL_KOD[y],
        cl = o[3] || y;
      return `<label class="ks-${cl}" title="${esc(t)}"><input type="radio" name="${esc(nm)}" value="${y}" ${at}${v === y ? " checked" : ""}${dis ? " disabled" : ""} aria-label="${esc(t)}"><b aria-hidden="true">${c}</b></label>`;
    }
  ).join("")}</span>`;
}
/* nöbet listesini görme: T tüm liste (Yönetim › Nöbetçi listesi açık) · K yalnız kendi nöbetleri (kapalı) */
const NB_OP = [
  ["kendi", "Yalnız kendi nöbetleri", "K", "yok"],
  ["tum", "Tüm nöbet listesi", "T", "gor"]
];
const nbSevH = H => (kulDuz(H, "nobet") !== "yok" ? "tum" : "kendi");
function nbSevYaz(h0, v) {
  const h = kulNbGoc(h0),
    alt = { ...(h.alt || {}) };
  if (v === "tum") {
    if ((h.yon || "yok") === "yok") {
      h.yon = "gor";
      ["analiz", "yplan", "yrapor", "butce", "proje"].forEach(k => {
        if (!alt[k]) alt[k] = "yok";
      });
    }
    if (alt.nobet === "yok") delete alt.nobet;
  } else if ((h.yon || "yok") !== "yok") alt.nobet = "yok";
  if (Object.keys(alt).length) h.alt = alt;
  else delete h.alt;
  return h;
}
function kulPanelHTML() {
  const L = kulL(),
    me = kulCur(),
    GR = kulGrL(),
    open = !!S.kulO;
  if (!S._cw || ND_ON || (L.length && !kulYon(me))) return "";
  const vaz = (t, act, id) =>
    `<div class="ku-x ku-xs"><span>${t}</span><button type="button" class="btn sm dng arm" data-act="${act}" data-id="${esc(id)}">Evet, sil</button><button type="button" class="btn sm" data-act="kulVaz">Vazgeç</button></div>`;
  const U = (() => {
      try {
        return ecUyeler();
      } catch (_) {
        return [];
      }
    })(),
    A = S.ekA || {};
  const rowG = g => {
    const H = kulHx(g.h),
      n = L.filter(u => u.grup === g.id).length,
      arm = S.arm === "grp:" + g.id;
    return `<tr class="${arm ? "kag-ac" : ""}"><td class="ku-ad" data-l=""><input class="in ku-gad" data-grad="${esc(g.id)}" value="${esc(g.ad || "")}" aria-label="Grup adı">${A.onayGrup === g.id ? '<small class="muted">nöbet sorumlusu grubu</small>' : ""}</td><td class="ku-k" data-l="Nöbet listesi">${kulKod(nbSevH(H), "gn_" + g.id, `data-nbs="g:${esc(g.id)}"`, NB_OP, `${g.ad} · nöbet listesi`)}</td><td class="ku-sy" data-l="Üye"><span class="mono">${n}</span></td><td class="ku-is">${n ? `<span class="ku-ib ku-ib0" title="Kullanıcısı olan grup silinemez"></span>` : `<button type="button" class="ku-ib ku-sil" data-act="grpSil" data-id="${esc(g.id)}" aria-label="${esc(g.ad)} grubunu sil" title="Grubu sil">${KUL_IC_SIL}</button>`}</td></tr>${arm ? `<tr class="ku-xr"><td colspan="4">${vaz(`<b>${esc(g.ad)}</b> grubu silinsin mi?`, "grpSil", g.id)}</td></tr>` : ""}`;
  };
  const rowU = u => {
    const H = kulH(u),
      g = kulGrup(u),
      pw = S.kulPw === u.id,
      arm = S.arm === "kul:" + u.id,
      sor = ndSorKul(u),
      uy = U.find(x => x.kulId === u.id && !x.kul);
    const nb = H.ky
      ? '<span class="ku-m" title="Yönetici tüm listeyi görür ve düzenler">yönetici</span>'
      : kulKod(
          nbSevH(H),
          "un_" + u.id,
          `data-nbs="u:${esc(u.id)}"`,
          NB_OP,
          `${u.ad} · nöbet listesi`,
          g ? `Gruptan gelir: ${g.ad}` : ""
        );
    return `<tr class="${pw || arm ? "kag-ac" : ""}"><td class="ku-ad" data-l=""><div class="ku-n"><b title="${esc(u.ad)}">${esc(u.ad)}</b>${me && me.id === u.id ? '<span class="st st-ok">siz</span>' : ""}${u.sifreDegis ? '<span class="ku-ilk" title="İlk girişte şifresini değiştirecek">ilk giriş</span>' : ""}${sor ? '<span class="st st-warn" title="Nöbet sorumlusu: listeyi hazırlar, değişim taleplerine son onayı verir">sorumlu</span>' : ""}</div><input class="in ku-un" data-kulad="${esc(u.id)}" value="${esc(u.adSoyad || "")}" placeholder="+ ad soyad" aria-label="${esc(u.ad)} adı soyadı"><input class="in ku-un" list="kul-unv" data-kulu="${esc(u.id)}" value="${esc(u.unvan || "")}" placeholder="+ unvan" aria-label="${esc(u.ad)} unvanı">${uy ? `<small class="muted">çizelgede: ${esc(uy.ad)}</small>` : ""}</td>
     <td class="ku-gr" data-l="Grup"><select class="in ku-gs" data-kulgr="${esc(u.id)}" aria-label="${esc(u.ad)} görev grubu"><option value="">— grup yok —</option>${GR.map(x => `<option value="${esc(x.id)}"${u.grup === x.id ? " selected" : ""}>${esc(x.ad)}</option>`).join("")}</select></td>
     <td class="ku-k" data-l="Nöbet listesi">${nb}</td>
     <td class="ku-c" data-l="Yönetici"><input type="checkbox" data-kulky="${esc(u.id)}"${H.ky ? " checked" : ""} aria-label="${esc(u.ad)} · yönetici" title="Yönetici: kullanıcıları yönetir, nöbet sorumlusunu seçer, listeyi düzenler, talepleri onaylar"></td>
     <td class="ku-is">${FB.AYAR.fonksiyonlar || (me && me.id === u.id) ? "" : `<span class="ku-ib ku-ib0" title="Başkasının şifresini değiştirmek için sunucu işlevleri gerekir (KURULUM.md)"></span>`}<button type="button" class="ku-ib" data-act="kulPw" data-id="${esc(u.id)}"${FB.AYAR.fonksiyonlar || (me && me.id === u.id) ? "" : " hidden"} aria-label="${esc(u.ad)} · şifre değiştir" title="Şifre değiştir" aria-pressed="${pw}">${KUL_IC_PW}</button>${H.ky ? `<span class="ku-ib ku-ib0" title="Yönetici silinemez"></span>` : `<button type="button" class="ku-ib ku-sil" data-act="kulDel" data-id="${esc(u.id)}" aria-label="${esc(u.ad)} · sil" title="Sil">${KUL_IC_SIL}</button>`}</td></tr>
     ${pw ? `<tr class="ku-xr"><td colspan="5"><div class="ku-x"><span><b>${esc(u.ad)}</b> için yeni şifre</span><input class="in" type="password" id="kul-npw" placeholder="en az 6 karakter" autocomplete="new-password" aria-label="${esc(u.ad)} için yeni şifre"><button type="button" class="btn sm pri" data-act="kulPwOk" data-id="${esc(u.id)}">Kaydet</button><button type="button" class="btn sm" data-act="kulVaz">Vazgeç</button></div></td></tr>` : ""}${arm ? `<tr class="ku-xr"><td colspan="5">${vaz(`<b>${esc(u.ad)}</b> silinsin mi? Geri alınamaz.`, "kulDel", u.id)}</td></tr>` : ""}`;
  };
  const grT = `<div class="kul-gr"><div class="ku-bh"><b>Görev grupları</b><span class="muted">Gruba atanan kullanıcının nöbet listesi düzeyi gruptan gelir; yöneticilik kişiye özeldir.</span></div>
    ${GR.length ? `<div class="ku-tw"><table class="ku-t ku-tg"><colgroup><col><col class="c-nb"><col class="c-n"><col class="c-is1"></colgroup><thead><tr><th>Grup</th><th title="Nöbet listesinin tamamını mı, yalnız kendi nöbetlerini mi görür">Nöbet listesi</th><th title="Gruptaki kullanıcı sayısı">Üye</th><th aria-label="İşlem"></th></tr></thead><tbody>${GR.map(rowG).join("")}</tbody></table></div>` : ""}
    <div class="ku-ye"><input class="in" id="grp-ad" placeholder="Yeni görev grubu, ör. Ambulans Şoförü" autocomplete="off" aria-label="Yeni görev grubu adı"><button type="button" class="btn sm" data-act="grpEkle">Grup ekle</button></div></div>`;
  return `<div class="kul-w" id="kullanicilar"><button type="button" class="btn kul-b" data-act="kulTog" aria-expanded="${open}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.3"/><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0"/><path d="M16.5 5.2a3.3 3.3 0 0 1 0 5.6M18.5 14.2a6.5 6.5 0 0 1 3 5.3"/></svg>Kullanıcılar ve yetkiler <span class="muted">· ${L.length ? L.length + " kullanıcı" : "tanımlı değil"}${GR.length ? ` · ${GR.length} görev grubu` : ""}</span><span style="flex:1"></span>${open ? "Kapat ▴" : "Aç ▾"}</button>
   ${
     !open
       ? ""
       : `<div class="kul-p">
    <p class="note ku-not">${ICO_I}<span>Girişte kullanıcı adı ve şifre sorulur; şifreleri Firebase Authentication saklar (veritabanında şifre tutulmaz). Kullanıcı silmek ve başkasının şifresini değiştirmek için sunucu işlevleri (Cloud Functions) kurulu olmalıdır. Hesabın sayfada değişiklik yapabilecek biçimde paylaşılması da gerekir.</span></p>
    <div class="ku-lej" aria-label="Kodlar"><span><b class="ks-c ks-gor">T</b>tüm nöbet listesini görür</span><span><b class="ks-c ks-yok">K</b>yalnız kendi nöbetlerini görür</span><span><b>Yönetici</b> kullanıcıları yönetir, listeyi düzenler, talepleri onaylar</span><span><b>Sorumlu</b> listeyi hazırlar, son onayı verir (değişim talepleri bölümünden seçilir)</span></div>
    ${grT}
    ${L.length ? `<div class="ku-bh"><b>Kullanıcılar</b><span class="muted">${L.length} kişi · bir koda tıklamak yetkiyi hemen değiştirir</span></div><div class="ku-tw"><table class="ku-t ku-tu"><colgroup><col><col class="c-gr"><col class="c-nb"><col class="c-yn"><col class="c-is"></colgroup><thead><tr><th>Kullanıcı</th><th>Görev grubu</th><th title="Nöbet listesinin tamamını mı, yalnız kendi nöbetlerini mi görür">Nöbet listesi</th><th title="Kullanıcı yönetimi">Yönetici</th><th aria-label="İşlem"></th></tr></thead><tbody>${L.map(rowU).join("")}</tbody></table></div>` : ""}
    ${L.length ? sfHTML() : ""}
    ${typeof tkHTML === "function" ? tkHTML() : ""}
    <div class="kul-yeni"><b>Yeni kullanıcı</b><div class="ku-yf"><label class="fld"><span>Ad soyad</span><input class="in" id="kul-adsoyad" autocomplete="off" placeholder="ör. Ayşe Yılmaz"></label><label class="fld"><span>Kullanıcı adı</span><input class="in" id="kul-ad" autocomplete="off" placeholder="ör. ad.soyad"></label><label class="fld"><span>Şifre</span><input class="in" type="password" id="kul-pw" autocomplete="new-password" placeholder="en az 6 karakter"></label><label class="fld"><span>Unvan</span><input class="in" id="kul-un" list="kul-unv" placeholder="ör. Sağlık Personeli" autocomplete="off"></label>${L.length && GR.length ? `<label class="fld"><span>Görev grubu</span><select class="in" id="kul-grp"><option value="">— grup yok —</option>${GR.map(x => `<option value="${esc(x.id)}">${esc(x.ad)}</option>`).join("")}</select></label>` : ""}</div>
     ${L.length ? `<div class="ku-yk"><span class="ku-yd"><span>Nöbet listesi</span>${kulKod("tum", "kul-nb", "", NB_OP, "Yeni kullanıcı · nöbet listesi")}</span><label class="chk"><input type="checkbox" id="kul-ky"> Yönetici</label><label class="chk"><input type="checkbox" id="kul-sd" checked> İlk girişte şifresini değiştirsin</label><label class="chk" title="Nöbet tutmayan (ör. diyetisyen, fizyoterapist) kişilerde kapatın; listeyi yalnız görürler"><input type="checkbox" id="kul-cz" checked> Çizelgede yer alsın (nöbet tutar)</label><button type="button" class="btn pri" data-act="kulAdd">Kullanıcı ekle</button></div>` : `<p class="muted" style="font-size:12.5px;margin:0">İlk kullanıcı yönetici olarak oluşturulur.</p><div><button type="button" class="btn pri" data-act="kulAdd">Kullanıcı ekle</button></div>`}</div>
    ${S.kulErr ? `<p style="margin:8px 0 0;color:var(--crit);font-size:12.5px">${esc(S.kulErr)}</p>` : ""}${kulUnvDL()}<p class="muted" style="font-size:12px;margin:8px 0 0">Nöbet sorumlusu yeni hesabı “Ekip ve haftalık plan” bölümünde çizelgedeki adına bağlar; giriş yapan kişi kendi nöbetlerini ve taleplerini görür.</p></div>`
   }</div>`;
}
Object.assign(GIRACT, {
  kulTog() {
    S.kulO = !S.kulO;
    S.kulErr = "";
    S.kulPw = "";
    render();
    if (S.kulO)
      requestAnimationFrame(() =>
        document.getElementById("kullanicilar")?.scrollIntoView({ block: "nearest", behavior: "smooth" })
      );
  },
  kulVaz() {
    S.arm = null;
    S.kulPw = "";
    render();
  },
  grpEkle() {
    if (!kulYon(kulCur()) && kulL().length) return;
    const ad = String(document.getElementById("grp-ad")?.value || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 60);
    if (!ad) {
      S.kulErr = "Grup adını yazın.";
      render();
      return;
    }
    if (kulGrL().some(g => norm(g.ad) === norm(ad))) {
      S.kulErr = "Bu adla bir grup zaten var.";
      render();
      return;
    }
    const G = [
      ...kulGrL(),
      { id: "g_" + pwSalt().slice(0, 8), ad, h: { is: "yok", kisi: "yok", yon: "yok", nb: "gor" } }
    ];
    S.kulErr = "";
    grpSave(G);
    render();
    toast(`${ad} grubu eklendi.`);
  },
  grpSil(b) {
    if (!kulYon(kulCur()) && kulL().length) return;
    const id = b.dataset.id,
      g = kulGrL().find(x => x.id === id);
    if (!g) return;
    if (kulL().some(u => u.grup === id)) {
      S.kulErr = "Kullanıcısı olan grup silinemez; önce kullanıcıları başka gruba alın.";
      render();
      return;
    }
    if (S.arm !== "grp:" + id) {
      S.arm = "grp:" + id;
      render();
      return;
    }
    S.arm = null;
    grpSave(kulGrL().filter(x => x.id !== id));
    render();
    toast(`${g.ad} grubu silindi.`);
  },
  async kulAdd() {
    if (!kulYon(kulCur())) return;
    if (S.kulBusy) return;
    const L = kulL().map(u => ({ ...u })),
      ad = String(document.getElementById("kul-ad")?.value || "")
        .trim()
        .replace(/\s+/g, " "),
      pw = String(document.getElementById("kul-pw")?.value || "");
    const err = !ad
      ? "Kullanıcı adını yazın."
      : L.some(u => kulNorm(u.ad) === kulNorm(ad))
        ? "Bu kullanıcı adı zaten var."
        : pw.length < 6
          ? "Şifre en az 6 karakter olmalı."
          : "";
    if (err) {
      S.kulErr = err;
      render();
      return;
    }
    const unv = String(document.getElementById("kul-un")?.value || "")
        .trim()
        .slice(0, 60),
      grp = String(document.getElementById("kul-grp")?.value || ""),
      nb = document.querySelector('input[name="kul-nb"]:checked')?.value || "tum",
      ky = !!document.getElementById("kul-ky")?.checked,
      sd = !!document.getElementById("kul-sd")?.checked,
      cz = document.getElementById("kul-cz") ? !!document.getElementById("kul-cz").checked : true,
      adSoyad = String(document.getElementById("kul-adsoyad")?.value || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 80);
    S.kulBusy = true;
    toast("Hesap oluşturuluyor…");
    let uid;
    try {
      uid = await FB.hesapOlustur(ad, pw);
    } catch (e) {
      S.kulBusy = false;
      S.kulErr = FB.authHata(e);
      render();
      return;
    }
    S.kulBusy = false;
    const H = nbSevYaz({ is: "yok", kisi: "yok", pn: "yok", yon: "yok" }, nb);
    const u = {
      id: uid,
      ad,
      ...(adSoyad ? { adSoyad } : {}),
      h: H,
      ky,
      ...(unv ? { unvan: unv } : {}),
      ...(grp && kulGrL().some(g => g.id === grp) ? { grup: grp } : {})
    };
    L.push(u);
    S.kulErr = "";
    if (sd) kulDurumYaz(uid, true);
    kulSave("", L);
    /* hesap kaydı (k_<uid>): nöbet tutmayan kişi çizelgede gizlidir; tutanın payı bu aydan başlar */
    ecUyeKaydet("k_" + uid, { kul: uid, gizli: !cz, ...(cz ? { ilk: gzToday().slice(0, 7) } : {}) });
    render();
    toast(`${ad} eklendi.`);
  },
  kulPw(b) {
    S.kulPw = b.dataset.id;
    S.arm = null;
    render();
    document.getElementById("kul-npw")?.focus();
  },
  async kulPwOk(b) {
    if (!kulYon(kulCur())) return;
    const u = kulL().find(x => x.id === b.dataset.id),
      pw = String(document.getElementById("kul-npw")?.value || "");
    if (!u) return;
    if (pw.length < 6) {
      S.kulErr = "Şifre en az 6 karakter olmalı.";
      render();
      return;
    }
    try {
      if (S.fbUser && u.id === S.fbUser.uid) await FB.auth.currentUser.updatePassword(pw);
      else await FB.yonet({ islem: "sifre", uid: u.id, sifre: pw });
    } catch (e) {
      S.kulErr = e && e.code && String(e.code).startsWith("auth/") ? FB.authHata(e) : FB.yonetHata(e);
      render();
      return;
    }
    S.kulPw = "";
    S.kulErr = "";
    render();
    toast(`${u.ad} için şifre değiştirildi.`);
  },
  kulDel(b) {
    if (!kulYon(kulCur())) return;
    const id = b.dataset.id,
      L = kulL(),
      u = L.find(x => x.id === id);
    if (!u) return;
    if (kulYon(u)) {
      S.kulErr = "Yönetici silinemez; önce yöneticiliğini kaldırın.";
      S.arm = null;
      render();
      return;
    }
    if (S.arm !== "kul:" + id) {
      S.arm = "kul:" + id;
      render();
      return;
    }
    S.arm = null;
    S.kulErr = "";
    kulSave(
      "",
      L.filter(x => x.id !== id)
    );
    render();
    toast(`${u.ad} silindi.`);
    /* listeden çıkan hesap hiçbir veriye erişemez; Firebase Auth hesabını da silmeyi dene (Cloud Functions varsa) */
    FB.yonet({ islem: "sil", uid: id }).catch(e => {
      if (e && e.code === "functions-yok")
        toast(`${u.ad} listeden çıkarıldı, erişimi kapandı. Aynı adla yeniden eklemek için Firebase Console → Authentication'dan da silin.`);
    });
  }
});
document.addEventListener("change", e => {
  const d = e.target.dataset || {};
  if (!(d.kulgr || d.grad || d.kulu || d.kulad || d.kulky || d.nbs)) return;
  if (kulL().length && !kulYon(kulCur())) {
    render();
    return;
  }
  if (d.kulgr) {
    const L = kulL().map(u => ({ ...u })),
      u = L.find(x => x.id === d.kulgr);
    if (!u) return;
    if (e.target.value) u.grup = e.target.value;
    else delete u.grup;
    kulSave("", L);
    render();
    toast(
      `${u.ad}: ${e.target.value ? "görev grubu " + (kulGrL().find(g => g.id === e.target.value) || {}).ad : "görev grubundan çıkarıldı"}.`
    );
    return;
  }
  if (d.grad) {
    const G = kulGrL().map(g => ({ ...g })),
      g = G.find(x => x.id === d.grad);
    if (!g) return;
    const ad = String(e.target.value || "")
      .trim()
      .slice(0, 60);
    if (!ad) return render();
    g.ad = ad;
    grpSave(G);
    render();
    toast(`${g.ad} grubu güncellendi.`);
    return;
  }
  if (d.kulad) {
    const L = kulL().map(u => ({ ...u })),
      u = L.find(x => x.id === d.kulad);
    if (!u) return;
    const v = String(e.target.value || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 80);
    if (v) u.adSoyad = v;
    else delete u.adSoyad;
    kulSave("", L);
    render();
    toast(`${u.ad}: ad soyad güncellendi.`);
    return;
  }
  if (d.kulu) {
    const L = kulL().map(u => ({ ...u })),
      u = L.find(x => x.id === d.kulu);
    if (!u) return;
    const v = String(e.target.value || "")
      .trim()
      .slice(0, 60);
    if (v) u.unvan = v;
    else delete u.unvan;
    kulSave("", L);
    render();
    toast(`${u.ad}: unvan güncellendi.`);
    return;
  }
  if (d.kulky) {
    const L = kulL().map(u => ({ ...u })),
      u = L.find(x => x.id === d.kulky);
    if (!u) return;
    const H = kulH(u),
      ky = e.target.checked;
    if (!ky && H.ky && L.filter(x => kulYon(x)).length < 2) {
      S.kulErr = "En az bir kullanıcı yönetici kalmalı.";
      render();
      return;
    }
    if (!u.h) {
      u.h = { is: H.is, kisi: H.kisi, pn: H.pn, yon: H.yon };
      delete u.yetki;
    }
    u.ky = ky;
    S.kulErr = "";
    kulSave("", L);
    render();
    toast(`${u.ad}: ${ky ? "yönetici yapıldı" : "yöneticilik kaldırıldı"}.`);
    return;
  }
  if (d.nbs) {
    const i = d.nbs.indexOf(":"),
      tip = d.nbs.slice(0, i),
      id = d.nbs.slice(i + 1),
      v = e.target.value === "kendi" ? "kendi" : "tum",
      ad = v === "tum" ? "tüm nöbet listesi" : "yalnız kendi nöbetleri";
    if (tip === "g") {
      const G = kulGrL().map(g => ({ ...g })),
        g = G.find(x => x.id === id);
      if (!g) return;
      g.h = nbSevYaz(g.h, v);
      grpSave(G);
      render();
      toast(`${g.ad} grubu: ${ad}.`);
      return;
    }
    const L = kulL().map(u => ({ ...u })),
      u = L.find(x => x.id === id);
    if (!u || kulGrup(u) || kulYon(u)) {
      render();
      return;
    }
    if (!u.h) {
      const H = kulH(u);
      u.h = { is: H.is, kisi: H.kisi, pn: H.pn, yon: H.yon };
      delete u.yetki;
    }
    u.h = nbSevYaz(u.h, v);
    kulSave("", L);
    render();
    toast(`${u.ad}: ${ad}.`);
  }
});

/* ---------- Geçici şifre: yönetici seçtiği hesaplara yeni şifre üretir; şifreler yalnız bir kez, yöneticinin ekranında görünür.
   Veritabanına yalnız tuzlanmış özetleri yazılır; kişi ilk girişte kendi şifresini belirler. ---------- */
function sfUret(n) {
  n = n || 8;
  const A = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  while (s.length < n) {
    for (const x of crypto.getRandomValues(new Uint8Array(16))) {
      if (x < 248 && s.length < n) s += A[x % 31];
    }
  }
  return s;
}
function sfAday() {
  const U = (() => {
    try {
      return ecUyeler();
    } catch (_) {
      return [];
    }
  })();
  return kulL()
    .filter(u => !kulYon(u))
    .map(u => {
      const uy = U.find(x => x.kulId === u.id && !x.kul);
      return { u, uy, sira: uy ? ((S.ekU.get(uy.key) || {}).sira ?? 999) : 1000 };
    })
    .sort((a, b) => a.sira - b.sira || String(a.u.ad).localeCompare(String(b.u.ad), "tr"));
}
function sfHTML() {
  const F = S.sfF,
    R = S.sfListe;
  let h = `<div class="nb-sf"><div class="ku-bh"><b>Geçici şifre ver</b><span class="muted">İşaretlenen hesaplara yeni geçici şifre üretilir; kişi ilk girişte kendi şifresini belirler.</span></div>`;
  if (R)
    h += `<div class="nb-sfl"><table class="pk-lt"><thead><tr><th>Çizelgedeki adı</th><th>Kullanıcı adı</th><th>Geçici şifre</th></tr></thead><tbody>${R.map(r => `<tr><td>${esc(r.ad)}</td><td class="mono">${esc(r.kul)}</td><td class="mono"><b>${esc(r.sifre)}</b></td></tr>`).join("")}</tbody></table>
    <p class="note nb-not">${ICO_I}<span>Şifreler yalnız şimdi görünür; sayfa yenilenince yeniden gösterilemez (şifreleri yalnız Firebase Authentication saklar). Listeyi kopyalayıp kişilere iletin. İlk girişte kişi kendi şifresini belirler.</span></p>
    <div class="adder" style="margin:0"><button type="button" class="btn pri" data-act="sfKopya">Listeyi kopyala</button><button type="button" class="btn" data-act="sfKapat">Listeyi kapat</button></div></div>`;
  else if (F) {
    const A = sfAday();
    h += `<div class="nb-sfk">${A.map(({ u, uy }) => `<label class="chk"><input type="checkbox" data-sfsec="${esc(u.id)}"${F.sec.has(u.id) ? " checked" : ""}> <b>${esc(uy ? uy.ad : u.ad)}</b> <span class="muted mono">${esc(u.ad)}</span> <span class="muted">· ${u.sifreDegis ? "ilk giriş bekleniyor" : "kendi şifresini belirlemiş"}</span></label>`).join("")}</div>
    <p class="muted" style="margin:6px 0 0;font-size:12.5px">Kendi şifresini belirlemiş birini işaretlerseniz eski şifresi geçersiz olur.</p>
    <div class="adder" style="margin:8px 0 0"><button type="button" class="btn pri" data-act="sfOlustur"${F.sec.size && !F.busy ? "" : " disabled"}>${F.busy ? "Hazırlanıyor…" : `Şifreleri oluştur (${F.sec.size})`}</button><button type="button" class="btn" data-act="sfVaz">Vazgeç</button></div>`;
  } else if (FB.AYAR.fonksiyonlar)
    h += `<div class="adder" style="margin:0"><button type="button" class="btn sm" data-act="sfAc">Çizelgedeki kişilere geçici şifre ver…</button></div>`;
  else
    h += `<p class="muted" style="margin:0;font-size:12.5px">Şifresini unutan kişinin şifresi, ücretsiz planda uygulamadan sıfırlanamaz: geliştiriciye bildirin (araclar/sifre-sifirla.mjs ile ilk şifresi kullanıcı adı yapılır) ya da Blaze planına geçip sunucu işlevlerini kurun (KURULUM.md).</p>`;
  return h + `</div>`;
}
Object.assign(GIRACT, {
  sfAc() {
    if (!kulYon(kulCur())) return;
    const sec = new Set(
      sfAday()
        .filter(x => x.uy && x.u.sifreDegis)
        .map(x => x.u.id)
    );
    S.sfF = { sec, busy: false };
    S.sfListe = null;
    render();
  },
  sfVaz() {
    S.sfF = null;
    render();
  },
  sfKapat() {
    S.sfListe = null;
    render();
  },
  async sfOlustur() {
    const F = S.sfF;
    if (!F || F.busy || !F.sec.size || !S._cw || !kulYon(kulCur())) return;
    F.busy = true;
    render();
    const A = sfAday(),
      R = [],
      liste = [];
    for (const { u, uy } of A) {
      if (!F.sec.has(u.id) || kulYon(u)) continue;
      const sifre = sfUret(8);
      liste.push({ uid: u.id, sifre });
      R.push({ ad: uy ? uy.ad : u.ad, kul: u.ad, sifre, uid: u.id });
    }
    try {
      await FB.yonet({ islem: "sifreler", liste });
    } catch (e) {
      F.busy = false;
      S.kulErr = FB.yonetHata(e);
      render();
      return;
    }
    R.forEach(r => kulDurumYaz(r.uid, true));
    S.sfF = null;
    S.sfListe = R;
    render();
    requestAnimationFrame(() =>
      document.querySelector(".nb-sfl")?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    );
    toast(`${R.length} kişiye geçici şifre verildi.`);
  },
  async sfKopya() {
    const R = S.sfListe;
    if (!R) return;
    const t =
      "Nöbet Çizelgesi · kullanıcı adları ve geçici şifreler\n" +
      R.map(r => `${r.ad} — kullanıcı adı: ${r.kul} — geçici şifre: ${r.sifre}`).join("\n") +
      "\nİlk girişte kendi şifrenizi belirleyin.";
    try {
      await navigator.clipboard.writeText(t);
      toast("Liste kopyalandı.");
    } catch (_) {
      toast("Kopyalanamadı; listeyi seçip elle kopyalayın.");
    }
  }
});
document.addEventListener("change", e => {
  const d = e.target.dataset || {};
  if (d.sfsec === undefined || !S.sfF) return;
  e.target.checked ? S.sfF.sec.add(d.sfsec) : S.sfF.sec.delete(d.sfsec);
  render();
});
