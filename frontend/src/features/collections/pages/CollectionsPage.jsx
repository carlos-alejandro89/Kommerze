import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, ArrowLeft, Banknote, Check, CheckCircle2, ChevronRight,
  CirclePlus, Clock3, CreditCard, Eye, FileCheck2, FileText, History, Info, Landmark, Mail, Phone, Printer,
  ReceiptText, RefreshCw, Search, Send, ShieldCheck, Sparkles, UserRound,
  WalletCards, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { usePosService } from '@/features/pos/usePosService';
import { useAuth } from '@/providers/AuthProvider';
import { cn } from '@/lib/utils';
import { ModalVerTransaccion } from '@/features/history/components/ModalVerTransaccion';

const money = value => Number(value || 0).toLocaleString('es-MX', {
  style: 'currency', currency: 'MXN', minimumFractionDigits: 2,
});
const date = value => value ? new Date(value).toLocaleDateString('es-MX', {
  day: '2-digit', month: 'short', year: 'numeric',
}) : '—';
const valueOf = (object, camel, pascal) => object?.[camel] ?? object?.[pascal];
const formValue = (form, field) => form?.[field] ?? form?.[field[0].toUpperCase() + field.slice(1)];

function ViewToolbar({ title, subtitle, onBack, actions }) {
  return <div className="flex shrink-0 items-center justify-between gap-4">
    <div className="flex min-w-0 items-center gap-3">
      {onBack && <button type="button" onClick={onBack} className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-background/70 text-muted-foreground transition hover:bg-muted hover:text-foreground" aria-label="Volver"><ArrowLeft className="size-4" /></button>}
      <div className="min-w-0"><h1 className="truncate text-base font-bold tracking-[-.02em] text-foreground">{title}</h1>{subtitle && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{subtitle}</p>}</div>
    </div>
    {actions && <div className="flex shrink-0 items-center gap-3">{actions}</div>}
  </div>;
}

function MetricCard({ label, value, detail, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    red: 'bg-red-500/10 text-red-600 dark:text-red-400',
    green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  };
  return <div className="flex items-center gap-4 rounded-2xl border border-[#e0e9f5] bg-white/90 p-4 shadow-[0_14px_35px_-30px_rgba(26,68,130,.7)] dark:border-white/10 dark:bg-white/[.055]">
    <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-[14px]', tones[tone])}><Icon className="size-5" /></span>
    <div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-[.07em] text-muted-foreground">{label}</p><p className="mt-0.5 truncate text-xl font-bold tracking-[-.025em]">{value}</p>{detail && <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{detail}</p>}</div>
  </div>;
}

function DashboardView({ dashboard, loading, error, query, setQuery, reload, openClient }) {
  const clients = valueOf(dashboard, 'clientes', 'Clientes') || [];
  const filtered = useMemo(() => clients.filter(client => {
    const needle = query.trim().toLowerCase();
    return !needle || [valueOf(client, 'nombre', 'Nombre'), valueOf(client, 'telefono', 'Telefono'), valueOf(client, 'correo', 'Correo')]
      .some(item => String(item || '').toLowerCase().includes(needle));
  }), [clients, query]);

  return <div className="flex h-full min-h-0 flex-col gap-4">
    <div className="flex shrink-0 justify-end"><button type="button" onClick={reload} disabled={loading} className="flex h-10 items-center gap-2 rounded-xl border border-border/70 bg-background/70 px-4 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-50"><RefreshCw className={cn('size-4', loading && 'animate-spin')} /> Actualizar</button></div>
    <div className="grid shrink-0 grid-cols-2 gap-3 xl:grid-cols-4">
      <MetricCard label="Por cobrar" value={money(valueOf(dashboard, 'totalPorCobrar', 'TotalPorCobrar'))} detail="Saldo pendiente total" icon={WalletCards} />
      <MetricCard label="Saldo vencido" value={money(valueOf(dashboard, 'totalVencido', 'TotalVencido'))} detail="Requiere seguimiento" icon={Clock3} tone="red" />
      <MetricCard label="Cobrado hoy" value={money(valueOf(dashboard, 'cobradoHoy', 'CobradoHoy'))} detail="Cobros no cancelados" icon={Banknote} tone="green" />
      <MetricCard label="Clientes pendientes" value={clients.length} detail="Con saldo o saldo a favor" icon={UserRound} tone="violet" />
    </div>
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#dfe8f4] bg-white/80 shadow-[0_16px_38px_-34px_rgba(20,54,110,.55)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[.045]">
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border/70 px-5 py-4">
        <div><h2 className="text-base font-bold">Clientes con cuentas pendientes</h2><p className="mt-0.5 text-xs text-muted-foreground">Selecciona un cliente para consultar su estado de cuenta</p></div>
        <div className="relative w-full max-w-sm"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6883aa]" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar cliente…" className="h-10 w-full rounded-xl border border-[#dce6f4] bg-[#f8fbff] pl-10 pr-3 text-sm outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/[.05]" /></div>
      </div>
      {error ? <div className="m-auto flex max-w-md flex-col items-center p-8 text-center"><span className="flex size-12 items-center justify-center rounded-2xl bg-red-500/10"><AlertCircle className="size-6 text-red-500" /></span><h3 className="mt-3 font-bold">No se pudo consultar la cobranza</h3><p className="mt-1 text-xs text-muted-foreground">{error}</p><button onClick={reload} className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Reintentar</button></div>
        : loading ? <div className="grid grid-cols-1 gap-3 overflow-auto p-5 lg:grid-cols-2">{Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-[110px] animate-pulse rounded-2xl bg-muted/65" />)}</div>
        : filtered.length === 0 ? <div className="m-auto text-center"><UserRound className="mx-auto size-10 text-muted-foreground/40" /><p className="mt-3 text-sm font-semibold">No hay clientes pendientes</p><p className="mt-1 text-xs text-muted-foreground">Las ventas a crédito aparecerán aquí.</p></div>
        : <div className="grid grid-cols-1 gap-3 overflow-auto p-5 lg:grid-cols-2 2xl:grid-cols-3">{filtered.map(client => <button key={valueOf(client, 'clienteGuid', 'ClienteGuid')} onClick={() => openClient(client)} className="group flex min-h-[112px] items-center gap-4 rounded-2xl border border-[#e1e9f4] bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_18px_35px_-28px_rgba(8,91,205,.7)] dark:border-white/10 dark:bg-white/[.045]">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600"><UserRound className="size-6" /></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{valueOf(client, 'nombre', 'Nombre')}</span><span className="mt-1 block truncate text-[11px] text-muted-foreground">{valueOf(client, 'telefono', 'Telefono') || valueOf(client, 'correo', 'Correo') || 'Sin datos de contacto'}</span><span className="mt-2 flex gap-3 text-[10px]"><span className="font-semibold text-red-500">Vencido {money(valueOf(client, 'saldoVencido', 'SaldoVencido'))}</span><span className="text-muted-foreground">{valueOf(client, 'cuentasAbiertas', 'CuentasAbiertas')} cuentas</span></span></span>
          <span className="text-right"><span className="block text-base font-bold text-[#0b55bb] dark:text-blue-400">{money(valueOf(client, 'saldo', 'Saldo'))}</span><span className="text-[10px] text-muted-foreground">Saldo pendiente</span><ChevronRight className="ml-auto mt-2 size-4 text-blue-500 transition group-hover:translate-x-0.5" /></span>
        </button>)}</div>}
    </section>
  </div>;
}

function BalanceStrip({ client }) {
  const items = [
    ['Saldo pendiente', valueOf(client, 'saldo', 'Saldo')],
    ['Saldo vencido', valueOf(client, 'saldoVencido', 'SaldoVencido')],
    ['Crédito disponible', valueOf(client, 'creditoDisponible', 'CreditoDisponible')],
  ];
  return <div className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border/70 bg-[#f8fbff] px-3 py-3 dark:bg-white/[.035]">{items.map(([label, value]) => <div key={label} className="px-4 text-center"><p className="text-base font-bold text-foreground">{money(value)}</p><p className="mt-1 text-[10px] text-muted-foreground">{label}</p></div>)}</div>;
}

function AccountCard({ account, client, onHistory, onSale }) {
  const blocked = valueOf(account, 'bloqueada', 'Bloqueada');
  const invoiced = valueOf(account, 'facturada', 'Facturada');
  return <article className="group flex w-full items-center gap-4 rounded-2xl border border-[#e0e8f3] bg-white px-5 py-4 text-left shadow-[0_12px_28px_-27px_rgba(25,64,120,.7)] transition hover:border-blue-300 hover:shadow-[0_16px_32px_-26px_rgba(8,87,196,.65)] dark:border-white/10 dark:bg-white/[.045]">
    <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-blue-500/10 text-blue-600"><ReceiptText className="size-5" /></span>
    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-bold">Folio {String(valueOf(account, 'folio', 'Folio') || 0).padStart(6, '0')}</p><span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide', invoiced ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600' : 'border-slate-300/70 bg-slate-500/[.07] text-slate-500')}><FileCheck2 className="size-3" />{invoiced ? 'Facturada' : 'Sin facturar'}</span></div><p className="mt-1 text-xs text-muted-foreground">Vence {date(valueOf(account, 'fechaVencimiento', 'FechaVencimiento'))}</p><div className="mt-3 flex flex-wrap gap-2"><div className="rounded-lg bg-slate-500/[.06] px-3 py-2"><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Original</p><p className="mt-0.5 text-sm font-bold text-foreground">{money(valueOf(account, 'importeOriginal', 'ImporteOriginal'))}</p></div><div className="rounded-lg bg-emerald-500/[.08] px-3 py-2"><p className="text-[9px] font-bold uppercase tracking-wider text-emerald-600/80">Abonado</p><p className="mt-0.5 text-sm font-bold text-emerald-600">{money(valueOf(account, 'importeAbonado', 'ImporteAbonado'))}</p></div><div className="rounded-lg bg-blue-500/[.08] px-3 py-2"><p className="text-[9px] font-bold uppercase tracking-wider text-blue-600/80">Saldo pendiente</p><p className="mt-0.5 text-sm font-bold text-blue-600">{money(valueOf(account, 'saldo', 'Saldo'))}</p></div></div></div>
    <div className="flex shrink-0 flex-col items-end"><span className={cn('inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold', blocked ? 'bg-amber-500/10 text-amber-600' : 'bg-blue-500/10 text-blue-600')}>{blocked ? 'En aclaración' : valueOf(account, 'estatus', 'Estatus')}</span><div className="mt-3 flex items-center gap-1.5"><button type="button" onClick={() => onSale(account, client)} className="flex h-8 items-center gap-1.5 rounded-lg border border-border/70 px-2.5 text-[10px] font-semibold text-foreground transition hover:border-blue-300 hover:bg-blue-500/[.05] hover:text-blue-600"><Eye className="size-3.5" /> Ver venta</button><button type="button" onClick={() => onHistory(account)} className="flex h-8 items-center gap-1.5 rounded-lg border border-border/70 px-2.5 text-[10px] font-semibold text-foreground transition hover:border-blue-300 hover:bg-blue-500/[.05] hover:text-blue-600"><History className="size-3.5" /> Historial de pagos</button></div></div>
  </article>;
}

function ClientDetailView({ detail, onBack, onRegister, onAccount, onSale, canRegister }) {
  const client = valueOf(detail, 'cliente', 'Cliente');
  const accounts = valueOf(detail, 'cuentas', 'Cuentas') || [];
  return <div className="flex h-full min-h-0 flex-col gap-4">
    <ViewToolbar title="Estado de cuenta" subtitle={valueOf(client, 'nombre', 'Nombre')} onBack={onBack} actions={<div className="hidden min-w-[490px] xl:block"><BalanceStrip client={client} /></div>} />
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#dfe8f4] bg-white/80 shadow-[0_16px_38px_-34px_rgba(20,54,110,.55)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[.04]">
      <div className="flex shrink-0 items-center gap-5 border-b px-6 py-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600"><UserRound className="size-6" /></span>
        <div className="min-w-0 flex-1"><h2 className="truncate text-base font-bold">{valueOf(client, 'nombre', 'Nombre')}</h2><div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted-foreground">{valueOf(client, 'telefono', 'Telefono') && <span className="flex items-center gap-1.5"><Phone className="size-3.5" />{valueOf(client, 'telefono', 'Telefono')}</span>}{valueOf(client, 'correo', 'Correo') && <span className="flex items-center gap-1.5"><Mail className="size-3.5" />{valueOf(client, 'correo', 'Correo')}</span>}<span>Límite {money(valueOf(client, 'limiteCredito', 'LimiteCredito'))}</span></div></div>
        <button disabled={!canRegister} onClick={onRegister} className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1267e8] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0e5bcf] disabled:opacity-45"><Banknote className="size-4" /> Registrar cobro</button>
      </div>
      <div className="flex items-center justify-between border-b bg-[#f8fbff] px-6 py-3 dark:bg-white/[.025]"><div><h3 className="text-sm font-bold">Cuentas pendientes</h3><p className="text-[11px] text-muted-foreground">Haz clic en una venta para consultar sus abonos</p></div><span className="rounded-lg bg-blue-500/10 px-2.5 py-1 text-xs font-bold text-blue-600">{accounts.length}</span></div>
      <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-3 overflow-auto bg-[#f8fbff]/65 p-5 xl:grid-cols-2 dark:bg-transparent">{accounts.map(account => <AccountCard key={valueOf(account, 'cuentaGuid', 'CuentaGuid')} account={account} client={client} onHistory={onAccount} onSale={onSale} />)}{accounts.length === 0 && <div className="col-span-full flex h-full flex-col items-center justify-center text-center"><CheckCircle2 className="size-10 text-emerald-500" /><p className="mt-3 font-semibold">Sin cuentas pendientes</p></div>}</div>
    </div>
  </div>;
}

function AccountHistoryDialog({ account, onClose }) {
  const payments = valueOf(account, 'abonos', 'Abonos') || [];
  return <div className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[2px]" onMouseDown={event => event.target === event.currentTarget && onClose()}><div className="w-full max-w-xl overflow-hidden rounded-2xl border bg-background shadow-2xl">
    <div className="flex items-center justify-between border-b px-6 py-5"><div><h2 className="text-lg font-bold">Folio {String(valueOf(account, 'folio', 'Folio') || 0).padStart(6, '0')}</h2><p className="mt-1 text-xs text-muted-foreground">Historial de abonos de la venta</p></div><button onClick={onClose} className="flex size-9 items-center justify-center rounded-xl hover:bg-muted"><X className="size-5" /></button></div>
    <div className="grid grid-cols-3 divide-x border-b bg-[#f7faff] px-4 py-4 text-center dark:bg-white/[.035]"><div><p className="text-xs text-muted-foreground">Original</p><strong>{money(valueOf(account, 'importeOriginal', 'ImporteOriginal'))}</strong></div><div><p className="text-xs text-muted-foreground">Abonado</p><strong className="text-emerald-600">{money(valueOf(account, 'importeAbonado', 'ImporteAbonado'))}</strong></div><div><p className="text-xs text-muted-foreground">Pendiente</p><strong>{money(valueOf(account, 'saldo', 'Saldo'))}</strong></div></div>
    <div className="max-h-[420px] overflow-auto p-5">{payments.length ? <div className="space-y-3">{payments.map(payment => <div key={valueOf(payment, 'cobroGuid', 'CobroGuid')} className="flex items-center gap-4 rounded-2xl border p-4"><span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><Banknote className="size-5" /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{date(valueOf(payment, 'fecha', 'Fecha'))}</p><p className="mt-1 truncate text-[11px] text-muted-foreground">{valueOf(payment, 'formasPago', 'FormasPago') || 'Forma de pago'}{valueOf(payment, 'referencia', 'Referencia') ? ` · ${valueOf(payment, 'referencia', 'Referencia')}` : ''}</p><p className="mt-1 text-[10px] text-muted-foreground">{valueOf(payment, 'usuarioNombre', 'UsuarioNombre')}</p></div><strong className="text-emerald-600">+{money(valueOf(payment, 'montoAplicado', 'MontoAplicado'))}</strong></div>)}</div> : <div className="py-12 text-center"><ReceiptText className="mx-auto size-9 text-muted-foreground/35" /><p className="mt-3 text-sm font-semibold">Aún no hay abonos</p><p className="mt-1 text-xs text-muted-foreground">Los pagos aplicados aparecerán aquí.</p></div>}</div>
  </div></div>;
}

const paymentMeta = key => ({
  '01': { label: 'Efectivo', icon: Banknote },
  '02': { label: 'Cheque', icon: ReceiptText },
  '03': { label: 'Transferencia', icon: Landmark },
  '04': { label: 'Tarjeta', icon: CreditCard },
  '28': { label: 'Tarjeta', icon: CreditCard },
  '29': { label: 'Tarjeta', icon: CreditCard },
  '99': { label: 'Otro', icon: WalletCards },
}[key] || { label: 'Otro', icon: WalletCards });

function PaymentDialog({ forms, suggested, onClose, onAdd }) {
  const [selected, setSelected] = useState(forms[0] || null);
  const [amount, setAmount] = useState(suggested > 0 ? suggested.toFixed(2) : '');
  const [reference, setReference] = useState('');
  const add = () => {
    if (!selected || Number(amount) <= 0) return toast.error('Selecciona una forma e indica un monto válido.');
    onAdd({ formaPagoGuid: formValue(selected, 'guid'), monto: Number(amount), referencia: reference.trim(), form: selected });
  };
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[2px]" onMouseDown={event => event.target === event.currentTarget && onClose()}><div className="w-full max-w-2xl overflow-hidden rounded-2xl border bg-background shadow-2xl">
    <div className="flex items-start justify-between border-b px-7 py-6"><div className="flex gap-4"><span className="flex size-12 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600"><CreditCard className="size-6" /></span><div><h2 className="text-xl font-bold">Agregar forma de pago</h2><p className="mt-1 text-sm text-muted-foreground">Puedes combinar varias formas de pago.</p></div></div><button onClick={onClose} className="flex size-9 items-center justify-center rounded-xl hover:bg-muted"><X className="size-5" /></button></div>
    <div className="p-7"><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{forms.map(form => { const key = formValue(form, 'clave'); const meta = paymentMeta(key); const Icon = meta.icon; const active = formValue(selected, 'guid') === formValue(form, 'guid'); return <button key={formValue(form, 'guid')} onClick={() => setSelected(form)} className={cn('relative flex min-h-[82px] items-center gap-3 rounded-xl border p-4 text-left transition', active ? 'border-blue-500 bg-blue-500/[.06] text-blue-700 ring-1 ring-blue-500' : 'border-border bg-background hover:border-blue-300 hover:bg-blue-500/[.025]')}><span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', active ? 'bg-blue-600 text-white' : 'bg-blue-500/10 text-blue-600')}><Icon className="size-5" /></span><span className="text-xs font-bold">{meta.label}</span>{active && <Check className="absolute right-3 top-3 size-4 text-blue-600" />}</button>; })}</div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold">Monto recibido<div className="relative mt-2"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">$</span><input autoFocus type="number" min="0" step="0.01" value={amount} onChange={event => setAmount(event.target.value)} className="h-12 w-full rounded-xl border bg-[#f7faff] pl-8 pr-4 text-base font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:bg-white/[.05]" /></div></label><label className="text-xs font-semibold">Referencia o nota <span className="font-normal text-muted-foreground">(opcional)</span><input value={reference} onChange={event => setReference(event.target.value)} placeholder="Operación, autorización o comentario" className="mt-2 h-12 w-full rounded-xl border bg-[#f7faff] px-4 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:bg-white/[.05]" /></label></div>
      <button onClick={add} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1267e8] py-3 text-sm font-bold text-white transition hover:bg-[#0e5bcf]"><CirclePlus className="size-5" /> Agregar {money(amount)}</button>
    </div>
  </div></div>;
}

function CaptureDialog({ client, forms, initialPayments, onClose, onReview }) {
  const [payments, setPayments] = useState(initialPayments);
  const [adding, setAdding] = useState(false);
  const total = payments.reduce((sum, payment) => sum + Number(payment.monto || 0), 0);
  const suggested = Math.max(Number(valueOf(client, 'saldo', 'Saldo') || 0) - total, 0);
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[2px]" onMouseDown={event => event.target === event.currentTarget && onClose()}><div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl">
    <div className="flex items-center justify-between border-b px-6 py-5"><div><h2 className="text-xl font-bold">Registrar cobro</h2><p className="mt-1 text-sm text-muted-foreground">{valueOf(client, 'nombre', 'Nombre')}</p></div><button onClick={onClose} className="flex size-9 items-center justify-center rounded-xl hover:bg-muted"><X className="size-5" /></button></div>
    <div className="overflow-auto p-6"><div className="flex items-center justify-between rounded-xl bg-[#08275d] px-5 py-4 text-white"><div><p className="text-[10px] font-semibold uppercase tracking-wider text-blue-200">Saldo pendiente</p><p className="mt-1 text-2xl font-bold">{money(valueOf(client, 'saldo', 'Saldo'))}</p></div><WalletCards className="size-7 text-blue-200" /></div>
      <div className="mt-5"><div className="flex items-center justify-between"><h3 className="font-bold">Formas de pago</h3><strong className="text-blue-600">{money(total)}</strong></div>{payments.length ? <div className="mt-3 space-y-2">{payments.map((payment, index) => { const meta = paymentMeta(formValue(payment.form, 'clave')); const Icon = meta.icon; return <div key={`${payment.formaPagoGuid}-${index}`} className="flex items-center gap-3 rounded-xl bg-[#f6f9fd] p-3 dark:bg-white/[.045]"><span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><Icon className="size-5" /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{meta.label}</p><p className="truncate text-[10px] text-muted-foreground">{payment.referencia || 'Sin referencia'}</p></div><strong>{money(payment.monto)}</strong><button onClick={() => setPayments(items => items.filter((_, itemIndex) => itemIndex !== index))} className="text-red-500"><X className="size-4" /></button></div>; })}</div> : <p className="mt-4 rounded-xl border border-dashed py-7 text-center text-sm text-muted-foreground">Agrega el dinero recibido para continuar.</p>}
        <button onClick={() => setAdding(true)} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-blue-600 text-xs font-bold text-blue-600"><CirclePlus className="size-4" /> Agregar forma de pago</button></div>
    </div>
    <div className="flex justify-end gap-3 border-t px-6 py-4"><button onClick={onClose} className="rounded-xl border px-5 py-2.5 text-xs font-semibold">Cancelar</button><button disabled={total <= 0} onClick={() => onReview(payments)} className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground disabled:opacity-40">Revisar aplicación <ChevronRight className="size-4" /></button></div>
    {adding && <PaymentDialog forms={forms} suggested={suggested} onClose={() => setAdding(false)} onAdd={payment => { setPayments(items => [...items, payment]); setAdding(false); }} />}
  </div></div>;
}

function ReceiptDialog({ receipt, service, onClose }) {
  const [email, setEmail] = useState(receipt.email || '');
  const [busy, setBusy] = useState('');
  const [pdf, setPdf] = useState(null);
  const print = async () => { setBusy('print'); try { await service.imprimirComprobanteCobro(receipt.cobroGuid); toast.success('Comprobante enviado a la impresora.'); } catch (err) { toast.error(err?.message || String(err)); } finally { setBusy(''); } };
  const preview = async () => { setBusy('pdf'); try { const result = await service.generarComprobanteCobro(receipt.cobroGuid); const encoded = result?.dataBase64 ?? result?.DataBase64; if (!encoded) throw new Error('El comprobante no contiene información'); const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0)); setPdf(current => { if (current?.url) URL.revokeObjectURL(current.url); return { url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), fileName: result?.fileName ?? result?.FileName }; }); } catch (err) { toast.error(err?.message || String(err)); } finally { setBusy(''); } };
  const send = async () => { if (!email.trim()) return toast.error('Indica el correo del destinatario.'); setBusy('email'); try { await service.enviarComprobanteCobro(receipt.cobroGuid, email.trim()); toast.success('Comprobante PDF enviado por correo.'); } catch (err) { toast.error(err?.message || String(err)); } finally { setBusy(''); } };
  return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[2px]"><div className={cn('flex max-h-[90vh] w-full overflow-hidden rounded-2xl border bg-background shadow-2xl', pdf ? 'max-w-5xl' : 'max-w-xl')}>
    <div className="flex min-w-0 flex-1 flex-col"><div className="flex items-center justify-between border-b px-6 py-5"><div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><CheckCircle2 className="size-5" /></span><div><h2 className="font-bold">Cobro registrado</h2><p className="mt-0.5 text-xs text-muted-foreground">Elige cómo entregar el comprobante del abono.</p></div></div><button onClick={onClose} className="flex size-9 items-center justify-center rounded-xl hover:bg-muted"><X className="size-5" /></button></div>
      <div className="p-6"><div className="rounded-xl border bg-[#f7faff] p-4 dark:bg-white/[.04]"><div className="flex justify-between text-sm"><span className="text-muted-foreground">Monto recibido</span><strong>{money(receipt.monto)}</strong></div><div className="mt-3 flex justify-between border-t pt-3 text-sm"><span className="text-muted-foreground">Aplicado a {receipt.aplicaciones} pedido{receipt.aplicaciones === 1 ? '' : 's'}</span><strong>{money(receipt.aplicado)}</strong></div></div>
        <div className="mt-5 grid grid-cols-2 gap-3"><button disabled={Boolean(busy)} onClick={print} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#1267e8] text-xs font-bold text-white disabled:opacity-50"><Printer className="size-4" />{busy === 'print' ? 'Imprimiendo…' : 'Imprimir RAW'}</button><button disabled={Boolean(busy)} onClick={preview} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-xs font-bold text-foreground disabled:opacity-50"><FileText className="size-4 text-blue-600" />{busy === 'pdf' ? 'Generando…' : 'Ver PDF'}</button></div>
        <div className="mt-5 border-t pt-5"><label className="text-xs font-semibold">Enviar comprobante PDF por correo</label><div className="mt-2 flex gap-2"><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="cliente@correo.com" className="h-11 min-w-0 flex-1 rounded-xl border bg-[#f7faff] px-4 text-sm outline-none focus:border-blue-400 dark:bg-white/[.04]" /><button disabled={Boolean(busy)} onClick={send} className="flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white disabled:opacity-50"><Send className="size-4" />{busy === 'email' ? 'Enviando…' : 'Enviar'}</button></div></div>
      </div>
    </div>{pdf?.url && <div className="flex min-h-[620px] min-w-0 flex-[1.2] flex-col border-l"><div className="flex items-center justify-between border-b px-4 py-3"><p className="truncate text-xs font-semibold">{pdf.fileName}</p><button onClick={() => setPdf(current => { if (current?.url) URL.revokeObjectURL(current.url); return null; })} className="rounded-lg p-1.5 hover:bg-muted"><X className="size-4" /></button></div><iframe title="Comprobante de abono" src={pdf.url} className="min-h-0 flex-1 bg-muted" /></div>}
  </div></div>;
}

function SummaryView({ detail, payments, onBack, onEdit, onSubmit, saving }) {
  const client = valueOf(detail, 'cliente', 'Cliente');
  const accounts = valueOf(detail, 'cuentas', 'Cuentas') || [];
  const total = payments.reduce((sum, payment) => sum + Number(payment.monto || 0), 0);
  const allocations = useMemo(() => { let remaining = total; return accounts.filter(account => !valueOf(account, 'bloqueada', 'Bloqueada')).map(account => { const balance = Number(valueOf(account, 'saldo', 'Saldo') || 0); const amount = Math.min(balance, Math.max(remaining, 0)); remaining -= amount; return { account, amount, balance }; }).filter(item => item.amount > .001); }, [accounts, total]);
  const applied = allocations.reduce((sum, item) => sum + item.amount, 0);
  return <div className="flex h-full min-h-0 flex-col gap-4">
    <ViewToolbar title="Resumen del cobro" subtitle={valueOf(client, 'nombre', 'Nombre')} onBack={onBack} />
    <div className="min-h-0 flex-1 overflow-auto pb-1">
      <div className="mx-auto w-full max-w-[1400px] space-y-4">
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(340px,.75fr)_minmax(480px,1.25fr)]">
          <section className="overflow-hidden rounded-2xl border border-white/70 bg-white/80 shadow-[0_18px_45px_-36px_rgba(20,54,110,.5)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[.045]">
            <div className="flex items-center justify-between border-b px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-[.08em] text-muted-foreground">Monto recibido</p><p className="mt-1 text-2xl font-bold tracking-[-.03em] text-blue-600">{money(total)}</p></div><button onClick={onEdit} className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-xs font-semibold text-blue-600 transition hover:bg-muted">Editar pagos</button></div>
            <div className="p-5"><h2 className="text-xs font-bold uppercase tracking-[.07em] text-muted-foreground">Formas de pago</h2><div className="mt-3 space-y-2">{payments.map((payment, index) => { const meta = paymentMeta(formValue(payment.form, 'clave')); const Icon = meta.icon; return <div key={index} className="flex items-center gap-3 rounded-xl border border-border/60 bg-[#f8fbff] px-3.5 py-3 dark:bg-white/[.04]"><span className="flex size-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600"><Icon className="size-4" /></span><span className="flex-1 text-sm font-semibold">{meta.label}</span><strong className="text-sm">{money(payment.monto)}</strong></div>; })}</div>
              <div className="mt-4 grid grid-cols-2 divide-x rounded-xl bg-[#f4f8fd] py-3 dark:bg-white/[.04]"><div className="px-4"><p className="text-[10px] text-muted-foreground">Aplicado a cuentas</p><p className="mt-1 text-base font-bold">{money(applied)}</p></div><div className="px-4"><p className="text-[10px] text-muted-foreground">Saldo a favor</p><p className="mt-1 text-base font-bold text-emerald-600">{money(total - applied)}</p></div></div>
            </div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-white/70 bg-white/80 shadow-[0_18px_45px_-36px_rgba(20,54,110,.5)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[.045]">
            <div className="border-b px-5 py-4"><h2 className="flex items-center gap-2 text-sm font-bold"><Sparkles className="size-4 text-blue-600" /> Aplicación del pago</h2><p className="mt-1 text-[11px] text-muted-foreground">Se aplicará primero a las cuentas con vencimiento más antiguo.</p></div>
            <div className="space-y-2 p-5">{allocations.map(({ account, amount, balance }) => <div key={valueOf(account, 'cuentaGuid', 'CuentaGuid')} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border/65 bg-background/65 px-4 py-3"><span className="flex size-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600"><ReceiptText className="size-4" /></span><div className="min-w-0"><p className="truncate text-sm font-bold">Folio {String(valueOf(account, 'folio', 'Folio') || 0).padStart(6, '0')}</p><p className="mt-0.5 text-[11px] text-muted-foreground">Saldo {money(balance)} → {money(balance - amount)}</p></div><div className="text-right"><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Se aplicará</p><strong className="mt-0.5 block text-sm text-blue-600">{money(amount)}</strong></div></div>)}</div>
          </section>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-blue-200/80 bg-white/75 px-5 py-4 shadow-[0_16px_38px_-34px_rgba(20,54,110,.55)] backdrop-blur-xl dark:border-blue-500/20 dark:bg-white/[.04]"><div className="flex items-center gap-3 text-xs text-[#436080] dark:text-blue-200"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10"><Info className="size-4 text-blue-600" /></span><div><p className="font-semibold text-foreground">Confirma la distribución del cobro</p><p className="mt-0.5 text-[10px] text-muted-foreground">Después de registrarlo podrás imprimir o enviar el comprobante por correo.</p></div></div><button disabled={saving} onClick={onSubmit} className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#1267e8] px-7 text-xs font-bold text-white shadow-sm transition hover:bg-[#0e5bcf] disabled:opacity-50">{saving ? <RefreshCw className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}{saving ? 'Registrando…' : `Registrar ${money(total)}`}</button></div>
      </div>
    </div>
  </div>;
}

export function CollectionsPage() {
  const service = usePosService();
  const { user, can } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [detail, setDetail] = useState(null);
  const [view, setView] = useState('dashboard');
  const [query, setQuery] = useState('');
  const [forms, setForms] = useState([]);
  const [payments, setPayments] = useState([]);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [historyAccount, setHistoryAccount] = useState(null);
  const [saleDetail, setSaleDetail] = useState(null);
  const [completedReceipt, setCompletedReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => { setLoading(true); setError(''); try { setDashboard(await service.obtenerCobranza()); } catch (err) { setError(err?.message || String(err)); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); service.obtenerFormasPago().then(result => setForms(valueOf(result, 'data', 'Data') || [])).catch(() => setForms([])); }, []);

  const openClient = async client => { if (!can('cobranza.ver_detalle')) return toast.error('No tienes permiso para consultar el detalle.'); try { setDetail(await service.obtenerDetalleCobranza(valueOf(client, 'clienteGuid', 'ClienteGuid'))); setView('detail'); } catch (err) { toast.error(err?.message || String(err)); } };
  const register = async () => { if (!can('cobranza.registrar')) return toast.error('No tienes permiso para registrar cobros.'); setSaving(true); try { const client = valueOf(detail, 'cliente', 'Cliente'); const result = await service.registrarCobro({ clienteGuid: valueOf(client, 'clienteGuid', 'ClienteGuid'), sucursalGuid: await service.obtenerSucursalGuid(), usuarioGuid: valueOf(user, 'guid', 'Guid') || '', usuarioNombre: valueOf(user, 'Nombre', 'nombre') || valueOf(user, 'CorreoElectronico', 'correoElectronico') || 'Usuario', pagos: payments.map(({ formaPagoGuid, monto, referencia }) => ({ formaPagoGuid, monto, referencia })) }); toast.success(valueOf(result, 'sincronizado', 'Sincronizado') ? 'Cobro registrado y sincronizado.' : 'Cobro guardado localmente; sincronización pendiente.'); setCompletedReceipt({ cobroGuid: valueOf(result, 'cobroGuid', 'CobroGuid'), monto: valueOf(result, 'montoRecibido', 'MontoRecibido'), aplicado: valueOf(result, 'montoAplicado', 'MontoAplicado'), aplicaciones: (valueOf(result, 'aplicaciones', 'Aplicaciones') || []).length, email: valueOf(client, 'correo', 'Correo') || '' }); setPayments([]); setDetail(null); setView('dashboard'); await load(); } catch (err) { toast.error(err?.message || String(err)); } finally { setSaving(false); } };

  return <div className="h-[calc(100vh-56px)] overflow-hidden bg-[#f4f8fd] p-5 dark:bg-[#07111f]"><div className="mx-auto h-full max-w-[1500px]">
    {view === 'dashboard' && <DashboardView dashboard={dashboard} loading={loading} error={error} query={query} setQuery={setQuery} reload={load} openClient={openClient} />}
    {view === 'detail' && detail && <ClientDetailView detail={detail} onBack={() => { setDetail(null); setView('dashboard'); }} onRegister={() => setCaptureOpen(true)} onAccount={setHistoryAccount} onSale={(account, client) => setSaleDetail({ ID: valueOf(account, 'pedidoId', 'PedidoID'), PedidoGuid: valueOf(account, 'pedidoGuid', 'PedidoGuid'), Folio: valueOf(account, 'folio', 'Folio'), Fecha: valueOf(account, 'fechaEmision', 'FechaEmision'), RazonSocial: valueOf(client, 'nombre', 'Nombre'), TipoOperacion: 'Venta', Estatus: valueOf(account, 'estatus', 'Estatus'), Facturada: valueOf(account, 'facturada', 'Facturada') })} canRegister={can('cobranza.registrar')} />}
    {view === 'summary' && detail && <SummaryView detail={detail} payments={payments} onBack={() => setView('detail')} onEdit={() => setCaptureOpen(true)} onSubmit={register} saving={saving} />}
    {captureOpen && detail && <CaptureDialog client={valueOf(detail, 'cliente', 'Cliente')} forms={forms} initialPayments={payments} onClose={() => setCaptureOpen(false)} onReview={items => { setPayments(items); setCaptureOpen(false); setView('summary'); }} />}
    {historyAccount && <AccountHistoryDialog account={historyAccount} onClose={() => setHistoryAccount(null)} />}
    {saleDetail && <ModalVerTransaccion row={saleDetail} onClose={() => setSaleDetail(null)} />}
    {completedReceipt && <ReceiptDialog receipt={completedReceipt} service={service} onClose={() => setCompletedReceipt(null)} />}
  </div></div>;
}
