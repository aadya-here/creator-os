export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-8 w-28 rounded-full bg-ink/5" />
      <div className="h-32 rounded-[1.75rem] bg-ink/10" />
      <div className="h-24 rounded-3xl bg-ink/5" />
      <div className="h-24 rounded-3xl bg-ink/5" />
    </div>
  );
}
