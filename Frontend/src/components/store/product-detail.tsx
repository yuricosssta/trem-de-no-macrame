'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Ruler,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { ArtisanNote } from '@/components/store/artisan-note';
import {
  isRenderableProductImage,
  ProductIllustration,
  selectProductImageForColor,
  SWATCH_BG_CLASS,
} from '@/components/store/product-illustration';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { productDetailQueryOptions } from '@/features/catalog/queries/catalog.queries';
import type {
  CatalogProduct,
  SwatchTokenKey,
} from '@/features/catalog/types/catalog.types';
import { cn, formatCurrencyBRL } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addToBag, setBagOpen } from '@/store/slices/bag.slice';

function ProductDetailContent({ product }: { product: CatalogProduct }) {
  const dispatch = useAppDispatch();
  const bagItems = useAppSelector((state) => state.bag.items);

  const [selectedColor, setSelectedColor] = useState<SwatchTokenKey>(
    product.swatches[0]?.key ?? 'cru',
  );
  const [selectedImageKey, setSelectedImageKey] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [liveMessage, setLiveMessage] = useState('');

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

  const renderableImages = product.images.filter(isRenderableProductImage);
  const activeImage =
    renderableImages.find((img) => img.key === selectedImageKey) ??
    selectProductImageForColor(product.images, selectedColor);

  const selectedSwatch = product.swatches.find(
    (swatch) => swatch.key === selectedColor,
  );
  const matchingVariant =
    product.variants.find(
      (variant) =>
        variant.colorKey === selectedColor &&
        (kitSizes.length === 0 || variant.kitSize === selectedKit),
    ) ?? null;

  const isAvailable = Boolean(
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

  function handleColorSelect(colorKey: SwatchTokenKey) {
    setSelectedColor(colorKey);
    setSelectedImageKey(null);
    if (kitSizes.length > 0) {
      const stillAvailable = product.variants.some(
        (variant) =>
          variant.colorKey === colorKey &&
          variant.kitSize === selectedKit &&
          variant.isAvailable &&
          variant.currentStock > 0,
      );
      if (!stillAvailable) {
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
    if (!matchingVariant || !isAvailable) return;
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
      `${product.typeLabel} ${product.name} (${matchingVariant.colorLabel}) adicionado à sacola (${inBagQty + 1} na sacola).`,
    );
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="caminho de navegação"
          className="flex flex-wrap items-center gap-1 text-sm lowercase text-brand-cafe-muted"
        >
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-media px-1.5 transition-colors hover:text-brand-terracota focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            início
          </Link>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          <Link
            href={`/?categoria=${encodeURIComponent(product.categorySlug)}#vitrine`}
            className="inline-flex min-h-11 items-center rounded-media px-1.5 transition-colors hover:text-brand-terracota focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {product.categoryLabel}
          </Link>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span
            aria-current="page"
            className="px-1.5 font-medium text-brand-cafe"
          >
            {product.typeLabel} {product.name}
          </span>
        </nav>

        <Link
          href="/#vitrine"
          className="inline-flex min-h-11 items-center gap-2 rounded-pill px-2 text-sm font-medium lowercase text-brand-cafe-muted transition-colors hover:text-brand-terracota focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          voltar para a vitrine
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-4">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-card border border-border-subtle bg-surface-card">
            <div className="absolute left-4 top-4 z-10">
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
                sizes="(max-width: 1024px) 100vw, 52vw"
                className="object-cover"
              />
            ) : (
              <ProductIllustration
                illustrationKey={product.illustrationKey}
                colorKey={selectedColor}
              />
            )}
          </div>

          {renderableImages.length > 1 && (
            <div className="flex flex-wrap gap-3">
              {renderableImages.map((image) => {
                const selected = activeImage?.key === image.key;
                return (
                  <button
                    key={image.key}
                    type="button"
                    onClick={() => setSelectedImageKey(image.key)}
                    aria-label={`ver foto: ${image.alt}`}
                    aria-pressed={selected}
                    className={cn(
                      'relative h-20 w-16 overflow-hidden rounded-media border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected
                        ? 'border-brand-terracota ring-2 ring-brand-terracota/30'
                        : 'border-border-subtle hover:border-brand-cafe',
                    )}
                  >
                    <Image
                      src={image.url}
                      alt={image.alt}
                      fill
                      unoptimized
                      sizes="64px"
                      className="object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="oliva">{product.categoryLabel}</Badge>
              <span className="font-handwriting text-sm text-brand-terracota">
                {product.collectionLabel}
              </span>
            </div>
            <h1 className="font-display text-3xl font-light lowercase text-brand-cafe sm:text-4xl">
              <span className="font-light">{product.typeLabel} </span>
              <span className="font-bold">{product.name}</span>
            </h1>
            <p className="text-base leading-relaxed lowercase text-brand-cafe-muted">
              {product.subtitle}
            </p>
          </div>

          <div className="space-y-1 border-y border-border-subtle py-4">
            {product.isStartingPrice && !matchingVariant?.kitSize && (
              <p className="text-xs lowercase text-brand-cafe-muted">
                a partir de
              </p>
            )}
            <p className="font-display text-3xl font-bold text-brand-cafe">
              {formatCurrencyBRL(displayedPrice)}
            </p>
            <p className="text-xs lowercase text-brand-cafe-muted">
              {isAvailable && matchingVariant
                ? product.variationType === 'unique'
                  ? 'última unidade — peça exclusiva'
                  : `${matchingVariant.currentStock} ${matchingVariant.currentStock === 1 ? 'unidade disponível' : 'unidades disponíveis'}`
                : 'indisponível nesta combinação'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-sm lowercase text-brand-cafe-muted">
              cor:{' '}
              <span className="font-medium text-brand-cafe">
                {selectedSwatch?.label ?? selectedColor}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {product.swatches.map((swatch) => {
                const active = selectedColor === swatch.key;
                return (
                  <button
                    key={swatch.key}
                    type="button"
                    onClick={() => handleColorSelect(swatch.key)}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex min-h-11 items-center gap-2 rounded-pill border px-3.5 text-sm lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-brand-cafe bg-surface-card text-brand-cafe'
                        : 'border-border-subtle bg-surface-white text-brand-cafe-muted hover:border-brand-cafe',
                    )}
                  >
                    <span
                      className={cn(
                        'h-4 w-4 rounded-pill border border-brand-cafe-muted/40',
                        SWATCH_BG_CLASS[swatch.key],
                      )}
                    />
                    {swatch.label}
                  </button>
                );
              })}
            </div>
          </div>

          {kitSizes.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm lowercase text-brand-cafe-muted">
                tamanho do kit
              </p>
              <div className="flex flex-wrap gap-2">
                {kitSizes.map((size) => {
                  const variant = product.variants.find(
                    (v) => v.colorKey === selectedColor && v.kitSize === size,
                  );
                  const available = Boolean(
                    variant && variant.isAvailable && variant.currentStock > 0,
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
                        'inline-flex min-h-11 items-center rounded-pill border px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        !available
                          ? 'cursor-not-allowed border-border-subtle bg-surface-card text-brand-cafe-muted line-through opacity-60'
                          : active
                            ? 'border-brand-cafe bg-brand-cafe text-surface-white'
                            : 'border-border-subtle bg-surface-white text-brand-cafe hover:border-brand-cafe',
                      )}
                    >
                      kit com {size} unidades
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <Button
            size="lg"
            className="w-full"
            onClick={handleAdd}
            disabled={!isAvailable || isAtStockLimit}
            variant={isUniqueAlreadyInBag ? 'outlineAccent' : 'default'}
          >
            {justAdded ? (
              <>
                <Check className="h-5 w-5" aria-hidden="true" />
                adicionado à sacola
              </>
            ) : isUniqueAlreadyInBag ? (
              <>
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                ver na sacola
              </>
            ) : isAtStockLimit ? (
              'limite em estoque na sacola'
            ) : !isAvailable ? (
              'indisponível'
            ) : (
              <>
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                adicionar à sacola
              </>
            )}
          </Button>
          <p className="sr-only" role="status" aria-live="polite">
            {liveMessage}
          </p>

          <div className="space-y-4 rounded-media border border-border-subtle bg-surface-card p-5">
            <h2 className="font-display text-lg font-normal lowercase text-brand-cafe">
              ficha técnica
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
                <div>
                  <dt className="text-xs lowercase text-brand-cafe-muted">
                    dimensões
                  </dt>
                  <dd className="text-brand-cafe">{product.dimensions}</dd>
                </div>
              </div>
              {product.composition && (
                <div className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
                  <div>
                    <dt className="text-xs lowercase text-brand-cafe-muted">
                      composição
                    </dt>
                    <dd className="text-brand-cafe">{product.composition}</dd>
                  </div>
                </div>
              )}
              {product.materials.length > 0 && (
                <div>
                  <dt className="mb-1.5 text-xs lowercase text-brand-cafe-muted">
                    materiais
                  </dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {product.materials.map((material) => (
                      <Badge key={material} variant="areia">
                        {material}
                      </Badge>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {product.artisanNotes.length > 0 && (
            <ArtisanNote notes={product.artisanNotes} />
          )}
        </div>
      </div>
    </div>
  );
}

export function ProductDetail({ slug }: { slug: string }) {
  const { data, isLoading, isError } = useQuery(
    productDetailQueryOptions(slug),
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-11 w-44 rounded-pill" />
        <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <Skeleton className="aspect-[4/5] w-full rounded-card" />
          <div className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-8">
            <Skeleton className="h-6 w-32 rounded-pill" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-12 w-full rounded-pill" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
          peça não encontrada
        </h1>
        <p className="text-sm text-brand-cafe-muted">
          esta peça pode ter sido vendida ou retirada de exposição.
        </p>
        <Button asChild>
          <Link href="/#vitrine">ver peças disponíveis</Link>
        </Button>
      </div>
    );
  }

  return <ProductDetailContent key={data.id} product={data} />;
}
