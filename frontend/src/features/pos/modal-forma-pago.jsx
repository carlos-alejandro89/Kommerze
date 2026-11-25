import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger
} from "@/components/ui/dialog"
import { DollarSign, CreditCard, CheckCircle, MoreHorizontal, ArrowRightLeft, ChevronRight, HandCoins } from 'lucide-react';



import { Badge } from "@/components/ui/badge"
import { BtnFormaPago } from "./components/btn-forma-pago";
import { toast } from 'sonner';

const Icons = {
    // Nombres usados internamente (fallback)
    'Efectivo': DollarSign,
    'Tarjeta': CreditCard,
    'Transferencia': ArrowRightLeft,
    'Cheque': CheckCircle,
    'Otro': MoreHorizontal,
    // Nombres del catálogo SAT
    'Transferencia electrónica de fondos': ArrowRightLeft,
    'Tarjeta de crédito': CreditCard,
    'Tarjeta de débito': CreditCard,
    'Cheque nominativo': CheckCircle,
    'Monedero electrónico': CreditCard,
    'Dinero electrónico': ArrowRightLeft,
    'Vales de despensa': MoreHorizontal,
    'Dación en pago': MoreHorizontal,
    'Pago por subrogación': MoreHorizontal,
    'Pago por consignación': MoreHorizontal,
    'Condonación': MoreHorizontal,
    'Compensación': MoreHorizontal,
    'Novación': MoreHorizontal,
    'Confusión': MoreHorizontal,
    'Remisión de deuda': MoreHorizontal,
    'Prescripción o caducidad': MoreHorizontal,
    'A satisfacción del acreedor': MoreHorizontal,
    'Tarjeta de servicios': CreditCard,
    'Crédito': HandCoins,
    'Aplicación de anticipos': MoreHorizontal,
    'Intermediario pagos': MoreHorizontal,
    'Por definir': MoreHorizontal,
}

export function ModalFormaPago({ formaPago, isActive, onClick, handleAddPayment, renderTrigger }) {
    // Fallback a MoreHorizontal si el nombre no está en el mapa
    const Icon = Icons[formaPago.Nombre] ?? MoreHorizontal;
    const esCredito = Boolean(formaPago.EsCredito) || String(formaPago.Clave || '').trim() === 'CREDITO';


    const [open, setOpen] = useState(false);
    const [amountReceived, setAmountReceived] = useState('');

    const agregarPago = (event) => {
        event?.preventDefault();
        const numericAmount = Number(amountReceived);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            toast.error('Ingresa un monto válido mayor que cero');
            return;
        }
        const data = {
            ID:         formaPago.ID,
            Clave:      formaPago.Clave,   // ← clave SAT para identificar el ícono
            Nombre:     formaPago.Nombre,
            Monto:      numericAmount.toFixed(2),
            MontoRecibido: numericAmount.toFixed(2),
            Cambio:     '0.00',
            Referencia: esCredito ? 'Crédito otorgado al cliente' : 'Pago realizado en caja',
            EsCredito: esCredito,
        }
        handleAddPayment(data);
        setAmountReceived('');
        setOpen(false);
    }

    const handleAmountChange = (event) => {
        let value = event.target.value.replace(/[^0-9.]/g, '');
        const [integer = '', ...decimalParts] = value.split('.');
        value = decimalParts.length
            ? `${integer}.${decimalParts.join('').slice(0, 2)}`
            : integer;
        setAmountReceived(value);
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {renderTrigger
                    ? renderTrigger({ onClick: () => onClick(formaPago.ID) })
                    : <BtnFormaPago formaPago={formaPago} isActive={isActive} onClick={onClick} />
                }
            </DialogTrigger>
            <DialogContent className="sm:max-w-md bg-slate-50 dark:bg-zinc-950 border dark:border-zinc-800 shadow-2xl overflow-hidden rounded-2xl p-0">
                <DialogHeader className="p-6 pb-4 border-b border-border/50 bg-white/50 dark:bg-zinc-900/50">
                    <DialogTitle className="flex items-center gap-2 text-base tracking-tighter text-foreground mb-1">
                        <Icon className="size-5 text-primary" />
                        {formaPago.Nombre}
                    </DialogTitle>
                    <DialogDescription className="text-xs font-normal text-secondary-foreground">
                        {esCredito
                            ? 'Indica el importe que se cargará al crédito disponible del cliente.'
                            : 'Para proceder con el cobro, introduzca la cifra correspondiente a este método de pago.'}
                    </DialogDescription>
                </DialogHeader>

                {/* Contenido (form, inputs, etc) iría aquí, con padding interior */}
                <form onSubmit={agregarPago} className="px-6 py-1">
                    {/* Placeholder content so it's not totally empty */}
                    <div className="text-sm text-center">
                        <label className="block text-lg font-bold text-muted-foreground mb-4 tracking-tight">
                            {esCredito ? 'Monto a crédito' : 'Monto Recibido'}
                        </label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground">$</span>
                            <input
                                type="text"
                                inputMode="decimal"
                                pattern="[0-9]*[.]?[0-9]{0,2}"
                                value={amountReceived || ''}
                                onChange={handleAmountChange}
                                className="w-full bg-slate-200 dark:bg-zinc-800/50 border-none rounded-xl py-6 pl-10 pr-6 text-4xl font-extrabold focus:ring-2 focus:ring-primary/20 dark:text-primary-foreground outline-none transition-all placeholder:text-muted-foreground/30"

                            />
                        </div>
                        <Button 
                            type="submit"
                            className="w-full h-11 mt-8 mb-5 rounded-lg bg-gradient-to-r from-[#002366] to-[#001233] text-white hover:from-[#001233] hover:to-[#000b1a] border-none font-black text-xs shadow-[0_4px_14px_rgba(0,35,102,0.3)] flex items-center justify-between px-4 group relative overflow-hidden active:scale-[0.98] transition-all
 z-[var(--z-layer-raised)]"
                        >
                            <div className="flex items-center gap-2 relative z-10 transition-transform group-hover:translate-x-1">
                                <CheckCircle className="size-4" />
                                <span className="uppercase tracking-wide">Confirmar</span>
                            </div>
                            <ChevronRight className="size-4 relative z-10 opacity-70 group-hover:opacity-100 transition-opacity" />

                            {/* Shimmer effect */}
                            <div className="absolute inset-0 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-12 z-[var(--z-layer-bg)]" />
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
