/* Nöbet Çizelgesi · 05-bos-gun-talepleri.js
   Boş gün talepleri (önümüzdeki 12 ay).
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---- Boş gün talebi: kişi boş kalmak istediği günleri ve gerekçesini yazar → nöbet sorumlusu ya da yönetici Hazırla ekranında
   gün gün karar verir (kayıttaki sonuc) → onaylanınca liste en az değişiklikle yeniden şekillenir (15-yillik-liste.js) ---- */
const NT_SON = 25;
/* talep son günü: nöbet sorumlusu Hazırla ekranından değiştirir (ekipAyar/genel.ntSon) */
const ntSonGun = () => Math.max(1, Math.min(28, +(S.ekA && S.ekA.ntSon) || NT_SON));
/* talebin ayı: kişi önümüzdeki 12 aydan birini seçer (S.ntAy). Yıllık liste hazır olsa da talep açıktır; onaylanınca liste o kişiye
   göre yeniden şekillenir (15-yillik-liste.js). Bir sonraki ay son günden sonra kapanır; içinde bulunulan ay yalnız görüntülenir */
const ntAyEk = (ay, n) => {
  const d = new Date(+ay.slice(0, 4), +ay.slice(5, 7) - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const ntAyAd = ay => `${AYLAR[+ay.slice(5) - 1]} ${ay.slice(0, 4)}`;
const ntAcik = ay => {
  const b = gzToday(),
    ilk = ntAyEk(b.slice(0, 7), 1);
  return ay > ilk || (ay === ilk && +b.slice(8, 10) <= ntSonGun());
};
/* form yeni açılırken: önceden bakılmış kapalı bir ayda kalınmaz */
const ntAcikAy = () => {
  if (S.ntAy && !ntAcik(S.ntAy)) S.ntAy = null;
};
function ntAyBilgi() {
  const bu = gzToday().slice(0, 7),
    enSon = ntAyEk(bu, 12),
    ilk = ntAyEk(bu, 1),
    ay = S.ntAy && S.ntAy >= bu && S.ntAy <= enSon ? S.ntAy : ntAcik(ilk) ? ilk : ntAyEk(bu, 2);
  return {
    ay,
    ad: ntAyAd(ay),
    acik: ntAcik(ay),
    son: `${ntSonGun()} ${AYLAR[+ntAyEk(ay, -1).slice(5) - 1]}`,
    onceki: ay > bu,
    sonraki: ay < enSon
  };
}
/* karar verilmiş günler ve onaylanmış günler */
const ntKararli = r => new Set(((r && r.gunler) || []).filter(t => r.sonuc && r.sonuc[t])),
  ntKabul = r => ((r && r.gunler) || []).filter(t => r.sonuc && r.sonuc[t] && r.sonuc[t].k === "kabul"),
  ntBekleyen = r => ((r && r.gunler) || []).filter(t => !(r.sonuc && r.sonuc[t]));
/* taslakken verilmiş kararın notu yayından sonra eskir: kişi listeyi zaten görür */
const ntKararNot = (s, t) => (s.n === YAYIN_BEKLER && !yayinTaslak(t) ? "" : s.n || "");
/* t, kişinin onaylanmış boş günü mü */
const ntOnayli = (key, t) => ntKabul(ntGet(t.slice(0, 7), key)).includes(t);
const ntId = (ay, key) => `${ay}_${key}`,
  ntGet = (ay, key) => (S.ntL || new Map()).get(ntId(ay, key)) || null;
function ntAyL(ay) {
  return [...(S.ntL || new Map()).values()].filter(r => r && r.ay === ay);
}
/* önceki n ayda istenen günlerden kaçı karşılandı: o gün görevi yoksa karşılanmış sayılır */
function ntKarsilama(key, ay, n) {
  const u = ecUyeler().find(x => x.key === key);
  let ist = 0,
    kar = 0;
  if (!u) return { ist, kar };
  ecAylar(ay, n || 3).forEach(a => {
    const r = ntGet(a, key);
    if (!r) return;
    (r.gunler || []).forEach(t => {
      ist++;
      if (!ndNobet(u, t)) kar++;
    });
  });
  return { ist, kar };
}
function ntPanelHTML() {
  const ben = ndBen();
  if (!ben) return "";
  const A = ntAyBilgi(),
    r = ntGet(A.ay, ben.key);
  if (!S.ntF || S.ntF.ay !== A.ay || S.ntF.kim !== ben.key)
    S.ntF = { ay: A.ay, kim: ben.key, gunler: new Set(), not: "", kirli: false };
  const f = S.ntF;
  if (!f.kirli) {
    f.gunler = new Set((r && r.gunler) || []);
    /* ay değiştirince yazılmış gerekçe yeni aya da gelir */
    f.not = (r && r.not) || S.ntNot || "";
  }
  /* başka aylarda seçilip henüz kaydedilmemiş günler: hepsi tek kaydetmeyle gider (ör. 30 Ocak – 2 Şubat) */
  const dr = ntTaslak(ben.key),
    otomatik = ylGrupMu(ben);
  /* ayın kayıtları yoksa istenir: gelince nöbet günlerinin noktaları çizilir */
  ylYuklu(A.ay + "-01", A.ay + "-31");
  const [y, m] = A.ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate(),
    ilk = ecWd(`${A.ay}-01`),
    yaz = A.acik && !!S._cw && !ND_ON,
    kr = ntKararli(r);
  const hucre = d => {
    const t = `${A.ay}-${String(d).padStart(2, "0")}`,
      w = ecWd(t),
      on = f.gunler.has(t),
      tt = ecTatil(t),
      k = kr.has(t) ? r.sonuc[t].k : "",
      nb = loNbVar(ben, t);
    return `<button type="button" class="nt-g${on ? " on" : ""}${k ? (k === "kabul" ? " kabul" : " red") : ""}${nb ? " nb" : ""}${w >= 5 ? " hs" : ""}${tt ? " tat" : ""}" data-act="ntGun" data-t="${t}" aria-pressed="${on}"${yaz && !k ? "" : " disabled"} title="${d} ${AYLAR[m - 1]} ${EC_GUN[w]}${tt ? " · " + esc(tt) : ""}${nb ? " · nöbetiniz var" : ""}${k ? (k === "kabul" ? " · onaylandı" : " · reddedildi") : ""}">${d}</button>`;
  };
  return `<div class="ec-f nt" id="nt-p"><div class="ec-fh"><b>Boş gün talebim</b><span style="flex:1"></span><button type="button" class="ec-x" data-act="ntAc" aria-label="Kapat">×</button></div>
   <div class="u-ay"><button type="button" class="u-ib" data-act="ntAyGit" data-d="-1" aria-label="Önceki ay"${A.onceki ? "" : " disabled"}>‹</button><b>${A.ad}</b><button type="button" class="u-ib" data-act="ntAyGit" data-d="1" aria-label="Sonraki ay"${A.sonraki ? "" : " disabled"}>›</button></div>
   <p class="nt-b${A.acik ? "" : " kap"}">${A.acik ? `Boş kalmak istediğiniz günleri işaretleyin; son gün <b>${A.son}</b>. ${otomatik ? "Onaylanınca liste kendiliğinden güncellenir." : "Onaylanınca listeyi nöbet sorumlusu düzenler."}` : `<b>${A.ad}</b> talepleri <b>${A.son}</b> günü kapandı. Daha ileri bir ay için talep girebilir ya da bu ay için nöbet değişimi isteyebilirsiniz.`}</p>
   <div class="nt-cal" role="group" aria-label="${A.ad} günleri"><div class="nt-hd">${EC_GUN.map(g => `<span>${g.slice(0, 2)}</span>`).join("")}</div><div class="nt-gr">${"<span></span>".repeat(ilk)}${[...Array(n)].map((_, i) => hucre(i + 1)).join("")}</div></div>
   <p class="nt-sec">${
     f.gunler.size
       ? `${A.ad} için seçilen ${f.gunler.size} gün: <b>${[...f.gunler]
           .sort()
           .map(t => +t.slice(8))
           .join(", ")}</b>`
       : "Henüz gün seçilmedi."
   }${dr.length ? `<br>Ayrıca seçildi: ${dr.map(x => `<b>${ntAyAd(x.ay)}</b> ${[...x.gunler].filter(t => !ntKararli(ntGet(x.ay, ben.key)).has(t)).sort().map(t => +t.slice(8)).join(", ")}`).join(" · ")}` : ""}</p>
   ${r && r.sonuc ? `<div class="lo-tl nt-sonuc"><b>Karar</b><div>${Object.entries(r.sonuc)
     .sort()
     .map(([t, s]) => `<span class="lo-s ${s.k === "kabul" ? "kabul" : "red"}">${+t.slice(8)} · ${s.k === "kabul" ? "onaylandı" : "reddedildi"}<small>${esc(ntKararNot(s, t))}</small></span>`)
     .join("")}</div></div>` : ""}<label class="fld" style="margin:0"><span>Gerekçe <b>(zorunlu)</b> <small class="muted">· ör. sınav, düğün; sağlık ayrıntısı yazmayın</small></span><textarea class="in" rows="2" maxlength="300" data-ntnot${yaz ? "" : " disabled"} placeholder="ör. 12–14 arası şehir dışındayım">${esc(f.not || "")}</textarea></label>
   <div class="adder" style="margin:0">${yaz ? `<button type="button" class="btn pri" data-act="ntKaydet">${dr.length ? `Talepleri onaya gönder (${dr.length + (f.gunler.size ? 1 : 0)} ay)` : "Talebi onaya gönder"}</button>${r && ntBekleyen(r).length ? `<button type="button" class="btn sm dng${S.arm === "nt:sil" ? " arm" : ""}" data-act="ntSil">${S.arm === "nt:sil" ? "Bekleyen günler geri çekilsin mi?" : "Talebi geri çek"}</button>` : ""}` : ""}<span class="muted nt-dr">${r ? `Kayıtlı talep: ${(r.gunler || []).length} gün · ${ndSaat(r.zaman)}` : "Kayıtlı talep yok"}${f.kirli ? " · kaydedilmemiş değişiklik var" : ""}</span></div>
   <p class="muted" style="margin:0;font-size:12px">${yayinGizli(A.ay + "-01") ? "Bu ayın listesi henüz yayınlanmadı; nöbetleriniz burada görünmez ama talep girebilirsiniz." : "Noktalı günlerde nöbetiniz var."}${otomatik ? " Onaylanan günün yerine, yılın dengesini koruyan başka bir gün yazılır." : ""}</p>
   ${!S._cw ? `<p class="note nd-izn">${ICO_I}<span>Bu hesapla sayfada değişiklik yapılamıyor.</span></p>` : ""}</div>`;
}
/* kaydedilmemiş başka ay seçimleri */
const ntTaslak = kim => [...(S.ntDr || new Map()).values()].filter(x => x.kim === kim && x.gunler.size && ntAcik(x.ay));
/* kişinin kendi talepleri: hangi gün bekliyor, hangisi onaylandı ya da reddedildi. yeni: yalnız bekleyen ve son 7 günde karar verilenler */
function ntTaleplerimHTML(ben, yeni) {
  const bug = gzToday(),
    esik = new Date(Date.now() - 7 * 864e5).toISOString(),
    L = [...(S.ntL || new Map()).values()]
      .filter(r => r && r.uye === ben.key && r.ay >= bug.slice(0, 7))
      .map(r => ({ r, G: (r.gunler || []).filter(t => !yeni || (r.sonuc && r.sonuc[t] ? String(r.sonuc[t].zaman || "") > esik : t > bug)).sort() }))
      .filter(x => x.G.length)
      .sort((a, b) => a.r.ay.localeCompare(b.r.ay));
  if (!L.length) return "";
  return `<section class="u-kart"><div class="u-kart-b"><h3>Boş gün taleplerim</h3></div><ul class="yl-il">${L.map(
    ({ r, G }) =>
      `<li><button type="button" class="u-link" data-act="ntAyAc" data-ay="${esc(r.ay)}">${ntAyAd(r.ay)} ${uSvg(U_IC.sag, 2.2)}</button><div class="lo-tl"><div>${G.map(t => {
        const k = r.sonuc && r.sonuc[t];
        return `<span class="lo-s ${k ? (k.k === "kabul" ? "kabul" : "red") : "bek"}">${ylGn(t)} · ${k ? (k.k === "kabul" ? "onaylandı" : "reddedildi") : t > bug ? "onay bekliyor" : "karar verilmedi"}${k && ntKararNot(k, t) ? `<small>${esc(ntKararNot(k, t))}</small>` : ""}</span>`;
      }).join("")}</div></div></li>`
  ).join("")}</ul></section>`;
}
/* giriş sayfasındaki nöbet kartında kısa düğme */
function ntKisaHTML() {
  const A = ntAyBilgi(),
    ben = ndBen(),
    r = ben && ntGet(A.ay, ben.key);
  if (!ben) return "";
  return `<div class="nt-k"><button type="button" class="btn sm${S.ntAc ? " on" : ""}" data-act="ntAc" aria-expanded="${!!S.ntAc}">Boş gün talebi · ${A.ad}${r ? ` · ${(r.gunler || []).length} gün ✓` : ""}</button><span class="muted">${A.acik ? `${A.son} gününe kadar girilebilir` : `${A.son} günü kapandı`}</span></div>${S.ntAc ? ntPanelHTML() : ""}`;
}
/* planlayıcıda: o ayın talepleri ve tek tuşla plana katma */
function ntNpHTML(ay, G) {
  const N = S.ecNp || {},
    [y, m] = ay.split("-").map(Number),
    AYK = `${AYLAR[m - 1]} ${y}`,
    L = ntAyL(ay).filter(r => G.some(u => u.key === r.uye) && ((r.gunler || []).length || r.not));
  if (!L.length)
    return `<div class="nt-np bos"><b>Personel talepleri · ${AYK}</b><span class="muted">Bu ay için girilmiş boş gün talebi yok. Personel, sonraki ayın talebini ayın ${NT_SON}'ine kadar “Boş gün talebi” ile girer.</span></div>`;
  const on = !!N.tlp;
  return `<div class="nt-np${on ? " on" : ""}"><div class="nt-nph"><b>Personel talepleri · ${AYK}</b><span class="muted">${L.length} kişi talep girdi</span><span style="flex:1"></span><button type="button" class="btn sm${on ? "" : " pri"}" data-act="ntNpEkle" aria-pressed="${on}">${on ? "✓ Talepler plana eklendi · çıkar" : "Talepleri plana ekle"}</button></div>
   <div class="tw"><table class="nt-npt"><thead><tr><th>Kişi</th><th>Boş istenen günler</th><th>Özel durum</th><th title="Son 3 ayda istenen günlerden karşılanan">Önceki talepler</th></tr></thead><tbody>${L.map(
     r => {
       const u = G.find(x => x.key === r.uye),
         k = ntKarsilama(r.uye, ay, 3);
       return `<tr><th>${esc(u ? u.ad : r.ad || "")}</th><td class="mono">${
         (r.gunler || [])
           .map(t => +String(t).slice(8))
           .sort((a, b) => a - b)
           .join(", ") || "—"
       }</td><td>${r.not ? esc(r.not) : '<span class="muted">—</span>'}</td><td>${k.ist ? `${k.kar}/${k.ist} karşılandı${k.kar < k.ist ? ' <span class="st st-warn">öncelikli</span>' : ""}` : '<span class="muted">yok</span>'}</td></tr>`;
     }
   ).join("")}</tbody></table></div>
   <label class="chk nt-npn"><input type="checkbox" data-ntnpnot${N.tlpNot ? " checked" : ""}> Özel durum notlarını da Claude'a gönder <span class="muted">(adlar kodlanır; önce notlara bakın)</span></label>
   <p class="muted" style="margin:0;font-size:12px">Eklenince Claude boş gün taleplerini mümkün olduğunca karşılar; aynı güne çakışan taleplerde önceki aylarda talebi karşılanmamış kişiye öncelik verir. Art arda nöbet yok, en az 11 saat dinlenme ve ayda en fazla 2 gün aşırı kuralları geçerlidir.</p></div>`;
}
/* Claude'a giden bölüm: yalnız kodlar ve gün numaraları (not, işaretlenirse kodlanarak) */
function ntPrompt(c) {
  const L = c.TL || [];
  if (!L.length) return "";
  const R = [...L].sort(
    (a, b) =>
      b.k.ist - b.k.kar - (a.k.ist - a.k.kar) ||
      (a.k.ist ? a.k.kar / a.k.ist : 0.5) - (b.k.ist ? b.k.kar / b.k.ist : 0.5)
  );
  return `\nPERSONEL BOŞ GÜN TALEPLERİ (kod → boş kalmak istediği gün numaraları):\n${L.map(o => `${o.x.kod}: ${o.gunler.join(", ") || "gün belirtmedi"}${o.not ? ` · not: ${ecKodla(o.not, c.tum).replace(/\s+/g, " ")}` : ""}`).join("\n")}\n\nTALEP ÖNCELİĞİ (çakışmada yukarıdan aşağıya; son 3 ayda karşılanan / istenen gün):\n${R.map(o => `${o.x.kod}: ${o.k.ist ? `${o.k.kar}/${o.k.ist}${o.k.kar < o.k.ist ? " · önceki talebi tam karşılanmadı, öncelikli" : " · önceki talebi karşılandı"}` : "önceki talebi yok"}`).join("\n")}\n`;
}
