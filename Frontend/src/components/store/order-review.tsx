'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { TremDeNoLogo } from '@/components/brand/TremDeNoLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { userProfileQueryOptions } from '@/features/auth/queries/auth.queries';
import {
  PROFILE_FIELD_LABELS,
  type FulfillmentPreference,
  type ProfileFieldKey,
  type SessionResponse,
  type UserProfile,
} from '@/features/auth/types/auth.types';
import {
  FULFILLMENT_OPTIONS,
  formatCpfMask,
  formatPhoneMask,
  formatZipMask,
  isAddressCompleteClient,
  isValidCpfClient,
  sanitizeStateCode,
} from '@/features/auth/utils/profile-form.utils';
import {
  FULFILLMENT_LABELS,
  type Order,
} from '@/features/orders/types/order.types';
import {
  cn,
  formatCpfBR,
  formatCurrencyBRL,
  formatPhoneBR,
  formatZipBR,
} from '@/lib/utils';
import { buildWhatsappUrl } from '@/lib/whatsapp';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  type BagItem,
  clearBag,
  hydrateBag,
  removeFromBag,
  updateBagQuantity,
} from '@/store/slices/bag.slice';
import { setFulfillmentPreference } from '@/store/slices/preferences.slice';

type PaymentMethodKey = 'pix_manual';
type ReviewFieldKey =
  | 'name'
  | 'phone'
  | 'cpf'
  | 'zip'
  | 'street'
  | 'number'
  | 'neighborhood'
  | 'city'
  | 'state';

const PAYMENT_METHODS: Array<{
  value: PaymentMethodKey;
  label: string;
  detail: string;
  badge: string;
}> = [
  {
    value: 'pix_manual',
    label: 'Pix manual',
    detail:
      'reservamos suas peças por 24h e você envia o comprovante pelo WhatsApp.',
    badge: 'disponível agora',
  },
];

function formatDateTimePt(iso?: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function ReviewSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        <div className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-24 w-full rounded-media" />
          <Skeleton className="h-24 w-full rounded-media" />
        </div>
        <div className="space-y-3 rounded-card border border-border-subtle bg-surface-white p-6">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-14 w-full rounded-media" />
          <Skeleton className="h-14 w-full rounded-media" />
        </div>
      </div>
      <div className="lg:col-span-5">
        <div className="space-y-4 rounded-card border border-border-subtle bg-surface-card p-6">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-12 w-full rounded-pill" />
        </div>
      </div>
    </div>
  );
}

interface OrderReviewProps {
  initialLoadError?: string | null;
}

export function OrderReview({ initialLoadError }: OrderReviewProps) {
  const bagHydrated = useAppSelector((state) => state.bag.hydrated);
  const {
    data: profile,
    isLoading,
    error,
  } = useQuery(userProfileQueryOptions());

  if (initialLoadError && !profile) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-4 rounded-card border border-brand-terracota bg-brand-terracota/10 p-6 text-sm text-brand-cafe"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-brand-terracota"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-medium lowercase">
              não foi possível carregar seus dados cadastrais
            </p>
            <p className="text-brand-cafe-muted">{initialLoadError}</p>
          </div>
        </div>
        <Button asChild variant="outline">
          <Link href="/">voltar para a vitrine</Link>
        </Button>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-4 rounded-card border border-brand-terracota bg-brand-terracota/10 p-6 text-sm text-brand-cafe"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-brand-terracota"
            aria-hidden="true"
          />
          <p>
            {error instanceof Error
              ? error.message
              : 'não foi possível carregar seus dados agora.'}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/">voltar para a vitrine</Link>
        </Button>
      </div>
    );
  }

  if (!profile && isLoading) {
    return <ReviewSkeleton />;
  }

  if (!profile || !bagHydrated) {
    return <ReviewSkeleton />;
  }

  return <OrderReviewContent key={profile.id} initialProfile={profile} />;
}

