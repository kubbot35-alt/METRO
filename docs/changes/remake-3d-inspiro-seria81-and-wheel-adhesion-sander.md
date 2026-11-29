# Remake 3D pociągów Siemens Inspiro oraz Seria 81 (6 wagonów ~117 m, InstancedMesh) + Fizyka Przyczepności Kół i Piasecznica [P]

## 1. Remake 3D: Siemens Inspiro (`src/models/SiemensInspiro.ts` i moduły pomocnicze)
- **Skala i architektura 6-wagonowa (~117,2 m):** przebudowano skład Siemens Inspiro z 4-wagonowej bryły do pełnego 6-wagonowego składu jednoprzestrzennego (`carCount: 6`, `carLength: 19.2 m`, `gangwayGap: 0.4 m`) z otwartymi przegubami międzywagonowymi, szczegółowymi wózkami jezdnymi i zoptymalizowanymi instancjami `THREE.InstancedMesh` (koła, drzwi odskokowo-przesuwne, fotele, żółte poręcze „drzewka”).
- **Czoło:** opływowy, zaokrąglony przód z czarną maską szyby czołowej, czerwono-żółtym klinem na boku przechodzącym w malowanie warszawskie, wąskimi skośnymi reflektorami LED, tablicą kierunkową LED i bocznymi kamerami CCTV.
- **Wnętrze i malowania:** przezroczyste szyby odsłaniające jasnoszare ściany, czerwone fotele, rozgałęzione pionowe żółte poręcze („drzewka”) pośrodku stref drzwiowych, długie pasy LED na suficie oraz wewnętrzne ekrany LCD. Główne materiały pudła podpięto pod system malowań z Zajezdni (`applyInspiroLiveryProfile`).

## 2. Remake 3D: Seria 81 (`src/models/Seria81Trainset.ts` i moduły pomocnicze)
- **Klasyczny 6-wagonowy skład (~117,2 m) bez przejść międzywagonowych:** przebudowano Serię 81 do pełnej skali 6 oddzielnych wagonów oddzielonych ścianami czołowymi z małym okienkiem inspekcyjnym i sprzęgiem międzywagonowym.
- **Ryflowane pudło i czoło:** proceduralna mapa wypukłości (`bumpMap`) oraz trójwymiarowe poziome ryfle tłoczonej blachy na bokach, klasyczne warszawskie malowanie z białym szewronem „X / V” na czole, okrągłe reflektory halogenowe o ciepłej barwie w chromowanych oprawach oraz boczne lusterka na wysięgnikach.
- **Drzwi `pocket-sliding` i wnętrze:** drzwi rozsuwają się prosto w kieszenie ścian (`popOut = 0`) z charakterystycznym sykiem cylindrów pneumatycznych (`oneShotAudioPlayer.ts`). Wewnątrz widoczne są kremowo-beżowe ściany, granatowo-brązowe kanapy wzdłuż ścian, ciepłe klosze lamp sufitowych i chromowane poręcze.

## 3. Fizyka przyczepności kół (Poślizg / Ślizg) i Piasecznica (`[P]`)
- **Spadek przyczepności i poślizg (`MetroWeatherSystem`):** na mokrych/zaśnieżonych szynach odcinka naziemnego STP Kabaty oraz na stromych podjazdach/zjazdach w tunelu nadmiar mocy wywołuje poślizg kół przy rozruchu (`wheelSlipKind: 'slip'`), a gwałtowne hamowanie wywołuje ślizg kół (`wheelSlipKind: 'slide'`), obniżając efektywne przyspieszenie/opóźnienie, aktywując dźwięk poślizgu i migającą kontrolkę **„POŚLIZG / SLIP”** na HUD 2D oraz ekranach/lampkach pulpitu 3D.
- **Piasecznica (`[P]` / przycisk na HUD, ekranie dotykowym i pulpicie 3D):** przytrzymanie klawisza `P` lub przycisku Piasecznicy sypie piasek pod wózki (`BogieSandEffect` + syk pneumatyczny w `rollingNoiseLayers.ts`), natychmiast przywracając przyczepność szyn i skracając drogę hamowania.
