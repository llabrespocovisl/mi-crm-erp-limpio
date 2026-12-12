"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import { createWorker } from "tesseract.js";
import ModuloShell from "../components/ModuloShell";
import {
  FileText,
  Plus,
  Search,
  ArrowLeft,
  Save,
  Trash2,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Camera,
  Download,
  CheckSquare,
  Square,
  Euro,
  ScanLine,
} from "lucide-react";

type RolInterno = "admin" | "jefe" | "operario";
type EstadoInforme = "pendiente" | "facturado";

interface LineaConcepto {
  id: string;
  concepto: string;
  cantidad: number;
  precio: number;
  iva: number;
}

interface ObraVinculada {
  nombre: string;
  cliente: string;
}

interface InformeDiario {
  id: string;
  numero: string;
  obra: string;
  cliente: string;
  operario: string;
  vehiculo: string;
  trabajo_realizado: string;
  notas: string;
  fecha: string;
  horas: number;
  precio_hora: number;
  base_imponible: number;
  importe_iva: number;
  total: number;
  estado: EstadoInforme;
  lineas: LineaConcepto[];
}

interface FormularioInforme {
  numero: string;
  obra: string;
  cliente: string;
  operario: string;
  vehiculo: string;
  trabajo_realizado: string;
  notas: string;
  fecha: string;
  horas: string;
  precio_hora: string;
  estado: EstadoInforme;
  lineas: LineaConcepto[];
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const OPERARIOS_RESPALDO = [
  "Fran (OP.01)",
  "Pedro Chofer (OP.13)",
  "Noelia (Administración)",
  "Joan Operario (OP.04)",
];

const STORAGE_SELECCION_KEY = "llabres_informes_seleccionados_v1";
const STORAGE_FACTURAS_KEY = "llabres_facturas_locales_v1";

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function normalizarEstado(valor: string | null | undefined): EstadoInforme {
  const limpio = (valor || "").trim().toLowerCase();
  return limpio === "facturado" ? "facturado" : "pendiente";
}

function obtenerFechaHoyISO(): string {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, "0");
  const d = String(ahora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function calcularTotales(
  horasNum: number,
  precioHoraNum: number,
  lineas: LineaConcepto[]
): { base: number; iva: number; total: number } {
  const horasImporte = Math.max(0, horasNum) * Math.max(0, precioHoraNum);
  let baseLineas = 0;
  let ivaLineas = 0;

  for (const l of lineas) {
    const sub =
      Math.max(0, Number(l.cantidad) || 0) * Math.max(0, Number(l.precio) || 0);
    const pctIva = Math.max(0, Number(l.iva) || 0);
    baseLineas += sub;
    ivaLineas += sub * (pctIva / 100);
  }

  const base = Number((horasImporte + baseLineas).toFixed(2));
  const iva = Number(ivaLineas.toFixed(2));
  const total = Number((base + iva).toFixed(2));
  return { base, iva, total };
}

function normalizarNumeroInforme(numRaw: unknown, index: number): string {
  const texto = String(numRaw || "").trim();
  if (!texto) {
    return `ID-2026-${String(13816 + index).padStart(6, "0")}`;
  }
  if (texto.toUpperCase().startsWith("ALB-")) {
    return texto.replace(/^ALB-/i, "ID-");
  }
  return texto;
}

function normalizarFilaInforme(
  raw: Record<string, unknown>,
  index: number
): InformeDiario {
  const lineasRaw = Array.isArray(raw.lineas) ? raw.lineas : [];
  const lineas: LineaConcepto[] =
    lineasRaw.length > 0
      ? lineasRaw.map((item, idx) => {
          const obj = (item || {}) as Record<string, unknown>;
          return {
            id: String(obj.id || `linea-${index}-${idx}`),
            concepto: String(obj.concepto || obj.descripcion || ""),
            cantidad: Number(obj.cantidad ?? 1) || 0,
            precio: Number(obj.precio ?? 0) || 0,
            iva: Number(obj.iva ?? 21) || 0,
          };
        })
      : [
          {
            id: `linea-${index}-0`,
            concepto: String(raw.trabajo_realizado || raw.concepto || ""),
            cantidad: 1,
            precio: Number(raw.total ?? raw.importe ?? 0) || 0,
            iva: 21,
          },
        ];

  const horas = Number(raw.horas ?? 0) || 0;
  const precioHora = Number(raw.precio_hora ?? raw.precioHora ?? 0) || 0;
  const calculado = calcularTotales(horas, precioHora, lineas);

  const totalGuardado = Number(raw.total ?? raw.importe ?? 0);
  const totalFinal = totalGuardado > 0 ? totalGuardado : calculado.total;

  return {
    id: String(raw.id ?? `inf-${index + 1}`),
    numero: normalizarNumeroInforme(raw.numero, index),
    obra: String(raw.obra || ""),
    cliente: String(raw.cliente || "Cliente sin asignar"),
    operario: String(raw.operario || ""),
    vehiculo: String(raw.vehiculo || ""),
    trabajo_realizado: String(
      raw.trabajo_realizado ||
        raw.trabajoRealizado ||
        lineas.map((l) => l.concepto).filter(Boolean).join(", ") ||
        ""
    ),
    notas: String(raw.notas || ""),
    fecha: String(raw.fecha || ""),
    horas,
    precio_hora: precioHora,
    base_imponible:
      Number(raw.base_imponible ?? calculado.base) || calculado.base,
    importe_iva: Number(raw.importe_iva ?? calculado.iva) || calculado.iva,
    total: totalFinal,
    estado: normalizarEstado(String(raw.estado || "pendiente")),
    lineas,
  };
}

function crearFormularioVacio(
  siguienteNum: number,
  fechaISO: string,
  obraDefecto: string,
  clienteDefecto: string,
  operarioDefecto: string
): FormularioInforme {
  return {
    numero: `ID-2026-${String(13815 + siguienteNum).padStart(6, "0")}`,
    obra: obraDefecto,
    cliente: clienteDefecto,
    operario: operarioDefecto,
    vehiculo: "",
    trabajo_realizado: "",
    notas: "",
    fecha: fechaISO,
    horas: "",
    precio_hora: "",
    estado: "pendiente",
    lineas: [{ id: "1", concepto: "", cantidad: 1, precio: 0, iva: 21 }],
  };
}

function generarPdfInforme(inf: InformeDiario) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("TRANSPORTS I EXCAVACIONS LLABRÉS POCOVÍ S.L.", 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("C/ Bartolomé Oliver, 32 - 2º · 07198 PALMA", 14, 24);
  doc.text("CIF: B-16551996 · Tel: 649 67 32 12", 14, 29);
  doc.text("facturacion@llabrespocovi.com", 14, 34);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("INFORME DIARIO", 196, 18, { align: "right" });
  doc.setFontSize(10);
  doc.text(inf.numero, 196, 24, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Día / Fecha: ${inf.fecha || "—"}`, 196, 29, { align: "right" });
  doc.text(`Estado: ${inf.estado.toUpperCase()}`, 196, 34, { align: "right" });

  doc.setDrawColor(210, 206, 194);
  doc.line(14, 39, 196, 39);

  doc.setFont("helvetica", "bold");
  doc.text("En la Obra:", 14, 47);
  doc.setFont("helvetica", "normal");
  doc.text(inf.obra || "—", 42, 47);

  doc.setFont("helvetica", "bold");
  doc.text("Cliente:", 14, 53);
  doc.setFont("helvetica", "normal");
  doc.text(inf.cliente || "—", 42, 53);

  doc.setFont("helvetica", "bold");
  doc.text("Operario:", 115, 47);
  doc.setFont("helvetica", "normal");
  doc.text(inf.operario || "—", 138, 47);

  doc.setFont("helvetica", "bold");
  doc.text("Horas:", 115, 53);
  doc.setFont("helvetica", "normal");
  doc.text(`${inf.horas || 0} h`, 138, 53);

  let y = 65;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Concepto / Trabajo realizado", 14, y);
  doc.text("Cant.", 135, y, { align: "right" });
  doc.text("Precio", 160, y, { align: "right" });
  doc.text("Subtotal", 196, y, { align: "right" });

  doc.line(14, y + 2, 196, y + 2);
  y += 8;

  doc.setFont("helvetica", "normal");
  for (const l of inf.lineas) {
    const cant = Number(l.cantidad) || 0;
    const precio = Number(l.precio) || 0;
    const sub = cant * precio;
    const conceptoTexto = String(l.concepto || inf.trabajo_realizado || "Trabajo diario");

    const lineasConcepto = doc.splitTextToSize(conceptoTexto, 112);
    doc.text(lineasConcepto, 14, y);
    doc.text(String(cant), 135, y, { align: "right" });
    doc.text(`${precio.toFixed(2)} €`, 160, y, { align: "right" });
    doc.text(`${sub.toFixed(2)} €`, 196, y, { align: "right" });

    y += Math.max(7, lineasConcepto.length * 5 + 2);
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
  }

  doc.line(14, y + 2, 196, y + 2);
  y += 9;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("TOTAL INFORME DIARIO:", 140, y, { align: "right" });
  doc.text(`${inf.total.toFixed(2)} €`, 196, y, { align: "right" });

  if (inf.notas) {
    y += 12;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("Notas:", 14, y);
    doc.setFont("helvetica", "normal");
    doc.text(doc.splitTextToSize(inf.notas, 180), 14, y + 5);
  }

  doc.save(`${inf.numero.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
}

export default function InformesDiariosPage() {
  const [rolActual, setRolActual] = useState<RolInterno>("jefe");
  const [informes, setInformes] = useState<InformeDiario[]>([]);
  const [tablaOrigen, setTablaOrigen] = useState<string>("informes_diarios");

  const [obrasCatalogo, setObrasCatalogo] = useState<ObraVinculada[]>([]);
  const [clientesCatalogo, setClientesCatalogo] = useState<string[]>([]);
  const [operariosDisponibles, setOperariosDisponibles] =
    useState<string[]>(OPERARIOS_RESPALDO);

  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [escaneando, setEscaneando] = useState<boolean>(false);
  const [tablaPendiente, setTablaPendiente] = useState<boolean>(false);
  const [ultimaFacturaCreada, setUltimaFacturaCreada] = useState<string | null>(
    null
  );
  const [aviso, setAviso] = useState<{
    tipo: "ok" | "info" | "error";
    texto: string;
  } | null>(null);

  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | EstadoInforme>(
    "todos"
  );
  const [seleccionadosFactura, setSeleccionadosFactura] = useState<string[]>(
    []
  );

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState<string | null>(null);
  const [nombreFoto, setNombreFoto] = useState<string>("");

  const [formNuevo, setFormNuevo] = useState<FormularioInforme>(() =>
    crearFormularioVacio(1, "", "", "", OPERARIOS_RESPALDO[0])
  );

  const [informeSeleccionadoId, setInformeSeleccionadoId] = useState<
    string | null
  >(null);
  const [borradorInforme, setBorradorInforme] =
    useState<FormularioInforme | null>(null);

  const puedeEditarTodo = rolActual === "admin";

  // Restaurar selección persistente para que no desaparezca al refrescar
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_SELECCION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSeleccionadosFactura(parsed.map(String));
        }
      }
    } catch {
      // ignorar error de lectura
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_SELECCION_KEY,
        JSON.stringify(seleccionadosFactura)
      );
    } catch {
      // ignorar error de escritura
    }
  }, [seleccionadosFactura]);

  const informeSeleccionado = useMemo(
    () => informes.find((item) => item.id === informeSeleccionadoId) || null,
    [informes, informeSeleccionadoId]
  );

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setAviso(null);

    if (!supabase) {
      setAviso({
        tipo: "info",
        texto: "Supabase no está configurado en el entorno.",
      });
      setCargando(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", user.id)
        .single();
      setRolActual(normalizarRol(profile?.rol));
    }

    const obrasDetectadas: ObraVinculada[] = [];
    const clientesSet = new Set<string>();

    const resObras = await supabase.from("obras").select("nombre, cliente");
    if (!resObras.error && Array.isArray(resObras.data)) {
      for (const row of resObras.data) {
        const obj = row as Record<string, unknown>;
        const nombreObra = String(obj.nombre || "").trim();
        const clienteObra = String(obj.cliente || "").trim();
        if (nombreObra) {
          obrasDetectadas.push({ nombre: nombreObra, cliente: clienteObra });
        }
        if (clienteObra) {
          clientesSet.add(clienteObra);
        }
      }
    }
    setObrasCatalogo(obrasDetectadas);

    const resClientes = await supabase.from("clientes").select("nombre");
    if (!resClientes.error && Array.isArray(resClientes.data)) {
      for (const row of resClientes.data) {
        const nombreCliente = String(
          (row as Record<string, unknown>).nombre || ""
        ).trim();
        if (nombreCliente) {
          clientesSet.add(nombreCliente);
        }
      }
    }

    const resPerfiles = await supabase
      .from("profiles")
      .select("nombre, codigo, rol");
    if (!resPerfiles.error && Array.isArray(resPerfiles.data)) {
      const listaOps = resPerfiles.data
        .map((row) => {
          const obj = row as Record<string, unknown>;
          const nombre = String(obj.nombre || "").trim();
          const codigo = String(obj.codigo || "").trim();
          if (!nombre && !codigo) return "";
          return codigo ? `${nombre || "Operario"} (${codigo})` : nombre;
        })
        .filter(Boolean);
      if (listaOps.length > 0) {
        setOperariosDisponibles(Array.from(new Set(listaOps)));
      }
    }

    const candidatasTabla = ["informes_diarios", "albaranes"];
    let cargadaCorrectamente = false;
    let ultimoError: { code?: string; message?: string } | null = null;

    for (const nombreTabla of candidatasTabla) {
      const ordenados = await supabase
        .from(nombreTabla)
        .select("*")
        .order("created_at", { ascending: false });

      if (!ordenados.error) {
        const filas = (ordenados.data || []).map((row, idx) =>
          normalizarFilaInforme(row as Record<string, unknown>, idx)
        );
        for (const f of filas) {
          if (f.cliente && f.cliente !== "Cliente sin asignar") {
            clientesSet.add(f.cliente);
          }
        }
        setInformes(filas);
        setTablaOrigen(nombreTabla);
        setTablaPendiente(false);
        cargadaCorrectamente = true;
        break;
      }

      const sinOrden = await supabase.from(nombreTabla).select("*");
      if (!sinOrden.error) {
        const filas = (sinOrden.data || []).map((row, idx) =>
          normalizarFilaInforme(row as Record<string, unknown>, idx)
        );
        for (const f of filas) {
          if (f.cliente && f.cliente !== "Cliente sin asignar") {
            clientesSet.add(f.cliente);
          }
        }
        setInformes(filas);
        setTablaOrigen(nombreTabla);
        setTablaPendiente(false);
        cargadaCorrectamente = true;
        break;
      }

      ultimoError = sinOrden.error;
    }

    setClientesCatalogo(Array.from(clientesSet));

    if (!cargadaCorrectamente) {
      const msg = String(ultimoError?.message || "").toLowerCase();
      if (
        ultimoError?.code === "PGRST205" ||
        msg.includes("could not find the table")
      ) {
        setTablaPendiente(true);
        setAviso({
          tipo: "info",
          texto:
            "La tabla 'public.informes_diarios' aún no está creada en Supabase. Puedes crear, facturar y descargar en PDF informes diarios en pantalla o crear la tabla en Supabase.",
        });
      } else if (ultimoError?.message) {
        setAviso({
          tipo: "error",
          texto: `No se pudieron cargar los informes diarios: ${ultimoError.message}`,
        });
      }
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    if (!informeSeleccionado) {
      setBorradorInforme(null);
      return;
    }

    setBorradorInforme({
      numero: informeSeleccionado.numero,
      obra: informeSeleccionado.obra,
      cliente: informeSeleccionado.cliente,
      operario: informeSeleccionado.operario,
      vehiculo: informeSeleccionado.vehiculo,
      trabajo_realizado: informeSeleccionado.trabajo_realizado,
      notas: informeSeleccionado.notas,
      fecha: informeSeleccionado.fecha,
      horas: String(informeSeleccionado.horas || ""),
      precio_hora: String(informeSeleccionado.precio_hora || ""),
      estado: informeSeleccionado.estado,
      lineas:
        informeSeleccionado.lineas.length > 0
          ? informeSeleccionado.lineas.map((l) => ({ ...l }))
          : [{ id: "1", concepto: "", cantidad: 1, precio: 0, iva: 21 }],
    });
  }, [informeSeleccionado]);

  const handleSeleccionarObraNuevo = (nombreObra: string) => {
    const encontrada = obrasCatalogo.find((o) => o.nombre === nombreObra);
    setFormNuevo((prev) => ({
      ...prev,
      obra: nombreObra,
      cliente: encontrada?.cliente ? encontrada.cliente : prev.cliente,
    }));
  };

  const handleSeleccionarObraEdicion = (nombreObra: string) => {
    if (!borradorInforme) return;
    const encontrada = obrasCatalogo.find((o) => o.nombre === nombreObra);
    setBorradorInforme({
      ...borradorInforme,
      obra: nombreObra,
      cliente: encontrada?.cliente ? encontrada.cliente : borradorInforme.cliente,
    });
  };

  const abrirModalNuevo = () => {
    if (!puedeEditarTodo) return;
    const obraInicial = obrasCatalogo[0]?.nombre || "";
    const clienteInicial =
      obrasCatalogo[0]?.cliente || clientesCatalogo[0] || "";
    setFotoPreviewUrl(null);
    setNombreFoto("");
    setUltimaFacturaCreada(null);
    setFormNuevo(
      crearFormularioVacio(
        informes.length + 1,
        obtenerFechaHoyISO(),
        obraInicial,
        clienteInicial,
        operariosDisponibles[0] || ""
      )
    );
    setModalAbierto(true);
  };

  function actualizarLinea(
    lista: LineaConcepto[],
    id: string,
    campo: keyof LineaConcepto,
    valor: string
  ): LineaConcepto[] {
    return lista.map((item) => {
      if (item.id !== id) return item;
      if (campo === "concepto") {
        return { ...item, concepto: valor };
      }
      return { ...item, [campo]: Number(valor) || 0 };
    });
  }

  function agregarLinea(lista: LineaConcepto[]): LineaConcepto[] {
    return [
      ...lista,
      {
        id: `${Date.now()}-${lista.length}`,
        concepto: "",
        cantidad: 1,
        precio: 0,
        iva: 21,
      },
    ];
  }

  function quitarLinea(lista: LineaConcepto[], id: string): LineaConcepto[] {
    if (lista.length <= 1) {
      return [{ id: "1", concepto: "", cantidad: 1, precio: 0, iva: 21 }];
    }
    return lista.filter((item) => item.id !== id);
  }

  const totalesNuevo = useMemo(
    () =>
      calcularTotales(
        Number(formNuevo.horas) || 0,
        Number(formNuevo.precio_hora) || 0,
        formNuevo.lineas
      ),
    [formNuevo.horas, formNuevo.precio_hora, formNuevo.lineas]
  );

  const totalesBorrador = useMemo(
    () =>
      borradorInforme
        ? calcularTotales(
            Number(borradorInforme.horas) || 0,
            Number(borradorInforme.precio_hora) || 0,
            borradorInforme.lineas
          )
        : { base: 0, iva: 0, total: 0 },
    [borradorInforme]
  );

  // Escaneo real por foto/cámara usando Tesseract OCR en navegador
  const handleFotoYEscaneoReal = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    const urlTemporal = URL.createObjectURL(archivo);
    setFotoPreviewUrl(urlTemporal);
    setNombreFoto(archivo.name);
    setEscaneando(true);
    setAviso(null);

    try {
      const worker = await createWorker("spa+eng");
      const resultado = await worker.recognize(archivo);
      const textoExtraido = String(resultado.data?.text || "").trim();
      await worker.terminate();

      const lineasTexto = textoExtraido
        .split(/\r?\n/)
        .map((t) => t.trim())
        .filter(Boolean);

      const clienteCoincidente = clientesCatalogo.find((c) =>
        textoExtraido.toLowerCase().includes(c.toLowerCase())
      );
      const obraCoincidente = obrasCatalogo.find((o) =>
        textoExtraido.toLowerCase().includes(o.nombre.toLowerCase())
      );

      setFormNuevo((prev) => ({
        ...prev,
        obra: obraCoincidente?.nombre || prev.obra,
        cliente:
          clienteCoincidente ||
          obraCoincidente?.cliente ||
          prev.cliente,
        notas: textoExtraido
          ? `Texto escaneado (${archivo.name}): ${lineasTexto.slice(0, 4).join(" | ")}`
          : `Foto adjunta: ${archivo.name}`,
        lineas:
          lineasTexto.length > 0
            ? [
                {
                  id: `ocr-${Date.now()}`,
                  concepto: lineasTexto.slice(0, 2).join(" - ").slice(0, 120),
                  cantidad: 1,
                  precio: 0,
                  iva: 21,
                },
              ]
            : prev.lineas,
      }));

      setAviso({
        tipo: "ok",
        texto: textoExtraido
          ? `Escaneo completado en "${archivo.name}". Revisa los campos extraídos y completa importes si falta alguno.`
          : `Foto "${archivo.name}" cargada, pero no se detectó texto nítido. Puedes rellenar los campos manualmente.`,
      });
    } catch {
      setAviso({
        tipo: "error",
        texto:
          "No se pudo leer el texto de la imagen. La foto queda adjunta y puedes rellenar los datos manualmente.",
      });
    } finally {
      setEscaneando(false);
    }
  };

  const handleCrearInforme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeEditarTodo || guardando) return;
    if (!formNuevo.cliente.trim()) return;

    setGuardando(true);
    setAviso(null);

    const horasNum = Number(formNuevo.horas) || 0;
    const precioHoraNum = Number(formNuevo.precio_hora) || 0;
    const calc = calcularTotales(horasNum, precioHoraNum, formNuevo.lineas);
    const fechaISO = formNuevo.fecha || obtenerFechaHoyISO();
    const resumenLineas = formNuevo.lineas
      .map((l) => l.concepto.trim())
      .filter(Boolean)
      .join(", ");

    const payload = {
      numero:
        formNuevo.numero.trim() ||
        `ID-2026-${String(13815 + informes.length + 1).padStart(6, "0")}`,
      obra: formNuevo.obra.trim(),
      cliente: formNuevo.cliente.trim(),
      operario: formNuevo.operario.trim(),
      vehiculo: formNuevo.vehiculo.trim(),
      trabajo_realizado: formNuevo.trabajo_realizado.trim() || resumenLineas,
      notas: formNuevo.notas.trim(),
      fecha: fechaISO,
      horas: horasNum,
      precio_hora: precioHoraNum,
      base_imponible: calc.base,
      importe_iva: calc.iva,
      total: calc.total,
      estado: formNuevo.estado,
      lineas: formNuevo.lineas,
    };

    try {
      let nuevoId = String(Date.now());

      if (supabase && !tablaPendiente) {
        const { data, error } = await supabase
          .from(tablaOrigen)
          .insert(payload)
          .select("*")
          .single();

        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo guardar el informe diario en Supabase: ${error.message}`,
          });
          return;
        }
        if (data?.id) {
          nuevoId = String(data.id);
        }
      }

      const creado: InformeDiario = { ...payload, id: nuevoId };
      setInformes((prev) => [creado, ...prev]);
      if (creado.cliente && !clientesCatalogo.includes(creado.cliente)) {
        setClientesCatalogo((prev) => [...prev, creado.cliente]);
      }
      setModalAbierto(false);
      setAviso({
        tipo: "ok",
        texto: `Informe diario ${creado.numero} guardado correctamente.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleGuardarCambiosInforme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !puedeEditarTodo ||
      !informeSeleccionado ||
      !borradorInforme ||
      guardando
    )
      return;
    if (!borradorInforme.cliente.trim()) return;

    setGuardando(true);
    setAviso(null);

    const horasNum = Number(borradorInforme.horas) || 0;
    const precioHoraNum = Number(borradorInforme.precio_hora) || 0;
    const calc = calcularTotales(horasNum, precioHoraNum, borradorInforme.lineas);
    const fechaISO = borradorInforme.fecha || obtenerFechaHoyISO();
    const resumenLineas = borradorInforme.lineas
      .map((l) => l.concepto.trim())
      .filter(Boolean)
      .join(", ");

    const payload = {
      numero: borradorInforme.numero.trim() || informeSeleccionado.numero,
      obra: borradorInforme.obra.trim(),
      cliente: borradorInforme.cliente.trim(),
      operario: borradorInforme.operario.trim(),
      vehiculo: borradorInforme.vehiculo.trim(),
      trabajo_realizado:
        borradorInforme.trabajo_realizado.trim() || resumenLineas,
      notas: borradorInforme.notas.trim(),
      fecha: fechaISO,
      horas: horasNum,
      precio_hora: precioHoraNum,
      base_imponible: calc.base,
      importe_iva: calc.iva,
      total: calc.total,
      estado: borradorInforme.estado,
      lineas: borradorInforme.lineas,
    };

    try {
      if (supabase && !tablaPendiente) {
        const { error } = await supabase
          .from(tablaOrigen)
          .update(payload)
          .eq("id", informeSeleccionado.id);

        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo actualizar el informe diario en Supabase: ${error.message}`,
          });
          return;
        }
      }

      const actualizado: InformeDiario = {
        ...payload,
        id: informeSeleccionado.id,
      };
      setInformes((prev) =>
        prev.map((item) =>
          item.id === informeSeleccionado.id ? actualizado : item
        )
      );
      setAviso({
        tipo: "ok",
        texto: `Cambios guardados en ${actualizado.numero}.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const toggleSeleccionFactura = (id: string) => {
    setSeleccionadosFactura((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFacturarSeleccionados = async () => {
    if (!puedeEditarTodo || seleccionadosFactura.length === 0 || guardando)
      return;

    setGuardando(true);
    setAviso(null);
    setUltimaFacturaCreada(null);

    const idsAfacturar = [...seleccionadosFactura];
    const seleccionObjetos = informes.filter((item) =>
      idsAfacturar.includes(item.id)
    );

    if (seleccionObjetos.length === 0) {
      setGuardando(false);
      return;
    }

    const baseTotal = Number(
      seleccionObjetos.reduce((acc, item) => acc + item.base_imponible, 0).toFixed(2)
    );
    const ivaTotal = Number(
      seleccionObjetos.reduce((acc, item) => acc + item.importe_iva, 0).toFixed(2)
    );
    const totalFacturado = Number(
      seleccionObjetos.reduce((acc, item) => acc + item.total, 0).toFixed(2)
    );
    const clientesUnicos = Array.from(
      new Set(seleccionObjetos.map((i) => i.cliente).filter(Boolean))
    );
    const obrasUnicas = Array.from(
      new Set(seleccionObjetos.map((i) => i.obra).filter(Boolean))
    );
    const numeroFactura = `FAC-2026-${String(Date.now()).slice(-5)}`;

    const facturaPayload = {
      numero: numeroFactura,
      cliente: clientesUnicos.join(" / ") || "Cliente",
      obra: obrasUnicas.join(" / "),
      informes_ids: idsAfacturar,
      numeros_informes: seleccionObjetos.map((i) => i.numero),
      base_imponible: baseTotal,
      importe_iva: ivaTotal,
      total: totalFacturado,
      estado: "emitida",
      fecha: obtenerFechaHoyISO(),
    };

    try {
      if (supabase && !tablaPendiente) {
        const { error: errUpdate } = await supabase
          .from(tablaOrigen)
          .update({ estado: "facturado" })
          .in("id", idsAfacturar);

        if (errUpdate) {
          setAviso({
            tipo: "error",
            texto: `No se pudieron marcar los informes como facturados: ${errUpdate.message}`,
          });
          return;
        }

        const { error: errFactura } = await supabase
          .from("facturas")
          .insert(facturaPayload);

        if (errFactura) {
          setAviso({
            tipo: "error",
            texto: `Informes marcados, pero no se creó la factura en Supabase ('public.facturas'): ${errFactura.message}`,
          });
          return;
        }
      }

      try {
        const prevRaw = localStorage.getItem(STORAGE_FACTURAS_KEY);
        const prevList = prevRaw ? JSON.parse(prevRaw) : [];
        const siguiente = Array.isArray(prevList)
          ? [facturaPayload, ...prevList]
          : [facturaPayload];
        localStorage.setItem(STORAGE_FACTURAS_KEY, JSON.stringify(siguiente));
      } catch {
        // ignorar error localStorage
      }

      setInformes((prev) =>
        prev.map((item) =>
          idsAfacturar.includes(item.id)
            ? { ...item, estado: "facturado" }
            : item
        )
      );
      setSeleccionadosFactura([]);
      sessionStorage.removeItem(STORAGE_SELECCION_KEY);
      setUltimaFacturaCreada(numeroFactura);
      setAviso({
        tipo: "ok",
        texto: `Factura ${numeroFactura} creada con ${idsAfacturar.length} informe(s) diario(s) por ${totalFacturado.toLocaleString(
          "es-ES",
          { style: "currency", currency: "EUR" }
        )}.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarInforme = async (inf: InformeDiario) => {
    if (!puedeEditarTodo || guardando) return;
    setGuardando(true);
    setAviso(null);

    try {
      if (supabase && !tablaPendiente) {
        const { error } = await supabase
          .from(tablaOrigen)
          .delete()
          .eq("id", inf.id);

        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo eliminar el informe diario: ${error.message}`,
          });
          return;
        }
      }

      setInformes((prev) => prev.filter((item) => item.id !== inf.id));
      setSeleccionadosFactura((prev) => prev.filter((id) => id !== inf.id));
      if (informeSeleccionadoId === inf.id) {
        setInformeSeleccionadoId(null);
      }
      setAviso({
        tipo: "ok",
        texto: `Informe diario ${inf.numero} eliminado.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const informesFiltrados = useMemo(() => {
    return informes.filter((inf) => {
      const cumpleEstado =
        filtroEstado === "todos" || inf.estado === filtroEstado;
      const q = busqueda.trim().toLowerCase();
      const cumpleBusqueda =
        !q ||
        inf.cliente.toLowerCase().includes(q) ||
        inf.obra.toLowerCase().includes(q) ||
        inf.numero.toLowerCase().includes(q) ||
        inf.operario.toLowerCase().includes(q) ||
        inf.trabajo_realizado.toLowerCase().includes(q);
      return cumpleEstado && cumpleBusqueda;
    });
  }, [informes, filtroEstado, busqueda]);

  const totalPendienteFacturar = useMemo(
    () =>
      informes
        .filter((item) => item.estado === "pendiente")
        .reduce((acc, curr) => acc + curr.total, 0),
    [informes]
  );

  return (
    <ModuloShell
      titulo={
        informeSeleccionado
          ? `Informe diario ${informeSeleccionado.numero}`
          : "Informes diarios"
      }
      descripcion={
        informeSeleccionado
          ? `Vista de informe diario y descarga en PDF · Cliente: ${informeSeleccionado.cliente}`
          : "Partes y entregas diarias de Llabrés Pocoví, facturación real y descarga en PDF."
      }
      soloOperarioPermitido={true}
    >
      <div className="space-y-6">
        {aviso && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl text-xs border ${
              aviso.tipo === "ok"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : aviso.tipo === "info"
                ? "bg-[#FCF9EE] text-[#5C4D1E] border-[#ECE4C6]"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {aviso.tipo === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{aviso.texto}</span>
            </div>

            {ultimaFacturaCreada && (
              <a
                href="/facturacion"
                className="font-semibold underline text-[#27272A] hover:text-black"
              >
                Ver factura {ultimaFacturaCreada} en Facturación →
              </a>
            )}
          </div>
        )}

        {/* VISTA DETALLE / PDF / EDICIÓN */}
        {informeSeleccionado && borradorInforme ? (
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setInformeSeleccionadoId(null)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#27272A] hover:bg-[#FCFBF8] bg-white px-4 py-2 rounded-xl border border-[#E8E4DA] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a informes diarios</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => generarPdfInforme(informeSeleccionado)}
                  className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar PDF</span>
                </button>

                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={() => handleEliminarInforme(informeSeleccionado)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-white hover:bg-rose-50 text-[#5A5A62] hover:text-rose-700 border border-[#E8E4DA] hover:border-rose-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white p-7 rounded-2xl border border-[#D4CEBE] space-y-6 text-[#27272A]">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-[#E8E4DA] pb-5">
                <div className="space-y-1">
                  <p className="text-sm font-bold uppercase tracking-wider text-[#27272A]">
                    Transports i Excavacions Llabrés Pocoví S.L.
                  </p>
                  <p className="text-xs text-[#5A5A62]">
                    C/ Bartolomé Oliver, 32 - 2º · 07198 PALMA
                  </p>
                  <p className="text-xs text-[#5A5A62]">
                    B-16551996 · Tel: 649 67 32 12
                  </p>
                  <p className="text-xs text-[#5A5A62]">
                    facturacion@llabrespocovi.com
                  </p>
                </div>

                <div className="sm:text-right space-y-1">
                  <span className="inline-block px-3 py-1 bg-[#FCF9EE] text-[#5C4D1E] font-bold text-xs rounded-lg border border-[#E5D6A3]">
                    INFORME DIARIO
                  </span>
                  <p className="text-sm font-mono font-bold text-[#27272A] pt-1">
                    {informeSeleccionado.numero}
                  </p>
                  <p className="text-xs text-[#686870]">
                    Día: {informeSeleccionado.fecha || "—"} · Estado:{" "}
                    <span className="font-semibold uppercase">
                      {informeSeleccionado.estado}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#FCFBF8] p-4 rounded-xl border border-[#EFECE4]">
                <div>
                  <p className="text-[10px] uppercase font-semibold text-[#7A7A82]">
                    En la Obra
                  </p>
                  <p className="font-bold text-[#27272A] text-sm mt-0.5">
                    {informeSeleccionado.obra || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-semibold text-[#7A7A82]">
                    Cliente
                  </p>
                  <p className="font-bold text-[#27272A] text-sm mt-0.5">
                    {informeSeleccionado.cliente}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-semibold text-[#7A7A82]">
                    Operario
                  </p>
                  <p className="font-semibold text-[#27272A] mt-0.5">
                    {informeSeleccionado.operario || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-semibold text-[#7A7A82]">
                    Horas
                  </p>
                  <p className="font-semibold text-[#27272A] mt-0.5 tabular-nums">
                    {informeSeleccionado.horas} h
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold text-[#7A7A82] uppercase tracking-wider">
                  Trabajos a realizar / Trabajo realizado
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse tabular-nums">
                    <thead>
                      <tr className="border-b border-[#E8E4DA] text-[#7A7A82] uppercase text-[10px]">
                        <th className="py-2">Concepto</th>
                        <th className="py-2 text-center">Cantidad</th>
                        <th className="py-2 text-right">Precio</th>
                        <th className="py-2 text-right">IVA %</th>
                        <th className="py-2 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFE9]">
                      {informeSeleccionado.lineas.map((linea, idx) => {
                        const sub =
                          (Number(linea.cantidad) || 0) *
                          (Number(linea.precio) || 0);
                        return (
                          <tr key={linea.id || idx}>
                            <td className="py-2.5 font-medium text-[#27272A]">
                              {linea.concepto ||
                                informeSeleccionado.trabajo_realizado ||
                                "—"}
                            </td>
                            <td className="py-2.5 text-center">
                              {linea.cantidad}
                            </td>
                            <td className="py-2.5 text-right">
                              {(Number(linea.precio) || 0).toFixed(2)} €
                            </td>
                            <td className="py-2.5 text-right">
                              {linea.iva ?? 21}%
                            </td>
                            <td className="py-2.5 text-right font-semibold">
                              {sub.toFixed(2)} €
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8E4DA] flex justify-end tabular-nums">
                <div className="w-64 space-y-1 text-xs">
                  <div className="flex justify-between font-bold text-sm text-[#27272A]">
                    <span>TOTAL:</span>
                    <span>{informeSeleccionado.total.toFixed(2)} €</span>
                  </div>
                </div>
              </div>
            </div>

            {puedeEditarTodo && (
              <form
                onSubmit={handleGuardarCambiosInforme}
                className="bg-white p-6 rounded-2xl border border-[#E8E4DA] space-y-4"
              >
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#27272A]">
                  Modificar datos del informe diario (Administración)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      En la Obra
                    </label>
                    <select
                      value={borradorInforme.obra}
                      onChange={(e) => handleSeleccionarObraEdicion(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    >
                      <option value="">Selecciona una obra</option>
                      {obrasCatalogo.map((o) => (
                        <option key={o.nombre} value={o.nombre}>
                          {o.nombre}
                        </option>
                      ))}
                      {borradorInforme.obra &&
                        !obrasCatalogo.some(
                          (o) => o.nombre === borradorInforme.obra
                        ) && (
                          <option value={borradorInforme.obra}>
                            {borradorInforme.obra}
                          </option>
                        )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Cliente vinculado
                    </label>
                    <input
                      type="text"
                      required
                      list="clientes-existentes-list"
                      value={borradorInforme.cliente}
                      onChange={(e) =>
                        setBorradorInforme({
                          ...borradorInforme,
                          cliente: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Operario
                    </label>
                    <select
                      value={borradorInforme.operario}
                      onChange={(e) =>
                        setBorradorInforme({
                          ...borradorInforme,
                          operario: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    >
                      {operariosDisponibles.map((op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Día / Fecha
                    </label>
                    <input
                      type="date"
                      value={borradorInforme.fecha}
                      onChange={(e) =>
                        setBorradorInforme({
                          ...borradorInforme,
                          fecha: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Horas
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={borradorInforme.horas}
                      onChange={(e) =>
                        setBorradorInforme({
                          ...borradorInforme,
                          horas: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Estado
                    </label>
                    <select
                      value={borradorInforme.estado}
                      onChange={(e) =>
                        setBorradorInforme({
                          ...borradorInforme,
                          estado: e.target.value as EstadoInforme,
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    >
                      <option value="pendiente">Pendiente</option>
                      <option value="facturado">Facturado</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#EFECE4]">
                  <p className="text-xs text-[#686870] tabular-nums">
                    Total calculado:{" "}
                    <span className="font-bold text-[#27272A]">
                      {totalesBorrador.total.toFixed(2)} €
                    </span>
                  </p>

                  <button
                    type="submit"
                    disabled={guardando}
                    className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{guardando ? "Guardando..." : "Guardar cambios"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* LISTADO PRINCIPAL DE INFORMES DIARIOS */
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7A82]">
                  Entregas y partes
                </p>
                <p className="text-xs text-[#686870]">
                  {puedeEditarTodo
                    ? "Selecciona uno o varios informes para facturarlos, crea nuevos o abre cualquiera para descargar su PDF y editarlo."
                    : "Consulta de informes diarios y descarga en PDF."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {puedeEditarTodo && seleccionadosFactura.length > 0 && (
                  <button
                    type="button"
                    disabled={guardando}
                    onClick={handleFacturarSeleccionados}
                    className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Euro className="w-4 h-4" />
                    <span>
                      Facturar seleccionados ({seleccionadosFactura.length})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={cargarDatos}
                  disabled={cargando || guardando}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E8E4DA] bg-white hover:bg-[#FCFBF8] text-xs font-medium text-[#5A5A62] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>

                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={abrirModalNuevo}
                    className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nuevo informe diario</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-[#E8E4DA] flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-[#7A7A82] uppercase">
                    Informes diarios
                  </p>
                  <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                    {informes.length}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#FCF9EE] border border-[#E5D6A3] flex items-center justify-center text-[#7D6A2A]">
                  <FileText className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-[#E8E4DA] flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-[#7A7A82] uppercase">
                    Pendiente de facturar
                  </p>
                  <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                    {totalPendienteFacturar.toLocaleString("es-ES", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-800">
                  <Euro className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-[#E8E4DA]">
              <div className="flex flex-wrap items-center gap-2">
                {(["todos", "pendiente", "facturado"] as const).map((est) => (
                  <button
                    key={est}
                    type="button"
                    onClick={() => setFiltroEstado(est)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                      filtroEstado === est
                        ? "bg-[#F7F1DC] text-[#27272A] border border-[#E5D6A3]"
                        : "bg-[#F8F7F4] text-[#5A5A62] hover:bg-[#F3F1EC] border border-transparent"
                    }`}
                  >
                    {est}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A93]" />
                <input
                  type="text"
                  placeholder="Buscar cliente, obra, número o trabajo..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                />
              </div>
            </div>

            {cargando ? (
              <div className="bg-white rounded-2xl border border-[#E8E4DA] p-10 text-center text-xs text-[#686870]">
                Cargando informes diarios...
              </div>
            ) : informesFiltrados.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E8E4DA] p-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#FCF9EE] border border-[#E5D6A3] flex items-center justify-center mx-auto text-[#7D6A2A]">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#27272A]">
                    Todavía no hay informes diarios
                  </h3>
                  <p className="text-xs text-[#686870] max-w-sm mx-auto">
                    Crea un informe diario para documentar la entrega o parte de trabajo de Llabrés Pocoví.
                  </p>
                </div>
                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={abrirModalNuevo}
                    className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nuevo informe diario</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {informesFiltrados.map((inf) => {
                  const marcado = seleccionadosFactura.includes(inf.id);
                  return (
                    <div
                      key={inf.id}
                      className={`bg-white rounded-2xl border p-5 flex flex-col justify-between space-y-4 transition-colors ${
                        marcado
                          ? "border-[#7D6A2A] ring-1 ring-[#E5D6A3]"
                          : "border-[#E8E4DA] hover:border-[#C7BEAA]"
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            {puedeEditarTodo && inf.estado === "pendiente" && (
                              <button
                                type="button"
                                onClick={() => toggleSeleccionFactura(inf.id)}
                                className="mt-0.5 text-[#5A5A62] hover:text-[#27272A] cursor-pointer"
                                title="Seleccionar para facturar"
                              >
                                {marcado ? (
                                  <CheckSquare className="w-4 h-4 text-[#27272A]" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            )}
                            <div
                              onClick={() => setInformeSeleccionadoId(inf.id)}
                              className="cursor-pointer"
                            >
                              <span className="text-[11px] font-mono text-[#7A7A82] font-semibold">
                                {inf.numero}
                              </span>
                              <h3 className="text-sm font-bold text-[#27272A] mt-0.5">
                                {inf.cliente}
                              </h3>
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border shrink-0 ${
                              inf.estado === "pendiente"
                                ? "bg-[#FCF9EE] text-[#5C4D1E] border-[#E5D6A3]"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {inf.estado}
                          </span>
                        </div>

                        <div
                          onClick={() => setInformeSeleccionadoId(inf.id)}
                          className="space-y-1 text-xs text-[#5A5A62] cursor-pointer"
                        >
                          {inf.obra && (
                            <p className="truncate">
                              <span className="text-[#7A7A82]">En la obra:</span>{" "}
                              {inf.obra}
                            </p>
                          )}
                          {inf.operario && (
                            <p className="truncate">
                              <span className="text-[#7A7A82]">Operario:</span>{" "}
                              {inf.operario}
                            </p>
                          )}
                          {(inf.trabajo_realizado ||
                            inf.lineas.some((l) => l.concepto)) && (
                            <p className="text-[#686870] line-clamp-2">
                              {inf.trabajo_realizado ||
                                inf.lineas
                                  .map((l) => l.concepto)
                                  .filter(Boolean)
                                  .join(", ")}
                            </p>
                          )}
                        </div>
                      </div>

                      <div
                        onClick={() => setInformeSeleccionadoId(inf.id)}
                        className="flex items-center justify-between pt-3 border-t border-[#EFECE4] text-xs tabular-nums cursor-pointer"
                      >
                        <span className="text-[#7A7A82]">
                          {inf.fecha || "—"}
                          {inf.horas > 0 ? ` · ${inf.horas}h` : ""}
                        </span>
                        <span className="font-bold text-[#27272A]">
                          {inf.total.toFixed(2)} €
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        <datalist id="clientes-existentes-list">
          {clientesCatalogo.map((cli) => (
            <option key={cli} value={cli} />
          ))}
        </datalist>

        {/* MODAL NUEVO INFORME DIARIO */}
        {modalAbierto && puedeEditarTodo && (
          <div className="fixed inset-0 bg-zinc-950/40 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl border border-[#E8E4DA] my-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#27272A]">
                    Nuevo informe diario
                  </h3>
                  <p className="text-xs text-[#686870]">
                    Elige primero la obra para vincular su cliente, o sube/escanea una foto del parte.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="w-8 h-8 rounded-lg bg-[#F8F7F4] hover:bg-[#EFECE4] flex items-center justify-center text-[#5A5A62] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Subir foto o escanear con cámara (OCR real con Tesseract) */}
              <div className="bg-[#FCFBF8] p-4 rounded-xl border border-dashed border-[#D4CEBE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#FCF9EE] border border-[#E5D6A3] text-[#7D6A2A] flex items-center justify-center shrink-0">
                    {escaneando ? (
                      <ScanLine className="w-4 h-4 animate-pulse" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#27272A]">
                      {escaneando
                        ? "Escaneando texto de la foto..."
                        : "Subir foto o escanear parte en papel"}
                    </p>
                    <p className="text-[11px] text-[#686870]">
                      {nombreFoto
                        ? `Archivo: ${nombreFoto}`
                        : "Elige una imagen o usa la cámara para leer su texto automáticamente."}
                    </p>
                  </div>
                </div>

                <label className="px-3.5 py-2 bg-white border border-[#E8E4DA] hover:bg-[#FCF9EE] text-xs font-semibold text-[#27272A] rounded-xl transition-colors cursor-pointer self-start sm:self-auto">
                  <span>{escaneando ? "Escaneando..." : "Foto / Escanear"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={escaneando}
                    onChange={handleFotoYEscaneoReal}
                    className="hidden"
                  />
                </label>
              </div>

              {fotoPreviewUrl && (
                <div className="rounded-xl border border-[#E8E4DA] p-2 bg-[#FCFBF8]">
                  <img
                    src={fotoPreviewUrl}
                    alt="Vista previa del parte escaneado"
                    className="max-h-40 w-auto mx-auto rounded-lg object-contain"
                  />
                </div>
              )}

              <form onSubmit={handleCrearInforme} className="space-y-4">
                {/* 1. Obra primero -> 2. Cliente vinculado / existente */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      1. En la Obra
                    </label>
                    <select
                      value={formNuevo.obra}
                      onChange={(e) => handleSeleccionarObraNuevo(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    >
                      <option value="">
                        {obrasCatalogo.length > 0
                          ? "Selecciona una obra"
                          : "Sin obras creadas"}
                      </option>
                      {obrasCatalogo.map((o) => (
                        <option key={o.nombre} value={o.nombre}>
                          {o.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      2. Cliente (vinculado o ya creado)
                    </label>
                    <input
                      type="text"
                      required
                      list="clientes-existentes-list"
                      placeholder="Elige un cliente creado o escríbelo"
                      value={formNuevo.cliente}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, cliente: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Nº Informe diario
                    </label>
                    <input
                      type="text"
                      value={formNuevo.numero}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, numero: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Operario
                    </label>
                    <select
                      value={formNuevo.operario}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, operario: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    >
                      {operariosDisponibles.map((op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Día / Fecha
                    </label>
                    <input
                      type="date"
                      value={formNuevo.fecha}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, fecha: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Horas
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="0"
                      value={formNuevo.horas}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, horas: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Precio/h (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0"
                      value={formNuevo.precio_hora}
                      onChange={(e) =>
                        setFormNuevo({
                          ...formNuevo,
                          precio_hora: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Notas
                    </label>
                    <input
                      type="text"
                      placeholder="Observaciones"
                      value={formNuevo.notas}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, notas: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>
                </div>

                {/* Múltiples líneas */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-[#7A7A82]">
                      Trabajos / Conceptos
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFormNuevo({
                          ...formNuevo,
                          lineas: agregarLinea(formNuevo.lineas),
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#27272A] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir línea</span>
                    </button>
                  </div>

                  {formNuevo.lineas.map((linea) => (
                    <div
                      key={linea.id}
                      className="grid grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        placeholder="Concepto / trabajo realizado"
                        value={linea.concepto}
                        onChange={(e) =>
                          setFormNuevo({
                            ...formNuevo,
                            lineas: actualizarLinea(
                              formNuevo.lineas,
                              linea.id,
                              "concepto",
                              e.target.value
                            ),
                          })
                        }
                        className="col-span-5 px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Cant."
                        value={linea.cantidad}
                        onChange={(e) =>
                          setFormNuevo({
                            ...formNuevo,
                            lineas: actualizarLinea(
                              formNuevo.lineas,
                              linea.id,
                              "cantidad",
                              e.target.value
                            ),
                          })
                        }
                        className="col-span-2 px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Precio"
                        value={linea.precio}
                        onChange={(e) =>
                          setFormNuevo({
                            ...formNuevo,
                            lineas: actualizarLinea(
                              formNuevo.lineas,
                              linea.id,
                              "precio",
                              e.target.value
                            ),
                          })
                        }
                        className="col-span-3 px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                      <div className="col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          step="1"
                          value={linea.iva}
                          onChange={(e) =>
                            setFormNuevo({
                              ...formNuevo,
                              lineas: actualizarLinea(
                                formNuevo.lineas,
                                linea.id,
                                "iva",
                                e.target.value
                              ),
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                        />
                        {formNuevo.lineas.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormNuevo({
                                ...formNuevo,
                                lineas: quitarLinea(formNuevo.lineas, linea.id),
                              })
                            }
                            className="p-1.5 text-[#7A7A82] hover:text-rose-700 cursor-pointer"
                            title="Quitar línea"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  <div className="flex justify-end pt-2">
                    <div className="bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl px-4 py-2.5 text-xs space-y-1 min-w-[210px] tabular-nums">
                      <div className="flex justify-between text-[#686870]">
                        <span>Base imponible</span>
                        <span>{totalesNuevo.base.toFixed(2)} €</span>
                      </div>
                      <div className="flex justify-between text-[#686870]">
                        <span>IVA</span>
                        <span>{totalesNuevo.iva.toFixed(2)} €</span>
                      </div>
                      <div className="flex justify-between font-bold text-[#27272A] border-t border-[#EFECE4] pt-1">
                        <span>Total</span>
                        <span>{totalesNuevo.total.toFixed(2)} €</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#EFECE4]">
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    className="px-4 py-2 text-xs font-semibold text-[#5A5A62] bg-[#F8F7F4] hover:bg-[#EFECE4] rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando || escaneando}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#27272A] hover:bg-zinc-800 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                  >
                    {guardando ? "Guardando..." : "Guardar informe diario"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}