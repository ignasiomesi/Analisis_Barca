export default function LoadingTactica() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-5 sm:px-8">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />

          <p className="mt-6 text-xs font-black uppercase tracking-[0.22em] text-blue-600">
            Motor táctico
          </p>

          <h1 className="mt-2 text-2xl font-black">
            Preparando análisis táctico
          </h1>

          <p className="mt-3 text-sm text-slate-500">
            Procesando partidos, jugadores y señales recientes...
          </p>

          <div className="mt-6 flex justify-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />

            <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600 [animation-delay:150ms]" />

            <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600 [animation-delay:300ms]" />
          </div>

          <p className="mt-5 text-xs text-slate-400">
            Esto puede tardar unos segundos.
          </p>
        </div>
      </div>
    </main>
  );
}