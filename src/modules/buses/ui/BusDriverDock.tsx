import { useI18n } from '../../../core';
import type { BusSimulationEngine } from '../physics/busSimulationEngine';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';

export interface IBusDriverDockProps {
  readonly snapshot: IBusSimulationSnapshot;
  readonly engine: BusSimulationEngine;
  readonly onTriggerHorn: () => void;
  readonly onOpenRadio: () => void;
}

export function BusDriverDock({ snapshot, engine, onTriggerHorn, onOpenRadio }: IBusDriverDockProps) {
  const { tr } = useI18n();
  const isUrbino18 = snapshot.selectedVehicle === 'solaris_urbino_18_diesel';
  const isIkarus = snapshot.selectedVehicle === 'ikarus_280';
  const has4Doors = isUrbino18 || isIkarus;
  const anyDoorOpen =
    snapshot.doors.door1Open ||
    snapshot.doors.door2Open ||
    snapshot.doors.door3Open ||
    (has4Doors && snapshot.doors.door4Open);

  return (
    <section
      data-testid="bus-driver-dock"
      className="pointer-events-auto mx-auto w-full max-w-5xl rounded-xl border border-slate-700/90 bg-[#080c15]/95 px-3.5 py-2.5 text-xs text-slate-100"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono-tabular text-[11px]">
            <span className="text-slate-400">
              {tr('Kierownica [A/D]:', 'Steering [A/D]:')}{' '}
              <strong className="text-sky-300">{Math.round(snapshot.steeringWheelDeg)}°</strong>
            </span>
            <button
              type="button"
              data-testid="bus-center-steer-btn"
              onClick={() => engine.setSteerInput(0)}
              className="cursor-pointer rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-300 hover:border-sky-400"
            >
              {tr('Centruj [0°]', 'Center [0°]')}
            </button>
          </div>
          <input
            type="range"
            aria-label={tr('Kierownica autobusu', 'Bus steering wheel')}
            min={-1}
            max={1}
            step={0.04}
            value={Number((snapshot.steeringWheelDeg / 450).toFixed(2))}
            onChange={(e) => engine.setSteerInput(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px]">
            <span className="text-emerald-400">
              {tr('Gaz [W]:', 'Drive [W]:')} {Math.round(snapshot.throttleInput * 100)}%
            </span>
            <span className="text-amber-400">
              {tr('Hamulec [S]:', 'Brake [S]:')} {Math.round(snapshot.brakeInput * 100)}%
            </span>
            <button
              type="button"
              data-testid="bus-retarder-btn"
              onClick={() => engine.cycleRetarderStage()}
              className="cursor-pointer rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-emerald-300 hover:border-emerald-400"
            >
              Retarder: {snapshot.retarderStage}/3
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            data-testid="bus-engine-start-btn"
            onClick={() => engine.toggleEngineAndBattery()}
            className={`cursor-pointer rounded px-2 py-1.5 font-mono-tabular text-[11px] font-bold ${
              snapshot.engineRunning
                ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-300'
                : 'bg-red-500 text-white animate-pulse'
            }`}
          >
            {snapshot.engineRunning ? tr('Silnik: WŁ [G]', 'Engine: ON [G]') : tr('START [G]', 'START [G]')}
          </button>
          {(['D', 'N', 'R'] as const).map((g) => (
            <button
              key={g}
              type="button"
              data-testid={`bus-gear-${g}-btn`}
              onClick={() => engine.setGear(g)}
              className={`cursor-pointer rounded px-2.5 py-1.5 font-mono-tabular text-xs font-extrabold ${
                snapshot.gear === g
                  ? 'bg-[#f5c71a] text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {g}
            </button>
          ))}
          {isIkarus && (
            <div className="flex items-center gap-1 rounded border border-amber-500/40 bg-slate-900/90 px-1.5 py-0.5">
              <button
                type="button"
                data-testid="bus-ikarus-gear-down-btn"
                onClick={() => engine.shiftIkarusGear(-1)}
                className="cursor-pointer rounded bg-slate-800 px-1.5 py-1 font-mono-tabular text-[11px] font-bold text-slate-200 hover:bg-slate-700"
              >
                -B
              </button>
              <span className="px-1 font-mono-tabular text-[11px] font-extrabold text-[#f5c71a]">
                {snapshot.ikarusGear ?? 1}/5
              </span>
              <button
                type="button"
                data-testid="bus-ikarus-gear-up-btn"
                onClick={() => engine.shiftIkarusGear(1)}
                className="cursor-pointer rounded bg-slate-800 px-1.5 py-1 font-mono-tabular text-[11px] font-bold text-slate-200 hover:bg-slate-700"
              >
                +B
              </button>
              <button
                type="button"
                data-testid="bus-ikarus-mode-btn"
                onClick={() =>
                  engine.setIkarusGearboxMode(snapshot.ikarusGearboxMode === 'manual' ? 'semi_auto' : 'manual')
                }
                className="cursor-pointer rounded bg-amber-500/20 px-1.5 py-1 font-mono-tabular text-[10px] font-bold text-amber-300 hover:bg-amber-500/30"
              >
                {snapshot.ikarusGearboxMode === 'manual' ? 'MAN' : 'SEMI'}
              </button>
            </div>
          )}
          <button
            type="button"
            data-testid="bus-door-all-btn"
            onClick={() => engine.toggleDoor('all')}
            className={`cursor-pointer rounded px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold ${
              anyDoorOpen
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            {has4Doors ? tr('Drzwi 1-4 [D]', 'Doors 1-4 [D]') : tr('Drzwi 1-3 [D]', 'Doors 1-3 [D]')}
          </button>
          {(has4Doors ? ([1, 2, 3, 4] as const) : ([1, 2, 3] as const)).map((d) => {
            const open =
              d === 1
                ? snapshot.doors.door1Open
                : d === 2
                  ? snapshot.doors.door2Open
                  : d === 3
                    ? snapshot.doors.door3Open
                    : snapshot.doors.door4Open;
            return (
              <button
                key={d}
                type="button"
                data-testid={`bus-door-${d}-btn`}
                onClick={() => engine.toggleDoor(d)}
                className={`cursor-pointer rounded px-2 py-1 font-mono-tabular text-[11px] font-bold ${
                  open ? 'bg-emerald-400 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                D{d}
              </button>
            );
          })}
          {!isIkarus ? (
            <>
              <button
                type="button"
                data-testid="bus-kneel-btn"
                onClick={() => engine.toggleKneeling()}
                className={`cursor-pointer rounded px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold ${
                  snapshot.kneelingActive
                    ? 'bg-sky-400 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-200'
                }`}
              >
                {tr('Przyklęk [K]', 'Kneel [K]')}
              </button>
              <button
                type="button"
                data-testid="bus-ramp-btn"
                onClick={() => engine.toggleWheelchairRamp()}
                className={`cursor-pointer rounded px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold ${
                  snapshot.wheelchairRampOpen
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-200'
                }`}
              >
                {tr('Rampa [U]', 'Ramp [U]')}
              </button>
            </>
          ) : (
            <span className="rounded border border-slate-700 bg-slate-900/90 px-2 py-1 font-mono-tabular text-[10px] font-bold text-amber-300">
              {tr('Wysokopodłogowy', 'High-Floor')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            data-testid="bus-blinker-left-btn"
            onClick={() => engine.setTurnSignal('left')}
            className={`cursor-pointer rounded px-2 py-1 font-mono-tabular text-[11px] font-bold ${
              snapshot.turnSignal === 'left' || snapshot.turnSignal === 'hazard'
                ? 'bg-amber-400 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            ◀ [Q]
          </button>
          <button
            type="button"
            data-testid="bus-blinker-right-btn"
            onClick={() => engine.setTurnSignal('right')}
            className={`cursor-pointer rounded px-2 py-1 font-mono-tabular text-[11px] font-bold ${
              snapshot.turnSignal === 'right' || snapshot.turnSignal === 'hazard'
                ? 'bg-amber-400 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            [E] ▶
          </button>
          <button
            type="button"
            data-testid="bus-pantograph-btn"
            onClick={() => engine.toggleRoofPantograph()}
            className={`cursor-pointer rounded px-2.5 py-1 font-mono-tabular text-[11px] font-bold ${
              snapshot.roofPantographUp || snapshot.dieselRefuelingActive
                ? 'bg-emerald-400 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            {isUrbino18 || isIkarus
              ? tr('Tankuj ON [P]', 'Refuel ON [P]')
              : tr('Pantograf 450kW [P]', '450kW Panto [P]')}
          </button>
          <button
            type="button"
            data-testid="bus-hvac-btn"
            onClick={() => engine.toggleHvac()}
            className={`cursor-pointer rounded px-2 py-1 font-mono-tabular text-[11px] font-bold ${
              snapshot.cabinEnv.hvacOn
                ? 'bg-orange-500/25 border border-orange-400/60 text-orange-200'
                : 'border border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {tr('Klima [O]', 'HVAC [O]')}
          </button>
          <button
            type="button"
            data-testid="bus-defog-btn"
            onClick={() => engine.toggleDefogger()}
            className={`cursor-pointer rounded px-2 py-1 font-mono-tabular text-[11px] font-bold ${
              snapshot.cabinEnv.defoggerOn
                ? 'bg-sky-500/25 border border-sky-400/60 text-sky-200'
                : 'border border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {tr('Szyba [F]', 'Defog [F]')}
          </button>
          <button
            type="button"
            data-testid="bus-radio-btn"
            onClick={onOpenRadio}
            className={`cursor-pointer rounded px-2.5 py-1 font-mono-tabular text-[11px] font-bold ${
              snapshot.cityEvents.activeKind
                ? 'bg-amber-400 text-slate-950'
                : 'border border-amber-500/50 bg-slate-900 text-amber-300'
            }`}
          >
            {tr('📻 Radio [R]', '📻 ZTM [R]')}
          </button>
          <button
            type="button"
            data-testid="bus-horn-btn"
            onClick={onTriggerHorn}
            className="cursor-pointer rounded border border-amber-500/70 bg-amber-500/20 px-2.5 py-1 font-mono-tabular text-[11px] font-bold text-amber-300 hover:bg-amber-400 hover:text-slate-950"
          >
            {tr('Klakson [B]', 'Horn [B]')}
          </button>
        </div>
      </div>
    </section>
  );
}
