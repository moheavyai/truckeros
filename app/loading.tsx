export default function Loading() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-5 py-3 shadow-sm">
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-black"
          aria-hidden="true"
        />
        <span className="text-sm font-medium text-gray-700">Loading TruckerOS…</span>
      </div>
    </div>
  )
}
