import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ClipboardCheck,
    User,
    Info,
    Check,
    X,
    TrendingDown,
    TrendingUp,
    RotateCcw,
    Clock,
    Lock,
    ArrowLeft,
    Boxes,
    Layers3,
    PackageOpen,
    Tags,
    Search,
    FileText,
    Send,
    Mail
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { EventsOn } from '../../../../wailsjs/runtime/runtime';

import { useAuth } from '@/providers/AuthProvider';
import { useActivation } from '@/providers/ActivationProvider';
import { useAuditoria } from '@/providers/AuditoriaProvider';
import { useAuditoriaService } from '../useAuditoriaService';

const read = (value, camel, pascal) => value?.[camel] ?? value?.[pascal];

function ScopeFilter({ title, icon: Icon, options, selected, onToggle, disabled }) {
    const [query, setQuery] = useState('');
    const visible = options.filter(option => option.toLowerCase().includes(query.trim().toLowerCase()));
    return <section className={`overflow-hidden rounded-2xl border border-border/70 bg-background/65 transition ${disabled ? 'opacity-45' : ''}`}>
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3"><div className="flex items-center gap-2"><span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="size-4" /></span><div><h3 className="text-xs font-bold">{title}</h3><p className="text-[9px] text-muted-foreground">{selected.size ? `${selected.size} seleccionados` : 'Todas las opciones'}</p></div></div>{selected.size > 0 && <button type="button" disabled={disabled} onClick={() => onToggle(null)} className="text-[10px] font-semibold text-primary">Limpiar</button>}</div>
        <div className="p-3"><div className="relative"><Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /><input disabled={disabled} value={query} onChange={event => setQuery(event.target.value)} placeholder={`Buscar ${title.toLowerCase()}…`} className="h-9 w-full rounded-lg border border-border/70 bg-background pl-9 pr-3 text-xs outline-none focus:border-primary/50" /></div><div className="mt-2 max-h-36 space-y-1 overflow-auto pr-1">{visible.map(option => { const active = selected.has(option); return <button type="button" disabled={disabled} key={option} onClick={() => onToggle(option)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[11px] transition ${active ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-muted/60'}`}><span className="truncate">{option}</span><span className={`flex size-4 items-center justify-center rounded border ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>{active && <Check className="size-3" />}</span></button>; })}{visible.length === 0 && <p className="py-5 text-center text-[10px] text-muted-foreground">Sin coincidencias</p>}</div></div>
    </section>;
}

function AuditSetupView({ products, loading, auditAll, setAuditAll, brands, lines, packages, selectedBrands, selectedLines, selectedPackages, toggle, selectedProducts, onStart, starting }) {
    return <div className="space-y-4 animate-slide-up">
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(330px,.55fr)]">
            <section className="overflow-hidden rounded-2xl border border-white/70 bg-white/75 shadow-[0_18px_45px_-35px_rgba(20,54,110,.5)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[.04]">
                <div className="flex items-center justify-between gap-4 border-b border-border/65 px-5 py-4"><div><h2 className="text-base font-bold">Alcance de la auditoría</h2><p className="mt-0.5 text-[11px] text-muted-foreground">Selecciona las familias de productos que formarán parte del conteo.</p></div><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-primary/20 bg-primary/[.045] px-4 py-2.5"><div><p className="text-xs font-bold">Auditar todo</p><p className="text-[9px] text-muted-foreground">Incluir el inventario completo</p></div><button type="button" onClick={() => setAuditAll(value => !value)} className={`relative h-6 w-11 rounded-full transition ${auditAll ? 'bg-primary' : 'bg-muted'}`}><span className={`absolute top-1 size-4 rounded-full bg-white shadow-sm transition ${auditAll ? 'left-6' : 'left-1'}`} /></button></label></div>
                <div className="grid gap-3 p-5 md:grid-cols-3"><ScopeFilter title="Marcas" icon={Tags} options={brands} selected={selectedBrands} onToggle={value => toggle('brand', value)} disabled={auditAll} /><ScopeFilter title="Líneas" icon={Layers3} options={lines} selected={selectedLines} onToggle={value => toggle('line', value)} disabled={auditAll} /><ScopeFilter title="Empaques" icon={PackageOpen} options={packages} selected={selectedPackages} onToggle={value => toggle('package', value)} disabled={auditAll} /></div>
            </section>
            <div className="space-y-4"><section className="rounded-2xl border border-blue-200/75 bg-white/80 p-5 shadow-[0_18px_45px_-35px_rgba(20,54,110,.5)] backdrop-blur-xl dark:border-blue-500/20 dark:bg-white/[.04]"><div className="flex items-start gap-4"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600"><Boxes className="size-5" /></span><div><p className="text-[10px] font-bold uppercase tracking-[.08em] text-muted-foreground">Se auditará</p><p className="mt-1 text-3xl font-bold tracking-[-.04em] text-foreground">{loading ? '…' : selectedProducts.length}</p><p className="text-xs font-semibold text-blue-600">productos / presentaciones</p></div></div><div className="mt-4 rounded-xl bg-[#f4f8fd] p-4 text-[11px] leading-5 text-muted-foreground dark:bg-white/[.04]">{auditAll ? 'Se incluirá todo el inventario disponible de la sucursal.' : selectedBrands.size || selectedLines.size || selectedPackages.size ? `El alcance combina ${selectedBrands.size || 'todas las'} marcas, ${selectedLines.size || 'todas las'} líneas y ${selectedPackages.size || 'todos los'} empaques.` : 'Sin filtros seleccionados se incluirá todo el inventario disponible.'}</div><button type="button" disabled={starting || loading || selectedProducts.length === 0} onClick={onStart} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-45">{starting ? <RotateCcw className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}{starting ? 'Iniciando…' : `Iniciar auditoría (${selectedProducts.length})`}</button></section>
                <section className="rounded-2xl border border-white/70 bg-white/70 p-5 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-white/[.04]"><div className="flex items-center gap-2"><Info className="size-4 text-primary" /><h3 className="text-xs font-bold">Recomendaciones</h3></div><ul className="mt-3 space-y-2 text-[11px] leading-5 text-muted-foreground"><li>• Mantén visibles los códigos y presentaciones durante el conteo.</li><li>• Evita movimientos de los productos que se estén contando.</li><li>• Verifica el alcance antes de iniciar; después no podrá modificarse.</li></ul></section></div>
        </div>
        {!loading && products.length === 0 && <div className="rounded-xl border border-amber-300 bg-amber-500/5 p-4 text-xs text-amber-700">No se encontraron productos disponibles para auditar.</div>}
    </div>;
}

function CloseAuditDialog({ open, loading, onClose, onConfirm }) {
    const [adjust, setAdjust] = useState(true);
    if (!open) return null;
    return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[2px]"><div className="w-full max-w-lg overflow-hidden rounded-2xl border bg-background shadow-2xl"><div className="border-b px-6 py-5"><h2 className="text-lg font-bold">Autorizar y cerrar auditoría</h2><p className="mt-1 text-xs text-muted-foreground">El conteo quedará finalizado y podrás volver a operar el sistema.</p></div><div className="space-y-3 p-6"><p className="text-xs font-semibold">¿Deseas ajustar las existencias con el conteo físico realizado?</p>{[{ value: true, title: 'Sí, ajustar existencias', detail: 'La existencia actual de cada producto se reemplazará por su conteo físico.' }, { value: false, title: 'No ajustar existencias', detail: 'Se conservarán las existencias actuales y la auditoría quedará únicamente como evidencia.' }].map(option => <button type="button" key={String(option.value)} onClick={() => setAdjust(option.value)} className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${adjust === option.value ? 'border-primary bg-primary/[.045] ring-1 ring-primary/30' : 'border-border hover:bg-muted/40'}`}><span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${adjust === option.value ? 'border-primary' : 'border-border'}`}>{adjust === option.value && <span className="size-2.5 rounded-full bg-primary" />}</span><span><span className="block text-sm font-bold">{option.title}</span><span className="mt-1 block text-[11px] leading-5 text-muted-foreground">{option.detail}</span></span></button>)}</div><div className="flex justify-end gap-2 border-t px-6 py-4"><button disabled={loading} onClick={onClose} className="h-10 rounded-xl border px-5 text-xs font-semibold">Cancelar</button><button disabled={loading} onClick={() => onConfirm(adjust)} className="flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold text-primary-foreground disabled:opacity-50">{loading ? <RotateCcw className="size-4 animate-spin" /> : <Check className="size-4" />}{loading ? 'Finalizando…' : 'Confirmar cierre'}</button></div></div></div>;
}

export function AuditoriaPage() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { store } = useActivation();

    const { prepararAuditoria } = useAuditoriaService();
    const {
        auditoriaActiva,
        productosAuditoria,
        iniciarAuditoriaConAlcance,
        finalizarAuditoria,
        conciliarAuditoria,
    } = useAuditoria();
    const [scopeProducts, setScopeProducts] = useState([]);
    const [scopeLoading, setScopeLoading] = useState(true);
    const [startingAudit, setStartingAudit] = useState(false);
    const [closeDialogOpen, setCloseDialogOpen] = useState(false);
    const [closingAudit, setClosingAudit] = useState(false);
    const [reconcilingAudit, setReconcilingAudit] = useState(false);
    const [finalResult, setFinalResult] = useState(null);
    const [reportPdf, setReportPdf] = useState(null);
    const [reportEmail, setReportEmail] = useState('');
    const [reportBusy, setReportBusy] = useState('');
    const [auditAll, setAuditAll] = useState(true);
    const [selectedBrands, setSelectedBrands] = useState(new Set());
    const [selectedLines, setSelectedLines] = useState(new Set());
    const [selectedPackages, setSelectedPackages] = useState(new Set());
    const productosAuditoriaRef = useRef([]);

    // status: 'setup' | 'active' | 'reconciliation'
    const [status, setStatus] = useState('setup');

    useEffect(() => {
        prepararAuditoria().then(res => {
            if (res?.success) setScopeProducts(res.data ?? res.Data ?? []);
            else toast.error(res?.message || 'No se pudo preparar la auditoría.');
        }).catch(err => toast.error(err?.message || String(err))).finally(() => setScopeLoading(false));
    }, []);

    const uniqueValues = (field) => Array.from(new Set(scopeProducts.map(item => String(read(item, field, field[0].toUpperCase() + field.slice(1)) || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
    const scopeBrands = uniqueValues('marca');
    const scopeLines = uniqueValues('linea');
    const scopePackages = uniqueValues('empaque');
    const selectedScopeProducts = auditAll ? scopeProducts : scopeProducts.filter(item => {
        const brand = read(item, 'marca', 'Marca');
        const line = read(item, 'linea', 'Linea');
        const packageName = read(item, 'empaque', 'Empaque');
        return (!selectedBrands.size || selectedBrands.has(brand)) && (!selectedLines.size || selectedLines.has(line)) && (!selectedPackages.size || selectedPackages.has(packageName));
    });
    const toggleScope = (kind, value) => {
        const setter = kind === 'brand' ? setSelectedBrands : kind === 'line' ? setSelectedLines : setSelectedPackages;
        setter(current => {
            if (value == null) return new Set();
            const next = new Set(current);
            if (next.has(value)) next.delete(value); else next.add(value);
            return next;
        });
    };

    useEffect(() => {
        if (finalResult) return;
        setStatus(auditoriaActiva ? 'active' : 'setup');
    }, [auditoriaActiva, finalResult]);

    useEffect(() => {
        const unsub = EventsOn('auditoria_conteo_actualizado', (data) => {
            console.log('[AuditoriaWS] auditoria_conteo_actualizado', data);

            const guidProducto = data?.Producto?.Guid ?? data?.producto?.guid ?? data?.guidNivel;
            const conteo = data?.Conteo ?? data?.conteo ?? 0;
            handleScan(guidProducto, conteo);
        });

        return () => {
            if (typeof unsub === 'function') unsub();
        };
    }, []);

    useEffect(() => {
        productosAuditoriaRef.current = productosAuditoria;
        const restored = productosAuditoria.filter(item => read(item, 'contado', 'Contado')).map((item, index) => {
            const expected = Number(read(item, 'existencia', 'Existencia') || 0);
            const counted = Number(read(item, 'conteoFisico', 'ConteoFisico') || 0);
            const diff = counted - expected;
            return { id: index + 1, name: read(item, 'descripcion', 'Descripcion'), sku: read(item, 'codigo', 'Codigo'), guid: read(item, 'nivelGuid', 'Guid'), expected, counted, diff, status: diff < 0 ? 'Faltante' : diff > 0 ? 'Sobrante' : 'Completo' };
        });
        if (restored.length) setCountedItems(restored);
    }, [productosAuditoria]);

    //Operaciones de la auditoria
    const handleStartAudit = () => {
        setStartingAudit(true);
        iniciarAuditoriaConAlcance({
            sucursalGuid: store.Guid,
            usuarioEncargadoGuid: user.Guid,
            nivelGuids: selectedScopeProducts.map(item => read(item, 'nivelGuid', 'Guid')).filter(Boolean),
        })
            .then((res) => {
                toast.success(res.message);

                if (res.success) {
                    setStatus('active');
                }
            })
            .catch((err) => {
                toast.error(err?.message || String(err));
            }).finally(() => setStartingAudit(false));

        /*  setStatus('active');
         const now = new Date();
         const hrs = String(now.getHours()).padStart(2, '0');
         const mins = String(now.getMinutes()).padStart(2, '0');
         setStartTime(`${hrs}:${mins}`);

        const timeStr = now.toTimeString().split(' ')[0];
        setScanLogs([{ time: timeStr, message: `Auditoría iniciada oficialmente por ${auditorName}.` }]); */
    };

    const handleScan = (guidProducto, conteo) => {
        const catalogo = productosAuditoriaRef.current;

        const producto = catalogo.find(item => (item.nivelGuid ?? item.Guid ?? item.guid) === guidProducto);
        if (!producto) {
            console.warn('[AuditoriaWS] Producto no encontrado en catalogo de auditoria', guidProducto);
            return;
        }

        const productoGuid = producto.nivelGuid ?? producto.Guid ?? producto.guid;
        const descripcion = producto.Descripcion ?? producto.descripcion;
        const codigo = producto.Codigo ?? producto.codigo;
        const existencia = Number(producto.Existencia ?? producto.existencia ?? 0);
        const now = new Date();
        const timeStr = now.toTimeString().split(' ')[0];

        setCountedItems(prev => {
            const existing = prev.find(item => item.guid === productoGuid);
            const newCount = conteo;
            let newStatus = 'Completo';
            const newDiff = newCount - existencia;

            if (newDiff < 0) newStatus = 'Faltante';
            if (newDiff > 0) newStatus = 'Sobrante';

            setScanLogs(logs => [
                { time: timeStr, message: `Escaneado: ${codigo} - ${descripcion}. Conteo: ${newCount}` },
                ...logs
            ]);

            if (existing) {
                return prev.map(item => item.guid === productoGuid
                    ? { ...item, counted: newCount, diff: newDiff, status: newStatus }
                    : item
                );
            } else {
                return [
                    ...prev,
                    {
                        id: prev.length + 1,
                        name: descripcion,
                        guid: productoGuid,
                        expected: existencia,
                        sku: codigo,
                        counted: newCount,
                        diff: newDiff,
                        status: newStatus
                    }
                ];
            }
        });
    };


    // --- Core States ---


    const [startTime, setStartTime] = useState('18:46');

    // --- Active View States ---
    const [countedItems, setCountedItems] = useState([]);
    const [scanSearch, setScanSearch] = useState('');
    const [scanLogs, setScanLogs] = useState([
        { time: '18:46:12', message: 'Sistema de terminal bloqueado de forma segura.' }
    ]);

    // Catalog for simulating scans
    const SIMULATION_CATALOG = [];

    // Helper actions






    const handleManualAdd = (e) => {
        e.preventDefault();
        if (!scanSearch.trim()) return;

        const matched = SIMULATION_CATALOG.find(
            p => p.sku === scanSearch || p.name.toLowerCase().includes(scanSearch.toLowerCase())
        );

        const targetProduct = matched || {
            name: scanSearch,
            sku: `MOCK-${Math.floor(100000 + Math.random() * 900000)}`,
            expected: 10
        };

        const now = new Date();
        const timeStr = now.toTimeString().split(' ')[0];

        setCountedItems(prev => {
            const existing = prev.find(item => item.sku === targetProduct.sku || item.name.toLowerCase() === targetProduct.name.toLowerCase());
            if (existing) {
                const newCount = existing.counted + 1;
                const newDiff = newCount - existing.expected;
                let newStatus = 'Completo';
                if (newDiff < 0) newStatus = 'Faltante';
                if (newDiff > 0) newStatus = 'Sobrante';

                setScanLogs(logs => [
                    { time: timeStr, message: `Búsqueda manual: ${targetProduct.name} (+1). Conteo actual: ${newCount}` },
                    ...logs
                ]);

                return prev.map(item => item.sku === existing.sku
                    ? { ...item, counted: newCount, diff: newDiff, status: newStatus }
                    : item
                );
            } else {
                const newCount = 1;
                const newDiff = newCount - targetProduct.expected;
                let newStatus = 'Completo';
                if (newDiff < 0) newStatus = 'Faltante';
                if (newDiff > 0) newStatus = 'Sobrante';

                setScanLogs(logs => [
                    { time: timeStr, message: `Registro manual de: ${targetProduct.name} (Conteo: 1)` },
                    ...logs
                ]);

                return [
                    ...prev,
                    {
                        id: prev.length + 1,
                        name: targetProduct.name,
                        sku: targetProduct.sku,
                        expected: targetProduct.expected,
                        counted: newCount,
                        diff: newDiff,
                        status: newStatus
                    }
                ];
            }
        });

        setScanSearch('');
    };

    const totalExpected = productosAuditoria.length;
    const totalCounted = countedItems.length;
    const totalDiscrepancies = countedItems.filter(item => item.diff !== 0).length;
    const progressPercent = Math.round((totalCounted * 100) / totalExpected);
    const financialImpact = countedItems.reduce((sum, item) => sum + (item.diff * Number(item.price || 0)), 0);

    const handleAuthorizeAudit = async (adjust) => {
        const auditGuid = auditoriaActiva?.Guid ?? auditoriaActiva?.guid;
        if (!auditGuid) return toast.error('No se encontró el identificador de la auditoría.');
        setClosingAudit(true);
        try {
            const res = await finalizarAuditoria({ auditoriaGuid: auditGuid, ajustarExistencias: adjust });
            if (!res?.success) throw new Error(res?.message || 'No se pudo finalizar la auditoría.');
            setFinalResult(res.data ?? res.Data);
            setCloseDialogOpen(false);
            setStatus('completed');
            toast.success(adjust ? 'Auditoría cerrada y existencias ajustadas.' : 'Auditoría cerrada sin modificar existencias.');
        } catch (err) {
            toast.error(err?.message || String(err));
        } finally {
            setClosingAudit(false);
        }
    };

    const handleReconcileAudit = async () => {
        const auditGuid = auditoriaActiva?.Guid ?? auditoriaActiva?.guid;
        if (!auditGuid) return toast.error('No se encontró el identificador de la auditoría.');
        setReconcilingAudit(true);
        try {
            const res = await conciliarAuditoria(auditGuid);
            if (!res?.success) throw new Error(res?.message || 'No se pudo obtener la conciliación desde KommerzeCloudAPI.');
            const result = res.data ?? res.Data;
            const products = read(result, 'productos', 'Productos') || [];
            setCountedItems(products.map((item, index) => {
                const expected = Number(read(item, 'existencia', 'Existencia') || 0);
                const counted = Number(read(item, 'conteoFisico', 'ConteoFisico') || 0);
                const diff = counted - expected;
                return { id: index + 1, guid: read(item, 'nivelGuid', 'NivelGuid'), sku: read(item, 'codigo', 'Codigo'), name: read(item, 'descripcion', 'Descripcion'), expected, counted, diff, price: Number(read(item, 'precioVenta', 'PrecioVenta') || 0), status: diff < 0 ? 'Faltante' : diff > 0 ? 'Sobrante' : 'Completo' };
            }));
            setStatus('reconciliation');
            toast.success(`Se obtuvieron ${products.length} productos desde KommerzeCloudAPI.`);
        } catch (err) {
            toast.error(err?.message || String(err));
        } finally {
            setReconcilingAudit(false);
        }
    };

    const reportArgs = () => [read(finalResult, 'auditoriaGuid', 'AuditoriaGuid'), user?.Nombre || user?.CorreoElectronico || 'Usuario', Boolean(read(finalResult, 'ajustoExistencias', 'AjustoExistencias'))];
    const openAuditReport = async () => {
        setReportBusy('pdf');
        try {
            const result = await window.go.main.App.ServiceGenerateAuditResultPDF(...reportArgs());
            const encoded = result?.dataBase64 ?? result?.DataBase64;
            if (!encoded) throw new Error('El reporte no contiene información.');
            const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
            setReportPdf(current => { if (current?.url) URL.revokeObjectURL(current.url); return { url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), fileName: result?.fileName ?? result?.FileName }; });
        } catch (err) { toast.error(err?.message || String(err)); } finally { setReportBusy(''); }
    };
    const emailAuditReport = async () => {
        if (!reportEmail.trim()) return toast.error('Indica el correo del destinatario.');
        setReportBusy('email');
        try { await window.go.main.App.ServiceEmailAuditResultPDF(...reportArgs(), reportEmail.trim()); toast.success('Reporte enviado por correo.'); }
        catch (err) { toast.error(err?.message || String(err)); } finally { setReportBusy(''); }
    };

    return (
        <div className="relative flex h-[calc(100vh-56px)] flex-col overflow-hidden bg-[#f5f8fc] dark:bg-background">
            <div className="kommerze-gradient-bg pointer-events-none absolute inset-0" />
            <div className="relative z-[var(--z-layer-base)] flex min-h-0 flex-1 flex-col animate-fade-in">

            {/* CSS Shimmer Keyframe definition */}
            <style dangerouslySetInnerHTML={{
                __html: `
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .progress-shimmer {
          background: linear-gradient(90deg, var(--primary) 30%, #a5b4fc 50%, var(--primary) 70%);
          background-size: 200% 100%;
          animation: shimmer 2s infinite linear;
        }
      `}} />

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div className="mx-auto max-w-[1320px] space-y-5">

            {/* ========================================================================= */}
            {/* 1. SETUP VIEW */}
            {/* ========================================================================= */}
            {status === 'setup' && <AuditSetupView products={scopeProducts} loading={scopeLoading} auditAll={auditAll} setAuditAll={setAuditAll} brands={scopeBrands} lines={scopeLines} packages={scopePackages} selectedBrands={selectedBrands} selectedLines={selectedLines} selectedPackages={selectedPackages} toggle={toggleScope} selectedProducts={selectedScopeProducts} onStart={handleStartAudit} starting={startingAudit} />}
            {/* ========================================================================= */}
            {/* 2. ACTIVE VIEW (COUNT IN PROGRESS - LOCK CARD DESIGN) */}
            {/* ========================================================================= */}
            {status === 'active' && (
                <div
                    className="min-h-[calc(100vh-160px)] w-full flex items-center justify-center relative py-6 animate-slide-up"

                >

                    <div className="z-10 w-full max-w-[560px] px-4">
                        <Card className="flex flex-col items-center rounded-2xl border border-white/70 bg-white/65 p-8 text-center shadow-[0_18px_45px_-35px_rgba(20,54,110,.5)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[.04]">

                            {/* Pulsing Lock Icon */}
                            <div className="relative mb-6 flex size-20 items-center justify-center rounded-full border border-blue-200/70 bg-blue-500/10 text-blue-600 shadow-inner dark:border-blue-400/15 dark:text-blue-400">
                                <Lock className="size-10 text-primary fill-primary/10" />
                                <span className="absolute top-1 right-1 flex h-4 w-4">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                                    <span className="relative inline-flex rounded-full h-4 w-4 bg-primary" />
                                </span>
                            </div>

                            {/* Title & Subtext */}
                            <h1 className="text-2xl font-extrabold text-foreground tracking-tight mb-2">
                                Auditoría en Curso
                            </h1>
                            <p className="mb-6 max-w-[420px] text-sm text-muted-foreground">
                                El terminal se encuentra bloqueado temporalmente para garantizar la integridad del inventario. Por favor, espere a que el proceso finalice.
                            </p>

                            {/* Details Grid */}
                            <div className="grid grid-cols-2 gap-4 w-full mb-6 text-left">
                                <div className="flex flex-col items-start rounded-2xl border border-[#e3ebf7]/90 bg-white/55 p-4 dark:border-white/10 dark:bg-white/[.035]">
                                    <span className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Auditor Asignado</span>
                                    <div className="flex items-center gap-1.5">
                                        <User className="size-4 text-primary shrink-0" />
                                        <span className="text-sm font-bold text-foreground">Auditor</span>
                                    </div>
                                </div>
                                <div className="flex flex-col items-start rounded-2xl border border-[#e3ebf7]/90 bg-white/55 p-4 dark:border-white/10 dark:bg-white/[.035]">
                                    <span className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Hora de Inicio</span>
                                    <div className="flex items-center gap-1.5">
                                        <Clock className="size-4 text-primary shrink-0" />
                                        <span className="text-sm font-bold text-foreground font-mono">{startTime}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Progress Indicator */}
                            <div className="w-full mb-6 text-left">
                                <div className="flex justify-between items-center mb-1.5 text-xs">
                                    <span className="font-bold text-primary">Progreso de Conteo</span>
                                    <span className="font-bold text-foreground font-mono">{progressPercent}%</span>
                                </div>
                                <div className="h-3 w-full bg-muted rounded-full overflow-hidden relative border border-border/50">
                                    <div
                                        className="h-full rounded-full progress-shimmer transition-all duration-500 ease-in-out"
                                        style={{ width: `${progressPercent}%` }}
                                    />
                                </div>
                                <p className="text-[11px] text-text-secondary mt-3 flex items-center justify-center gap-1.5 font-mono">
                                    <RotateCcw className="size-3.5 animate-spin-slow text-primary" />
                                    {scanLogs[0]?.message || 'Verificando existencias físicas de la sucursal'}
                                </p>
                            </div>

                            <div className="w-full border-t border-border/50 pt-3 text-center text-[10px] font-medium text-muted-foreground">
                                Auditoría: {auditoriaActiva?.Guid ?? auditoriaActiva?.guid}
                            </div>

                        </Card>

                        {/* Footer Branding */}
                        <div className="mt-8 flex flex-col items-center opacity-40 text-center">
                            <span className="text-lg font-black tracking-widest text-foreground uppercase">Kommerze</span>
                            <span className="text-[10px] text-text-muted mt-0.5">Powered by Softi Digital</span>
                        </div>
                    </div>
                </div>
            )}


            {/* ========================================================================= */}
            {/* 3. RECONCILIATION VIEW */}
            {/* ========================================================================= */}
            {status === 'reconciliation' && (
                <div className="space-y-6 animate-slide-up">
                    <div className="grid grid-cols-12 gap-6">
                        {/* Left side (Summary Table of discrepancies only) */}
                        <div className="col-span-12 lg:col-span-8 space-y-6">
                            <Card className="overflow-hidden rounded-2xl border border-white/70 bg-white/65 shadow-[0_18px_45px_-35px_rgba(20,54,110,.5)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[.04]">
                                <CardHeader className="pb-3 border-b border-border">
                                    <CardTitle className="text-base font-bold text-danger-600">Discrepancias a Conciliar</CardTitle>
                                    <CardDescription className="text-xs">
                                        Solo se listan los productos que requieren un ajuste de stock física vs lógica
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead>
                                                <tr className="border-b border-border/70 bg-slate-50/90 text-xs font-bold uppercase text-muted-foreground dark:bg-white/[.055]">
                                                    <th className="px-5 py-3">Producto</th>
                                                    <th className="px-5 py-3 font-mono">SKU</th>
                                                    <th className="px-5 py-3 text-right">Teórico</th>
                                                    <th className="px-5 py-3 text-right">Físico</th>
                                                    <th className="px-5 py-3 text-right">Ajuste</th>
                                                    <th className="px-5 py-3 text-center">Acción</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border/60">
                                                {countedItems.filter(item => item.diff !== 0).map((item) => (
                                                    <tr key={item.id} className="transition-colors hover:bg-blue-50/40 dark:hover:bg-white/[.035]">
                                                        <td className="px-5 py-3 font-semibold text-foreground">{item.name}</td>
                                                        <td className="px-5 py-3 font-mono text-xs text-text-secondary">{item.sku}</td>
                                                        <td className="px-5 py-3 text-right text-text-secondary">{item.expected}</td>
                                                        <td className="px-5 py-3 text-right font-bold">{item.counted}</td>
                                                        <td className={`px-5 py-3 text-right font-bold ${item.diff > 0 ? 'text-warning-600' : 'text-danger-600'}`}>
                                                            {item.diff > 0 ? `+${item.diff}` : item.diff}
                                                        </td>
                                                        <td className="px-5 py-3 text-center">
                                                            <Badge
                                                                variant={item.diff > 0 ? 'warning' : 'destructive'}
                                                                appearance="outline"
                                                                size="xs"
                                                                className="font-bold rounded-md"
                                                            >
                                                                {item.diff > 0 ? 'Incrementar Stock' : 'Disminuir Stock'}
                                                            </Badge>
                                                        </td>
                                                    </tr>
                                                ))}
                                                {countedItems.filter(item => item.diff !== 0).length === 0 && (
                                                    <tr>
                                                        <td colSpan="6" className="text-center py-8 text-text-muted italic">
                                                            No se detectaron discrepancias. ¡Inventario 100% conciliado!
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Right side (Financial impact & Signoff) */}
                        <div className="col-span-12 lg:col-span-4 space-y-6">
                            {/* Financial Impact Card */}
                            <Card className="overflow-hidden rounded-2xl border border-white/70 bg-white/65 shadow-[0_18px_45px_-35px_rgba(20,54,110,.5)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[.04]">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-base font-bold">Resumen de Conciliación</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-3 rounded-2xl border border-[#e3ebf7]/90 bg-white/55 p-4 dark:border-white/10 dark:bg-white/[.035]">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-text-secondary">Diferencias Totales:</span>
                                            <span className="font-bold font-mono text-foreground">{totalDiscrepancies} productos</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-text-secondary">Unidades Faltantes:</span>
                                            <span className="font-bold font-mono text-danger-600">
                                                {countedItems.filter(item => item.diff < 0).reduce((sum, item) => sum + Math.abs(item.diff), 0)} u
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-text-secondary">Unidades Sobrantes:</span>
                                            <span className="font-bold font-mono text-warning-600">
                                                {countedItems.filter(item => item.diff > 0).reduce((sum, item) => sum + item.diff, 0)} u
                                            </span>
                                        </div>
                                        <div className="border-t border-border pt-2.5 flex justify-between items-center">
                                            <span className="text-sm font-bold text-foreground">Impacto Financiero Est.:</span>
                                            <div className="flex items-center gap-1 text-base font-extrabold">
                                                {financialImpact >= 0 ? (
                                                    <TrendingUp className="size-4 text-success" />
                                                ) : (
                                                    <TrendingDown className="size-4 text-danger animate-pulse" />
                                                )}
                                                <span className={financialImpact >= 0 ? 'text-success' : 'text-danger'}>
                                                    {financialImpact >= 0 ? '+' : ''}${financialImpact.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-blue-200/80 bg-blue-50/35 p-4 dark:border-blue-400/20 dark:bg-blue-400/[.035]"><div className="flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-300"><Info className="size-4" />Resultado oficial de KommerzeCloudAPI</div><p className="mt-2 text-[11px] leading-5 text-muted-foreground">Estos valores fueron consultados después de finalizar el conteo. Revisa las diferencias antes de decidir si deseas aplicarlas a las existencias locales.</p><p className="mt-3 text-[10px] font-semibold text-foreground">Autoriza: {user?.Nombre || user?.CorreoElectronico || 'Usuario actual'}</p></div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            )}
            {status === 'completed' && finalResult && (
                <div className="space-y-4 animate-slide-up"><section className="rounded-2xl border border-emerald-500/20 bg-white/80 p-5 shadow-sm backdrop-blur-xl dark:bg-white/[.04]"><div className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><Check className="size-5" /></span><div><h2 className="text-base font-bold">Auditoría finalizada</h2><p className="mt-0.5 text-[11px] text-muted-foreground">El sistema fue liberado y ya puedes volver a operar normalmente.</p></div></div><div className="text-right"><p className="text-xs font-bold">{read(finalResult, 'ajustoExistencias', 'AjustoExistencias') ? 'Existencias ajustadas' : 'Sin ajuste de existencias'}</p><p className="mt-1 text-[10px] text-muted-foreground">{new Date(read(finalResult, 'fechaFinalizacion', 'FechaFinalizacion')).toLocaleString('es-MX')}</p></div></div></section><section className="overflow-hidden rounded-2xl border border-white/70 bg-white/75 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-white/[.04]"><div className="flex items-center justify-between border-b px-5 py-4"><div><h3 className="text-sm font-bold">Copia del conteo conciliado</h3><p className="mt-0.5 text-[11px] text-muted-foreground">Existencia registrada, conteo físico y diferencia de cada presentación auditada.</p></div><span className="rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">{(read(finalResult, 'productos', 'Productos') || []).length} productos</span></div><div className="max-h-[calc(100vh-360px)] overflow-auto"><table className="w-full min-w-[820px] text-left"><thead className="sticky top-0 bg-slate-50/95 text-[10px] uppercase tracking-wider text-muted-foreground dark:bg-slate-900/95"><tr><th className="px-5 py-3">Código</th><th className="px-5 py-3">Producto</th><th className="px-5 py-3">Empaque</th><th className="px-5 py-3 text-right">Existencia</th><th className="px-5 py-3 text-right">Conteo</th><th className="px-5 py-3 text-right">Diferencia</th></tr></thead><tbody className="divide-y divide-border/60">{(read(finalResult, 'productos', 'Productos') || []).map(item => { const diff = Number(read(item, 'diferencia', 'Diferencia') || 0); return <tr key={read(item, 'nivelGuid', 'NivelGuid')}><td className="px-5 py-3 font-mono text-xs text-muted-foreground">{read(item, 'codigo', 'Codigo') || '—'}</td><td className="px-5 py-3 text-xs font-semibold">{read(item, 'descripcion', 'Descripcion')}</td><td className="px-5 py-3 text-xs text-muted-foreground">{read(item, 'empaque', 'Empaque')}</td><td className="px-5 py-3 text-right text-xs">{read(item, 'existencia', 'Existencia')}</td><td className="px-5 py-3 text-right text-xs font-bold">{read(item, 'conteoFisico', 'ConteoFisico')}</td><td className={`px-5 py-3 text-right text-xs font-bold ${diff < 0 ? 'text-red-600' : diff > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>{diff > 0 ? `+${diff}` : diff}</td></tr>; })}</tbody></table></div></section><section className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border bg-white/75 p-4"><div><p className="text-xs font-bold">Reporte de diferencias</p><p className="mt-1 text-[10px] text-muted-foreground">El PDF incluye únicamente productos con diferencias.</p></div><div className="flex flex-wrap items-center gap-2"><button disabled={Boolean(reportBusy)} onClick={openAuditReport} className="flex h-10 items-center gap-2 rounded-xl border px-4 text-xs font-semibold text-primary disabled:opacity-50"><FileText className="size-4" />{reportBusy === 'pdf' ? 'Generando…' : 'Ver / imprimir PDF'}</button><div className="relative"><Mail className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /><input type="email" value={reportEmail} onChange={event => setReportEmail(event.target.value)} placeholder="correo@destino.com" className="h-10 w-56 rounded-xl border bg-background pl-9 pr-3 text-xs outline-none focus:border-primary/50" /></div><button disabled={Boolean(reportBusy)} onClick={emailAuditReport} className="flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white disabled:opacity-50"><Send className="size-4" />{reportBusy === 'email' ? 'Enviando…' : 'Enviar PDF'}</button><button onClick={() => navigate('/home')} className="h-10 rounded-xl bg-primary px-5 text-xs font-bold text-primary-foreground">Volver al inicio</button></div></section></div>
            )}
            </div>
            </div>

            {(status === 'setup' || status === 'active' || status === 'reconciliation') && (
                <footer className="z-[var(--z-layer-raised)] shrink-0 border-t border-border/70 bg-background/90 px-6 py-3 backdrop-blur-xl">
                    <div className="mx-auto flex max-w-[1320px] justify-end gap-2">
                        {status === 'setup' ? (
                            <>
                                <button type="button" onClick={() => navigate('/home')} className="h-10 rounded-xl border border-border/70 bg-background px-5 text-xs font-semibold text-foreground transition hover:bg-muted">
                                    Cancelar
                                </button>
                                <button type="button" onClick={handleStartAudit} className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#0876f9] to-[#075fd1] px-5 text-xs font-semibold text-white shadow-[0_10px_22px_-14px_rgba(8,118,249,.75)] transition hover:brightness-105">
                                    <ClipboardCheck className="size-4" />
                                    Iniciar auditoría
                                </button>
                            </>
                        ) : status === 'active' ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (confirm('¿Desea pausar la auditoría y regresar al panel de configuración? El conteo no se perderá.')) {
                                            setStatus('setup');
                                        }
                                    }}
                                    className="h-10 rounded-xl border border-border/70 bg-background px-5 text-xs font-semibold text-foreground transition hover:bg-muted"
                                >
                                    Pausar conteo
                                </button>
                                <button type="button" disabled={reconcilingAudit} onClick={handleReconcileAudit} className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#0876f9] to-[#075fd1] px-5 text-xs font-semibold text-white shadow-[0_10px_22px_-14px_rgba(8,118,249,.75)] transition hover:brightness-105 disabled:opacity-50">
                                    {reconcilingAudit ? <RotateCcw className="size-4 animate-spin" /> : <Check className="size-4" />}
                                    {reconcilingAudit ? 'Obteniendo resultados…' : 'Finalizar y conciliar'}
                                </button>
                            </>
                        ) : (
                            <>
                                <button type="button" onClick={() => setCloseDialogOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#0876f9] to-[#075fd1] px-5 text-xs font-semibold text-white shadow-[0_10px_22px_-14px_rgba(8,118,249,.75)] transition hover:brightness-105">
                                    <Check className="size-4" />
                                    Autorizar y cerrar auditoría
                                </button>
                            </>
                        )}
                    </div>
                </footer>
            )}
            {reportPdf?.url && <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/50 p-5 backdrop-blur-sm"><div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl"><div className="flex items-center justify-between border-b px-5 py-4"><div><p className="text-sm font-bold">Reporte de diferencias</p><p className="mt-0.5 text-[10px] text-muted-foreground">{reportPdf.fileName} · Usa los controles del visor para imprimir o guardar.</p></div><button onClick={() => setReportPdf(current => { if (current?.url) URL.revokeObjectURL(current.url); return null; })} className="flex size-9 items-center justify-center rounded-xl hover:bg-muted"><X className="size-5" /></button></div><iframe title="Reporte de auditoría" src={reportPdf.url} className="min-h-0 flex-1 bg-muted" /></div></div>}
            <CloseAuditDialog open={closeDialogOpen} loading={closingAudit} onClose={() => setCloseDialogOpen(false)} onConfirm={handleAuthorizeAudit} />
            </div>
        </div>
    );
}
