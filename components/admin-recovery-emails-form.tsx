'use client';

import { useState, type FormEvent } from 'react';

export function AdminRecoveryEmailsForm({
  initialEmails,
  smtpConfigured,
}: {
  initialEmails: string[];
  smtpConfigured: boolean;
}) {
  const [email1, setEmail1] = useState(initialEmails[0] ?? '');
  const [email2, setEmail2] = useState(initialEmails[1] ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const response = await fetch('/api/admin/recovery-emails', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails: [email1, email2] }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'Não foi possível salvar os e-mails de recuperação.');
        return;
      }
      setEmail1(data.emails?.[0] ?? '');
      setEmail2(data.emails?.[1] ?? '');
      setSuccess(
        data.emails?.length
          ? 'E-mails de recuperação salvos com sucesso.'
          : 'E-mails de recuperação removidos.',
      );
    } catch {
      setError('Não foi possível conectar ao servidor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="form-card mt-8">
      <h2 className="font-serif text-2xl text-wine">E-mails de recuperação de senha (máx. 2)</h2>
      <p className="mt-2 text-sm text-brown/75">
        Cadastre até <strong>2 e-mails autorizados</strong> (por exemplo, o seu e o do operador da loja).
        Caso alguém esqueça a senha do painel, apenas esses e-mails poderão receber o link de redefinição.
      </p>
      {!smtpConfigured && (
        <p className="mt-3 rounded-lg border border-gold/50 bg-[#fff8e8] px-3.5 py-2.5 text-xs text-brown">
          <strong>Atenção:</strong> o envio de e-mail via Gmail ainda não está ativo neste ambiente.
          Configure <code>SMTP_USER</code> e <code>SMTP_PASS</code> (Senha de App do Gmail) nas variáveis da Vercel para que os links cheguem por e-mail.
        </p>
      )}
      <form onSubmit={submit} className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="field">
          <label htmlFor="recovery-email-1">E-mail de recuperação 1 (responsável técnico)</label>
          <input
            id="recovery-email-1"
            type="email"
            value={email1}
            onChange={(event) => setEmail1(event.target.value)}
            placeholder="seu-email@gmail.com"
            autoComplete="email"
          />
        </div>
        <div className="field">
          <label htmlFor="recovery-email-2">E-mail de recuperação 2 (operador da loja)</label>
          <input
            id="recovery-email-2"
            type="email"
            value={email2}
            onChange={(event) => setEmail2(event.target.value)}
            placeholder="operador@gmail.com"
            autoComplete="email"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red md:col-span-2">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="text-sm text-[#225c25] md:col-span-2">
            {success}
          </p>
        )}
        <div className="md:col-span-2">
          <button disabled={saving} className="btn-primary">
            {saving ? 'Salvando...' : 'Salvar e-mails de recuperação'}
          </button>
        </div>
      </form>
    </section>
  );
}
