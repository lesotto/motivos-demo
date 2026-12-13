import { MotivosLogo } from "@/components/motivos-logo";

type AuthShellProps = {
  readonly children: React.ReactNode;
};

const brandCopy = {
  headline: "Dealer operations,",
  headlineAccent: "orchestrated.",
  description:
    "Free data screens every repair order. Paid valuation and title checks run only after a customer says yes.",
} as const;

function AuthBrandPanel(): React.JSX.Element {
  return (
    <div className="relative flex min-h-[280px] flex-col justify-center overflow-hidden bg-[#0f172a] px-10 py-12 lg:min-h-full lg:px-14 xl:px-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:38px_38px] [mask-image:linear-gradient(to_bottom,black_50%,transparent_95%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background:radial-gradient(ellipse_65%_50%_at_22%_32%,color-mix(in_srgb,var(--color-fuze-teal)_11%,transparent),transparent_70%),radial-gradient(ellipse_50%_40%_at_78%_68%,rgb(124_92_255/0.05),transparent_65%)]"
      />

      <div className="relative z-10 max-w-md">
        <MotivosLogo size="lg" />

        <h1 className="mt-10 text-3xl font-extrabold leading-tight tracking-tight text-white xl:text-4xl">
          {brandCopy.headline}
          <br />
          <span className="bg-gradient-to-br from-teal-400 via-fuze-teal to-teal-deep bg-clip-text text-transparent">
            {brandCopy.headlineAccent}
          </span>
        </h1>

        <p className="mt-5 text-base leading-relaxed text-slate-300">
          {brandCopy.description}
        </p>
      </div>
    </div>
  );
}

export function AuthShell({ children }: AuthShellProps): React.JSX.Element {
  return (
    <div className="flex min-h-full flex-1 flex-col lg:flex-row">
      <div className="lg:w-1/2">
        <AuthBrandPanel />
      </div>

      <div className="flex flex-1 items-center justify-center bg-secondary px-4 py-10 sm:px-8 lg:py-12">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
