import { cn } from "@repo/design-system/lib/utils";
import { brandStylesheet } from "@/lib/brand";

/**
 * Repaints a public client page (booking form, selection gallery) in the
 * studio's colour. Renders nothing for the Uphotox colours. The stylesheet
 * is built only from a validated #rrggbb (lib/brand.ts).
 */
export const BrandStyle = ({ color }: { readonly color: string | null }) => {
  const css = brandStylesheet(color);
  return css ? <style>{css}</style> : null;
};

/**
 * The studio's logo, or its name in the HUD eyebrow style when it has none.
 * Images come from the public brand bucket (cross-origin: crossOrigin so
 * pages that send COEP can show them).
 */
export const StudioMark = ({
  className,
  logoUrl,
  size = "md",
  studioName,
}: {
  readonly className?: string;
  readonly logoUrl: string | null;
  readonly size?: "sm" | "md" | "lg";
  readonly studioName: string;
}) => {
  if (!logoUrl) {
    return (
      <p
        className={cn(
          "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]",
          className
        )}
      >
        {studioName}
      </p>
    );
  }

  // A plain img so its box takes the logo's own proportions: next/image needs
  // a fixed width and height, which pushed wide or tall logos away from the
  // left edge. The file in the bucket is already small (600 px).
  return (
    // biome-ignore lint/performance/noImgElement: logo of any proportions
    // biome-ignore lint/correctness/useImageSize: sized by its CSS height; the width follows the logo
    <img
      alt={studioName}
      className={cn(
        "block w-auto object-contain object-left",
        size === "sm" && "h-8 max-w-[140px]",
        size === "md" && "h-12 max-w-[200px]",
        size === "lg" && "h-16 max-w-[240px]",
        className
      )}
      crossOrigin="anonymous"
      decoding="async"
      src={logoUrl}
    />
  );
};
