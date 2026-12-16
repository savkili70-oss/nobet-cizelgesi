/* Nöbet Çizelgesi · 11-toplu-kurulum.js
   Toplu kurulum (yalnız yönetici): araclar/excel-kurulum.py ile Excel listesinden üretilen JSON dosyası seçilir;
   gruplar, kullanıcılar (kişi Google ile girip adını seçer), çizelgedeki kişiler, nöbet sorumlusu ve ayın gün kayıtları tek seferde yazılır.
   Zaten var olan kullanıcı adları yeniden açılmaz; dosya ikinci kez yüklenirse yalnız eksikler tamamlanır.
   Kişisel veri içeren dosya yayına (public/) konmaz; yönetici kendi bilgisayarından seçer.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* kişi adıyla eşlenir; eski kayıtlarda ad alanı kullanıcı adı olabilir */
function tkBul(L, kul, ad) {
  return L.find(x => [x.ad, x.adSoyad].some(a => a && [kul, ad].some(b => b && kulNorm(a) === kulNorm(b)))) || null;
}
function tkVarMi(k) {
  return tkBul(kulL(), k.kul, k.ad);
}
function tkHTML() {
  if (!kulYon(kulCur())) return "";
  const T = S.tk || {};
  let h = `<div class="nb-sf tk"><div class="ku-bh"><b>Toplu kurulum (dosyadan)</b><span class="muted">Excel listesinden hazırlanan kurulum dosyasıyla bütün hesapları, grupları ve ayın çizelgesini birlikte açar.</span></div>`;
  if (T.busy)
    return (
      h +
      `<p class="muted" role="status" style="margin:0"><i class="ft-sp"></i> ${esc(T.adim || "Hazırlanıyor…")} Sayfayı kapatmayın.</p></div>`
    );
  if (T.bitti) {
    h += `<p class="note nb-not" role="status">${ICO_I}<span>Kurulum tamamlandı: <b>${T.acilan}</b> yeni kişi, <b>${T.gun}</b> gün kaydı. Kişiler Google ile girip listeden adını seçer.</span></p>`;
    if (T.hata && T.hata.length)
      h += `<ul style="margin:6px 0 0;color:var(--crit);font-size:12.5px">${T.hata.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
    return h + `<div class="adder" style="margin:8px 0 0"><button type="button" class="btn sm" data-act="tkKapat">Kapat</button></div></div>`;
  }
  if (T.veri) {
    const V = T.veri,
      yeni = V.kisiler.filter(k => !tkVarMi(k)).length,
      GA = Object.fromEntries((V.gruplar || []).map(g => [g.id, g.ad]));
    h += `<p style="margin:0 0 6px;font-size:13px"><b>${esc(V.kaynak || "Kurulum dosyası")}</b> · ${esc(V.ay || "")} · ${V.kisiler.length} kişi (${yeni} yeni hesap) · ${V.gunler.length} gün kaydı${V.sorumlu && V.sorumlu.length ? ` · nöbet sorumlusu: ${esc(V.sorumlu.join(", "))}` : ""}</p>
    <div class="ku-tw"><table class="pk-lt"><thead><tr><th>Ad soyad</th><th>Grup</th><th>Durum</th></tr></thead><tbody>${V.kisiler
      .map(k => {
        const var_ = tkVarMi(k);
        return `<tr><td>${esc(k.ad)}</td><td>${esc(k.ky ? "Yönetici" : GA[k.grup] || k.unvan || "—")}${k.gizli ? ' <span class="muted">· çizelgede görünmez</span>' : ""}</td><td>${var_ ? '<span class="st st-ok">zaten var</span>' : "yeni hesap"}</td></tr>`;
      })
      .join("")}</tbody></table></div>
    <p class="muted" style="margin:6px 0 0;font-size:12.5px">Yeni kişiler Google ile girip listeden adını seçer. Aynı günlere girilmiş kayıtların üzerine yazılır.</p>
    <div class="adder" style="margin:8px 0 0"><button type="button" class="btn pri" data-act="tkBasla">Kurulumu başlat</button><button type="button" class="btn" data-act="tkKapat">Vazgeç</button></div>`;
    return h + `</div>`;
  }
  h += `<label class="btn sm" style="cursor:pointer">Kurulum dosyası seç (.json)…<input type="file" id="tk-dosya" accept=".json,application/json" hidden></label>`;
  if (T.err) h += `<p style="margin:6px 0 0;color:var(--crit);font-size:12.5px">${esc(T.err)}</p>`;
  return h + `</div>`;
}
document.addEventListener("change", e => {
  if (e.target.id !== "tk-dosya") return;
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const V = JSON.parse(String(r.result || ""));
      if (V.tur !== "nobet-toplu-kurulum" || !Array.isArray(V.kisiler) || !Array.isArray(V.gunler))
        throw new Error("biçim");
      S.tk = { veri: V };
    } catch (_) {
      S.tk = { err: "Bu dosya bir toplu kurulum dosyası değil." };
    }
    render();
  };
  r.readAsText(f, "utf-8");
});
Object.assign(GIRACT, {
  tkKapat() {
    S.tk = null;
    render();
  },
  async tkBasla() {
    const V = S.tk && S.tk.veri;
    if (!V || S.tk.busy || !kulYon(kulCur())) return;
    const T = (S.tk = { busy: true, adim: "Gruplar hazırlanıyor…" });
    render();
    /* ekip ve gün kayıtları yalnız ilk kurulumda yazılır: sorumlu seçildikten sonra dosya yeniden yüklenirse
       o arada değişen nöbetler eski hâline dönmesin */
    const listeYaz = ecYazar() && (!ndSorL().length || ndSorKul(kulCur())),
      notlar = [];
    /* 1. gruplar */
    const G = kulGrL().map(g => ({ ...g }));
    (V.gruplar || []).forEach(g => {
      if (!G.some(x => x.id === g.id))
        G.push({ id: g.id, ad: g.ad, h: nbSevYaz({ is: "yok", kisi: "yok", yon: "yok" }, g.nb === "kendi" ? "kendi" : "tum") });
    });
    const L = kulL().map(u => ({ ...u }));
    const kaydet = () => {
      S.giris = { ...(S.giris || {}), grup: G };
      kulSave("", L);
    };
    kaydet();
    /* 2. hesaplar ve çizelgedeki kişiler */
    const R = [],
      hata = [];
    let i = 0;
    for (const k of V.kisiler) {
      i++;
      T.adim = `${i}/${V.kisiler.length} · ${k.ad}`;
      render();
      let u = tkBul(L, k.kul, k.ad);
      if (!u) {
        const grupNb = ((V.gruplar || []).find(g => g.id === k.grup) || {}).nb;
        u = {
          id: FB.yeniKimlik(),
          ad: k.ad,
          adSoyad: k.ad,
          h: nbSevYaz({ is: "yok", kisi: "yok", pn: "yok", yon: "yok" }, (k.nb || grupNb) === "kendi" ? "kendi" : "tum"),
          ky: false,
          ...(k.unvan ? { unvan: String(k.unvan).slice(0, 60) } : {}),
          ...(k.grup && G.some(g => g.id === k.grup) ? { grup: k.grup } : {})
        };
        L.push(u);
        kaydet();
        R.push(k.ad);
        if (k.ky) notlar.push(`${k.ad}: Gmail ile kaydolunca yönetici yapabilirsiniz`);
      }
      if (k.gizli) ecUyeKaydet("k_" + u.id, { kul: u.id, gizli: true });
      else if (k.key && listeYaz)
        ecUyeKaydet(k.key, {
          ad: k.ad,
          unvan: k.unvan || "",
          elle: true,
          hafta: k.hafta || {},
          hesap: u.id,
          ...(k.sira != null ? { sira: k.sira } : {})
        });
      /* ilk kurulumdan sonra yalnız var olan çizelge kaydına hesap bağlanır */ else if (k.key && S.ekU && S.ekU.has(k.key))
        ecUyeKaydet(k.key, { hesap: u.id });
      else if (k.key) notlar.push(`${k.ad}: çizelgeye Hazırla › Ekip ve haftalık plan'dan ekleyin`);
    }
    /* 3. gün kayıtları (400'lük gruplar hâlinde) — yalnız listeyi yazabilen */
    let gun = 0;
    const GL = listeYaz ? V.gunler.filter(g => g && g.uye && /^\d{4}-\d{2}-\d{2}$/.test(g.tarih || "")) : [];
    if (!listeYaz && V.gunler.length) notlar.push("Gün kayıtları Hazırla › Diğer araçlar › Excel'den yükle ile işlenir.");
    if (GL.length) await Promise.all(Object.values(S.q || {}));
    for (let j = 0; j < GL.length; j += 400) {
      T.adim = `Çizelge yazılıyor (${Math.min(j + 400, GL.length)}/${GL.length})…`;
      render();
      const b = FB.db.batch();
      GL.slice(j, j + 400).forEach(g => b.set(FB.db.doc("ekipGun/" + ecId(g.uye, g.tarih)), g));
      try {
        await b.commit();
        gun += Math.min(400, GL.length - j);
      } catch (e) {
        hata.push("Çizelge kayıtları yazılamadı: " + errMsg(e));
      }
    }
    /* 4. nöbet sorumlusu */
    const sor = (V.sorumlu || []).map(n => (tkBul(L, n, (V.kisiler.find(k => k.kul === n) || {}).ad) || {}).id).filter(Boolean);
    if (sor.length) {
      S.ekA = { ...(S.ekA || {}), sorumlu: [...new Set([...((S.ekA && S.ekA.sorumlu) || []), ...sor])] };
      const data = { ...S.ekA };
      enqueue("ekipAyar/genel", () => S.db.doc("ekipAyar/genel").set(data));
      yetkiEsitle();
    }
    S.tk = { bitti: true, acilan: R.length, gun, hata: [...hata, ...notlar] };
    render();
    toast(`Toplu kurulum bitti: ${R.length} kişi, ${gun} gün kaydı.`);
  }
});
