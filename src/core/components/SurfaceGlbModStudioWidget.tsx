import React, { useEffect, useRef, useState } from 'react';
import type { LanguageId } from '../../domain/types';
import {
  DEFAULT_EXTERIOR_MOD_TRANSFORM,
  DEFAULT_GADGET_MOD_TRANSFORM,
  loadSurfaceGlbMod,
  removeSurfaceGlbMod,
  saveSurfaceGlbMod,
  updateSurfaceGlbModTransform,
  validateGlbFileName,
  type GlbRotationYDeg,
  type ISurfaceGlbModMeta,
  type ISurfaceGlbModTransform,
  type SurfaceGlbModSlot,
  type SurfaceVehicleModId,
} from '../mods/surfaceGlbModStore';

export interface ISurfaceGlbModStudioWidgetProps {
  readonly locale: LanguageId;
  readonly vehicleId: SurfaceVehicleModId;
}

export const SurfaceGlbModStudioWidget: React.FC<ISurfaceGlbModStudioWidgetProps> = ({
  locale,
  vehicleId,
}) => {
  const isEn = locale === 'en';
  const [activeSlot, setActiveSlot] = useState<SurfaceGlbModSlot>('exterior');
  const [metaBySlot, setMetaBySlot] = useState<Record<SurfaceGlbModSlot, ISurfaceGlbModMeta | null>>({
    exterior: null,
    gadget: null,
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [dragging, setDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      loadSurfaceGlbMod(vehicleId, 'exterior'),
      loadSurfaceGlbMod(vehicleId, 'gadget'),
    ]).then(([ext, gad]) => {
      if (!alive) return;
      setMetaBySlot({
        exterior: ext
          ? {
              vehicleId: ext.vehicleId,
              slot: ext.slot,
              fileName: ext.fileName,
              byteLength: ext.bytes.byteLength,
              transform: ext.transform,
              updatedAtMs: ext.updatedAtMs,
            }
          : null,
        gadget: gad
          ? {
              vehicleId: gad.vehicleId,
              slot: gad.slot,
              fileName: gad.fileName,
              byteLength: gad.bytes.byteLength,
              transform: gad.transform,
              updatedAtMs: gad.updatedAtMs,
            }
          : null,
      });
    });
    return () => {
      alive = false;
    };
  }, [vehicleId]);

  const currentMeta = metaBySlot[activeSlot];
  const currentTransform: ISurfaceGlbModTransform =
    currentMeta?.transform ??
    (activeSlot === 'gadget' ? DEFAULT_GADGET_MOD_TRANSFORM : DEFAULT_EXTERIOR_MOD_TRANSFORM);

  const handleFileImport = async (file: File | null | undefined): Promise<void> => {
    if (!file) return;
    if (!validateGlbFileName(file.name)) {
      setStatusMsg(
        isEn
          ? 'Unsupported file format. Please select a .GLB or .GLTF 3D model.'
          : 'Nieobsługiwany format pliku. Wybierz model 3D .GLB lub .GLTF.',
      );
      return;
    }
    try {
      const bytes = await file.arrayBuffer();
      const saved = await saveSurfaceGlbMod(vehicleId, activeSlot, file.name, bytes, currentTransform);
      setMetaBySlot((prev) => ({ ...prev, [activeSlot]: saved }));
      setStatusMsg(
        isEn
          ? `Loaded ${file.name} (${Math.max(1, Math.round(bytes.byteLength / 1024))} KB) into ${activeSlot} slot.`
          : `Wgrano ${file.name} (${Math.max(1, Math.round(bytes.byteLength / 1024))} KB) do slotu ${activeSlot === 'exterior' ? 'Nadwozie' : 'Gadżet kabiny'}.`,
      );
    } catch {
      setStatusMsg(
        isEn ? 'Failed to save .GLB mod to IndexedDB.' : 'Nie udało się zapisać modu .GLB w IndexedDB.',
      );
    }
  };

  const handleTransformChange = async (patch: Partial<ISurfaceGlbModTransform>): Promise<void> => {
    if (!currentMeta) return;
    const updated = await updateSurfaceGlbModTransform(vehicleId, activeSlot, patch);
    if (updated) {
      setMetaBySlot((prev) => ({ ...prev, [activeSlot]: updated }));
    }
  };

  const handleRestoreBuiltin = async (): Promise<void> => {
    await removeSurfaceGlbMod(vehicleId, activeSlot);
    setMetaBySlot((prev) => ({ ...prev, [activeSlot]: null }));
    setStatusMsg(
      isEn ? 'Restored built-in 3D vehicle model.' : 'Przywrócono wbudowany model 3D pojazdu.',
    );
  };

  return (
    <div
      data-testid="surface-glb-mod-studio"
      className="rounded-xl border border-slate-700/90 bg-slate-900/95 p-3 text-xs space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
          {isEn ? '3D MODS / .GLB IMPORTER (INDEXEDDB)' : 'MODY 3D / IMPORTER .GLB (INDEXEDDB)'}
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            data-testid="glb-slot-exterior"
            onClick={() => setActiveSlot('exterior')}
            className={`cursor-pointer rounded px-2 py-1 font-mono text-[10px] font-bold ${
              activeSlot === 'exterior'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {isEn ? 'Exterior Body' : 'Nadwozie 3D'}
            {metaBySlot.exterior ? ' ✓' : ''}
          </button>
          <button
            type="button"
            data-testid="glb-slot-gadget"
            onClick={() => setActiveSlot('gadget')}
            className={`cursor-pointer rounded px-2 py-1 font-mono text-[10px] font-bold ${
              activeSlot === 'gadget'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {isEn ? 'Dash Gadget' : 'Gadżet Kokpitu'}
            {metaBySlot.gadget ? ' ✓' : ''}
          </button>
        </div>
      </div>

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          void handleFileImport(f);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`cursor-pointer rounded-lg border border-dashed px-3 py-2.5 text-center transition ${
          dragging
            ? 'border-amber-400 bg-amber-400/15 text-amber-200'
            : 'border-slate-600 bg-slate-950/75 text-slate-300 hover:border-amber-400/70'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".glb,.gltf"
          className="hidden"
          onChange={(e) => {
            void handleFileImport(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {currentMeta ? (
          <div className="font-mono text-[11px] text-emerald-300 font-bold">
            {currentMeta.fileName} · {Math.max(1, Math.round(currentMeta.byteLength / 1024))} KB
          </div>
        ) : (
          <div className="font-mono text-[11px]">
            {activeSlot === 'exterior'
              ? isEn
                ? 'Drop custom .GLB / .GLTF vehicle body here (or click to browse)'
                : 'Upuść własny model pojazdu .GLB / .GLTF (lub kliknij, aby wczytać)'
              : isEn
                ? 'Drop custom .GLB / .GLTF dashboard gadget (mug, mascot, plaque)'
                : 'Upuść własny gadżet kokpitu .GLB / .GLTF (kubek, maskotka, tabliczka)'}
          </div>
        )}
      </div>

      {/* Live 3D Calibration Sliders */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
        <label className="flex flex-col gap-1 text-slate-300">
          <span>
            {isEn ? 'Scale' : 'Skala'}: <b className="text-amber-300">{currentTransform.scale.toFixed(2)}×</b>
          </span>
          <input
            type="range"
            min={0.1}
            max={5.0}
            step={0.05}
            disabled={!currentMeta}
            value={currentTransform.scale}
            onChange={(e) => void handleTransformChange({ scale: Number(e.target.value) })}
            className="accent-amber-400 cursor-pointer disabled:opacity-40"
          />
        </label>

        <div className="flex flex-col gap-1 text-slate-300">
          <span>{isEn ? 'Rot Y' : 'Obrót Y'}:</span>
          <div className="grid grid-cols-4 gap-0.5">
            {([0, 90, 180, 270] as readonly GlbRotationYDeg[]).map((deg) => (
              <button
                key={deg}
                type="button"
                disabled={!currentMeta}
                onClick={() => void handleTransformChange({ rotYDeg: deg })}
                className={`cursor-pointer rounded py-0.5 text-[9px] font-bold disabled:opacity-40 ${
                  currentTransform.rotYDeg === deg
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {deg}°
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-1 text-slate-300">
          <span>
            {isEn ? 'Height Y' : 'Wysokość Y'}: <b className="text-amber-300">{currentTransform.offsetY.toFixed(2)}m</b>
          </span>
          <input
            type="range"
            min={-2.5}
            max={2.5}
            step={0.05}
            disabled={!currentMeta}
            value={currentTransform.offsetY}
            onChange={(e) => void handleTransformChange({ offsetY: Number(e.target.value) })}
            className="accent-amber-400 cursor-pointer disabled:opacity-40"
          />
        </label>

        <label className="flex flex-col gap-1 text-slate-300">
          <span>
            {isEn ? 'Offset Z' : 'Przesun. Z'}: <b className="text-amber-300">{currentTransform.offsetZ.toFixed(2)}m</b>
          </span>
          <input
            type="range"
            min={-2.5}
            max={2.5}
            step={0.05}
            disabled={!currentMeta}
            value={currentTransform.offsetZ}
            onChange={(e) => void handleTransformChange({ offsetZ: Number(e.target.value) })}
            className="accent-amber-400 cursor-pointer disabled:opacity-40"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-slate-400">
          {statusMsg ??
            (isEn
              ? 'Physics, lights, cameras & HUD stay 100% active.'
              : 'Fizyka, światła, kamery i HUD działają w 100% z każdym modem.')}
        </span>
        {currentMeta && (
          <button
            type="button"
            data-testid="glb-restore-builtin-btn"
            onClick={() => void handleRestoreBuiltin()}
            className="cursor-pointer rounded border border-rose-500/60 bg-rose-950/60 px-2.5 py-1 font-mono text-[10px] font-bold text-rose-200 hover:bg-rose-900/70"
          >
            {isEn ? 'Restore Built-in Model' : 'Przywróć model wbudowany'}
          </button>
        )}
      </div>
    </div>
  );
};
