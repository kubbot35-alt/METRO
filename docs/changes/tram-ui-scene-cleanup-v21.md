# TRAM UI & SCENE CLEANUP (v2.1)

## Cel zmian
Uporządkowanie interfejsu HUD oraz geometrii i oświetlenia sceny 3D w module **Tramwaje Warszawskie** przy zachowaniu pełnej stabilności modułu Metra Warszawskiego.

## 1. Odchudzenie i uporządkowanie HUD-u
- **Brak nakładek na środku szyby (`src/modules/trams/ui/tramHudVisibilityRules.ts`)**: wydzielono czystą regułę domenową `resolveTramCriticalBanner(...)`, która usuwa powielające się, centralne dymki instrukcji znad szyby czołowej i przepuszcza wyłącznie alarmy krytyczne (radar FCA, wyzwolenie wyłącznika szybkiego WS 600V, czuwak aktywny).
- **Kompaktowy górny pasek stanu (`src/modules/trams/ui/TramPlayingHud.tsx`)**: zastąpiono rozbudowaną kartę telemetrii jednym zwartym, jednowierszowym paskiem (numer linii, następny przystanek + dystans, prędkość/limit).
- **Zwinięta, półprzezroczysta minimapa GPS (`src/core/map/OsmCabinGpsWidget.tsx`)**: dodano tryb `compact` i `translucent` oraz domyślne zwinięcie w trybie tramwajowym (`defaultExpanded={false}`), dzięki czemu minimapa nie zasłania prawego lusterka ani sceny.
- **Zwarty dolny panel sterowania i zwijana checklista R-3 (`src/modules/trams/ui/TramR3StartupChecklist.tsx`)**: wyrównano przyciski dolnego pulpitu do maks. 2 niskich wierszy i dodano zwijanie checklisty wyjazdu z zajezdni.

## 2. Spójność widoku z kabiny, otoczenia i pulpitów 3D
- **Hala Zajezdni R-3 Mokotów (`src/modules/trams/scene/depotR3AndLine17Rig.ts`, `depotR3YardPropsBuilder.ts`)**:
  - Wyrównano halę postojową oraz bramę wyjazdową wzdłuż cięciwy toru (`s = 12..62 m`), eliminując ukośne przecinanie ściany w kadrze.
  - Zastąpiono pełne żółte skrzydła bramy i jaskrawą żółtą kostkę zwrotnicową realistyczną stalowo-szklaną bramą segmentową unoszoną w górę (przejrzysty widok na wyjazd na ul. Woronicza) oraz niskim wskaźnikiem przytorowym poza skrajnią.
  - Dodano betonową posadzkę hali z `polygonOffset` i ciepłe oświetlenie wnętrza hali.
- **Rozdzielenie infrastruktury linii 9 i 17 (`src/modules/trams/scene/signalsAndTrafficRig.ts`)**: rozdzielono sygnalizatory SB i napędy zwrotnicowe na oddzielne grupy linii 9 i linii 17 oraz wykluczono pojazdy AI ze strefy wjazdu do hali R-3.
- **Uproszczone ekrany na pulpicie (`pesaSwingCabBuilder.ts`, `hyundai140nCabBuilder.ts`)**: usunięto zduplikowany ekran pomocniczy w Pesa 120Na Swing i scalono kokpit Hyundai 140N Warsolino w jeden wyśrodkowany, szeroki ekran diagnostyczno-prędkościowy bez powielonych danych.
- **Spójne oświetlenie PBR (`tramSceneRenderer.ts`)**: dodano lekkie środowisko IBL `RoomEnvironment` w trybie renderowania programowego, zachowując fizyczne niebo i oświetlenie dzienne.
