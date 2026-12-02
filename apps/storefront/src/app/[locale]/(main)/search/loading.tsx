export default function SearchLoading() {
  return (
    <div className="talaro-page flex-1 pb-16">
      <div className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 animate-pulse space-y-2.5">
          <div className="h-3 w-28 bg-component-primary rounded-pill" />
          <div className="h-8 w-64 bg-component-primary rounded-utility" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 animate-pulse">
        <div className="talaro-card h-16 mb-8" />
        <div className="h-4 w-44 bg-component-primary rounded-utility mb-6" />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="talaro-card overflow-hidden">
              <div className="aspect-[4/3] bg-component-primary" />
              <div className="p-4 space-y-2.5">
                <div className="h-5 w-4/5 bg-component-primary rounded-utility" />
                <div className="h-6 w-1/3 bg-component-primary rounded-utility" />
                <div className="pt-3 border-t border-border flex justify-between">
                  <div className="h-4 w-28 bg-component-primary rounded-utility" />
                  <div className="h-4 w-20 bg-component-primary rounded-utility" />
                </div>
                <div className="pt-2 grid grid-cols-2 gap-2">
                  <div className="h-10 bg-component-primary rounded-utility" />
                  <div className="h-10 bg-component-primary rounded-utility" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
