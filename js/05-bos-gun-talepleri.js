/* Nöbet Çizelgesi · 05-bos-gun-talepleri.js
   Yıllık izin ve boş gün talepleri (önümüzdeki 12 ay), mazeretler ve pazar listesinden çıkma.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */
/* ---- Kişi ayın son talep gününe kadar (28'i) sonraki ay için yıllık izin ve boş gün ister. Süre dolunca nöbet sorumlusu ya da yönetici
   ayın listesini kurar: bütün talepler birlikte değerlendirilir (15-yillik-liste.js, NM.aylik) ve karar gün gün kayda geçer (sonuc).
   Liste kurulduktan sonra gelen talep tek başına değerlendirilir, onaylanınca liste en az değişiklikle yeniden şekillenir ---- */
const NT_SON = 28;
/* talebin türü: yıllık izin ya da boş günün (zorunlu olmayan) mazereti. s: önem; çakışmada büyük olan önce gelir.
   Kayıtta nobetTalep.maz[tarih] = kod; mazeretsiz gün maz'da yer almaz. Kodlar firestore.rules'ta da sayılır */
const NT_TUR = {
  y: { ad: "Yıllık izin", s: 3 },
  sinav: { ad: "Sınav", s: 2 },
  saglik: { ad: "Sağlık randevusu", s: 2 },
  dugun: { ad: "Düğün / nikâh", s: 2 },
  aile: { ad: "Ailevi durum", s: 2 },
  egitim: { ad: "Eğitim / kurs", s: 1 },
  seyahat: { ad: "Şehir dışı", s: 1 },
  "": { ad: "Mazeretsiz", s: 0 }
};
const NT_SIRA_AD = ["mazeretsiz", "diğer mazeret", "önemli mazeret", "yıllık izin"];
/* r talebindeki t gününün türü */
const ntTur = (r, t) => (r && r.maz && Object.hasOwn(NT_TUR, r.maz[t]) ? r.maz[t] : ""),
  ntIzin = (r, t) => ntTur(r, t) === "y";
/* ay için talep son günü: nöbet sorumlusu Hazırla ekranından değiştirir (ekipAyar/genel.ntSon). Ay başlamadan listeyi kurmaya en az bir
   gün kalsın diye önceki ayın son gününe denk gelmez (şubatta 27) */
const ntSonGun = ay => {
  const a = Math.max(1, Math.min(28, +(S.ekA && S.ekA.ntSon) || NT_SON));
  return ay ? Math.min(a, new Date(+ay.slice(0, 4), +ay.slice(5, 7) - 1, 0).getDate() - 1) : a;
};
/* talebin ayı: kişi önümüzdeki 12 aydan birini seçer (S.ntAy). Bir sonraki ay son günden sonra kapanır; daha ileri aylar hep açıktır,
   içinde bulunulan ay yalnız görüntülenir */
