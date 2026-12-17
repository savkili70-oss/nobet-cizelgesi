/* Nöbet Çizelgesi · 08-kullanicilar.js
   Çıkış, kullanıcılar ve yetkiler paneli (bağlı Gmail ve telefon hesapları).
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---------- Çıkış ---------- */
Object.assign(GIRACT, {
  kulOut() {
    /* Firebase oturumunu kapatır, cihazdaki önbelleği siler ve sayfayı yeniler */
    toast("Çıkış yapılıyor…");
    FB.cikis();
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
/* üst çubuktaki "Kullanıcılar" düğmesi: yalnız yönetici görür; paneli açıp oraya götürür */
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

/* ---------- Kullanıcılar ve yetkiler (yalnız yönetici görür): hesap, unvan, görev grubu, nöbet listesini görme düzeyi, bağlı Gmail.
   Gözetim sayfasındaki paneldir; bu sayfada yalnız nöbetle ilgili sütunlar bırakıldı. Kayıt biçimi aynıdır. ---------- */
const KUL_KOD = { yok: "–", gor: "G", duz: "D" };
const KUL_IC_BAG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 15l-2 2a3.5 3.5 0 0 1-5-5l3-3M15 9l2-2a3.5 3.5 0 0 1 5 5l-3 3M4 4l16 16"/></svg>',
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
  const vaz = (t, act, id, evet) =>
    `<div class="ku-x ku-xs"><span>${t}</span><button type="button" class="btn sm dng arm" data-act="${act}" data-id="${esc(id)}">${evet || "Evet, sil"}</button><button type="button" class="btn sm" data-act="kulVaz">Vazgeç</button></div>`;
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
      kop = S.arm === "bag:" + u.id,
      arm = S.arm === "kul:" + u.id,
      sor = ndSorKul(u),
      uy = U.find(x => x.kulId === u.id && !x.kul);
    const nb = H.ky
      ? `<span class="ku-m" title="Yönetici tüm listeyi görür ve düzenler">${kulBt(u) ? "BT yöneticisi" : "yönetici"}</span>`
      : kulKod(
          nbSevH(H),
          "un_" + u.id,
          `data-nbs="u:${esc(u.id)}"`,
          NB_OP,
          `${u.ad} · nöbet listesi`,
          g ? `Gruptan gelir: ${g.ad}` : ""
        );
    return `<tr class="${kop || arm ? "kag-ac" : ""}"><td class="ku-ad" data-l=""><div class="ku-n"><b>${esc(u.adSoyad || u.ad)}</b>${me && me.id === u.id ? '<span class="st st-ok">siz</span>' : ""}${u.bekliyor ? '<span class="ku-ilk" title="Henüz girip adını seçmedi">kaydolmadı</span>' : ""}${sor ? '<span class="st st-warn" title="Nöbet sorumlusu: listeyi hazırlar, değişim taleplerine son onayı verir">sorumlu</span>' : ""}</div><input class="in ku-un" data-kulad="${esc(u.id)}" value="${esc(u.adSoyad || "")}" placeholder="+ ad soyad" aria-label="${esc(u.ad)} adı soyadı"><input class="in ku-un" list="kul-unv" data-kulu="${esc(u.id)}" value="${esc(u.unvan || "")}" placeholder="+ unvan" aria-label="${esc(u.ad)} unvanı">${u.eposta ? `<small class="muted ku-ep">${esc(u.eposta)}</small>` : ""}${uy ? `<small class="muted">çizelgede: ${esc(uy.ad)}</small>` : ""}</td>
     <td class="ku-gr" data-l="Grup"><select class="in ku-gs" data-kulgr="${esc(u.id)}" aria-label="${esc(u.ad)} görev grubu"><option value="">— grup yok —</option>${GR.map(x => `<option value="${esc(x.id)}"${u.grup === x.id ? " selected" : ""}>${esc(x.ad)}</option>`).join("")}</select></td>
     <td class="ku-k" data-l="Nöbet listesi">${nb}</td>
     <td class="ku-c" data-l="Yönetici"><input type="checkbox" data-kulky="${esc(u.id)}"${H.ky ? " checked" : ""}${kulBt(u) ? " disabled" : ""} aria-label="${esc(u.ad)} · yönetici" title="${kulBt(u) ? "BT yöneticisi: tam yetkili, buradan kaldırılamaz" : "Yönetici: kullanıcıları yönetir, nöbet sorumlusunu seçer, listeyi düzenler, talepleri onaylar"}"></td>
     <td class="ku-is">${u.eposta && !H.ky ? `<button type="button" class="ku-ib" data-act="kulBag" data-id="${esc(u.id)}" aria-label="${esc(u.ad)} · hesap bağını kaldır" title="Hesap bağını kaldır (yanlış kişi seçtiyse ya da hesap değişecekse)">${KUL_IC_BAG}</button>` : `<span class="ku-ib ku-ib0"></span>`}${H.ky ? `<span class="ku-ib ku-ib0" title="Yönetici silinemez"></span>` : `<button type="button" class="ku-ib ku-sil" data-act="kulDel" data-id="${esc(u.id)}" aria-label="${esc(u.ad)} · sil" title="Sil">${KUL_IC_SIL}</button>`}</td></tr>
     ${kop ? `<tr class="ku-xr"><td colspan="5">${vaz(`<b>${esc(u.ad)}</b> ile <b>${esc(u.eposta || "")}</b> bağı kaldırılsın mı? Erişimi hemen kapanır, ad yeniden seçilebilir olur.`, "kulBag", u.id, "Evet, kaldır")}</td></tr>` : ""}${arm ? `<tr class="ku-xr"><td colspan="5">${vaz(`<b>${esc(u.ad)}</b> silinsin mi? Geri alınamaz.`, "kulDel", u.id)}</td></tr>` : ""}`;
  };
  const grT = `<div class="kul-gr"><div class="ku-bh"><b>Görev grupları</b><span class="muted">Gruba atanan kullanıcının nöbet listesi düzeyi gruptan gelir; yöneticilik kişiye özeldir.</span></div>
    ${GR.length ? `<div class="ku-tw"><table class="ku-t ku-tg"><colgroup><col><col class="c-nb"><col class="c-n"><col class="c-is1"></colgroup><thead><tr><th>Grup</th><th title="Nöbet listesinin tamamını mı, yalnız kendi nöbetlerini mi görür">Nöbet listesi</th><th title="Gruptaki kullanıcı sayısı">Üye</th><th aria-label="İşlem"></th></tr></thead><tbody>${GR.map(rowG).join("")}</tbody></table></div>` : ""}
    <div class="ku-ye"><input class="in" id="grp-ad" placeholder="Yeni görev grubu, ör. Ambulans Şoförü" autocomplete="off" aria-label="Yeni görev grubu adı"><button type="button" class="btn sm" data-act="grpEkle">Grup ekle</button></div></div>`;
  return `<div class="kul-w" id="kullanicilar"><button type="button" class="btn kul-b" data-act="kulTog" aria-expanded="${open}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.3"/><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0"/><path d="M16.5 5.2a3.3 3.3 0 0 1 0 5.6M18.5 14.2a6.5 6.5 0 0 1 3 5.3"/></svg>Kullanıcılar ve yetkiler <span class="muted">· ${L.length ? L.length + " kullanıcı" : "tanımlı değil"}${GR.length ? ` · ${GR.length} görev grubu` : ""}</span><span style="flex:1"></span>${open ? "Kapat ▴" : "Aç ▾"}</button>
   ${
     !open
       ? ""
       : `<div class="kul-p">
    <p class="note ku-not">${ICO_I}<span>Herkes Gmail (Google) hesabıyla girer ve ilk girişte bu listeden adını seçer. Bir adı yalnız bir hesap alabilir. Listede tanımadığınız bir Gmail görürseniz bağını kaldırın.</span></p>
    <div class="ku-lej" aria-label="Kodlar"><span><b class="ks-c ks-gor">T</b>tüm nöbet listesini görür</span><span><b class="ks-c ks-yok">K</b>yalnız kendi nöbetlerini görür</span><span><b>Yönetici</b> kullanıcıları yönetir, listeyi düzenler, talepleri onaylar</span><span><b>Sorumlu</b> listeyi hazırlar, son onayı verir (değişim talepleri bölümünden seçilir)</span></div>
    ${grT}
    ${L.length ? `<div class="ku-bh"><b>Kullanıcılar</b><span class="muted">${L.length} kişi · bir koda tıklamak yetkiyi hemen değiştirir</span></div><div class="ku-tw"><table class="ku-t ku-tu"><colgroup><col><col class="c-gr"><col class="c-nb"><col class="c-yn"><col class="c-is"></colgroup><thead><tr><th>Kullanıcı</th><th>Görev grubu</th><th title="Nöbet listesinin tamamını mı, yalnız kendi nöbetlerini mi görür">Nöbet listesi</th><th title="Kullanıcı yönetimi">Yönetici</th><th aria-label="İşlem"></th></tr></thead><tbody>${L.map(rowU).join("")}</tbody></table></div>` : ""}
    ${typeof tkHTML === "function" ? tkHTML() : ""}
    <div class="kul-yeni"><b>Yeni kullanıcı</b><div class="ku-yf"><label class="fld"><span>Ad soyad</span><input class="in" id="kul-adsoyad" autocomplete="off" placeholder="ör. Ayşe Yılmaz"></label><label class="fld"><span>Unvan</span><input class="in" id="kul-un" list="kul-unv" placeholder="ör. Sağlık Personeli" autocomplete="off"></label>${L.length && GR.length ? `<label class="fld"><span>Görev grubu</span><select class="in" id="kul-grp"><option value="">— grup yok —</option>${GR.map(x => `<option value="${esc(x.id)}">${esc(x.ad)}</option>`).join("")}</select></label>` : ""}</div>
     ${L.length ? `<div class="ku-yk"><span class="ku-yd"><span>Nöbet listesi</span>${kulKod("tum", "kul-nb", "", NB_OP, "Yeni kullanıcı · nöbet listesi")}</span><label class="chk" title="Nöbet tutmayan (ör. diyetisyen, fizyoterapist) kişilerde kapatın; listeyi yalnız görürler"><input type="checkbox" id="kul-cz" checked> Çizelgede yer alsın (nöbet tutar)</label><button type="button" class="btn pri" data-act="kulAdd">Kullanıcı ekle</button></div>` : `<p class="muted" style="font-size:12.5px;margin:0">İlk kullanıcı yönetici olarak oluşturulur.</p><div><button type="button" class="btn pri" data-act="kulAdd">Kullanıcı ekle</button></div>`}</div>
    ${S.kulErr ? `<p style="margin:8px 0 0;color:var(--crit);font-size:12.5px">${esc(S.kulErr)}</p>` : ""}${kulUnvDL()}<p class="muted" style="font-size:12px;margin:8px 0 0">Nöbet sorumlusu yeni hesabı “Ekip ve haftalık plan” bölümünde çizelgedeki adına bağlar; giriş yapan kişi kendi nöbetlerini ve taleplerini görür.</p></div>`
   }</div>`;
}
Object.assign(GIRACT, {
  kulTog() {
    S.kulO = !S.kulO;
    S.kulErr = "";
    render();
    if (S.kulO)
      requestAnimationFrame(() =>
        document.getElementById("kullanicilar")?.scrollIntoView({ block: "nearest", behavior: "smooth" })
      );
  },
  kulVaz() {
    S.arm = null;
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
  kulAdd() {
    if (!kulYon(kulCur())) return;
    const L = kulL().map(u => ({ ...u })),
      ad = String(document.getElementById("kul-adsoyad")?.value || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 80);
    const err = !ad ? "Ad soyad yazın." : L.some(u => kulNorm(u.adSoyad || u.ad) === kulNorm(ad)) ? "Bu ad zaten listede." : "";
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
      cz = document.getElementById("kul-cz") ? !!document.getElementById("kul-cz").checked : true,
      uid = FB.yeniKimlik();
    const H = nbSevYaz({ is: "yok", kisi: "yok", pn: "yok", yon: "yok" }, nb);
    const u = {
      id: uid,
      ad,
      adSoyad: ad,
      h: H,
      ky: false,
      ...(unv ? { unvan: unv } : {}),
      ...(grp && kulGrL().some(g => g.id === grp) ? { grup: grp } : {})
    };
    L.push(u);
    S.kulErr = "";
    kulSave("", L);
    /* hesap kaydı (k_<uid>): nöbet tutmayan kişi çizelgede gizlidir; tutanın payı bu aydan başlar */
    ecUyeKaydet("k_" + uid, { kul: uid, gizli: !cz, ...(cz ? { ilk: gzToday().slice(0, 7) } : {}) });
    render();
    toast(`${ad} eklendi; giriş yapıp adını seçebilir.`);
  },
  async kulBag(b) {
    if (!kulYon(kulCur())) return;
    const u = kulL().find(x => x.id === b.dataset.id);
    if (!u || !u.eposta || kulYon(u)) return;
    if (S.arm !== "bag:" + u.id) {
      S.arm = "bag:" + u.id;
      render();
      return;
    }
    S.arm = null;
    render();
    try {
      await bagKaldir(u.id);
      toast(`${u.ad}: hesap bağı kaldırıldı.`);
    } catch (e) {
      toast("Bağ kaldırılamadı: " + errMsg(e));
    }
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
    /* listeden çıkan kişi hiçbir veriye erişemez; hesabının bağı da kaldırılır */
    bagKaldir(id).catch(e => toast("Hesap bağı kaldırılamadı: " + errMsg(e)));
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
    if (!v) return render();
    u.adSoyad = u.ad = v;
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
    if (kulBt(u)) return render();
    if (!ky && H.ky && L.filter(x => kulYon(x)).length < 2) {
      S.kulErr = "En az bir kullanıcı yönetici kalmalı.";
      render();
      return;
    }
    if (!u.h) {
      u.h = { is: H.is, kisi: H.kisi, pn: H.pn, yon: H.yon };
      delete u.yetki;
    }
    /* kaydolmamış kişi yönetici yapılırsa adını ilk seçen yönetici olurdu */
    if (ky && u.bekliyor) {
      S.kulErr = `${u.ad} önce kaydolmalı; sonra yönetici yapabilirsiniz.`;
      render();
      return;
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
