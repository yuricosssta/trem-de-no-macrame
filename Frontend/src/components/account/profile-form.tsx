'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Loader2,
  Lock,
  Search,
  Sparkles,
} from 'lucide-react';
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
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/store/hooks';
import { setFulfillmentPreference } from '@/store/slices/preferences.slice';

function formatPhoneMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatCpfMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function formatZipMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function isValidCpfClient(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  let sumFirst = 0;
  for (let i = 0; i < 9; i += 1) {
    sumFirst += Number(digits[i]) * (10 - i);
  }
  const remFirst = (sumFirst * 10) % 11;
  const checkFirst = remFirst === 10 ? 0 : remFirst;
  if (checkFirst !== Number(digits[9])) {
    return false;
  }

  let sumSecond = 0;
  for (let i = 0; i < 10; i += 1) {
    sumSecond += Number(digits[i]) * (11 - i);
  }
  const remSecond = (sumSecond * 10) % 11;
  const checkSecond = remSecond === 10 ? 0 : remSecond;
  return checkSecond === Number(digits[10]);
}

const FULFILLMENT_OPTIONS: Array<{
  value: FulfillmentPreference;
  label: string;
  helper: string;
}> = [
  {
    value: 'pickup_lafaiete',
    label: 'retirada em Conselheiro Lafaiete',
    helper: 'combinamos horário e ponto pelo WhatsApp.',
  },
  {
    value: 'pickup_congonhas',
    label: 'retirada em Congonhas',
    helper: 'ideal para quem está pela região.',
  },
  {
    value: 'shipping',
    label: 'envio pelos Correios / transportadora',
    helper: 'usaremos seu endereço abaixo como referência.',
  },
];

interface ProfileFormProps {
  onboarding?: boolean;
  fromCheckout?: boolean;
  initialFulfillment?: FulfillmentPreference;
  nextPath?: string;
}

