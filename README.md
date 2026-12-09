# 🚇 Metro Warszawskie — Symulator Maszynisty 3D

![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-WebGL2-000000?logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.x-06B6D4?logo=tailwindcss&logoColor=white)

---

## 📖 Wprowadzenie (Introduction)

**Metro Warszawskie — Symulator Maszynisty 3D** to zaawansowany, działający w przeglądarce symulator kolei podziemnej zbudowany w oparciu o **Three.js (WebGL2)**, **React 19**, **TypeScript**, **Web Audio API** oraz **Web Speech API**. Projekt odwzorowuje wszystkie linie warszawskiego metra (**M1 STP Kabaty ↔ Młociny**, **M2 Bródno ↔ Karolin / STP Karolin**, projektowaną **M3 Stadion Narodowy ↔ Gocław** wraz z drzwiami peronowymi PSD oraz łącznice techniczne **M1→M2**, **M2→M3** i przejazd specjalny **Noc Muzeów**), flotę **4 pociągów 3D** z indywidualną fizyką i kokpitami oraz trójwarstwową architekturę **Clean Architecture (`engine` → `game` → `ui`)**.

Gracz wciela się w maszynistę (lub pasażera / dyżurnego SOM) w zmiennych warunkach pogodowych i porach dnia (z opcjonalną synchronizacją **WTP Live Sync** i czasem rzeczywistym w Warszawie), dbając o rozkład, bezpieczeństwo ruchu (**SOP-2 / ARS / CA-SHP**, izolatory `750 V`, wyłączniki `MCB`, łączność radiową) i komfort pasażerów (**G-Force**).

---

## 🎬 Prezentacja wizualna (Visual Showcase)

### 🎥 Nagranie z rozgrywki (Live Gameplay Showcase — GIF & MP4)

![Nagranie GIF z aktualnej rozgrywki — jazda z autopilotem ATO na linii M2, podgląd CCTV, komfort pasażerów i przełączanie kamer zewnętrznych](docs/media/metro-gameplay-showcase.gif)

🎬 **[Obejrzyj pełne nagranie wideo MP4 (1280×720 H.264)](docs/media/metro-gameplay-showcase.mp4)**

> **Aktualne nagranie z symulatora (`docs/media/metro-gameplay-showcase.gif` / `.mp4`):**
> Przejazd składem **Siemens Inspiro** w trybie **Wolnej Jazdy (Sandbox)** na linii **M2**: rozruch pod **Autopilotem ATO (`[A]`)** z aktywnymi reflektorami, pracującymi monitorami **CCTV Peron** oraz przełączaniem kamer (`[V]`) na widoki zewnętrzne w oświetlonym tunelu i na wyjeździe ze stacji.

---

### 🖼️ Aktualne zrzuty ekranu z symulatora (Latest Screenshots)

#### 1. Dyspozycja wyjazdu na linię i podgląd STP Kabaty 3D
![Ekran główny konfiguratora kursu z wyborem linii M1, M2, M3 PSD, łącznic, pogody, WTP Live Sync i codziennych kontraktów](docs/media/menu-dispatch-console.png)
> **Centrum dyspozytorskie (`docs/media/menu-dispatch-console.png`):**
> Przeprojektowany ekran główny na tle działającej w czasie rzeczywistym sceny **STP Kabaty 3D** — wybór trybów gry (**Tryb Służbowy**, **Pełna Służba**, **Zmiana Dnia 2× XP**, **Wolna Jazda**, **Tryb Pasażera**), linii **M1 / M2 / M3 / M1→M2 / M2→M3 / NOC**, procedur rozruchu (**Quick Start**, **Cold & Dark**, **Zmiana na Peronie EKP**), synchronizacji **WTP Live Sync** oraz **Codziennych Kontraktów**.

#### 2. Siemens Inspiro — wyjazd z STP Kabaty, Interkom PA (`[I]`) i izolator `750V` (PL)
![Kokpit Siemens Inspiro na torach wyjazdowych STP Kabaty z otwartym panelem Interkomu PA, E-Rozkładem i ostrzeżeniem o izolatorze 750V](docs/media/inspiro-hud-pa-pl.png)
> **Siemens Inspiro (`docs/media/inspiro-hud-pa-pl.png`):**
> Widok FPP ze stacji techniczno-postojowej **STP Kabaty** (w tle hala postojowo-naprawcza i wyjazd na M1). Na ekranie widoczny aktywny panel **Interkom PA · Komunikaty `[I]`**, ostrzeżenie o strefie bezprądowej **Izolator 750V (We8a)**, tablet **E-Rozkład**, pasek **Komfort 100% (`0.00G`)** oraz dwie kamery **CCTV Live (`CAM-L` / `CAM-R`)**.

