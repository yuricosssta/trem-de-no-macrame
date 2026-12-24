import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { IStorageProvider } from 'src/infrastructure/storage/storage-provider.interface';
import { CatalogService } from 'src/modules/catalog/catalog.service';
import {
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
} from 'src/modules/catalog/catalog.seed';
import { ICatalogRepository } from 'src/modules/catalog/interfaces/catalog.interface';

function createMocks() {
  const mockRepo: jest.Mocked<ICatalogRepository> = {
    findFeatured: jest.fn().mockResolvedValue({
      items: SEED_PRODUCTS,
      source: 'seed_fallback',
    }),
    findBySlug: jest.fn(),
    getCategories: jest.fn().mockResolvedValue(SEED_CATEGORIES),
    getCollections: jest.fn().mockResolvedValue(SEED_COLLECTIONS),
    findAllAdminProducts: jest.fn(),
    findAdminProductById: jest.fn(),
    createProduct: jest.fn(),
    updateProduct: jest.fn(),
    softDeleteProduct: jest.fn(),
    reactivateProduct: jest.fn(),
    listCategories: jest.fn(),
    findCategoryById: jest.fn(),
    findCategoryBySlug: jest.fn(),
    createCategory: jest.fn(),
    updateCategory: jest.fn(),
    softDeleteCategory: jest.fn(),
    reactivateCategory: jest.fn(),
    listCollections: jest.fn(),
    findCollectionById: jest.fn(),
    findCollectionBySlug: jest.fn(),
    createCollection: jest.fn(),
    updateCollection: jest.fn(),
    softDeleteCollection: jest.fn(),
    reactivateCollection: jest.fn(),
    countActiveProductsByCategorySlug: jest.fn(),
    countActiveProductsByCollectionSlug: jest.fn(),
  };

  const mockStorage: jest.Mocked<IStorageProvider> = {
    mode: 'noop',
    upload: jest.fn().mockResolvedValue({
      key: 'products/test.jpg',
      url: 'https://noop-storage.local/products/test.jpg',
      provider: 'noop',
    }),
    delete: jest.fn(),
  };

  const service = new CatalogService(mockRepo, mockStorage);
  return { service, mockRepo, mockStorage };
}

describe('CatalogService', () => {
  it('retorna catálogo em destaque sem expor unitCost', async () => {
    const { service, mockRepo } = createMocks();
    const withLeakedCost = [
      {
        ...SEED_PRODUCTS[0],
        variants: [
          {
            ...SEED_PRODUCTS[0].variants[0],
            unitCost: 55.5,
          },
        ],
      },
    ];
    mockRepo.findFeatured.mockResolvedValue({
      items: withLeakedCost,
      source: 'mongodb',
    });

    const result = await service.getFeatured();

    expect(result.totalItems).toBe(1);
    expect(result.minPrice).toBe(189);
    expect('unitCost' in result.items[0].variants[0]).toBe(false);
    expect(mockRepo.findFeatured).toHaveBeenCalledWith({});
  });

  it('busca produto por slug e lança NotFoundException quando inexistente', async () => {
    const { service, mockRepo } = createMocks();
    mockRepo.findBySlug.mockResolvedValueOnce(SEED_PRODUCTS[0]);
    const found = await service.getProductBySlug('bolsa-clutch-mare');
    expect(found.slug).toBe('bolsa-clutch-mare');

    mockRepo.findBySlug.mockResolvedValueOnce(null);
    await expect(service.getProductBySlug('nao-existe')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('cria produto derivando basePrice, isStartingPrice, currentStock e swatches com Precision', async () => {
    const { service, mockRepo } = createMocks();
    mockRepo.findCategoryBySlug.mockResolvedValue(SEED_CATEGORIES[1]);
    mockRepo.findCollectionBySlug.mockResolvedValue(SEED_COLLECTIONS[0]);
    mockRepo.createProduct.mockImplementation(async (input) => ({
      id: 'prod-1',
      ...input,
      variants: input.variants.map((v) => ({
        ...v,
        unitMargin: Number((v.price - v.unitCost).toFixed(2)),
      })),
    }));

    const created = await service.createProduct({
      slug: 'kit-sol',
      categorySlug: 'mesa-posta',
      collectionSlug: 'primeiros-nos',
      typeLabel: 'porta-guardanapo',
      name: 'sol',
      subtitle: 'trama aberta',
      variationType: 'composite_matrix',
      badgeLabel: 'pronta entrega',
      illustrationKey: 'porta-guardanapo-folhagem',
      dimensions: '14 x 8 cm',
      materials: ['barbante 24 fios'],
      images: [],
      artisanNotes: ['feito à mão'],
      variants: [
        {
          sku: 'SOL-CRU-4',
          colorKey: 'cru',
          colorLabel: 'cru',
          kitSize: 4,
          price: 60.004,
          unitCost: 22.1,
          currentStock: 2,
          isAvailable: true,
        },
        {
          sku: 'SOL-CRU-6',
          colorKey: 'cru',
          colorLabel: 'cru',
          kitSize: 6,
          price: 84.996,
          unitCost: 30,
          currentStock: 3,
          isAvailable: true,
        },
      ],
    });

    expect(created.basePrice).toBe(60);
    expect(created.isStartingPrice).toBe(true);
    expect(created.currentStock).toBe(5);
    expect(created.swatches).toEqual([{ key: 'cru', label: 'cru' }]);
  });

  it('bloqueia inativação de categoria ou coleção com produtos ativos vinculados', async () => {
    const { service, mockRepo } = createMocks();
    mockRepo.findCategoryById.mockResolvedValue(SEED_CATEGORIES[0]);
    mockRepo.countActiveProductsByCategorySlug.mockResolvedValue(2);

    await expect(
      service.setCategoryStatus(SEED_CATEGORIES[0].id, false),
    ).rejects.toBeInstanceOf(ConflictException);

    mockRepo.findCollectionById.mockResolvedValue(SEED_COLLECTIONS[0]);
    mockRepo.countActiveProductsByCollectionSlug.mockResolvedValue(1);

    await expect(
      service.setCollectionStatus(SEED_COLLECTIONS[0].id, false),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('faz upload de imagem válida via IStorageProvider e rejeita arquivo acima de 5 MB', async () => {
    const { service, mockStorage } = createMocks();
    const okBuffer = Buffer.from('fake-image-bytes');

    const uploaded = await service.uploadProductImage({
      fileName: 'cachepo-frente.png',
      contentType: 'image/png',
      dataBase64: okBuffer.toString('base64'),
    });

    expect(uploaded.provider).toBe('noop');
    expect(mockStorage.upload).toHaveBeenCalledTimes(1);

    const tooBig = Buffer.alloc(5 * 1024 * 1024 + 10, 1);
    await expect(
      service.uploadProductImage({
        fileName: 'gigante.jpg',
        contentType: 'image/jpeg',
        dataBase64: tooBig.toString('base64'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
