import React, { useState } from 'react';
import { AlertTriangle, Cpu, Wrench } from 'lucide-react';
import {
  DEVICE_BUILD_BLUEPRINTS,
  DeviceBlueprintId,
} from '../core/deviceBuildGuides';

export const DeviceBuildGuidePanel: React.FC = () => {
  const [selectedId, setSelectedId] = useState<DeviceBlueprintId>('sensor-monitoring');

  const activeBlueprint =
    DEVICE_BUILD_BLUEPRINTS.find((b) => b.id === selectedId) ?? DEVICE_BUILD_BLUEPRINTS[0];

  return (
    <div className="space-y-6">
      {/* Pemilih Tujuan Pembuatan Alat */}
      <section className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-4">
        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Pilih Tujuan Pembuatan Alat
          </span>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daftar blok rangkaian, komponen pasif yang sering dibutuhkan, serta catatan praktik
            perakitan di laboratorium maupun lapangan.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DEVICE_BUILD_BLUEPRINTS.map((bp) => {
            const active = bp.id === activeBlueprint.id;
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => setSelectedId(bp.id)}
                className={`min-h-[64px] p-3.5 rounded-xl border text-left transition-colors ${
                  active
                    ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div
                  className={`text-xs font-bold ${
                    active
                      ? 'text-sky-700 dark:text-sky-300'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {bp.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {bp.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Detail Blok Komponen & Catatan Praktis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 flex items-center justify-center text-sky-700 dark:text-sky-400 shrink-0">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {activeBlueprint.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {activeBlueprint.subtitle}
                </p>
              </div>
            </div>
            <div className="text-xs font-mono text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0">
              Suplai Umum: {activeBlueprint.typicalSupply}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {activeBlueprint.blocks.map((block, index) => (
              <div
                key={block.blockName}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-1.5"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {index + 1}. {block.blockName}
                </div>
                <div className="text-xs font-mono text-sky-700 dark:text-sky-400 leading-relaxed">
                  {block.recommendedParts}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {block.purpose}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Catatan Perakitan & Keselamatan */}
        <section className="lg:col-span-4 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Catatan Praktik & Keselamatan
            </h3>
          </div>

          <ul className="space-y-3">
            {activeBlueprint.practicalNotes.map((note, idx) => (
              <li
                key={idx}
                className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
              >
                {note}
              </li>
            ))}
          </ul>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            <Wrench className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
            <span>
              Gunakan kalkulator Kode Warna Resistor dan Filter RC/RL pada sub-tab di sebelah untuk
              menentukan nilai komponen pembagi tegangan atau filter pada rancangan Anda.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
