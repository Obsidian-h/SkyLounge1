"use client";

import { useEffect, useRef, ReactNode } from "react";

interface ModalProps {
  acik: boolean;
  kapat: () => void;
  baslik?: string;
  children: ReactNode;
  genislik?: "sm" | "md" | "lg";
}

const genislikClasses = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
};

export default function Modal({
  acik,
  kapat,
  baslik,
  children,
  genislik = "md",
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") kapat();
    };
    if (acik) document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [acik, kapat]);

  if (!acik) return null;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === overlayRef.current) kapat();
      }}
    >
      <div
        className={`w-full ${genislikClasses[genislik]} rounded-xl bg-white shadow-2xl`}
      >
        {baslik && (
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="text-lg font-semibold text-gray-900">{baslik}</h2>
            <button
              onClick={kapat}
              className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
