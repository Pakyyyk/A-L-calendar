# Jak spustit Kalendář A + L na Androidu 📱

Projekt je nyní připravený jako plnohodnotná offline **Android aplikace** (přes **Capacitor** ve složce `android/`) i jako instalovatelná **PWA**. Funguje 100% offline – všechny fotky kartiček (`01.jpg`–`12.jpg`), pixel-art fonty i hry jsou zabalené přímo uvnitř aplikace.

---

## Možnost 1: Vygenerování `.apk` v cloudu přes GitHub (bez instalace Android Studia)
Na tvém počítači teď není nainstalovaná Java (JDK) ani Android SDK (~5 GB). Aby sis nemusel nic z toho instalovat:

1. Pushni projekt na GitHub (`git add .`, `git commit -m "Android app"`, `git push`).
2. Na GitHubu otevři záložku **Actions** → workflow **Build Android APK (Kalendář A+L)** (případně klikni na **Run workflow**).
3. Za ~2 minuty si dole v sekci **Artifacts** stáhneš hotový **`Kalendar-A-L-Android-APK`** (`app-debug.apk`), pošleš ho do telefonu a nainstaluješ.

---

## Možnost 2: Sestavení `.apk` nebo spuštění přes USB v Android Studiu
Pokud máš (nebo si nainstaluješ) [Android Studio](https://developer.android.com/studio):

```powershell
cd calendar-hub
npm run android:sync
npm run android:open
```

1. Otevře se projekt `android/` v Android Studiu (automaticky si stáhne Gradle a SDK).
2. Buď připojíš Android telefon přes USB a klikneš na zelené **▶ Run**, nebo v menu zvolíš **Build → Build Bundle(s) / APK(s) → Build APK(s)** a vygeneruje se ti `.apk` v `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Možnost 3: Okamžitá instalace z prohlížeče (PWA)
Aplikace má i offline PWA manifest a pixel-art ikonu:
- Když ji nasadíš (např. na Vercel / GitHub Pages) a otevřeš na Androidu v Chromu, stačí ťuknout na **⋮ → Přidat na plochu / Nainstalovat aplikaci**. Nainstaluje se na plochu bez adresního řádku jako samostatná aplikace.

---

## NFC kartičky na Androidu 🏷️
- Nativní Android aplikace podporuje vlastní odkazové schéma **`alkalendar://<měsíc>`** (např. `alkalendar://leden`, `alkalendar://unor`, `alkalendar://cervenec`…).
- Když na NFC čip zapíšeš URI záznam `alkalendar://leden` (např. přes aplikaci *NFC Tools*), přiložení telefonu rovnou otevře aplikaci na daném měsíci.
