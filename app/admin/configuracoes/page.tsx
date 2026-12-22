import { redirect } from 'next/navigation';
import { AdminPasswordForm } from '@/components/admin-password-form';
import { AdminRecoveryEmailsForm } from '@/components/admin-recovery-emails-form';
import { getAdminRecoveryEmails, isSmtpConfigured } from '@/lib/admin-recovery';
import { verifyAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatBRL } from '@/lib/money';

export default async function Config() {
  const admin = await verifyAdmin(true);
  if (!admin) redirect('/admin/login');
  const [rules, recoveryEmails] = await Promise.all([
    db.deliveryRule.findMany({ orderBy: { minKm: 'asc' } }),
    getAdminRecoveryEmails(),
  ]);

  return (
    <main className="admin-dashboard">
      <div className="admin-page-title">
        <div>
          <span>SISTEMA</span>
          <h1>Configurações</h1>
        </div>
        <p>Taxas de entrega, recuperação de acesso e segurança da conta</p>
      </div>
      <div className="space-y-4">
        {!admin.mustChangePassword && (
          <section className="admin-dashboard-card">
            <div className="admin-card-heading">
              <div>
                <h2>Taxas de entrega</h2>
                <p>Faixas de distância ativas no cálculo do frete</p>
              </div>
            </div>
            <div className="mt-4 divide-y divide-[#f2eeeb]">
              {rules.map((rule) => (
                <div key={rule.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
                  <span>
                    {Number(rule.minKm).toFixed(2)} km até {Number(rule.maxKm).toFixed(2)} km
                  </span>
                  <span className="font-semibold">
                    Base {formatBRL(rule.baseFeeCents)} + {formatBRL(rule.extraFeeCentsPerKm)}/km
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
        <AdminRecoveryEmailsForm initialEmails={recoveryEmails} smtpConfigured={isSmtpConfigured()} />
        <AdminPasswordForm required={admin.mustChangePassword} />
      </div>
    </main>
  );
}
