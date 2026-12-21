import { CatalogService } from 'src/modules/catalog/catalog.service';
import {
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
} from 'src/modules/catalog/catalog.seed';
import { ICatalogRepository } from 'src/modules/catalog/interfaces/catalog.interface';

describe('CatalogService', () => {
  it('retorna catálogo em destaque com preços arredondados via ICatalogRepository', async () => {
    const mockRepo: ICatalogRepository = {
      findFeatured: jest.fn().mockResolvedValue({
        items: SEED_PRODUCTS,
        source: 'seed_fallback',
      }),
      getCategories: jest.fn().mockResolvedValue(SEED_CATEGORIES),
      getCollections: jest.fn().mockResolvedValue(SEED_COLLECTIONS),
    };

    const service = new CatalogService(mockRepo);
    const result = await service.getFeatured();

    expect(result.totalItems).toBe(3);
    expect(result.minPrice).toBe(60);
    expect(result.source).toBe('seed_fallback');
    expect(result.categories).toHaveLength(3);
    expect(mockRepo.findFeatured).toHaveBeenCalledWith({});
  });
});
