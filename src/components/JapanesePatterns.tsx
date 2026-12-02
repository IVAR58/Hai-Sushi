import React from "react";

export function JapaneseWaveDivider({ dark = false }: { dark?: boolean }) {
  return (
    <div
      className={`w-full overflow-hidden leading-none select-none ${
        dark ? "text-[#202020]" : "text-[#DCDCD6]"
      }`}
      aria-hidden="true"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-4 py-2">
        <div className="h-px flex-1 bg-current opacity-50" />
        <div className="flex items-center gap-1.5 text-[#D92826]">
          <span className="inline-block w-1.5 h-1.5 rotate-45 bg-[#D92826]" />
          <span className="inline-block w-2.5 h-2.5 border border-[#D92826] rotate-45" />
          <span className="inline-block w-1.5 h-1.5 rotate-45 bg-[#D92826]" />
        </div>
        <div className="h-px flex-1 bg-current opacity-50" />
      </div>
    </div>
  );
}

export function HankoSeal({ label = "鮮" }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center justify-center w-8 h-8 border-[1.5px] border-[#D92826] text-[#D92826] font-jp-serif text-sm font-bold tracking-tight select-none shrink-0"
      aria-hidden="true"
    >
      {label}
    </span>
  );
}
