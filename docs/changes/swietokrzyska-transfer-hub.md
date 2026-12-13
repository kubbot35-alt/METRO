# Świętokrzyska M1 ↔ M2 Transfer Hub

## Summary
Implemented the underground M1 ↔ M2 interchange architecture, bidirectional AI commuter stream, and optional FPP walkthrough line-transfer mechanic on **A14 Świętokrzyska (M1)** and **C11 Świętokrzyska (M2)**.

## Architecture & Key Modules
- **Domain (`src/domain/swietokrzyskaTransferHub.ts`, `src/domain/swietokrzyskaTransferHub.test.ts`)**:
  - Eligibility rules (`resolveSwietokrzyskaTransferOffer`) gating the transfer prompt strictly when stopped (`speedKmh < 0.5`) at Świętokrzyska with open doors on M1 or M2.
  - Deterministic FPP walkthrough camera sampler (`sampleTransferWalkthroughCamera`) and cross-fade curve (`computeTransferFadeOpacity`).
  - Deterministic bidirectional AI commuter path sampler (`computeTransferPassengerPose`) for both M1 and M2 layouts.
- **3D Scene (`src/scene/station/swietokrzyskaTransferCorridorBuilder.ts`, `src/scene/station/swietokrzyskaTransferNpcStream.ts`, `src/scene/textures/swietokrzyskaTransferTextures.ts`)**:
  - **A14 Świętokrzyska (M1)**: Recessed south-end platform stairwell cutout (`z ∈ [81.5, 97.5]`) with granite steps + adjacent moving escalator descending below the tracks into a silver, dark-navy, and M2-yellow transverse transfer corridor with illuminated lightboxes (`→ Linia M2 (Bemowo / Bródno)` and `→ Linia M1 (Kabaty / Młociny)`).
  - **C11 Świętokrzyska (M2)**: Upward mezzanine transfer portal arch (`y = 5.28 → 8.15`), animated escalator bank, granite stairs, elevated M1 gallery, and WTP signage positioned cleanly above the M2 running tunnels.
  - **Performance**: All geometries, materials, and CanvasTextures are registered in `disposables`, and the transfer corridor animator is ticked solely when Świętokrzyska is inside `MetroStationsRig.visibleIndices`.
- **Simulation, Camera & UI (`src/domain/simulation/depotEvacPassengerStepHelper.ts`, `src/scene/renderer/swietokrzyskaWalkthroughCamera.ts`, `src/hooks/game/useSwietokrzyskaTransferController.ts`, `src/components/hud/SwietokrzyskaTransferOverlay.tsx`)**:
  - Discreet HUD button (`Przejdź łącznikiem na linię M2` / `Przejdź łącznikiem na linię M1`) triggering a 2.8s smooth FPP walkthrough animation and midpoint line swap preserving session score, clock, weather, and ready-to-depart consist state.
