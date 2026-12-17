"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  Database,
  Download,
  FileUp,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const STORAGE_KEY_FINANZAS_LIMPIO = "llabres_pocovi_finanzas_limpio_v2";
const PLANTILLA_EMPLEADOS = 15;

type ModalidadSalida =
  | "FACTURA_PROVEEDOR"
  | "CONFIRMING"
  | "PRESTAMO"
  | "GASTO_VARIOS";
type ModalidadEntrada =
  | "TRANSFERENCIA"
  | "PAGARE"
  | "CONFIRMACION_PAGO";
type EstadoSalida = "PENDIENTE" | "PARCIAL" | "PAGADO";
type EstadoEntrada = "PENDIENTE" | "PARCIAL" | "CONFIRMADO" | "COBRADO";
type PanelEmergente =
  | "NINGUNO"
  | "NUEVO_MOVIMIENTO"
  | "PROYECCION_MESES"
  | "LISTA_COMPLETA";

interface AdjuntoDoc {
  nombre: string;
  tipoMime: string;
  tamanoKb: number;
  dataUrl: string;
}

interface ClienteBD {
  id: string;
  nombre: string;
}

interface FijoRecurrente {
  id: string;
  concepto: string;
  importeBase: number;
  diaMes: number;
  desdeMes: string;
  activo: boolean;
}

interface AjusteFijoMes {
  [clave: string]: {
    importe?: number;
    importePagado?: number;
    pagado?: boolean;
    diaMes?: number;
  };
}

interface SalidaProgramada {
  id: string;
  modalidad: ModalidadSalida;
  concepto: string;
  referencia: string;
  fecha: string;
  importe: number;
  pagado: number;
  estado: EstadoSalida;
  adjunto?: AdjuntoDoc;
}

interface EntradaProgramada {
  id: string;
  cliente: string;
  factura: string;
  referencia?: string;
  modalidad: ModalidadEntrada;
  fecha: string;
  importe: number;
  cobrado: number;
  estado: EstadoEntrada;
  adjunto?: AdjuntoDoc;
}

interface ItemDia {
  id: string;
  tipo: "ENTRADA" | "SALIDA";
  origen: "FIJO" | "PAGO" | "COBRO";
  fecha: string;
  titulo: string;
  subtitulo: string;
  etiqueta: string;
  pendiente: number;
  completado: boolean;
  estadoTexto: string;
  adjunto?: AdjuntoDoc;
  fijoClave?: string;
  fijoImporte?: number;
  fijoDia?: number;
  pago?: SalidaProgramada;
  cobro?: EntradaProgramada;
}

function obtenerMesHoy(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function obtenerFechaHoy(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

function eur(n: number): string {
  return `${Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function etiquetaSalida(m: ModalidadSalida): string {
  if (m === "CONFIRMING") return "Confirming";
  if (m === "PRESTAMO") return "Préstamo";
  if (m === "GASTO_VARIOS") return "Gasto";
  return "Factura gasto";
}

function etiquetaEntrada(m: ModalidadEntrada): string {
  if (m === "PAGARE") return "Pagaré";
  if (m === "CONFIRMACION_PAGO") return "Confirmación";
  return "Transferencia";
}

function fechaValida(v: unknown, def: string): string {
  if (!v) return def;
  const s = String(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : def;
}

function diasEntre(fIso: string, refIso: string): number {
  const a = fIso.split("-").map(Number);
  const b = refIso.split("-").map(Number);
  if (
    a.length !== 3 ||
    b.length !== 3 ||
    a.some((x) => !Number.isFinite(x)) ||
    b.some((x) => !Number.isFinite(x))
  ) {
    return 999;
  }
  return Math.round(
    (Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / 86400000
  );
}

function numDeFila(row: Record<string, unknown>, claves: string[]): number {
  for (const k of claves) {
    const v = row[k];
    if (v !== null && v !== undefined && v !== "") {
      const n = Number(v);
      if (Number.isFinite(n) && n !== 0) return n;
    }
  }
  for (const k of claves) {
    const v = row[k];
    if (v !== null && v !== undefined && v !== "") {
      const n = Number(v);
      if (Number.isFinite(n)) return n;
    }
  }
  return 0;
}

function pendienteEntrada(c: {
  importe: number;
  cobrado?: number;
  estado: EstadoEntrada;
}): number {
  if (c.estado === "COBRADO") return 0;
  const cub = Math.min(c.importe, Math.max(0, Number(c.cobrado) || 0));
  return Number(Math.max(0, c.importe - cub).toFixed(2));
}

function pendienteSalida(p: {
  importe: number;
  pagado?: number;
  estado: EstadoSalida;
}): number {
  if (p.estado === "PAGADO") return 0;
  const cub = Math.min(p.importe, Math.max(0, Number(p.pagado) || 0));
  return Number(Math.max(0, p.importe - cub).toFixed(2));
}

function mapEntradaBD(
  row: Record<string, unknown>,
  i: number,
  hoy: string
): EntradaProgramada {
  const estRaw = String(row.estado ?? row.status ?? "").toUpperCase();
  const cobBool = Boolean(row.cobrado ?? row.pagada);
  const importe = numDeFila(row, ["importe", "total", "monto", "importe_total"]);
  const cobPrev = numDeFila(row, [
    "importe_cobrado",
    "cobrado_importe",
    "pagado_importe",
  ]);

  let estado: EstadoEntrada = "PENDIENTE";
  if (cobBool || estRaw.includes("COBR") || estRaw.includes("PAG")) {
    estado = "COBRADO";
  } else if (estRaw.includes("PARC")) {
    estado = "PARCIAL";
  } else if (estRaw.includes("CONF")) {
    estado = "CONFIRMADO";
  }

  const mRaw = String(
    row.medio ?? row.forma_pago ?? row.tipo_cobro ?? ""
  ).toUpperCase();
  let modalidad: ModalidadEntrada = "TRANSFERENCIA";
  if (mRaw.includes("PAGAR")) modalidad = "PAGARE";
  else if (mRaw.includes("CONF")) modalidad = "CONFIRMACION_PAGO";

  return {
    id: String(row.id ?? `bd-en-${i}`),
    factura: String(row.num_factura ?? row.numero ?? `FAC-${i + 1}`),
    cliente: String(
      row.cliente ?? row.cliente_nombre ?? row.nombre_cliente ?? "CLIENTE"
    ).toUpperCase(),
    referencia: String(row.referencia ?? row.ref_pagare ?? ""),
    modalidad,
    fecha: fechaValida(
      row.fecha_prevista ??
        row.fecha_vencimiento ??
        row.vencimiento ??
        row.fecha,
      hoy
    ),
    importe,
    cobrado: estado === "COBRADO" ? importe : cobPrev,
    estado,
  };
}

function leerDoc(file: File): Promise<AdjuntoDoc> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        nombre: file.name,
        tipoMime: file.type || "application/octet-stream",
        tamanoKb: Math.max(1, Math.round(file.size / 1024)),
        dataUrl: String(reader.result || ""),
      });
    reader.onerror = () => reject(reader.error || new Error("Error archivo"));
    reader.readAsDataURL(file);
  });
}

function descargarAdjunto(doc: AdjuntoDoc) {
  if (!doc.dataUrl) return;
  const a = document.createElement("a");
  a.href = doc.dataUrl;
  a.download = doc.nombre;
  a.click();
}

function exportarCsv(nombre: string, filas: string[][]) {
  const csv = filas
    .map((r) =>
      r.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(";")
    )
    .join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

function celdasCalendarioMes(mesIso: string): Array<{
  fechaIso: string;
  diaNum: number;
  enMes: boolean;
}> {
  const [yStr, mStr] = mesIso.split("-");
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || new Date().getMonth() + 1) - 1;

  const primerDia = new Date(Date.UTC(year, monthIdx, 1));
  const diaSemanaLun0 = (primerDia.getUTCDay() + 6) % 7;
  const diasEnMes = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const diasMesAnterior = new Date(Date.UTC(year, monthIdx, 0)).getUTCDate();

  const celdas: Array<{ fechaIso: string; diaNum: number; enMes: boolean }> = [];

  for (let i = diaSemanaLun0 - 1; i >= 0; i--) {
    const d = diasMesAnterior - i;
    const prevDate = new Date(Date.UTC(year, monthIdx - 1, d));
    celdas.push({
      fechaIso: `${prevDate.getUTCFullYear()}-${String(
        prevDate.getUTCMonth() + 1
      ).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      diaNum: d,
      enMes: false,
    });
  }

  for (let d = 1; d <= diasEnMes; d++) {
    celdas.push({
      fechaIso: `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`,
      diaNum: d,
      enMes: true,
    });
  }

  let siguienteDia = 1;
  while (celdas.length % 7 !== 0) {
    const nextDate = new Date(Date.UTC(year, monthIdx + 1, siguienteDia));
    celdas.push({
      fechaIso: `${nextDate.getUTCFullYear()}-${String(
        nextDate.getUTCMonth() + 1
      ).padStart(2, "0")}-${String(siguienteDia).padStart(2, "0")}`,
      diaNum: siguienteDia,
      enMes: false,
    });
    siguienteDia++;
  }

  return celdas;
}

