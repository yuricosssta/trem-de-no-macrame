import type { FulfillmentPreference } from '@/features/auth/types/auth.types';

export function formatPhoneMask(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length >= 12 && digits.length <= 14 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  if ((digits.length === 11 || digits.length === 12) && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  digits = digits.slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function sanitizeStateCode(raw: string): string {
  return raw.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2);
}

export function formatCpfMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function formatZipMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function isValidCpfClient(raw: string): boolean {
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

export function isAddressCompleteClient(addr: {
  zipCode: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
}): boolean {
  return (
    addr.zipCode.replace(/\D/g, '').length === 8 &&
    addr.street.trim().length >= 2 &&
    addr.number.trim().length >= 1 &&
    addr.neighborhood.trim().length >= 2 &&
    addr.city.trim().length >= 2 &&
    /^[A-Z]{2}$/.test(addr.state.trim().toUpperCase())
  );
}

export const FULFILLMENT_OPTIONS: Array<{
  value: FulfillmentPreference;
  label: string;
  detail: string;
  helper: string;
}> = [
  {
    value: 'pickup_lafaiete',
    label: 'retirada em Conselheiro Lafaiete (MG)',
    detail: 'sem frete · combinamos horário',
    helper: 'combinamos horário e ponto pelo WhatsApp.',
  },
  {
    value: 'pickup_congonhas',
    label: 'retirada em Congonhas (MG)',
    detail: 'entrega regional combinada',
    helper: 'ideal para quem está pela região.',
  },
  {
    value: 'shipping',
    label: 'envio para todo o Brasil',
    detail: 'cálculo de frete no atendimento',
    helper: 'usaremos seu endereço abaixo como referência.',
  },
];
