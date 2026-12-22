'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { isRenderableProductImage } from '@/components/store/product-illustration';
import {
  adminCatalogProductsQueryOptions,
  adminCatalogTaxonomyQueryOptions,
} from '@/features/catalog/queries/catalog.queries';
import type {
  AdminCatalogProduct,
  CatalogCategory,
  CatalogCollection,
  CatalogProductImage,
  ProductIllustrationKey,
  ProductVariationType,
  SwatchTokenKey,
} from '@/features/catalog/types/catalog.types';
import { cn, formatCurrencyBRL } from '@/lib/utils';

type CatalogTab = 'produtos' | 'categorias' | 'colecoes';

const SWATCH_OPTIONS: Array<{ key: SwatchTokenKey; label: string }> = [
  { key: 'cru', label: 'cru' },
  { key: 'bege', label: 'bege' },
  { key: 'camel', label: 'camel' },
  { key: 'terracota', label: 'terracota' },
  { key: 'salvia', label: 'verde hortelã' },
  { key: 'pinho', label: 'pinho' },
];

const VARIATION_LABELS: Record<ProductVariationType, string> = {
  unique: 'peça única',
  simple_color: 'cor simples',
  composite_matrix: 'matriz cor × kit',
};

const ILLUSTRATION_OPTIONS: Array<{
  key: ProductIllustrationKey;
  label: string;
}> = [
  { key: 'cachepo-cascata', label: 'cachepô cascata' },
  { key: 'clutch-mare', label: 'bolsa clutch maré' },
  { key: 'porta-guardanapo-folhagem', label: 'porta-guardanapo folhagem' },
];

interface DraftVariant {
  sku: string;
  colorKey: SwatchTokenKey;
  colorLabel: string;
  kitSize: string;
  price: string;
  unitCost: string;
  currentStock: string;
  isAvailable: boolean;
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function createEmptyVariant(
  variationType: ProductVariationType,
): DraftVariant {
  return {
    sku: '',
    colorKey: 'cru',
    colorLabel: 'cru',
    kitSize: variationType === 'composite_matrix' ? '4' : '',
    price: '',
    unitCost: '0',
    currentStock: variationType === 'unique' ? '1' : '0',
    isAvailable: true,
  };
}

interface AdminCatalogManagerProps {
  canWrite: boolean;
}

export function AdminCatalogManager({ canWrite }: AdminCatalogManagerProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<CatalogTab>('produtos');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const productsQuery = useQuery(adminCatalogProductsQueryOptions());
  const taxonomyQuery = useQuery(adminCatalogTaxonomyQueryOptions());

  const products = productsQuery.data?.items ?? [];
  const categories = taxonomyQuery.data?.categories ?? [];
  const collections = taxonomyQuery.data?.collections ?? [];
  const activeCategories = categories.filter((c) => c.isActive);
  const activeCollections = collections.filter((c) => c.isActive);

  // Estado do formulário de produto
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodTypeLabel, setProdTypeLabel] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodSlug, setProdSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [prodSubtitle, setProdSubtitle] = useState('');
  const [prodCategorySlug, setProdCategorySlug] = useState('');
  const [prodCollectionSlug, setProdCollectionSlug] = useState('');
  const [prodVariationType, setProdVariationType] =
    useState<ProductVariationType>('simple_color');
  const [prodBadgeLabel, setProdBadgeLabel] = useState('pronta entrega');
  const [prodIllustrationKey, setProdIllustrationKey] =
    useState<ProductIllustrationKey>('cachepo-cascata');
  const [prodComposition, setProdComposition] = useState('');
  const [prodDimensions, setProdDimensions] = useState('');
  const [prodMaterialsText, setProdMaterialsText] = useState('');
  const [prodNotesText, setProdNotesText] = useState('');
  const [prodImages, setProdImages] = useState<CatalogProductImage[]>([]);
  const [prodVariants, setProdVariants] = useState<DraftVariant[]>([
    createEmptyVariant('simple_color'),
  ]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeactivateProductId, setConfirmDeactivateProductId] = useState<
    string | null
  >(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Estado categorias
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [catLabel, setCatLabel] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDescription, setCatDescription] = useState('');
  const [catSortOrder, setCatSortOrder] = useState('0');
  const [savingCategory, setSavingCategory] = useState(false);
  const [confirmDeactivateCatId, setConfirmDeactivateCatId] = useState<
    string | null
  >(null);

  // Estado coleções
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(
    null,
  );
  const [colLabel, setColLabel] = useState('');
  const [colSlug, setColSlug] = useState('');
  const [colDescription, setColDescription] = useState('');
  const [colFeatured, setColFeatured] = useState(false);
  const [savingCollection, setSavingCollection] = useState(false);
  const [confirmDeactivateColId, setConfirmDeactivateColId] = useState<
    string | null
  >(null);

