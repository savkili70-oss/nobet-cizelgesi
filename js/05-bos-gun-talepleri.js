/* Nöbet Çizelgesi · 05-bos-gun-talepleri.js
   Sonraki ay için boş gün talepleri.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---- Gelecek ay boş gün talepleri: nöbet tutan kişi ayın 25'ine kadar SONRAKİ ay için boş kalmak istediği günleri ve özel durumunu yazar;
   nöbeti planlayan "Nöbet planla"da tek tuşla plana katar. Çakışmada önceki aylarda talebi karşılanmamış kişi önceliklidir ---- */
const NT_SON = 25;
/* talep son günü: nöbet sorumlusu Hazırla ekranından değiştirir (ekipAyar/genel.ntSon) */
const ntSonGun = () => Math.max(1, Math.min(28, +(S.ekA && S.ekA.ntSon) || NT_SON));
/* ay için nöbet listesi oluşturuldu mu (otomatik ya da Excel'den): nöbet gruplarından birinin o ayda nöbet kaydı var mı */
function ntListeVar(ay) {
  const G = S.ekG || new Map();
  if (S._ntLV && S._ntLV.G === G && S._ntLV.ay === ay) return S._ntLV.v;
  const gr = typeof LO_GRUP !== "undefined" ? LO_GRUP.map(g => norm(g.unvan)) : [],
    U = new Map(ecUyeler().map(u => [u.key, u]));
  let v = false;
  for (const g of G.values())
    if (g && g.nb && String(g.tarih || "").slice(0, 7) === ay) {
      const u = U.get(g.uye);
      if (u && gr.includes(norm(u.unvan))) {
        v = true;
        break;
      }
    }
  S._ntLV = { G, ay, v };
  return v;
}
function ntAyBilgi(b) {
  b = b || gzToday();
  const y = +b.slice(0, 4),
    m = +b.slice(5, 7),
    g = +b.slice(8, 10),
    d = new Date(y, m, 1),
    d2 = new Date(y, m + 1, 1);
  return {
    ay: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
    ad: `${AYLAR[d.getMonth()]} ${d.getFullYear()}`,
    liste: ntListeVar(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`),
    acik: g <= ntSonGun() && !ntListeVar(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`),
    son: `${ntSonGun()} ${AYLAR[m - 1]}`,
    sonraki: `${AYLAR[d2.getMonth()]} ${d2.getFullYear()}`,
    sonrakiAc: `1 ${AYLAR[d.getMonth()]}`
  };
}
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
    f.not = (r && r.not) || "";
  }
  const [y, m] = A.ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate(),
    ilk = ecWd(`${A.ay}-01`),
    yaz = A.acik && !!S._cw && !ND_ON;
  const hucre = d => {
    const t = `${A.ay}-${String(d).padStart(2, "0")}`,
      w = ecWd(t),
      on = f.gunler.has(t),
      tt = ecTatil(t);
    return `<button type="button" class="nt-g${on ? " on" : ""}${w >= 5 ? " hs" : ""}${tt ? " tat" : ""}" data-act="ntGun" data-t="${t}" aria-pressed="${on}"${yaz ? "" : " disabled"} title="${d} ${AYLAR[m - 1]} ${EC_GUN[w]}${tt ? " · " + esc(tt) : ""}">${d}</button>`;
  };
  return `<div class="ec-f nt" id="nt-p"><div class="ec-fh"><b>Boş gün talebim</b><span class="nt-ay">${A.ad}</span><span style="flex:1"></span><button type="button" class="ec-x" data-act="ntAc" aria-label="Kapat">×</button></div>
   <p class="nt-b${A.acik ? "" : " kap"}">${A.acik ? `Bu talep <b>${A.ad}</b> nöbet planı içindir. Boş kalmak istediğiniz günleri işaretleyin; son gün <b>${A.son}</b>, sonrasında değiştirilemez.` : `<b>${A.ad}</b> talepleri <b>${A.son}</b> günü kapandı; artık değiştirilemez. ${A.sonraki} talepleri ${A.sonrakiAc} günü açılır.`}</p>
   <div class="nt-cal" role="group" aria-label="${A.ad} günleri"><div class="nt-hd">${EC_GUN.map(g => `<span>${g.slice(0, 2)}</span>`).join("")}</div><div class="nt-gr">${"<span></span>".repeat(ilk)}${[...Array(n)].map((_, i) => hucre(i + 1)).join("")}</div></div>
   <p class="nt-sec">${
     f.gunler.size
       ? `${A.ad} için seçilen ${f.gunler.size} gün: <b>${[...f.gunler]
           .sort()
           .map(t => +t.slice(8))
           .join(", ")}</b>`
       : "Henüz gün seçilmedi."
   }</p>
   ${r && r.sonuc ? `<div class="lo-tl nt-sonuc"><b>Değerlendirme</b><div>${Object.entries(r.sonuc)
     .sort()
     .map(([t, s]) => `<span class="lo-s ${s.k === "kabul" ? "kabul" : "red"}">${+t.slice(8)} · ${s.k === "kabul" ? "karşılandı" : "reddedildi"}<small>${esc(s.n || "")}</small></span>`)
     .join("")}</div></div>` : ""}<label class="fld" style="margin:0"><span>Gerekçe <b>(zorunlu)</b> <small class="muted">· ör. sınav, düğün; sağlık ayrıntısı yazmayın</small></span><textarea class="in" rows="2" maxlength="300" data-ntnot${yaz ? "" : " disabled"} placeholder="ör. 12–14 arası şehir dışındayım; hafta içi nöbeti tercih ederim">${esc(f.not || "")}</textarea></label>
   <div class="adder" style="margin:0">${yaz ? `<button type="button" class="btn pri" data-act="ntKaydet">${A.ad} talebini kaydet</button>${r ? `<button type="button" class="btn sm dng${S.arm === "nt:sil" ? " arm" : ""}" data-act="ntSil">${S.arm === "nt:sil" ? "Talep silinsin mi?" : "Talebi sil"}</button>` : ""}` : ""}<span class="muted nt-dr">${r ? `Kayıtlı talep: ${(r.gunler || []).length} gün · ${ndSaat(r.zaman)}` : "Kayıtlı talep yok"}${f.kirli ? " · kaydedilmemiş değişiklik var" : ""}</span></div>
   <p class="muted" style="margin:0;font-size:12px">Talepler mümkün olduğunca karşılanır. Aynı güne birden çok kişi boş isterse, önceki aylarda talebi karşılanmamış olana öncelik verilir.</p>
   ${!S._cw ? `<p class="note nd-izn">${ICO_I}<span>Bu hesapla sayfada değişiklik yapılamıyor.</span></p>` : ""}</div>`;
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
