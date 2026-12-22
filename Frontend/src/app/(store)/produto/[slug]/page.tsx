import { notFound } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { ProductDetail } from '@/components/store/product-detail';
import { productDetailQueryOptions } from '@/features/catalog/queries/catalog.queries';
import { fetchProductBySlugServer } from '@/lib/bff/backend-client';
import { getQueryClient } from '@/lib/query/get-query-client';

export const dynamic = 'force-dynamic';

interface ProdutoPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ProdutoPage({ params }: ProdutoPageProps) {
  const { slug } = await params;
  const product = await fetchProductBySlugServer(slug);
  if (!product) {
    notFound();
  }

  const queryClient = getQueryClient();
  queryClient.setQueryData(productDetailQueryOptions(slug).queryKey, product);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ProductDetail slug={slug} />
    </HydrationBoundary>
  );
}
