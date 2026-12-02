export function SellerDetailSkeleton() {
  return (
    <div className="talaro-page flex-1 pb-24 md:pb-16 animate-pulse">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6">
        <div className="h-4 w-40 bg-component-primary rounded-utility mb-5" />

        <div className="talaro-card overflow-hidden mb-10">
          <div className="w-full h-44 sm:h-56 md:h-64 bg-component-primary" />
          <div className="px-6 pb-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 -mt-10 sm:-mt-12 mb-4">
              <div className="flex items-end gap-4">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-card border-4 border-surface bg-component-secondary" />
                <div className="pt-2 space-y-2">
                  <div className="h-7 w-48 bg-component-primary rounded-utility" />
                  <div className="h-4 w-40 bg-component-primary rounded-utility" />
                </div>
              </div>
              <div className="hidden md:flex items-center gap-2.5">
                <div className="h-11 w-40 bg-component-primary rounded-utility" />
                <div className="h-11 w-24 bg-component-primary rounded-utility" />
              </div>
            </div>
            <div className="space-y-2 mt-4 max-w-2xl">
              <div className="h-4 w-full bg-component-primary rounded-utility" />
              <div className="h-4 w-3/4 bg-component-primary rounded-utility" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="talaro-card overflow-hidden">
              <div className="aspect-[4/3] bg-component-primary" />
              <div className="p-4 space-y-2.5">
                <div className="h-5 w-4/5 bg-component-primary rounded-utility" />
                <div className="h-6 w-1/3 bg-component-primary rounded-utility" />
                <div className="h-10 w-full bg-component-primary rounded-utility mt-3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
