# KROK 10B – Audyt, Usunięcie Martwego Kodu, Nieużywanych Zależności oraz Wersji Mobilnej (Telefon)

## 1. Usunięte nieużywane zależności z `package.json`
- `@google/genai`
- `lucide-react`
- `motion`
- `express` oraz `@types/express`
- `dotenv`
- `autoprefixer`

## 2. Usunięte osierocone pliki (0 importów w projekcie)
- `src/components/modals/SettingsGeneralGraphicsAndCamera.tsx`
- `src/components/modals/TachographSvgContent.tsx`
- `src/components/title/ConditionsAndModeSection.tsx`
- `src/components/title/TitleHeaderBar.tsx`
- `src/components/title/TitleSidebarAndFooter.tsx`
- `src/components/title/TrainAndLiverySection.tsx`
- `src/domain/articulatedConsistTypes.ts`

## 3. Usunięte moduły i komponenty wersji na telefon (Mobile Touch Controls)
- `src/components/MobileTouchControls.tsx`
- `src/components/hud/TouchLeverPanel.tsx`
- `src/components/hud/TouchActionKeypad.tsx`
- `src/components/hud/CompactTouchDashboard.tsx`
- `src/ui/input/mobileTouch.ts` oraz `src/domain/mobileTouch.ts`
- `src/hooks/game/useViewportAndTouch.ts`
- Oczyszczono `src/ui/app/DriveHudModes.tsx`, `src/components/CabDashboardHud.tsx`, `src/components/settings/SettingsControlsSubTab.tsx`, `src/ui/hooks/useMetroGame.ts` oraz `src/ui/hooks/metroGameWiring.ts` bez naruszania izolacji `src/modules/metro/`.
