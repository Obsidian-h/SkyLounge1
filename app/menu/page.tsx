import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PublicMenuPage() {
  const kategoriler = await prisma.kategori.findMany({
    where: { aktif: true },
    orderBy: { sira: "asc" },
    include: {
      urunler: {
        where: { aktif: true },
        orderBy: { sira: "asc" },
      },
    },
  });

  return (
    <div className="mx-auto max-w-lg px-4 pb-12">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-gradient-to-b from-[#0f0f1a] via-[#0f0f1a] to-transparent pb-4 pt-6">
        <h1 className="text-center text-2xl font-black text-white tracking-wide">
          SKY LOUNGE
        </h1>
        <p className="text-center text-xs text-amber-400/70 mt-1">Dijital Menü</p>

        {/* Kategori navigasyonu */}
        <nav className="mt-4 flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {kategoriler.map((k) => (
            <a
              key={k.id}
              href={`#kat-${k.id}`}
              className="shrink-0 rounded-full bg-white/5 px-4 py-1.5 text-xs font-medium text-gray-300 hover:bg-amber-500/15 hover:text-amber-400 transition-colors"
            >
              {k.ad}
            </a>
          ))}
        </nav>
      </div>

      {/* Kategoriler ve Ürünler */}
      <div className="space-y-8 mt-2">
        {kategoriler.map((k) => (
          <section key={k.id} id={`kat-${k.id}`} className="scroll-mt-32">
            <h2 className="text-sm font-bold text-amber-400 uppercase tracking-wider mb-3 border-b border-amber-500/20 pb-2">
              {k.ad}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {k.urunler.map((u) => (
                <div
                  key={u.id}
                  className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden"
                >
                  {/* Gorsel */}
                  {u.gorsel ? (
                    <div className="aspect-square w-full overflow-hidden bg-white/[0.02]">
                      <img
                        src={u.gorsel}
                        alt={u.ad}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  ) : (
                    <div className="aspect-square w-full flex items-center justify-center bg-white/[0.02]">
                      <svg className="h-10 w-10 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  {/* Bilgi */}
                  <div className="p-3">
                    <h3 className="text-sm font-semibold text-white leading-tight">{u.ad}</h3>
                    <p className="text-amber-400 font-bold text-sm mt-1">
                      {Number(u.fiyat).toFixed(0)} TL
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {k.urunler.length === 0 && (
              <p className="text-center text-gray-600 text-sm py-6">Bu kategoride ürün yok</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
