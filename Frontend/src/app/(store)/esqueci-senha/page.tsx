import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export default function EsqueciSenhaPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="space-y-6 rounded-card border border-border-subtle bg-surface-white p-7 sm:p-8">
        <div className="space-y-2">
          <Badge variant="areia">recuperação de acesso</Badge>
          <h1 className="font-display text-3xl font-light lowercase text-brand-cafe">
            esqueci minha senha
          </h1>
          <p className="text-sm leading-relaxed text-brand-cafe-muted">
            informe o e-mail da sua conta de cliente para receber um link seguro
            de criação ou redefinição de senha.
          </p>
        </div>

        <ForgotPasswordForm />
      </div>
    </div>
  );
}