export default function ControlFinancieroPage() {
  const [fechaHoy, setFechaHoy] = useState<string>(obtenerFechaHoy);
  const [mesActual, setMesActual] = useState<string>(obtenerMesHoy);
  const [diaSeleccionado, setDiaSeleccionado] = useState<string>(obtenerFechaHoy);
  const [panel, setPanel] = useState<PanelEmergente>("NINGUNO");

  // Estado inicial en 0 sin datos ficticios
  const [saldoBanco, setSaldoBanco] = useState<number>(0);
  const [fijos, setFijos] = useState<FijoRecurrente[]>([]);
  const [ajustesFijos, setAjustesFijos] = useState<AjusteFijoMes>({});
  const [salidas, setSalidas] = useState<SalidaProgramada[]>([]);
  const [entradas, setEntradas] = useState<EntradaProgramada[]>([]);

  const [usarBd, setUsarBd] = useState<boolean>(true);
  const [clientesBd, setClientesBd] = useState<ClienteBD[]>([]);
  const [sincronizando, setSincronizando] = useState<boolean>(false);
  const [hidratado, setHidratado] = useState<boolean>(false);
  const [alerta, setAlerta] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState<string>("");
  const [soloPendientes, setSoloPendientes] = useState<boolean>(false);

  // Formulario nuevo movimiento
  const [tipoAlta, setTipoAlta] = useState<"ENTRADA" | "SALIDA" | "FIJO">(
    "SALIDA"
  );
  const [altaFecha, setAltaFecha] = useState<string>(obtenerFechaHoy);
  const [altaCliente, setAltaCliente] = useState<string>("");
  const [altaFactura, setAltaFactura] = useState<string>("");
  const [altaConcepto, setAltaConcepto] = useState<string>("");
  const [altaReferencia, setAltaReferencia] = useState<string>("");
  const [altaModEntrada, setAltaModEntrada] =
    useState<ModalidadEntrada>("TRANSFERENCIA");
  const [altaModSalida, setAltaModSalida] =
    useState<ModalidadSalida>("FACTURA_PROVEEDOR");
  const [altaImporte, setAltaImporte] = useState<string>("");
  const [altaPorEmpleado, setAltaPorEmpleado] = useState<string>("");
  const [altaCubierto, setAltaCubierto] = useState<string>("");
  const [altaEstadoEntrada, setAltaEstadoEntrada] =
    useState<EstadoEntrada>("PENDIENTE");
  const [altaEstadoSalida, setAltaEstadoSalida] =
    useState<EstadoSalida>("PENDIENTE");
  const [altaAdjunto, setAltaAdjunto] = useState<AdjuntoDoc | undefined>(
    undefined
  );

  // Parcial / Edición
  const [parcialTarget, setParcialTarget] = useState<string | null>(null);
  const [parcialMonto, setParcialMonto] = useState<string>("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitulo, setEditTitulo] = useState<string>("");
  const [editFecha, setEditFecha] = useState<string>("");
  const [editTotal, setEditTotal] = useState<string>("");
  const [editCubierto, setEditCubierto] = useState<string>("0");
  const [editDiaFijo, setEditDiaFijo] = useState<string>("25");

  const catalogoClientes = useMemo(() => {
    const mapCli = new Map<string, string>();
    clientesBd.forEach((c) => {
      const n = c.nombre.trim().toUpperCase();
      if (n) mapCli.set(n, n);
    });
    entradas.forEach((e) => {
      const n = e.cliente.trim().toUpperCase();
      if (n) mapCli.set(n, n);
    });
    return Array.from(mapCli.values()).sort();
  }, [clientesBd, entradas]);

  const sincronizarBd = useCallback(
    async (refHoy = fechaHoy) => {
      if (!supabase) return;
      setSincronizando(true);
      try {
        const resCli = await supabase.from("clientes").select("*").limit(300);
        if (
          !resCli.error &&
          Array.isArray(resCli.data) &&
          resCli.data.length > 0
        ) {
          const list = resCli.data
            .map((r, idx) => {
              const row = r as Record<string, unknown>;
              const nombre = String(
                row.nombre ?? row.razon_social ?? row.cliente ?? row.name ?? ""
              ).trim();
              return nombre
                ? { id: String(row.id ?? `c-${idx}`), nombre }
                : null;
            })
            .filter((x): x is ClienteBD => Boolean(x));
          if (list.length > 0) setClientesBd(list);
        }

        for (const tabla of ["facturas", "cobros"]) {
          const res = await supabase.from(tabla).select("*").limit(300);
          if (!res.error && Array.isArray(res.data) && res.data.length > 0) {
            const mapeadas = res.data.map((r, i) =>
              mapEntradaBD(r as Record<string, unknown>, i, refHoy)
            );
            setEntradas(mapeadas);
            break;
          }
        }
      } catch {
        // Conserva datos locales si la tabla o red no responde
      } finally {
        setSincronizando(false);
      }
    },
    [fechaHoy]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hoy = obtenerFechaHoy();
    setFechaHoy(hoy);
    setDiaSeleccionado(hoy);
    setAltaFecha(hoy);

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_FINANZAS_LIMPIO);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.saldoBanco === "number") setSaldoBanco(p.saldoBanco);
        if (typeof p.usarBd === "boolean") setUsarBd(p.usarBd);
        if (Array.isArray(p.fijos)) setFijos(p.fijos);
        if (p.ajustesFijos && typeof p.ajustesFijos === "object")
          setAjustesFijos(p.ajustesFijos);
        if (Array.isArray(p.salidas)) setSalidas(p.salidas);
        if (Array.isArray(p.entradas)) setEntradas(p.entradas);
      }
    } catch {
      // Ignora error local
    } finally {
      setHidratado(true);
    }
    void sincronizarBd(hoy);
  }, [sincronizarBd]);

  useEffect(() => {
    if (!hidratado || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY_FINANZAS_LIMPIO,
        JSON.stringify({
          saldoBanco,
          usarBd,
          fijos,
          ajustesFijos,
          salidas,
          entradas,
        })
      );
    } catch {
      setAlerta("Archivo demasiado grande para guardar en local.");
    }
  }, [hidratado, saldoBanco, usarBd, fijos, ajustesFijos, salidas, entradas]);

  const mesesDisponibles = useMemo(() => {
    const s = new Set<string>([mesActual]);
    entradas.forEach((e) => e.fecha && s.add(e.fecha.slice(0, 7)));
    salidas.forEach((p) => p.fecha && s.add(p.fecha.slice(0, 7)));
    fijos.forEach((f) => f.desdeMes && s.add(f.desdeMes));
    return Array.from(s).sort();
  }, [entradas, salidas, fijos, mesActual]);

  const proyeccionMeses = useMemo(() => {
    const base = mesesDisponibles.map((mes) => {
      const fijosMes = fijos
        .filter((f) => f.activo && mes >= f.desdeMes)
        .map((f) => {
          const clave = `${mes}__${f.id}`;
          const aj = ajustesFijos[clave] || {};
          const imp =
            typeof aj.importe === "number" ? aj.importe : f.importeBase;
          const diaMes =
            typeof aj.diaMes === "number"
              ? Math.min(28, Math.max(1, aj.diaMes))
              : f.diaMes;
          const pag = Boolean(aj.pagado);
          const cub = pag ? imp : Math.min(imp, Number(aj.importePagado) || 0);
          return {
            clave,
            id: f.id,
            concepto: f.concepto,
            diaMes,
            importe: imp,
            cubierto: cub,
            pagado: pag,
          };
        });

      const salidasMes = salidas.filter((s) => s.fecha.slice(0, 7) === mes);
      const entradasMes = entradas.filter((e) => e.fecha.slice(0, 7) === mes);

      const porPagar = Number(
        (
          fijosMes
            .filter((x) => !x.pagado)
            .reduce((a, b) => a + Math.max(0, b.importe - b.cubierto), 0) +
          salidasMes
            .filter((s) => s.estado !== "PAGADO")
            .reduce((a, b) => a + pendienteSalida(b), 0)
        ).toFixed(2)
      );

      const porCobrar = Number(
        entradasMes
          .filter((e) => e.estado !== "COBRADO")
          .reduce((a, b) => a + pendienteEntrada(b), 0)
          .toFixed(2)
      );

      const cobradoMes = Number(
        entradasMes
          .reduce(
            (a, b) => a + (b.estado === "COBRADO" ? b.importe : b.cobrado || 0),
            0
          )
          .toFixed(2)
      );

      const pagadoMes = Number(
        (
          fijosMes.reduce((a, b) => a + b.cubierto, 0) +
          salidasMes.reduce(
            (a, b) => a + (b.estado === "PAGADO" ? b.importe : b.pagado || 0),
            0
          )
        ).toFixed(2)
      );

      return {
        mes,
        fijosMes,
        salidasMes,
        entradasMes,
        porPagar,
        porCobrar,
        cobradoMes,
        pagadoMes,
        netoMes: Number((porCobrar - porPagar).toFixed(2)),
      };
    });

    let corr = saldoBanco;
    return base.map((m) => {
      corr = Number((corr + m.netoMes).toFixed(2));
      return { ...m, cierre: corr };
    });
  }, [mesesDisponibles, fijos, ajustesFijos, salidas, entradas, saldoBanco]);

  const datosMes = useMemo(() => {
    return (
      proyeccionMeses.find((m) => m.mes === mesActual) || {
        mes: mesActual,
        fijosMes: [],
        salidasMes: [],
        entradasMes: [],
        porPagar: 0,
        porCobrar: 0,
        cobradoMes: 0,
        pagadoMes: 0,
        netoMes: 0,
        cierre: saldoBanco,
      }
    );
  }, [proyeccionMeses, mesActual, saldoBanco]);

  const todosLosEventos = useMemo<ItemDia[]>(() => {
    const arr: ItemDia[] = [];

    proyeccionMeses.forEach((m) => {
      m.fijosMes.forEach((fm) => {
        const dia = String(Math.min(28, Math.max(1, fm.diaMes))).padStart(2, "0");
        const fecha = `${m.mes}-${dia}`;
        arr.push({
          id: `f-${fm.clave}`,
          tipo: "SALIDA",
          origen: "FIJO",
          fecha,
          titulo: fm.concepto,
          subtitulo: `Fijo mensual · Día ${fm.diaMes}`,
          etiqueta: "Fijo",
          pendiente: fm.pagado ? 0 : Math.max(0, fm.importe - fm.cubierto),
          completado: fm.pagado,
          estadoTexto: fm.pagado ? "PAGADO" : "PENDIENTE",
          fijoClave: fm.clave,
          fijoImporte: fm.importe,
          fijoDia: fm.diaMes,
        });
      });
    });

    salidas.forEach((s) => {
      const pend = pendienteSalida(s);
      arr.push({
        id: `s-${s.id}`,
        tipo: "SALIDA",
        origen: "PAGO",
        fecha: s.fecha,
        titulo: s.concepto,
        subtitulo: s.referencia
          ? `Ref: ${s.referencia}`
          : etiquetaSalida(s.modalidad),
        etiqueta: etiquetaSalida(s.modalidad),
        pendiente: pend,
        completado: s.estado === "PAGADO",
        estadoTexto: s.estado,
        adjunto: s.adjunto,
        pago: s,
      });
    });

    entradas.forEach((e) => {
      const pend = pendienteEntrada(e);
      arr.push({
        id: `e-${e.id}`,
        tipo: "ENTRADA",
        origen: "COBRO",
        fecha: e.fecha,
        titulo: e.cliente,
        subtitulo: e.referencia ? `${e.factura} · ${e.referencia}` : e.factura,
        etiqueta: etiquetaEntrada(e.modalidad),
        pendiente: pend,
        completado: e.estado === "COBRADO",
        estadoTexto: e.estado,
        adjunto: e.adjunto,
        cobro: e,
      });
    });

    return arr.sort((a, b) => a.fecha.localeCompare(b.fecha));
  }, [proyeccionMeses, salidas, entradas]);

  const mapaPorFecha = useMemo(() => {
    const map = new Map<string, ItemDia[]>();
    todosLosEventos.forEach((ev) => {
      const prev = map.get(ev.fecha) || [];
      prev.push(ev);
      map.set(ev.fecha, prev);
    });
    return map;
  }, [todosLosEventos]);

  const celdasCalendario = useMemo(
    () => celdasCalendarioMes(mesActual),
    [mesActual]
  );

  // Saldo acumulado estimado día a día (entradas primero, salidas después)
  const mapaSaldoDia = useMemo(() => {
    const map = new Map<string, number>();
    const fechasOrdenadas = Array.from(
      new Set([
        ...celdasCalendario.map((c) => c.fechaIso),
        ...todosLosEventos.map((ev) => ev.fecha),
      ])
    ).sort();

    let acumulado = saldoBanco;
    fechasOrdenadas.forEach((f) => {
      const evs = mapaPorFecha.get(f) || [];
      evs
        .filter((ev) => !ev.completado && ev.tipo === "ENTRADA")
        .forEach((ev) => {
          acumulado = Number((acumulado + ev.pendiente).toFixed(2));
        });
      evs
        .filter((ev) => !ev.completado && ev.tipo === "SALIDA")
        .forEach((ev) => {
          acumulado = Number((acumulado - ev.pendiente).toFixed(2));
        });
      map.set(f, acumulado);
    });

    return map;
  }, [celdasCalendario, todosLosEventos, mapaPorFecha, saldoBanco]);

  const itemsDiaSeleccionado = useMemo(() => {
    return mapaPorFecha.get(diaSeleccionado) || [];
  }, [mapaPorFecha, diaSeleccionado]);

  const alertasVencidasUOryHoy = useMemo(() => {
    return todosLosEventos.filter((ev) => {
      if (ev.completado) return false;
      const d = diasEntre(ev.fecha, fechaHoy);
      return d <= 2;
    });
  }, [todosLosEventos, fechaHoy]);

  function cambiarMes(delta: number) {
    const [yStr, mStr] = mesActual.split("-");
    const d = new Date(
      Date.UTC(
        Number(yStr) || new Date().getFullYear(),
        (Number(mStr) || new Date().getMonth() + 1) - 1 + delta,
        1
      )
    );
    const nuevoMes = `${d.getUTCFullYear()}-${String(
      d.getUTCMonth() + 1
    ).padStart(2, "0")}`;
    setMesActual(nuevoMes);
    setDiaSeleccionado(`${nuevoMes}-01`);
  }

  function irAHoy() {
    const hoy = obtenerFechaHoy();
    setFechaHoy(hoy);
    setMesActual(hoy.slice(0, 7));
    setDiaSeleccionado(hoy);
  }

  function toggleEntrada(c: EntradaProgramada) {
    const prevCob = c.estado === "COBRADO" ? c.importe : c.cobrado || 0;
    const sig: EstadoEntrada = c.estado === "COBRADO" ? "PENDIENTE" : "COBRADO";
    const nuevoCob = sig === "COBRADO" ? c.importe : 0;
    setSaldoBanco((s) => Number((s + (nuevoCob - prevCob)).toFixed(2)));
    setEntradas((prev) =>
      prev.map((x) =>
        x.id === c.id ? { ...x, estado: sig, cobrado: nuevoCob } : x
      )
    );
  }

  function toggleSalida(p: SalidaProgramada) {
    const prevPag = p.estado === "PAGADO" ? p.importe : p.pagado || 0;
    const sig: EstadoSalida = p.estado === "PAGADO" ? "PENDIENTE" : "PAGADO";
    const nuevoPag = sig === "PAGADO" ? p.importe : 0;
    setSaldoBanco((s) => Number((s - (nuevoPag - prevPag)).toFixed(2)));
    setSalidas((prev) =>
      prev.map((x) =>
        x.id === p.id ? { ...x, estado: sig, pagado: nuevoPag } : x
      )
    );
  }

  function toggleFijo(clave: string, importe: number) {
    const act = ajustesFijos[clave] || {};
    const sig = !act.pagado;
    const prevPag = act.pagado ? importe : Number(act.importePagado) || 0;
    const nuevoPag = sig ? importe : 0;
    setSaldoBanco((s) => Number((s - (nuevoPag - prevPag)).toFixed(2)));
    setAjustesFijos((prev) => ({
      ...prev,
      [clave]: { ...(prev[clave] || {}), pagado: sig, importePagado: nuevoPag },
    }));
  }

  function aplicarParcialItem(item: ItemDia, montoForzado?: number) {
    const monto =
      typeof montoForzado === "number"
        ? montoForzado
        : Number(parcialMonto || 0);
    if (!Number.isFinite(monto) || monto <= 0) return;

    if (item.origen === "COBRO" && item.cobro) {
      const c = item.cobro;
      const prevCob = c.estado === "COBRADO" ? c.importe : c.cobrado || 0;
      const acum = Math.min(c.importe, Number((prevCob + monto).toFixed(2)));
      const sig: EstadoEntrada = acum >= c.importe ? "COBRADO" : "PARCIAL";
      setSaldoBanco((s) => Number((s + (acum - prevCob)).toFixed(2)));
      setEntradas((prev) =>
        prev.map((x) =>
          x.id === c.id ? { ...x, cobrado: acum, estado: sig } : x
        )
      );
    } else if (item.origen === "PAGO" && item.pago) {
      const p = item.pago;
      const prevPag = p.estado === "PAGADO" ? p.importe : p.pagado || 0;
      const acum = Math.min(p.importe, Number((prevPag + monto).toFixed(2)));
      const sig: EstadoSalida = acum >= p.importe ? "PAGADO" : "PARCIAL";
      setSaldoBanco((s) => Number((s - (acum - prevPag)).toFixed(2)));
      setSalidas((prev) =>
        prev.map((x) =>
          x.id === p.id ? { ...x, pagado: acum, estado: sig } : x
        )
      );
    }

    setParcialTarget(null);
    setParcialMonto("");
  }

  function guardarEdicionItem(item: ItemDia) {
    const imp = Math.max(0, Number(editTotal) || 0);
    const cub = Math.min(imp, Math.max(0, Number(editCubierto) || 0));
    const f = fechaValida(editFecha, item.fecha);

    if (item.origen === "COBRO" && item.cobro) {
      const c = item.cobro;
      const prevCob = c.estado === "COBRADO" ? c.importe : c.cobrado || 0;
      setSaldoBanco((s) => Number((s + (cub - prevCob)).toFixed(2)));
      const estado: EstadoEntrada =
        cub >= imp && imp > 0
          ? "COBRADO"
          : cub > 0
          ? "PARCIAL"
          : c.estado === "CONFIRMADO"
          ? "CONFIRMADO"
          : "PENDIENTE";
      setEntradas((prev) =>
        prev.map((x) =>
          x.id === c.id
            ? {
                ...x,
                cliente: (editTitulo.trim() || x.cliente).toUpperCase(),
                fecha: f,
                importe: imp,
                cobrado: cub,
                estado,
              }
            : x
        )
      );
    } else if (item.origen === "PAGO" && item.pago) {
      const p = item.pago;
      const prevPag = p.estado === "PAGADO" ? p.importe : p.pagado || 0;
      setSaldoBanco((s) => Number((s + (prevPag - cub)).toFixed(2)));
      const estado: EstadoSalida =
        cub >= imp && imp > 0 ? "PAGADO" : cub > 0 ? "PARCIAL" : "PENDIENTE";
      setSalidas((prev) =>
        prev.map((x) =>
          x.id === p.id
            ? {
                ...x,
                concepto: editTitulo.trim() || x.concepto,
                fecha: f,
                importe: imp,
                pagado: cub,
                estado,
              }
            : x
        )
      );
    } else if (item.origen === "FIJO" && item.fijoClave) {
      const diaNum = Math.min(
        28,
        Math.max(1, Number(editDiaFijo) || item.fijoDia || 25)
      );
      setAjustesFijos((prev) => ({
        ...prev,
        [item.fijoClave!]: {
          ...(prev[item.fijoClave!] || {}),
          importe: imp,
          diaMes: diaNum,
        },
      }));
    }

    setEditId(null);
  }

  function eliminarItem(item: ItemDia) {
    if (item.origen === "COBRO" && item.cobro) {
      const c = item.cobro;
      const cob = c.estado === "COBRADO" ? c.importe : c.cobrado || 0;
      if (cob > 0) setSaldoBanco((s) => Number((s - cob).toFixed(2)));
      setEntradas((prev) => prev.filter((x) => x.id !== c.id));
    } else if (item.origen === "PAGO" && item.pago) {
      const p = item.pago;
      const pag = p.estado === "PAGADO" ? p.importe : p.pagado || 0;
      if (pag > 0) setSaldoBanco((s) => Number((s + pag).toFixed(2)));
      setSalidas((prev) => prev.filter((x) => x.id !== p.id));
    }
  }

  function duplicarItem(item: ItemDia) {
    if (item.origen === "COBRO" && item.cobro) {
      setEntradas((prev) => [
        ...prev,
        {
          ...item.cobro!,
          id: `en-${Date.now()}`,
          factura: `${item.cobro!.factura}-COPIA`,
          cobrado: 0,
          estado: "PENDIENTE",
        },
      ]);
    } else if (item.origen === "PAGO" && item.pago) {
      setSalidas((prev) => [
        ...prev,
        {
          ...item.pago!,
          id: `sl-${Date.now()}`,
          concepto: `${item.pago!.concepto} (copia)`,
          pagado: 0,
          estado: "PENDIENTE",
        },
      ]);
    }
  }

  function crearDesdePanel(e: React.FormEvent) {
    e.preventDefault();
    const impDirecto = Number(altaImporte);
    const porEmp = Number(altaPorEmpleado);
    const imp =
      Number.isFinite(impDirecto) && impDirecto > 0
        ? impDirecto
        : Number.isFinite(porEmp) && porEmp > 0
        ? Number((porEmp * PLANTILLA_EMPLEADOS).toFixed(2))
        : 0;

    if (!Number.isFinite(imp) || imp < 0) return;
    const f = fechaValida(altaFecha, diaSeleccionado);

    if (tipoAlta === "ENTRADA") {
      if (!altaCliente.trim() || imp <= 0) return;
      let cob = 0;
      let est: EstadoEntrada = altaEstadoEntrada;
      if (est === "COBRADO") cob = imp;
      else if (est === "PARCIAL") {
        cob = Math.min(imp, Math.max(0, Number(altaCubierto) || 0));
        if (cob <= 0) est = "PENDIENTE";
        else if (cob >= imp) est = "COBRADO";
      }
      if (cob > 0) setSaldoBanco((s) => Number((s + cob).toFixed(2)));
      setEntradas((prev) => [
        ...prev,
        {
          id: `en-${Date.now()}`,
          cliente: altaCliente.trim().toUpperCase(),
          factura: altaFactura.trim() || `FAC-${f.slice(0, 4)}-NEW`,
          referencia: altaReferencia.trim(),
          modalidad: altaModEntrada,
          fecha: f,
          importe: imp,
          cobrado: cob,
          estado: est,
          adjunto: altaAdjunto,
        },
      ]);
      setDiaSeleccionado(f);
      setMesActual(f.slice(0, 7));
    } else if (tipoAlta === "SALIDA") {
      if (!altaConcepto.trim() || imp <= 0) return;
      let pag = 0;
      let est: EstadoSalida = altaEstadoSalida;
      if (est === "PAGADO") pag = imp;
      else if (est === "PARCIAL") {
        pag = Math.min(imp, Math.max(0, Number(altaCubierto) || 0));
        if (pag <= 0) est = "PENDIENTE";
        else if (pag >= imp) est = "PAGADO";
      }
      if (pag > 0) setSaldoBanco((s) => Number((s - pag).toFixed(2)));
      setSalidas((prev) => [
        ...prev,
        {
          id: `sl-${Date.now()}`,
          modalidad: altaModSalida,
          concepto: altaConcepto.trim(),
          referencia: altaReferencia.trim() || etiquetaSalida(altaModSalida),
          fecha: f,
          importe: imp,
          pagado: pag,
          estado: est,
          adjunto: altaAdjunto,
        },
      ]);
      setDiaSeleccionado(f);
      setMesActual(f.slice(0, 7));
    } else {
      if (!altaConcepto.trim()) return;
      const diaNum = Math.min(28, Math.max(1, Number(f.slice(8, 10)) || 25));
      setFijos((prev) => [
        ...prev,
        {
          id: `fj-${Date.now()}`,
          concepto: altaConcepto.trim(),
          importeBase: imp,
          diaMes: diaNum,
          desdeMes: f.slice(0, 7),
          activo: true,
        },
      ]);
    }

    setAltaCliente("");
    setAltaFactura("");
    setAltaConcepto("");
    setAltaReferencia("");
    setAltaImporte("");
    setAltaPorEmpleado("");
    setAltaCubierto("");
    setAltaAdjunto(undefined);
    setPanel("NINGUNO");
  }

  function vaciarTodo() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY_FINANZAS_LIMPIO);
    }
    setSaldoBanco(0);
    setFijos([]);
    setAjustesFijos({});
    setSalidas([]);
    setEntradas([]);
    setAlerta(null);
  }

  const totalCobrosMes = datosMes.cobradoMes + datosMes.porCobrar;
  const pctCobrado =
    totalCobrosMes > 0
      ? Math.min(100, Math.round((datosMes.cobradoMes / totalCobrosMes) * 100))
      : 0;

  const eventosFiltradosLista = useMemo(() => {
    return todosLosEventos.filter((ev) => {
      if (soloPendientes && ev.completado) return false;
      if (!busqueda.trim()) return true;
      const q = busqueda.toLowerCase();
      return (
        ev.titulo.toLowerCase().includes(q) ||
        ev.subtitulo.toLowerCase().includes(q) ||
        ev.fecha.includes(q)
      );
    });
  }, [todosLosEventos, soloPendientes, busqueda]);

  return (
    <ModuloShell
      titulo="Control financiero"
      descripcion="Calendario mensual de cobros, pagos y fijos (15 empleados) con saldo acumulado y control diario."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 tabular-nums text-slate-800`}
      >
        {alerta && (
          <div className="bg-amber-50 rounded-[28px] px-4 py-3 text-xs text-amber-900 flex items-center justify-between">
            <span>{alerta}</span>
            <button
              type="button"
              onClick={() => setAlerta(null)}
              className="p-1 rounded-full hover:bg-amber-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* FRANJA SUPERIOR: RESUMEN DEL MES + ACCIONES */}
        <section
          style={{
            boxShadow:
              "0 22px 46px -12px rgba(79, 70, 229, 0.16), inset 0 1px 0 rgba(255,255,255,1)",
          }}
          className="bg-white rounded-[36px] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-50 text-indigo-800 text-xs font-medium">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                <span>{PLANTILLA_EMPLEADOS} empleados</span>
              </span>

              <button
                type="button"
                onClick={() => {
                  setAltaFecha(diaSeleccionado);
                  setPanel("NUEVO_MOVIMIENTO");
                }}
                style={{
                  boxShadow:
                    "0 12px 24px -8px rgba(5, 150, 105, 0.34), inset 0 1px 0 rgba(255,255,255,0.9)",
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir cobro / pago / fijo</span>
              </button>

              <button
                type="button"
                onClick={irAHoy}
                className="px-3.5 py-1.5 rounded-full bg-[#F5F4F0] hover:bg-slate-200/80 text-slate-700 text-xs cursor-pointer"
              >
                Hoy ({fechaHoy})
              </button>

              <button
                type="button"
                onClick={() => setPanel("PROYECCION_MESES")}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F4F0] hover:bg-slate-200/80 text-slate-700 text-xs cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-sky-700" />
                <span>Meses</span>
              </button>

              <button
                type="button"
                onClick={() => setPanel("LISTA_COMPLETA")}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F4F0] hover:bg-slate-200/80 text-slate-700 text-xs cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-slate-600" />
                <span>Buscar / CSV</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F4F0]">
                <Wallet className="w-3.5 h-3.5 text-indigo-600" />
                <span className="text-slate-500">Saldo banco:</span>
                <input
                  type="number"
                  step="0.01"
                  value={saldoBanco}
                  onChange={(e) => setSaldoBanco(Number(e.target.value) || 0)}
                  className="w-24 bg-transparent text-right font-semibold text-slate-900 outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setUsarBd((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F5F4F0] text-[11px] text-slate-700 cursor-pointer"
              >
                <Database className="w-3 h-3 text-emerald-700" />
                <span>
                  {usarBd ? `BD (${catalogoClientes.length})` : "Manual"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void sincronizarBd(fechaHoy)}
                disabled={sincronizando}
                className="p-1.5 rounded-full bg-[#F5F4F0] hover:bg-slate-200/80 text-slate-700 cursor-pointer"
                title="Sincronizar BD"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${sincronizando ? "animate-spin" : ""}`}
                />
              </button>

              <button
                type="button"
                onClick={vaciarTodo}
                className="p-1.5 rounded-full bg-[#F5F4F0] hover:bg-rose-50 text-slate-600 hover:text-rose-700 cursor-pointer"
                title="Poner a cero"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 4 MÉTRICAS DEL MES ACTIVO */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="rounded-[24px] bg-emerald-50/75 px-4 py-3">
              <p className="text-[10px] uppercase tracking-wider text-emerald-800">
                Cobros {mesActual} ({pctCobrado}% cobrado)
              </p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {eur(totalCobrosMes)}
              </p>
              <p className="text-[11px] text-emerald-700">
                Pendiente: {eur(datosMes.porCobrar)}
              </p>
            </div>

            <div className="rounded-[24px] bg-rose-50/75 px-4 py-3">
              <p className="text-[10px] uppercase tracking-wider text-rose-800">
                Pagos + fijos {mesActual}
              </p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {eur(datosMes.pagadoMes + datosMes.porPagar)}
              </p>
              <p className="text-[11px] text-rose-700">
                Pendiente: {eur(datosMes.porPagar)}
              </p>
            </div>

            <div className="rounded-[24px] bg-indigo-50/75 px-4 py-3">
              <p className="text-[10px] uppercase tracking-wider text-indigo-800">
                Neto pendiente {mesActual}
              </p>
              <p
                className={`text-base font-semibold mt-0.5 ${
                  datosMes.netoMes >= 0 ? "text-indigo-900" : "text-rose-700"
                }`}
              >
                {datosMes.netoMes >= 0 ? "+" : ""}
                {eur(datosMes.netoMes)}
              </p>
              <p className="text-[11px] text-slate-500">
                Cobrado ya: {eur(datosMes.cobradoMes)}
              </p>
            </div>

            <div className="rounded-[24px] bg-sky-50/75 px-4 py-3">
              <p className="text-[10px] uppercase tracking-wider text-sky-800">
                Cierre estimado {mesActual}
              </p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {eur(datosMes.cierre)}
              </p>
              <p className="text-[11px] text-slate-500">
                Vencidos / ≤2d: {alertasVencidasUOryHoy.length}
              </p>
            </div>
          </div>
        </section>

        {/* CALENDARIO MENSUAL (8 COLS) + INSPECTOR DIARIO (4 COLS) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <section
            style={{
              boxShadow:
                "0 24px 50px -14px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255,255,255,1)",
            }}
            className="xl:col-span-8 bg-white rounded-[36px] p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-full bg-indigo-50 text-indigo-700">
                  <CalendarIcon className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Calendario financiero · {mesActual}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Cada día muestra cobros (+), pagos (-) y saldo estimado
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => cambiarMes(-1)}
                  className="p-2 rounded-full bg-[#F5F4F0] hover:bg-slate-200/80 text-slate-700 cursor-pointer"
                  aria-label="Mes anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex flex-wrap items-center gap-1">
                  {mesesDisponibles.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMesActual(m);
                        setDiaSeleccionado(`${m}-01`);
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] cursor-pointer ${
                        mesActual === m
                          ? "bg-slate-900 text-white font-medium"
                          : "bg-[#F5F4F0] text-slate-600"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => cambiarMes(1)}
                  className="p-2 rounded-full bg-[#F5F4F0] hover:bg-slate-200/80 text-slate-700 cursor-pointer"
                  aria-label="Mes siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] uppercase tracking-wider text-slate-400 font-medium">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {celdasCalendario.map((celda) => {
                const evs = mapaPorFecha.get(celda.fechaIso) || [];
                const sumaEntradas = evs
                  .filter((x) => x.tipo === "ENTRADA" && !x.completado)
                  .reduce((a, b) => a + b.pendiente, 0);
                const sumaSalidas = evs
                  .filter((x) => x.tipo === "SALIDA" && !x.completado)
                  .reduce((a, b) => a + b.pendiente, 0);
                const saldoDia = mapaSaldoDia.get(celda.fechaIso) ?? saldoBanco;

                const esSeleccionado = celda.fechaIso === diaSeleccionado;
                const esHoy = celda.fechaIso === fechaHoy;
                const estaVencido =
                  !esHoy &&
                  celda.fechaIso < fechaHoy &&
                  (sumaEntradas > 0 || sumaSalidas > 0);

                return (
                  <button
                    key={celda.fechaIso}
                    type="button"
                    onClick={() => setDiaSeleccionado(celda.fechaIso)}
                    className={`min-h-[84px] sm:min-h-[94px] rounded-[22px] p-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                      esSeleccionado
                        ? "bg-indigo-600 text-white shadow-md"
                        : celda.enMes
                        ? "bg-[#F5F4F0]/90 hover:bg-[#F5F4F0] text-slate-800"
                        : "bg-[#F5F4F0]/35 text-slate-400"
                    } ${
                      estaVencido && !esSeleccionado
                        ? "ring-1 ring-rose-300"
                        : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-semibold ${
                          esHoy && !esSeleccionado
                            ? "px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800"
                            : ""
                        }`}
                      >
                        {celda.diaNum}
                      </span>
                      {evs.length > 0 && (
                        <span
                          className={`text-[10px] px-1.5 rounded-full ${
                            esSeleccionado
                              ? "bg-white/20 text-white"
                              : "bg-white text-slate-600"
                          }`}
                        >
                          {evs.length}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 text-[10px] leading-tight">
                      {sumaEntradas > 0 && (
                        <div
                          className={`truncate font-medium ${
                            esSeleccionado
                              ? "text-emerald-200"
                              : "text-emerald-700"
                          }`}
                        >
                          +{Math.round(sumaEntradas).toLocaleString("es-ES")}€
                        </div>
                      )}
                      {sumaSalidas > 0 && (
                        <div
                          className={`truncate font-medium ${
                            esSeleccionado ? "text-rose-200" : "text-rose-700"
                          }`}
                        >
                          -{Math.round(sumaSalidas).toLocaleString("es-ES")}€
                        </div>
                      )}
                      <div
                        className={`truncate text-[9px] ${
                          esSeleccionado
                            ? "text-indigo-100"
                            : saldoDia < 0
                            ? "text-rose-600 font-medium"
                            : "text-slate-500"
                        }`}
                      >
                        {Math.round(saldoDia).toLocaleString("es-ES")}€
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* INSPECTOR DEL DÍA + VENCIDOS / PRÓXIMOS */}
          <aside className="xl:col-span-4 space-y-5 text-xs">
            <section
              style={{
                boxShadow:
                  "0 22px 46px -12px rgba(79, 70, 229, 0.18), inset 0 1px 0 rgba(255,255,255,1)",
              }}
              className="bg-white rounded-[36px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-indigo-600 font-medium">
                    Día seleccionado
                  </span>
                  <h3 className="text-base font-semibold text-slate-900">
                    {diaSeleccionado}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Saldo estimado fin de día:{" "}
                    <strong className="text-slate-800">
                      {eur(mapaSaldoDia.get(diaSeleccionado) ?? saldoBanco)}
                    </strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAltaFecha(diaSeleccionado);
                    setPanel("NUEVO_MOVIMIENTO");
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir</span>
                </button>
              </div>

              {itemsDiaSeleccionado.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-slate-400">
                    No hay movimientos registrados en esta fecha.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAltaFecha(diaSeleccionado);
                      setPanel("NUEVO_MOVIMIENTO");
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#F5F4F0] text-slate-700 text-[11px] cursor-pointer"
                  >
                    Añadir en {diaSeleccionado}
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {itemsDiaSeleccionado.map((ev) => {
                    const editando = editId === ev.id;
                    const parcialAbierto = parcialTarget === ev.id;

                    return (
                      <div
                        key={ev.id}
                        className="rounded-[24px] bg-[#F5F4F0]/85 p-3.5 space-y-2"
                      >
                        {editando ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editTitulo}
                              onChange={(e) => setEditTitulo(e.target.value)}
                              disabled={ev.origen === "FIJO"}
                              className="w-full px-3 py-1.5 bg-white rounded-xl outline-none disabled:opacity-70"
                            />
                            {ev.origen === "FIJO" ? (
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="number"
                                  min="1"
                                  max="28"
                                  value={editDiaFijo}
                                  onChange={(e) =>
                                    setEditDiaFijo(e.target.value)
                                  }
                                  placeholder="Día mes"
                                  className="px-2 py-1 bg-white rounded-xl text-right outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editTotal}
                                  onChange={(e) => setEditTotal(e.target.value)}
                                  placeholder="Importe €"
                                  className="px-2 py-1 bg-white rounded-xl text-right outline-none"
                                />
                              </div>
                            ) : (
                              <div className="grid grid-cols-3 gap-1.5">
                                <input
                                  type="date"
                                  value={editFecha}
                                  onChange={(e) =>
                                    setEditFecha(e.target.value)
                                  }
                                  className="px-2 py-1 bg-white rounded-xl text-[11px] outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editTotal}
                                  onChange={(e) => setEditTotal(e.target.value)}
                                  placeholder="Total"
                                  className="px-2 py-1 bg-white rounded-xl text-right outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editCubierto}
                                  onChange={(e) =>
                                    setEditCubierto(e.target.value)
                                  }
                                  placeholder="Cubierto"
                                  className="px-2 py-1 bg-white rounded-xl text-right outline-none"
                                />
                              </div>
                            )}
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => guardarEdicionItem(ev)}
                                className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[11px] cursor-pointer"
                              >
                                Guardar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditId(null)}
                                className="px-3 py-1 rounded-full bg-white text-slate-700 text-[11px] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate">
                                  {ev.titulo}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {ev.etiqueta} · {ev.subtitulo}
                                </p>
                                {ev.adjunto && (
                                  <button
                                    type="button"
                                    onClick={() => descargarAdjunto(ev.adjunto!)}
                                    className="inline-flex items-center gap-1 mt-1 text-[10px] text-indigo-700 hover:underline cursor-pointer"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>{ev.adjunto.nombre}</span>
                                  </button>
                                )}
                              </div>
                              <span
                                className={`font-semibold shrink-0 ${
                                  ev.tipo === "ENTRADA"
                                    ? "text-emerald-700"
                                    : "text-rose-700"
                                }`}
                              >
                                {ev.tipo === "ENTRADA" ? "+" : "-"}
                                {eur(
                                  ev.completado
                                    ? ev.cobro?.importe ||
                                        ev.pago?.importe ||
                                        ev.fijoImporte ||
                                        0
                                    : ev.pendiente
                                )}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (ev.origen === "COBRO" && ev.cobro)
                                    toggleEntrada(ev.cobro);
                                  else if (ev.origen === "PAGO" && ev.pago)
                                    toggleSalida(ev.pago);
                                  else if (
                                    ev.origen === "FIJO" &&
                                    ev.fijoClave &&
                                    typeof ev.fijoImporte === "number"
                                  ) {
                                    toggleFijo(ev.fijoClave, ev.fijoImporte);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer ${
                                  ev.completado
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                <Check className="w-3 h-3" />
                                <span>{ev.estadoTexto}</span>
                              </button>

                              <div className="flex items-center gap-1">
                                {ev.origen !== "FIJO" && !ev.completado && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setParcialTarget(
                                        parcialAbierto ? null : ev.id
                                      );
                                      setParcialMonto(String(ev.pendiente || ""));
                                    }}
                                    className="px-2 py-1 rounded-full bg-white text-[10px] text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                                  >
                                    Parcial
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditId(ev.id);
                                    setEditTitulo(ev.titulo);
                                    setEditFecha(ev.fecha);
                                    setEditDiaFijo(String(ev.fijoDia ?? 25));
                                    const tot =
                                      ev.cobro?.importe ??
                                      ev.pago?.importe ??
                                      ev.fijoImporte ??
                                      0;
                                    const cub = ev.completado
                                      ? tot
                                      : ev.cobro?.cobrado ??
                                        ev.pago?.pagado ??
                                        0;
                                    setEditTotal(String(tot));
                                    setEditCubierto(String(cub));
                                  }}
                                  className="p-1.5 rounded-full bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                {ev.origen !== "FIJO" && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => duplicarItem(ev)}
                                      className="p-1.5 rounded-full bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
                                    >
                                      <Copy className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => eliminarItem(ev)}
                                      className="p-1.5 rounded-full bg-white text-slate-500 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {parcialAbierto && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={parcialMonto}
                                  onChange={(e) =>
                                    setParcialMonto(e.target.value)
                                  }
                                  className="w-24 px-2 py-1 bg-white rounded-xl text-right text-[11px] outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => aplicarParcialItem(ev)}
                                  className="px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] cursor-pointer"
                                >
                                  Abonar
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    aplicarParcialItem(ev, ev.pendiente)
                                  }
                                  className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] cursor-pointer"
                                >
                                  Todo
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {alertasVencidasUOryHoy.length > 0 && (
              <section
                style={{
                  boxShadow:
                    "0 20px 42px -12px rgba(225, 29, 72, 0.20), inset 0 1px 0 rgba(255,255,255,1)",
                }}
                className="bg-white rounded-[36px] p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-rose-800 font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Vencidos o en ≤ 2 días</span>
                </div>

                <div className="space-y-2">
                  {alertasVencidasUOryHoy.map((av) => (
                    <div
                      key={`al-${av.id}`}
                      onClick={() => {
                        setDiaSeleccionado(av.fecha);
                        setMesActual(av.fecha.slice(0, 7));
                      }}
                      className="rounded-2xl bg-rose-50/70 hover:bg-rose-50 px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          {av.titulo}
                        </p>
                        <p className="text-[11px] text-rose-700">{av.fecha}</p>
                      </div>
                      <span className="font-semibold text-rose-800 shrink-0">
                        {av.tipo === "ENTRADA" ? "+" : "-"}
                        {eur(av.pendiente)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>

        {/* CAJONES EMERGENTES */}
        {panel !== "NINGUNO" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setPanel("NINGUNO")}
            />
            <div
              style={{
                boxShadow:
                  "0 30px 64px -14px rgba(15, 23, 42, 0.28), inset 0 1px 0 rgba(255,255,255,1)",
              }}
              className="relative z-10 w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-[36px] p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-900">
                  {panel === "NUEVO_MOVIMIENTO" &&
                    "Registrar cobro, pago o fijo mensual"}
                  {panel === "PROYECCION_MESES" && "Resumen por meses"}
                  {panel === "LISTA_COMPLETA" && "Buscador y exportación CSV"}
                </h3>
                <button
                  type="button"
                  onClick={() => setPanel("NINGUNO")}
                  className="p-2 rounded-full bg-[#F5F4F0] text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {panel === "NUEVO_MOVIMIENTO" && (
                <form onSubmit={crearDesdePanel} className="space-y-3">
                  <div className="flex gap-2">
                    {(
                      [
                        ["SALIDA", "Pago / Gasto"],
                        ["ENTRADA", "Cobro cliente"],
                        ["FIJO", "Fijo recurrente"],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTipoAlta(k)}
                        className={`px-3.5 py-1.5 rounded-full font-medium cursor-pointer ${
                          tipoAlta === k
                            ? "bg-slate-900 text-white"
                            : "bg-[#F5F4F0] text-slate-600"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="date"
                      value={altaFecha}
                      onChange={(e) => setAltaFecha(e.target.value)}
                      className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                    />

                    {tipoAlta === "ENTRADA" ? (
                      usarBd && catalogoClientes.length > 0 ? (
                        <select
                          value={altaCliente}
                          onChange={(e) => setAltaCliente(e.target.value)}
                          className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                        >
                          <option value="">Cliente (BD)...</option>
                          {catalogoClientes.map((cli) => (
                            <option key={cli} value={cli}>
                              {cli}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={altaCliente}
                          onChange={(e) => setAltaCliente(e.target.value)}
                          placeholder="Cliente"
                          className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                        />
                      )
                    ) : (
                      <input
                        type="text"
                        value={altaConcepto}
                        onChange={(e) => setAltaConcepto(e.target.value)}
                        placeholder={
                          tipoAlta === "FIJO"
                            ? "Concepto fijo mensual"
                            : "Concepto / proveedor"
                        }
                        className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                      />
                    )}

                    {tipoAlta === "ENTRADA" && (
                      <>
                        <input
                          type="text"
                          value={altaFactura}
                          onChange={(e) => setAltaFactura(e.target.value)}
                          placeholder="N.º factura"
                          className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                        />
                        <select
                          value={altaModEntrada}
                          onChange={(e) =>
                            setAltaModEntrada(e.target.value as ModalidadEntrada)
                          }
                          className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                        >
                          <option value="TRANSFERENCIA">Transferencia</option>
                          <option value="PAGARE">Pagaré</option>
                          <option value="CONFIRMACION_PAGO">Confirmación</option>
                        </select>
                        <select
                          value={altaEstadoEntrada}
                          onChange={(e) =>
                            setAltaEstadoEntrada(e.target.value as EstadoEntrada)
                          }
                          className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                        >
                          <option value="PENDIENTE">PENDIENTE</option>
                          <option value="PARCIAL">PARCIAL</option>
                          <option value="CONFIRMADO">CONFIRMADO</option>
                          <option value="COBRADO">COBRADO</option>
                        </select>
                      </>
                    )}

                    {tipoAlta === "SALIDA" && (
                      <>
                        <select
                          value={altaModSalida}
                          onChange={(e) =>
                            setAltaModSalida(e.target.value as ModalidadSalida)
                          }
                          className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                        >
                          <option value="FACTURA_PROVEEDOR">Factura gasto</option>
                          <option value="CONFIRMING">Confirming</option>
                          <option value="PRESTAMO">Préstamo</option>
                          <option value="GASTO_VARIOS">Gasto / varios</option>
                        </select>
                        <input
                          type="text"
                          value={altaReferencia}
                          onChange={(e) => setAltaReferencia(e.target.value)}
                          placeholder="Referencia"
                          className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                        />
                        <select
                          value={altaEstadoSalida}
                          onChange={(e) =>
                            setAltaEstadoSalida(e.target.value as EstadoSalida)
                          }
                          className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                        >
                          <option value="PENDIENTE">PENDIENTE</option>
                          <option value="PARCIAL">PARCIAL</option>
                          <option value="PAGADO">PAGADO</option>
                        </select>
                      </>
                    )}

                    <input
                      type="number"
                      step="0.01"
                      value={altaImporte}
                      onChange={(e) => setAltaImporte(e.target.value)}
                      placeholder="Importe total €"
                      className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                    />

                    <input
                      type="number"
                      step="0.01"
                      value={altaPorEmpleado}
                      onChange={(e) => setAltaPorEmpleado(e.target.value)}
                      placeholder={`Opcional: € x ${PLANTILLA_EMPLEADOS} empleados`}
                      className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                    />

                    {tipoAlta !== "FIJO" && (
                      <>
                        {((tipoAlta === "ENTRADA" &&
                          altaEstadoEntrada === "PARCIAL") ||
                          (tipoAlta === "SALIDA" &&
                            altaEstadoSalida === "PARCIAL")) && (
                          <input
                            type="number"
                            step="0.01"
                            value={altaCubierto}
                            onChange={(e) => setAltaCubierto(e.target.value)}
                            placeholder="Importe ya cubierto €"
                            className="px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl outline-none"
                          />
                        )}
                        <label className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#F5F4F0] rounded-2xl text-slate-600 cursor-pointer">
                          <FileUp className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {altaAdjunto
                              ? altaAdjunto.nombre
                              : "Adjuntar documento"}
                          </span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            className="hidden"
                            onChange={(e) => {
                              const fFile = e.target.files?.[0];
                              if (!fFile) return;
                              void leerDoc(fFile)
                                .then(setAltaAdjunto)
                                .catch(() =>
                                  setAlerta("No se pudo leer el adjunto.")
                                );
                            }}
                          />
                        </label>
                      </>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPanel("NINGUNO")}
                      className="px-4 py-2 rounded-full bg-[#F5F4F0] text-slate-700 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              )}

              {panel === "PROYECCION_MESES" && (
                <div className="space-y-2.5">
                  {proyeccionMeses.map((m) => (
                    <div
                      key={m.mes}
                      onClick={() => {
                        setMesActual(m.mes);
                        setDiaSeleccionado(`${m.mes}-01`);
                        setPanel("NINGUNO");
                      }}
                      className="rounded-2xl bg-[#F5F4F0] hover:bg-indigo-50/70 p-3.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{m.mes}</p>
                        <p className="text-[11px] text-slate-500">
                          Cobrado: {eur(m.cobradoMes)} · Pagado: {eur(m.pagadoMes)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px]">
                        <span className="text-emerald-700 font-medium">
                          Por cobrar: {eur(m.porCobrar)}
                        </span>
                        <span className="text-rose-700 font-medium">
                          Por pagar: {eur(m.porPagar)}
                        </span>
                        <span className="font-semibold text-slate-900">
                          Cierre: {eur(m.cierre)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {panel === "LISTA_COMPLETA" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Filtrar..."
                        className="px-3.5 py-2 bg-[#F5F4F0] rounded-full w-48 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setSoloPendientes((v) => !v)}
                        className={`px-3 py-1.5 rounded-full text-[11px] cursor-pointer ${
                          soloPendientes
                            ? "bg-amber-100 text-amber-900 font-medium"
                            : "bg-[#F5F4F0] text-slate-600"
                        }`}
                      >
                        Solo pendientes
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          exportarCsv(`cobros-${fechaHoy}.csv`, [
                            ["Cliente", "Factura", "Fecha", "Importe", "Estado"],
                            ...entradas.map((e) => [
                              e.cliente,
                              e.factura,
                              e.fecha,
                              String(e.importe),
                              e.estado,
                            ]),
                          ])
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>CSV Cobros</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          exportarCsv(`pagos-${fechaHoy}.csv`, [
                            [
                              "Concepto",
                              "Referencia",
                              "Fecha",
                              "Importe",
                              "Estado",
                            ],
                            ...salidas.map((s) => [
                              s.concepto,
                              s.referencia,
                              s.fecha,
                              String(s.importe),
                              s.estado,
                            ]),
                          ])
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 text-rose-800 cursor-pointer"
                      >
                        <Coins className="w-3 h-3" />
                        <span>CSV Pagos</span>
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {eventosFiltradosLista.length === 0 ? (
                      <p className="py-8 text-center text-slate-400">
                        No hay movimientos todavía.
                      </p>
                    ) : (
                      eventosFiltradosLista.map((ev) => (
                        <div
                          key={`all-${ev.id}`}
                          onClick={() => {
                            setDiaSeleccionado(ev.fecha);
                            setMesActual(ev.fecha.slice(0, 7));
                            setPanel("NINGUNO");
                          }}
                          className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#F5F4F0]/60 px-2 rounded-xl cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {ev.titulo}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {ev.fecha} · {ev.etiqueta} · {ev.estadoTexto}
                            </p>
                          </div>
                          <span
                            className={`font-semibold shrink-0 ${
                              ev.tipo === "ENTRADA"
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {ev.tipo === "ENTRADA" ? "+" : "-"}
                            {eur(ev.pendiente)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}