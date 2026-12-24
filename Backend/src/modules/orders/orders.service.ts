import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  DOMAIN_EVENTS,
  IOrderCancelledEvent,
  IOrderCreatedEvent,
  IOrderEventItem,
  IOrderPaidEvent,
} from 'src/common/events/domain-events';
import {
  IPaymentGateway,
  PAYMENT_GATEWAY,
} from 'src/common/interfaces/payment-gateway.interface';
import { Precision } from 'src/common/utils/precision.util';
import {
  IMailProvider,
  MAIL_PROVIDER,
} from 'src/infrastructure/mail/mail-provider.interface';
import {
  IAuthUser,
  IUsersRepository,
  USERS_REPOSITORY,
} from 'src/modules/auth/interfaces/auth.interface';
import { evaluateProfileCompletion } from 'src/modules/auth/utils/profile-completion.util';
import {
  IInventoryRepository,
  INVENTORY_REPOSITORY,
} from 'src/modules/inventory/interfaces/inventory.interface';
import { InventoryService } from 'src/modules/inventory/inventory.service';
import {
  AdminOrdersQueryDto,
  CreateManualOrderDto,
  CreateStorefrontOrderDto,
  UpdateOrderStatusDto,
} from 'src/modules/orders/dto/order.dto';
import {
  IAdminOrder,
  IAdminOrderItem,
  IAdminOrdersResponse,
  IOrder,
  IOrdersRepository,
  ORDERS_REPOSITORY,
} from 'src/modules/orders/interfaces/order.interface';

function generateOrderCode(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = randomBytes(2).toString('hex').toUpperCase();
  return `TN-${y}${m}${d}-${suffix}`;
}

