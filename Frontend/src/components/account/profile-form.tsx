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
import {
  FULFILLMENT_OPTIONS,
  formatCpfMask,
  formatPhoneMask,
  formatZipMask,
  isAddressCompleteClient,
  isValidCpfClient,
  sanitizeStateCode,
} from '@/features/auth/utils/profile-form.utils';
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/store/hooks';
import { setFulfillmentPreference } from '@/store/slices/preferences.slice';

type ProfileFormFieldKey =
  | 'name'
  | 'phone'
  | 'cpf'
  | 'zip'
  | 'street'
  | 'number'
  | 'neighborhood'
  | 'city'
  | 'state';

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
  const [redirecting, setRedirecting] = useState(false);
  const [touchedFields, setTouchedFields] = useState<
    Partial<Record<ProfileFormFieldKey, boolean>>
  >({});
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const phoneDigits = phone.replace(/\D/g, '');
  const cpfDigits = cpf.replace(/\D/g, '');
  const zipDigits = zipCode.replace(/\D/g, '');
  const hasAnyAddressField = [
    zipCode,
    street,
    number,
    complement,
    neighborhood,
    city,
    stateCode,
  ].some((value) => value.trim().length > 0);
  const cpfInvalidInline = cpfDigits.length === 11 && !isValidCpfClient(cpfDigits);
  const requireAddress = isGuided && preferredFulfillment === 'shipping';
  const requireAddressFields = requireAddress || hasAnyAddressField;
  const showInvalid = (field: ProfileFormFieldKey, isInvalid: boolean) =>
    isInvalid && Boolean(touchedFields[field] || attemptedSubmit);
  const markTouched = (field: ProfileFormFieldKey) => {
    setTouchedFields((current) =>
      current[field] ? current : { ...current, [field]: true },
    );
  };
  const nameInvalid = showInvalid('name', name.trim().length < 2);
  const nameError = nameInvalid ? 'informe seu nome completo.' : null;
  const phoneInvalid = showInvalid(
    'phone',
    (isGuided && phoneDigits.length < 10) ||
      (phoneDigits.length > 0 && phoneDigits.length < 10),
  );
  const phoneError = phoneInvalid
    ? 'informe um telefone/WhatsApp com DDD.'
    : null;
  const cpfIsInvalid =
    (cpfDigits.length > 0 && !isValidCpfClient(cpfDigits)) ||
    (isGuided &&
      preferredFulfillment === 'shipping' &&
      !isValidCpfClient(cpfDigits));
  const cpfRequiredInvalid =
    cpfInvalidInline || showInvalid('cpf', cpfIsInvalid);
  const cpfError = cpfRequiredInvalid
    ? cpfDigits.length === 0
      ? 'informe seu CPF para envio.'
      : 'CPF inválido — confira os 11 dígitos digitados.'
    : null;
  const zipInvalid = showInvalid(
    'zip',
    requireAddressFields && zipDigits.length !== 8,
  );
  const zipError = zipInvalid ? 'informe um CEP com 8 dígitos.' : null;
  const streetInvalid = showInvalid(
    'street',
    requireAddressFields && street.trim().length < 2,
  );
  const streetError = streetInvalid ? 'informe a rua ou avenida.' : null;
  const numberInvalid = showInvalid(
    'number',
    requireAddressFields && number.trim().length < 1,
  );
  const numberError = numberInvalid ? 'informe o número.' : null;
  const neighborhoodInvalid = showInvalid(
    'neighborhood',
    requireAddressFields && neighborhood.trim().length < 2,
  );
  const neighborhoodError = neighborhoodInvalid ? 'informe o bairro.' : null;
  const cityInvalid = showInvalid(
    'city',
    requireAddressFields && city.trim().length < 2,
  );
  const cityError = cityInvalid ? 'informe a cidade.' : null;
  const stateInvalid = showInvalid(
    'state',
    requireAddressFields && !/^[A-Z]{2}$/.test(stateCode.trim().toUpperCase()),
  );
  const stateError = stateInvalid ? 'informe a UF com 2 letras.' : null;

  function focusFirstInvalidProfileField(orderedIds: string[]) {
    const targetId = orderedIds[0];
    if (!targetId) return;
    window.requestAnimationFrame(() => {
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.focus();
      }
    });
  }
  const addressIsComplete = isAddressCompleteClient({
    zipCode,
    street,
    number,
    neighborhood,
    city,
    state: stateCode,
  });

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

  const [hasPassword, setHasPassword] = useState(initialProfile.hasPassword);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordTouched, setPasswordTouched] = useState<{
    current?: boolean;
    new?: boolean;
    confirm?: boolean;
  }>({});
  const [passwordAttemptedSubmit, setPasswordAttemptedSubmit] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const currentPasswordError =
    hasPassword &&
    !currentPassword.trim() &&
    (passwordTouched.current || passwordAttemptedSubmit)
      ? 'informe sua senha atual para alterá-la.'
      : null;
  const newPasswordError =
    newPassword.length < 8 &&
    (passwordTouched.new || passwordAttemptedSubmit)
      ? 'a nova senha deve ter pelo menos 8 caracteres.'
      : null;
  const confirmPasswordError =
    (confirmPassword.length === 0 || newPassword !== confirmPassword) &&
    (passwordTouched.confirm || passwordAttemptedSubmit)
      ? confirmPassword.length === 0
        ? 'repita a nova senha para confirmar.'
        : 'as senhas digitadas não coincidem.'
      : null;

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
      if (data.state) setStateCode(sanitizeStateCode(data.state));
      setCepNotice('endereço preenchido a partir do CEP.');
    } catch {
      setCepNotice('erro ao consultar o CEP. preencha manualmente.');
    } finally {
      setLookingUpCep(false);
    }
  }

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttemptedSubmit(true);
    setProfileError(null);
    setProfileSuccess(null);

    const invalidIds: string[] = [];
    if (name.trim().length < 2) invalidIds.push('profile-name');
    if (
      (isGuided && phoneDigits.length < 10) ||
      (phoneDigits.length > 0 && phoneDigits.length < 10)
    ) {
      invalidIds.push('profile-phone');
    }
    if (cpfIsInvalid) {
      invalidIds.push('profile-cpf');
    }

    if (invalidIds.includes('profile-name')) {
      setProfileError('informe seu nome completo antes de salvar.');
      focusFirstInvalidProfileField(invalidIds);
      return;
    }

    if (invalidIds.includes('profile-phone')) {
      setProfileError('informe um telefone/WhatsApp válido com DDD.');
      focusFirstInvalidProfileField(invalidIds);
      return;
    }

    if (cpfDigits.length > 0 && !isValidCpfClient(cpfDigits)) {
      setProfileError(
        'CPF inválido. confira os 11 dígitos ou deixe o campo em branco.',
      );
      focusFirstInvalidProfileField(invalidIds);
      return;
    }

    if (cpfIsInvalid) {
      setProfileError('informe um CPF válido para envio.');
      focusFirstInvalidProfileField(invalidIds);
      return;
    }

    if (hasAnyAddressField || requireAddress) {
      const missingAddressFields: string[] = [];
      if (zipCode.replace(/\D/g, '').length !== 8) {
        missingAddressFields.push('CEP');
        invalidIds.push('profile-zip');
      }
      if (street.trim().length < 2) {
        missingAddressFields.push('rua');
        invalidIds.push('profile-street');
      }
      if (number.trim().length < 1) {
        missingAddressFields.push('número');
        invalidIds.push('profile-number');
      }
      if (neighborhood.trim().length < 2) {
        missingAddressFields.push('bairro');
        invalidIds.push('profile-neighborhood');
      }
      if (city.trim().length < 2) {
        missingAddressFields.push('cidade');
        invalidIds.push('profile-city');
      }
      if (!/^[A-Z]{2}$/.test(stateCode.trim().toUpperCase())) {
        missingAddressFields.push('UF');
        invalidIds.push('profile-state');
      }

      if (missingAddressFields.length > 0) {
        setShowAddressSection(true);
        setProfileError(
          `para salvar o endereço, falta preencher: ${missingAddressFields.join(', ')}.`,
        );
        focusFirstInvalidProfileField(invalidIds);
        return;
      }
    }

    let willRedirect = false;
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
        willRedirect = true;
        setRedirecting(true);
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
      if (!willRedirect) {
        setSavingProfile(false);
      }
    }
  }

  async function handleSavePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordAttemptedSubmit(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    const invalidPasswordIds: string[] = [];
    if (hasPassword && !currentPassword.trim()) {
      invalidPasswordIds.push('current-password');
    }
    if (newPassword.length < 8) {
      invalidPasswordIds.push('new-password');
    }
    if (confirmPassword.length === 0 || newPassword !== confirmPassword) {
      invalidPasswordIds.push('confirm-new-password');
    }

    if (invalidPasswordIds.length > 0) {
      if (invalidPasswordIds[0] === 'current-password') {
        setPasswordError('informe sua senha atual para alterá-la.');
      } else if (invalidPasswordIds[0] === 'new-password') {
        setPasswordError('a nova senha deve ter pelo menos 8 caracteres.');
      } else {
        setPasswordError('as senhas digitadas não coincidem.');
      }
      focusFirstInvalidProfileField(invalidPasswordIds);
      return;
    }

    setSavingPassword(true);
    try {
      const response = await fetch('/api/users/me/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: hasPassword ? currentPassword : undefined,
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

      setHasPassword(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordTouched({});
      setPasswordAttemptedSubmit(false);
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
        noValidate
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
              autoComplete="name"
              required
              aria-invalid={nameInvalid}
              aria-describedby={nameError ? 'profile-name-error' : undefined}
              className={cn(nameInvalid && 'border-brand-terracota')}
              value={name}
              onBlur={() => markTouched('name')}
              onChange={(event) => setName(event.target.value)}
            />
            {nameError && (
              <p
                id="profile-name-error"
                role="alert"
                className="text-xs text-brand-terracota"
              >
                {nameError}
              </p>
            )}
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
              autoComplete="tel"
              required={isGuided}
              aria-invalid={phoneInvalid}
              aria-describedby={phoneError ? 'profile-phone-error' : undefined}
              placeholder="(31) 99999-9999"
              className={cn(phoneInvalid && 'border-brand-terracota')}
              value={phone}
              onBlur={() => markTouched('phone')}
              onChange={(event) => setPhone(formatPhoneMask(event.target.value))}
            />
            {phoneError && (
              <p
                id="profile-phone-error"
                role="alert"
                className="text-xs text-brand-terracota"
              >
                {phoneError}
              </p>
            )}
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
              inputMode="numeric"
              placeholder="000.000.000-00"
              required={isGuided && preferredFulfillment === 'shipping'}
              className={cn(cpfRequiredInvalid && 'border-brand-terracota')}
              aria-invalid={cpfRequiredInvalid}
              aria-describedby={cpfError ? 'profile-cpf-error' : undefined}
              value={cpf}
              onBlur={() => markTouched('cpf')}
              onChange={(event) => setCpf(formatCpfMask(event.target.value))}
            />
            {cpfError && (
              <p
                id="profile-cpf-error"
                role="alert"
                className="text-xs text-brand-terracota"
              >
                {cpfError}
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
                    'flex min-h-11 cursor-pointer flex-col gap-1 rounded-media border p-3.5 transition-colors active:bg-brand-areia/80 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-background',
                    selected
                      ? 'border-brand-terracota bg-brand-areia/60'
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
              className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-media px-2 text-left transition-colors hover:bg-surface-card active:bg-brand-areia focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                      inputMode="numeric"
                      autoComplete="postal-code"
                      required={requireAddress}
                      aria-invalid={zipInvalid}
                      aria-describedby={zipError ? 'profile-zip-error' : undefined}
                      placeholder="36400-000"
                      className={cn(zipInvalid && 'border-brand-terracota')}
                      value={zipCode}
                      onBlur={() => markTouched('zip')}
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
                  {zipError && (
                    <p
                      id="profile-zip-error"
                      role="alert"
                      className="text-xs text-brand-terracota"
                    >
                      {zipError}
                    </p>
                  )}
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
                    autoComplete="street-address"
                    required={requireAddress}
                    aria-invalid={streetInvalid}
                    aria-describedby={
                      streetError ? 'profile-street-error' : undefined
                    }
                    className={cn(streetInvalid && 'border-brand-terracota')}
                    value={street}
                    onBlur={() => markTouched('street')}
                    onChange={(event) => setStreet(event.target.value)}
                  />
                  {streetError && (
                    <p
                      id="profile-street-error"
                      role="alert"
                      className="text-xs text-brand-terracota"
                    >
                      {streetError}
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
                    htmlFor="profile-number"
                    className="block text-sm font-medium lowercase text-brand-cafe"
                  >
                    número
                  </label>
                  <Input
                    id="profile-number"
                    required={requireAddress}
                    aria-invalid={numberInvalid}
                    aria-describedby={
                      numberError ? 'profile-number-error' : undefined
                    }
                    className={cn(numberInvalid && 'border-brand-terracota')}
                    value={number}
                    onBlur={() => markTouched('number')}
                    onChange={(event) => setNumber(event.target.value)}
                  />
                  {numberError && (
                    <p
                      id="profile-number-error"
                      role="alert"
                      className="text-xs text-brand-terracota"
                    >
                      {numberError}
                    </p>
                  )}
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
                    aria-invalid={neighborhoodInvalid}
                    aria-describedby={
                      neighborhoodError
                        ? 'profile-neighborhood-error'
                        : undefined
                    }
                    className={cn(
                      neighborhoodInvalid && 'border-brand-terracota',
                    )}
                    value={neighborhood}
                    onBlur={() => markTouched('neighborhood')}
                    onChange={(event) => setNeighborhood(event.target.value)}
                  />
                  {neighborhoodError && (
                    <p
                      id="profile-neighborhood-error"
                      role="alert"
                      className="text-xs text-brand-terracota"
                    >
                      {neighborhoodError}
                    </p>
                  )}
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
                    autoComplete="address-level2"
                    required={requireAddress}
                    aria-invalid={cityInvalid}
                    aria-describedby={
                      cityError ? 'profile-city-error' : undefined
                    }
                    className={cn(cityInvalid && 'border-brand-terracota')}
                    value={city}
                    onBlur={() => markTouched('city')}
                    onChange={(event) => setCity(event.target.value)}
                  />
                  {cityError && (
                    <p
                      id="profile-city-error"
                      role="alert"
                      className="text-xs text-brand-terracota"
                    >
                      {cityError}
                    </p>
                  )}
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
                    autoComplete="address-level1"
                    required={requireAddress}
                    aria-invalid={stateInvalid}
                    aria-describedby={
                      stateError ? 'profile-state-error' : undefined
                    }
                    placeholder="MG"
                    className={cn(stateInvalid && 'border-brand-terracota')}
                    value={stateCode}
                    onBlur={() => markTouched('state')}
                    onChange={(event) =>
                      setStateCode(sanitizeStateCode(event.target.value))
                    }
                  />
                  {stateError && (
                    <p
                      id="profile-state-error"
                      role="alert"
                      className="text-xs text-brand-terracota"
                    >
                      {stateError}
                    </p>
                  )}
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
            <Button asChild variant="ghost">
              <Link href={skipHref}>deixar para depois</Link>
            </Button>
          )}
          <Button type="submit" disabled={savingProfile || redirecting}>
            {(savingProfile || redirecting) && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {redirecting
              ? 'redirecionando...'
              : savingProfile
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
            noValidate
            onSubmit={handleSavePassword}
            className="space-y-5 rounded-card border border-border-subtle bg-surface-white p-6 sm:p-8"
          >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-surface-card text-brand-terracota">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-light lowercase text-brand-cafe">
                {hasPassword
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
            {hasPassword && (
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
                  aria-invalid={Boolean(currentPasswordError)}
                  aria-describedby={
                    currentPasswordError ? 'current-password-error' : undefined
                  }
                  className={cn(
                    currentPasswordError && 'border-brand-terracota',
                  )}
                  value={currentPassword}
                  onBlur={() =>
                    setPasswordTouched((current) => ({
                      ...current,
                      current: true,
                    }))
                  }
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
                {currentPasswordError && (
                  <p
                    id="current-password-error"
                    role="alert"
                    className="text-xs text-brand-terracota"
                  >
                    {currentPasswordError}
                  </p>
                )}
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
                aria-invalid={Boolean(newPasswordError)}
                aria-describedby={
                  newPasswordError ? 'new-password-error' : undefined
                }
                className={cn(newPasswordError && 'border-brand-terracota')}
                placeholder="mínimo de 8 caracteres"
                value={newPassword}
                onBlur={() =>
                  setPasswordTouched((current) => ({ ...current, new: true }))
                }
                onChange={(event) => setNewPassword(event.target.value)}
              />
              {newPasswordError && (
                <p
                  id="new-password-error"
                  role="alert"
                  className="text-xs text-brand-terracota"
                >
                  {newPasswordError}
                </p>
              )}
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
                aria-invalid={Boolean(confirmPasswordError)}
                aria-describedby={
                  confirmPasswordError
                    ? 'confirm-new-password-error'
                    : undefined
                }
                className={cn(confirmPasswordError && 'border-brand-terracota')}
                placeholder="repita a nova senha"
                value={confirmPassword}
                onBlur={() =>
                  setPasswordTouched((current) => ({
                    ...current,
                    confirm: true,
                  }))
                }
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
              {confirmPasswordError && (
                <p
                  id="confirm-new-password-error"
                  role="alert"
                  className="text-xs text-brand-terracota"
                >
                  {confirmPasswordError}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="outline" disabled={savingPassword}>
              {savingPassword && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {savingPassword
                ? 'salvando senha...'
                : hasPassword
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

  return <ProfileEditor key={data.id} initialProfile={data} {...props} />;
}
