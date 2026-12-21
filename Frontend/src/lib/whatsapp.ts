export function getSanitizedWhatsappNumber(): string | null {
  const raw = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    return null;
  }
  return digits;
}

export function buildWhatsappUrl(message?: string): string | null {
  const digits = getSanitizedWhatsappNumber();
  if (!digits) return null;
  if (!message) {
    return `https://wa.me/${digits}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