#### 3. Škoda Varsovia — pełna lokalizacja angielska (`EN / PL`) na linii M2
![Kokpit Škoda Varsovia w języku angielskim z trzema ekranami MFD, E-Timetable i kamerami bocznymi na linii M2](docs/media/varsovia-cockpit-en.png)
> **Škoda Varsovia (`docs/media/varsovia-cockpit-en.png`):**
> Wnętrze kabiny flagowego składu **Škoda Varsovia** w trybie **English (`EN`)** na linii **M2**: trzy panoramiczne ekrany MFD (**SOP-2 / ATP**, **Diagnostyka 750V DC · 5.0 BAR**, **Kamery Boczne CCTV Peron**), górne monitory peronowe i panel **Depot 2.0 / E-Timetable**.

#### 4. Klasyczna Seria 81 (81-717) — fizyczne lusterka boczne 3D (`WebGLRenderTarget`)
![Kokpit klasycznego pociągu Seria 81 na linii M1 z fizycznym lewym lusterkiem 3D, analogowymi wskaźnikami i wyświetlaczem ARS Vmax](docs/media/seria81-mirrors-3d.png)
> **Seria 81-717 (`docs/media/seria81-mirrors-3d.png`):**
> Kultowy skład **Seria 81** w tunelu linii **M1** z trójwymiarowym zewnętrznym lusterkiem bocznym renderowanym w czasie rzeczywistym, analogowym prędkościomierzem, dwuwskazówkowym manometrem ciśnienia w przewodzie głównym i wyświetlaczem systemu **ARS Vmax**.

#### 5. Alstom Metropolis 98B — system ONIX TCMS na linii M3
![Kokpit Alstom Metropolis 98B w tunelu linii M3 z aktywnym ekranem diagnostyki ONIX TCMS i podglądem kamer bocznych](docs/media/alstom-m3-cab.png)
> **Alstom Metropolis 98B (`docs/media/alstom-m3-cab.png`):**
> Kabina zmodernizowanego składu **Alstom Metropolis 98B** na nowej linii **M3**: centralny monitor falowników i przyczepności **ONIX TCMS (`01A–06A`)**, analogowy manometr oraz kamery peronowe.

#### 6. Linia M3 — Stadion Narodowy z drzwiami peronowymi PSD i Zmianą na Peronie (`W4`)
![Peron linii M3 Stadion Narodowy za automatycznymi szklanymi drzwiami peronowymi PSD w trybie Zmiany na Peronie EKP](docs/media/m3-stadion-psd-doors.png)
> **Linia M3 i drzwi PSD (`docs/media/m3-stadion-psd-doors.png`):**
> Stacja **Stadion Narodowy (Peron M3)** wyposażona w automatyczne szklane drzwi ekranowe **PSD (Platform Screen Doors)** zsynchronizowane z drzwiami pociągu w trybie **Zmiany na Peronie (`EKP · W4`)**.

#### 7. Tryb Pasażera (`Free-Roam`) wewnątrz wagonu M1
![Widok z perspektywy pasażera wewnątrz wagonu metra linii M1 z poręczami, siedzeniami, tablicą LCD M1 i menu Free-Roam](docs/media/passenger-free-roam.png)
> **Tryb Pasażera Free-Roam (`docs/media/passenger-free-roam.png`):**
> Swobodne podróżowanie między stacjami linii **M1 ↔ M2** z możliwością wyboru okna lewego/prawego, widoku zza szyby kabiny, przemieszczania się między wagonami `1–6` oraz wysiadania na peron.

#### 8. Kamery zewnętrzne 3D na wyjeździe z STP Kabaty (Kamera 5 i Kamera 6)
| Kamera 5: Bok składu, myjnia 3D i trzecia szyna `750V` | Kamera 6: Widok torowy / wyjazd z STP Kabaty |
| :---: | :---: |
| ![Kamera 5 — widok boczny składu Siemens Inspiro, trzeciej szyny 750V i automatycznej myjni 3D na STP Kabaty](docs/media/bogie-third-rail-cam.png) | ![Kamera 6 — widok zewnętrzny przodu pociągu Siemens Inspiro opuszczającego STP Kabaty obok myjni automatycznej](docs/media/exterior-consist-cam.png) |

---

## ✨ Kluczowe funkcje (Key Features)