function ProfileEditor({
  initialProfile,
  onboarding = false,
  fromCheckout = false,
  initialFulfillment,
  nextPath,
}: { initialProfile: UserProfile } & ProfileFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const isGuided = onboarding || fromCheckout;
  const startingFulfillment =
    initialFulfillment ?? initialProfile.preferredFulfillment;

  const [name, setName] = useState(initialProfile.name);
  const [phone, setPhone] = useState(
    initialProfile.phone ? formatPhoneMask(initialProfile.phone) : '',
  );
  const [cpf, setCpf] = useState(
    initialProfile.cpf ? formatCpfMask(initialProfile.cpf) : '',
  );
  const [preferredFulfillment, setPreferredFulfillment] =
    useState<FulfillmentPreference>(startingFulfillment);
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

  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [cepNotice, setCepNotice] = useState<string | null>(null);
  const [lastAutoCep, setLastAutoCep] = useState<string>(
    initialProfile.address?.zipCode?.replace(/\D/g, '') ?? '',
  );
  const [showAddressSection, setShowAddressSection] = useState<boolean>(
    startingFulfillment === 'shipping' || Boolean(initialProfile.address),
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const phoneDigits = phone.replace(/\D/g, '');
  const cpfDigits = cpf.replace(/\D/g, '');
  const zipDigits = zipCode.replace(/\D/g, '');
  const cpfInvalidInline = cpfDigits.length === 11 && !isValidCpfClient(cpfDigits);
  const requireAddress = isGuided && preferredFulfillment === 'shipping';
  const zipInvalid = requireAddress && zipDigits.length !== 8;
  const streetInvalid = requireAddress && street.trim().length < 2;
  const numberInvalid = requireAddress && number.trim().length < 1;
  const neighborhoodInvalid =
    requireAddress && neighborhood.trim().length < 2;
  const cityInvalid = requireAddress && city.trim().length < 2;
  const stateInvalid =
    requireAddress && !/^[A-Z]{2}$/.test(stateCode.trim().toUpperCase());
  const addressIsComplete =
    zipDigits.length === 8 &&
    street.trim().length >= 2 &&
    number.trim().length >= 1 &&
    neighborhood.trim().length >= 2 &&
    city.trim().length >= 2 &&
    /^[A-Z]{2}$/.test(stateCode.trim().toUpperCase());

  const pendingFields: ProfileFieldKey[] = [];
  if (name.trim().length < 2) pendingFields.push('name');
  if (phoneDigits.length < 10) pendingFields.push('phone');
  if (preferredFulfillment === 'shipping') {
    if (!isValidCpfClient(cpfDigits)) pendingFields.push('cpf');
    if (!addressIsComplete) pendingFields.push('address');
  }

  const returnToBag = Boolean(nextPath && nextPath.includes('sacola=1'));
  const skipHref = nextPath
    ? nextPath.replace(/([?&])sacola=1(&?)/, (_m, sep, trail) =>
        trail ? sep : '',
      ) || '/'
    : '/';

  const addressVisible =
    preferredFulfillment === 'shipping' || showAddressSection;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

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
          data.message ?? 'não foi possível localizar o CEP. preencha manualmente.',
        );
        return;
      }

      if (data.street) setStreet(data.street);
      if (data.neighborhood) setNeighborhood(data.neighborhood);
      if (data.city) setCity(data.city);
      if (data.state) setStateCode(data.state);
      setCepNotice('endereço preenchido a partir do CEP.');
    } catch {
      setCepNotice('erro ao consultar o CEP. preencha manualmente.');
    } finally {
      setLookingUpCep(false);
    }
  }

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (cpfDigits.length > 0 && !isValidCpfClient(cpfDigits)) {
      setProfileError(
        'CPF inválido. confira os 11 dígitos ou deixe o campo em branco.',
      );
      return;
    }

    const hasAnyAddressField = [
      zipCode,
      street,
      number,
      complement,
      neighborhood,
      city,
      stateCode,
    ].some((value) => value.trim().length > 0);

    if (
      hasAnyAddressField &&
      (!zipCode.replace(/\D/g, '') ||
        !street.trim() ||
        !number.trim() ||
        !neighborhood.trim() ||
        !city.trim() ||
        !stateCode.trim())
    ) {
      setProfileError(
        'para salvar o endereço, preencha CEP, rua, número, bairro, cidade e UF.',
      );
      return;
    }

    setSavingProfile(true);
    try {
      const response = await fetch('/api/users/me/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.replace(/\D/g, '') || null,
          cpf: cpf.replace(/\D/g, '') || null,
          preferredFulfillment,
          address: hasAnyAddressField
            ? {
                zipCode: zipCode.replace(/\D/g, ''),
                street: street.trim(),
                number: number.trim(),
                complement: complement.trim(),
                neighborhood: neighborhood.trim(),
                city: city.trim(),
                state: stateCode.trim().toUpperCase(),
              }
            : null,
        }),
      });

      const data = (await response.json()) as UserProfile & { message?: string };
      if (!response.ok) {
        setProfileError(
          data.message ?? 'não foi possível atualizar seus dados cadastrais.',
        );
        return;
      }

      queryClient.setQueryData(['users', 'me', 'profile'], data);
      queryClient.setQueryData<SessionResponse>(
        ['auth', 'session'],
        (current) =>
          current?.authenticated && current.user
            ? {
                ...current,
                user: {
                  ...current.user,
                  name: data.name,
                  profileCompletion:
                    data.profileCompletion ?? current.user.profileCompletion,
                },
              }
            : current,
      );
      dispatch(setFulfillmentPreference(preferredFulfillment));
      await queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });

      if (isGuided && nextPath && pendingFields.length === 0) {
        router.push(nextPath);
        router.refresh();
        return;
      }

      setProfileSuccess(
        'dados atualizados e protegidos com criptografia no banco de dados.',
      );
    } catch {
      setProfileError('não foi possível conectar ao servidor. tente novamente.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8) {
      setPasswordError('a nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('as senhas digitadas não coincidem.');
      return;
    }

    setSavingPassword(true);
    try {
      const response = await fetch('/api/users/me/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: initialProfile.hasPassword
            ? currentPassword
            : undefined,
          newPassword,
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!response.ok || !data.success) {
        setPasswordError(data.message ?? 'não foi possível salvar a senha.');
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await queryClient.invalidateQueries({ queryKey: ['users', 'me', 'profile'] });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });
      setPasswordSuccess(
        'senha salva com sucesso! agora você também pode entrar usando e-mail e senha.',
      );
    } catch {
      setPasswordError('não foi possível conectar ao servidor. tente novamente.');
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSaveProfile}
        className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
              dados pessoais & entrega
            </h2>
            <p className="text-sm text-brand-cafe-muted">
              atualize seus dados para agilizar reservas e retirada/envio das
              peças.
            </p>
          </div>
          <Badge variant="oliva">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            dados criptografados
          </Badge>
        </div>

        {isGuided && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-media border border-brand-oliva bg-brand-oliva/25 p-4 text-sm text-brand-cafe"
          >
            <Sparkles
              className="mt-0.5 h-5 w-5 shrink-0 text-brand-terracota"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-medium lowercase">
                {pendingFields.length > 0
                  ? 'para concluir seu cadastro, falta preencher:'
                  : 'tudo pronto! agora é só salvar para continuar.'}
              </p>
              {pendingFields.length > 0 && (
                <p className="text-xs leading-relaxed text-brand-cafe-muted">
                  <strong className="text-brand-cafe">
                    {pendingFields
                      .map((field) => PROFILE_FIELD_LABELS[field])
                      .join(', ')}
                  </strong>
                  {preferredFulfillment === 'shipping'
                    ? ' (obrigatórios para envio).'
                    : ' (obrigatórios para retirada local).'}
                </p>
              )}
            </div>
          </div>
        )}

        {profileSuccess && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-media border border-brand-oliva bg-brand-oliva/25 p-4 text-sm text-brand-cafe"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{profileSuccess}</p>
          </div>
        )}

        {profileError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
            <p>{profileError}</p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium lowercase text-brand-cafe"
            >
              nome completo
            </label>
            <Input
              id="profile-name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-email"
              className="block text-sm font-medium lowercase text-brand-cafe"
            >
              e-mail (somente leitura)
            </label>
            <Input
              id="profile-email"
              type="email"
              value={initialProfile.email}
              disabled
              readOnly
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-phone"
              className="flex items-center gap-2 text-sm font-medium lowercase text-brand-cafe"
            >
              telefone / WhatsApp
              {isGuided && phoneDigits.length < 10 && (
                <span className="text-xs font-medium text-brand-terracota">
                  (obrigatório)
                </span>
              )}
            </label>
            <Input
              id="profile-phone"
              type="tel"
              required={isGuided}
              placeholder="(31) 99999-9999"
              className={cn(
                isGuided &&
                  phoneDigits.length < 10 &&
                  'border-brand-terracota/70',
              )}
              value={phone}
              onChange={(event) => setPhone(formatPhoneMask(event.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-cpf"
              className="flex items-center gap-2 text-sm font-medium lowercase text-brand-cafe"
            >
              CPF{' '}
              {preferredFulfillment === 'shipping' ? (
                <span className="text-xs font-medium text-brand-terracota">
                  (obrigatório p/ envio)
                </span>
              ) : (
                '(opcional)'
              )}
            </label>
            <Input
              id="profile-cpf"
              placeholder="000.000.000-00"
              required={isGuided && preferredFulfillment === 'shipping'}
              className={cn(
                isGuided &&
                  preferredFulfillment === 'shipping' &&
                  !isValidCpfClient(cpfDigits) &&
                  'border-brand-terracota/70',
              )}
              aria-invalid={cpfInvalidInline}
              aria-describedby={cpfInvalidInline ? 'profile-cpf-error' : undefined}
              value={cpf}
              onChange={(event) => setCpf(formatCpfMask(event.target.value))}
            />
            {cpfInvalidInline && (
              <p
                id="profile-cpf-error"
                role="alert"
                className="text-xs text-brand-terracota"
              >
                CPF inválido — confira os 11 dígitos digitados.
              </p>
            )}
          </div>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium lowercase text-brand-cafe">
            preferência de entrega
          </legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {FULFILLMENT_OPTIONS.map((option) => {
              const selected = preferredFulfillment === option.value;
              return (
                <label
                  key={option.value}
                  className={cn(
                    'flex min-h-11 cursor-pointer flex-col gap-1 rounded-media border p-3.5 transition-colors',
                    selected
                      ? 'border-brand-terracota bg-surface-card'
                      : 'border-border-subtle bg-surface-white hover:bg-surface-card',
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-medium lowercase text-brand-cafe">
                    <input
                      type="radio"
                      name="preferredFulfillment"
                      value={option.value}
                      checked={selected}
                      onChange={() => {
                        setPreferredFulfillment(option.value);
                        if (option.value === 'shipping') {
                          setShowAddressSection(true);
                        }
                      }}
                      className="accent-brand-terracota"
                    />
                    {option.label}
                  </span>
                  <span className="pl-5 text-xs text-brand-cafe-muted">
                    {option.helper}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-4 border-t border-border-subtle pt-5">
          {preferredFulfillment === 'shipping' ? (
            <h3 className="font-display text-lg font-normal lowercase text-brand-cafe">
              endereço completo para envio
            </h3>
          ) : (
            <button
              type="button"
              aria-expanded={addressVisible}
              onClick={() => setShowAddressSection((current) => !current)}
              className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-media px-2 text-left transition-colors hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-display text-lg font-normal lowercase text-brand-cafe">
                {addressVisible
                  ? 'endereço de entrega (opcional)'
                  : 'adicionar endereço de entrega (opcional)'}
              </span>
              {addressVisible ? (
                <ChevronUp className="h-4 w-4 text-brand-cafe-muted" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-brand-cafe-muted" aria-hidden="true" />
              )}
            </button>
          )}

          {addressVisible && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-zip"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    CEP
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="profile-zip"
                      required={requireAddress}
                      placeholder="36400-000"
                      className={cn(zipInvalid && 'border-brand-terracota/70')}
                      value={zipCode}
                      onChange={(event) => {
                        const formatted = formatZipMask(event.target.value);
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
                      onClick={() => void handleCepLookup()}
                      disabled={lookingUpCep}
                      aria-label="buscar endereço pelo CEP"
                    >
                      {lookingUpCep ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Search className="h-4 w-4" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-street"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    rua / avenida
                  </label>
                  <Input
                    id="profile-street"
                    required={requireAddress}
                    className={cn(streetInvalid && 'border-brand-terracota/70')}
                    value={street}
                    onChange={(event) => setStreet(event.target.value)}
                  />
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
                    htmlFor="profile-number"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    número
                  </label>
                  <Input
                    id="profile-number"
                    required={requireAddress}
                    className={cn(numberInvalid && 'border-brand-terracota/70')}
                    value={number}
                    onChange={(event) => setNumber(event.target.value)}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="profile-complement"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    complemento (opcional)
                  </label>
                  <Input
                    id="profile-complement"
                    placeholder="apto, bloco, referência"
                    value={complement}
                    onChange={(event) => setComplement(event.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-[1fr_1fr_96px]">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-neighborhood"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    bairro
                  </label>
                  <Input
                    id="profile-neighborhood"
                    required={requireAddress}
                    className={cn(
                      neighborhoodInvalid && 'border-brand-terracota/70',
                    )}
                    value={neighborhood}
                    onChange={(event) => setNeighborhood(event.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-city"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    cidade
                  </label>
                  <Input
                    id="profile-city"
                    required={requireAddress}
                    className={cn(cityInvalid && 'border-brand-terracota/70')}
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-state"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    UF
                  </label>
                  <Input
                    id="profile-state"
                    required={requireAddress}
                    maxLength={2}
                    placeholder="MG"
                    className={cn(stateInvalid && 'border-brand-terracota/70')}
                    value={stateCode}
                    onChange={(event) =>
                      setStateCode(event.target.value.toUpperCase())
                    }
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <p className="text-xs leading-relaxed text-brand-cafe-muted">
          telefone/WhatsApp, CPF e endereço são armazenados com criptografia
          AES-256-GCM no banco de dados.
        </p>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {isGuided && (
            <Button asChild type="button" variant="ghost">
              <Link href={skipHref}>deixar para depois</Link>
            </Button>
          )}
          <Button type="submit" disabled={savingProfile}>
            {savingProfile && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {savingProfile
              ? 'salvando...'
              : returnToBag
                ? 'salvar e voltar para a sacola'
                : onboarding
                  ? 'concluir cadastro'
                  : 'salvar dados cadastrais'}
          </Button>
        </div>
      </form>

      {!isGuided &&
        (initialProfile.role === 'CUSTOMER' ? (
          <form
            onSubmit={handleSavePassword}
            className="space-y-5 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8"
          >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-surface-card text-brand-terracota">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
                {initialProfile.hasPassword
                  ? 'alterar senha de login por e-mail'
                  : 'definir senha para entrar com e-mail'}
              </h2>
              <p className="text-sm text-brand-cafe-muted">
                além de continuar entrando com o Google, você pode definir uma
                senha para fazer login usando seu e-mail.
              </p>
            </div>
          </div>

          {passwordSuccess && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-media border border-brand-oliva bg-brand-oliva/25 p-4 text-sm text-brand-cafe"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{passwordSuccess}</p>
            </div>
          )}

          {passwordError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-media border border-brand-terracota bg-brand-terracota/10 p-4 text-sm text-brand-cafe"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
              <p>{passwordError}</p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {initialProfile.hasPassword && (
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="current-password"
                  className="block text-sm font-medium lowercase text-brand-cafe"
                >
                  senha atual
                </label>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="new-password"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                nova senha
              </label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="mínimo de 8 caracteres"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="confirm-new-password"
                className="block text-sm font-medium lowercase text-brand-cafe"
              >
                confirmar nova senha
              </label>
              <Input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="repita a nova senha"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="outline" disabled={savingPassword}>
              {savingPassword && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {savingPassword
                ? 'salvando senha...'
                : initialProfile.hasPassword
                  ? 'atualizar senha'
                  : 'definir senha'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="rounded-card border border-border-subtle bg-surface-card p-6">
          <div className="flex items-start gap-3">
            <KeyRound
              className="mt-0.5 h-5 w-5 shrink-0 text-brand-terracota"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="font-display text-xl font-normal lowercase text-brand-cafe">
                acesso exclusivo via Google
              </h2>
              <p className="text-sm leading-relaxed text-brand-cafe-muted">
                por segurança, contas internas da trem de nó entram apenas com
                login social do Google e não utilizam senha local.
              </p>
            </div>
          </div>
        </div>
        ))}
    </div>
  );
}

export function ProfileForm(props: ProfileFormProps = {}) {
  const { data, isLoading, error } = useQuery(userProfileQueryOptions());

  if (isLoading) {
    return (
      <div
        aria-label="carregando seus dados cadastrais"
        className="space-y-8"
      >
        <div className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8">
          <div className="space-y-2">
            <Skeleton className="h-7 w-60" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-11 w-full" />
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
          <div className="flex justify-end">
            <Skeleton className="h-11 w-48 rounded-pill" />
          </div>
        </div>

        <div className="space-y-4 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-72 max-w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-card border border-brand-terracota bg-brand-terracota/10 p-6 text-sm text-brand-cafe"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-terracota" aria-hidden="true" />
        <p>
          {error instanceof Error
            ? error.message
            : 'não foi possível carregar seus dados cadastrais.'}
        </p>
      </div>
    );
  }

  return <ProfileEditor key={data.updatedAt} initialProfile={data} {...props} />;
}
