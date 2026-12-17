/* Nöbet Çizelgesi · 13-excel-aktar.js
   Excel'den liste yükleme: nöbet sorumlusu ayın çalışma listesini (.xlsx) uygulama içinden seçer; kişiler çizelgedekilerle
   eşlenir, önizlenir ve onaylanınca o ayın gün kayıtları Excel'e göre yeniden yazılır.
   Okuma kuralları araclar/excel-aylar.py · ay_oku() ile birebir aynıdır (aynı kişi anahtarları, gruplar ve gün kayıtları):
     F → 24 saat nöbet · pembe F → yazılı, gelmez (yz) · D → gündüz 08–17 · OFF → boş · Yİ / Nİ / Eğitim / R → izin, rapor
     12 saat gece / gündüz · ilk blokta en az 10 'D' yazan kişi gündüz personeli · boş satırla ayrılan ikinci blok şoförler.
   Dış kütüphane yok: zip okuyucu (DecompressionStream 'deflate-raw', yoksa aşağıdaki küçük inflate) ve düzenli ifadeyle XML.
   Ayrıştırıcı Node'da da çalışır (require ile exXlsxOku); arayüz bölümü yalnız tarayıcıda kurulur.
   Dosyalar index.html'deki sırayla yüklenir; hepsi aynı genel kapsamı paylaşır (modül değil, klasik betik). */

/* ---------- okuma kuralları (excel-aylar.py ile aynı) ---------- */
const EX_PEMBE = ["FFFFC7CE"];
const EX_AYLAR = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
const EX_GRUP = { g_gunduz: "Gündüz Personeli", g_saglik: "Sağlık Personeli", g_sofor: "Ambulans Şoförü" };
const EX_ACIKLAMA = ["24 SAAT", "İZİN", "YILLIK", "GÜNDÜZ", "PAZAR", "NİKAH", "TOPLAM", "RAPOR", "EĞİTİM"];
const EX_NOBET = { pb: "08:00", pt: "08:00" };
const EX_GUNDUZ = { b: "08:00", t: "17:00" };
/* çalışma listelerindeki kısa adların sistemdeki kişilere eşlenmesi */
const EX_TAKMA = new Map([
  ["SEHER ERKUL", "SEHER ERKUL DEMİRCİ"],
  ["EMİNE KARAN", "EMİNE KARAN ÇİNÇİK"]
]);

/* ---------- Türkçe harf işlemleri ---------- */
const exTrKucuk = s => String(s).replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
const exTrBuyuk = s => String(s).replace(/i/g, "İ").replace(/ı/g, "I").toUpperCase();
const exKelime = s => String(s).split(/\s+/).filter(Boolean);
function exTrBaslik(s) {
  return exKelime(s)
    .map(w => {
      w = exTrKucuk(w);
      if (!w) return w;
      const c = String.fromCodePoint(w.codePointAt(0));
      return ({ i: "İ", ı: "I" }[c] || c.toUpperCase()) + w.slice(c.length);
    })
    .join(" ");
}
function exAsciiAd(s) {
  s = exTrKucuk(s);
  const A = "çğıöşüâîû",
    B = "cgiosuaiu";
  for (let i = 0; i < A.length; i++) s = s.split(A[i]).join(B[i]);
  return s.replace(/[^a-z0-9]+/g, "");
}
const exAnahtar = ad => "x_" + exKelime(ad).map(exAsciiAd).join("_");
/* Excel seri günü → YYYY-AA-GG (1899-12-30 tabanı); takvim dışı sayı → "" */
const exSeriTarih = n => (n >= 0 && n <= 2958465 ? new Date(Date.UTC(1899, 11, 30) + n * 864e5).toISOString().slice(0, 10) : "");
/* ISO haftanın günü: "1" Pazartesi … "7" Pazar */
const exHaftaGunu = t => String(new Date(t + "T00:00:00Z").getUTCDay() || 7);
const exHata = m => Object.assign(new Error(m), { ex: true });

/* ---------- zip: merkezi dizin → yerel başlık; 0 (stored) ve 8 (deflate) ---------- */
function exZip(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf),
    dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length >= 4 && dv.getUint32(0, false) === 0xd0cf11e0)
    throw exHata("Bu dosya eski Excel (.xls) biçiminde ya da şifreli. Excel'de “Farklı kaydet → Excel Çalışma Kitabı (.xlsx)” ile kaydedip yeniden seçin.");
  let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--)
    if (dv.getUint32(i, true) === 0x06054b50) {
      e = i;
      break;
    }
  if (e < 0) throw exHata("Dosya bir Excel çalışma kitabı (.xlsx) değil ya da bozuk.");
  const adet = dv.getUint16(e + 10, true),
    D = new Map(),
    td = new TextDecoder("utf-8");
  let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < adet; i++) {
    if (p + 46 > u8.length || dv.getUint32(p, true) !== 0x02014b50) throw exHata("Excel dosyası bozuk (zip dizini okunamadı).");
    const nl = dv.getUint16(p + 28, true),
      ad = td.decode(u8.subarray(p + 46, p + 46 + nl));
    D.set(ad, {
      bayrak: dv.getUint16(p + 8, true),
      yontem: dv.getUint16(p + 10, true),
      boy: dv.getUint32(p + 20, true),
      lo: dv.getUint32(p + 42, true)
    });
    p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  /* içerik metni (UTF-8); dosya yoksa null */
  async function metin(ad) {
    let k = D.get(ad);
    if (!k) {
      const a = [...D.keys()].find(x => x.toLowerCase() === ad.toLowerCase());
      k = a ? D.get(a) : null;
    }
    if (!k) return null;
    if (k.bayrak & 1) throw exHata("Excel dosyası şifreli; şifresiz kaydedip yeniden seçin.");
    if (k.lo + 30 > u8.length || dv.getUint32(k.lo, true) !== 0x04034b50) throw exHata("Excel dosyası bozuk.");
    const bas = k.lo + 30 + dv.getUint16(k.lo + 26, true) + dv.getUint16(k.lo + 28, true),
      ham = u8.subarray(bas, bas + k.boy);
    let acik;
    if (k.yontem === 0) acik = ham;
    else if (k.yontem === 8) acik = await exInflate(ham);
    else throw exHata("Excel dosyası desteklenmeyen biçimde sıkıştırılmış.");
    return td.decode(acik);
  }
  return { adlar: [...D.keys()], metin };
}
async function exInflate(veri) {
  if (typeof DecompressionStream === "function" && !exInflate.js) {
    try {
      const ds = new DecompressionStream("deflate-raw"),
        w = ds.writable.getWriter();
      w.write(veri).catch(() => {});
      w.close().catch(() => {});
      const r = ds.readable.getReader(),
        P = [];
      let n = 0;
      for (;;) {
        const { done, value } = await r.read();
        if (done) break;
        P.push(value);
        n += value.length;
      }
      const o = new Uint8Array(n);
      let i = 0;
      for (const x of P) {
        o.set(x, i);
        i += x.length;
      }
      return o;
    } catch (_) {
      /* 'deflate-raw' desteklenmiyorsa (eski Safari) aşağıdaki yedek açar */
    }
  }
  return exInflateJS(veri);
}
/* yedek: RFC 1951 inflate (küçük, yavaş ama yeterli; bir sayfa XML'i birkaç yüz KB) */
const EX_LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258],
  EX_LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0],
  EX_DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577],
  EX_DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13],
  EX_KS = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
