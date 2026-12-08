# Nöbet Çizelgesi

**A duty-roster web app built for a workplace health unit.** Everyone sees who is on duty today, their own month at a glance, and can request a shift swap or a day off from their phone. The roster can be imported from Excel or drafted with an AI-assisted planner that balances the workload fairly.

[![Live app](https://img.shields.io/badge/Live_app-open-0D9488?style=for-the-badge&logo=googlechrome&logoColor=white)](https://savkili70-oss.github.io/nobet-cizelgesi/)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-DD2C00?style=for-the-badge&logo=firebase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)

<p align="center">
  <img src="docs/giris.jpg" width="49%" alt="Start screen">
  <img src="docs/kilavuz.jpg" width="49%" alt="Role-based user guide">
</p>

> This repository contains only the site files. All data lives in Firebase behind sign-in, so the code can be public without exposing anyone's information.

## Features

- **Today at a glance:** who is on duty, who works the day shift, who is on leave. Every person has their own color.
- **Shift swaps:** offer a swap to a colleague; once they accept, the shift lead approves it.
- **Day-off requests:** ask for days off for the coming month with a reason; requests are checked against the unit's rules.
- **Annual leave balance** for every person.
- **Excel import** of the monthly roster with a dependency-free `.xlsx` parser: its own ZIP reader (`DecompressionStream`, with a small inflate fallback) and XML parsing. People are matched to the roster, previewed, and written only after confirmation. The same parser runs in Node.
- **Rule-based roster builder:** two staff on 24-hour duty each day, a fair Sunday rotation, one ambulance driver per day, no duty on leave days, no back-to-back shifts, and equal shift and weekend counts.
- **AI-assisted planner:** describe the rules in plain language ("24-hour shifts, nobody works the day after a night shift…") and get a monthly draft that balances the last months' workload. The model only ever sees codes and day numbers, never names, and every suggestion is checked again in the browser: assignments that fall on leave days or break rest rules are removed or flagged.
- **Roles:** health staff, ambulance drivers, shift lead, administrator and other staff, each with their own menu and permissions.
- **Bulk team setup** and password reset flows for administrators.
- **Installable PWA** with a service worker, so it opens like an app on the phone.
- **Role-based user guide:** pick your role and the guide shows only the steps that matter to you.

## Architecture

```mermaid
flowchart LR
    ui[Browser / installed PWA<br/>vanilla JS modules] --> auth[Firebase Auth]
    ui --> fs[(Cloud Firestore)]
    ui --> sw[Service worker<br/>app shell cache]
    ui --> fn[Server function]
    fn --> llm[LLM API<br/>planner only]
    fn --> admin[Admin actions<br/>password reset · delete account]
```

- **No framework, no build step.** Plain HTML, CSS and JavaScript split into numbered modules (`js/00-firebase.js` … `js/14-liste-olustur.js`) loaded in order. Easy to host anywhere, here on GitHub Pages.
- **No secrets in the client.** The Firebase web config is public by design; the AI planner's API key stays in a server-side function.

## Project structure

```
index.html          app shell
kilavuz.html        role-based user guide
manifest.webmanifest, sw.js   PWA
css/                styles
js/00-firebase.js   Firebase connection
js/02-cizelge.js    roster view
js/03-planlayici.js AI-assisted planner
js/04-izin-bakiyesi.js   annual leave balance
js/05-bos-gun-talepleri.js   day-off requests
js/06-degisim-talepleri.js   shift-swap requests
js/08-kullanicilar.js    users and roles
js/11-toplu-kurulum.js   bulk team setup
js/13-excel-aktar.js     Excel import (own .xlsx parser)
js/14-liste-olustur.js   rule-based roster builder
```

---

## 🇹🇷 Türkçe

Bir iş yeri sağlık birimi için yazılmış nöbet çizelgesi uygulaması. Herkes bugün kimin nöbette olduğunu ve kendi ay takvimini görür; telefondan nöbet değişimi ve boş gün talebi gönderir. Liste Excel'den yüklenebilir (harici kütüphanesiz .xlsx okuyucu), kurallara göre otomatik oluşturulabilir ya da son ayların yükünü dengeleyen yapay zekâ destekli planlayıcıyla hazırlanabilir (modele ad gitmez, yalnız kodlar ve gün numaraları gider).

Bu depoda yalnız site dosyaları var; veriler girişle korunan Firebase'de. Uygulama: [savkili70-oss.github.io/nobet-cizelgesi](https://savkili70-oss.github.io/nobet-cizelgesi/)