  async function invalidateAllCatalog() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['admin', 'catalog', 'products'],
      }),
      queryClient.invalidateQueries({
        queryKey: ['admin', 'catalog', 'taxonomy'],
      }),
      queryClient.invalidateQueries({ queryKey: ['catalog', 'featured'] }),
    ]);
  }

  function openNewProductForm() {
    setFeedback(null);
    setEditingProductId(null);
    setProdTypeLabel('');
    setProdName('');
    setProdSlug('');
    setSlugTouched(false);
    setProdSubtitle('');
    setProdCategorySlug(activeCategories[0]?.slug ?? '');
    setProdCollectionSlug(activeCollections[0]?.slug ?? '');
    setProdVariationType('simple_color');
    setProdBadgeLabel('pronta entrega');
    setProdIllustrationKey('cachepo-cascata');
    setProdComposition('');
    setProdDimensions('');
    setProdMaterialsText('barbante 24 fios');
    setProdNotesText(
      'por serem feitos à mão, as peças podem apresentar pequenas variações de tamanho.',
    );
    setProdImages([]);
    setProdVariants([createEmptyVariant('simple_color')]);
    setProductFormOpen(true);
  }

  function openEditProductForm(product: AdminCatalogProduct) {
    setFeedback(null);
    setEditingProductId(product.id);
    setProdTypeLabel(product.typeLabel);
    setProdName(product.name);
    setProdSlug(product.slug);
    setSlugTouched(true);
    setProdSubtitle(product.subtitle);
    setProdCategorySlug(product.categorySlug);
    setProdCollectionSlug(product.collectionSlug);
    setProdVariationType(product.variationType);
    setProdBadgeLabel(product.badgeLabel);
    setProdIllustrationKey(product.illustrationKey);
    setProdComposition(product.composition ?? '');
    setProdDimensions(product.dimensions);
    setProdMaterialsText(product.materials.join(', '));
    setProdNotesText(product.artisanNotes.join('\n'));
    setProdImages(product.images);
    setProdVariants(
      product.variants.map((variant) => ({
        sku: variant.sku,
        colorKey: variant.colorKey,
        colorLabel: variant.colorLabel,
        kitSize: variant.kitSize ? String(variant.kitSize) : '',
        price: String(variant.price),
        unitCost: String(variant.unitCost ?? 0),
        currentStock: String(variant.currentStock),
        isAvailable: variant.isAvailable,
      })),
    );
    setProductFormOpen(true);
  }

  function updateVariant(index: number, patch: Partial<DraftVariant>) {
    setProdVariants((current) =>
      current.map((variant, i) =>
        i === index ? { ...variant, ...patch } : variant,
      ),
    );
  }

  async function handleImageFileChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFeedback(null);
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/admin/catalog/upload', {
        method: 'POST',
        body: formData,
      });

      const body = (await response.json()) as {
        key?: string;
        url?: string;
        provider?: 'r2' | 'noop';
        message?: string;
      };

      if (!response.ok || !body.key || !body.url) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível enviar a imagem.',
        });
        return;
      }

      const newImage: CatalogProductImage = {
        key: body.key,
        url: body.url,
        alt: `${prodTypeLabel || 'peça'} ${prodName || 'trem de nó'}`.trim(),
        isPrimary: prodImages.length === 0,
        provider: body.provider ?? 'r2',
      };

      setProdImages((current) => [...current, newImage]);
      setFeedback({
        type: 'success',
        text:
          body.provider === 'noop'
            ? 'upload simulado em modo dev (R2 não configurado no Backend). a vitrine continuará exibindo a ilustração SVG até o R2 ser configurado.'
            : 'foto enviada para o Cloudflare R2! clique em salvar produto para confirmar.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'erro de conexão ao enviar a foto.',
      });
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSaveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    const payload = {
      slug: (prodSlug || slugify(`${prodTypeLabel} ${prodName}`)).trim(),
      categorySlug: prodCategorySlug,
      collectionSlug: prodCollectionSlug,
      typeLabel: prodTypeLabel.trim(),
      name: prodName.trim(),
      subtitle: prodSubtitle.trim(),
      variationType: prodVariationType,
      badgeLabel: prodBadgeLabel.trim(),
      illustrationKey: prodIllustrationKey,
      composition: prodComposition.trim() || undefined,
      dimensions: prodDimensions.trim(),
      materials: prodMaterialsText
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
      artisanNotes: prodNotesText
        .split('\n')
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
      images: prodImages,
      variants: prodVariants.map((variant) => ({
        sku: variant.sku.trim().toUpperCase(),
        colorKey: variant.colorKey,
        colorLabel: variant.colorLabel.trim(),
        kitSize:
          prodVariationType === 'composite_matrix' && variant.kitSize.trim()
            ? Number(variant.kitSize)
            : undefined,
        price: Number(variant.price.replace(',', '.')),
        unitCost: Number((variant.unitCost || '0').replace(',', '.')),
        currentStock: Number(variant.currentStock || '0'),
        isAvailable: variant.isAvailable,
      })),
    };

    setSavingProduct(true);
    try {
      const url = editingProductId
        ? `/api/admin/catalog/products/${editingProductId}`
        : '/api/admin/catalog/products';
      const method = editingProductId ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = (await response.json()) as {
        product?: AdminCatalogProduct;
        message?: string;
      };

      if (!response.ok || !body.product) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível salvar o produto.',
        });
        return;
      }

      await invalidateAllCatalog();
      setProductFormOpen(false);
      setEditingProductId(null);
      setFeedback({
        type: 'success',
        text: `produto "${body.product.typeLabel} ${body.product.name}" salvo com sucesso.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'não foi possível conectar ao servidor.',
      });
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleToggleProductStatus(product: AdminCatalogProduct) {
    setFeedback(null);
    setBusyId(product.id);
    const nextActive = !product.isActive;
    try {
      const response = await fetch(
        `/api/admin/catalog/products/${product.id}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: nextActive }),
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível alterar o status do produto.',
        });
        return;
      }
      setConfirmDeactivateProductId(null);
      await invalidateAllCatalog();
      setFeedback({
        type: 'success',
        text: nextActive
          ? `"${product.name}" reativado na vitrine.`
          : `"${product.name}" inativado (soft delete).`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setSavingCategory(true);
    try {
      const url = editingCategoryId
        ? `/api/admin/catalog/categories/${editingCategoryId}`
        : '/api/admin/catalog/categories';
      const method = editingCategoryId ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: (catSlug || slugify(catLabel)).trim(),
          label: catLabel.trim(),
          description: catDescription.trim(),
          sortOrder: Number(catSortOrder || '0'),
        }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível salvar a categoria.',
        });
        return;
      }
      setEditingCategoryId(null);
      setCatLabel('');
      setCatSlug('');
      setCatDescription('');
      setCatSortOrder('0');
      await invalidateAllCatalog();
      setFeedback({ type: 'success', text: 'categoria salva com sucesso.' });
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleToggleCategoryStatus(category: CatalogCategory) {
    setFeedback(null);
    setBusyId(category.id);
    try {
      const response = await fetch(
        `/api/admin/catalog/categories/${category.id}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: !category.isActive }),
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível alterar a categoria.',
        });
        return;
      }
      setConfirmDeactivateCatId(null);
      await invalidateAllCatalog();
      setFeedback({
        type: 'success',
        text: category.isActive
          ? `categoria "${category.label}" inativada.`
          : `categoria "${category.label}" reativada.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveCollection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setSavingCollection(true);
    try {
      const url = editingCollectionId
        ? `/api/admin/catalog/collections/${editingCollectionId}`
        : '/api/admin/catalog/collections';
      const method = editingCollectionId ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: (colSlug || slugify(colLabel)).trim(),
          label: colLabel.trim(),
          description: colDescription.trim(),
          isFeatured: colFeatured,
        }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível salvar a coleção.',
        });
        return;
      }
      setEditingCollectionId(null);
      setColLabel('');
      setColSlug('');
      setColDescription('');
      setColFeatured(false);
      await invalidateAllCatalog();
      setFeedback({ type: 'success', text: 'coleção salva com sucesso.' });
    } finally {
      setSavingCollection(false);
    }
  }

  async function handleToggleCollectionStatus(collection: CatalogCollection) {
    setFeedback(null);
    setBusyId(collection.id);
    try {
      const response = await fetch(
        `/api/admin/catalog/collections/${collection.id}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: !collection.isActive }),
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: body.message ?? 'não foi possível alterar a coleção.',
        });
        return;
      }
      setConfirmDeactivateColId(null);
      await invalidateAllCatalog();
      setFeedback({
        type: 'success',
        text: collection.isActive
          ? `coleção "${collection.label}" inativada.`
          : `coleção "${collection.label}" reativada.`,
      });
    } finally {
      setBusyId(null);
    }
  }

  const isLoading = productsQuery.isLoading || taxonomyQuery.isLoading;
  const loadError = productsQuery.error ?? taxonomyQuery.error;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <nav aria-label="seções do catálogo" className="flex flex-wrap gap-2">
          {(
            [
              { id: 'produtos', label: `produtos (${products.length})` },
              { id: 'categorias', label: `categorias (${categories.length})` },
              { id: 'colecoes', label: `coleções (${collections.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setFeedback(null);
              }}
              aria-pressed={activeTab === tab.id}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center rounded-pill px-4 text-sm font-medium lowercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                activeTab === tab.id
                  ? 'bg-brand-terracota text-surface-white'
                  : 'border border-border-subtle bg-surface-white text-brand-cafe hover:bg-surface-card',
              )}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {canWrite && activeTab === 'produtos' && !productFormOpen && (
          <Button type="button" onClick={openNewProductForm}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            nova peça
          </Button>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={
            feedback.type === 'error'
              ? 'flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe'
              : 'flex items-start gap-2.5 rounded-media border border-brand-oliva bg-brand-oliva/25 p-4 text-sm text-brand-cafe'
          }
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-cafe" aria-hidden="true" />
          )}
          <p>{feedback.text}</p>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-card border border-brand-terracota bg-brand-terracota/10 p-5 text-sm text-brand-cafe"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
          <p>
            {loadError instanceof Error
              ? loadError.message
              : 'não foi possível carregar o catálogo administrativo.'}
          </p>
        </div>
      )}

      {isLoading && (
        <div
          aria-label="carregando catálogo"
          className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6"
        >
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="flex flex-col gap-3 border-b border-border-subtle pb-4 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-2">
                <Skeleton className="h-5 w-52" />
                <Skeleton className="h-4 w-72 max-w-full" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-11 w-24 rounded-pill" />
                <Skeleton className="h-11 w-24 rounded-pill" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && !loadError && activeTab === 'produtos' && (
        <div className="space-y-6">
          {productFormOpen && canWrite && (
            <form
              onSubmit={handleSaveProduct}
              className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
                  {editingProductId ? 'editar peça' : 'cadastrar nova peça'}
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="fechar formulário de peça"
                  onClick={() => setProductFormOpen(false)}
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>

              <div className="space-y-4">
                <h3 className="font-display text-lg font-normal lowercase text-brand-cafe">
                  1. identificação &amp; exposição
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-type"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    tipo da peça
                  </label>
                  <Input
                    id="prod-type"
                    required
                    placeholder="cachepô"
                    value={prodTypeLabel}
                    onChange={(event) => {
                      const next = event.target.value;
                      setProdTypeLabel(next);
                      if (!slugTouched) {
                        setProdSlug(slugify(`${next} ${prodName}`));
                      }
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-name"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    nome
                  </label>
                  <Input
                    id="prod-name"
                    required
                    placeholder="cascata"
                    value={prodName}
                    onChange={(event) => {
                      const next = event.target.value;
                      setProdName(next);
                      if (!slugTouched) {
                        setProdSlug(slugify(`${prodTypeLabel} ${next}`));
                      }
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-slug"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    slug (URL)
                  </label>
                  <Input
                    id="prod-slug"
                    required
                    placeholder="cachepo-cascata"
                    value={prodSlug}
                    onChange={(event) => {
                      setSlugTouched(true);
                      setProdSlug(slugify(event.target.value));
                    }}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="prod-subtitle"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    subtítulo / resumo
                  </label>
                  <Input
                    id="prod-subtitle"
                    required
                    placeholder="suporte de parede com franja longa"
                    value={prodSubtitle}
                    onChange={(event) => setProdSubtitle(event.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-badge"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    selo de destaque
                  </label>
                  <Input
                    id="prod-badge"
                    required
                    placeholder="pronta entrega"
                    value={prodBadgeLabel}
                    onChange={(event) => setProdBadgeLabel(event.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-category"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    categoria
                  </label>
                  <select
                    id="prod-category"
                    required
                    value={prodCategorySlug}
                    onChange={(event) =>
                      setProdCategorySlug(event.target.value)
                    }
                    className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">selecione...</option>
                    {activeCategories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-collection"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    coleção
                  </label>
                  <select
                    id="prod-collection"
                    required
                    value={prodCollectionSlug}
                    onChange={(event) =>
                      setProdCollectionSlug(event.target.value)
                    }
                    className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">selecione...</option>
                    {activeCollections.map((col) => (
                      <option key={col.id} value={col.slug}>
                        {col.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-variation-type"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    tipo de variação
                  </label>
                  <select
                    id="prod-variation-type"
                    value={prodVariationType}
                    onChange={(event) => {
                      const next = event.target.value as ProductVariationType;
                      setProdVariationType(next);
                      if (next === 'unique') {
                        setProdVariants((prev) => [
                          {
                            ...(prev[0] ?? createEmptyVariant('unique')),
                            kitSize: '',
                            currentStock: '1',
                          },
                        ]);
                      }
                    }}
                    className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="unique">peça única (estoque máx. 1)</option>
                    <option value="simple_color">variação simples de cor</option>
                    <option value="composite_matrix">
                      matriz cor × tamanho de kit
                    </option>
                  </select>
                </div>
                </div>
              </div>

              <div className="space-y-4 border-t border-border-subtle pt-5">
                <h3 className="font-display text-lg font-normal lowercase text-brand-cafe">
                  2. ficha técnica
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-dimensions"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    dimensões
                  </label>
                  <Input
                    id="prod-dimensions"
                    required
                    placeholder="62 x 18 cm da base à ponta da franja"
                    value={prodDimensions}
                    onChange={(event) => setProdDimensions(event.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-composition"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    composição (opcional)
                  </label>
                  <Input
                    id="prod-composition"
                    placeholder="kits com 4, 6 ou 8 unidades"
                    value={prodComposition}
                    onChange={(event) => setProdComposition(event.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-materials"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    materiais (separados por vírgula)
                  </label>
                  <Input
                    id="prod-materials"
                    placeholder="barbante 24 fios, argola de madeira"
                    value={prodMaterialsText}
                    onChange={(event) =>
                      setProdMaterialsText(event.target.value)
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-illustration"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    ilustração de fallback (sem foto)
                  </label>
                  <select
                    id="prod-illustration"
                    value={prodIllustrationKey}
                    onChange={(event) =>
                      setProdIllustrationKey(
                        event.target.value as ProductIllustrationKey,
                      )
                    }
                    className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-sm lowercase text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ILLUSTRATION_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="prod-notes"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    notas artesanais (uma por linha)
                  </label>
                  <textarea
                    id="prod-notes"
                    rows={2}
                    value={prodNotesText}
                    onChange={(event) => setProdNotesText(event.target.value)}
                    className="w-full rounded-media border border-border-subtle bg-surface-white px-4 py-2.5 text-sm text-brand-cafe focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-border-subtle pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-normal lowercase text-brand-cafe">
                      3. fotos da peça (Cloudflare R2)
                    </h3>
                    <p className="text-xs text-brand-cafe-muted">
                      JPG, PNG ou WebP até 5 MB. a foto principal aparece na
                      vitrine; sem foto real, exibimos a ilustração SVG.
                    </p>
                  </div>
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border border-brand-cafe px-4 text-sm font-medium lowercase text-brand-cafe transition-colors hover:bg-surface-card focus-within:ring-2 focus-within:ring-ring">
                    {uploadingImage ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {uploadingImage ? 'enviando...' : 'enviar foto'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={uploadingImage}
                      onChange={handleImageFileChange}
                    />
                  </label>
                </div>

                {prodImages.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {prodImages.map((img, idx) => {
                      const canPreview = isRenderableProductImage(img);
                      return (
                        <div
                          key={img.key}
                          className="space-y-2 rounded-media border border-border-subtle bg-surface-card p-3"
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-media bg-surface-white">
                            {canPreview ? (
                              <Image
                                src={img.url}
                                alt={img.alt}
                                fill
                                unoptimized
                                sizes="240px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center p-3 text-center text-xs text-brand-cafe-muted">
                                upload simulado (R2 não configurado)
                              </div>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant={img.provider === 'noop' ? 'outline' : 'oliva'}>
                              {img.provider === 'noop' ? 'simulado' : 'R2'}
                            </Badge>
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                size="icon"
                                variant={img.isPrimary ? 'default' : 'ghost'}
                                aria-label="definir como foto principal"
                                onClick={() =>
                                  setProdImages((current) =>
                                    current.map((item, i) => ({
                                      ...item,
                                      isPrimary: i === idx,
                                    })),
                                  )
                                }
                              >
                                <Star className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label="remover foto"
                                onClick={() =>
                                  setProdImages((current) =>
                                    current.filter((_, i) => i !== idx),
                                  )
                                }
                              >
                                <Trash2 className="h-4 w-4 text-brand-terracota" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>
                          <select
                            aria-label="cor vinculada à foto"
                            value={img.colorKey ?? ''}
                            onChange={(event) => {
                              const value = event.target.value as
                                | SwatchTokenKey
                                | '';
                              setProdImages((current) =>
                                current.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        colorKey: value || undefined,
                                      }
                                    : item,
                                ),
                              );
                            }}
                            className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-3 text-xs lowercase text-brand-cafe"
                          >
                            <option value="">todas as cores</option>
                            {SWATCH_OPTIONS.map((swatch) => (
                              <option key={swatch.key} value={swatch.key}>
                                {swatch.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-border-subtle pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-normal lowercase text-brand-cafe">
                      4. variantes, preços, custo unitário &amp; estoque
                    </h3>
                    <p className="text-xs text-brand-cafe-muted">
                      o custo unitário é privado (nunca enviado para a vitrine
                      pública) e prepara o cálculo de margens no financeiro.
                    </p>
                  </div>
                  {prodVariationType !== 'unique' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setProdVariants((current) => [
                          ...current,
                          createEmptyVariant(prodVariationType),
                        ])
                      }
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      adicionar variante
                    </Button>
                  )}
                </div>

                <div className="space-y-3">
                  {prodVariants.map((variant, index) => {
                    const priceNum = Number(variant.price.replace(',', '.')) || 0;
                    const costNum =
                      Number(variant.unitCost.replace(',', '.')) || 0;
                    const margin = priceNum - costNum;
                    return (
                      <div
                        key={index}
                        className="grid gap-3 rounded-media border border-border-subtle bg-surface-card p-4 sm:grid-cols-2 lg:grid-cols-6"
                      >
                        <div className="space-y-1">
                          <label
                            htmlFor={`variant-sku-${index}`}
                            className="text-xs lowercase text-brand-cafe-muted"
                          >
                            SKU
                          </label>
                          <Input
                            id={`variant-sku-${index}`}
                            required
                            placeholder="CASCATA-CRU"
                            value={variant.sku}
                            onChange={(event) =>
                              updateVariant(index, {
                                sku: event.target.value.toUpperCase(),
                              })
                            }
                          />
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor={`variant-color-${index}`}
                            className="text-xs lowercase text-brand-cafe-muted"
                          >
                            cor
                          </label>
                          <select
                            id={`variant-color-${index}`}
                            value={variant.colorKey}
                            onChange={(event) => {
                              const nextKey = event.target
                                .value as SwatchTokenKey;
                              const match = SWATCH_OPTIONS.find(
                                (opt) => opt.key === nextKey,
                              );
                              updateVariant(index, {
                                colorKey: nextKey,
                                colorLabel: match?.label ?? nextKey,
                              });
                            }}
                            className="flex min-h-11 w-full rounded-media border border-border-subtle bg-surface-white px-2 text-sm lowercase text-brand-cafe"
                          >
                            {SWATCH_OPTIONS.map((swatch) => (
                              <option key={swatch.key} value={swatch.key}>
                                {swatch.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {prodVariationType === 'composite_matrix' && (
                          <div className="space-y-1">
                            <label
                              htmlFor={`variant-kit-${index}`}
                              className="text-xs lowercase text-brand-cafe-muted"
                            >
                              kit (un.)
                            </label>
                            <Input
                              id={`variant-kit-${index}`}
                              type="number"
                              min={2}
                              required
                              value={variant.kitSize}
                              onChange={(event) =>
                                updateVariant(index, {
                                  kitSize: event.target.value,
                                })
                              }
                            />
                          </div>
                        )}

                        <div className="space-y-1">
                          <label
                            htmlFor={`variant-price-${index}`}
                            className="text-xs lowercase text-brand-cafe-muted"
                          >
                            preço (R$)
                          </label>
                          <Input
                            id={`variant-price-${index}`}
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            value={variant.price}
                            onChange={(event) =>
                              updateVariant(index, {
                                price: event.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor={`variant-cost-${index}`}
                            className="text-xs lowercase text-brand-cafe-muted"
                          >
                            custo (R$)
                          </label>
                          <Input
                            id={`variant-cost-${index}`}
                            type="number"
                            step="0.01"
                            min="0"
                            value={variant.unitCost}
                            onChange={(event) =>
                              updateVariant(index, {
                                unitCost: event.target.value,
                              })
                            }
                          />
                          <p className="text-[11px] text-brand-cafe-muted">
                            margem: {formatCurrencyBRL(margin)}
                          </p>
                        </div>

                        <div className="flex items-end gap-2">
                          <div className="flex-1 space-y-1">
                            <label
                              htmlFor={`variant-stock-${index}`}
                              className="text-xs lowercase text-brand-cafe-muted"
                            >
                              estoque
                            </label>
                            <Input
                              id={`variant-stock-${index}`}
                              type="number"
                              min={0}
                              max={prodVariationType === 'unique' ? 1 : undefined}
                              required
                              value={variant.currentStock}
                              onChange={(event) =>
                                updateVariant(index, {
                                  currentStock: event.target.value,
                                })
                              }
                            />
                          </div>
                          {prodVariants.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="remover variante"
                              onClick={() =>
                                setProdVariants((current) =>
                                  current.filter((_, i) => i !== index),
                                )
                              }
                            >
                              <Trash2 className="h-4 w-4 text-brand-terracota" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3 border-t border-border-subtle pt-5">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setProductFormOpen(false)}
                >
                  cancelar
                </Button>
                <Button type="submit" disabled={savingProduct}>
                  {savingProduct && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  {savingProduct
                    ? 'salvando...'
                    : editingProductId
                      ? 'salvar alterações'
                      : 'cadastrar peça'}
                </Button>
              </div>
            </form>
          )}

          <section className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6">
            {products.length === 0 ? (
              <div className="space-y-3 rounded-media border border-border-subtle bg-surface-card p-6 text-center">
                <p className="text-sm text-brand-cafe-muted">
                  nenhum produto cadastrado no MongoDB ainda.
                </p>
                {canWrite && (
                  <Button type="button" onClick={openNewProductForm}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    cadastrar primeira peça
                  </Button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-border-subtle">
                {products.map((product) => {
                  const firstVariant = product.variants[0];
                  const canInactivate = product.currentStock === 0;
                  const isBusy = busyId === product.id;

                  return (
                    <div
                      key={product.id}
                      className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium lowercase text-brand-cafe">
                            {product.typeLabel}{' '}
                            <strong>{product.name}</strong>
                          </p>
                          <Badge variant={product.isActive ? 'oliva' : 'outline'}>
                            {product.isActive ? 'ativo' : 'inativo'}
                          </Badge>
                          <Badge variant="areia">
                            {VARIATION_LABELS[product.variationType]}
                          </Badge>
                          <Badge variant="areia">
                            estoque: {product.currentStock}
                          </Badge>
                        </div>
                        <p className="text-xs text-brand-cafe-muted">
                          {product.categoryLabel} · {product.collectionLabel} ·{' '}
                          {product.isStartingPrice ? 'a partir de ' : ''}
                          {formatCurrencyBRL(product.basePrice)}
                          {firstVariant
                            ? ` · custo ref.: ${formatCurrencyBRL(firstVariant.unitCost)} · margem: ${formatCurrencyBRL(firstVariant.unitMargin)}`
                            : ''}
                        </p>
                        {canWrite && product.isActive && !canInactivate && (
                          <p className="text-xs lowercase text-brand-terracota">
                            zere o estoque para inativar esta peça.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                        {product.isActive && (
                          <Button asChild variant="ghost" size="sm">
                            <Link
                              href={`/produto/${product.slug}`}
                              target="_blank"
                            >
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                              ver
                            </Link>
                          </Button>
                        )}

                        {canWrite && (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditProductForm(product)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                              editar
                            </Button>

                            {product.isActive &&
                            confirmDeactivateProductId === product.id ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleToggleProductStatus(product)
                                  }
                                >
                                  confirmar
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setConfirmDeactivateProductId(null)
                                  }
                                >
                                  cancelar
                                </Button>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                variant={
                                  product.isActive ? 'outline' : 'secondary'
                                }
                                size="sm"
                                disabled={
                                  isBusy || (product.isActive && !canInactivate)
                                }
                                title={
                                  product.isActive && !canInactivate
                                    ? 'Zere o estoque antes de inativar o produto.'
                                    : undefined
                                }
                                onClick={() => {
                                  if (product.isActive) {
                                    setConfirmDeactivateProductId(product.id);
                                    return;
                                  }
                                  handleToggleProductStatus(product);
                                }}
                              >
                                {isBusy ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : product.isActive ? (
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                )}
                                {product.isActive ? 'inativar' : 'reativar'}
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {!isLoading && !loadError && activeTab === 'categorias' && (
        <div className="space-y-6">
          {canWrite && (
            <form
              onSubmit={handleSaveCategory}
              className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6"
            >
              <h2 className="font-display text-xl font-normal lowercase text-brand-cafe">
                {editingCategoryId ? 'editar categoria' : 'nova categoria'}
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cat-label"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    nome da categoria
                  </label>
                  <Input
                    id="cat-label"
                    required
                    placeholder="painéis"
                    value={catLabel}
                    onChange={(event) => {
                      const next = event.target.value;
                      setCatLabel(next);
                      if (!editingCategoryId) setCatSlug(slugify(next));
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="cat-slug"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    slug (URL)
                  </label>
                  <Input
                    id="cat-slug"
                    required
                    placeholder="paineis"
                    value={catSlug}
                    onChange={(event) => setCatSlug(slugify(event.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="cat-sort-order"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    ordem de exibição
                  </label>
                  <Input
                    id="cat-sort-order"
                    type="number"
                    min={0}
                    placeholder="0"
                    value={catSortOrder}
                    onChange={(event) => setCatSortOrder(event.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="cat-description"
                  className="block text-sm font-medium lowercase text-brand-cafe"
                >
                  descrição
                </label>
                <Input
                  id="cat-description"
                  required
                  placeholder="descrição breve exibida na vitrine"
                  value={catDescription}
                  onChange={(event) => setCatDescription(event.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                {editingCategoryId && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setEditingCategoryId(null);
                      setCatLabel('');
                      setCatSlug('');
                      setCatDescription('');
                      setCatSortOrder('0');
                    }}
                  >
                    cancelar
                  </Button>
                )}
                <Button type="submit" disabled={savingCategory}>
                  {savingCategory && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  {editingCategoryId ? 'salvar categoria' : 'criar categoria'}
                </Button>
              </div>
            </form>
          )}

          <div className="divide-y divide-border-subtle rounded-card border border-border-subtle bg-surface-white p-6">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-medium lowercase text-brand-cafe">
                      {cat.label}
                    </p>
                    <Badge variant={cat.isActive ? 'oliva' : 'outline'}>
                      {cat.isActive ? 'ativa' : 'inativa'}
                    </Badge>
                    <Badge variant="areia">ordem {cat.sortOrder}</Badge>
                  </div>
                  <p className="text-xs text-brand-cafe-muted">
                    {cat.slug} · {cat.description}
                  </p>
                </div>

                {canWrite && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingCategoryId(cat.id);
                        setCatLabel(cat.label);
                        setCatSlug(cat.slug);
                        setCatDescription(cat.description);
                        setCatSortOrder(String(cat.sortOrder));
                      }}
                    >
                      editar
                    </Button>
                    {cat.isActive && confirmDeactivateCatId === cat.id ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyId === cat.id}
                          onClick={() => handleToggleCategoryStatus(cat)}
                        >
                          confirmar
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeactivateCatId(null)}
                        >
                          cancelar
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant={cat.isActive ? 'outline' : 'secondary'}
                        size="sm"
                        disabled={busyId === cat.id}
                        onClick={() => {
                          if (cat.isActive) {
                            setConfirmDeactivateCatId(cat.id);
                            return;
                          }
                          handleToggleCategoryStatus(cat);
                        }}
                      >
                        {cat.isActive ? 'inativar' : 'reativar'}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!isLoading && !loadError && activeTab === 'colecoes' && (
        <div className="space-y-6">
          {canWrite && (
            <form
              onSubmit={handleSaveCollection}
              className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6"
            >
              <h2 className="font-display text-xl font-normal lowercase text-brand-cafe">
                {editingCollectionId ? 'editar coleção' : 'nova coleção'}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="col-label"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    nome da coleção
                  </label>
                  <Input
                    id="col-label"
                    required
                    placeholder="sol de verão"
                    value={colLabel}
                    onChange={(event) => {
                      const next = event.target.value;
                      setColLabel(next);
                      if (!editingCollectionId) setColSlug(slugify(next));
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="col-slug"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    slug (URL)
                  </label>
                  <Input
                    id="col-slug"
                    required
                    placeholder="sol-de-verao"
                    value={colSlug}
                    onChange={(event) => setColSlug(slugify(event.target.value))}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="col-description"
                  className="block text-sm font-medium lowercase text-brand-cafe"
                >
                  descrição editorial
                </label>
                <Input
                  id="col-description"
                  required
                  placeholder="descrição editorial da coleção"
                  value={colDescription}
                  onChange={(event) => setColDescription(event.target.value)}
                />
              </div>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm lowercase text-brand-cafe">
                <input
                  type="checkbox"
                  checked={colFeatured}
                  onChange={(event) => setColFeatured(event.target.checked)}
                  className="accent-brand-terracota"
                />
                destacar na vitrine principal
              </label>
              <div className="flex justify-end gap-2">
                {editingCollectionId && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setEditingCollectionId(null);
                      setColLabel('');
                      setColSlug('');
                      setColDescription('');
                      setColFeatured(false);
                    }}
                  >
                    cancelar
                  </Button>
                )}
                <Button type="submit" disabled={savingCollection}>
                  {savingCollection && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  {editingCollectionId ? 'salvar coleção' : 'criar coleção'}
                </Button>
              </div>
            </form>
          )}

          <div className="divide-y divide-border-subtle rounded-card border border-border-subtle bg-surface-white p-6">
            {collections.map((col) => (
              <div
                key={col.id}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-medium lowercase text-brand-cafe">
                      {col.label}
                    </p>
                    <Badge variant={col.isActive ? 'oliva' : 'outline'}>
                      {col.isActive ? 'ativa' : 'inativa'}
                    </Badge>
                    {col.isFeatured && (
                      <Badge variant="terracota">destaque</Badge>
                    )}
                  </div>
                  <p className="text-xs text-brand-cafe-muted">
                    {col.slug} · {col.description}
                  </p>
                </div>

                {canWrite && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingCollectionId(col.id);
                        setColLabel(col.label);
                        setColSlug(col.slug);
                        setColDescription(col.description);
                        setColFeatured(col.isFeatured);
                      }}
                    >
                      editar
                    </Button>
                    {col.isActive && confirmDeactivateColId === col.id ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyId === col.id}
                          onClick={() => handleToggleCollectionStatus(col)}
                        >
                          confirmar
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeactivateColId(null)}
                        >
                          cancelar
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant={col.isActive ? 'outline' : 'secondary'}
                        size="sm"
                        disabled={busyId === col.id}
                        onClick={() => {
                          if (col.isActive) {
                            setConfirmDeactivateColId(col.id);
                            return;
                          }
                          handleToggleCollectionStatus(col);
                        }}
                      >
                        {col.isActive ? 'inativar' : 'reativar'}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
