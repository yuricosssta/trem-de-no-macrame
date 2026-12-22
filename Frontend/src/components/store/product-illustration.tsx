import type {
  CatalogProductImage,
  ProductIllustrationKey,
  SwatchTokenKey,
} from '@/features/catalog/types/catalog.types';
import { cn } from '@/lib/utils';

export const SWATCH_BG_CLASS: Record<SwatchTokenKey, string> = {
  cru: 'bg-swatch-cru',
  bege: 'bg-swatch-bege',
  camel: 'bg-swatch-camel',
  terracota: 'bg-swatch-terracota',
  salvia: 'bg-swatch-salvia',
  pinho: 'bg-swatch-pinho',
};

const SWATCH_SVG_FILL: Record<SwatchTokenKey, string> = {
  cru: 'fill-swatch-cru',
  bege: 'fill-swatch-bege',
  camel: 'fill-swatch-camel',
  terracota: 'fill-swatch-terracota',
  salvia: 'fill-swatch-salvia',
  pinho: 'fill-swatch-pinho',
};

export function isRenderableProductImage(
  image: CatalogProductImage | undefined | null,
): image is CatalogProductImage {
  if (!image?.url) return false;
  if (image.provider === 'noop') return false;
  if (image.url.includes('noop-storage.local')) return false;
  return true;
}

export function selectProductImageForColor(
  images: CatalogProductImage[] | undefined,
  colorKey: SwatchTokenKey,
): CatalogProductImage | null {
  const renderable = (images ?? []).filter(isRenderableProductImage);
  if (renderable.length === 0) return null;

  return (
    renderable.find((img) => img.colorKey === colorKey && img.isPrimary) ??
    renderable.find((img) => img.colorKey === colorKey) ??
    renderable.find((img) => img.isPrimary) ??
    renderable[0]
  );
}

export function ProductIllustration({
  illustrationKey,
  colorKey,
}: {
  illustrationKey: ProductIllustrationKey;
  colorKey: SwatchTokenKey;
}) {
  const fillClass = SWATCH_SVG_FILL[colorKey];

  if (illustrationKey === 'clutch-mare') {
    return (
      <svg
        viewBox="0 0 240 300"
        className="h-full w-full p-6"
        aria-hidden="true"
      >
        <ellipse
          cx="120"
          cy="252"
          rx="62"
          ry="12"
          className="fill-brand-areia"
        />
        <path
          d="M68 88 C68 48, 172 48, 172 88"
          className="stroke-brand-cafe"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        <rect
          x="52"
          y="92"
          width="136"
          height="118"
          rx="18"
          className={cn(fillClass, 'stroke-brand-cafe')}
          strokeWidth="2.5"
        />
        <path
          d="M56 122 Q120 162 184 122"
          className="stroke-brand-cafe"
          strokeWidth="2"
          fill="none"
        />
        <circle cx="120" cy="144" r="5" className="fill-brand-terracota" />
        <path
          d="M66 210V242M84 210V246M102 210V242M120 210V248M138 210V242M156 210V246M174 210V242"
          className="stroke-brand-cafe"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (illustrationKey === 'cachepo-cascata') {
    return (
      <svg
        viewBox="0 0 240 300"
        className="h-full w-full p-6"
        aria-hidden="true"
      >
        <circle
          cx="120"
          cy="34"
          r="12"
          className="stroke-brand-cafe"
          strokeWidth="4"
          fill="none"
        />
        <path
          d="M114 44 L80 120 M126 44 L160 120 M120 46 L120 120"
          className="stroke-brand-cafe"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M74 122 H166 L152 186 Q120 202 88 186 Z"
          className={cn(fillClass, 'stroke-brand-cafe')}
          strokeWidth="2.5"
        />
        <path
          d="M90 144 L120 168 L150 144"
          className="stroke-brand-cafe"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M92 188 V256 M106 192 V264 M120 194 V270 M134 192 V264 M148 188 V256"
          className="stroke-brand-cafe"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 240 300"
      className="h-full w-full p-6"
      aria-hidden="true"
    >
      <ellipse
        cx="120"
        cy="248"
        rx="58"
        ry="12"
        className="fill-brand-areia"
      />
      <circle
        cx="120"
        cy="72"
        r="24"
        className="stroke-brand-cafe"
        strokeWidth="6"
        fill="none"
      />
      <path
        d="M120 92 C72 118, 60 176, 76 218 C88 238, 108 246, 120 250 C132 246, 152 238, 164 218 C180 176, 168 118, 120 92 Z"
        className={cn(fillClass, 'stroke-brand-cafe')}
        strokeWidth="2.5"
      />
      <path
        d="M120 100 V240"
        className="stroke-brand-cafe"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M120 132 L88 150 M120 132 L152 150 M120 162 L84 182 M120 162 L156 182 M120 194 L92 212 M120 194 L148 212"
        className="stroke-brand-cafe"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="120" cy="134" r="4" className="fill-brand-terracota" />
      <circle cx="120" cy="166" r="4" className="fill-brand-terracota" />
      <circle cx="120" cy="198" r="4" className="fill-brand-terracota" />
    </svg>
  );
}
