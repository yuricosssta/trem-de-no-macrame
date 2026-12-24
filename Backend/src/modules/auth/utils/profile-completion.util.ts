import { isValidCpf } from 'src/common/utils/cpf.util';
import type {
  IProfileCompletion,
  IUserAddress,
  IUserRecord,
  ProfileFieldKey,
} from 'src/modules/auth/interfaces/auth.interface';

export function isValidShippingAddress(
  address: IUserAddress | null | undefined,
): boolean {
  if (!address) {
    return false;
  }

  return (
    address.zipCode.replace(/\D/g, '').length === 8 &&
    address.street.trim().length >= 2 &&
    address.number.trim().length >= 1 &&
    address.neighborhood.trim().length >= 2 &&
    address.city.trim().length >= 2 &&
    /^[A-Z]{2}$/.test(address.state.trim().toUpperCase())
  );
}

export function evaluateProfileCompletion(
  record: Pick<IUserRecord, 'name' | 'phone' | 'cpf' | 'address'>,
): IProfileCompletion {
  const hasValidName = record.name.trim().length >= 2;
  const hasValidPhone = Boolean(
    record.phone && record.phone.replace(/\D/g, '').length >= 10,
  );
  const hasValidCpf = Boolean(record.cpf && isValidCpf(record.cpf));
  const hasValidAddress = isValidShippingAddress(record.address);

  const missingForPickup: ProfileFieldKey[] = [];
  if (!hasValidName) missingForPickup.push('name');
  if (!hasValidPhone) missingForPickup.push('phone');

  const missingForShipping: ProfileFieldKey[] = [...missingForPickup];
  if (!hasValidCpf) missingForShipping.push('cpf');
  if (!hasValidAddress) missingForShipping.push('address');

  return {
    hasBasicInfo: missingForPickup.length === 0,
    hasShippingInfo: missingForShipping.length === 0,
    missingForPickup,
    missingForShipping,
  };
}
