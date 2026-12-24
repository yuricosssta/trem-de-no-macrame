import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { IPaymentGateway } from 'src/common/interfaces/payment-gateway.interface';
import { IMailProvider } from 'src/infrastructure/mail/mail-provider.interface';
import {
  IAuthUser,
  IUserRecord,
  IUsersRepository,
} from 'src/modules/auth/interfaces/auth.interface';
import {
  IInventoryProductSnapshot,
  IInventoryRepository,
} from 'src/modules/inventory/interfaces/inventory.interface';
import { InventoryService } from 'src/modules/inventory/inventory.service';
import {
  IAdminOrder,
  IOrdersRepository,
} from 'src/modules/orders/interfaces/order.interface';
import { OrdersService } from 'src/modules/orders/orders.service';

const CUSTOMER: IAuthUser = {
  id: 'cust-1',
  name: 'Ana Cliente',
  email: 'ana@exemplo.com',
  role: 'CUSTOMER',
  permissions: ['profile:self'],
  isActive: true,
  isEnvAdmin: false,
  hasPassword: true,
};

const SALES_ADMIN: IAuthUser = {
  id: 'admin-1',
  name: 'Equipe Vendas',
  email: 'vendas@tremdeno.com.br',
  role: 'SALES',
  permissions: ['orders:read', 'orders:write'],
  isActive: true,
  isEnvAdmin: false,
  hasPassword: false,
};

const PRODUCT: IInventoryProductSnapshot = {
  id: '507f1f77bcf86cd799439011',
  slug: 'cachepo-cascata',
  typeLabel: 'cachepô',
  name: 'cascata',
  categoryLabel: 'decoração',
  variationType: 'simple_color',
  isActive: true,
  currentStock: 5,
  variants: [
    {
      sku: 'CASCATA-CRU',
      colorKey: 'cru',
      colorLabel: 'cru',
      price: 115,
      unitCost: 42.5,
      currentStock: 5,
      reservedStock: 0,
      isAvailable: true,
    },
  ],
};

const CUSTOMER_RECORD_COMPLETE: IUserRecord = {
  id: 'cust-1',
  name: 'Ana Cliente',
  email: 'ana@exemplo.com',
  role: 'CUSTOMER',
  isActive: true,
  tokenVersion: 0,
  preferredFulfillment: 'pickup_lafaiete',
  phone: '31999998888',
  cpf: '52998224725',
  address: {
    zipCode: '36400000',
    street: 'Rua das Flores',
    number: '123',
    complement: 'Apto 2',
    neighborhood: 'Centro',
    city: 'Conselheiro Lafaiete',
    state: 'MG',
  },
  createdAt: new Date('2026-12-22T18:00:00.000Z'),
  updatedAt: new Date('2026-12-22T18:00:00.000Z'),
};

function createHarness() {
  const ordersRepo: jest.Mocked<IOrdersRepository> = {
    createOrder: jest.fn().mockImplementation(async (input) => ({
      id: 'ord-db-1',
      ...input,
      isActive: true,
      reservedUntil: input.reservedUntil?.toISOString(),
      paidAt: input.paidAt?.toISOString(),
      createdAt: '2026-12-22T18:00:00.000Z',
      updatedAt: '2026-12-22T18:00:00.000Z',
    })),
    findPublicById: jest.fn(),
    findAdminById: jest.fn(),
    findByCustomerId: jest.fn().mockResolvedValue([]),
    findAllAdmin: jest.fn().mockResolvedValue([]),
    findExpiredReservations: jest.fn().mockResolvedValue([]),
    updateOrder: jest.fn(),
  };

  const inventoryRepo: jest.Mocked<IInventoryRepository> = {
    listAllProductsForInventory: jest.fn().mockResolvedValue([PRODUCT]),
    findProductForInventory: jest.fn().mockResolvedValue(PRODUCT),
    applyStockChange: jest.fn().mockImplementation(async (input) => ({
      id: 'mov-1',
      ...input.movement,
      createdAt: '2026-12-22T18:00:00.000Z',
    })),
    findMovements: jest.fn().mockResolvedValue([]),
  };

  const usersRepo: jest.Mocked<IUsersRepository> = {
    findRecordById: jest.fn().mockResolvedValue(CUSTOMER_RECORD_COMPLETE),
    findByEmail: jest.fn(),
    findByGoogleId: jest.fn(),
    findByPasswordResetTokenHash: jest.fn(),
    findAllInternal: jest.fn(),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    softDeactivate: jest.fn(),
    reactivate: jest.fn(),
  };

  const eventEmitter = {
    emit: jest.fn(),
  } as unknown as EventEmitter2;

  const inventoryService = new InventoryService(inventoryRepo, eventEmitter);

  const paymentGateway: jest.Mocked<IPaymentGateway> = {
    providerName: 'pix_manual',
    createCharge: jest.fn().mockResolvedValue({
      provider: 'pix_manual',
      status: 'awaiting_manual_confirmation',
      referenceId: 'MANUAL-TN-TEST',
      instructions: 'Envie o comprovante Pix.',
    }),
    confirmManualPayment: jest.fn().mockResolvedValue(true),
  };

  const mailProvider: jest.Mocked<IMailProvider> = {
    mode: 'noop',
    send: jest.fn().mockResolvedValue({ id: 'm1', provider: 'noop' }),
  };

  const configService = {
    get: jest.fn((key: string) =>
      key === 'ORDER_RESERVATION_HOURS' ? 24 : undefined,
    ),
  } as unknown as ConfigService;

  const service = new OrdersService(
    ordersRepo,
    inventoryRepo,
    usersRepo,
    inventoryService,
    paymentGateway,
    mailProvider,
    configService,
    eventEmitter,
  );

  return {
    service,
    ordersRepo,
    inventoryRepo,
    usersRepo,
    paymentGateway,
    eventEmitter,
  };
}