const ntAyEk = (ay, n) => {
  const d = new Date(+ay.slice(0, 4), +ay.slice(5, 7) - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const ntAyAd = ay => `${AYLAR[+ay.slice(5) - 1]} ${ay.slice(0, 4)}`;
const ntAcik = ay => {
  const b = gzToday(),
    ilk = ntAyEk(b.slice(0, 7), 1);
  return ay > ilk || (ay === ilk && +b.slice(8, 10) <= ntSonGun(ay));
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
    son: `${ntSonGun(ay)} ${AYLAR[+ntAyEk(ay, -1).slice(5) - 1]}`,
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
/* formun durumu: gunler seçilen günler, maz[t] türü, sec yeni dokunulacak günlerin türü (undefined: kişi henüz tür seçmedi) */
function ntForm(ben, ay) {
  const r = ntGet(ay, ben.key);
  if (!S.ntF || S.ntF.ay !== ay || S.ntF.kim !== ben.key) S.ntF = { ay, kim: ben.key, gunler: new Set(), maz: {}, not: "", kirli: false, sec: S.ntSec };
  const f = S.ntF;
  if (!f.kirli) {
    f.gunler = new Set((r && r.gunler) || []);
    f.maz = Object.fromEntries([...f.gunler].map(t => [t, ntTur(r, t)]));
    f.not = (r && r.not) || "";
  }
  return f;
}
/* seçilen günler türe göre: "Yıllık izin: 4, 5, 6 · Mazeretsiz: 14" */
const ntGunOzet = (G, tur) =>
  Object.keys(NT_TUR)
    .map(k => [k, [...G].filter(t => tur(t) === k).sort()])
    .filter(x => x[1].length)
    .map(([k, L]) => `<span class="nt-o t-${k || "yok"}">${esc(NT_TUR[k].ad)}: <b>${L.map(t => +t.slice(8)).join(", ")}</b></span>`)
    .join(" ");
function ntPanelHTML() {
  const ben = ndBen();
  if (!ben) return "";
  const A = ntAyBilgi(),
    r = ntGet(A.ay, ben.key),
    f = ntForm(ben, A.ay),
    /* başka aylarda seçilip henüz kaydedilmemiş günler: hepsi tek kaydetmeyle gider (ör. 30 Ocak – 2 Şubat) */
    dr = ntTaslak(ben.key),
    otomatik = ylGrupMu(ben),
    kuruldu = otomatik && ylAyVar(A.ay);
  /* ayın kayıtları yoksa istenir: gelince nöbet günlerinin noktaları çizilir */
  ylYuklu(A.ay + "-01", A.ay + "-31");
  const [y, m] = A.ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate(),
    ilk = ecWd(`${A.ay}-01`),
    yaz = A.acik && !!S._cw && !ND_ON,
    kr = ntKararli(r),
    sec = f.sec || "";
  const hucre = d => {
    const t = `${A.ay}-${String(d).padStart(2, "0")}`,
      w = ecWd(t),
      on = f.gunler.has(t),
      tt = ecTatil(t),
      k = kr.has(t) ? r.sonuc[t].k : "",
      nb = loNbVar(ben, t),
      iz = loIzin(ben, t),
      tur = on ? f.maz[t] || "" : "";
    return `<button type="button" class="nt-g${on ? ` on t-${tur || "yok"}` : ""}${k ? (k === "kabul" ? " kabul" : " red") : ""}${nb ? " nb" : ""}${iz ? " iz" : ""}${w >= 5 ? " hs" : ""}${tt ? " tat" : ""}" data-act="ntGun" data-t="${t}" aria-pressed="${on}"${yaz && !k && !(iz && !on) ? "" : " disabled"} title="${d} ${AYLAR[m - 1]} ${EC_GUN[w]}${tt ? " · " + esc(tt) : ""}${on ? " · " + esc(NT_TUR[tur].ad) : ""}${iz ? " · izinlisiniz" : ""}${nb ? " · nöbetiniz var" : ""}${k ? (k === "kabul" ? " · onaylandı" : " · reddedildi") : ""}">${d}</button>`;
  };
  const cip = k => `<button type="button" class="chip${sec === k ? " on" : ""} t-${k || "yok"}" data-act="ntTurSec" data-k="${k}" aria-pressed="${sec === k}">${esc(NT_TUR[k].ad)}</button>`,
    izH = izHesap(ben, gzToday()),
    izIst = [...f.gunler].filter(t => f.maz[t] === "y" && !loIzin(ben, t)).reduce((a, t) => a + izGun(t, (ben.iz || {}).dus), 0);
  return `<div class="ec-f nt" id="nt-p"><div class="ec-fh"><b>Yıllık izin ve boş gün talebim</b><span style="flex:1"></span><button type="button" class="ec-x" data-act="ntAc" aria-label="Kapat">×</button></div>
   <div class="u-ay"><button type="button" class="u-ib" data-act="ntAyGit" data-d="-1" aria-label="Önceki ay"${A.onceki ? "" : " disabled"}>‹</button><b>${A.ad}</b><button type="button" class="u-ib" data-act="ntAyGit" data-d="1" aria-label="Sonraki ay"${A.sonraki ? "" : " disabled"}>›</button></div>
   <p class="nt-b${A.acik ? "" : " kap"}">${A.acik ? `Son gün <b>${A.son}</b>. ${kuruldu ? "Bu ayın listesi kuruldu; talebiniz tek başına değerlendirilir, onaylanırsa liste güncellenir." : otomatik ? `${A.ad} listesi kurulurken bütün talepler birlikte değerlendirilir.` : "Onaylanınca listeyi nöbet sorumlusu düzenler."}` : `<b>${A.ad}</b> talepleri <b>${A.son}</b> günü kapandı. Daha ileri bir ay için talep girebilir, ${yayinGizli(A.ay + "-01") ? "liste yayınlanınca bu ay için" : "bu ay için"} nöbet değişimi isteyebilirsiniz.`}</p>
   ${yaz ? `<div class="u-seg nt-seg" role="group" aria-label="Ne istiyorsunuz"><button type="button" class="${sec === "y" ? "" : "on"}" aria-pressed="${sec !== "y"}" data-act="ntTurSec" data-k="${sec === "y" ? "bos" : sec}">Boş gün</button><button type="button" class="${sec === "y" ? "on" : ""}" aria-pressed="${sec === "y"}" data-act="ntTurSec" data-k="y">Yıllık izin</button></div>
   ${sec === "y" ? `<p class="nt-b">İzin günlerinize dokunun. ${izH.var ? `Kalan izniniz <b>${izG(izH.kalan - izH.plan)} gün</b>${izIst ? `, bu ay seçtiğiniz <b>${izG(izIst)} gün</b>` : ""}.${izIst > izH.kalan - izH.plan ? ' <b class="ec-ek">Kalan izninizi aşıyor.</b>' : ""}` : "İzin bakiyeniz henüz girilmemiş."} Art arda günler tek izin sayılır, birlikte karara bağlanır.</p>` : `<div class="nt-maz" role="group" aria-label="Mazeret"><span>Mazeret <small class="muted">isteğe bağlı</small></span>${["", "sinav", "saglik", "dugun", "aile", "egitim", "seyahat"].map(cip).join("")}</div>`}` : ""}
   <div class="nt-cal" role="group" aria-label="${A.ad} günleri"><div class="nt-hd">${EC_GUN.map(g => `<span>${g.slice(0, 2)}</span>`).join("")}</div><div class="nt-gr">${"<span></span>".repeat(ilk)}${[...Array(n)].map((_, i) => hucre(i + 1)).join("")}</div></div>
   <p class="nt-sec">${f.gunler.size ? ntGunOzet(f.gunler, t => f.maz[t] || "") : "Henüz gün seçilmedi."}${dr.length ? `<br>Ayrıca seçildi: ${dr.map(x => `<b>${ntAyAd(x.ay)}</b> ${ntGunOzet([...x.gunler].filter(t => !ntKararli(ntGet(x.ay, ben.key)).has(t)), t => x.maz[t] || "")}`).join(" · ")}` : ""}</p>
   ${r && r.sonuc ? `<div class="lo-tl nt-sonuc"><b>Karar</b><div>${Object.entries(r.sonuc)
     .sort()
     .map(([t, s]) => `<span class="lo-s ${s.k === "kabul" ? "kabul" : "red"}">${+t.slice(8)} · ${s.k === "kabul" ? "onaylandı" : "reddedildi"}<small>${esc(ntKararNot(s, t))}</small></span>`)
     .join("")}</div></div>` : ""}<label class="fld" style="margin:0"><span>Not <small class="muted">isteğe bağlı · sağlık ayrıntısı yazmayın</small></span><input class="in" maxlength="300" data-ntnot${yaz ? "" : " disabled"} value="${esc(f.not || "")}" placeholder="ör. sınav saat 10.00'da"></label>
   <div class="adder" style="margin:0">${yaz ? `<button type="button" class="btn pri" data-act="ntKaydet">${dr.length ? `Talepleri gönder (${dr.length + (f.gunler.size ? 1 : 0)} ay)` : "Talebi gönder"}</button>` : ""}${S._cw && !ND_ON && r && ntBekleyen(r).length ? `<button type="button" class="btn sm dng${S.arm === "nt:sil" ? " arm" : ""}" data-act="ntSil">${S.arm === "nt:sil" ? "Bekleyen günler geri çekilsin mi?" : "Talebi geri çek"}</button>` : ""}<span class="muted nt-dr">${r ? `Kayıtlı talep: ${(r.gunler || []).length} gün · ${ndSaat(r.zaman)}` : "Kayıtlı talep yok"}${f.kirli ? " · kaydedilmemiş değişiklik var" : ""}</span></div>
   <details class="u-bosk nt-nasil"><summary>Aynı günü birkaç kişi isterse</summary><p class="u-not">Önce yıllık izin, sonra önemli mazeret (sınav, sağlık randevusu, düğün, ailevi durum), sonra eğitim ve şehir dışı, en son mazeretsiz talepler yerleştirilir. Aynı önemdeyse sıra, son çakışmada günü alamamış olanındır: bu ay sizin gününüz kabul edildiyse gelecek ay çakışmada sıra arkadaşınızdadır. Her ay mazeret bildirenin önceliği giderek düşer. Boş gün nöbet sayınızı azaltmaz, başka gün tutarsınız; yıllık izin azaltır.</p></details>
   <p class="muted" style="margin:0;font-size:12px">${yayinGizli(A.ay + "-01") ? `Bu ayın listesi henüz yayınlanmadı${A.acik ? "; talep girebilirsiniz" : ""}.` : "Noktalı günlerde nöbetiniz var."}</p>
   ${!S._cw ? `<p class="note nd-izn">${ICO_I}<span>Bu hesapla sayfada değişiklik yapılamıyor.</span></p>` : ""}</div>`;
}
/* ---------- pazar listesinden çıkma (ekipUye.pazarYok) ----------
   Pazar tek nöbeti tutan, ertesi pazar yazılır ama gelmez ve en az 6 gün boş kalır; yazıldığı pazar da nöbet sayılır. Listeden çıkan pazar
   tutmaz, bu hakları da olmaz: aylık sayısı aynı kalır ama hepsini gerçekten tutar. Bundan sonra kurulacak listelerde geçerlidir */
const pzVar = u => !!u && LO_GRUP.some(g => g.pazar && norm(g.unvan) === norm(u.unvan));
function pzKartHTML(ben) {
  if (!pzVar(ben)) return "";
  const yok = !!ben.pazarYok,
    kalan = ndGrupU(ben).filter(u => ecAktif(u, gzToday().slice(0, 7)) && !u.pazarYok).length,
    yaz = !!S._cw && !ND_ON,
    arm = S.arm === "pz";
  return `<section class="u-kart pz-k${yok ? " yok" : ""}"><div class="u-kart-b"><h3>Pazar tek nöbeti</h3><span class="st st-${yok ? "na" : "ok"}">${yok ? "listede değilsiniz" : "listedesiniz"}</span></div>
    <p class="u-not">${yok ? "Pazar tek nöbeti sırasına girmezsiniz (listede başka kimse kalmazsa yazılabilirsiniz). Yazılı-gelmez pazar ve 6 günlük boşluk hakkınız yok; aylık nöbet sayınızın tamamını tutarsınız." : "Sıranız gelince pazar tek nöbet tutarsınız. Ertesi pazar yazılırsınız ama gelmezsiniz, en az 6 gün boş kalırsınız; o pazar da nöbet sayılır."}</p>
    ${yaz ? `<button type="button" class="btn${arm ? " arm" : ""}" data-act="pzDegis" aria-pressed="${yok}">${yok ? (arm ? "Pazar listesine dönülsün mü?" : "Pazar listesine dön") : arm ? "6 günlük boşluk hakkınız da kalkar. Listeden çıkılsın mı?" : "Pazar günleri tek çalışmaya katılmak istemiyorum"}</button>` : ""}<p class="muted pz-n">Pazar listesinde şu an ${kalan} kişi var. Değişiklik bundan sonra kurulacak aylarda geçerlidir.</p></section>`;
}
/* kaydedilmemiş başka ay seçimleri */
const ntTaslak = kim => [...(S.ntDr || new Map()).values()].filter(x => x.kim === kim && x.gunler.size && ntAcik(x.ay));
/* art arda, aynı türden ve aynı sonuçlu günler tek satır */
function ntSatirlar(r, G) {
  const o = [];
  for (const t of G) {
    const k = r.sonuc && r.sonuc[t],
      tur = ntTur(r, t),
      im = [tur, k ? k.k : "", k ? ntKararNot(k, t) : ""].join("|"),
      s = o[o.length - 1];
    if (s && s.im === im && ndEk(s.L[s.L.length - 1], 1) === t) s.L.push(t);
    else o.push({ im, k, tur, L: [t] });
  }
  return o;
}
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
  return `<section class="u-kart"><div class="u-kart-b"><h3>İzin ve boş gün taleplerim</h3></div><ul class="yl-il">${L.map(
    ({ r, G }) =>
      `<li><button type="button" class="u-link" data-act="ntAyAc" data-ay="${esc(r.ay)}">${ntAyAd(r.ay)} ${uSvg(U_IC.sag, 2.2)}</button><div class="lo-tl"><div>${ntSatirlar(r, G)
        .map(({ k, tur, L }) => `<span class="lo-s ${k ? (k.k === "kabul" ? "kabul" : "red") : "bek"}">${L.length > 1 ? `${ylGn(L[0])} – ${ylGn(L[L.length - 1])}` : ylGn(L[0])}${tur ? ` · ${esc(NT_TUR[tur].ad)}` : ""} · ${k ? (k.k === "kabul" ? "onaylandı" : "reddedildi") : L[0] > bug ? "bekliyor" : "karar verilmedi"}${k && ntKararNot(k, L[0]) ? `<small>${esc(ntKararNot(k, L[0]))}</small>` : ""}</span>`)
        .join("")}</div></div></li>`
  ).join("")}</ul></section>`;
}
/* giriş sayfasındaki nöbet kartında kısa düğme */
function ntKisaHTML() {
  const A = ntAyBilgi(),
    ben = ndBen(),
    r = ben && ntGet(A.ay, ben.key);
  if (!ben) return "";
  return `<div class="nt-k"><button type="button" class="btn sm${S.ntAc ? " on" : ""}" data-act="ntAc" aria-expanded="${!!S.ntAc}">İzin / boş gün talebi · ${A.ad}${r ? ` · ${(r.gunler || []).length} gün ✓` : ""}</button><span class="muted">${A.acik ? `${A.son} gününe kadar girilebilir` : `${A.son} günü kapandı`}</span></div>${S.ntAc ? ntPanelHTML() : ""}`;
}
/* planlayıcıda: o ayın talepleri ve tek tuşla plana katma */
function ntNpHTML(ay, G) {
  const N = S.ecNp || {},
    [y, m] = ay.split("-").map(Number),
    AYK = `${AYLAR[m - 1]} ${y}`,
    L = ntAyL(ay).filter(r => G.some(u => u.key === r.uye) && ((r.gunler || []).length || r.not));
  if (!L.length)
    return `<div class="nt-np bos"><b>Personel talepleri · ${AYK}</b><span class="muted">Bu ay için girilmiş talep yok. Personel, sonraki ayın talebini ayın ${ntSonGun()}. gününe kadar girer.</span></div>`;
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
       }</td><td>${[...new Set((r.gunler || []).map(t => ntTur(r, t)).filter(Boolean))].map(x => esc(NT_TUR[x].ad)).concat(r.not ? [esc(r.not)] : []).join(" · ") || '<span class="muted">—</span>'}</td><td>${k.ist ? `${k.kar}/${k.ist} karşılandı${k.kar < k.ist ? ' <span class="st st-warn">öncelikli</span>' : ""}` : '<span class="muted">yok</span>'}</td></tr>`;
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
