'use client';

import Link from 'next/link';
import { Suspense, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function RecoveryFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const requestReset = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const response = await fetch('/api/admin/recovery/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'Não foi possível solicitar a recuperação.');
        return;
      }
      setMessage(
        data.message || 'Se o e-mail estiver autorizado, enviamos o link de recuperação.',
      );
      setEmail('');
    } catch {
      setError('Não foi possível conectar ao servidor. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const confirmReset = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (newPassword !== confirmPassword) {
      setError('A confirmação de senha não confere.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/admin/recovery/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'Não foi possível redefinir a senha.');
        return;
      }
      setMessage('Senha redefinida com sucesso! Redirecionando para o login...');
      setTimeout(() => {
        router.push('/admin/login');
        router.refresh();
      }, 1500);
    } catch {
      setError('Não foi possível conectar ao servidor. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (token) {
    return (
      <form onSubmit={confirmReset} className="form-card mx-auto max-w-md space-y-4">
        <div className="text-sm text-red">TRIO SABORES</div>
        <h1 className="font-serif text-3xl text-wine">Criar nova senha</h1>
        <p className="text-sm text-brown/75">
          Defina uma nova senha de acesso para o painel administrativo (mínimo 8 caracteres).
        </p>
        <div className="field">
          <label htmlFor="new-admin-password">Nova senha</label>
          <input
            id="new-admin-password"
            type="password"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="confirm-admin-password">Confirmar nova senha</label>
          <input
            id="confirm-admin-password"
            type="password"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-sm text-[#225c25]">
            {message}
          </p>
        )}
        <button disabled={loading} className="btn-primary w-full">
          {loading ? 'Salvando...' : 'Salvar nova senha'}
        </button>
        <div className="pt-1 text-center">
          <Link href="/admin/login" className="text-link">
            Voltar para o login
          </Link>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={requestReset} className="form-card mx-auto max-w-md space-y-4">
      <div className="text-sm text-red">TRIO SABORES</div>
      <h1 className="font-serif text-3xl text-wine">Recuperar senha do admin</h1>
      <p className="text-sm text-brown/75">
        Informe um dos 2 e-mails cadastrados nas configurações do painel para receber o link de redefinição.
      </p>
      <div className="field">
        <label htmlFor="recovery-email">E-mail autorizado</label>
        <input
          id="recovery-email"
          type="email"
          autoComplete="email"
          placeholder="seu-email@gmail.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-[#225c25]">
          {message}
        </p>
      )}
      <button disabled={loading} className="btn-primary w-full">
        {loading ? 'Enviando...' : 'Enviar link de recuperação'}
      </button>
      <div className="pt-1 text-center">
        <Link href="/admin/login" className="text-link">
          Voltar para o login
        </Link>
      </div>
    </form>
  );
}

export default function AdminRecoveryPage() {
  return (
    <main className="min-h-[70vh] bg-[#f5f1e9] px-5 py-16">
      <Suspense fallback={<div className="form-card mx-auto max-w-md text-sm text-brown/70">Carregando...</div>}>
        <RecoveryFormContent />
      </Suspense>
    </main>
  );
}
