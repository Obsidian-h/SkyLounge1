"use client";

interface NumpadProps {
  deger: string;
  onChange: (deger: string) => void;
  suffix?: string;
  placeholder?: string;
  altBilgi?: string;
}

export default function Numpad({ deger, onChange, suffix = " TL", placeholder, altBilgi }: NumpadProps) {
  const tikla = (val: string) => {
    if (val === "C") { onChange(""); return; }
    if (val === "⌫") { onChange(deger.slice(0, -1)); return; }
    if (val === "." && deger.includes(".")) return;
    onChange(deger + val);
  };

  return (
    <div className="space-y-3">
      {/* Gösterge */}
      <div className="text-center">
        <div className="text-3xl font-black text-white tracking-tight">
          {deger || placeholder || "0"}<span className="text-gray-500 text-xl ml-1">{suffix}</span>
        </div>
        {altBilgi && <p className="text-xs text-gray-500 mt-1">{altBilgi}</p>}
      </div>

      {/* Tuşlar */}
      <div className="grid grid-cols-4 gap-2">
        {["1", "2", "3", "C", "4", "5", "6", "⌫", "7", "8", "9", ".", "00", "0", "000", ""].map((val) => (
          val === "" ? <div key="empty" /> : (
            <button key={val} onClick={() => tikla(val)}
              className={`flex items-center justify-center h-14 rounded-xl text-xl font-bold transition-all active:scale-90 ${
                val === "C" ? "bg-red-500/15 text-red-400 hover:bg-red-500/25"
                  : val === "⌫" ? "bg-orange-500/15 text-orange-400 hover:bg-orange-500/25"
                  : "bg-white/5 text-white hover:bg-white/10"
              }`}>
              {val}
            </button>
          )
        ))}
      </div>
    </div>
  );
}
