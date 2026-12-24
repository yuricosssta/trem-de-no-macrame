import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

interface RedefinirSenhaPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function RedefinirSenhaPage({
  searchParams,
}: RedefinirSenhaPageProps) {
  const params = await searchParams;
  const token = (params.token ?? '').trim();

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-7 sm:p-8">
        <div className="space-y-2">
          <Badge variant="oliva">nova senha</Badge>
          <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
            redefinir senha
          </h1>
          <p className="text-sm leading-relaxed text-brand-cafe-muted">
            escolha uma nova senha com pelo menos 8 caracteres para acessar sua
            conta de cliente com e-mail.
          </p>
        </div>

        <ResetPasswordForm token={token} />
      </div>
    </div>
  );
}
