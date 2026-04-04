"use client";

interface Props {
  baslik: string;
  aciklama?: React.ReactNode;
  masalar: { id: number; no: number; durum: string }[];
  haricMasaId: number;
  onSecim: (masaId: number) => void;
  onKapat: () => void;
}

export default function MasaSecimModal({ baslik, aciklama, masalar, haricMasaId, onSecim, onKapat }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onKapat}>
      <div className="w-full max-w-md rounded-2xl bg-[#1a1a2e] p-5 max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-1 text-base font-black text-white">{baslik}</h3>
        {aciklama && <div className="mb-4 text-sm text-gray-400">{aciklama}</div>}
        <div className="grid grid-cols-4 gap-2">
          {masalar.filter(m => m.id !== haricMasaId).map((m) => (
            <button key={m.id} onClick={() => onSecim(m.id)}
              className={`rounded-xl p-4 text-center transition-all active:scale-95 ${
                m.durum === "DOLU" ? "bg-amber-500/10 border-2 border-amber-500/30 text-amber-400" : "bg-white/5 border-2 border-white/5 text-gray-400"
              }`}>
              <span className="text-xl font-black">{m.no}</span>
            </button>
          ))}
        </div>
        <button onClick={onKapat} className="mt-4 w-full rounded-xl bg-white/5 py-3 text-sm font-medium text-gray-400 active:scale-95 transition-all">İptal</button>
      </div>
    </div>
  );
}
