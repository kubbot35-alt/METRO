# Tramwaje Warszawskie v2.1 (Part 1) — Odblokowanie Modułu, Zajezdnia R-3 Mokotów i 3 Składy

## Zakres zmian
1. **Odblokowanie kafelka Tramwaje Warszawskie w Hubie WTP**:
   - W `src/config/releaseConfig.ts` wprowadzono selektywną funkcję `isModuleLocked(moduleId)`, która odblokowuje moduł `trams` w wydaniu produkcyjnym `v2.1`, pozostawiając kłódkę/oznaczenie WIP wyłącznie dla modułu `buses` (Autobusy MZA).
   - Zaktualizowano `HubModuleCard.tsx`, `WtpNetworkMapPanel.tsx`, `WtpHubScreen.tsx` oraz `tramsModuleManifest.ts` (usunięto też `window.alert`).
2. **3 realistyczne składy tramwajowe 3D z indywidualnymi kabinami**:
   - **Pesa 120Na „Swing”**: biało-żółto-czerwone barwy WTP, dwuekranowy pulpit dotykowy z bieżącą telemetrią (linia, napięcie 600V, prąd, bateria, czuwak, poślizg/piasecznica), przyciski `[U]` Bateria i `[Y]` Czuwak.
   - **Konstal 105Na (skład 2-wagonowy)**: klasyczna żółto-czerwona sylwetka, analogowe zegary + kontrolki (`BAT`, `WS`, `DRZ`, `PIAS`, `SZYN`), animowany zespół 3 pedałów podłogowych (Czuwak / Hamulec / Jazda) i przełączniki.
   - **Hyundai Rotem 140N „Warsolino”**: obły zaokrąglony przód, niebiesko-żółto-czerwone akcenty malowania, panoramiczna kabina dwukierunkowa z podwójnym ekranem OLED i przełącznikami baterii/czuwaka.
3. **Zajezdnia Tramwajowa R-3 Mokotów (ul. Woronicza) i procedura wyjazdu**:
   - Utworzono czystą maszynę stanów procedury wyjazdu (`r3DepotStartupProcedure.ts`) oraz panel checklisty (`TramR3StartupChecklist.tsx`): Bateria/Przetwornica `[U]` → Pantograf `[P]` → Próba hamulca `[S/T]` → Próba dzwonka `[H/B]` → Wyjazd na ul. Woronicza `[W]`.
   - Rozbudowano geometrię 3D zajezdni R-3 (`depotR3YardPropsBuilder.ts`): kratownice dachowe, kanał rewizyjny, sieć trakcyjna 600V DC, myjnia `MYJNIA TW` z obracającymi się szczotkami, zwrotnica zjazdowa z latarnią, odstawione wagony oraz animowany sygnalizator wyjazdowy `SB`.
4. **Fizyka toru ulicznego i proceduralne audio Web Audio API**:
   - Realistyczna, niższa przyczepność szyn rowkowych (pogoda/liście/lód), wykrywanie poślizgu kół przy gwałtownym rozruchu i hamowaniu, skuteczna piasecznica `[X]` oraz elektromagnetyczny hamulec szynowy `[T]`.
   - Wydzielono syntezator głosów (`tramSynthVoices.ts`): dzwonek tramwajowy pod klawiszami `[H]` / `[B]` / `[Spacja]` (głośniejszy w 105Na), charakterystyczny dźwięk falownika IGBT/SiC (Swing/Warsolino), stuk styczników i wycie przekładni w Konstal 105Na, syk piasecznicy oraz szlif hamulca szynowego.