### 🚆 Flota 4 pociągów 3D i zaawansowana symulacja kabin
- **Seria 81 (81-717)** — klasyczny skład z rozruchem oporowym, analogowymi manometrami, systemem **ARS Vmax** oraz fizycznymi lusterkami bocznymi 3D na wysięgnikach (`WebGLRenderTarget`).
- **Alstom Metropolis 98B** — rozruch asynchroniczny z monitorem diagnostycznym **ONIX TCMS (`01A–06A`)**, kontrolą poślizgu i podwójnym ekranem CCTV.
- **Siemens Inspiro** — jednoprzestrzenny skład z falownikami IGBT, kamerami **CAM-L / CAM-R** oraz szybkim hamowaniem elektrodynamicznym.
- **Škoda Varsovia** — najnowszy pociąg z trzema szerokimi wyświetlaczami MFD (**SOP-2 / ATP**, **Diagnostyka 750V DC**, **CCTV Peron**), pasem LED i rekuperacją energii.
- **Szafa Aparaturowa MCB (`[7]`) i Cold & Dark (`+30% XP`)**: 4-etapowe uruchamianie składu od zera (*Bateria → Prąd 750V → Hamulce/Sprężarka → SIP*) oraz ręczne bezpieczniki i rozłączanie uszkodzonych grup trakcyjnych.
- **Własne malowania i paczki dźwiękowe**: edytor malowań taboru oraz obsługa niestandardowych soundpacków audio.

### 🗺️ Sieć linii Metra Warszawskiego i infrastruktura 3D
- **Linia M1** (`STP Kabaty ↔ Młociny`, **21 stacji**) — wyjazd z zajezdni **STP Kabaty** przez halę postojowo-naprawczą i automatyczną myjnię 3D (`10 km/h`) oraz podziemny odcinek z peronami wyspowymi i bocznymi (**Centrum**).
- **Linia M2** (`Bródno ↔ Karolin / STP Karolin`, **21 stacji**) — nowoczesne stacje z kolorowymi filarami, hala **STP Karolin** z fotowoltaiką PV oraz realistyczny zjazd pod dno Wisły (`-38‰` między **CNK** a **Stadionem Narodowym**).
- **Linia M3 (Przyszła)** (`Stadion Narodowy ↔ Gocław`, **7 stacji**) — zautomatyzowane szklane drzwi peronowe **PSD** na krawędzi peronów.
- **Łącznice Techniczne (`M1→M2`, `M2→M3`) & Noc Muzeów (`NOC`)** — przejazd łącznicą na **Świętokrzyskiej** (`20 km/h`), łącznicą **Stadion Narodowy M2↔M3** oraz specjalny kurs **M1 → M2 → M3**.
- **Kreator Własnych Linii (Custom Line Builder)** — budowa własnych tras, konfiguracja kolorów, peronów i startu z hali.
- **Zajezdnia 2.0**: tokarka podtorowa obręczy kół (`-94 m`), myjnia automatyczna, izolatory sekcyjne `750V` (`We8a`) oraz tor odstawczy ze zmianą kabiny (`[T]`).

### 🎮 Tryby gry, procedury i realizm operacyjny
- **Tryby główne:** **Tryb Służbowy** (rekordy, oceny `S–D`, Ghost Delta, wykres **Tachografu**), **Pełna Służba** (3-etapowy obieg ze zmianą na krańcu), **Zmiana Dnia** (`2× XP` + seria dni), **Wolna Jazda (`Sandbox`)** z autopilotem **ATO (`[A]`)** i spawnowaniem składów AI oraz **Tryb Pasażera (`Free-Roam M1↔M2`)**.
- **Tryby specjalne:** **Akademia Maszynisty** i **Egzaminy Licencyjne**, **Wyzwania** (*Awaria falownika*, *Czarna seria*, *Przejazd techniczny*), **Służba Stacyjna SOM** (zarządzanie ruchem z peronu), **Nocny Serwis 02:30** (ekipy w tunelu), **Tryb Ratowniczy / Sprzęganie składu**, **Ewakuacja 0V w tunelu** (z latarką i spacerem po torowisku) oraz **Railfan Spotter** (polowanie aparatem na składy).
- **Systemy wsparcia i immersji:** **Komfort Pasażerów & G-Force**, **Interkom PA (`[I]`)** z syntezą mowy Web Speech + gongiem Web Audio, **Radio dyspozytora (`[R]`)**, **Czuwak CA/SHP (`[C]`)**, **WTP Live Sync + Czas Rzeczywisty Warszawy**, **Dynamiczna Pogoda** (Deszcz / Śnieg / Burza z poślizgiem kół i wycieraczkami `[X]`), **Tryb Fotograficzny (`[F]`)**, **Companion HUD** (drugie okno telemetryczne) oraz obsługa **Gamepad API** i **ekranów dotykowych**.

---

## ⌨️ Sterowanie (Controls Overview)

