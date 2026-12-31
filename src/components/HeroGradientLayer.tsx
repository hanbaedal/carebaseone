import { resolveHeroGradientView } from "@/lib/hero-gradient";

export function heroImageDimClass(dimImage: boolean, base: string) {
  return dimImage ? `${base} opacity-55` : base;
}

export function HeroGradientLayer({
  value,
  fallback,
}: {
  value: string | undefined;
  fallback: string;
}) {
  const view = resolveHeroGradientView(value, fallback);
  if (!view.overlay) return null;
  return <div className="pointer-events-none absolute inset-0" style={{ background: view.overlay }} aria-hidden />;
}
