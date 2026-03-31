"use client";

interface RaporTabloProps {
  basliklar: string[];
  satirlar: (string | number)[][];
  baslik: string;
}

export default function RaporTablo({ basliklar, satirlar, baslik }: RaporTabloProps) {
  if (satirlar.length === 0) {
    return (
      <div className="rounded-xl border bg-white p-8 text-center">
        <h3 className="mb-2 text-lg font-semibold text-gray-900">{baslik}</h3>
        <p className="text-sm text-gray-500">Gosterilecek veri yok</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-white">
      <div className="border-b px-5 py-4">
        <h3 className="text-lg font-semibold text-gray-900">{baslik}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50">
              {basliklar.map((b, i) => (
                <th
                  key={i}
                  className="px-5 py-3 text-left font-medium text-gray-500"
                >
                  {b}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {satirlar.map((satir, i) => (
              <tr
                key={i}
                className={`border-b last:border-b-0 ${
                  i % 2 === 1 ? "bg-gray-50/50" : ""
                }`}
              >
                {satir.map((hucre, j) => (
                  <td key={j} className="px-5 py-3 text-gray-900">
                    {hucre}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
