'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { useCart, useCartHydrated } from '@/components/shop-state';
import { formatBRL, parseBRL } from '@/lib/money';
import { distributeInstallments } from '@/lib/parcelamento';
import { productImageFor } from '@/lib/product-image';

const steps = ['Identificação', 'Endereço', 'Pagamento', 'Revisão'];
const requiredAddressFields = ['cep', 'street', 'number', 'neighborhood', 'city', 'state'] as const;

/** Data de hoje como calendário local (AAAA-MM-DD), para a Regra 2. */
function calendarToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export default function Checkout() {
  const router = useRouter();
  const { items, subtotal, clear } = useCart();
  const hydrated = useCartHydrated();
  const [step, setStep] = useState(1);
  const [method, setMethod] = useState<'PIX' | 'CARD' | 'CASH_ON_DELIVERY'>('PIX');
  const [installments, setInstallments] = useState(1);
  const [loading, setLoading] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [deliveryQuote, setDeliveryQuote] = useState<{ available: boolean; feeCents: number; message: string } | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '', email: '', phone: '', cep: '', street: '', number: '',
    complement: '', neighborhood: '', city: '', state: '', distanceKm: '3',
    notes: '', cashChange: '',
  });

  useEffect(() => {
    let active = true;
    fetch('/api/account', { cache: 'no-store' })
      .then(async (response) => {
        if (response.status === 401) return null;
        if (!response.ok) throw new Error('Não foi possível carregar seus dados salvos.');
        return response.json();
      })
      .then((data) => {
        if (!active || !data) return;
        const savedAddress = data.addresses?.[0];
        setForm((current) => ({
          ...current,
          name: data.user.name || current.name,
          email: data.user.email || current.email,
          phone: data.user.phone || current.phone,
          cep: savedAddress?.cep || current.cep,
          street: savedAddress?.street || current.street,
          number: savedAddress?.number || current.number,
          complement: savedAddress?.complement || current.complement,
          neighborhood: savedAddress?.neighborhood || current.neighborhood,
          city: savedAddress?.city || current.city,
          state: savedAddress?.state || current.state,
        }));
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar seus dados salvos.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const dist = Number(form.distanceKm);
    if (!Number.isFinite(dist) || dist < 0 || dist > 12) {
      Promise.resolve().then(() => {
        if (active) setDeliveryQuote(null);
      });
      return () => { active = false; };
    }
    fetch('/api/delivery/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ distanceKm: dist }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (active) {
          if (res.ok && data.available) {
            setDeliveryQuote(data);
          } else {
            setDeliveryQuote({ available: false, feeCents: 0, message: data.message || data.error });
          }
        }
      })
      .catch(() => {
        if (active) setDeliveryQuote(null);
      });
    return () => { active = false; };
  }, [form.distanceKm]);

  if (!hydrated) {
    return <main className="checkout-empty"><div className="form-card" aria-live="polite"><h1>Carregando seu carrinho...</h1></div></main>;
  }

  if (items.length === 0) {
    return <main className="checkout-empty"><div className="form-card"><h1>Seu carrinho está vazio.</h1><Link href="/cardapio" className="btn-primary">Voltar ao cardápio</Link></div></main>;
  }

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const handleCepChange = async (value: string) => {
    update('cep', value);
    const digits = value.replace(/\D/g, '');
    if (digits.length === 8) {
      setCepLoading(true);
      try {
        const res = await fetch(`/api/cep?cep=${digits}`);
        if (res.ok) {
          const data = await res.json();
          setForm((prev) => ({
            ...prev,
            cep: value,
            street: data.street || prev.street,
            neighborhood: data.neighborhood || prev.neighborhood,
            city: data.city || prev.city,
            state: data.state || prev.state,
          }));
        } else {
          // Falha/timeout do ViaCEP: o preenchimento manual continua disponível.
          const data = await res.json().catch(() => null);
          if (data?.error) setError(data.error);
        }
      } catch {
        setError('Não foi possível consultar o CEP agora. Preencha o endereço manualmente.');
      } finally {
        setCepLoading(false);
      }
    }
  };

  const currentDeliveryFee = deliveryQuote?.available ? deliveryQuote.feeCents : 0;
  const currentTotal = subtotal() + currentDeliveryFee;
  const cardInstallments = method === 'CARD' ? installments : 1;
  const installmentBreakdown = cardInstallments > 1 ? distributeInstallments(currentTotal, cardInstallments) : null;

  const continueToAddress = () => {
    const phoneDigits = form.phone.replace(/\D/g, '').length;
    if (!form.name.trim() || phoneDigits < 10 || phoneDigits > 15) {
      setError('Preencha nome e telefone válidos para continuar.');
      return;
    }
    const email = form.email.trim();
    if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Informe um e-mail válido para continuar.');
      return;
    }
    setError('');
    setStep(2);
  };

  const continueToPayment = () => {
    const missingAddressField = requiredAddressFields.some((key) => !form[key].trim());
    const distance = Number(form.distanceKm);
    if (missingAddressField || !Number.isFinite(distance) || distance < 0 || distance > 12) {
      setError('Preencha o endereço completo e uma distância estimada de até 12 km.');
      return;
    }
    setError('');
    setStep(3);
  };

  const continueToReview = () => {
    if (method === 'CASH_ON_DELIVERY' && form.cashChange.trim()) {
      const changeCents = parseBRL(form.cashChange);
      if (changeCents === null) {
        setError('Informe um valor de troco válido, como 50,00 ou R$ 100,00.');
        return;
      }
      if (changeCents < currentTotal) {
        setError(`O valor para troco deve ser maior ou igual ao total do pedido (${formatBRL(currentTotal)}).`);
        return;
      }
    }
    setError('');
    setStep(4);
  };

  const submit = async () => {
    if (loading) return;
    let changeCents: number | undefined;
    if (form.cashChange.trim()) {
      const parsedChange = parseBRL(form.cashChange);
      if (parsedChange === null) {
        setError('Informe um valor de troco válido, como 50,00 ou R$ 100,00.');
        return;
      }
      changeCents = parsedChange;
    }

    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: form.name,
          customerEmail: form.email,
          customerPhone: form.phone,
          fulfillmentType: 'DELIVERY',
          address: {
            cep: form.cep, street: form.street, number: form.number, complement: form.complement,
            neighborhood: form.neighborhood, city: form.city, state: form.state,
          },
          distanceKm: Number(form.distanceKm),
          paymentMethod: method,
          cashChangeForCents: changeCents,
          installments_count: method === 'CARD' ? installments : 1,
          purchased_on: calendarToday(),
          notes: form.notes,
          items: items.map((item) => ({ productId: item.id, quantity: item.quantity })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Não foi possível finalizar o pedido.');
        return;
      }
      clear();
      const review = data.order.status === 'PENDING' ? '&revisao=entrega' : '';
      const pix = data.payment?.pixCode ? `&pix=${encodeURIComponent(data.payment.pixCode)}` : '';
      const accessToken = data.accessToken ? `&token=${encodeURIComponent(data.accessToken)}` : '';
      router.push(`/pedidos?numero=${encodeURIComponent(data.order.publicNumber)}${accessToken}${review}${pix}`);
    } catch {
      setError('Não foi possível conectar ao servidor. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const changeCentsForReview = form.cashChange ? parseBRL(form.cashChange) : null;

  return (
    <main className="checkout-page">
      <div className="checkout-heading">
        <h1>Finalizar Pedido</h1>
        <div className="checkout-steps">
          {steps.map((label, index) => {
            const number = index + 1;
            return (
              <div key={label} className={`checkout-step ${step >= number ? 'current' : ''} ${step > number ? 'complete' : ''}`}>
                <span className="checkout-step-number">{step > number ? <Check size={14} /> : number}</span>
                <span>{label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <section className="checkout-layout">
        <div className="checkout-form-card">
          {step === 1 && <>
            <h2>Dados do Cliente</h2>
            <p className="checkout-helper">Preencha seus dados para receber atualizações sobre o pedido.</p>
            <div className="checkout-fields">
              <Field label="Nome completo" name="name" autoComplete="name" value={form.name} onChange={(value) => update('name', value)} required />
              <Field label="Telefone / WhatsApp" name="phone" type="tel" autoComplete="tel" inputMode="tel" value={form.phone} onChange={(value) => update('phone', value)} required />
              <Field label="E-mail" name="email" type="email" autoComplete="email" value={form.email} onChange={(value) => update('email', value)} required />
            </div>
            <p className="checkout-helper">Já tem cadastro? <Link className="text-wine underline" href="/conta">Entre na sua conta</Link> para preencher seus dados salvos.</p>
            {error && <p role="alert" className="checkout-error">{error}</p>}
            <button className="btn-primary checkout-continue" onClick={continueToAddress}>Continuar para o endereço</button>
          </>}
          {step === 2 && <>
            <h2>Endereço de Entrega</h2>
            <p className="checkout-helper">Informe onde deseja receber seu pedido.</p>
            <div className="checkout-fields">
              <div className="field">
                <label htmlFor="checkout-cep">CEP{cepLoading && <span className="text-xs text-wine ml-2 font-normal">(buscando endereço...)</span>}<span className="required-mark"> *</span></label>
                <input id="checkout-cep" name="postal-code" autoComplete="postal-code" inputMode="numeric" value={form.cep} onChange={(e) => handleCepChange(e.target.value)} required maxLength={9} placeholder="00000-000" />
              </div>
              <Field label="Rua" name="street" autoComplete="address-line1" value={form.street} onChange={(value) => update('street', value)} required />
              <Field label="Número" name="number" autoComplete="off" inputMode="numeric" value={form.number} onChange={(value) => update('number', value)} required />
              <Field label="Complemento" name="complement" autoComplete="address-line2" value={form.complement} onChange={(value) => update('complement', value)} />
              <Field label="Bairro" name="neighborhood" autoComplete="address-level3" value={form.neighborhood} onChange={(value) => update('neighborhood', value)} required />
              <Field label="Cidade" name="city" autoComplete="address-level2" value={form.city} onChange={(value) => update('city', value)} required />
              <Field label="Estado (UF)" name="state" autoComplete="address-level1" value={form.state} onChange={(value) => update('state', value)} required />
              <div className="field">
                <label>Distância estimada (km)<span className="required-mark"> *</span></label>
                <input type="number" name="distance-km" autoComplete="off" step="0.5" min="0" max="12" value={form.distanceKm} onChange={(e) => update('distanceKm', e.target.value)} required />
                {deliveryQuote && <small className={deliveryQuote.available ? "text-green-700" : "text-red"}>{deliveryQuote.message}</small>}
              </div>
            </div>
            <p className="checkout-helper">A taxa de entrega é baseada na distância até nossa loja em Campo Grande e será conferida antes do envio.</p>
            {error && <p role="alert" className="checkout-error">{error}</p>}
            <div className="checkout-actions"><button className="btn-secondary" onClick={() => setStep(1)}>Voltar</button><button className="btn-primary" onClick={continueToPayment}>Continuar para pagamento</button></div>
          </>}
          {step === 3 && <>
            <h2>Forma de Pagamento</h2>
            <p className="checkout-helper">Selecione como deseja pagar o pedido.</p>
            <div className="payment-options">
              {([['PIX', 'PIX', 'Pague pelo app do seu banco'], ['CARD', 'Cartão', 'Combine o pagamento na entrega'], ['CASH_ON_DELIVERY', 'Dinheiro', 'Pague em dinheiro ao receber']] as const).map(([value, label, description]) => (
                <button key={value} type="button" className={`payment-option ${method === value ? 'selected' : ''}`} onClick={() => setMethod(value)}>
                  <span className="payment-radio">{method === value && <span />}</span>
                  <span><b>{label}</b><small>{description}</small></span>
                </button>
              ))}
            </div>
            {method === 'PIX' && (
              <div className="pix-info">
                <p>Envie o PIX para: <strong>21994403746</strong></p>
                <p>Após a confirmação do pagamento, seu pedido será processado.</p>
              </div>
            )}
            {method === 'CASH_ON_DELIVERY' && (
              <div className="field checkout-change-field">
                <label htmlFor="checkout-change">Precisa de troco para quanto?</label>
                <input id="checkout-change" name="cash-change" autoComplete="off" inputMode="decimal" value={form.cashChange} onChange={(event) => update('cashChange', event.target.value)} placeholder="Ex: R$ 50,00 ou 100" />
                <small className="text-brown/60">Informe o valor total da nota que você usará para pagar.</small>
              </div>
            )}
            {method === 'CARD' && (
              <div className="field">
                <label htmlFor="checkout-installments">Parcelas no cartão</label>
                <select
                  id="checkout-installments"
                  name="installments"
                  value={installments}
                  onChange={(event) => setInstallments(Number(event.target.value))}
                >
                  {Array.from({ length: 12 }, (_, index) => index + 1).map((count) => (
                    <option key={count} value={count}>
                      {count}× {count === 1 ? 'à vista' : `de ${formatBRL(Math.floor(currentTotal / count))}`}
                    </option>
                  ))}
                </select>
                <small className="text-brown/60">
                  O centavo quebrado entra na 1ª parcela e a soma bate exatamente com o total.
                </small>
              </div>
            )}
            <div className="field checkout-notes"><label>Observações do pedido</label><textarea name="notes" autoComplete="off" rows={3} value={form.notes} onChange={(event) => update('notes', event.target.value)} maxLength={500} /></div>
            {error && <p role="alert" className="checkout-error">{error}</p>}
            <div className="checkout-actions"><button className="btn-secondary" onClick={() => setStep(2)}>Voltar</button><button className="btn-primary" onClick={continueToReview}>Revisar pedido</button></div>
          </>}
          {step === 4 && <>
            <h2>Revise seu Pedido</h2>
            <p className="checkout-helper">Confira os dados antes de confirmar.</p>
            <div className="checkout-review">
              <b>{form.name}</b><span>{form.phone} · {form.email}</span>
              <span>{form.street}, {form.number} · {form.neighborhood}</span>
              <span>{form.city}/{form.state} · {form.cep}</span>
              <span>Pagamento: {method === 'CASH_ON_DELIVERY' ? `Dinheiro ${changeCentsForReview !== null ? `(Troco para ${formatBRL(changeCentsForReview)})` : '(Sem troco)'}` : method}</span>
              {installmentBreakdown && (
                <span>
                  Parcelamento: 1ª {formatBRL(installmentBreakdown[0])}
                  {installmentBreakdown.length > 1 && ` + ${installmentBreakdown.length - 1}× ${formatBRL(installmentBreakdown[1])}`}
                  {` · ${installmentBreakdown.length}× no total · ${formatBRL(currentTotal)}`}
                </span>
              )}
              {deliveryQuote?.available && <span>Taxa estimada de entrega: {formatBRL(deliveryQuote.feeCents)} ({form.distanceKm} km)</span>}
            </div>
            {error && <p role="alert" className="checkout-error">{error}</p>}
            <div className="checkout-actions"><button className="btn-secondary" onClick={() => setStep(3)}>Voltar</button><button disabled={loading} className="btn-primary" onClick={submit}>{loading ? 'Finalizando...' : 'Finalizar Pedido'}</button></div>
          </>}
        </div>
        <aside className="checkout-summary">
          <h2>Resumo do Pedido</h2>
          {items.map((item) => (
            <div className="checkout-summary-item" key={item.id}>
              <Image src={productImageFor(item)} alt={item.name} width={50} height={50} className="object-cover" />
              <div><b>{item.name}</b><span>{item.quantity} × {formatBRL(item.priceCents)}</span></div>
              <strong>{formatBRL(item.quantity * item.priceCents)}</strong>
            </div>
          ))}
          <div className="checkout-summary-line"><span>Subtotal</span><b>{formatBRL(subtotal())}</b></div>
          <div className="checkout-summary-line">
            <span>Entrega</span>
            <b>{deliveryQuote ? (deliveryQuote.available ? formatBRL(deliveryQuote.feeCents) : 'Indisponível') : 'A calcular'}</b>
          </div>
          <div className="checkout-summary-total"><span>Total</span><b>{formatBRL(currentTotal)}</b></div>
          <p>🔒 Seus dados são protegidos e usados apenas para o pedido.</p>
        </aside>
      </section>
    </main>
  );
}

function Field({
  label, value, onChange, required = false, type = 'text', name, autoComplete, inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
  name?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'tel' | 'email' | 'numeric' | 'decimal';
}) {
  return (
    <div className="field">
      <label>{label}{required && <span className="required-mark"> *</span>}</label>
      <input
        type={type}
        name={name}
        autoComplete={autoComplete}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
      />
    </div>
  );
}