function OrderReviewContent({
  initialProfile,
}: {
  initialProfile: UserProfile;
}) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const items = useAppSelector((state) => state.bag.items);

  const [savedProfile, setSavedProfile] = useState<UserProfile>(initialProfile);
  const [fulfillment, setFulfillment] = useState<FulfillmentPreference>(
    initialProfile.preferredFulfillment,
  );
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodKey>('pix_manual');
  const [notes, setNotes] = useState('');

  const [name, setName] = useState(initialProfile.name);
  const [phone, setPhone] = useState(
    initialProfile.phone ? formatPhoneMask(initialProfile.phone) : '',
  );
  const [cpf, setCpf] = useState(
    initialProfile.cpf ? formatCpfMask(initialProfile.cpf) : '',
  );
  const [zipCode, setZipCode] = useState(
    initialProfile.address ? formatZipMask(initialProfile.address.zipCode) : '',
  );
  const [street, setStreet] = useState(initialProfile.address?.street ?? '');
  const [number, setNumber] = useState(initialProfile.address?.number ?? '');
  const [complement, setComplement] = useState(
    initialProfile.address?.complement ?? '',
  );
  const [neighborhood, setNeighborhood] = useState(
    initialProfile.address?.neighborhood ?? '',
  );
  const [city, setCity] = useState(initialProfile.address?.city ?? '');
  const [stateCode, setStateCode] = useState(
    initialProfile.address?.state ?? '',
  );

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [touchedFields, setTouchedFields] = useState<
    Partial<Record<ReviewFieldKey, boolean>>
  >({});
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [cepNotice, setCepNotice] = useState<string | null>(null);
  const [lastAutoCep, setLastAutoCep] = useState<string>(
    initialProfile.address?.zipCode?.replace(/\D/g, '') ?? '',
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  );
  const [undoSnapshot, setUndoSnapshot] = useState<{
    item: BagItem;
    label: string;
  } | null>(null);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  const isShipping = fulfillment === 'shipping';
  const phoneDigits = phone.replace(/\D/g, '');
  const cpfDigits = cpf.replace(/\D/g, '');
  const zipDigits = zipCode.replace(/\D/g, '');

  const fieldErrors: Partial<Record<ReviewFieldKey, string>> = {};
  if (name.trim().length < 2) {
    fieldErrors.name = 'informe seu nome completo.';
  }
  if (phoneDigits.length < 10) {
    fieldErrors.phone = 'informe um telefone/WhatsApp com DDD.';
  }
  if (isShipping) {
    if (cpfDigits.length === 0) {
      fieldErrors.cpf = 'informe seu CPF para envio.';
    } else if (!isValidCpfClient(cpfDigits)) {
      fieldErrors.cpf = 'CPF inválido — confira os 11 dígitos digitados.';
    }
    if (zipDigits.length !== 8) {
      fieldErrors.zip = 'informe um CEP com 8 dígitos.';
    }
    if (street.trim().length < 2) {
      fieldErrors.street = 'informe a rua ou avenida.';
    }
    if (number.trim().length < 1) {
      fieldErrors.number = 'informe o número.';
    }
    if (neighborhood.trim().length < 2) {
      fieldErrors.neighborhood = 'informe o bairro.';
    }
    if (city.trim().length < 2) {
      fieldErrors.city = 'informe a cidade.';
    }
    if (!/^[A-Z]{2}$/.test(stateCode.trim().toUpperCase())) {
      fieldErrors.state = 'informe a UF com 2 letras.';
    }
  }

  function showFieldError(field: ReviewFieldKey): boolean {
    if (!fieldErrors[field]) return false;
    if (field === 'cpf' && cpfDigits.length === 11) return true;
    return Boolean(touchedFields[field] || attemptedSubmit);
  }

  function markTouched(field: ReviewFieldKey) {
    setTouchedFields((current) =>
      current[field] ? current : { ...current, [field]: true },
    );
  }

  const addressComplete = isAddressCompleteClient({
    zipCode,
    street,
    number,
    neighborhood,
    city,
    state: stateCode,
  });

  const missingFields: ProfileFieldKey[] = [];
  if (name.trim().length < 2) missingFields.push('name');
  if (phoneDigits.length < 10) missingFields.push('phone');
  if (isShipping) {
    if (!isValidCpfClient(cpfDigits)) missingFields.push('cpf');
    if (!addressComplete) missingFields.push('address');
  }

  const showProfileForm = isEditingProfile || missingFields.length > 0;
  const selectedFulfillment = FULFILLMENT_OPTIONS.find(
    (opt) => opt.value === fulfillment,
  );
  const selectedPayment = PAYMENT_METHODS.find(
    (opt) => opt.value === paymentMethod,
  );
  const hasMultiplePaymentMethods = PAYMENT_METHODS.length > 1;

  function focusFirstInvalidField() {
    const orderedIds: Array<[ReviewFieldKey, string]> = [
      ['name', 'review-name'],
      ['phone', 'review-phone'],
      ['cpf', 'review-cpf'],
      ['zip', 'review-zip'],
      ['street', 'review-street'],
      ['number', 'review-number'],
      ['neighborhood', 'review-neighborhood'],
      ['city', 'review-city'],
      ['state', 'review-state'],
    ];
    const first = orderedIds.find(([key]) => Boolean(fieldErrors[key]));
    if (!first) return;
    const [, elementId] = first;
    window.requestAnimationFrame(() => {
      const element = document.getElementById(elementId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.focus();
      }
    });
  }

  function handleRemoveItem(item: BagItem) {
    setUndoSnapshot({
      item,
      label: `${item.typeLabel} ${item.name} removido do pedido.`,
    });
    dispatch(removeFromBag(item.variantSku));
  }

  function handleUndo() {
    if (!undoSnapshot) return;
    const exists = items.some(
      (existing) => existing.variantSku === undoSnapshot.item.variantSku,
    );
    if (!exists) {
      dispatch(hydrateBag([...items, undoSnapshot.item]));
    }
    setUndoSnapshot(null);
  }

  async function handleCepLookup(cepOverride?: string) {
    const cleanCep = (cepOverride ?? zipCode).replace(/\D/g, '');
    if (cleanCep.length !== 8) {
      setCepNotice('informe um CEP com 8 dígitos para buscar automaticamente.');
      return;
    }

    setLastAutoCep(cleanCep);
    setCepNotice(null);
    setLookingUpCep(true);
    try {
      const response = await fetch(`/api/cep/${cleanCep}`);
      const data = (await response.json()) as {
        street?: string;
        neighborhood?: string;
        city?: string;
        state?: string;
        message?: string;
      };

      if (!response.ok) {
        setCepNotice(
          data.message ??
            'não foi possível localizar o CEP. preencha manualmente.',
        );
        return;
      }

      if (data.street) setStreet(data.street);
      if (data.neighborhood) setNeighborhood(data.neighborhood);
      if (data.city) setCity(data.city);
      if (data.state) setStateCode(sanitizeStateCode(data.state));
      setCepNotice('endereço preenchido a partir do CEP.');
    } catch {
      setCepNotice('erro ao consultar o CEP. preencha manualmente.');
    } finally {
      setLookingUpCep(false);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus('copied');
      window.setTimeout(() => setCopyStatus('idle'), 2500);
    } catch {
      setCopyStatus('error');
    }
  }

  function buildOrderWhatsappUrl(order: Order): string | null {
    const lines = [
      `olá, trem de nó! acabei de fazer a reserva ${order.code}:`,
      ...order.items.map(
        (item) =>
          `• ${item.quantity}x ${item.name} (${item.colorLabel}${item.kitSize ? `, kit com ${item.kitSize}` : ''}) — ${formatCurrencyBRL(item.lineTotal)}`,
      ),
      `total: ${formatCurrencyBRL(order.totalAmount)}`,
      `entrega: ${FULFILLMENT_LABELS[order.fulfillmentMethod]}`,
      ...(order.notes ? [`observações: ${order.notes}`] : []),
      'segue meu comprovante Pix para confirmação.',
    ];
    return buildWhatsappUrl(lines.join('\n'));
  }

  async function handleConfirmOrder() {
    if (items.length === 0) return;
    setSubmitError(null);

    if (missingFields.length > 0 || (isShipping && !isValidCpfClient(cpfDigits))) {
      setAttemptedSubmit(true);
      setIsEditingProfile(true);
      setSubmitError(
        missingFields.length > 0
          ? `antes de reservar, complete: ${missingFields
              .map((field) => PROFILE_FIELD_LABELS[field])
              .join(', ')}.`
          : 'CPF inválido — confira os 11 dígitos digitados.',
      );
      focusFirstInvalidField();
      return;
    }

    const savedPhoneDigits = (savedProfile.phone ?? '').replace(/\D/g, '');
    const savedCpfDigits = (savedProfile.cpf ?? '').replace(/\D/g, '');
    const savedAddr = savedProfile.address;

    const baseProfileChanged =
      name.trim() !== savedProfile.name.trim() ||
      phoneDigits !== savedPhoneDigits ||
      fulfillment !== savedProfile.preferredFulfillment;

    const shippingProfileChanged =
      isShipping &&
      (cpfDigits !== savedCpfDigits ||
        !savedAddr ||
        zipDigits !== savedAddr.zipCode.replace(/\D/g, '') ||
        street.trim() !== savedAddr.street.trim() ||
        number.trim() !== savedAddr.number.trim() ||
        complement.trim() !== (savedAddr.complement ?? '').trim() ||
        neighborhood.trim() !== savedAddr.neighborhood.trim() ||
        city.trim() !== savedAddr.city.trim() ||
        stateCode.trim().toUpperCase() !== savedAddr.state.trim().toUpperCase());

    const serverReportsIncomplete = isShipping
      ? (savedProfile.profileCompletion?.missingForShipping.length ?? 0) > 0
      : (savedProfile.profileCompletion?.missingForPickup.length ?? 0) > 0;

    setSubmitting(true);
    try {
      if (
        baseProfileChanged ||
        shippingProfileChanged ||
        serverReportsIncomplete
      ) {
        const profilePayload = isShipping
          ? {
              name: name.trim(),
              phone: phoneDigits,
              preferredFulfillment: fulfillment,
              cpf: cpfDigits,
              address: {
                zipCode: zipDigits,
                street: street.trim(),
                number: number.trim(),
                complement: complement.trim(),
                neighborhood: neighborhood.trim(),
                city: city.trim(),
                state: stateCode.trim().toUpperCase(),
              },
            }
          : {
              name: name.trim(),
              phone: phoneDigits,
              preferredFulfillment: fulfillment,
            };

        const profileResponse = await fetch('/api/users/me/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(profilePayload),
        });

        const profileBody = (await profileResponse.json()) as UserProfile & {
          message?: string;
        };

        if (!profileResponse.ok) {
          setIsEditingProfile(true);
          setSubmitError(
            profileBody.message ??
              'não foi possível salvar seus dados cadastrais antes da reserva.',
          );
          return;
        }

        setSavedProfile(profileBody);
        queryClient.setQueryData(['users', 'me', 'profile'], profileBody);
        queryClient.setQueryData<SessionResponse>(
          ['auth', 'session'],
          (current) =>
            current?.authenticated && current.user
              ? {
                  ...current,
                  user: {
                    ...current.user,
                    name: profileBody.name,
                    profileCompletion:
                      profileBody.profileCompletion ??
                      current.user.profileCompletion,
                  },
                }
              : current,
        );
        dispatch(setFulfillmentPreference(fulfillment));
      }

      const orderResponse = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fulfillmentMethod: fulfillment,
          notes: notes.trim() || undefined,
          items: items.map((item) => ({
            productId: item.productId,
            variantSku: item.variantSku,
            quantity: item.quantity,
          })),
        }),
      });

      const orderBody = (await orderResponse.json()) as {
        order?: Order;
        message?: string;
        code?: string;
        missingFields?: ProfileFieldKey[];
      };

      if (
        orderResponse.status === 422 &&
        orderBody.code === 'INCOMPLETE_PROFILE'
      ) {
        setAttemptedSubmit(true);
        setIsEditingProfile(true);
        const missingList =
          orderBody.missingFields && orderBody.missingFields.length > 0
            ? orderBody.missingFields
                .map((field) => PROFILE_FIELD_LABELS[field])
                .join(', ')
            : 'seus dados obrigatórios';
        setSubmitError(
          `complete os seguintes dados antes de reservar: ${missingList}.`,
        );
        focusFirstInvalidField();
        return;
      }

      if (!orderResponse.ok || !orderBody.order) {
        setSubmitError(
          orderBody.message ?? 'não foi possível reservar suas peças agora.',
        );
        return;
      }

      setCreatedOrder(orderBody.order);
      setIsEditingProfile(false);
      setUndoSnapshot(null);
      dispatch(clearBag());
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog', 'featured'] }),
        queryClient.invalidateQueries({ queryKey: ['orders', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'session'] }),
      ]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError(
        'erro de conexão ao registrar a reserva. tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (createdOrder) {
    const whatsappUrl = buildOrderWhatsappUrl(createdOrder);

    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="space-y-4 rounded-card border border-brand-oliva bg-brand-oliva/20 p-6 text-brand-cafe sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="oliva">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              reserva confirmada!
            </Badge>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs lowercase text-brand-cafe-muted">
                código do pedido
              </p>
              <p className="select-all font-display text-3xl font-bold tracking-wide text-brand-cafe">
                {createdOrder.code}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyCode(createdOrder.code)}
            >
              {copyStatus === 'copied' ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  copiar código
                </>
              )}
            </Button>
          </div>

          {copyStatus === 'error' && (
            <p role="status" className="text-xs text-brand-terracota">
              não foi possível copiar — selecione o código manualmente.
            </p>
          )}

          <p className="text-sm leading-relaxed text-brand-cafe-muted">
            suas peças estão reservadas no estoque
            {createdOrder.reservedUntil
              ? ` até ${formatDateTimePt(createdOrder.reservedUntil)}`
              : ''}
            . modalidade:{' '}
            <strong className="text-brand-cafe">
              {FULFILLMENT_LABELS[createdOrder.fulfillmentMethod]}
            </strong>
            .
          </p>
        </div>

        <section
          aria-labelledby="confirmed-order-summary"
          className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6"
        >
          <h2
            id="confirmed-order-summary"
            className="font-display text-xl font-normal lowercase text-brand-cafe"
          >
            resumo da reserva
          </h2>
          <ul className="space-y-2 border-b border-border-subtle pb-4 text-sm text-brand-cafe">
            {createdOrder.items.map((item) => (
              <li
                key={`${createdOrder.id}-${item.variantSku}`}
                className="flex items-start justify-between gap-3"
              >
                <span className="lowercase">
                  {item.quantity}x {item.name} ({item.colorLabel}
                  {item.kitSize ? `, kit com ${item.kitSize}` : ''})
                </span>
                <span className="shrink-0 font-medium">
                  {formatCurrencyBRL(item.lineTotal)}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between text-brand-cafe">
            <span className="text-sm lowercase">total</span>
            <span className="font-display text-2xl font-bold">
              {formatCurrencyBRL(createdOrder.totalAmount)}
            </span>
          </div>

          {createdOrder.notes && (
            <p className="rounded-media bg-surface-card p-3.5 text-xs leading-relaxed text-brand-cafe-muted">
              <strong className="text-brand-cafe">observações:</strong>{' '}
              {createdOrder.notes}
            </p>
          )}

          {createdOrder.paymentInstructions && (
            <div className="space-y-1.5 rounded-media border border-border-subtle bg-surface-card p-4">
              <p className="text-xs font-medium lowercase text-brand-cafe">
                instruções de pagamento via Pix
              </p>
              <p className="text-xs leading-relaxed text-brand-cafe-muted">
                {createdOrder.paymentInstructions}
              </p>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-3 sm:flex-row">
          {whatsappUrl && (
            <Button asChild size="lg" className="flex-1">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                enviar comprovante no WhatsApp
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </Button>
          )}
          <Button asChild variant="outline" size="lg">
            <Link href="/conta">ver em meus pedidos</Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link href="/">voltar para a vitrine</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center gap-4 rounded-card border border-border-subtle bg-surface-white px-6 py-16 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-pill bg-surface-card text-brand-terracota">
          <ShoppingBag className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
            sua sacola está vazia
          </h2>
          <p className="text-sm text-brand-cafe-muted">
            escolha uma peça feita à mão na vitrine para revisar e reservar seu
            pedido.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/#vitrine">explorar a vitrine</Link>
        </Button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'space-y-5 lg:pb-0',
        submitError
          ? 'pb-[calc(10.5rem+env(safe-area-inset-bottom))]'
          : 'pb-[calc(7rem+env(safe-area-inset-bottom))]',
      )}
    >
      {undoSnapshot && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-media border border-border-subtle bg-brand-areia px-4 py-2.5 text-sm text-brand-cafe"
        >
          <span>{undoSnapshot.label}</span>
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-pill px-3 font-medium lowercase text-brand-terracota underline-offset-4 transition-colors hover:underline active:bg-surface-card active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            desfazer
          </button>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <fieldset
          disabled={submitting}
          className="min-w-0 space-y-6 disabled:opacity-80 lg:col-span-7"
        >
          {/* 1. Itens */}
          <section
            aria-labelledby="review-step-items"
            className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-5 sm:p-6"
          >
            <h2
              id="review-step-items"
              className="font-display text-xl font-normal lowercase text-brand-cafe"
            >
              1. itens do pedido ({totalCount})
            </h2>

            <ul className="space-y-3" aria-label="itens selecionados">
              {items.map((item) => (
                <li
                  key={item.variantSku}
                  className="rounded-media border border-border-subtle bg-surface-card p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-media border border-border-subtle bg-brand-areia">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={`${item.typeLabel} ${item.name}`}
                          fill
                          unoptimized
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : (
                        <ShoppingBag
                          className="h-5 w-5 text-brand-terracota"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm lowercase text-brand-cafe">
                        <span className="font-normal">{item.typeLabel} </span>
                        <span className="font-bold">{item.name}</span>
                      </p>
                      <p className="text-xs lowercase text-brand-cafe-muted">
                        cor: {item.colorLabel}
                        {item.kitSize ? ` · kit com ${item.kitSize}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item)}
                      aria-label={`remover ${item.typeLabel} ${item.name} do pedido`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-brand-cafe-muted transition-colors hover:bg-brand-areia hover:text-brand-terracota active:bg-brand-areia focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-1 rounded-pill border border-border-subtle bg-surface-white p-0.5">
                      <button
                        type="button"
                        disabled={item.quantity <= 1}
                        onClick={() => {
                          setUndoSnapshot(null);
                          dispatch(
                            updateBagQuantity({
                              variantSku: item.variantSku,
                              delta: -1,
                            }),
                          );
                        }}
                        aria-label={`diminuir quantidade de ${item.name}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-brand-cafe transition-colors hover:bg-surface-card active:bg-brand-areia disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="min-w-7 text-center text-sm font-medium text-brand-cafe">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.isUnique || item.quantity >= item.maxStock}
                        onClick={() => {
                          setUndoSnapshot(null);
                          dispatch(
                            updateBagQuantity({
                              variantSku: item.variantSku,
                              delta: 1,
                            }),
                          );
                        }}
                        aria-label={`aumentar quantidade de ${item.name}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-brand-cafe transition-colors hover:bg-surface-card active:bg-brand-areia disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-brand-cafe">
                      {formatCurrencyBRL(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* 2. Retirada ou envio */}
          <section className="rounded-card border border-border-subtle bg-surface-white p-5 sm:p-6">
            <fieldset className="space-y-4">
              <legend className="font-display text-xl font-normal lowercase text-brand-cafe">
                2. retirada ou envio
              </legend>
              <div className="space-y-2">
                {FULFILLMENT_OPTIONS.map((option) => {
                  const active = fulfillment === option.value;
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        'flex min-h-12 cursor-pointer items-start gap-3 rounded-media border p-3.5 transition-colors active:bg-brand-areia/80 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-background',
                        active
                          ? 'border-brand-terracota bg-brand-areia/60'
                          : 'border-border-subtle bg-surface-white hover:bg-surface-card',
                      )}
                    >
                      <input
                        type="radio"
                        name="fulfillment"
                        value={option.value}
                        checked={active}
                        onChange={() => {
                          setFulfillment(option.value);
                          setSubmitError(null);
                        }}
                        className="mt-1 h-4 w-4 accent-brand-terracota"
                      />
                      <span className="flex flex-col">
                        <span className="text-sm font-medium text-brand-cafe">
                          {option.label}
                        </span>
                        <span className="text-xs lowercase text-brand-cafe-muted">
                          {option.detail}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </section>

          {/* 3. Dados pessoais e entrega */}
          <section
            aria-labelledby="review-step-profile"
            className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  id="review-step-profile"
                  className="font-display text-xl font-normal lowercase text-brand-cafe"
                >
                  3. seus dados {isShipping ? 'e entrega' : 'para contato'}
                </h2>
                <Badge variant="oliva">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  dados criptografados
                </Badge>
              </div>

              {!showProfileForm ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingProfile(true)}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  editar dados
                </Button>
              ) : (
                isEditingProfile &&
                missingFields.length === 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingProfile(false)}
                  >
                    ocultar edição
                  </Button>
                )
              )}
            </div>

            {!showProfileForm ? (
              <dl className="grid gap-3 rounded-media border border-border-subtle bg-surface-card p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs lowercase text-brand-cafe-muted">
                    nome
                  </dt>
                  <dd className="font-medium text-brand-cafe">{name}</dd>
                </div>
                <div>
                  <dt className="text-xs lowercase text-brand-cafe-muted">
                    e-mail
                  </dt>
                  <dd className="text-brand-cafe">{savedProfile.email}</dd>
                </div>
                <div>
                  <dt className="text-xs lowercase text-brand-cafe-muted">
                    WhatsApp
                  </dt>
                  <dd className="font-medium text-brand-cafe">
                    {formatPhoneBR(phone)}
                  </dd>
                </div>
                {isShipping && (
                  <div>
                    <dt className="text-xs lowercase text-brand-cafe-muted">
                      CPF
                    </dt>
                    <dd className="font-medium text-brand-cafe">
                      {formatCpfBR(cpf)}
                    </dd>
                  </div>
                )}
                {isShipping && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs lowercase text-brand-cafe-muted">
                      endereço de entrega
                    </dt>
                    <dd className="text-brand-cafe">
                      {street}, {number}
                      {complement ? ` (${complement})` : ''} · {neighborhood} —{' '}
                      {city}/{stateCode.toUpperCase()} · CEP{' '}
                      {formatZipBR(zipCode)}
                    </dd>
                  </div>
                )}
              </dl>
            ) : (
              <div className="space-y-5">
                {missingFields.length > 0 ? (
                  <div
                    role="status"
                    className="rounded-media border border-brand-terracota/50 bg-brand-areia/60 p-3.5 text-xs leading-relaxed text-brand-cafe"
                  >
                    <p className="font-medium lowercase">
                      falta completar para{' '}
                      {isShipping ? 'envio' : 'retirada local'}:{' '}
                      <strong className="text-brand-terracota">
                        {missingFields
                          .map((field) => PROFILE_FIELD_LABELS[field])
                          .join(', ')}
                      </strong>
                      .
                    </p>
                    <p className="mt-0.5 text-brand-cafe-muted">
                      ao confirmar a reserva, salvamos seus dados no perfil
                      automaticamente.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-brand-cafe-muted">
                    alterações feitas aqui serão salvas no seu perfil ao
                    confirmar a reserva.
                  </p>
                )}

                <div className="space-y-3">
                  <h3 className="text-sm font-medium lowercase text-brand-cafe">
                    dados pessoais
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="review-name"
                        className="block text-sm font-medium lowercase text-brand-cafe"
                      >
                        nome completo
                      </label>
                      <Input
                        id="review-name"
                        autoComplete="name"
                        value={name}
                        aria-invalid={showFieldError('name')}
                        aria-describedby={
                          showFieldError('name')
                            ? 'review-name-error'
                            : undefined
                        }
                        className={cn(
                          showFieldError('name') && 'border-brand-terracota',
                        )}
                        onBlur={() => markTouched('name')}
                        onChange={(event) => setName(event.target.value)}
                      />
                      {showFieldError('name') && (
                        <p
                          id="review-name-error"
                          role="alert"
                          className="text-xs text-brand-terracota"
                        >
                          {fieldErrors.name}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="review-phone"
                        className="block text-sm font-medium lowercase text-brand-cafe"
                      >
                        telefone / WhatsApp
                      </label>
                      <Input
                        id="review-phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="(31) 99999-9999"
                        value={phone}
                        aria-invalid={showFieldError('phone')}
                        aria-describedby={
                          showFieldError('phone')
                            ? 'review-phone-error'
                            : undefined
                        }
                        className={cn(
                          showFieldError('phone') && 'border-brand-terracota',
                        )}
                        onBlur={() => markTouched('phone')}
                        onChange={(event) =>
                          setPhone(formatPhoneMask(event.target.value))
                        }
                      />
                      {showFieldError('phone') && (
                        <p
                          id="review-phone-error"
                          role="alert"
                          className="text-xs text-brand-terracota"
                        >
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>

                    {isShipping && (
                      <div className="space-y-1.5 sm:col-span-2 sm:max-w-xs">
                        <label
                          htmlFor="review-cpf"
                          className="block text-sm font-medium lowercase text-brand-cafe"
                        >
                          CPF (obrigatório p/ envio)
                        </label>
                        <Input
                          id="review-cpf"
                          inputMode="numeric"
                          placeholder="000.000.000-00"
                          value={cpf}
                          aria-invalid={showFieldError('cpf')}
                          aria-describedby={
                            showFieldError('cpf')
                              ? 'review-cpf-error'
                              : undefined
                          }
                          className={cn(
                            showFieldError('cpf') && 'border-brand-terracota',
                          )}
                          onBlur={() => markTouched('cpf')}
                          onChange={(event) =>
                            setCpf(formatCpfMask(event.target.value))
                          }
                        />
                        {showFieldError('cpf') && (
                          <p
                            id="review-cpf-error"
                            role="alert"
                            className="text-xs text-brand-terracota"
                          >
                            {fieldErrors.cpf}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {isShipping && (
                  <div className="space-y-4 border-t border-border-subtle pt-4">
                    <h3 className="text-sm font-medium lowercase text-brand-cafe">
                      endereço de entrega
                    </h3>

                    <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="review-zip"
                          className="block text-sm font-medium lowercase text-brand-cafe"
                        >
                          CEP
                        </label>
                        <div className="flex gap-2">
                          <Input
                            id="review-zip"
                            inputMode="numeric"
                            autoComplete="postal-code"
                            placeholder="36400-000"
                            value={zipCode}
                            aria-invalid={showFieldError('zip')}
                            aria-describedby={
                              showFieldError('zip')
                                ? 'review-zip-error'
                                : undefined
                            }
                            className={cn(
                              showFieldError('zip') && 'border-brand-terracota',
                            )}
                            onBlur={() => markTouched('zip')}
                            onChange={(event) => {
                              const formatted = formatZipMask(
                                event.target.value,
                              );
                              const digits = formatted.replace(/\D/g, '');
                              setZipCode(formatted);
                              if (digits.length === 8 && digits !== lastAutoCep) {
                                void handleCepLookup(digits);
                              }
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            disabled={lookingUpCep}
                            onClick={() => void handleCepLookup()}
                            aria-label="buscar endereço pelo CEP"
                          >
                            {lookingUpCep ? (
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Search className="h-4 w-4" aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                        {showFieldError('zip') && (
                          <p
                            id="review-zip-error"
                            role="alert"
                            className="text-xs text-brand-terracota"
                          >
                            {fieldErrors.zip}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="review-street"
                          className="block text-sm font-medium lowercase text-brand-cafe"
                        >
                          rua / avenida
                        </label>
                        <Input
                          id="review-street"
                          autoComplete="street-address"
                          value={street}
                          aria-invalid={showFieldError('street')}
                          aria-describedby={
                            showFieldError('street')
                              ? 'review-street-error'
                              : undefined
                          }
                          className={cn(
                            showFieldError('street') &&
                              'border-brand-terracota',
                          )}
                          onBlur={() => markTouched('street')}
                          onChange={(event) => setStreet(event.target.value)}
                        />
                        {showFieldError('street') && (
                          <p
                            id="review-street-error"
                            role="alert"
                            className="text-xs text-brand-terracota"
                          >
                            {fieldErrors.street}
                          </p>
                        )}
                      </div>
                    </div>

                    {cepNotice && (
                      <p className="text-xs text-brand-cafe-muted" role="status">
                        {cepNotice}
                      </p>
                    )}

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="review-number"
                          className="block text-sm font-medium lowercase text-brand-cafe"
                        >
                          número
                        </label>
                        <Input
                          id="review-number"
                          value={number}
                          aria-invalid={showFieldError('number')}
                          aria-describedby={
                            showFieldError('number')
                              ? 'review-number-error'
                              : undefined
                          }
                          className={cn(
                            showFieldError('number') &&
                              'border-brand-terracota',
                          )}
                          onBlur={() => markTouched('number')}
                          onChange={(event) => setNumber(event.target.value)}
                        />
                        {showFieldError('number') && (
                          <p
                            id="review-number-error"
                            role="alert"
                            className="text-xs text-brand-terracota"
                          >
                            {fieldErrors.number}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="review-complement"
                          className="block text-sm font-medium lowercase text-brand-cafe"
                        >
                          complemento (opcional)
                        </label>
                        <Input
                          id="review-complement"
                          placeholder="apto, bloco, referência"
                          value={complement}
                          onChange={(event) => setComplement(event.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-[1fr_1fr_96px]">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="review-neighborhood"
                          className="block text-sm font-medium lowercase text-brand-cafe"
                        >
                          bairro
                        </label>
                        <Input
                          id="review-neighborhood"
                          value={neighborhood}
                          aria-invalid={showFieldError('neighborhood')}
                          aria-describedby={
                            showFieldError('neighborhood')
                              ? 'review-neighborhood-error'
                              : undefined
                          }
                          className={cn(
                            showFieldError('neighborhood') &&
                              'border-brand-terracota',
                          )}
                          onBlur={() => markTouched('neighborhood')}
                          onChange={(event) =>
                            setNeighborhood(event.target.value)
                          }
                        />
                        {showFieldError('neighborhood') && (
                          <p
                            id="review-neighborhood-error"
                            role="alert"
                            className="text-xs text-brand-terracota"
                          >
                            {fieldErrors.neighborhood}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="review-city"
                          className="block text-sm font-medium lowercase text-brand-cafe"
                        >
                          cidade
                        </label>
                        <Input
                          id="review-city"
                          autoComplete="address-level2"
                          value={city}
                          aria-invalid={showFieldError('city')}
                          aria-describedby={
                            showFieldError('city')
                              ? 'review-city-error'
                              : undefined
                          }
                          className={cn(
                            showFieldError('city') && 'border-brand-terracota',
                          )}
                          onBlur={() => markTouched('city')}
                          onChange={(event) => setCity(event.target.value)}
                        />
                        {showFieldError('city') && (
                          <p
                            id="review-city-error"
                            role="alert"
                            className="text-xs text-brand-terracota"
                          >
                            {fieldErrors.city}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="review-state"
                          className="block text-sm font-medium lowercase text-brand-cafe"
                        >
                          UF
                        </label>
                        <Input
                          id="review-state"
                          autoComplete="address-level1"
                          placeholder="MG"
                          value={stateCode}
                          aria-invalid={showFieldError('state')}
                          aria-describedby={
                            showFieldError('state')
                              ? 'review-state-error'
                              : undefined
                          }
                          className={cn(
                            showFieldError('state') && 'border-brand-terracota',
                          )}
                          onBlur={() => markTouched('state')}
                          onChange={(event) =>
                            setStateCode(sanitizeStateCode(event.target.value))
                          }
                        />
                        {showFieldError('state') && (
                          <p
                            id="review-state-error"
                            role="alert"
                            className="text-xs text-brand-terracota"
                          >
                            {fieldErrors.state}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 4. Forma de pagamento */}
          {hasMultiplePaymentMethods ? (
            <section className="rounded-card border border-border-subtle bg-surface-white p-5 sm:p-6">
              <fieldset className="space-y-4">
                <legend className="font-display text-xl font-normal lowercase text-brand-cafe">
                  4. forma de pagamento
                </legend>
                <div className="space-y-2">
                  {PAYMENT_METHODS.map((option) => {
                    const active = paymentMethod === option.value;
                    return (
                      <label
                        key={option.value}
                        className={cn(
                          'flex min-h-12 cursor-pointer items-start gap-3 rounded-media border p-4 transition-colors active:bg-brand-areia/80 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-background',
                          active
                            ? 'border-brand-terracota bg-brand-areia/60'
                            : 'border-border-subtle bg-surface-white hover:bg-surface-card',
                        )}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={option.value}
                          checked={active}
                          onChange={() => setPaymentMethod(option.value)}
                          className="mt-1 h-4 w-4 accent-brand-terracota"
                        />
                        <span className="flex flex-1 flex-col gap-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <QrCode
                              className="h-4 w-4 text-brand-terracota"
                              aria-hidden="true"
                            />
                            <span className="text-sm font-medium text-brand-cafe">
                              {option.label}
                            </span>
                            <Badge variant="oliva">{option.badge}</Badge>
                          </span>
                          <span className="text-xs lowercase text-brand-cafe-muted">
                            {option.detail}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </section>
          ) : (
            <section
              aria-labelledby="review-step-payment"
              className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-5 sm:p-6"
            >
              <h2
                id="review-step-payment"
                className="font-display text-xl font-normal lowercase text-brand-cafe"
              >
                4. forma de pagamento
              </h2>
              <div className="flex items-start gap-3 rounded-media border border-brand-terracota bg-brand-areia/60 p-4">
                <QrCode
                  className="mt-0.5 h-5 w-5 shrink-0 text-brand-terracota"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-brand-cafe">
                      {PAYMENT_METHODS[0].label}
                    </span>
                    <Badge variant="oliva">{PAYMENT_METHODS[0].badge}</Badge>
                  </div>
                  <p className="text-xs lowercase text-brand-cafe-muted">
                    {PAYMENT_METHODS[0].detail}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* 5. Observações */}
          <section
            aria-labelledby="review-step-notes"
            className="space-y-3 rounded-card border border-border-subtle bg-surface-white p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                id="review-step-notes"
                htmlFor="review-notes"
                className="font-display text-xl font-normal lowercase text-brand-cafe"
              >
                5. observações (opcional)
              </label>
              <span className="text-xs text-brand-cafe-muted">
                {notes.length}/300
              </span>
            </div>
            <textarea
              id="review-notes"
              rows={3}
              maxLength={300}
              placeholder="ex.: melhor horário para retirada, embalagem para presente..."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="flex w-full rounded-media border border-border-subtle bg-surface-white px-4 py-2.5 text-sm text-brand-cafe placeholder:text-brand-cafe-muted/70 transition-colors focus-visible:border-brand-terracota focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:bg-surface-card disabled:opacity-70"
            />
          </section>
        </fieldset>

        {/* Resumo fixo */}
        <aside className="lg:sticky lg:top-24 lg:col-span-5">
          <div className="space-y-5 rounded-card border border-border-subtle bg-surface-card p-6">
            <h2 className="font-display text-xl font-normal lowercase text-brand-cafe">
              resumo do pedido
            </h2>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2 text-brand-cafe-muted">
                <dt className="lowercase">itens</dt>
                <dd className="font-medium text-brand-cafe">{totalCount}</dd>
              </div>
              <div className="flex items-start justify-between gap-2 text-brand-cafe-muted">
                <dt className="lowercase">entrega</dt>
                <dd className="text-right font-medium text-brand-cafe">
                  {selectedFulfillment?.label ?? 'a combinar'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 text-brand-cafe-muted">
                <dt className="lowercase">pagamento</dt>
                <dd className="font-medium text-brand-cafe">
                  {selectedPayment?.label ?? 'Pix manual'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3 text-brand-cafe">
                <dt className="text-sm font-medium lowercase">subtotal</dt>
                <dd className="font-display text-2xl font-bold">
                  {formatCurrencyBRL(subtotal)}
                </dd>
              </div>
            </dl>

            <p className="text-xs leading-relaxed text-brand-cafe-muted">
              ao confirmar, reservamos suas peças no estoque por 24h e geramos o
              código do pedido para pagamento via Pix.
              {isShipping
                ? ' o valor do frete é combinado em seguida pelo WhatsApp.'
                : ''}
            </p>

            {submitError && (
              <div
                id="order-submit-error"
                role="alert"
                className="hidden items-start gap-2 rounded-media border border-brand-terracota bg-brand-terracota/10 p-3.5 text-xs text-brand-cafe lg:flex"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota"
                  aria-hidden="true"
                />
                <span>{submitError}</span>
              </div>
            )}

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={submitting}
              onClick={() => void handleConfirmOrder()}
            >
              {submitting ? (
                <>
                  <TremDeNoLogo
                    variant="symbol"
                    tone="on-terracota"
                    loader
                    className="h-5 w-auto"
                    aria-hidden="true"
                  />
                  confirmando reserva...
                </>
              ) : (
                'confirmar reserva (Pix)'
              )}
            </Button>

            <Link
              href="/#vitrine"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-pill text-xs font-medium lowercase text-brand-cafe-muted transition-colors hover:bg-brand-areia hover:text-brand-cafe active:bg-brand-areia/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              continuar escolhendo peças
            </Link>
          </div>
        </aside>
      </div>

      {/* Barra fixa mobile */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-surface-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
        <div className="mx-auto max-w-6xl space-y-2">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-media border border-brand-terracota bg-brand-terracota/10 px-3 py-2 text-xs text-brand-cafe"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-terracota"
                aria-hidden="true"
              />
              <span>{submitError}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs lowercase text-brand-cafe-muted">
                subtotal ({totalCount} {totalCount === 1 ? 'item' : 'itens'})
              </p>
              <p className="font-display text-lg font-bold text-brand-cafe">
                {formatCurrencyBRL(subtotal)}
              </p>
            </div>
            <Button
              type="button"
              size="lg"
              className="shrink-0 px-5 text-sm sm:px-8 sm:text-base"
              disabled={submitting}
              onClick={() => void handleConfirmOrder()}
            >
              {submitting ? (
                <>
                  <TremDeNoLogo
                    variant="symbol"
                    tone="on-terracota"
                    loader
                    className="h-5 w-auto"
                    aria-hidden="true"
                  />
                  confirmando...
                </>
              ) : (
                'confirmar reserva'
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
