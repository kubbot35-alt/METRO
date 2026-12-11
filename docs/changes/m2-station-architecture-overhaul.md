# M2 Station Architecture Overhaul (C1 Karolin – C21 Bródno)

## Cel zmiany
Przebudowa generatora stacji 3D dla całej linii M2 Metra Warszawskiego z zachowaniem wszystkich dotychczasowych zmian na linii M1, fizyki jazdy i systemów symulacji. Każda z 21 stacji linii M2 (`C1`–`C21`) otrzymała własny wystrój architektoniczny, oficjalny kod stacji, przestronny peron wyspowy bez standardowych centralnych słupów oraz proceduralne wielkoformatowe tekstury napisów z nazwą stacji na ścianach zatorowych (`HTMLCanvasElement` -> `CanvasTexture`).

## Podział odpowiedzialności (SOLID / Clean Architecture)
- **`src/domain/m2StationArchitectureCatalog.ts`** (czysta domena, zero zależności od Three.js/DOM):
  - Kompletny katalog `M2_STATION_ARCHITECTURE_PROFILES` dla 21 stacji M2 (`C1`–`C21`) z podziałem na odcinki: zachodni kortenowski (`C4 Bemowo`, `C5 Ulrychów`), wolski neonowy (`C6 Księcia Janusza`, `C7 Młynów`, `C8 Płocka`), centralny Fangora (`C9 Rondo Daszyńskiego` – `C15 Dworzec Wileński`), wschodni prasko-targówecki (`C16 Szwedzka` – `C21 Bródno`) oraz zachodnią końcówkę (`C1 Karolin` – `C3 Lazurowa`).
- **`src/engine/stations/warsawStationSeeds.ts`**:
  - Oficjalne kody `C21`–`C1` oraz realistyczne palety barw dla wszystkich stacji M2 (wszystkie w układzie peronu wyspowego `'island'`).
- **`src/scene/textures/m2StationWallMuralTexture.ts`**:
  - Generator proceduralnych tekstur `CanvasTexture` (`SRGBColorSpace`, wysoka anizotropia) tworzący:
    - Rozmyte, wielkoformatowe napisy w stylu Wojciecha Fangora (`fangor_blur`) dla stacji centralnych `C9`–`C15`.
    - Motywy wolskie (`wola_neon_mural`): motywy parkowe (`C6`), koliste bąbelki wody (`C7`) i ścieżki układów scalonych (`C8`).
    - Panele ze stali kortenowskiej (`corten_mural`) i nowoczesne napisy zatorowe (`modern_east_mural`).
- **`src/scene/textures/pbrStationTextures.ts`**:
  - Rozszerzenie o wzory PBR dla rdzawobrązowej stali kortenowskiej (`corten_steel`) oraz industrialnej cegły (`industrial_brick`).
- **`src/scene/station/m2CentralFangorBuilder.ts`, `src/scene/station/m2WestEastArchitectureBuilder.ts`, `src/scene/station/m2StationArchitectureBuilder.ts`**:
  - Charakterystyczne słupy w kształcie litery V/Y oraz kolorowe sufity akustyczne i poświaty dla odcinka centralnego `C9`–`C15`.
  - Dodatkowy drugi peron wyspowy i tor dla linii M3 na stacji `C14 Stadion Narodowy`.
  - Neony 3D (zielone na `C6`, faliste niebieskie + pierścienie bąbelków na `C7`, miedziano-złote ścieżki PCB na `C8`), kasetony świetlne na kortenowskich `C4`/`C5`, trójkątne LED na `C18 Trocka`, siatka świetlówek na `C19 Zacisze`, wysoka hala na `C20 Kondratowicza` oraz przeszklenia dachowe z widocznymi torami odstawczymi na `C21 Bródno`.
- **`src/scene/stationBuilder.ts`**:
  - Jednoznaczne rozróżnienie `A14 Świętokrzyska` (M1) vs. `C11 Świętokrzyska` (M2) także na trasach łącznikowych, wyłączenie standardowego rzędu słupów centralnych na M2 oraz pełne zwalnianie zasobów w `disposables`.
