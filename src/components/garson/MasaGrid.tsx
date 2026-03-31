"use client";

import type { Masa } from "@/types";
import MasaCard from "./MasaCard";
import Spinner from "../ui/Spinner";

interface MasaGridProps {
  masalar: Masa[];
  yukleniyor: boolean;
  hedefPrefix: string;
}

export default function MasaGrid({ masalar, yukleniyor, hedefPrefix }: MasaGridProps) {
  if (yukleniyor) {
    return <Spinner className="py-20" boyut="lg" />;
  }

  return (
    <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 sm:gap-4">
      {masalar.map((masa) => (
        <MasaCard
          key={masa.id}
          masa={masa}
          hedef={`${hedefPrefix}/masa/${masa.id}`}
        />
      ))}
    </div>
  );
}
