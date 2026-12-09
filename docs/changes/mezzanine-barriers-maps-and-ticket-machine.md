# Mezzanine Security Barrier Walls, Grounded Map Totems & Interactive ZTM Ticket Machines

## Summary
Addressed three mezzanine realism and interaction issues reported from player inspection:
1. **Anti-Fare-Evasion Side Security Walls (`src/scene/station/stationMezzanineBarriersAndTotems.ts`, `src/domain/stationMezzanineGeometry.ts`)**
   - Sealed the open gaps on both sides of the ZTM fare gate line (`leftWallX -> midX - 4.02` and `midX + 4.02 -> rightWallX`) on both North and South mezzanines with 2 m tall tempered-glass & brushed-stainless-steel security partition walls and dark architectural kickplates.
   - Enforced matching physical walk collision along the side barrier walls, closed red-flap gates, and ticket-gated re-entry from the unpaid vestibule back to the platform.
2. **Grounded Mezzanine Route Map Totems (`src/scene/station/stationMezzanineBarriersAndTotems.ts`)**
   - Anchored all four mezzanine route map frames on heavy beveled dark floor plinths with twin brushed-stainless steel support posts and double-sided backlit route map faces, eliminating floating screens.
3. **Interactive WTP / ZTM Ticket Machines (`src/domain/ticketMachineCatalog.ts`, `src/components/hud/TicketMachineModal.tsx`, `src/domain/walkAroundSystem.ts`, `src/hooks/game/useCabRadioAndWalkController.ts`)**
   - Enabled both `[E]` proximity interaction and direct 3D mouse click raycasting on all mezzanine ZTM ticket machines across SOM Station Duty, Walk-Around FPP, and Passenger Platform Roam modes.
   - Built an interactive Warsaw WTP/ZTM touchscreen modal with 5 authentic ticket offers (20-min, 75-min, 24h Day Pass, Weekend Pass, WKM/SOM Duty Pass), 3 payment methods (NFC Card, BLIK, Cash), synthesized beep feedback, and printable ticket card that unlocks fare-gate re-entry.

## Verification
- Added unit tests in `src/domain/stationRealismFix.test.ts` covering side barrier wall blocking, ticket-gated re-entry, machine proximity detection, and ticket issuance.
- Verified with domain unit tests, `compile_applet`, `lint_applet`, and headless Chromium browser inspection.
