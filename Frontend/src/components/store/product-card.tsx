'use client';

import { useState } from 'react';
import { Check, ShoppingBag } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type {
  CatalogProduct,
  SwatchTokenKey,
} from '@/features/catalog/types/catalog.types';
import { cn, formatCurrencyBRL } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addToBag, setBagOpen } from '@/store/slices/bag.slice';

const SWATCH_BG_CLASS: Record<SwatchTokenKey, string> = {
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

function ProductIllustration({
  illustrationKey,
  colorKey,
}: {
  illustrationKey: CatalogProduct['illustrationKey'];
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

export function ProductCard({ product }: { product: CatalogProduct }) {
  const dispatch = useAppDispatch();
  const bagItems = useAppSelector((state) => state.bag.items);

  const [selectedColor, setSelectedColor] = useState<SwatchTokenKey>(
    product.swatches[0]?.key ?? 'cru',
  );
  const kitSizes = Array.from(
    new Set(
      product.variants
        .map((variant) => variant.kitSize)
        .filter((size): size is number => typeof size === 'number'),
    ),
  ).sort((a, b) => a - b);

  const [selectedKit, setSelectedKit] = useState<number | undefined>(
    kitSizes[0],
  );
  const [liveMessage, setLiveMessage] = useState('');
  const [justAdded, setJustAdded] = useState(false);

  const selectedSwatch = product.swatches.find(
    (swatch) => swatch.key === selectedColor,
  );

  const matchingVariant =
    product.variants.find(
      (variant) =>
        variant.colorKey === selectedColor &&
        (kitSizes.length === 0 || variant.kitSize === selectedKit),
    ) ?? null;

  const isSelectedAvailable = Boolean(
    matchingVariant &&
      matchingVariant.isAvailable &&
      matchingVariant.currentStock > 0,
  );

  const inBagQty = matchingVariant
    ? (bagItems.find((item) => item.variantSku === matchingVariant.sku)
        ?.quantity ?? 0)
    : 0;

  const isUniqueAlreadyInBag =
    product.variationType === 'unique' && inBagQty >= 1;
  const isAtStockLimit = Boolean(
    matchingVariant && !isUniqueAlreadyInBag && inBagQty >= matchingVariant.currentStock,
  );

  const displayedPrice = matchingVariant
    ? matchingVariant.price
    : product.basePrice;

  function handleColorSelect(colorKey: SwatchTokenKey) {
    setSelectedColor(colorKey);
    if (kitSizes.length > 0) {
      const currentStillAvailable = product.variants.some(
        (variant) =>
          variant.colorKey === colorKey &&
          variant.kitSize === selectedKit &&
          variant.isAvailable &&
          variant.currentStock > 0,
      );
      if (!currentStillAvailable) {
        const firstAvailable = product.variants.find(
          (variant) =>
            variant.colorKey === colorKey &&
            variant.isAvailable &&
            variant.currentStock > 0,
        );
        if (firstAvailable?.kitSize) {
          setSelectedKit(firstAvailable.kitSize);
        }
      }
    }
  }

  function handleAdd() {
    if (!matchingVariant || !isSelectedAvailable) return;

    if (isUniqueAlreadyInBag) {
      setLiveMessage(`${product.typeLabel} ${product.name} já está na sua sacola.`);
      dispatch(setBagOpen(true));
      return;
    }

    if (inBagQty >= matchingVariant.currentStock) {
      setLiveMessage(
        `limite máximo em estoque atingido para ${product.typeLabel} ${product.name}.`,
      );
      return;
    }

    dispatch(
      addToBag({
        productId: product.id,
        variantSku: matchingVariant.sku,
        typeLabel: product.typeLabel,
        name: product.name,
        colorLabel: matchingVariant.colorLabel,
        kitSize: matchingVariant.kitSize,
        unitPrice: matchingVariant.price,
        maxStock: matchingVariant.currentStock,
        isUnique: product.variationType === 'unique',
      }),
    );
    setLiveMessage(
      `${product.typeLabel} ${product.name} (${matchingVariant.colorLabel}) adicionado à sacola.`,
    );
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  }

  return (
    <article className="flex h-full flex-col rounded-card border border-border-subtle/60 bg-surface-white p-3.5 shadow-sm transition-shadow hover:shadow-md sm:p-4">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-media bg-surface-card">
        <div className="absolute left-3 top-3 z-10">
          <Badge
            variant={
              product.variationType === 'unique' ? 'terracota' : 'areia'
            }
          >
            {product.badgeLabel}
          </Badge>
        </div>
        <ProductIllustration
          illustrationKey={product.illustrationKey}
          colorKey={selectedColor}
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 pt-4">
        <div className="space-y-1">
          <h3 className="text-lg leading-snug lowercase text-brand-cafe">
            <span className="font-normal">{product.typeLabel} </span>
            <span className="font-bold">{product.name}</span>
          </h3>
          <p className="text-sm leading-relaxed lowercase text-brand-cafe-muted">
            {product.subtitle}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs lowercase text-brand-cafe-muted">
            cor:{' '}
            <span className="font-medium text-brand-cafe">
              {selectedSwatch?.label ?? selectedColor}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {product.swatches.map((swatch) => {
              const active = selectedColor === swatch.key;
              return (
                <button
                  key={swatch.key}
                  type="button"
                  onClick={() => handleColorSelect(swatch.key)}
                  title={swatch.label}
                  aria-label={`cor ${swatch.label}`}
                  aria-pressed={active}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-pill transition-colors hover:bg-surface-card active:bg-brand-areia focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      'h-5 w-5 rounded-pill border',
                      SWATCH_BG_CLASS[swatch.key],
                      active
                        ? 'border-brand-cafe ring-2 ring-brand-terracota ring-offset-2 ring-offset-surface-white'
                        : 'border-brand-cafe-muted/40',
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {kitSizes.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs lowercase text-brand-cafe-muted">
              tamanho do kit
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {kitSizes.map((size) => {
                const variantForSize = product.variants.find(
                  (variant) =>
                    variant.colorKey === selectedColor &&
                    variant.kitSize === size,
                );
                const available = Boolean(
                  variantForSize &&
                    variantForSize.isAvailable &&
                    variantForSize.currentStock > 0,
                );
                const active = selectedKit === size;

                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!available}
                    onClick={() => setSelectedKit(size)}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex min-h-11 items-center rounded-pill border px-3.5 text-xs font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      !available
                        ? 'cursor-not-allowed border-border-subtle bg-surface-card text-brand-cafe-muted line-through opacity-60'
                        : active
                          ? 'border-brand-cafe bg-brand-cafe text-surface-white active:bg-brand-cafe'
                          : 'border-border-subtle bg-surface-white text-brand-cafe hover:border-brand-cafe active:bg-surface-card',
                    )}
                  >
                    kit {size}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <p className="sr-only" aria-live="polite">
          {liveMessage}
        </p>

        <div className="mt-auto flex min-w-0 flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex min-w-0 flex-col">
            {product.isStartingPrice && !matchingVariant?.kitSize && (
              <span className="text-xs lowercase text-brand-cafe-muted">
                a partir de
              </span>
            )}
            <span className="text-lg font-bold text-brand-cafe">
              {formatCurrencyBRL(displayedPrice)}
            </span>
          </div>

          <Button
            onClick={handleAdd}
            disabled={!isSelectedAvailable || isAtStockLimit}
            variant={isUniqueAlreadyInBag ? 'outlineAccent' : 'default'}
            size="sm"
            className="px-4"
          >
            {justAdded ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                adicionado
              </>
            ) : isUniqueAlreadyInBag ? (
              <>
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                ver na sacola
              </>
            ) : isAtStockLimit ? (
              'limite na sacola'
            ) : !isSelectedAvailable ? (
              'indisponível'
            ) : (
              'adicionar à sacola'
            )}
          </Button>
        </div>
      </div>
    </article>
  );
}
