/* Nöbet Çizelgesi · ayar.js — kuruluma göre değiştirilecek tek dosya.
   Başka bir Firebase projesine taşırsanız aşağıdaki NOBET_FIREBASE'i o projenin bilgisiyle değiştirin
   (Firebase Console → Proje ayarları → Genel → Web uygulaması → SDK yapılandırması). */
window.NOBET_AYAR = {
  /* Cloud Functions bölgesi (functions/index.js içindeki BOLGE ile aynı olmalı) */
  bolge: "europe-west1",
  /* Sunucu işlevleri (Cloud Functions, Blaze planı) kurulduysa true yapın: yöneticinin başkasının şifresini
     değiştirmesi ve "Geçici şifre ver" yalnız o zaman görünür */
  fonksiyonlar: false,
  /* Yapay zekâ planlayıcı: functions kurulup ANTHROPIC_API_KEY tanımlandıktan sonra true yapın */
  yapayZeka: false,
  /* Kullanıcı adları Firebase'de bu alan adıyla e-postaya çevrilir (gerçek e-posta gönderilmez). Kurulumdan sonra değiştirmeyin. */
  epostaAlani: "nobet.local"
};
/* Firebase bağlantı bilgisi (web için herkese açık bilgidir; erişimi Firestore kuralları ve giriş korur).
   Site hangi adresten yayınlanırsa yayınlansın (Firebase Hosting, GitHub Pages…) bu kullanılır. */
window.NOBET_FIREBASE = {
  apiKey: "AIzaSyAFcCssh_a-khdwgW_WA4zI67bvnQXRSvs",
  authDomain: "nobet-cizelgesi-292d5.firebaseapp.com",
  projectId: "nobet-cizelgesi-292d5",
  storageBucket: "nobet-cizelgesi-292d5.firebasestorage.app",
  messagingSenderId: "874427189497"
};