function exInflateJS(src) {
  const bozuk = () => exHata("Excel dosyası bozuk (sıkıştırılmış veri açılamadı).");
  let p = 0,
    bb = 0,
    bn = 0,
    on = 0,
    out = new Uint8Array(src.length * 4 + 1024);
  const yer = n => {
    if (on + n <= out.length) return;
    let m = out.length * 2;
    while (m < on + n) m *= 2;
    const o = new Uint8Array(m);
    o.set(out.subarray(0, on));
    out = o;
  };
  const bit = n => {
    while (bn < n) {
      if (p >= src.length) throw bozuk();
      bb |= src[p++] << bn;
      bn += 8;
    }
    const v = bb & ((1 << n) - 1);
    bb >>>= n;
    bn -= n;
    return v;
  };
  /* kanonik Huffman: uzunluk başına sayı + sıralı semboller */
  const agac = (L, a, b) => {
    const say = new Uint16Array(16),
      ofs = new Uint16Array(16),
      sem = new Uint16Array(b - a);
    for (let i = a; i < b; i++) say[L[i]]++;
    say[0] = 0;
    for (let i = 1; i < 16; i++) ofs[i] = ofs[i - 1] + say[i - 1];
    for (let i = a; i < b; i++) if (L[i]) sem[ofs[L[i]]++] = i - a;
    return { say, sem };
  };
  const coz = h => {
    let kod = 0,
      ilk = 0,
      ind = 0;
    for (let l = 1; l < 16; l++) {
      kod |= bit(1);
      const c = h.say[l];
      if (kod - c < ilk) return h.sem[ind + kod - ilk];
      ind += c;
      ilk = (ilk + c) << 1;
      kod <<= 1;
    }
    throw bozuk();
  };
  let son = 0;
  while (!son) {
    son = bit(1);
    const tip = bit(2);
    if (tip === 0) {
      bb = bn = 0;
      if (p + 4 > src.length) throw bozuk();
      const n = src[p] | (src[p + 1] << 8);
      p += 4;
      if (p + n > src.length) throw bozuk();
      yer(n);
      out.set(src.subarray(p, p + n), on);
      on += n;
      p += n;
      continue;
    }
    let lit, mes;
    if (tip === 1) {
      const L = new Uint8Array(318);
      L.fill(8, 0, 144);
      L.fill(9, 144, 256);
      L.fill(7, 256, 280);
      L.fill(8, 280, 288);
      L.fill(5, 288, 318);
      lit = agac(L, 0, 288);
      mes = agac(L, 288, 318);
    } else if (tip === 2) {
      const hl = bit(5) + 257,
        hd = bit(5) + 1,
        hc = bit(4) + 4,
        kl = new Uint8Array(19);
      for (let i = 0; i < hc; i++) kl[EX_KS[i]] = bit(3);
      const kh = agac(kl, 0, 19),
        L = new Uint8Array(hl + hd);
      for (let i = 0; i < hl + hd; ) {
        const s = coz(kh);
        if (s < 16) {
          L[i++] = s;
          continue;
        }
        let r,
          v = 0;
        if (s === 16) {
          if (!i) throw bozuk();
          v = L[i - 1];
          r = 3 + bit(2);
        } else r = s === 17 ? 3 + bit(3) : 11 + bit(7);
        if (i + r > hl + hd) throw bozuk();
        while (r--) L[i++] = v;
      }
      lit = agac(L, 0, hl);
      mes = agac(L, hl, hl + hd);
    } else throw bozuk();
    for (;;) {
      let s = coz(lit);
      if (s < 256) {
        yer(1);
        out[on++] = s;
      } else if (s === 256) break;
      else {
        s -= 257;
        if (s >= 29) throw bozuk();
        const n = EX_LB[s] + bit(EX_LE[s]),
          ds = coz(mes);
        if (ds >= 30) throw bozuk();
        const uz = EX_DB[ds] + bit(EX_DE[ds]);
        if (uz > on) throw bozuk();
        yer(n);
        for (let i = 0; i < n; i++, on++) out[on] = out[on - uz];
      }
    }
  }
  return out.subarray(0, on);
}

/* ---------- XML (DOMParser yok; Node'da da çalışır) ---------- */
const exKarakter = n => {
  try {
    return String.fromCodePoint(n);
  } catch (_) {
    return "";
  }
};
const exVarlik = s =>
  String(s).replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (m, k) =>
    k[0] === "#"
      ? exKarakter(k[1] === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10))
      : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[k]
  );
/* yorumları at, satır sonlarını XML gibi \n yap, öğe adlarındaki ad alanı önekini kaldır (<x:c> → <c>) */
const exXml = x =>
  String(x || "")
    .replace(/\r\n?/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (m, c) => c.replace(/&/g, "&amp;").replace(/</g, "&lt;"))
    .replace(/<(\/?)[A-Za-z_][\w.-]*:(?=[A-Za-z_])/g, "<$1");
