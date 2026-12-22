import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';
import { RequirePermissions } from 'src/modules/auth/decorators/permissions.decorator';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from 'src/modules/auth/guards/permissions.guard';
import { CatalogService } from 'src/modules/catalog/catalog.service';
import {
  CreateCategoryDto,
  createCategorySchema,
  CreateCollectionDto,
  createCollectionSchema,
  CreateProductDto,
  createProductSchema,
  entityIdParamSchema,
  ToggleStatusDto,
  toggleStatusSchema,
  UpdateCategoryDto,
  updateCategorySchema,
  UpdateCollectionDto,
  updateCollectionSchema,
  UpdateProductDto,
  updateProductSchema,
  UploadMediaDto,
  uploadMediaSchema,
} from 'src/modules/catalog/dto/catalog-admin.dto';
import {
  IAdminCatalogProduct,
  IAdminTaxonomyResponse,
  ICatalogCategory,
  ICatalogCollection,
} from 'src/modules/catalog/interfaces/catalog.interface';
import { IUploadObjectResult } from 'src/infrastructure/storage/storage-provider.interface';

@Controller('api/v1/admin/catalog')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminCatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('products')
  @RequirePermissions('catalog:read')
  async listProducts(): Promise<{ items: IAdminCatalogProduct[] }> {
    const items = await this.catalogService.listAdminProducts();
    return { items };
  }

  @Get('taxonomy')
  @RequirePermissions('catalog:read')
  async getTaxonomy(): Promise<IAdminTaxonomyResponse> {
    return this.catalogService.listAdminTaxonomy();
  }

  @Post('products')
  @RequirePermissions('catalog:write')
  async createProduct(
    @Body(new ZodValidationPipe(createProductSchema)) body: CreateProductDto,
  ): Promise<{ product: IAdminCatalogProduct }> {
    const product = await this.catalogService.createProduct(body);
    return { product };
  }

  @Patch('products/:id')
  @RequirePermissions('catalog:write')
  async updateProduct(
    @Param('id', new ZodValidationPipe(entityIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updateProductSchema)) body: UpdateProductDto,
  ): Promise<{ product: IAdminCatalogProduct }> {
    const product = await this.catalogService.updateProduct(id, body);
    return { product };
  }

  @Patch('products/:id/status')
  @RequirePermissions('catalog:write')
  async setProductStatus(
    @Param('id', new ZodValidationPipe(entityIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(toggleStatusSchema)) body: ToggleStatusDto,
  ): Promise<{ product: IAdminCatalogProduct }> {
    const product = await this.catalogService.setProductStatus(
      id,
      body.isActive,
    );
    return { product };
  }

  @Post('categories')
  @RequirePermissions('catalog:write')
  async createCategory(
    @Body(new ZodValidationPipe(createCategorySchema)) body: CreateCategoryDto,
  ): Promise<{ category: ICatalogCategory }> {
    const category = await this.catalogService.createCategory(body);
    return { category };
  }

  @Patch('categories/:id')
  @RequirePermissions('catalog:write')
  async updateCategory(
    @Param('id', new ZodValidationPipe(entityIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updateCategorySchema)) body: UpdateCategoryDto,
  ): Promise<{ category: ICatalogCategory }> {
    const category = await this.catalogService.updateCategory(id, body);
    return { category };
  }

  @Patch('categories/:id/status')
  @RequirePermissions('catalog:write')
  async setCategoryStatus(
    @Param('id', new ZodValidationPipe(entityIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(toggleStatusSchema)) body: ToggleStatusDto,
  ): Promise<{ category: ICatalogCategory }> {
    const category = await this.catalogService.setCategoryStatus(
      id,
      body.isActive,
    );
    return { category };
  }

  @Post('collections')
  @RequirePermissions('catalog:write')
  async createCollection(
    @Body(new ZodValidationPipe(createCollectionSchema))
    body: CreateCollectionDto,
  ): Promise<{ collection: ICatalogCollection }> {
    const collection = await this.catalogService.createCollection(body);
    return { collection };
  }

  @Patch('collections/:id')
  @RequirePermissions('catalog:write')
  async updateCollection(
    @Param('id', new ZodValidationPipe(entityIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updateCollectionSchema))
    body: UpdateCollectionDto,
  ): Promise<{ collection: ICatalogCollection }> {
    const collection = await this.catalogService.updateCollection(id, body);
    return { collection };
  }

  @Patch('collections/:id/status')
  @RequirePermissions('catalog:write')
  async setCollectionStatus(
    @Param('id', new ZodValidationPipe(entityIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(toggleStatusSchema)) body: ToggleStatusDto,
  ): Promise<{ collection: ICatalogCollection }> {
    const collection = await this.catalogService.setCollectionStatus(
      id,
      body.isActive,
    );
    return { collection };
  }

  @Post('upload')
  @RequirePermissions('catalog:write')
  async uploadImage(
    @Body(new ZodValidationPipe(uploadMediaSchema)) body: UploadMediaDto,
  ): Promise<IUploadObjectResult> {
    return this.catalogService.uploadProductImage(body);
  }
}
