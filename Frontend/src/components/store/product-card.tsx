'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, ShoppingBag } from 'lucide-react';
import {
  ProductIllustration,
  selectProductImageForColor,
  SWATCH_BG_CLASS,
} from '@/components/store/product-illustration';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type {
  CatalogProduct,
  SwatchTokenKey,
} from '@/features/catalog/types/catalog.types';
import { cn, formatCurrencyBRL } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addToBag, setBagOpen } from '@/store/slices/bag.slice';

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
  const activeImage = selectProductImageForColor(product.images, selectedColor);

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
    matchingVariant &&
      !isUniqueAlreadyInBag &&
      inBagQty >= matchingVariant.currentStock,
  );

  const displayedPrice = matchingVariant
    ? matchingVariant.price
    : product.basePrice;

  const detailHref = `/produto/${product.slug}`;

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
      setLiveMessage(
        `${product.typeLabel} ${product.name} já está na sua sacola.`,
      );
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
        imageUrl: activeImage?.url,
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
      <Link
        href={detailHref}
        aria-label={`ver detalhes de ${product.typeLabel} ${product.name}`}
        className="relative block aspect-[4/5] w-full overflow-hidden rounded-media bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="absolute left-3 top-3 z-10">
          <Badge
            variant={
              product.variationType === 'unique' ? 'terracota' : 'areia'
            }
          >
            {product.badgeLabel}
          </Badge>
        </div>
        {activeImage ? (
          <Image
            src={activeImage.url}
            alt={activeImage.alt || `${product.typeLabel} ${product.name}`}
            fill
            unoptimized
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 hover:scale-[1.02]"
          />
        ) : (
          <ProductIllustration
            illustrationKey={product.illustrationKey}
            colorKey={selectedColor}
          />
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-3 pt-4">
        <div className="space-y-1">
          <h3 className="text-lg leading-snug lowercase text-brand-cafe">
            <Link
              href={detailHref}
              className="rounded-sm transition-colors hover:text-brand-terracota focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-normal">{product.typeLabel} </span>
              <span className="font-bold">{product.name}</span>
            </Link>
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