const EX_OZ = new Map();
function exOz(etiket, ad) {
  let re = EX_OZ.get(ad);
  if (!re) EX_OZ.set(ad, (re = new RegExp(`(?:^|\\s)${ad}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)));
  const m = re.exec(etiket);
  return m ? exVarlik(m[1] != null ? m[1] : m[2]) : null;
}
/* bir öğenin içindeki tüm <t> metinlerinin birleşimi (paylaşılan metin, satır içi metin) */
function exTMetin(ic) {
  let s = "";
  for (const m of String(ic || "").matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)) s += exVarlik(m[1] || "");
  return s;
}
const exBlok = (x, ad) => {
  const m = new RegExp(`<${ad}\\b[^>]*?(?:\\/>|>([\\s\\S]*?)<\\/${ad}>)`).exec(x);
  return m ? m[1] || "" : "";
};
/* stiller: dolgu rengi (yalnız düz/solid dolgu) ve hücre biçimi → dolgu sırası */
function exStiller(st) {
  const fills = [...exBlok(st, "fills").matchAll(/<fill\b[^>]*?(?:\/>|>([\s\S]*?)<\/fill>)/g)].map(m => {
    const pf = /<patternFill\b([^>]*?)(?:\/>|>([\s\S]*?)<\/patternFill>)/.exec(m[1] || "");
    if (!pf || exOz(pf[1], "patternType") !== "solid") return "";
    const fg = /<fgColor\b([^>]*?)\/?>/.exec(pf[2] || "");
    if (!fg) return "";
    const th = exOz(fg[1], "theme");
    return exOz(fg[1], "rgb") || (th != null ? "th" + th : "");
  });
  const xf = [...exBlok(st, "cellXfs").matchAll(/<xf\b([^>]*?)\/?>/g)].map(m => parseInt(exOz(m[1], "fillId") || "0", 10));
  return { fills, xf };
}
/* sayfa → Map("satır,sütun" → {r, c, v, pembe}); belge sırası korunur (Python sözlüğü gibi) */
function exHucreler(xml, ss, ST) {
  const H = new Map();
  let r0 = 0;
  for (const rm of exXml(xml).matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const rs = exOz(rm[1], "r"),
      satir = rs ? parseInt(rs, 10) : r0 + 1;
    r0 = satir;
    let c0 = 0;
    for (const cm of (rm[2] || "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = cm[1],
        ic = cm[2] || "",
        ref = /^([A-Z]+)(\d+)/.exec(exOz(a, "r") || ""),
        t = exOz(a, "t");
      let r = satir,
        c = c0 + 1;
      if (ref) {
        c = 0;
        for (const ch of ref[1]) c = c * 26 + ch.charCodeAt(0) - 64;
        r = parseInt(ref[2], 10);
      }
      c0 = c;
      let val;
      if (t === "inlineStr") val = exTMetin(ic);
      else {
        const v = /<v\b[^>]*?(?:\/>|>([\s\S]*?)<\/v>)/.exec(ic);
        if (!v) continue;
        const vt = exVarlik(v[1] || "");
        val = t === "s" ? ss[parseInt(vt, 10)] : vt;
      }
      const fid = ST.xf[parseInt(exOz(a, "s") || "0", 10)];
      H.set(`${r},${c}`, {
        r,
        c,
        v: String(val ?? "").trim(),
        pembe: EX_PEMBE.includes(fid != null ? ST.fills[fid] || "" : "")
      });
    }
  }
  return H;
}

/* ---------- hücre kodu → gün kaydı (kod_coz). gunPlan: o günün haftalık planı ({b,t}) ya da null ---------- */
function exKodCoz(v, pembe, gunPlan) {
  const u = exTrBuyuk(String(v).trim()).replace(/\s+/g, " ");
  if (!u) return [null, false, false];
  if (u === "F" && pembe) return [gunPlan ? { yz: true, pyok: true } : { yz: true }, false, false];
  if (u === "F") return [{ nb: true, ...EX_NOBET }, true, false];
  if (u.startsWith("F +") || u.startsWith("F+")) return [{ nb: true, ...EX_NOBET, not: String(v).trim() }, true, false];
  if (u === "D") {
    /* haftalık planı 08–17 olan gündüz personelinde yazılmaz; planı farklıysa saat açıkça yazılır */
    if (gunPlan && gunPlan.b === EX_GUNDUZ.b && gunPlan.t === EX_GUNDUZ.t) return [null, false, false];
    return [{ pb: EX_GUNDUZ.b, pt: EX_GUNDUZ.t }, false, false];
  }
  if (u === "OFF" || u === "0FF") return [gunPlan ? { pyok: true } : null, false, false];
  if (["Yİ", "YI", "YILLIK İZİN", "YILLIK"].includes(u)) return [{ tur: "y" }, false, false];
  if (["Nİ", "NIKAH İZNİ", "NİKAH İZNİ"].includes(u)) return [{ tur: "i", not: "Nikah izni" }, false, false];
  if (u === "EĞİTİM" || u === "EGITIM") return [{ tur: "i", not: "Eğitim" }, false, false];
  if (["R", "RAPOR", "RAPORLU"].includes(u)) return [{ tur: "r" }, false, false];
  if (u === "12 SAAT GECE") return [{ nb: true, pb: "20:00", pt: "08:00", not: "12 saat gece" }, true, false];
  if (u === "12 SAAT GÜNDÜZ" || u === "12 SAAT")
    return [{ nb: true, pb: "08:00", pt: "20:00", not: "12 saat gündüz" }, true, false];
  return [null, false, true];
}
/* ay: dosya adındaki ay adı (+ yıl), yoksa başlıktaki tarihlerin ortancası (ay_bul) */
function exAyBul(dosya, tarihler) {
  const ad = exTrKucuk(String(dosya || "").replace(/\\/g, "/").split("/").pop()),
    orta = () => {
      if (!tarihler.length) throw exHata("Listenin başlık satırında (AD SOYAD) tarih bulunamadı; hangi ay olduğu anlaşılamadı.");
      return [...tarihler].sort()[Math.floor(tarihler.length / 2)];
    };
  for (let i = 0; i < 12; i++) {
    const a = EX_AYLAR[i];
    if (ad.includes(a) || exAsciiAd(ad).includes(exAsciiAd(a))) {
      const y = /(20\d\d)/.exec(ad);
      return `${y ? +y[1] : +orta().slice(0, 4)}-${String(i + 1).padStart(2, "0")}`;
    }
  }
  return orta().slice(0, 7);
}

/* ---------- Excel çalışma listesi → içe aktarma raporu (ay_oku ile aynı sonuç) ----------
   dönüş: { dosya, uyarilar, bilinmeyen, atlanan_sayfalar, sayfa, ay, gun_sayisi, kisiler, gunler, denetim }
   ayrıca görünmez _ham (kişi başına {t, v, pembe} hücreleri) ve _tarihler: başka haftalık planla yeniden çözmek için */
async function exXlsxOku(arrayBuffer, dosyaAdi) {
  const z = exZip(arrayBuffer),
    wb = exXml(await z.metin("xl/workbook.xml")),
    rel = exXml(await z.metin("xl/_rels/workbook.xml.rels"));
  if (!wb || !rel) throw exHata("Dosya bir Excel çalışma kitabı değil (xl/workbook.xml bulunamadı).");
  const ssX = await z.metin("xl/sharedStrings.xml"),
    ss = ssX ? [...exXml(ssX).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => exTMetin(m[1])) : [],
    ST = exStiller(exXml((await z.metin("xl/styles.xml")) || "")),
    R = new Map(
      [...rel.matchAll(/<Relationship\b([^>]*?)\/?>/g)].map(m => [exOz(m[1], "Id"), exOz(m[1], "Target") || ""])
    ),
    sayfalar = [...exBlok(wb, "sheets").matchAll(/<sheet\b([^>]*?)\/?>/g)].map(m => {
      let t = (R.get(exOz(m[1], "[\\w.-]+:id")) || "").replace(/^\/+/, "");
      if (!t.startsWith("xl/")) t = "xl/" + t;
      return { ad: exOz(m[1], "name") || "", yol: t };
    });
  const rapor = {
    dosya: String(dosyaAdi || "").replace(/\\/g, "/").split("/").pop(),
    uyarilar: [],
    bilinmeyen: [],
    atlanan_sayfalar: []
  };
  const ham = [];
  let tarihler = [];
  for (const sf of sayfalar) {
    if ("sayfa" in rapor) {
      rapor.atlanan_sayfalar.push(sf.ad);
      continue;
    }
    const H = exHucreler((await z.metin(sf.yol)) || "", ss, ST);
    let bas = null;
    for (const x of H.values())
      if (x.c === 1 && exTrBuyuk(x.v) === "AD SOYAD") {
        bas = x.r;
        break;
      }
    if (bas == null) {
      rapor.atlanan_sayfalar.push(sf.ad);
      continue;
    }
    rapor.sayfa = sf.ad;
    let gunler = new Map();
    for (const x of H.values())
      if (x.r === bas && x.c >= 2 && /^\d+(\.0)?$/.test(x.v)) {
        const t = exSeriTarih(parseInt(x.v, 10));
        if (t) gunler.set(x.c, t);
      }
    const ay = exAyBul(rapor.dosya, [...gunler.values()]);
    gunler = new Map([...gunler].filter(([, t]) => t.slice(0, 7) === ay));
    let sayiSut = null;
    for (const x of H.values())
      if (x.r === bas && exTrBuyuk(x.v).includes("NÖBET")) {
        sayiSut = x.c;
        break;
      }
    const satirlar = [...new Set([...H.values()].filter(x => x.r > bas && x.c === 1).map(x => x.r))].sort((a, b) => a - b),
      sutunlar = [...gunler].sort((a, b) => a[0] - b[0]),
      kisiler = [],
      kayit = [],
      denetim = [];
    tarihler = sutunlar.map(x => x[1]);
    let blok = 0,
      onceki = null,
      sira = 0;
    for (const r of satirlar) {
      const adHam = H.get(`${r},1`).v.replace(/\s+/g, " ").trim();
      if (!adHam) continue;
      const B = exTrBuyuk(adHam);
      if (EX_ACIKLAMA.some(a => B.startsWith(a))) break;
      if (onceki != null && r > onceki + 2) break;
      if (onceki != null && r > onceki + 1) blok++;
      onceki = r;
      const ad = exTrBaslik(EX_TAKMA.has(B) ? EX_TAKMA.get(B) : B),
        kod = new Map([...gunler.keys()].map(c => [c, H.get(`${r},${c}`) || { v: "", pembe: false }]));
      /* gündüz personeli: ayın çoğu hafta içi gününde 'D' (arada tek tük nöbeti olabilir) */
      const dSay = [...kod.values()].filter(x => exTrBuyuk(x.v) === "D").length,
        grup = blok === 0 && dSay >= 10 ? "g_gunduz" : blok >= 1 ? "g_sofor" : "g_saglik";
      if (blok >= 2) rapor.uyarilar.push(`${ad}: üçüncü blokta; ambulans şoförü sayıldı`);
      const hafta = {};
      if (grup === "g_gunduz") for (let i = 1; i <= 5; i++) hafta[String(i)] = { ...EX_GUNDUZ };
      const key = exAnahtar(ad);
      sira++;
      kisiler.push({ ad, excel_ad: adHam, key, grup, unvan: EX_GRUP[grup], sira, hafta, satir: r });
      let n = 0;
      const h = [];
      for (const [c, t] of sutunlar) {
        const { v, pembe } = kod.get(c),
          [d, say, bil] = exKodCoz(v, pembe, hafta[exHaftaGunu(t)] || null);
        h.push({ t, v, pembe });
        if (bil) rapor.bilinmeyen.push({ kisi: ad, tarih: t, deger: v });
        if (d) kayit.push({ uye: key, tarih: t, ...d });
        if (say) n++;
      }
      ham.push(h);
      let bek = sayiSut != null ? (H.get(`${r},${sayiSut}`) || { v: "" }).v : "";
      if (/^\d+(\.0)?$/.test(bek)) bek = bek.split(".")[0];
      denetim.push({ ad, sayim: n, excel: bek, tutar: bek ? String(n) === bek : null });
    }
    Object.assign(rapor, { ay, gun_sayisi: gunler.size, kisiler, gunler: kayit, denetim });
  }
  Object.defineProperty(rapor, "_ham", { value: ham, enumerable: false });
  Object.defineProperty(rapor, "_tarihler", { value: tarihler, enumerable: false });
  return rapor;
}

/* =====================================================================================================
   Arayüz (yalnız tarayıcı): Çizelge ekranındaki "Excel'den liste yükle" paneli. Durum: S.exF
     { dosya, okuyor, err, veri (exXlsxOku sonucu), es: {Excel satırı → kişi anahtarı | "+" yeni | "-" aktarma}, onay, busy, adim, yuzde }
   ===================================================================================================== */
const EX_IC =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3.5H6.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V9z"/><path d="M14 3.5V9h5.5"/><path d="M8 13h8M8 16.5h8M12 13v7"/></svg>';
const EX_YENI = "+",
  EX_ATLA = "-";
/* çizelgede elle eklenmiş kişiler (Excel'deki kişiler bunlara eşlenir) */
function exMevcut() {
  try {
    return ecUyeler().filter(u => !u.kul);
  } catch (_) {
    return [];
  }
}
const exAdK = s => exKelime(s).map(exAsciiAd).filter(Boolean);
/* önerilen eşleme: (a) aynı anahtar / ad, (b) kısa ad uzun adın baş kelimeleri, (c) ilk ve son kelime aynı; tek aday varsa */
function exOneri(V) {
  const U = exMevcut(),
    es = {},
    alinan = new Set(),
    adlar = k => [exAdK(k.excel_ad), exAdK(k.ad)],
    bas = (a, b) => a.length >= 2 && a.length <= b.length && a.every((w, i) => w === b[i]);
  const kural = [
    (k, u) => u.key === k.key || adlar(k).some(a => a.join(" ") === exAdK(u.ad).join(" ")),
    (k, u) => adlar(k).some(a => bas(a, exAdK(u.ad)) || bas(exAdK(u.ad), a)),
    (k, u) =>
      adlar(k).some(a => {
        const b = exAdK(u.ad);
        return a.length >= 2 && b.length >= 2 && a[0] === b[0] && a[a.length - 1] === b[b.length - 1];
      })
  ];
  for (const f of kural)
    V.kisiler.forEach(k => {
      if (es[k.satir]) return;
      const c = U.filter(u => !alinan.has(u.key) && f(k, u));
      if (c.length === 1) {
        es[k.satir] = c[0].key;
        alinan.add(c[0].key);
      }
    });
  V.kisiler.forEach(k => {
    if (!es[k.satir]) es[k.satir] = EX_YENI;
  });
  return es;
}
const exGecerli = h => (h && h.b && h.t ? h : null);
const exAyni = (a, b) => {
  const k = o =>
    JSON.stringify(
      Object.keys(o)
        .filter(x => x !== "id" && o[x] != null)
        .sort()
        .map(x => [x, o[x]])
    );
  return k(a) === k(b);
};
const exYuvar = x => Math.round(x * 100) / 100;
/* uygulama planı: kişi başına yeni kayıtlar, mevcutla fark ve yazma işlemleri (önizleme ve uygulama aynı planı kullanır) */
function exPlan(F) {
  const V = F.veri,
    ay = V.ay,
    [y, m] = ay.split("-").map(Number),
    n = new Date(y, m, 0).getDate(),
    U = exMevcut(),
    UM = new Map(U.map(u => [u.key, u])),
    EU = S.ekU || new Map(),
    EG = S.ekG || new Map(),
    ham = V._ham || [],
    kapsam = new Set(V._tarihler || []),
    es = F.es || {},
    P = { satirlar: [], islem: [], hata: [], uyari: [], disari: [], yeni: 0, degisen: 0, silinen: 0, ayni: 0, yeniKisi: 0, genis: 0 };
  /* bu ayın mevcut kayıtları: kişi → (belge no → kayıt) */
  /* kayıtları henüz okunmamış bir aysa okunmadan işlenmez (silinecek eski kayıtlar görünmezdi); gelince önizleme yeniden çizilir */
  if (typeof ekAralikYukle === "function" && !ekAralikYukle(ndEk(ay + "-01", -2), ndEk(`${ay}-${n}`, 4), true)) P.hata.push("Bu ayın kayıtları yükleniyor; birkaç saniye sonra yeniden deneyin.");
  const ayK = new Map();
  EG.forEach((g, id) => {
    if (!g || typeof g.tarih !== "string" || g.tarih.slice(0, 7) !== ay) return;
    if (!ayK.has(g.uye)) ayK.set(g.uye, new Map());
    ayK.get(g.uye).set(id, g);
  });
  const kullanan = new Map(),
    yeniAn = new Set(),
    uyeIs = [],
    gunIs = [];
  let onceki = null,
    adim = 0;
  V.kisiler.forEach((k, i) => {
    let sec = es[k.satir] || EX_YENI;
    if (sec !== EX_YENI && sec !== EX_ATLA && !UM.has(sec)) sec = EX_YENI;
    const u = UM.get(sec) || null,
      hafta = u ? u.hafta || {} : k.hafta || {},
      Sx = { k, d: V.denetim[i] || {}, sec, u, hedef: null, yz: 0, izin: 0, f: { y: 0, d: 0, s: 0, a: 0 } };
    P.satirlar.push(Sx);
    /* hücreler hedef kişinin haftalık planıyla yeniden çözülür (Excel'in varsaydığı planla aynıysa sonuç ay_oku ile aynı) */
    const kayit = [];
    (ham[i] || []).forEach(x => {
      const [d] = exKodCoz(x.v, x.pembe, exGecerli(hafta[exHaftaGunu(x.t)]));
      if (d) kayit.push({ tarih: x.t, ...d });
    });
    Sx.yz = kayit.filter(x => x.yz).length;
    Sx.izin = kayit.filter(x => ["y", "i", "r"].includes(x.tur)).length;
    if (sec === EX_ATLA) return;
    let hedef;
    if (u) {
      if (kullanan.has(sec)) P.hata.push(`“${k.excel_ad}” ile “${kullanan.get(sec)}” aynı kişiye (${u.ad}) eşlendi; birini değiştirin.`);
      kullanan.set(sec, k.excel_ad);
      hedef = sec;
      const s = (EU.get(sec) || {}).sira;
      onceki = typeof s === "number" ? s : onceki;
      adim = 0;
      /* kişi bu ay çizelgede görünmüyorsa (ilk/son ayı dışında) aralık bu aya genişletilir */
      const g = {};
      if (u.ilk && ay < u.ilk) g.ilk = ay;
      if (u.son && ay > u.son) g.son = ay;
      if (Object.keys(g).length) {
        uyeIs.push({ yol: "ekipUye/" + sec, veri: g, birlestir: true, key: sec });
        P.genis++;
      }
    } else {
      hedef = k.key;
      for (let j = 2; EU.has(hedef) || UM.has(hedef) || yeniAn.has(hedef); j++) hedef = `${k.key}_${j}`;
      yeniAn.add(hedef);
      adim++;
      const veri = {
        ad: k.ad,
        unvan: k.unvan,
        elle: true,
        hafta: JSON.parse(JSON.stringify(k.hafta || {})),
        sira: exYuvar(onceki != null ? onceki + 0.01 * adim : k.sira - 0.5 + 0.01 * adim),
        ilk: ay
      };
      uyeIs.push({ yol: "ekipUye/" + hedef, veri, key: hedef, yeni: true });
      P.yeniKisi++;
    }
    Sx.hedef = hedef;
    /* fark: Excel'de olan gün → yaz (aynıysa geç); listenin kapsadığı günlerde Excel'de olmayan kayıt → sil */
    /* kişinin kendi yazdığı giriş/çıkış saatleri (gb, gt) Excel'de yoktur: korunur */
    const M = ayK.get(hedef) || new Map(),
      yaz = new Set(),
      kisisel = g => {
        const o = {};
        if (g && g.gb) o.gb = g.gb;
        if (g && g.gt) o.gt = g.gt;
        return o;
      };
    kayit.forEach(x => {
      const id = ecId(hedef, x.tarih),
        g = M.get(id) || EG.get(id),
        veri = { uye: hedef, ...x, ...kisisel(g) };
      yaz.add(id);
      if (g && exAyni(g, veri)) {
        Sx.f.a++;
        return;
      }
      Sx.f[g ? "d" : "y"]++;
      gunIs.push({ yol: "ekipGun/" + id, veri });
    });
    M.forEach((g, id) => {
      if (yaz.has(id) || !kapsam.has(g.tarih)) return;
      const k = kisisel(g),
        veri = Object.keys(k).length ? { uye: hedef, tarih: g.tarih, ...k } : null;
      if (veri && exAyni(g, veri)) return;
      Sx.f.s++;
      gunIs.push({ yol: "ekipGun/" + id, veri });
    });
    P.yeni += Sx.f.y;
    P.degisen += Sx.f.d;
    P.silinen += Sx.f.s;
    P.ayni += Sx.f.a;
    if (typeof ecGunAsiri === "function") {
      /* ayın işlem sonrası hâli: listedeki günler + listenin kapsamadığı mevcut nöbetler + komşu ayların yakın günleri */
      const nbMi = g => !!(g && g.nb && !EC_YOK.includes(g.tur)),
        gunler = [...kayit.filter(nbMi).map(x => +x.tarih.slice(8, 10)), ...[...M.values()].filter(g => nbMi(g) && !kapsam.has(g.tarih)).map(g => +g.tarih.slice(8, 10))],
        disarda = t => nbMi(EG.get(ecId(hedef, t))),
        /* aşım yükleme öncesinde de varsa bu liste onu doğurmamıştır: yalnız uyarılır */
        eskiG = [...M.values()].filter(nbMi).map(g => +g.tarih.slice(8, 10)),
        once = [-1, 0].filter(i => disarda(ndEk(ay + "-01", i - 1))),
        sonraAy = ndEk(`${ay}-${n}`, 1).slice(0, 7),
        sonra = [1, 2, 3, 4].filter(i => disarda(ndEk(`${ay}-${n}`, i))),
        ga = ecGunAsiri(gunler, 1, n);
      /* ay geçişindeki gün aşırının ardından gelen ikinci gün aşırı (bu ayda ya da sonraki ayın başında) */
      const gecis = G => [[ay, [...once, ...G]], [sonraAy, [...G.filter(d => d >= n - 1).map(d => d - n), ...sonra]]];
      for (const [i, [a, L]] of gecis(gunler).entries()) {
        if (!ecGaGecis(L) || (u && gaSinir(hedef, a) > 2)) continue;
        const kapali = !ylYonetici() && a >= gzToday().slice(0, 7) && !ecGaGecis(gecis(eskiG)[i][1]);
        (kapali ? P.hata : P.uyari).push(`${k.ad}: ${AYLAR[+a.slice(5) - 1]} başında ay geçişindeki gün aşırının ardından gelen nöbet de gün aşırı.${kapali ? " Sınırı aşan listeyi yalnız yönetici işleyebilir." : ""}`);
      }
      /* sınırı aşan listeyi bu ay ve sonrası için yalnız yönetici işleyebilir (geçmiş aylar kayıttır, yalnız uyarılır) */
      const sinir = typeof gaSinir === "function" && u ? gaSinir(hedef, ay) : 2;
      if (ga > sinir) {
        const kapali = typeof ylYonetici === "function" && !ylYonetici() && ay >= gzToday().slice(0, 7) && ga > ecGunAsiri(eskiG, 1, n);
        (kapali ? P.hata : P.uyari).push(`${k.ad}: ${AYLAR[m - 1]} ayında ${ga} kez gün aşırı nöbet var (en fazla ${sinir}).${kapali ? " Sınırı aşan listeyi yalnız yönetici işleyebilir." : ""}`);
      }
    }
  });
  /* çizelgede olup bu listede olmayanlar: kayıtlarına dokunulmaz */
  P.disari = U.filter(u => !u.gizli && !kullanan.has(u.key) && (typeof ecAktif !== "function" || ecAktif(u, ay))).map(u => u.ad);
  P.islem = [...uyeIs, ...gunIs];
  return P;
}

function exPanelHTML() {
  const F = S.exF;
  if (!F) return "";
  let h = `<section class="u-kart ex" id="ex-panel" aria-label="Excel'den liste yükleme"><div class="ex-bas"><span class="ex-ic">${EX_IC}</span><div class="ex-bt"><h3>Excel'den liste yükle</h3><small>Ayın çalışma listesi (.xlsx) önizlenir, onaylanınca çizelgeye işlenir</small></div><button type="button" class="ec-x" data-act="exAc" aria-label="Kapat"${F.busy ? " disabled" : ""}>×</button></div>`;
  if (!ecYazar()) return h + `<p class="ex-not">Listeyi yalnız nöbet sorumlusu ya da yönetici yükleyebilir.</p></section>`;
  if (F.busy)
    return (
      h +
      `<div class="ex-ilerle" role="status"><p><i class="ft-sp"></i><span>${esc(F.adim || "Çizelge yazılıyor…")}</span></p><div class="ex-bar"><i style="width:${Math.round(F.yuzde || 0)}%"></i></div><small>Bitene kadar sayfayı kapatmayın.</small></div></section>`
    );
  const sec = (et, cls) =>
    `<label class="btn ${cls} ex-sec">${et}<input type="file" id="ex-dosya" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-label="Excel dosyası seç"></label>`;
  const hata = F.err ? `<p class="ex-hata" role="alert">${esc(F.err)}</p>` : "";
  if (F.okuyor) return h + `<p class="ex-not" role="status"><i class="ft-sp"></i> “${esc(F.dosya || "")}” okunuyor…</p></section>`;
  if (!F.veri)
    return (
      h +
      `<p class="ex-not">Ayın çalışma listesini seçin (F nöbet, pembe F yazılı-gelmez, D gündüz, OFF, Yİ, Nİ, Eğitim, R, 12 saat). Önce önizleme gösterilir; “Çizelgeye işle”ye basmadan hiçbir şey yazılmaz.</p>${hata}<div class="ex-dugme">${sec("Excel dosyası seç…", "pri")}</div></section>`
    );
  if (!S.loaded) return h + `<p class="ex-not">Kayıtlar yükleniyor…</p></section>`;
  const V = F.veri,
    [y, m] = V.ay.split("-").map(Number),
    nAy = new Date(y, m, 0).getDate(),
    P = exPlan(F),
    U = exMevcut();
  h += `<div class="ex-ay"><b>${AYLAR[m - 1]} ${y}</b><span>${esc(V.dosya)} · “${esc(V.sayfa)}” sayfası · ${V.gun_sayisi} gün · ${V.kisiler.length} kişi</span>${sec("Başka dosya", "sm")}</div>`;
  h += `<div class="ex-ozet" aria-label="Çizelgedeki değişiklik"><span class="ex-oz y"><b>${P.yeni}</b> yeni kayıt</span><span class="ex-oz d"><b>${P.degisen}</b> değişecek</span><span class="ex-oz s"><b>${P.silinen}</b> silinecek</span><span class="ex-oz a"><b>${P.ayni}</b> aynı</span>${P.yeniKisi ? `<span class="ex-oz k"><b>${P.yeniKisi}</b> yeni kişi</span>` : ""}</div>`;
  const opt = (v, et, s) => `<option value="${esc(v)}"${s === v ? " selected" : ""}>${esc(et)}</option>`;
  h += `<div class="ex-tw"><table class="ex-t"><thead><tr><th>Excel'deki ad</th><th>Çizelgede</th><th>Grup</th><th class="n" title="Okunan nöbet sayısı · Excel'deki “Nöbet Sayıları”">Nöbet</th><th class="n" title="Listede yazılı, nöbete gelmez">Yazılı</th><th class="n" title="Yıllık izin, diğer izin, rapor">İzin</th></tr></thead><tbody>${P.satirlar
    .map(x => {
      const { k, d, sec: s, u, f } = x,
        dn =
          s === EX_ATLA
            ? "aktarılmaz"
            : s === EX_YENI
              ? `yeni kişi olarak eklenir${f.y ? ` · ${f.y} kayıt` : ""}`
              : f.y + f.d + f.s
                ? [f.y && `+${f.y} yeni`, f.d && `${f.d} değişen`, f.s && `−${f.s} silinen`].filter(Boolean).join(" · ")
                : "değişiklik yok",
        say =
          d.tutar === true
            ? ' <span class="ex-ok" title="Excel\'deki Nöbet Sayıları ile aynı">✓</span>'
            : d.tutar === false
              ? ` <span class="ex-fark" title="Excel'deki Nöbet Sayıları: ${esc(d.excel)}">Excel ${esc(d.excel)}</span>`
              : "";
      return `<tr class="${s === EX_ATLA ? "atla" : s === EX_YENI ? "yeni" : ""}"><td class="ex-ad"><b>${esc(k.excel_ad)}</b>${k.ad !== exTrBaslik(k.excel_ad) ? `<small>→ ${esc(k.ad)}</small>` : ""}</td><td><select class="in ex-sel" data-exes="${esc(k.satir)}" aria-label="${esc(k.excel_ad)}: çizelgede kime işlensin">${U.length ? `<optgroup label="Çizelgedeki kişiler">${U.map(o => opt(o.key, o.ad + (o.gizli ? " (gizli)" : ""), s)).join("")}</optgroup>` : ""}<optgroup label="Diğer">${opt(EX_YENI, "Yeni kişi olarak ekle", s)}${opt(EX_ATLA, "Aktarma", s)}</optgroup></select><small class="ex-df">${esc(dn)}</small></td><td>${esc(k.unvan)}${u && u.unvan && u.unvan !== k.unvan ? `<small>çizelgede: ${esc(u.unvan)}</small>` : ""}</td><td class="n"><b>${d.sayim ?? 0}</b>${say}</td><td class="n">${x.yz || "—"}</td><td class="n">${x.izin || "—"}</td></tr>`;
    })
    .join("")}</tbody></table></div>`;
  /* engeller, uyarılar, bilgiler */
  if (P.hata.length) h += `<ul class="ex-uy hata" role="alert">${P.hata.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const uy = [
    ...(V.gun_sayisi < nAy ? [`Listede ayın ${nAy} gününden yalnız ${V.gun_sayisi} günü var; listede olmayan günlere dokunulmaz.`] : []),
    ...V.denetim.filter(d => d.tutar === false).map(d => `${d.ad}: okunan nöbet ${d.sayim}, Excel'deki “Nöbet Sayıları” ${d.excel}. Listeyi kontrol edin.`),
    ...P.uyari,
    ...V.uyarilar
  ];
  if (V.bilinmeyen.length)
    h += `<div class="ex-uy"><b>Tanınmayan hücreler (işlenmez)</b><ul>${V.bilinmeyen.map(b => `<li>${esc(b.kisi)} · ${esc(ndTR(b.tarih))}: “${esc(b.deger)}”</li>`).join("")}</ul></div>`;
  if (uy.length) h += `<div class="ex-uy"><b>Uyarılar</b><ul>${uy.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  const bilgi = [];
  if (P.genis) bilgi.push(`${P.genis} kişinin çizelgede görüneceği aylar ${AYLAR[m - 1]} ${y}'yi kapsayacak şekilde genişletilir.`);
  if (P.disari.length) bilgi.push(`Çizelgede olup bu listede olmayanlar: ${P.disari.join(", ")}. Kayıtlarına dokunulmaz.`);
  bilgi.push(`Yalnız tablodaki kişilerin ${AYLAR[m - 1]} ${y} günleri Excel'e göre yeniden yazılır; diğer kişilere ve aylara dokunulmaz.`);
  h += `<p class="ex-not">${bilgi.map(esc).join(" ")}</p>${hata}`;
  const is = P.islem.length,
    dis = !!P.hata.length || !is,
    risk = P.degisen + P.silinen;
  h += `<div class="ex-dugme"><button type="button" class="btn pri${F.onay ? " ex-onay" : ""}" data-act="exUygula"${dis ? " disabled" : ""}>${!is ? "Değişiklik yok" : F.onay ? `Eminim, işle (${risk} kayıt değişecek ya da silinecek)` : "Çizelgeye işle"}</button><button type="button" class="btn" data-act="exVaz">Vazgeç</button></div>`;
  return h + `</section>`;
}

/* dosya seçildi: oku, ayrıştır, eşleme öner */
async function exDosyaSec(inp) {
  const f = inp.files && inp.files[0];
  if (!f) return;
  const F = S.exF || (S.exF = {});
  Object.assign(F, { dosya: f.name, okuyor: true, err: "", veri: null, es: {}, onay: false });
  render();
  try {
    if (f.size > 15 * 1024 * 1024) throw exHata("Dosya çok büyük (15 MB'den büyük); doğru dosyayı seçtiğinizden emin olun.");
    if (/\.(xls|csv|ods)$/i.test(f.name))
      throw exHata("Yalnız .xlsx okunabilir. Excel'de “Farklı kaydet → Excel Çalışma Kitabı (.xlsx)” ile kaydedip yeniden seçin.");
    const buf = f.arrayBuffer
      ? await f.arrayBuffer()
      : await new Promise((ok, no) => {
          const r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = () => no(r.error);
          r.readAsArrayBuffer(f);
        });
    const V = await exXlsxOku(buf, f.name);
    if (!V.sayfa) throw exHata("Dosyada A sütununda “AD SOYAD” başlığı olan bir çalışma listesi sayfası bulunamadı.");
    if (!V.ay || !V.gun_sayisi) throw exHata("Listenin başlık satırında bu aya ait tarih sütunu bulunamadı.");
    if (!V.kisiler.length) throw exHata("Listede kişi bulunamadı (AD SOYAD başlığının altındaki satırlar boş).");
    if (S.exF !== F) return;
    F.veri = V;
    F.es = exOneri(V);
  } catch (e) {
    console.warn("Excel okunamadı", e);
    if (S.exF !== F) return;
    F.err = e && e.ex ? e.message : "Dosya okunamadı. Doğru Excel dosyasını seçtiğinizden emin olun.";
  }
  F.okuyor = false;
  render();
}
if (typeof document !== "undefined")
  document.addEventListener("change", e => {
    const t = e.target;
    if (!t || !S.exF) return;
    if (t.id === "ex-dosya") {
      exDosyaSec(t);
      return;
    }
    const s = t.dataset && t.dataset.exes;
    if (s == null || S.exF.busy) return;
    S.exF.es = { ...(S.exF.es || {}), [s]: t.value };
    S.exF.onay = false;
    render();
  });
if (typeof GIRACT !== "undefined")
  Object.assign(GIRACT, {
    exAc() {
      if (S.exF && S.exF.busy) return;
      S.exF = S.exF ? null : {};
      render();
      if (S.exF)
        requestAnimationFrame(() => document.getElementById("ex-panel")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    },
    exVaz() {
      if (S.exF && S.exF.busy) return;
      S.exF = null;
      render();
    },
    async exUygula() {
      const F = S.exF;
      if (!F || !F.veri || F.busy) return;
      if (!ecYazar()) {
        toast("Listeyi yalnız nöbet sorumlusu ya da yönetici yükleyebilir.");
        return;
      }
      if (!FB.db) {
        toast("Veritabanına bağlanılamadı.");
        return;
      }
      const P = exPlan(F),
        ay = F.veri.ay,
        [y, m] = ay.split("-").map(Number);
      if (P.hata.length) {
        toast(P.hata[0]);
        return;
      }
      if (!P.islem.length) {
        toast("Çizelgede değişecek bir şey yok.");
        return;
      }
      /* var olan kayıtlar değişecek ya da silinecekse ikinci basışta işlenir */
      if (P.degisen + P.silinen && !F.onay) {
        F.onay = true;
        render();
        return;
      }
      Object.assign(F, { busy: true, onay: false, err: "", adim: "Hazırlanıyor…", yuzde: 0 });
      render();
      const L = [...P.islem],
        db = FB.db;
      /* ileri bir ayın sağlık listesi Excel'den geldiyse ay kurulmuş sayılır (talepler bu ay için artık tek tek değerlendirilir) */
      if (ay > gzToday().slice(0, 7) && !ylAyBelge(ay) && F.veri._tarihler && new Set(F.veri._tarihler).size >= AY_DOLU && F.veri.kisiler.some(k => norm(k.unvan) === norm(LO_GRUP[0].unvan))) {
        const k = ndKim(),
          G = ecUyeler().filter(u => !u.gizli && ylGrupMu(u) && ecAktif(u, ay));
        L.push({ yol: "nobetAy/" + ay, veri: { ay, kaynak: "excel", devir: {}, kisiler: G.map(u => u.key), pazarYok: G.filter(u => u.pazarYok).map(u => u.key), ad: k.ad, kul: k.id, zaman: k.zaman, durum: "tamam" } });
      }
      let yapilan = 0,
        bekleyen = 0;
      try {
        for (let i = 0; i < L.length; i += 400) {
          const parca = L.slice(i, i + 400),
            bt = db.batch();
          parca.forEach(o => {
            const ref = db.doc(o.yol);
            if (o.birlestir) bt.set(ref, o.veri, { merge: true });
            else if (o.veri) bt.set(ref, o.veri);
            else bt.delete(ref);
          });
          F.adim = `Çizelge yazılıyor (${Math.min(i + 400, L.length)}/${L.length})…`;
          render();
          /* zayıf bağlantıda onay gelmeyebilir: yazmalar cihazda sıraya alınır, bağlantı gelince gönderilir */
          let gec = false;
          const c = bt.commit();
          c.catch(e => {
            if (gec) toast(errMsg(e));
          });
          const r = await Promise.race([c.then(() => "ok"), new Promise(ok => setTimeout(() => ok("zaman"), 20000))]);
          if (r === "zaman") {
            gec = true;
            bekleyen++;
          }
          /* yeni kişiler ekranda hemen görünsün (dinleyici de güncelleyecek) */
          parca.forEach(o => {
            if (!o.key || !S.ekU) return;
            S.ekU.set(o.key, { ...(o.yeni ? {} : S.ekU.get(o.key) || {}), ...o.veri, id: o.key });
          });
          yapilan += parca.length;
          F.yuzde = (100 * yapilan) / L.length;
          render();
        }
      } catch (e) {
        console.warn("Excel listesi yazılamadı", e);
        Object.assign(F, { busy: false, err: `Yazma yarıda kaldı (${yapilan}/${L.length} işlem yapıldı): ${errMsg(e)} Dosyayı yeniden işleyebilirsiniz; aynı kalan kayıtlar yeniden yazılmaz.` });
        render();
        toast(errMsg(e));
        return;
      }
      S.ecAy = ay;
      S.ecSel = null;
      S.ecF = null;
      S.exF = null;
      render();
      toast(
        `${AYLAR[m - 1]} ${y} listesi işlendi: ${P.yeni + P.degisen} kayıt yazıldı, ${P.silinen} silindi${P.yeniKisi ? `, ${P.yeniKisi} yeni kişi eklendi` : ""}.` +
          (yayinTaslak(ay + "-01") ? " Bu ay taslak: personel, yönetici yayınlayınca görür." : "") +
          (bekleyen ? " Bağlantı zayıf: kayıtlar cihazda sıraya alındı, bağlantı gelince gönderilecek." : "")
      );
    }
  });

/* Node (test ve araçlar): ayrıştırıcıyı dışa aç */
if (typeof module === "object" && module && module.exports)
  module.exports = { exXlsxOku, exKodCoz, exAnahtar, exTrBaslik, exAsciiAd, exInflate, exInflateJS, exZip };
