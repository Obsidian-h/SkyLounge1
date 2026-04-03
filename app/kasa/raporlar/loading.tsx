export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-7 w-40 rounded-xl bg-white/5" />
        <div className="flex gap-2">
          <div className="h-10 w-10 rounded-xl bg-white/5" />
          <div className="h-10 w-32 rounded-xl bg-white/5" />
          <div className="h-10 w-10 rounded-xl bg-white/5" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map(i => <div key={i} className="h-24 rounded-2xl bg-white/5" />)}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map(i => <div key={i} className="h-20 rounded-2xl bg-white/5" />)}
      </div>
      <div className="h-48 rounded-2xl bg-white/5" />
    </div>
  );
}