function stripPrivateOrderFields(order: IAdminOrder): IOrder {
  return {
    id: order.id,
    code: order.code,
    customerId: order.customerId,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    shippingAddress: order.shippingAddress,
    channel: order.channel,
    status: order.status,
    fulfillmentMethod: order.fulfillmentMethod,
    paymentMethod: order.paymentMethod,
    paymentReference: order.paymentReference,
    paymentInstructions: order.paymentInstructions,
    items: order.items.map((item) => ({
      productId: item.productId,
      productSlug: item.productSlug,
      variantSku: item.variantSku,
      name: item.name,
      colorLabel: item.colorLabel,
      kitSize: item.kitSize,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    subtotalAmount: order.subtotalAmount,
    discountAmount: order.discountAmount,
    totalAmount: order.totalAmount,
    notes: order.notes,
    reservedUntil: order.reservedUntil,
    paidAt: order.paidAt,
    cancelledAt: order.cancelledAt,
    cancelReason: order.cancelReason,
    isActive: order.isActive,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function toOrderEventItems(items: IAdminOrderItem[]): IOrderEventItem[] {
  return items.map((item) => ({
    productId: item.productId,
    variantSku: item.variantSku,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    unitCost: item.unitCost,
  }));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly reservationHours: number;

  constructor(
    @Inject(ORDERS_REPOSITORY)
    private readonly ordersRepository: IOrdersRepository,
    @Inject(INVENTORY_REPOSITORY)
    private readonly inventoryRepository: IInventoryRepository,
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: IUsersRepository,
    private readonly inventoryService: InventoryService,
    @Inject(PAYMENT_GATEWAY)
    private readonly paymentGateway: IPaymentGateway,
    @Inject(MAIL_PROVIDER)
    private readonly mailProvider: IMailProvider,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.reservationHours =
      this.configService.get<number>('ORDER_RESERVATION_HOURS') ?? 24;
  }

  private async resolveOrderItems(
    requested: Array<{ productId: string; variantSku: string; quantity: number }>,
  ): Promise<{
    items: IAdminOrderItem[];
    subtotalAmount: number;
    estimatedCost: number;
  }> {
    // Consolida duplicatas do mesmo SKU
    const merged = new Map<
      string,
      { productId: string; variantSku: string; quantity: number }
    >();
    for (const raw of requested) {
      const sku = raw.variantSku.trim().toUpperCase();
      const key = `${raw.productId}::${sku}`;
      const existing = merged.get(key);
      if (existing) {
        existing.quantity = Math.trunc(
          Precision.add(existing.quantity, raw.quantity),
        );
      } else {
        merged.set(key, {
          productId: raw.productId,
          variantSku: sku,
          quantity: Math.trunc(raw.quantity),
        });
      }
    }

    const resolvedItems: IAdminOrderItem[] = [];
    let subtotalAmount = 0;
    let estimatedCost = 0;

    for (const entry of merged.values()) {
      const product = await this.inventoryRepository.findProductForInventory(
        entry.productId,
      );
      if (!product || !product.isActive) {
        throw new NotFoundException(
          `Produto "${entry.productId}" não está disponível.`,
        );
      }

      const variant = product.variants.find((v) => v.sku === entry.variantSku);
      if (!variant) {
        throw new NotFoundException(
          `Variante SKU "${entry.variantSku}" não encontrada.`,
        );
      }

      if (variant.currentStock < entry.quantity) {
        throw new ConflictException(
          `Estoque insuficiente para ${product.typeLabel} ${product.name} (${variant.colorLabel}). Disponível: ${variant.currentStock}.`,
        );
      }

      const unitPrice = Precision.round(variant.price);
      const unitCost = Precision.round(variant.unitCost ?? 0);
      const lineTotal = Precision.multiply(unitPrice, entry.quantity);

      subtotalAmount = Precision.add(subtotalAmount, lineTotal);
      estimatedCost = Precision.add(
        estimatedCost,
        Precision.multiply(unitCost, entry.quantity),
      );

      resolvedItems.push({
        productId: product.id,
        productSlug: product.slug,
        variantSku: variant.sku,
        name: `${product.typeLabel} ${product.name}`.trim(),
        colorLabel: variant.colorLabel,
        kitSize: variant.kitSize,
        quantity: entry.quantity,
        unitPrice,
        unitCost,
        lineTotal,
      });
    }

    return {
      items: resolvedItems,
      subtotalAmount: Precision.round(subtotalAmount),
      estimatedCost: Precision.round(estimatedCost),
    };
  }

  async createStorefrontOrder(
    dto: CreateStorefrontOrderDto,
    user: IAuthUser,
  ): Promise<IOrder> {
    const profile = await this.usersRepository.findRecordById(user.id);
    if (!profile) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    const completion = evaluateProfileCompletion(profile);
    const missingFields =
      dto.fulfillmentMethod === 'shipping'
        ? completion.missingForShipping
        : completion.missingForPickup;

    if (missingFields.length > 0) {
      throw new UnprocessableEntityException({
        code: 'INCOMPLETE_PROFILE',
        message: 'Complete seus dados cadastrais antes de reservar suas peças.',
        missingFields,
      });
    }

    const { items, subtotalAmount, estimatedCost } =
      await this.resolveOrderItems(dto.items);

    const code = generateOrderCode();
    const totalAmount = subtotalAmount;
    const estimatedMargin = Precision.subtract(totalAmount, estimatedCost);
    const reservedUntil = new Date(
      Date.now() + this.reservationHours * 60 * 60 * 1000,
    );

    // Reserva o estoque antes de confirmar o pedido no banco
    await this.inventoryService.reserveStockForOrder(
      code,
      items.map((item) => ({
        productId: item.productId,
        variantSku: item.variantSku,
        quantity: item.quantity,
      })),
    );

    const charge = await this.paymentGateway.createCharge({
      orderId: code,
      amount: totalAmount,
      customerEmail: profile.email,
      description: `Reserva trem de nó ${code}`,
    });

    const isShipping = dto.fulfillmentMethod === 'shipping';
    const created = await this.ordersRepository.createOrder({
      code,
      customerId: profile.id,
      customerName: profile.name,
      customerEmail: profile.email,
      customerPhone: profile.phone ?? undefined,
      customerCpf: isShipping ? (profile.cpf ?? undefined) : undefined,
      shippingAddress: isShipping ? (profile.address ?? undefined) : undefined,
      channel: 'storefront',
      status: 'awaiting_payment',
      fulfillmentMethod: dto.fulfillmentMethod,
      paymentMethod: 'pix_manual',
      paymentReference: charge.referenceId,
      paymentInstructions: charge.instructions,
      items,
      subtotalAmount,
      discountAmount: 0,
      totalAmount,
      estimatedCost,
      estimatedMargin,
      notes: dto.notes,
      reservedUntil,
    });

    const createdEvent: IOrderCreatedEvent = {
      orderId: created.id,
      orderCode: created.code,
      channel: created.channel,
      totalAmount: created.totalAmount,
      items: toOrderEventItems(created.items),
      reservedUntil: created.reservedUntil,
      createdAt: created.createdAt,
    };
    this.eventEmitter.emit(DOMAIN_EVENTS.ORDER_CREATED, createdEvent);

    return stripPrivateOrderFields(created);
  }

  async listMyOrders(userId: string): Promise<IOrder[]> {
    return this.ordersRepository.findByCustomerId(userId);
  }

  async cancelMyOrder(
    orderId: string,
    reason: string,
    user: IAuthUser,
  ): Promise<IOrder> {
    const order = await this.ordersRepository.findAdminById(orderId);
    if (!order || !order.isActive) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (order.customerId !== user.id) {
      throw new ForbiddenException(
        'Você só pode cancelar suas próprias reservas.',
      );
    }

    if (order.status !== 'awaiting_payment') {
      throw new ConflictException(
        'Apenas reservas aguardando pagamento podem ser canceladas pela área do cliente.',
      );
    }

    const updated = await this.ordersRepository.updateOrder(order.id, {
      status: 'cancelled',
      cancelledAt: new Date(),
      cancelReason: reason,
    });

    const cancelEvent: IOrderCancelledEvent = {
      orderId: order.code,
      reason,
      items: order.items.map((item) => ({
        productId: item.productId,
        variantSku: item.variantSku,
        quantity: item.quantity,
      })),
      cancelledAt: updated.cancelledAt ?? new Date().toISOString(),
    };
    this.eventEmitter.emit(DOMAIN_EVENTS.ORDER_CANCELLED, cancelEvent);

    return stripPrivateOrderFields(updated);
  }

  async listAdminOrders(
    query: AdminOrdersQueryDto,
  ): Promise<IAdminOrdersResponse> {
    const items = await this.ordersRepository.findAllAdmin(query);
    const nowMs = Date.now();

    let awaitingPaymentCount = 0;
    let overdueReservationsCount = 0;
    let paidOrdersCount = 0;
    let confirmedRevenue = 0;
    let estimatedMargin = 0;

    for (const order of items) {
      if (order.status === 'awaiting_payment') {
        awaitingPaymentCount += 1;
        if (
          order.reservedUntil &&
          new Date(order.reservedUntil).getTime() < nowMs
        ) {
          overdueReservationsCount += 1;
        }
      } else if (order.status !== 'cancelled') {
        paidOrdersCount += 1;
        confirmedRevenue = Precision.add(confirmedRevenue, order.totalAmount);
        estimatedMargin = Precision.add(estimatedMargin, order.estimatedMargin);
      }
    }

    return {
      items,
      summary: {
        totalOrders: items.length,
        awaitingPaymentCount,
        overdueReservationsCount,
        paidOrdersCount,
        confirmedRevenue: Precision.round(confirmedRevenue),
        estimatedMargin: Precision.round(estimatedMargin),
      },
    };
  }

  async createManualSale(
    dto: CreateManualOrderDto,
    actor: IAuthUser,
  ): Promise<IAdminOrder> {
    const { items, subtotalAmount, estimatedCost } =
      await this.resolveOrderItems(dto.items);

    const discountAmount = Precision.round(dto.discountAmount ?? 0);
    if (discountAmount >= subtotalAmount) {
      throw new BadRequestException(
        'O desconto deve ser menor que o subtotal do pedido.',
      );
    }

    const totalAmount = Precision.subtract(subtotalAmount, discountAmount);
    const estimatedMargin = Precision.subtract(totalAmount, estimatedCost);
    const code = generateOrderCode();
    const now = new Date();

    if (!dto.markAsPaid) {
      await this.inventoryService.reserveStockForOrder(
        code,
        items.map((item) => ({
          productId: item.productId,
          variantSku: item.variantSku,
          quantity: item.quantity,
        })),
      );
    }

    const charge = await this.paymentGateway.createCharge({
      orderId: code,
      amount: totalAmount,
      customerEmail: dto.customerEmail || undefined,
      description: `Venda manual trem de nó ${code}`,
    });

    if (dto.markAsPaid) {
      await this.paymentGateway.confirmManualPayment(code);
    }

    const reservedUntil = dto.markAsPaid
      ? undefined
      : new Date(now.getTime() + this.reservationHours * 60 * 60 * 1000);

    const created = await this.ordersRepository.createOrder({
      code,
      customerName: dto.customerName,
      customerEmail: dto.customerEmail || undefined,
      customerPhone: dto.customerPhone || undefined,
      channel: 'manual_admin',
      status: dto.markAsPaid ? 'paid' : 'awaiting_payment',
      fulfillmentMethod: dto.fulfillmentMethod,
      paymentMethod: 'pix_manual',
      paymentReference: charge.referenceId,
      paymentInstructions: charge.instructions,
      items,
      subtotalAmount,
      discountAmount,
      totalAmount,
      estimatedCost,
      estimatedMargin,
      notes: dto.notes,
      reservedUntil,
      paidAt: dto.markAsPaid ? now : undefined,
      createdById: actor.id,
      createdByName: actor.name,
    });

    if (dto.markAsPaid) {
      const paidEvent: IOrderPaidEvent = {
        orderId: created.code,
        channel: 'manual_admin',
        paymentMethod: 'pix_manual',
        totalAmount: created.totalAmount,
        items: toOrderEventItems(created.items),
        paidAt: created.paidAt ?? now.toISOString(),
      };
      this.eventEmitter.emit(DOMAIN_EVENTS.ORDER_PAID, paidEvent);
    } else {
      const createdEvent: IOrderCreatedEvent = {
        orderId: created.id,
        orderCode: created.code,
        channel: 'manual_admin',
        totalAmount: created.totalAmount,
        items: toOrderEventItems(created.items),
        reservedUntil: created.reservedUntil,
        createdAt: created.createdAt,
      };
      this.eventEmitter.emit(DOMAIN_EVENTS.ORDER_CREATED, createdEvent);
    }

    return created;
  }

  async confirmPayment(orderId: string): Promise<IAdminOrder> {
    const order = await this.ordersRepository.findAdminById(orderId);
    if (!order || !order.isActive) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (order.status !== 'awaiting_payment') {
      throw new ConflictException(
        'Apenas pedidos aguardando pagamento podem ter o Pix confirmado.',
      );
    }

    await this.paymentGateway.confirmManualPayment(order.code);
    const paidAt = new Date();
    const updated = await this.ordersRepository.updateOrder(order.id, {
      status: 'paid',
      paidAt,
    });

    const paidEvent: IOrderPaidEvent = {
      orderId: updated.code,
      channel: updated.channel,
      paymentMethod: updated.paymentMethod,
      totalAmount: updated.totalAmount,
      items: toOrderEventItems(updated.items),
      paidAt: paidAt.toISOString(),
    };
    this.eventEmitter.emit(DOMAIN_EVENTS.ORDER_PAID, paidEvent);

    if (updated.customerEmail) {
      try {
        await this.mailProvider.send({
          to: updated.customerEmail,
          subject: `trem de nó — pagamento confirmado (${updated.code})`,
          html: `
            <div style="font-family: sans-serif; color: #523626; line-height: 1.6;">
              <h2 style="color: #A85434; font-weight: 500;">pagamento confirmado!</h2>
              <p>Olá, ${escapeHtml(updated.customerName)}!</p>
              <p>Recebemos a confirmação do pagamento do seu pedido <strong>${escapeHtml(updated.code)}</strong> no valor de <strong>R$ ${updated.totalAmount.toFixed(2)}</strong>.</p>
              <p>Em breve nossa equipe entrará em contato para combinar a retirada ou envio das suas peças feitas à mão.</p>
            </div>
          `,
        });
      } catch (error) {
        this.logger.warn(
          `Não foi possível enviar confirmação de e-mail para ${updated.customerEmail}: ${(error as Error).message}`,
        );
      }
    }

    return updated;
  }

  async updateStatus(
    orderId: string,
    dto: UpdateOrderStatusDto,
  ): Promise<IAdminOrder> {
    const order = await this.ordersRepository.findAdminById(orderId);
    if (!order || !order.isActive) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (order.status === 'awaiting_payment' || order.status === 'cancelled') {
      throw new ConflictException(
        'Confirme o pagamento antes de avançar a etapa deste pedido.',
      );
    }

    return this.ordersRepository.updateOrder(order.id, {
      status: dto.status,
    });
  }

  async cancelAdminOrder(
    orderId: string,
    reason: string,
  ): Promise<IAdminOrder> {
    const order = await this.ordersRepository.findAdminById(orderId);
    if (!order || !order.isActive) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (order.status !== 'awaiting_payment') {
      throw new ConflictException(
        'Apenas reservas aguardando pagamento podem ser canceladas automaticamente.',
      );
    }

    const updated = await this.ordersRepository.updateOrder(order.id, {
      status: 'cancelled',
      cancelledAt: new Date(),
      cancelReason: reason,
    });

    const cancelEvent: IOrderCancelledEvent = {
      orderId: order.code,
      reason,
      items: order.items.map((item) => ({
        productId: item.productId,
        variantSku: item.variantSku,
        quantity: item.quantity,
      })),
      cancelledAt: updated.cancelledAt ?? new Date().toISOString(),
    };
    this.eventEmitter.emit(DOMAIN_EVENTS.ORDER_CANCELLED, cancelEvent);

    return updated;
  }

  async expireOverdueReservations(): Promise<{
    expiredCount: number;
    codes: string[];
  }> {
    const expired = await this.ordersRepository.findExpiredReservations(
      new Date(),
    );
    const codes: string[] = [];

    for (const order of expired) {
      const updated = await this.ordersRepository.updateOrder(order.id, {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelReason: 'Reserva expirada por falta de confirmação de pagamento.',
      });

      const cancelEvent: IOrderCancelledEvent = {
        orderId: order.code,
        reason: updated.cancelReason ?? 'Reserva expirada',
        items: order.items.map((item) => ({
          productId: item.productId,
          variantSku: item.variantSku,
          quantity: item.quantity,
        })),
        cancelledAt: updated.cancelledAt ?? new Date().toISOString(),
      };
      this.eventEmitter.emit(DOMAIN_EVENTS.ORDER_CANCELLED, cancelEvent);
      codes.push(order.code);
    }

    return {
      expiredCount: codes.length,
      codes,
    };
  }
}
