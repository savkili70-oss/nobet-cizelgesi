/* Nöbet Çizelgesi · 11-toplu-kurulum.js
   Toplu kurulum (yalnız yönetici): araclar/excel-kurulum.py ile Excel listesinden üretilen JSON dosyası seçilir;
   gruplar, kullanıcı hesapları (geçici şifreyle), çizelgedeki kişiler, nöbet sorumlusu ve ayın gün kayıtları tek seferde yazılır.
   Zaten var olan kullanıcı adları yeniden açılmaz; dosya ikinci kez yüklenirse yalnız eksikler tamamlanır.
   Kişisel veri içeren dosya yayına (public/) konmaz; yönetici kendi bilgisayarından seçer.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
function tkVarMi(kul) {
  return kulL().find(x => kulNorm(x.ad) === kulNorm(kul)) || null;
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
    h += `<p class="note nb-not" role="status">${ICO_I}<span>Kurulum tamamlandı: <b>${T.acilan}</b> yeni hesap, <b>${T.gun}</b> gün kaydı. Geçici şifreler hemen yukarıdaki listede; sayfa yenilenince bir daha görünmez, şimdi kopyalayın.</span></p>`;
    if (T.hata && T.hata.length)
      h += `<ul style="margin:6px 0 0;color:var(--crit);font-size:12.5px">${T.hata.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
    return h + `<div class="adder" style="margin:8px 0 0"><button type="button" class="btn sm" data-act="tkKapat">Kapat</button></div></div>`;
  }
  if (T.veri) {
    const V = T.veri,
      yeni = V.kisiler.filter(k => !tkVarMi(k.kul)).length,
      GA = Object.fromEntries((V.gruplar || []).map(g => [g.id, g.ad]));
    h += `<p style="margin:0 0 6px;font-size:13px"><b>${esc(V.kaynak || "Kurulum dosyası")}</b> · ${esc(V.ay || "")} · ${V.kisiler.length} kişi (${yeni} yeni hesap) · ${V.gunler.length} gün kaydı${V.sorumlu && V.sorumlu.length ? ` · nöbet sorumlusu: ${esc(V.sorumlu.join(", "))}` : ""}</p>
    <div class="ku-tw"><table class="pk-lt"><thead><tr><th>Ad soyad</th><th>Kullanıcı adı</th><th>Grup</th><th>Durum</th></tr></thead><tbody>${V.kisiler
      .map(k => {
        const var_ = tkVarMi(k.kul);
        return `<tr><td>${esc(k.ad)}</td><td class="mono">${esc(k.kul)}</td><td>${esc(k.ky ? "Yönetici" : GA[k.grup] || k.unvan || "—")}${k.gizli ? ' <span class="muted">· çizelgede görünmez</span>' : ""}</td><td>${var_ ? '<span class="st st-ok">zaten var</span>' : "yeni hesap"}</td></tr>`;
      })
      .join("")}</tbody></table></div>
    <p class="muted" style="margin:6px 0 0;font-size:12.5px">Yeni hesaplara geçici şifre verilir; kişiler ilk girişte kendi şifrelerini belirler. Aynı günlere girilmiş kayıtların üzerine yazılır.</p>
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
      let u = L.find(x => kulNorm(x.ad) === kulNorm(k.kul));
      if (!u) {
        /* ilk şifre kullanıcı adının kendisi (Firebase en az 6 karakter ister); ilk girişte değiştirilir */
        const sifre = k.kul.length >= 6 ? k.kul : k.kul + sfUret(6 - k.kul.length);
        let uid;
        try {
          uid = await FB.hesapOlustur(k.kul, sifre);
        } catch (e) {
          hata.push(`${k.ad} (${k.kul}): ${FB.authHata(e)}`);
          continue;
        }
        const grupNb = ((V.gruplar || []).find(g => g.id === k.grup) || {}).nb;
        u = {
          id: uid,
          ad: k.kul,
          adSoyad: k.ad,
          h: k.ky
            ? { is: "duz", kisi: "duz", pn: "gor", yon: "duz" }
            : nbSevYaz({ is: "yok", kisi: "yok", pn: "yok", yon: "yok" }, (k.nb || grupNb) === "kendi" ? "kendi" : "tum"),
          ky: !!k.ky,
          ...(k.unvan ? { unvan: String(k.unvan).slice(0, 60) } : {}),
          ...(k.grup && G.some(g => g.id === k.grup) ? { grup: k.grup } : {})
        };
        L.push(u);
        kulDurumYaz(uid, true);
        kaydet();
        R.push({ ad: k.ad, kul: k.kul, sifre });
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
    const sor = (V.sorumlu || []).map(n => (L.find(x => kulNorm(x.ad) === kulNorm(n)) || {}).id).filter(Boolean);
    if (sor.length) {
      S.ekA = { ...(S.ekA || {}), sorumlu: [...new Set([...((S.ekA && S.ekA.sorumlu) || []), ...sor])] };
      const data = { ...S.ekA };
      enqueue("ekipAyar/genel", () => S.db.doc("ekipAyar/genel").set(data));
      yetkiEsitle();
    }
    S.tk = { bitti: true, acilan: R.length, gun, hata: [...hata, ...notlar] };
    if (R.length) S.sfListe = R;
    render();
    toast(`Toplu kurulum bitti: ${R.length} hesap, ${gun} gün kaydı.`);
  }
});