describe('OrdersService', () => {
  it('cria reserva na vitrine com preço autoritativo do banco, reserva estoque e não expõe unitCost', async () => {
    const { service, inventoryRepo, eventEmitter } = createHarness();

    const order = await service.createStorefrontOrder(
      {
        fulfillmentMethod: 'pickup_lafaiete',
        items: [
          { productId: PRODUCT.id, variantSku: 'CASCATA-CRU', quantity: 2 },
        ],
      },
      CUSTOMER,
    );

    expect(order.status).toBe('awaiting_payment');
    expect(order.totalAmount).toBe(230);
    expect(order.customerPhone).toBe('31999998888');
    expect('estimatedCost' in order).toBe(false);
    expect('customerCpf' in order).toBe(false);
    expect('unitCost' in order.items[0]).toBe(false);
    expect(inventoryRepo.applyStockChange).toHaveBeenCalledWith(
      expect.objectContaining({
        newCurrentStock: 3,
        newReservedStock: 2,
      }),
    );
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'order.created',
      expect.objectContaining({ orderCode: order.code }),
    );
  });

  it('retorna 422 INCOMPLETE_PROFILE quando faltam dados para retirada ou envio', async () => {
    const { service, usersRepo, ordersRepo } = createHarness();

    usersRepo.findRecordById.mockResolvedValueOnce({
      ...CUSTOMER_RECORD_COMPLETE,
      phone: null,
      cpf: null,
      address: null,
    });
    await expect(
      service.createStorefrontOrder(
        {
          fulfillmentMethod: 'pickup_lafaiete',
          items: [
            { productId: PRODUCT.id, variantSku: 'CASCATA-CRU', quantity: 1 },
          ],
        },
        CUSTOMER,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);

    // Retirada funciona apenas com nome + WhatsApp
    usersRepo.findRecordById.mockResolvedValueOnce({
      ...CUSTOMER_RECORD_COMPLETE,
      cpf: null,
      address: null,
    });
    const pickupOrder = await service.createStorefrontOrder(
      {
        fulfillmentMethod: 'pickup_congonhas',
        items: [
          { productId: PRODUCT.id, variantSku: 'CASCATA-CRU', quantity: 1 },
        ],
      },
      CUSTOMER,
    );
    expect(pickupOrder.status).toBe('awaiting_payment');

    // Envio exige CPF + endereço
    usersRepo.findRecordById.mockResolvedValueOnce({
      ...CUSTOMER_RECORD_COMPLETE,
      cpf: null,
      address: null,
    });
    await expect(
      service.createStorefrontOrder(
        {
          fulfillmentMethod: 'shipping',
          items: [
            { productId: PRODUCT.id, variantSku: 'CASCATA-CRU', quantity: 1 },
          ],
        },
        CUSTOMER,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);

    // Envio completo copia CPF e endereço para persistência criptografada (sem vazar CPF no IOrder público)
    usersRepo.findRecordById.mockResolvedValueOnce(CUSTOMER_RECORD_COMPLETE);
    const shippingOrder = await service.createStorefrontOrder(
      {
        fulfillmentMethod: 'shipping',
        items: [
          { productId: PRODUCT.id, variantSku: 'CASCATA-CRU', quantity: 1 },
        ],
      },
      CUSTOMER,
    );
    expect(shippingOrder.shippingAddress?.city).toBe('Conselheiro Lafaiete');
    expect('customerCpf' in shippingOrder).toBe(false);
    expect(ordersRepo.createOrder).toHaveBeenLastCalledWith(
      expect.objectContaining({
        customerCpf: '52998224725',
        shippingAddress: CUSTOMER_RECORD_COMPLETE.address,
      }),
    );
  });

  it('registra venda manual paga com desconto e emite order.paid; rejeita desconto >= subtotal', async () => {
    const { service, eventEmitter } = createHarness();

    await expect(
      service.createManualSale(
        {
          customerName: 'Cliente Feira',
          fulfillmentMethod: 'pickup_lafaiete',
          discountAmount: 115,
          markAsPaid: true,
          items: [
            { productId: PRODUCT.id, variantSku: 'CASCATA-CRU', quantity: 1 },
          ],
        },
        SALES_ADMIN,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    const paid = await service.createManualSale(
      {
        customerName: 'Cliente Feira',
        fulfillmentMethod: 'pickup_lafaiete',
        discountAmount: 15,
        markAsPaid: true,
        items: [
          { productId: PRODUCT.id, variantSku: 'CASCATA-CRU', quantity: 1 },
        ],
      },
      SALES_ADMIN,
    );

    expect(paid.status).toBe('paid');
    expect(paid.totalAmount).toBe(100);
    expect(paid.estimatedCost).toBe(42.5);
    expect(paid.estimatedMargin).toBe(57.5);
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'order.paid',
      expect.objectContaining({ totalAmount: 100, channel: 'manual_admin' }),
    );
  });

  it('confirma Pix pendente e bloqueia confirmação duplicada', async () => {
    const { service, ordersRepo, eventEmitter } = createHarness();
    const pendingOrder: IAdminOrder = {
      id: 'ord-1',
      code: 'TN-20261222-ABCD',
      customerId: CUSTOMER.id,
      customerName: CUSTOMER.name,
      customerEmail: CUSTOMER.email,
      channel: 'storefront',
      status: 'awaiting_payment',
      fulfillmentMethod: 'pickup_lafaiete',
      paymentMethod: 'pix_manual',
      items: [
        {
          productId: PRODUCT.id,
          productSlug: PRODUCT.slug,
          variantSku: 'CASCATA-CRU',
          name: 'cachepô cascata',
          colorLabel: 'cru',
          quantity: 1,
          unitPrice: 115,
          unitCost: 42.5,
          lineTotal: 115,
        },
      ],
      subtotalAmount: 115,
      discountAmount: 0,
      totalAmount: 115,
      estimatedCost: 42.5,
      estimatedMargin: 72.5,
      isActive: true,
      createdAt: '2026-12-22T18:00:00.000Z',
      updatedAt: '2026-12-22T18:00:00.000Z',
    };

    ordersRepo.findAdminById.mockResolvedValueOnce(pendingOrder);
    ordersRepo.updateOrder.mockResolvedValueOnce({
      ...pendingOrder,
      status: 'paid',
      paidAt: '2026-12-22T19:00:00.000Z',
    });

    const confirmed = await service.confirmPayment('ord-1');
    expect(confirmed.status).toBe('paid');
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'order.paid',
      expect.objectContaining({ orderId: 'TN-20261222-ABCD' }),
    );

    ordersRepo.findAdminById.mockResolvedValueOnce({
      ...pendingOrder,
      status: 'paid',
    });
    await expect(service.confirmPayment('ord-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('valida ownership ao cancelar reserva e expira reservas vencidas emitindo order.cancelled', async () => {
    const { service, ordersRepo, eventEmitter } = createHarness();
    const baseOrder: IAdminOrder = {
      id: 'ord-2',
      code: 'TN-20261221-ZZZZ',
      customerId: 'other-customer',
      customerName: 'Outra Pessoa',
      channel: 'storefront',
      status: 'awaiting_payment',
      fulfillmentMethod: 'shipping',
      paymentMethod: 'pix_manual',
      items: [
        {
          productId: PRODUCT.id,
          productSlug: PRODUCT.slug,
          variantSku: 'CASCATA-CRU',
          name: 'cachepô cascata',
          colorLabel: 'cru',
          quantity: 1,
          unitPrice: 115,
          unitCost: 42.5,
          lineTotal: 115,
        },
      ],
      subtotalAmount: 115,
      discountAmount: 0,
      totalAmount: 115,
      estimatedCost: 42.5,
      estimatedMargin: 72.5,
      isActive: true,
      createdAt: '2026-12-21T10:00:00.000Z',
      updatedAt: '2026-12-21T10:00:00.000Z',
    };

    ordersRepo.findAdminById.mockResolvedValueOnce(baseOrder);
    await expect(
      service.cancelMyOrder('ord-2', 'Desisti', CUSTOMER),
    ).rejects.toBeInstanceOf(ForbiddenException);

    ordersRepo.findExpiredReservations.mockResolvedValueOnce([baseOrder]);
    ordersRepo.updateOrder.mockResolvedValueOnce({
      ...baseOrder,
      status: 'cancelled',
      cancelledAt: '2026-12-22T19:00:00.000Z',
      cancelReason: 'Reserva expirada por falta de confirmação de pagamento.',
    });

    const expired = await service.expireOverdueReservations();
    expect(expired.expiredCount).toBe(1);
    expect(expired.codes).toEqual(['TN-20261221-ZZZZ']);
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'order.cancelled',
      expect.objectContaining({ orderId: 'TN-20261221-ZZZZ' }),
    );
  });
});
