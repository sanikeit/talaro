export default function SellersLoading() {
  return (
    <div className="talaro-page flex-1 pb-16">
      <div className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 animate-pulse space-y-3">
          <div className="h-3 w-32 bg-component-primary rounded-pill" />
          <div className="h-9 w-72 bg-component-primary rounded-utility" />
          <div className="h-4 w-96 max-w-full bg-component-primary rounded-utility" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 animate-pulse">
        <div className="talaro-card p-4 mb-8 h-20" />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="talaro-card overflow-hidden">
              <div className="h-28 bg-component-primary" />
              <div className="p-5 space-y-3">
                <div className="h-5 w-3/4 bg-component-primary rounded-utility" />
                <div className="h-4 w-full bg-component-primary rounded-utility" />
                <div className="h-4 w-2/3 bg-component-primary rounded-utility" />
                <div className="pt-3 border-t border-border flex gap-2">
                  <div className="h-10 flex-1 bg-component-primary rounded-utility" />
                  <div className="h-10 w-24 bg-component-primary rounded-utility" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
