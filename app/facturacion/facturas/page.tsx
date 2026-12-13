"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import ModuloShell from "../../components/ModuloShell";
import {
  FileSpreadsheet,
  Plus,
  Search,
  Download,
  Copy,
  FileWarning,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  ArrowLeft,
  Save,
  Pencil,
  Wallet,
} from "lucide-react";

type EstadoFactura =
  | "Pendiente"
  | "Cobrada"
  | "Vencida"
  | "Impago"
  | "Parcial";

interface LineaFactura {
  id: string;
  descripcion: string;
  cantidad: number;
  unidad: string;
  precio: number;
  descuentoPct: number;
  impuestoPct: number;
}

interface InformePendienteRef {
  id: string;
  numero: string;
  obra: string;
  cliente: string;
  operario: string;
  fecha: string;
  horas: number;
  trabajo_realizado: string;
}

interface TarifaBD {
  concepto: string;
  unidad: string;
  precio: number;
}

interface FacturaRegistro {
  id: string;
  numero: string;
  serie: string;
  codigo_cliente: string;
  cliente: string;
  direccion_facturacion: string;
  direccion_entrega: string;
  obra: string;
  categoria: string;
  tipo_factura: "NORMAL" | "PROFORMA";
  terminos_pago: string;
  forma_pago: string;
  fecha: string;
  fecha_vencimiento: string;
  estado: EstadoFactura;
  iva_porcentaje: number;
  retencion_irpf: number;
  recargo_equivalencia: boolean;
  base_imponible: number;
  impuestos_total: number;
  retencion_total: number;
  total: number;
  total_cobrado: number;
  pendiente: number;
  etiquetas: string;
  notas_internas: string;
  notas_cliente: string;
  numeros_informes: string[];
  lineas: LineaFactura[];
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const STORAGE_FACTURAS_KEY = "llabres_facturas_locales_v2";
const IBAN_LLABRES = "Transferencia IBAN: ES03 0049 3182 7222 14092101";

function fechaActualClienteISO(): string {
  if (typeof window === "undefined") return "";
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dia}`;
}

function fmtEuro(n: number): string {
  return `${Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}€`;
}

function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function normalizarEstadoFactura(val: unknown): EstadoFactura {
  const s = String(val || "").trim().toLowerCase();
  if (s.includes("cobrad")) return "Cobrada";
  if (s.includes("vencid")) return "Vencida";
  if (s.includes("impag")) return "Impago";
  if (s.includes("parcial")) return "Parcial";
  return "Pendiente";
}

function calcularImportesLineas(
  lineas: LineaFactura[],
  retencionIrpfPct: number,
  recargoEq: boolean
) {
  let base = 0;
  let impuestos = 0;

  for (const l of lineas) {
    const cant = Number(l.cantidad) || 0;
    const precio = Number(l.precio) || 0;
    const dto = Number(l.descuentoPct) || 0;
    const iva = Number(l.impuestoPct) || 0;

    const brutoLinea = cant * precio;
    const netoLinea = brutoLinea * (1 - dto / 100);
    const ivaExtra = recargoEq ? 5.2 : 0;
    const cuotaLinea = netoLinea * ((iva + ivaExtra) / 100);

    base += netoLinea;
    impuestos += cuotaLinea;
  }

  const retencion = base * ((Number(retencionIrpfPct) || 0) / 100);
  const total = base + impuestos - retencion;

  return {
    base: Number(base.toFixed(2)),
    impuestos: Number(impuestos.toFixed(2)),
    retencion: Number(retencion.toFixed(2)),
    total: Number(total.toFixed(2)),
  };
}

async function cargarLogoDataUrl(ruta: string): Promise<string | null> {
  try {
    const res = await fetch(ruta);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function generarPdfFactura(fac: FacturaRegistro) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logoDataUrl = await cargarLogoDataUrl("/LOGO.png");

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", 16, 12, 26, 26);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(35, 35, 40);
  doc.text("FACTURA", 194, 18, { align: "right" });

  doc.setFillColor(252, 244, 150);
  doc.rect(112, 22, 82, 11, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(35, 35, 40);
  doc.text(`Fecha: ${fac.fecha || "—"}`, 115, 29);
  doc.text(`Número de factura: ${fac.numero}`, 191, 29, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Transportes y excavaciones", 16, 45);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 88);
  doc.text("B16551996", 16, 50);
  doc.text("CALLE BARTOMEU OLIVER DE CAN TUNIS (SON FERRIO), 32", 16, 55);
  doc.text("07198 PALMA (Baleares) España", 16, 60);

  doc.setDrawColor(190, 190, 196);
  doc.rect(112, 37, 82, 28);
  doc.setFillColor(252, 244, 150);
  doc.rect(112, 37, 82, 5.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(35, 35, 40);
  doc.text("CLIENTE", 114, 40.8);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(fac.cliente || "—", 114, 47.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  const dirLines = doc.splitTextToSize(
    fac.direccion_facturacion || "07198 PALMA (Baleares) - España",
    78
  );
  doc.text(dirLines, 114, 52.5);

  let y = 76;
  doc.setFillColor(252, 244, 150);
  doc.rect(16, y - 4.5, 178, 6.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(35, 35, 40);
  doc.text("Cant.", 18, y);
  doc.text("Línea", 42, y);
  doc.text("Precio", 142, y, { align: "right" });
  doc.text("Impuesto", 166, y, { align: "right" });
  doc.text("Total", 192, y, { align: "right" });

  y += 7;
  doc.setFont("helvetica", "normal");
  for (const l of fac.lineas) {
    const cant = Number(l.cantidad) || 0;
    const precio = Number(l.precio) || 0;
    const dto = Number(l.descuentoPct) || 0;
    const iva = Number(l.impuestoPct) || 0;
    const neto = cant * precio * (1 - dto / 100);
    const totalLinea = neto * (1 + iva / 100);

    const descWrapped = doc.splitTextToSize(
      l.descripcion || "Concepto de facturación",
      95
    );
    doc.text(`${fmtNum(cant)} ${l.unidad || ""}`.trim(), 18, y);
    doc.text(descWrapped, 42, y);
    doc.text(fmtEuro(precio), 142, y, { align: "right" });
    doc.text(`${fmtNum(iva)}%`, 166, y, { align: "right" });
    doc.text(fmtEuro(totalLinea), 192, y, { align: "right" });

    y += Math.max(8, descWrapped.length * 4.5 + 3);
    if (y > 220) {
      doc.addPage();
      y = 24;
    }
  }

  y = Math.max(y + 10, 170);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Observaciones", 16, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const obsText = [
    fac.obra ? `OBRA: ${fac.obra}` : "",
    fac.numeros_informes.length > 0
      ? `INFORMES DIARIOS: ${fac.numeros_informes.join(", ")}`
      : "",
    fac.notas_cliente || "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (obsText) {
    doc.text(doc.splitTextToSize(obsText, 95), 16, y + 5);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Base imponible IVA ${fmtNum(fac.iva_porcentaje)} %`, 155, y, {
    align: "right",
  });
  doc.text(fmtEuro(fac.base_imponible), 192, y, { align: "right" });

  doc.text(`Cuota IVA ${fmtNum(fac.iva_porcentaje)} %`, 155, y + 5.5, {
    align: "right",
  });
  doc.text(fmtEuro(fac.impuestos_total), 192, y + 5.5, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Total (Euro)", 155, y + 13, { align: "right" });
  doc.text(fmtEuro(fac.total), 192, y + 13, { align: "right" });

  y += 24;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Vencimientos", 16, y);
  y += 4;
  doc.setFillColor(252, 244, 150);
  doc.rect(16, y, 178, 6, "F");
  doc.setFontSize(8);
  doc.text("Fecha", 18, y + 4);
  doc.text("Importe", 55, y + 4);
  doc.text("Forma de pago", 85, y + 4);

  y += 10;
  doc.setFont("helvetica", "normal");
  doc.text(fac.fecha_vencimiento || fac.fecha || "—", 18, y);
  doc.text(fmtEuro(fac.total), 55, y);
  doc.text(fac.forma_pago || IBAN_LLABRES, 85, y);

  doc.setFontSize(7.5);
  doc.setTextColor(115, 115, 122);
  doc.text(
    "871004580 · administracion@llabrespocovi.com · Transports i Excavacions Llabrés Pocoví S.L.",
    105,
    286,
    { align: "center" }
  );

  doc.save(`${fac.numero.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
}

export default function FacturacionPage() {
  const [facturas, setFacturas] = useState<FacturaRegistro[]>([]);
  const [informesPendientes, setInformesPendientes] = useState<
    InformePendienteRef[]
  >([]);
  const [tarifasBD, setTarifasBD] = useState<TarifaBD[]>([]);
  const [clientesBD, setClientesBD] = useState<string[]>([]);

  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");
  const [menuAbiertoId, setMenuAbiertoId] = useState<string | null>(null);
  const [facturaDetalleId, setFacturaDetalleId] = useState<string | null>(null);

  // "listado" | "formulario"
  const [vistaActiva, setVistaActiva] = useState<"listado" | "formulario">(
    "listado"
  );
  const [facturaEditandoId, setFacturaEditandoId] = useState<string | null>(
    null
  );

  // Cobro rápido desde fuera
  const [facturaCobro, setFacturaCobro] = useState<FacturaRegistro | null>(
    null
  );
  const [importeCobroInput, setImporteCobroInput] = useState<string>("0");

  const [aviso, setAviso] = useState<{
    tipo: "ok" | "info" | "error";
    texto: string;
  } | null>(null);

  const [clienteInput, setClienteInput] = useState<string>("");
  const [codigoCliente, setCodigoCliente] = useState<string>("");
  const [direccionFacturacion, setDireccionFacturacion] = useState<string>(
    "07198 PALMA (Baleares) - España"
  );
  const [direccionEntrega, setDireccionEntrega] = useState<string>("");
  const [obraInput, setObraInput] = useState<string>("");
  const [numeroFactura, setNumeroFactura] = useState<string>("188-26");
  const [serieInput, setSerieInput] = useState<string>("-26");
  const [fechaEmision, setFechaEmision] = useState<string>("");
  const [fechaVencimiento, setFechaVencimiento] = useState<string>("");
  const [terminosPago, setTerminosPago] = useState<string>("Contado");
  const [categoriaIngreso, setCategoriaIngreso] =
    useState<string>("TRANSPORTES");
  const [tipoFactura, setTipoFactura] = useState<"NORMAL" | "PROFORMA">(
    "NORMAL"
  );
  const [etiquetasInput, setEtiquetasInput] = useState<string>("");
  const [notasInternas, setNotasInternas] = useState<string>("");
  const [notasCliente, setNotasCliente] = useState<string>("");
  const [formaPago, setFormaPago] = useState<string>(IBAN_LLABRES);
  const [estadoVenta, setEstadoVenta] = useState<EstadoFactura>("Pendiente");
  const [retencionIrpf, setRetencionIrpf] = useState<number>(0);
  const [recargoEquivalencia, setRecargoEquivalencia] =
    useState<boolean>(false);
  const [informesVinculados, setInformesVinculados] = useState<string[]>([]);
  const [lineas, setLineas] = useState<LineaFactura[]>([
    {
      id: "l-1",
      descripcion: "",
      cantidad: 1,
      unidad: "Horas",
      precio: 0,
      descuentoPct: 0,
      impuestoPct: 21,
    },
  ]);

  useEffect(() => {
    const hoy = fechaActualClienteISO();
    if (!hoy) return;
    setFechaEmision((prev) => prev || hoy);
    setFechaVencimiento((prev) => prev || hoy);
  }, []);

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    setAviso(null);
    const hoy = fechaActualClienteISO();

    const locales: FacturaRegistro[] = [];
    try {
      const raw =
        typeof window !== "undefined"
          ? localStorage.getItem(STORAGE_FACTURAS_KEY)
          : null;
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach((item: Record<string, unknown>, idx: number) => {
            const numsInf = Array.isArray(item.numeros_informes)
              ? item.numeros_informes.map(String)
              : [];
            const lineasRaw = Array.isArray(item.lineas)
              ? (item.lineas as LineaFactura[])
              : [
                  {
                    id: `loc-l-${idx}`,
                    descripcion: numsInf.length
                      ? `Trabajos de informes: ${numsInf.join(", ")}`
                      : `Factura ${String(item.numero || "")}`,
                    cantidad: 1,
                    unidad: "Unidades",
                    precio: Number(item.base_imponible || 0),
                    descuentoPct: 0,
                    impuestoPct: 21,
                  },
                ];
            const calc = calcularImportesLineas(lineasRaw, 0, false);
            const totalVal = Number(item.total ?? calc.total);
            const cobradoVal = Number(item.total_cobrado ?? 0);
            locales.push({
              id: String(item.id || `loc-${idx}`),
              numero: String(item.numero || `FAC-${188 + idx}-26`),
              serie: String(item.serie || "-26"),
              codigo_cliente: String(item.codigo_cliente || ""),
              cliente: String(item.cliente || "Cliente"),
              direccion_facturacion: String(
                item.direccion_facturacion || "07198 PALMA (Baleares) - España"
              ),
              direccion_entrega: String(item.direccion_entrega || ""),
              obra: String(item.obra || ""),
              categoria: String(item.categoria || "TRANSPORTES"),
              tipo_factura:
                item.tipo_factura === "PROFORMA" ? "PROFORMA" : "NORMAL",
              terminos_pago: String(item.terminos_pago || "Contado"),
              forma_pago: String(item.forma_pago || IBAN_LLABRES),
              fecha: String(item.fecha || hoy),
              fecha_vencimiento: String(
                item.fecha_vencimiento || item.fecha || hoy
              ),
              estado: normalizarEstadoFactura(item.estado),
              iva_porcentaje: Number(item.iva_porcentaje ?? 21),
              retencion_irpf: Number(item.retencion_irpf ?? 0),
              recargo_equivalencia: Boolean(item.recargo_equivalencia),
              base_imponible: Number(item.base_imponible ?? calc.base),
              impuestos_total: Number(item.impuestos_total ?? calc.impuestos),
              retencion_total: Number(item.retencion_total ?? calc.retencion),
              total: totalVal,
              total_cobrado: cobradoVal,
              pendiente: Number(
                item.pendiente ?? Math.max(0, totalVal - cobradoVal)
              ),
              etiquetas: String(item.etiquetas || ""),
              notas_internas: String(item.notas_internas || ""),
              notas_cliente: String(item.notas_cliente || ""),
              numeros_informes: numsInf,
              lineas: lineasRaw,
            });
          });
        }
      }
    } catch {
      // ignorar error localStorage
    }

    if (!supabase) {
      setFacturas(locales);
      setCargando(false);
      return;
    }

    const resClientes = await supabase.from("clientes").select("nombre");
    if (!resClientes.error && Array.isArray(resClientes.data)) {
      setClientesBD(
        Array.from(
          new Set(
            resClientes.data
              .map((r) =>
                String((r as Record<string, unknown>).nombre || "").trim()
              )
              .filter(Boolean)
          )
        )
      );
    }

    const resPrecios = await supabase.from("precios").select("*");
    if (!resPrecios.error && Array.isArray(resPrecios.data)) {
      setTarifasBD(
        resPrecios.data.map((r) => {
          const obj = r as Record<string, unknown>;
          return {
            concepto: String(
              obj.concepto || obj.nombre || obj.servicio || ""
            ),
            unidad: String(obj.unidad || "Horas"),
            precio: Number(obj.precio ?? obj.tarifa ?? obj.importe ?? 0) || 0,
          };
        })
      );
    }

    const resInformes = await supabase.from("informes_diarios").select("*");
    if (!resInformes.error && Array.isArray(resInformes.data)) {
      setInformesPendientes(
        resInformes.data.map((r, idx) => {
          const obj = r as Record<string, unknown>;
          return {
            id: String(obj.id || `inf-${idx}`),
            numero: String(obj.numero || `ID-${idx + 1}`),
            obra: String(obj.obra || ""),
            cliente: String(obj.cliente || ""),
            operario: String(obj.operario || ""),
            fecha: String(obj.fecha || ""),
            horas: Number(obj.horas ?? 0) || 0,
            trabajo_realizado: String(obj.trabajo_realizado || ""),
          };
        })
      );
    }

    const resFac = await supabase
      .from("facturas")
      .select("*")
      .order("created_at", { ascending: false });

    const combinadas: FacturaRegistro[] = [...locales];
    if (!resFac.error && Array.isArray(resFac.data)) {
      for (const row of resFac.data) {
        const obj = row as Record<string, unknown>;
        const num = String(obj.numero || "");
        if (combinadas.some((f) => f.numero === num && num)) continue;
        const numsInf = Array.isArray(obj.numeros_informes)
          ? obj.numeros_informes.map(String)
          : [];
        const lineasRaw: LineaFactura[] =
          Array.isArray(obj.lineas) && obj.lineas.length > 0
            ? (obj.lineas as LineaFactura[])
            : [
                {
                  id: `db-l-${String(obj.id || Math.random())}`,
                  descripcion: numsInf.length
                    ? `Informes diarios: ${numsInf.join(", ")}`
                    : String(obj.obra || obj.cliente || "Factura"),
                  cantidad: 1,
                  unidad: "Unidades",
                  precio: Number(obj.base_imponible ?? obj.total ?? 0),
                  descuentoPct: 0,
                  impuestoPct: Number(obj.iva_porcentaje ?? 21),
                },
              ];
        const calc = calcularImportesLineas(
          lineasRaw,
          Number(obj.retencion_irpf ?? 0),
          Boolean(obj.recargo_equivalencia)
        );
        const totalVal = Number(obj.total ?? calc.total);
        const cobradoVal = Number(obj.total_cobrado ?? 0);
        combinadas.push({
          id: String(obj.id || `db-${Math.random()}`),
          numero: num || "FAC-001-26",
          serie: String(obj.serie || "-26"),
          codigo_cliente: String(obj.codigo_cliente || ""),
          cliente: String(obj.cliente || "Cliente"),
          direccion_facturacion: String(
            obj.direccion_facturacion || "07198 PALMA (Baleares) - España"
          ),
          direccion_entrega: String(obj.direccion_entrega || ""),
          obra: String(obj.obra || ""),
          categoria: String(obj.categoria || "TRANSPORTES"),
          tipo_factura:
            obj.tipo_factura === "PROFORMA" ? "PROFORMA" : "NORMAL",
          terminos_pago: String(obj.terminos_pago || "Contado"),
          forma_pago: String(obj.forma_pago || IBAN_LLABRES),
          fecha: String(obj.fecha || hoy),
          fecha_vencimiento: String(
            obj.fecha_vencimiento || obj.fecha || hoy
          ),
          estado: normalizarEstadoFactura(obj.estado),
          iva_porcentaje: Number(obj.iva_porcentaje ?? 21),
          retencion_irpf: Number(obj.retencion_irpf ?? 0),
          recargo_equivalencia: Boolean(obj.recargo_equivalencia),
          base_imponible: Number(obj.base_imponible ?? calc.base),
          impuestos_total: Number(obj.impuestos_total ?? calc.impuestos),
          retencion_total: Number(obj.retencion_total ?? calc.retencion),
          total: totalVal,
          total_cobrado: cobradoVal,
          pendiente: Number(
            obj.pendiente ?? Math.max(0, totalVal - cobradoVal)
          ),
          etiquetas: String(obj.etiquetas || ""),
          notas_internas: String(obj.notas_internas || ""),
          notas_cliente: String(obj.notas_cliente || ""),
          numeros_informes: numsInf,
          lineas: lineasRaw,
        });
      }
    }

    setFacturas(combinadas);
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  const resumenTotales = useMemo(() => {
    const base = facturas.reduce((acc, f) => acc + (f.base_imponible || 0), 0);
    const total = facturas.reduce((acc, f) => acc + (f.total || 0), 0);
    return {
      base: Number(base.toFixed(2)),
      total: Number(total.toFixed(2)),
    };
  }, [facturas]);

  const calculosFormulario = useMemo(
    () => calcularImportesLineas(lineas, retencionIrpf, recargoEquivalencia),
    [lineas, retencionIrpf, recargoEquivalencia]
  );

  const facturasFiltradas = useMemo(() => {
    return facturas.filter((f) => {
      const okEstado =
        filtroEstado === "todos" ||
        f.estado.toLowerCase() === filtroEstado.toLowerCase();
      const q = busqueda.trim().toLowerCase();
      const okQ =
        !q ||
        f.numero.toLowerCase().includes(q) ||
        f.cliente.toLowerCase().includes(q) ||
        f.obra.toLowerCase().includes(q) ||
        f.categoria.toLowerCase().includes(q);
      return okEstado && okQ;
    });
  }, [facturas, filtroEstado, busqueda]);

  const facturaDetalle = useMemo(
    () => facturas.find((f) => f.id === facturaDetalleId) || null,
    [facturas, facturaDetalleId]
  );

  const cargarEnFormulario = (
    fac?: FacturaRegistro,
    modoEdicion = false,
    prefijoNumero = ""
  ) => {
    const hoy = fechaActualClienteISO();
    setMenuAbiertoId(null);
    setFacturaDetalleId(null);

    if (fac) {
      setFacturaEditandoId(modoEdicion ? fac.id : null);
      setClienteInput(fac.cliente);
      setCodigoCliente(fac.codigo_cliente);
      setDireccionFacturacion(fac.direccion_facturacion);
      setDireccionEntrega(fac.direccion_entrega);
      setObraInput(fac.obra);
      setNumeroFactura(
        modoEdicion
          ? fac.numero
          : `${prefijoNumero}${188 + facturas.length}-26`
      );
      setSerieInput(fac.serie || "-26");
      setFechaEmision(modoEdicion ? fac.fecha : hoy);
      setFechaVencimiento(modoEdicion ? fac.fecha_vencimiento : hoy);
      setTerminosPago(fac.terminos_pago || "Contado");
      setCategoriaIngreso(fac.categoria || "TRANSPORTES");
      setTipoFactura(fac.tipo_factura);
      setEtiquetasInput(fac.etiquetas);
      setNotasInternas(fac.notas_internas);
      setNotasCliente(fac.notas_cliente);
      setFormaPago(fac.forma_pago || IBAN_LLABRES);
      setEstadoVenta(modoEdicion ? fac.estado : "Pendiente");
      setRetencionIrpf(fac.retencion_irpf);
      setRecargoEquivalencia(fac.recargo_equivalencia);
      setInformesVinculados(fac.numeros_informes);
      setLineas(
        fac.lineas.map((l, idx) => ({
          ...l,
          id: `line-${idx}-${Date.now()}`,
        }))
      );
    } else {
      setFacturaEditandoId(null);
      setClienteInput("");
      setCodigoCliente("");
      setDireccionFacturacion("07198 PALMA (Baleares) - España");
      setDireccionEntrega("");
      setObraInput("");
      setNumeroFactura(`${188 + facturas.length}-26`);
      setSerieInput("-26");
      setFechaEmision(hoy);
      setFechaVencimiento(hoy);
      setTerminosPago("Contado");
      setCategoriaIngreso("TRANSPORTES");
      setTipoFactura("NORMAL");
      setEtiquetasInput("");
      setNotasInternas("");
      setNotasCliente("");
      setFormaPago(IBAN_LLABRES);
      setEstadoVenta("Pendiente");
      setRetencionIrpf(0);
      setRecargoEquivalencia(false);
      setInformesVinculados([]);
      setLineas([
        {
          id: "l-1",
          descripcion: "",
          cantidad: 1,
          unidad: "Horas",
          precio: 0,
          descuentoPct: 0,
          impuestoPct: 21,
        },
      ]);
    }
    setVistaActiva("formulario");
  };

  const importarInformeEnLineas = (inf: InformePendienteRef) => {
    const textoLower = inf.trabajo_realizado.toLowerCase();
    const tarifaMatch = tarifasBD.find((t) =>
      textoLower.includes(t.concepto.toLowerCase())
    );
    const desc = `${inf.trabajo_realizado || "Trabajo diario"} · ${
      inf.fecha || ""
    } INFORME DIARIO Nº ${inf.numero}`.trim();

    setClienteInput((prev) => prev || inf.cliente);
    setObraInput((prev) => prev || inf.obra);
    setInformesVinculados((prev) =>
      prev.includes(inf.numero) ? prev : [...prev, inf.numero]
    );
    setLineas((prev) => {
      const sinVacios = prev.filter((l) => l.descripcion.trim() !== "");
      return [
        ...sinVacios,
        {
          id: `inf-${inf.id}-${sinVacios.length + 1}`,
          descripcion: desc,
          cantidad: inf.horas > 0 ? inf.horas : 1,
          unidad: tarifaMatch?.unidad || "Horas",
          precio: tarifaMatch?.precio ?? 0,
          descuentoPct: 0,
          impuestoPct: 21,
        },
      ];
    });
  };

  const handleGuardarFactura = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteInput.trim() || guardando) return;
    setGuardando(true);
    setAviso(null);

    const hoy = fechaActualClienteISO();
    const calc = calculosFormulario;
    const previa = facturaEditandoId
      ? facturas.find((f) => f.id === facturaEditandoId)
      : null;

    let cobradoVal = previa?.total_cobrado ?? 0;
    if (estadoVenta === "Cobrada") {
      cobradoVal = calc.total;
    } else if (cobradoVal > calc.total) {
      cobradoVal = calc.total;
    }

    const pendienteVal = Math.max(
      0,
      Number((calc.total - cobradoVal).toFixed(2))
    );

    const payload: FacturaRegistro = {
      id: facturaEditandoId || `fac-${numeroFactura.trim() || facturas.length + 1}`,
      numero: numeroFactura.trim() || `${188 + facturas.length}-26`,
      serie: serieInput.trim() || "-26",
      codigo_cliente: codigoCliente.trim(),
      cliente: clienteInput.trim(),
      direccion_facturacion: direccionFacturacion.trim(),
      direccion_entrega: direccionEntrega.trim(),
      obra: obraInput.trim(),
      categoria: categoriaIngreso.trim() || "TRANSPORTES",
      tipo_factura: tipoFactura,
      terminos_pago: terminosPago,
      forma_pago: formaPago,
      fecha: fechaEmision || hoy,
      fecha_vencimiento: fechaVencimiento || fechaEmision || hoy,
      estado: estadoVenta,
      iva_porcentaje: lineas[0]?.impuestoPct ?? 21,
      retencion_irpf: retencionIrpf,
      recargo_equivalencia: recargoEquivalencia,
      base_imponible: calc.base,
      impuestos_total: calc.impuestos,
      retencion_total: calc.retencion,
      total: calc.total,
      total_cobrado: Number(cobradoVal.toFixed(2)),
      pendiente: pendienteVal,
      etiquetas: etiquetasInput.trim(),
      notas_internas: notasInternas.trim(),
      notas_cliente: notasCliente.trim(),
      numeros_informes: informesVinculados,
      lineas,
    };

    try {
      if (supabase) {
        if (facturaEditandoId) {
          const { error } = await supabase
            .from("facturas")
            .update({
              numero: payload.numero,
              serie: payload.serie,
              codigo_cliente: payload.codigo_cliente,
              cliente: payload.cliente,
              direccion_facturacion: payload.direccion_facturacion,
              direccion_entrega: payload.direccion_entrega,
              obra: payload.obra,
              categoria: payload.categoria,
              tipo_factura: payload.tipo_factura,
              terminos_pago: payload.terminos_pago,
              forma_pago: payload.forma_pago,
              fecha: payload.fecha,
              fecha_vencimiento: payload.fecha_vencimiento,
              estado: payload.estado,
              iva_porcentaje: payload.iva_porcentaje,
              retencion_irpf: payload.retencion_irpf,
              recargo_equivalencia: payload.recargo_equivalencia,
              base_imponible: payload.base_imponible,
              impuestos_total: payload.impuestos_total,
              retencion_total: payload.retencion_total,
              total: payload.total,
              total_cobrado: payload.total_cobrado,
              pendiente: payload.pendiente,
              etiquetas: payload.etiquetas,
              notas_internas: payload.notas_internas,
              notas_cliente: payload.notas_cliente,
              numeros_informes: payload.numeros_informes,
              lineas: payload.lineas,
            })
            .eq("id", facturaEditandoId);
          if (error) {
            setAviso({
              tipo: "error",
              texto: `No se pudo actualizar en Supabase: ${error.message}`,
            });
            return;
          }
        } else {
          const { error } = await supabase.from("facturas").insert({
            numero: payload.numero,
            serie: payload.serie,
            codigo_cliente: payload.codigo_cliente,
            cliente: payload.cliente,
            direccion_facturacion: payload.direccion_facturacion,
            direccion_entrega: payload.direccion_entrega,
            obra: payload.obra,
            categoria: payload.categoria,
            tipo_factura: payload.tipo_factura,
            terminos_pago: payload.terminos_pago,
            forma_pago: payload.forma_pago,
            fecha: payload.fecha,
            fecha_vencimiento: payload.fecha_vencimiento,
            estado: payload.estado,
            iva_porcentaje: payload.iva_porcentaje,
            retencion_irpf: payload.retencion_irpf,
            recargo_equivalencia: payload.recargo_equivalencia,
            base_imponible: payload.base_imponible,
            impuestos_total: payload.impuestos_total,
            retencion_total: payload.retencion_total,
            total: payload.total,
            total_cobrado: payload.total_cobrado,
            pendiente: payload.pendiente,
            etiquetas: payload.etiquetas,
            notas_internas: payload.notas_internas,
            notas_cliente: payload.notas_cliente,
            numeros_informes: payload.numeros_informes,
            lineas: payload.lineas,
          });
          if (error) {
            setAviso({
              tipo: "error",
              texto: `No se pudo guardar en Supabase: ${error.message}`,
            });
            return;
          }
        }
      }

      setFacturas((prev) => {
        if (facturaEditandoId) {
          return prev.map((f) => (f.id === facturaEditandoId ? payload : f));
        }
        return [payload, ...prev];
      });
      setVistaActiva("listado");
      setFacturaEditandoId(null);
      setAviso({
        tipo: "ok",
        texto: facturaEditandoId
          ? `Factura ${payload.numero} actualizada correctamente.`
          : `Factura ${payload.numero} guardada correctamente.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleConfirmarCobro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facturaCobro || guardando) return;
    const monto = Number(importeCobroInput) || 0;
    if (monto <= 0) return;

    setGuardando(true);
    setAviso(null);
    try {
      const nuevoCobrado = Number(
        Math.min(facturaCobro.total, (facturaCobro.total_cobrado || 0) + monto).toFixed(2)
      );
      const nuevoPendiente = Math.max(
        0,
        Number((facturaCobro.total - nuevoCobrado).toFixed(2))
      );
      const nuevoEstado: EstadoFactura =
        nuevoPendiente === 0 ? "Cobrada" : "Parcial";

      if (supabase) {
        const { error } = await supabase
          .from("facturas")
          .update({
            total_cobrado: nuevoCobrado,
            pendiente: nuevoPendiente,
            estado: nuevoEstado,
          })
          .eq("id", facturaCobro.id);
        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo registrar el cobro: ${error.message}`,
          });
          return;
        }
      }

      setFacturas((prev) =>
        prev.map((f) =>
          f.id === facturaCobro.id
            ? {
                ...f,
                total_cobrado: nuevoCobrado,
                pendiente: nuevoPendiente,
                estado: nuevoEstado,
              }
            : f
        )
      );
      setFacturaCobro(null);
      setAviso({
        tipo: "ok",
        texto: `Cobro de ${fmtEuro(monto)} registrado en factura ${facturaCobro.numero}.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarFactura = async (id: string) => {
    if (guardando) return;
    setGuardando(true);
    try {
      if (supabase) {
        await supabase.from("facturas").delete().eq("id", id);
      }
      setFacturas((prev) => prev.filter((f) => f.id !== id));
      if (facturaDetalleId === id) setFacturaDetalleId(null);
      setMenuAbiertoId(null);
      setAviso({ tipo: "ok", texto: "Factura eliminada." });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ModuloShell
      titulo="Facturación"
      descripcion="Gestión de facturas estilo Billage, edición completa, cobros parciales/totales, informes diarios y PDF con LOGO.png."
    >
      <div className="space-y-6">
        {aviso && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs border ${
              aviso.tipo === "ok"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : aviso.tipo === "info"
                ? "bg-[#FCF9EE] text-[#5C4D1E] border-[#ECE4C6]"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
          >
            {aviso.tipo === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{aviso.texto}</span>
          </div>
        )}

        {vistaActiva === "formulario" ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200">
              <button
                type="button"
                onClick={() => {
                  setVistaActiva("listado");
                  setFacturaEditandoId(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F8F7F4] hover:bg-[#F3F1EC] border border-stone-200 text-xs font-semibold text-[#27272A] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver al listado de facturas</span>
              </button>

              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#7D6A2A]" />
                <span className="text-xs font-bold text-[#27272A]">
                  {facturaEditandoId
                    ? `Editando factura ${numeroFactura}`
                    : "Nueva factura (estilo Billage)"}
                </span>
              </div>
            </div>

            {informesPendientes.length > 0 && (
              <div className="bg-[#FCF9EE] border border-[#E5D6A3] rounded-2xl p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase text-[#5C4D1E]">
                  Importar líneas desde Informes diarios
                </p>
                <div className="flex flex-wrap gap-2">
                  {informesPendientes.slice(0, 10).map((inf) => (
                    <button
                      key={inf.id}
                      type="button"
                      onClick={() => importarInformeEnLineas(inf)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#E5D6A3] text-xs font-medium text-[#27272A] hover:bg-[#F7F1DC] cursor-pointer"
                    >
                      + {inf.numero} · {inf.cliente || "Sin cliente"} (
                      {inf.horas}h)
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                void handleGuardarFactura(e);
              }}
              className="bg-white rounded-2xl border border-stone-200 p-6 space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    list="lista-clientes-fac"
                    placeholder="Escribe o selecciona el cliente"
                    value={clienteInput}
                    onChange={(e) => setClienteInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Nº Factura *
                  </label>
                  <input
                    type="text"
                    required
                    value={numeroFactura}
                    onChange={(e) => setNumeroFactura(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Serie
                  </label>
                  <input
                    type="text"
                    value={serieInput}
                    onChange={(e) => setSerieInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaEmision}
                    onChange={(e) => setFechaEmision(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Fecha vencimiento
                  </label>
                  <input
                    type="date"
                    value={fechaVencimiento}
                    onChange={(e) => setFechaVencimiento(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Términos de pago *
                  </label>
                  <select
                    value={terminosPago}
                    onChange={(e) => setTerminosPago(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  >
                    <option value="Contado">Contado</option>
                    <option value="30 días">30 días</option>
                    <option value="60 días">60 días</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Cat. de ingresos
                  </label>
                  <input
                    type="text"
                    value={categoriaIngreso}
                    onChange={(e) => setCategoriaIngreso(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Dirección de facturación
                  </label>
                  <input
                    type="text"
                    value={direccionFacturacion}
                    onChange={(e) => setDireccionFacturacion(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Dirección de entrega / Obra
                  </label>
                  <input
                    type="text"
                    placeholder="Obra o dirección de entrega"
                    value={obraInput || direccionEntrega}
                    onChange={(e) => {
                      setObraInput(e.target.value);
                      setDireccionEntrega(e.target.value);
                    }}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Tipo de factura
                  </label>
                  <div className="flex gap-1.5">
                    {(["NORMAL", "PROFORMA"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTipoFactura(t)}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                          tipoFactura === t
                            ? "bg-[#27272A] text-white"
                            : "bg-[#F8F7F4] text-[#5A5A62]"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Etiquetas
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Obra, Camión..."
                    value={etiquetasInput}
                    onChange={(e) => setEtiquetasInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase text-[#7A7A82]">
                    Detalles de la factura
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setLineas((prev) => [
                        ...prev,
                        {
                          id: `l-${prev.length + 1}-${Date.now()}`,
                          descripcion: "",
                          cantidad: 1,
                          unidad: "Horas",
                          precio: 0,
                          descuentoPct: 0,
                          impuestoPct: 21,
                        },
                      ])
                    }
                    className="text-xs font-semibold text-[#27272A] hover:underline cursor-pointer"
                  >
                    + Añadir otra línea
                  </button>
                </div>

                {lineas.map((l) => {
                  const neto =
                    (Number(l.cantidad) || 0) *
                    (Number(l.precio) || 0) *
                    (1 - (Number(l.descuentoPct) || 0) / 100);
                  const impLinea =
                    neto * (1 + (Number(l.impuestoPct) || 0) / 100);
                  return (
                    <div
                      key={l.id}
                      className="grid grid-cols-12 gap-2 items-center bg-[#FCFBF8] p-2.5 rounded-xl border border-stone-200"
                    >
                      <input
                        type="text"
                        placeholder="Descripción del concepto o trabajo"
                        value={l.descripcion}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? { ...item, descripcion: e.target.value }
                                : item
                            )
                          )
                        }
                        className="col-span-12 sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                      />
                      <input
                        type="number"
                        step="0.5"
                        placeholder="Cant."
                        value={l.cantidad}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? {
                                    ...item,
                                    cantidad: Number(e.target.value) || 0,
                                  }
                                : item
                            )
                          )
                        }
                        className="col-span-3 sm:col-span-1 px-2 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Unidad"
                        value={l.unidad}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? { ...item, unidad: e.target.value }
                                : item
                            )
                          )
                        }
                        className="col-span-4 sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Precio"
                        value={l.precio}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? {
                                    ...item,
                                    precio: Number(e.target.value) || 0,
                                  }
                                : item
                            )
                          )
                        }
                        className="col-span-5 sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                      />
                      <input
                        type="number"
                        step="1"
                        placeholder="IVA %"
                        value={l.impuestoPct}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? {
                                    ...item,
                                    impuestoPct: Number(e.target.value) || 0,
                                  }
                                : item
                            )
                          )
                        }
                        className="col-span-4 sm:col-span-1 px-2 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                      />
                      <div className="col-span-6 sm:col-span-1 text-right text-xs font-bold text-[#27272A] tabular-nums">
                        {fmtEuro(impLinea)}
                      </div>
                      <div className="col-span-2 sm:col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setLineas((prev) =>
                              prev.length > 1
                                ? prev.filter((item) => item.id !== l.id)
                                : prev
                            )
                          }
                          title="Borrar línea"
                          className="p-1 text-[#7A7A82] hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 tabular-nums">
                  <div className="bg-[#FCFBF8] p-3 rounded-xl border border-stone-200">
                    <p className="text-[10px] text-[#7A7A82]">Base imponible</p>
                    <p className="text-sm font-bold text-[#27272A]">
                      {fmtNum(calculosFormulario.base)}
                    </p>
                  </div>
                  <div className="bg-[#FCFBF8] p-3 rounded-xl border border-stone-200">
                    <p className="text-[10px] text-[#7A7A82]">Impuestos</p>
                    <p className="text-sm font-bold text-[#27272A]">
                      {fmtNum(calculosFormulario.impuestos)}
                    </p>
                  </div>
                  <div className="bg-[#FCFBF8] p-3 rounded-xl border border-stone-200">
                    <p className="text-[10px] text-[#7A7A82]">Retención</p>
                    <p className="text-sm font-bold text-[#27272A]">
                      {fmtNum(calculosFormulario.retencion)}
                    </p>
                  </div>
                  <div className="bg-[#27272A] p-3 rounded-xl text-white">
                    <p className="text-[10px] text-zinc-300">Total</p>
                    <p className="text-sm font-bold">
                      {fmtNum(calculosFormulario.total)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Notas internas
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Observaciones internas (no salen en el PDF)"
                    value={notasInternas}
                    onChange={(e) => setNotasInternas(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Notas para el cliente / Observaciones
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ej. OBRA: C/ FALGUERA 16"
                    value={notasCliente}
                    onChange={(e) => setNotasCliente(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[#EFECE4]">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Forma de pago *
                  </label>
                  <input
                    type="text"
                    value={formaPago}
                    onChange={(e) => setFormaPago(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Estado *
                  </label>
                  <select
                    value={estadoVenta}
                    onChange={(e) =>
                      setEstadoVenta(e.target.value as EstadoFactura)
                    }
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="Cobrada">Cobrada</option>
                    <option value="Parcial">Parcial</option>
                    <option value="Vencida">Vencida</option>
                    <option value="Impago">Impago</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Retención IRPF (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={retencionIrpf}
                    onChange={(e) =>
                      setRetencionIrpf(Number(e.target.value) || 0)
                    }
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#27272A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recargoEquivalencia}
                      onChange={(e) => setRecargoEquivalencia(e.target.checked)}
                    />
                    <span>Recargo equivalencia</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EFECE4]">
                <button
                  type="button"
                  onClick={() => {
                    setVistaActiva("listado");
                    setFacturaEditandoId(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#5A5A62] bg-[#F8F7F4] rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#27272A] hover:bg-zinc-800 rounded-xl cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{guardando ? "Guardando..." : "Guardar datos"}</span>
                </button>
              </div>
            </form>
          </div>
        ) : facturaDetalle ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setFacturaDetalleId(null)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-[#27272A] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a facturas</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => cargarEnFormulario(facturaDetalle, true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-[#27272A] cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void generarPdfFactura(facturaDetalle);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#27272A] text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Exportar a PDF</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5 tabular-nums">
              <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-[#EFECE4] pb-4">
                <div className="flex items-start gap-3">
                  <img
                    src="/LOGO.png"
                    alt="Llabrés Pocoví"
                    className="w-12 h-12 rounded-xl object-contain bg-[#FCF9EE] border border-[#E5D6A3] p-1"
                  />
                  <div>
                    <h2 className="text-base font-bold text-[#27272A]">
                      Factura {facturaDetalle.numero} (
                      {facturaDetalle.tipo_factura})
                    </h2>
                    <p className="text-xs text-[#5A5A62]">
                      Cliente: <strong>{facturaDetalle.cliente}</strong> · Fecha:{" "}
                      {facturaDetalle.fecha} · Vto:{" "}
                      {facturaDetalle.fecha_vencimiento}
                    </p>
                    <p className="text-xs text-[#686870]">
                      Categoría: {facturaDetalle.categoria} · Forma de pago:{" "}
                      {facturaDetalle.forma_pago}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-[11px] uppercase text-[#7A7A82]">
                    Total factura
                  </p>
                  <p className="text-xl font-bold text-[#27272A]">
                    {fmtEuro(facturaDetalle.total)}
                  </p>
                  <p className="text-xs text-[#5A5A62]">
                    Base: {fmtEuro(facturaDetalle.base_imponible)} · IVA:{" "}
                    {fmtEuro(facturaDetalle.impuestos_total)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FCFBF8] border-b border-stone-200 text-[#7A7A82] uppercase text-[10px]">
                      <th className="py-2.5 px-3">Cant.</th>
                      <th className="py-2.5 px-3">Unidad</th>
                      <th className="py-2.5 px-3">Descripción</th>
                      <th className="py-2.5 px-3 text-right">Precio</th>
                      <th className="py-2.5 px-3 text-right">Dto %</th>
                      <th className="py-2.5 px-3 text-right">Impuesto</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EFE9]">
                    {facturaDetalle.lineas.map((l, idx) => {
                      const neto =
                        (Number(l.cantidad) || 0) *
                        (Number(l.precio) || 0) *
                        (1 - (Number(l.descuentoPct) || 0) / 100);
                      const tot =
                        neto * (1 + (Number(l.impuestoPct) || 0) / 100);
                      return (
                        <tr key={l.id || idx}>
                          <td className="py-2.5 px-3">{l.cantidad}</td>
                          <td className="py-2.5 px-3">{l.unidad}</td>
                          <td className="py-2.5 px-3 font-medium text-[#27272A]">
                            {l.descripcion || "—"}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {fmtEuro(l.precio)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {fmtNum(l.descuentoPct)}%
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {fmtNum(l.impuestoPct)}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold">
                            {fmtEuro(tot)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-stone-200">
              <div className="flex flex-wrap items-center gap-6 tabular-nums">
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#7A7A82]">
                    Base imponible total
                  </p>
                  <p className="text-lg font-bold text-[#27272A]">
                    {fmtEuro(resumenTotales.base)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#7A7A82]">
                    Total facturado
                  </p>
                  <p className="text-lg font-bold text-[#27272A]">
                    {fmtEuro(resumenTotales.total)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void cargarTodo();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-[#FCFBF8] text-xs font-medium text-[#5A5A62] cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={() => cargarEnFormulario()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#27272A] hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Crear factura</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    "todos",
                    "Pendiente",
                    "Cobrada",
                    "Vencida",
                    "Impago",
                    "Parcial",
                  ] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFiltroEstado(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      filtroEstado === st
                        ? "bg-[#F7F1DC] text-[#27272A] border border-[#E5D6A3]"
                        : "bg-[#F8F7F4] text-[#5A5A62]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A93]" />
                <input
                  type="text"
                  placeholder="Buscar número, cliente, obra o categoría..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 overflow-x-auto overflow-y-visible min-h-[260px]">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FCFBF8] border-b border-stone-200 text-[#7A7A82] uppercase text-[10px]">
                    <th className="py-3 px-3">Número</th>
                    <th className="py-3 px-3">Fecha</th>
                    <th className="py-3 px-3">Cliente</th>
                    <th className="py-3 px-3">Categoría / Obra</th>
                    <th className="py-3 px-3">Estado</th>
                    <th className="py-3 px-3 text-right">Base</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-3 text-right">Pendiente</th>
                    <th className="py-3 px-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  {facturasFiltradas.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-10 px-4 text-center text-[#686870]"
                      >
                        No hay facturas registradas todavía. Pulsa{" "}
                        <strong>Crear factura</strong> o envía informes desde
                        Informes diarios.
                      </td>
                    </tr>
                  ) : (
                    facturasFiltradas.map((fac) => (
                      <tr key={fac.id} className="hover:bg-[#FCFBF8]">
                        <td
                          onClick={() => setFacturaDetalleId(fac.id)}
                          className="py-3 px-3 font-semibold text-[#27272A] cursor-pointer"
                        >
                          {fac.numero}
                        </td>
                        <td className="py-3 px-3 text-[#5A5A62]">{fac.fecha}</td>
                        <td className="py-3 px-3 font-medium text-[#27272A]">
                          {fac.cliente}
                        </td>
                        <td className="py-3 px-3 text-[#5A5A62]">
                          <span className="inline-block px-2 py-0.5 rounded bg-[#FCF9EE] border border-[#E5D6A3] text-[10px] font-semibold text-[#5C4D1E]">
                            {fac.categoria || "TRANSPORTES"}
                          </span>
                          {fac.obra ? ` · ${fac.obra}` : ""}
                        </td>
                        <td className="py-3 px-3 font-semibold">{fac.estado}</td>
                        <td className="py-3 px-3 text-right">
                          {fmtEuro(fac.base_imponible)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-[#27272A]">
                          {fmtEuro(fac.total)}
                        </td>
                        <td className="py-3 px-3 text-right text-[#5A5A62]">
                          {fmtEuro(fac.pendiente)}
                        </td>
                        <td className="py-3 px-3 text-right relative whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setFacturaCobro(fac);
                                setImporteCobroInput(
                                  String(fac.pendiente > 0 ? fac.pendiente : fac.total)
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FCF9EE] border border-[#E5D6A3] text-[11px] font-semibold text-[#5C4D1E] cursor-pointer"
                            >
                              <Wallet className="w-3 h-3" />
                              <span>Cobrar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setMenuAbiertoId((prev) =>
                                  prev === fac.id ? null : fac.id
                                )
                              }
                              className="px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-[#F3F1EC] text-[11px] font-semibold cursor-pointer"
                            >
                              Opciones ▾
                            </button>
                          </div>

                          {menuAbiertoId === fac.id && (
                            <div className="absolute right-3 mt-1 w-52 bg-white rounded-xl border border-stone-200 shadow-lg py-1 z-30 text-left">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuAbiertoId(null);
                                  setFacturaDetalleId(fac.id);
                                }}
                                className="w-full px-3.5 py-2 text-xs text-[#27272A] hover:bg-[#FCFBF8] flex items-center gap-2 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Ver detalle</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => cargarEnFormulario(fac, true)}
                                className="w-full px-3.5 py-2 text-xs text-[#27272A] hover:bg-[#FCFBF8] flex items-center gap-2 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Editar factura</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuAbiertoId(null);
                                  setFacturaCobro(fac);
                                  setImporteCobroInput(
                                    String(
                                      fac.pendiente > 0
                                        ? fac.pendiente
                                        : fac.total
                                    )
                                  );
                                }}
                                className="w-full px-3.5 py-2 text-xs text-[#27272A] hover:bg-[#FCFBF8] flex items-center gap-2 cursor-pointer"
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                <span>Añadir cobro</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuAbiertoId(null);
                                  void generarPdfFactura(fac);
                                }}
                                className="w-full px-3.5 py-2 text-xs text-[#27272A] hover:bg-[#FCFBF8] flex items-center gap-2 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Exportar a PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => cargarEnFormulario(fac, false)}
                                className="w-full px-3.5 py-2 text-xs text-[#27272A] hover:bg-[#FCFBF8] flex items-center gap-2 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                <span>Clonar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  cargarEnFormulario(
                                    {
                                      ...fac,
                                      notas_cliente: `Factura rectificativa de ${fac.numero}`,
                                    },
                                    false,
                                    "R-"
                                  )
                                }
                                className="w-full px-3.5 py-2 text-xs text-[#27272A] hover:bg-[#FCFBF8] flex items-center gap-2 cursor-pointer"
                              >
                                <FileWarning className="w-3.5 h-3.5" />
                                <span>Crear rectificativa</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void handleEliminarFactura(fac.id);
                                }}
                                className="w-full px-3.5 py-2 text-xs text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Cobro rápido (X cantidad desde fuera) */}
        {facturaCobro && (
          <div className="fixed inset-0 bg-zinc-950/40 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-stone-200 shadow-xl">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#27272A]">
                  Añadir cobro · {facturaCobro.numero}
                </h3>
                <p className="text-xs text-[#5A5A62]">
                  Total: <strong>{fmtEuro(facturaCobro.total)}</strong> ·
                  Pendiente: <strong>{fmtEuro(facturaCobro.pendiente)}</strong>
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  void handleConfirmarCobro(e);
                }}
                className="space-y-4"
              >
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Importe a cobrar (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={importeCobroInput}
                    onChange={(e) => setImporteCobroInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#EFECE4]">
                  <button
                    type="button"
                    onClick={() => setFacturaCobro(null)}
                    className="px-4 py-2 text-xs font-semibold bg-[#F8F7F4] rounded-xl cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="px-4 py-2 text-xs font-semibold bg-[#27272A] text-white rounded-xl cursor-pointer"
                  >
                    {guardando ? "Guardando..." : "Registrar cobro"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <datalist id="lista-clientes-fac">
          {clientesBD.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
    </ModuloShell>
  );
}
