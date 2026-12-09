import type { LanguageId } from '../../engine/types';

export interface IPreloaderStage {
  readonly id: string;
  readonly progressPercent: number;
  readonly labelPl: string;
  readonly labelEn: string;
}

export interface IPreloaderTip {
  readonly titlePl: string;
  readonly titleEn: string;
  readonly bodyPl: string;
  readonly bodyEn: string;
}

export const PRELOADER_STAGES: readonly IPreloaderStage[] = [
  {
    id: 'pbr_pool',
    progressPercent: 22,
    labelPl: 'Generowanie tekstur PBR i puli VRAM (AssetRegistry)...',
    labelEn: 'Generating PBR textures & VRAM pool (AssetRegistry)...',
  },
  {
    id: 'tracks_elevation',
    progressPercent: 52,
    labelPl: 'Budowa profilu wysokościowego 3D M1/M2 i tunelu pod Wisłą...',
    labelEn: 'Building 3D M1/M2 elevation profile & Vistula tunnel...',
  },
  {
    id: 'fleet_cabs',
    progressPercent: 78,
    labelPl: 'Składanie floty 4 pociągów i rzeźbionych kabin 3D...',
    labelEn: 'Assembling 4-train fleet & sculpted 3D cabs...',
  },
  {
    id: 'audio_controls',
    progressPercent: 94,
    labelPl: 'Kalibracja Akustyki Przestrzennej 3.5 i kontrolerów...',
    labelEn: 'Calibrating Spatial Audio 3.5 & input controllers...',
  },
  {
    id: 'ready',
    progressPercent: 100,
    labelPl: 'Systemy gotowe — witamy w STP Kabaty',
    labelEn: 'All systems ready — welcome to STP Kabaty',
  },
];

export const DRIVER_PRELOADER_TIPS: readonly IPreloaderTip[] = [
  {
    titlePl: 'Zjazd pod dno Wisły (-38‰)',
    titleEn: 'Vistula Under-River Descent (-38‰)',
    bodyPl: 'Między Stadionem Narodowym a CNK tunel opada pod dno rzeki ze spadkiem 38‰. Korzystaj z hamowania elektrodynamicznego, by nie przegrzać tarcz!',
    bodyEn: 'Between Stadion Narodowy and CNK, the tunnel dives -38‰ under the Vistula riverbed. Rely on regenerative braking to keep brake discs cool!',
  },
  {
    titlePl: 'Strefy Martwe 750V i Wyłącznik Szybki (WS)',
    titleEn: '750V Dead Zones & Main Breaker (WS)',
    bodyPl: 'Przed niebieskim wskaźnikiem izolatora sekcyjnego wyzeruj nastawnik (0). Jazda pod obciążeniem wywoła łuk elektryczny i wybije WS.',
    bodyEn: 'Set the master controller to neutral (0) before blue section insulators. Drawing traction current across a dead zone trips the WS breaker.',
  },
  {
    titlePl: 'Przyczepność i Piasecznica [P]',
    titleEn: 'Wheel-Rail Adhesion & Sander [P]',
    bodyPl: 'Na otwartym odcinku STP Kabaty w deszczu lub śniegu tarcie spada o połowę. Włącz piasecznicę [P], aby opanować poślizg osi.',
    bodyEn: 'On the open-air STP Kabaty track in rain or snow, adhesion drops sharply. Hold the sander [P] to recover wheel-rail grip.',
  },
  {
    titlePl: 'System bezpieczeństwa SOP-2 i CA/SHP',
    titleEn: 'SOP-2 & CA/SHP Safety Systems',
    bodyPl: 'Przekroczenie krzywej hamowania SOP-2 lub brak potwierdzenia Czuwaka [C] uruchamia hamowanie awaryjne. Obserwuj wskaźnik limitu Vmax.',
    bodyEn: 'Exceeding the SOP-2 braking curve or missing a CA/SHP Vigilance prompt [C] triggers emergency braking. Watch the live Vmax bar.',
  },
];

export function getPreloaderStage(stageIndex: number): IPreloaderStage {
  const clamped = Math.max(0, Math.min(PRELOADER_STAGES.length - 1, Math.floor(stageIndex)));
  return PRELOADER_STAGES[clamped];
}

export function getPreloaderTip(index: number, language: LanguageId): { readonly title: string; readonly body: string } {
  const item = DRIVER_PRELOADER_TIPS[Math.abs(index) % DRIVER_PRELOADER_TIPS.length];
  return language === 'en'
    ? { title: item.titleEn, body: item.bodyEn }
    : { title: item.titlePl, body: item.bodyPl };
}
