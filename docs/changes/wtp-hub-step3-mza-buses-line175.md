# WTP Hub — Krok 3: Moduł „Autobusy MZA / WTP Warszawa” (Linia 175 + Solaris Urbino 12 Electric)

## Zakres zmian architektonicznych (Zero modyfikacji w `src/modules/metro/` oraz `src/modules/trams/`)
1. **Reprezentacyjna trasa miejska Linii 175 (`src/modules/buses/routes/`)**:
   - Pełny korytarz 3D: *Lotnisko Chopina (Pętla) ↔ Sasanki (NŻ) ↔ Rakowiec ↔ Pomnik Lotnika ↔ Pl. Zawiszy ↔ Dw. Centralny ↔ Centrum ↔ Foksal (NŻ) ↔ Uniwersytet ↔ Pl. Piłsudskiego (Pętla)*.
   - Wydzielony pas autobusowo-taksówkowy **BUSPAS** wzdłuż Al. Żwirki i Wigury, zatoczki przystankowe z krawężnikami (`distanceToCurbM`), granitowy bruk na **Trakcie Królewskim** (`royal_route_cobble`) oraz 2 stanowiska szybkiego ładowania pantografowego **450 kW** na pętlach.
   - 4-fazowa sygnalizacja świetlna drogowa (`red` → `red_yellow` → `green` → `yellow`) z warunkową zieloną strzałką `S-2`.

2. **Fizyka Solaris Urbino 12 Electric, Przyklęk ECAS, Przystanki „Na Żądanie” i Ruch AI (`src/modules/buses/physics/`)**:
   - Kinematyka skrętu 12-metrowego autobusu (geometria Ackermanna, progresywne kierowanie `W/S/A/D` z auto-centrowaniem oraz ścinanie zakrętu przez tylną oś `rearAxleCutInM`).
   - Napęd elektryczny z 3-stopniowym retarderem rekuperacyjnym (`retarderStage: 0..3`), pneumatyczny przyklęk **ECAS** (`K`, obniżenie prawej strony o `8 cm`), rozkładana rampa dla wózka przy 2. drzwiach (`U`) oraz szybkie ładowanie pantografowe **450 kW** (`P`).
   - Mechanika przystanków warunkowych **NA ŻĄDANIE (`NŻ`)** z czerwonym dzwonkiem `STOP – NA ŻĄDANIE` i machającym pasażerem na przystanku oraz ustępowanie pierwszeństwa przez samochody AI po włączeniu lewego kierunkowskazu (`Q`) przy wyjeździe z zatoczki (`Art. 18 PoRD`).

3. **Rzeźbiony Model 3D Solaris Urbino 12 Electric (#5842), Klikalny Kokpit 3D z Lusterkami 3D oraz Scena 3D (`src/modules/buses/vehicles/`, `src/modules/buses/scene/`)**:
   - Niskopodłogowy autobus MZA w barwach żółto-czerwonych z matrycami LED `175 PL. PIŁSUDSKIEGO`, skrętnymi kołami, pantografem dachowym, 3 parami drzwi i rampą.
   - Klikalny kokpit 3D (`envMapIntensity = 0.06`, `opacity = 0.08`) z obracającą się kierownicą 3D, komputerem pokładowym (`SoC %`, `kW`, `bar`, `STOP – NA ŻĄDANIE`), ekranem E-Nav oraz bocznymi lusterkami wstecznymi 3D (`WebGLRenderTarget` rejestrowane i czyszczone przez `CoreAssetRegistry`).
   - Kompletny Hub WTP z wszystkimi 3 aktywnymi modułami: **Metro Warszawskie (`v1.0 AKTYWNE`)**, **Tramwaje Warszawskie (`v1.0 AKTYWNE`)** oraz **Autobusy MZA / WTP (`v1.0 AKTYWNE`)**.
