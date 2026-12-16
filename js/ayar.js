/* Nöbet Çizelgesi · ayar.js — kuruluma göre değiştirilecek tek dosya.
   Başka bir Firebase projesine taşırsanız aşağıdaki NOBET_FIREBASE'i o projenin bilgisiyle değiştirin
   (Firebase Console → Proje ayarları → Genel → Web uygulaması → SDK yapılandırması). */
window.NOBET_AYAR = {
  /* Cloud Functions bölgesi (functions/index.js içindeki BOLGE ile aynı olmalı) */
  bolge: "europe-west1",
  /* Yapay zekâ planlayıcı: functions kurulup ANTHROPIC_API_KEY tanımlandıktan sonra true yapın */
  yapayZeka: false,
  /* Google ile giriş: Firebase Console → Authentication → Google → Web SDK yapılandırması → Web istemci kimliği
     (…apps.googleusercontent.com; gizli değildir). Doluysa Google'ın kendi düğmesi kullanılır ve giriş penceresi
     firebaseapp.com adresine uğramaz (kurum ağı o adresi engelleyebilir). Boşsa Firebase'in açılır penceresi kullanılır. */
  googleIstemci: "874427189497-olkah14mag5ghf4m5rvdkain772a4sng.apps.googleusercontent.com",
  /* Telefon numarasıyla (SMS kodu) giriş. Firebase SMS'i yalnız Blaze planında gönderir ve Authentication → Settings →
     SMS region policy listesinde Türkiye seçili olmalıdır. İkisi hazır olunca true yapın; false iken düğme görünmez.
     16.12.2026 kararı: yalnız Gmail, kapalı kalacak. */
  telefon: false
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
