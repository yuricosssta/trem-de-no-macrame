export function normalizeCpf(value: string): string {
  return value.replace(/\D/g, '');
}

export function isValidCpf(value: string): boolean {
  const digits = normalizeCpf(value);
  if (digits.length !== 11) {
    return false;
  }

  if (/^(\d)\1{10}$/.test(digits)) {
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
