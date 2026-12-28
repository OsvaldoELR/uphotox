import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import {
  coverTitleScale,
  type DeliveryThemeKey,
  longestWord,
} from "@/lib/delivery-themes";
import "./delivery.css";

/** The studio's logo, or its name in the letter of the theme. */
export const DeliveryStudio = ({
  logoUrl,
  name,
}: {
  readonly logoUrl: string | null;
  readonly name: string;
}) => (
  <div className="entrega-studio">
    {logoUrl ? (
      // Plain img: its box takes the logo's own proportions (studio-brand.tsx).
      // biome-ignore lint/performance/noImgElement: logo of any proportions
      // biome-ignore lint/correctness/useImageSize: sized in delivery.css
      <img alt={name} crossOrigin="anonymous" decoding="async" src={logoUrl} />
    ) : (
      <p>{name}</p>
    )}
  </div>
);

export interface DeliveryCoverProperties {
  /** Button under the name. */
  readonly action: ReactNode;
  /** «14 de noviembre de 2026», in the studio's zone. */
  readonly date: string | null;
  readonly logoUrl: string | null;
  readonly photo: {
    readonly alt: string;
    readonly height: number;
    /** Part that is always in view (CSS object-position). */
    readonly position: string;
    readonly url: string;
    readonly width: number;
  };
  readonly studioName: string;
  readonly theme: DeliveryThemeKey;
  readonly title: string;
  /** Only the client's page has it as its heading. */
  readonly titleAs?: "h1" | "p";
}

/**
 * Cover of a delivery, as each theme draws it (delivery.css). It goes inside
 * an element with class «entrega» and data-theme, painted with the theme's
 * variables. The studio sees the same one, smaller (delivery-preview.tsx).
 */
export const DeliveryCover = ({
  action,
  date,
  logoUrl,
  photo,
  studioName,
  theme,
  title,
  titleAs: Title = "h1",
}: DeliveryCoverProperties) => {
  const studio = <DeliveryStudio logoUrl={logoUrl} name={studioName} />;
  const words = (
    <div className="entrega-cover-words">
      <div className="entrega-cover-name">
        <Title
          className="entrega-title"
          style={
            {
              "--title-scale": coverTitleScale(title),
              "--title-word": longestWord(title),
            } as CSSProperties
          }
        >
          {title}
        </Title>
        {date ? <p className="entrega-date">{date}</p> : null}
      </div>
      {action}
    </div>
  );

  return (
    <header className="entrega-cover">
      <div className="entrega-cover-frame">
        <div className="entrega-cover-photo">
          <Image
            alt={photo.alt}
            crossOrigin="anonymous"
            draggable={false}
            fetchPriority="high"
            height={photo.height}
            loading="eager"
            src={photo.url}
            style={{ objectPosition: photo.position }}
            unoptimized
            width={photo.width}
          />
        </div>
        {theme === "cielo" ? (
          <div className="entrega-cover-card">
            {studio}
            {words}
          </div>
        ) : (
          <>
            {studio}
            {words}
          </>
        )}
      </div>
    </header>
  );
};