| Klawisz / Kontrolka | Funkcja |
| :--- | :--- |
| `W` / `S` lub `↑` / `↓` | Zwiększ / zmniejsz moc i hamowanie (nastawnik jazdy) |
| `Spacja` | Hamulec roboczy |
| `B` | Hamulec awaryjny |
| `Q` / `E` / `O` | Otwórz / zamknij drzwi **Lewe** / **Prawe** / **Automat peronowy** |
| `I` | **Interkom PA** — komunikaty głosowe dla pasażerów |
| `7` | **Szafa Aparaturowa MCB** — wyłączniki i bezpieczniki kabiny |
| `T` | **Zmiana kabiny** na torze odstawczym (kurs powrotny) |
| `L` / `K` | Reflektory (Wył. → Krótkie → Długie) / Oświetlenie kabiny |
| `C` / `R` | Potwierdzenie **Czuwaka CA/SHP** / Odpowiedź na **Radio dyspozytora** |
| `H` / `X` | Klakson / Wycieraczki |
| `V` / `M` | Przełączanie kamer (1–6) / Powiększony podgląd **CCTV PiP** |
| `A` | Autopilot **ATO** (Sandbox / Tryb Pasażera) |
| `F` | **Tryb Fotograficzny** (wolna kamera + eksport PNG) |
| `P` / `Esc` / `?` | Pauza / Lista skrótów klawiszowych |

---

## 🚀 Instalacja i uruchomienie (Installation & Setup)

Projekt korzysta z **Vite 8**, **React 19** i **TypeScript 7**.

### Wymagania wstępne
- **Node.js** `>= 20.19.0` lub `>= 22.12.0`
- Przeglądarka obsługująca **WebGL2**, **Web Audio API** oraz **Web Speech API** (Chrome, Edge, Firefox, Safari)

### Szybki start lokalnie

1. **Sklonuj repozytorium i wejdź do katalogu projektu:**
   ```bash
   git clone <URL-REPOZYTORIUM>
   cd metro-warszawskie-3d
   ```

2. **Zainstaluj zależności:**
   ```bash
   npm install
   ```
   *(Jeśli chcesz pominąć narzędzia developerskie do testów i checków typów, możesz użyć `npm install --omit=dev`; w repozytorium znajduje się także `bun.lock` dla `bun install`.)*

3. **Uruchom serwer deweloperski (port `3000`):**
   ```bash
   npm run dev
   ```
   Aplikacja będzie dostępna pod adresem `http://localhost:3000`.

4. **Budowanie produkcyjne i podgląd:**
   ```bash
   npm run build
   npm run preview
   ```

5. **Weryfikacja typów TypeScript oraz testy jednostkowe (`296` testów):**
   ```bash
   npm run lint
   npx tsx --test src/domain/*.test.ts
   ```

---

## 🏗️ Architektura projektu (Clean Architecture & SOLID)

Kod został zorganizowany w rygorystyczną architekturę warstwową (`engine` → `game` → `ui`) z całkowitym oddzieleniem czystej logiki domenowej od renderera Three.js i warstwy React:

- `src/engine/` (`types`, `tracks`, `stations`, `physics`, `trains`, `systems`, `core`) — czysta symulacja, fizyka ruchu, profil torów i wzniesień, stacje, semafory, SOP-2/ATP, komfort G-Force, awarie i AI niezależne od DOM i Reacta.
- `src/game/` (`persistence`, `evaluation`, `scenarios`, `career`, `modes`, `services`) — tryby rozgrywki, system egzaminów i akademii, codzienne kontrakty, ocena przejazdów, tachograf, repozytoria `localStorage` oraz integracja **WTP Live Sync**.
- `src/ui/` (`i18n`, `presentation`, `input`, `camera`, `hooks`, `app`) — słowniki PL/EN, modele prezentacji HUD i koralika trasy, kontrolery klawiatury/gamepada/dotyku, obsługa kamer i orkiestracja UI.
- `src/scene/` — silnik renderowania 3D w **Three.js**: geometria tuneli, stacje (w tym **PSD** na M3 i hale **STP Kabaty / Karolin**), **4 składy 3D**, kokpity FPP, lusterka i kamery **CCTV (`WebGLRenderTarget`)** oraz efekty pogodowe/cząsteczkowe.
- `src/audio/` — proceduralny syntezator dźwięku **Web Audio API** (falowniki, stukot szyn, pneumatyka, trzecia szyna, gong PA) oraz zapowiedzi **Web Speech API**.
- `src/components/` — komponenty **React + Tailwind CSS** (ekran konfiguratora wyjazdu, interaktywny kokpit HUD, mapa dyspozytorska, tryb fotograficzny, edytory).
- `src/domain/` — cienka warstwa fasad re-eksportujących utrzymująca zgodność importów oraz komplet `50+` plików testów jednostkowych (`*.test.ts`).
