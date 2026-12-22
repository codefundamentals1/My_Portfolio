import UniqueLoading from "@/components/ui/morph-loading";

export const PortfolioLoading = () => (
  <main className="grid min-h-svh place-items-center bg-[#0c0c0c] px-6 text-[#d7e2ea]">
    <div className="text-center" role="status">
      <div className="grid h-52 place-items-center sm:h-60">
        <UniqueLoading size="lg" className="scale-[1.65] sm:scale-[2]" />
      </div>
      <p className="text-base font-medium">Loading</p>
    </div>
  </main>
);
