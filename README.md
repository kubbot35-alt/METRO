# WTP Warszawa Simulator v2.0 – Metro Warszawskie 3D

[![Wersja v2.0.0](https://img.shields.io/badge/wersja-v2.0.0-blue.svg)](https://github.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-green?logo=three.js)](https://threejs.org/)
[![Web Audio API](https://img.shields.io/badge/Audio-Web%20Audio%20API-orange)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
[![FPS](https://img.shields.io/badge/wydajność-60%20FPS-success.svg)](https://github.com)

> Zaawansowany, przeglądarkowy symulator warszawskiego transportu publicznego 3D stworzony w technologii TypeScript i Three.js. Wydanie **v2.0** skupia się na pełnej, realistycznej symulacji **Metra Warszawskiego** z zachowaniem stabilnych 60 FPS oraz najwyższej wierności odwzorowania technicznego.

[![Zagraj Online](https://img.shields.io/badge/▶_ZAGRAJ_ONLINE-WTP_Warszawa_Simulator_v2.0-00A859?style=for-the-badge)](https://kubbot35-alt.github.io/METRO/)

---


---

## 🚇 Co jest grywalne w wersji v2.0 (Moduł Metro Warszawskie)

Wydanie v2.0 dostarcza w pełni dopracowany i grywalny moduł metra z bogatym zapleczem operacyjnym:

- **Trasy i linie metra:**
  - **Linia M1:** Kabaty ↔ Młociny (pełny przebieg, tunel z żebrowanym betonem i klimatycznym oświetleniem).
  - **Linia M2:** STP Karolin / Bemowo ↔ Rondo ONZ ↔ Świętokrzyska ↔ Stadion Narodowy ↔ Bródno (w tym tunel pod dnem Wisły).
  - **Linia M3:** Stadion Narodowy ↔ Gocław (z obsługą automatycznych drzwi peronowych PSD).
  - **Stacja Techniczno-Postojowa (STP):** Tryb Cold & Dark, hala przeglądowa i manewry na torach odstawczych.
- **Tabor i interaktywne kabiny 3D:**
  - 4 pociągi z w pełni klikalnym pulpitem maszynisty: **Siemens Inspiro**, **Škoda Varsovia**, **Alstom Metropolis 98B** oraz klasyczna **Seria 81 („Jamnik”)**.
- **Systemy pokładowe i dyspozytorskie:**
  - **TCMS 2.0:** Ekran diagnostyczny, testy hamulców bezpieczeństwa, kontrola napięcia i stanu obwodu sterowania (WS).
  - **OCC 2.0 (Centrala Ruchu ZTM):** Monitorowanie pozycji składów na żywo, zarządzanie rozkładem i reagowanie na sytuacje awaryjne.
- **Fizyka jazdy i grafika PBR:**
  - Realistyczna bezwładność, nieliniowe krzywe przyspieszania i hamowania (współpraca z systemem komfortu pasażerów i oceną punktualności).
  - Płynna praca zawieszenia kamery oparta na `deltaTime` (pochylenie i bujanie zależne od prędkości i zakrętów).
  - Proceduralne tekstury PBR (`CanvasTexture`), mapowanie tonów `ACESFilmicToneMapping`, realistyczne reflektory (`SpotLight` z penu-mbrą) oraz Z-fighting zoptymalizowany przez precyzyjne `near`/`far`.
- **Mastering Audio i Zapowiedzi:**
  - Czyste **Web Audio API** (bez zewnętrznych plików MP3): dynamiczna synteza dźwięków silnika i falownika (przefiltrowane przez `BiquadFilterNode`), szum toczenia kół oraz kompresor master (`DynamicsCompressorNode`) eliminujący przesterowania.
  - Automatyczne polskie zapowiedzi głosowe stacji (`pl-PL`, Web Speech API) oraz sygnał ostrzegawczy zamykania drzwi.
- **Rozgrywka i tryby:**
  - System **Kariery i Kontraktów Dnia** z zapisem stanu w `localStorage`.
  - **IncidentManager:** Losowe sytuacje awaryjne na trasie (np. usterka drzwi, ograniczenie prędkości, nagłe zatrzymanie).
  - **WeatherManager:** Dynamiczna pogoda (słońce, deszcz, mokra nawierzchnia wpływająca na przyczepność) oraz działające wycieraczki.
  - Pauza pod klawiszem `ESC`, pełne wsparcie dla języków PL i EN oraz nowoczesny ekran główny (Hub) z animowanym tłem sieci metra.

---

## 🗺️ Wkrótce / Nadchodzące aktualizacje (Roadmapa)

Dwa kolejne moduły są już widoczne w Hubie jako zablokowane (w trakcie prac) i zostaną odblokowane w kolejnych wydaniach:

- **v2.1 – Tramwaje Warszawskie:**
  - Tabor: Pesa 120Na „Swing”, kultowy Konstal 105Na oraz nowoczesny Hyundai 140N.
  - Linie: Linia 9 i Linia 17, Zajezdnia R-3 Mokotów, zielone torowisko, zabytkowy most Poniatowskiego oraz Tryb Pasażera z działającym kasownikiem ZTM.
- **v2.2 – Autobusy MZA / WTP:**
  - Tabor: Solaris Urbino 12 Electric, Solaris Urbino 18 Diesel oraz historyczny Ikarus 280.26 z 5-biegowym manualem i nieliniowym sprzęgłem.
  - Linie: Linia 175 (Lotnisko Chopina – Trakt Królewski) oraz linia 179 (Ursynów), a także nocna linia **N37** ze słynnym zlotem na Dworcu Centralnym i Plac Manewrowy R-1 Woronicza.

---

## 🛠️ Stos technologiczny

| Komponent | Technologia |
| :--- | :--- |
| **Język** | TypeScript (ścisłe typowanie) |
| **Silnik 3D** | Three.js (WebGL 2.0, PBR, ACESFilmic) |
| **Interfejs UI** | React 19 + Tailwind CSS + ikony wektorowe SVG |
| **Dźwięk** | Web Audio API (synteza oscylatorów, filtry, kompresor) + Web Speech API |
| **Budowanie** | Vite 8 + Bun / npm |

---

## ⌨️ Sterowanie i skróty klawiszowe

| Klawisz | Akcja w symulatorze |
| :--- | :--- |
| **W / S** | Nastawnik jazdy (przyspieszenie) / Hamulec roboczy |
| **A / D** | Zmiana widoku / rozglądanie się w kabinie |
| **K** | Przełączanie reflektorów czołowych (światła mijania / długie / wyłączone) |
| **W** (w kabinie) | Włączenie / wyłączenie wycieraczek szyby |
| **G** | Odtworzenie zapowiedzi nadchodzącej stacji |
| **R** | Reset / potwierdzenie wskaźników TCMS oraz czuwaka |
| **Spacja** | Sygnał dźwiękowy (bączek / dzwonek ostrzegawczy) |
| **ESC** | Pauza gry i menu opcji |
| **F11** | Monitor wydajności FPS i zużycia pamięci |

---

## 🚀 Uruchomienie lokalne

Aby uruchomić projekt lokalnie na swoim komputerze, wykonaj poniższe kroki w terminalu:

```bash
# 1. Sklonuj repozytorium
git clone https://github.com/twoje-konto/wtp-warszawa-simulator.git
cd wtp-warszawa-simulator

# 2. Zainstaluj wymagane zależności
npm install

# 3. Uruchom serwer deweloperski (hot-reload na porcie 3000)
npm run dev

# 4. Zbuduj aplikację produkcyjną
npm run build
```

---

## 📄 Licencja

Projekt stworzony na licencji MIT. Wszelkie prawa zastrzeżone dla autorów symulatora. Oficjalne barwy i oznaczenia inspirowane Warszawskim Transportem Publicznym (ZTM Warszawa).
