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
  ReceiptText,
  ScanLine,
  ClipboardList,
} from "lucide-react";

type RolInterno = "admin" | "jefe" | "operario";
type EstadoInforme = "pendiente" | "facturado";

interface LineaTrabajo {
  id: string;
  concepto: string;
  cantidad: number;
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
  estado: EstadoInforme;
  lineas: LineaTrabajo[];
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
  estado: EstadoInforme;
  lineas: LineaTrabajo[];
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

const STORAGE_SELECCION_KEY = "llabres_informes_seleccionados_v2";
const STORAGE_FACTURAS_KEY = "llabres_facturas_locales_v2";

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
  const lineas: LineaTrabajo[] =
    lineasRaw.length > 0
      ? lineasRaw.map((item, idx) => {
          const obj = (item || {}) as Record<string, unknown>;
          return {
            id: String(obj.id || `linea-${index}-${idx}`),
            concepto: String(obj.concepto || obj.descripcion || ""),
            cantidad: Number(obj.cantidad ?? 1) || 1,
          };
        })
      : [
          {
            id: `linea-${index}-0`,
            concepto: String(raw.trabajo_realizado || raw.concepto || ""),
            cantidad: 1,
          },
        ];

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
        lineas
          .map((l) => l.concepto)
          .filter(Boolean)
          .join(", ") ||
        ""
    ),
    notas: String(raw.notas || ""),
    fecha: String(raw.fecha || ""),
    horas: Number(raw.horas ?? 0) || 0,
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
    estado: "pendiente",
    lineas: [{ id: "1", concepto: "", cantidad: 1 }],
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

async function generarPdfInformeSinPrecios(inf: InformeDiario) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logoDataUrl = await cargarLogoDataUrl("/LOGO.png");

  doc.setFillColor(247, 241, 220);
  doc.rect(0, 0, 210, 44, "F");
  doc.setDrawColor(229, 214, 163);
  doc.line(14, 44, 196, 44);

  let textoX = 14;
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", 14, 9, 24, 24);
    textoX = 42;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(39, 39, 42);
  doc.text("TRANSPORTS I EXCAVACIONS LLABRÉS POCOVÍ S.L.", textoX, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 98);
  doc.text("C/ Bartolomé Oliver, 32 - 2º · 07198 PALMA", textoX, 22);
  doc.text("CIF: B-16551996 · Tel: 649 67 32 12", textoX, 27);
  doc.text("facturacion@llabrespocovi.com", textoX, 32);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(92, 77, 30);
  doc.text("INFORME DIARIO", 196, 16, { align: "right" });

  doc.setFontSize(10);
  doc.setTextColor(39, 39, 42);
  doc.text(inf.numero, 196, 22, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 98);
  doc.text(`Día / Fecha: ${inf.fecha || "—"}`, 196, 28, { align: "right" });
  doc.text(`Estado: ${inf.estado.toUpperCase()}`, 196, 33, { align: "right" });

  doc.setDrawColor(232, 228, 218);
  doc.setFillColor(252, 251, 248);
  doc.roundedRect(14, 50, 182, 24, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(39, 39, 42);
  doc.text("En la Obra:", 18, 58);
  doc.setFont("helvetica", "normal");
  doc.text(inf.obra || "—", 43, 58);

  doc.setFont("helvetica", "bold");
  doc.text("Cliente:", 18, 67);
  doc.setFont("helvetica", "normal");
  doc.text(inf.cliente || "—", 43, 67);

  doc.setFont("helvetica", "bold");
  doc.text("Operario:", 116, 58);
  doc.setFont("helvetica", "normal");
  doc.text(inf.operario || "—", 138, 58);

  doc.setFont("helvetica", "bold");
  doc.text("Horas:", 116, 67);
  doc.setFont("helvetica", "normal");
  doc.text(`${inf.horas || 0} h`, 138, 67);

  let y = 84;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(39, 39, 42);
  doc.text("Conceptos y trabajos realizados", 14, y);
  doc.text("Cantidad / Medida", 196, y, { align: "right" });

  doc.setDrawColor(212, 206, 190);
  doc.line(14, y + 2.5, 196, y + 2.5);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  for (const l of inf.lineas) {
    const cant = Number(l.cantidad) || 1;
    const conceptoTexto = String(
      l.concepto || inf.trabajo_realizado || "Trabajo diario"
    );
    const lineasTexto = doc.splitTextToSize(conceptoTexto, 152);
    doc.text(lineasTexto, 14, y);
    doc.text(String(cant), 196, y, { align: "right" });

    y += Math.max(7.5, lineasTexto.length * 5.2 + 2.5);
    if (y > 258) {
      doc.addPage();
      y = 20;
    }
  }

  if (inf.trabajo_realizado && !inf.lineas.some((l) => l.concepto)) {
    const extra = doc.splitTextToSize(inf.trabajo_realizado, 180);
    doc.text(extra, 14, y);
    y += extra.length * 5.5 + 4;
  }

  if (inf.notas) {
    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("Notas / Observaciones:", 14, y);
    doc.setFont("helvetica", "normal");
    doc.text(doc.splitTextToSize(inf.notas, 180), 14, y + 5.5);
  }

  doc.setFontSize(8);
  doc.setTextColor(122, 122, 130);
  doc.text(
    "Parte operativo de informe diario — Valoración económica aplicada al facturar.",
    14,
    285
  );

  doc.save(`${inf.numero.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
}

export default function InformesDiariosPage() {
  const [rolActual, setRolActual] = useState<RolInterno>("operario");
  const [informes, setInformes] = useState<InformeDiario[]>([]);
  const [tablaOrigen, setTablaOrigen] = useState<string>("informes_diarios");

  const [obrasCatalogo, setObrasCatalogo] = useState<ObraVinculada[]>([]);
  const [clientesCatalogo, setClientesCatalogo] = useState<string[]>([]);
  const [operariosDisponibles, setOperariosDisponibles] =
    useState<string[]>(OPERARIOS_RESPALDO);

  const [logoVisible, setLogoVisible] = useState<boolean>(true);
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

  const puedeCrearYVer = true;
  const puedeFacturarYBorrar = rolActual === "admin" || rolActual === "jefe";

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
      estado: informeSeleccionado.estado,
      lineas:
        informeSeleccionado.lineas.length > 0
          ? informeSeleccionado.lineas.map((l) => ({ ...l }))
          : [{ id: "1", concepto: "", cantidad: 1 }],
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
    if (!puedeCrearYVer) return;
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
    lista: LineaTrabajo[],
    id: string,
    campo: keyof LineaTrabajo,
    valor: string
  ): LineaTrabajo[] {
    return lista.map((item) => {
      if (item.id !== id) return item;
      if (campo === "concepto") {
        return { ...item, concepto: valor };
      }
      return { ...item, [campo]: Number(valor) || 1 };
    });
  }

  function agregarLinea(lista: LineaTrabajo[]): LineaTrabajo[] {
    return [
      ...lista,
      {
        id: `${Date.now()}-${lista.length}`,
        concepto: "",
        cantidad: 1,
      },
    ];
  }

  function quitarLinea(lista: LineaTrabajo[], id: string): LineaTrabajo[] {
    if (lista.length <= 1) {
      return [{ id: "1", concepto: "", cantidad: 1 }];
    }
    return lista.filter((item) => item.id !== id);
  }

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
          clienteCoincidente || obraCoincidente?.cliente || prev.cliente,
        notas: textoExtraido
          ? `Leído de foto (${archivo.name}): ${lineasTexto.slice(0, 4).join(" | ")}`
          : `Foto adjunta: ${archivo.name}`,
        lineas:
          lineasTexto.length > 0
            ? [
                {
                  id: `ocr-${Date.now()}`,
                  concepto: lineasTexto.slice(0, 2).join(" - ").slice(0, 120),
                  cantidad: 1,
                },
              ]
            : prev.lineas,
      }));

      setAviso({
        tipo: "ok",
        texto: textoExtraido
          ? `Foto escaneada (${archivo.name}). Revisa los conceptos y trabajos antes de guardar.`
          : `Foto "${archivo.name}" cargada. Puedes rellenar los conceptos manualmente.`,
      });
    } catch {
      setAviso({
        tipo: "error",
        texto:
          "No se pudo leer el texto de la foto. La imagen queda adjunta y puedes rellenar el parte manualmente.",
      });
    } finally {
      setEscaneando(false);
    }
  };

  const handleCrearInforme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeCrearYVer || guardando) return;
    if (!formNuevo.cliente.trim()) return;

    setGuardando(true);
    setAviso(null);

    const horasNum = Number(formNuevo.horas) || 0;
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
      estado: "pendiente" as EstadoInforme,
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
    if (!informeSeleccionado || !borradorInforme || guardando) return;
    if (!borradorInforme.cliente.trim()) return;

    setGuardando(true);
    setAviso(null);

    const horasNum = Number(borradorInforme.horas) || 0;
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
      estado: puedeFacturarYBorrar
        ? borradorInforme.estado
        : informeSeleccionado.estado,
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
    if (
      !puedeFacturarYBorrar ||
      seleccionadosFactura.length === 0 ||
      guardando
    )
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
      estado: "pendiente_valoracion",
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
        texto: `Enviados ${idsAfacturar.length} informe(s) a Facturación (${numeroFactura}) para aplicar precios desde vuestra base de datos.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarInforme = async (inf: InformeDiario) => {
    if (!puedeFacturarYBorrar || guardando) return;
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

  const pendientesCount = useMemo(
    () => informes.filter((item) => item.estado === "pendiente").length,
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
          ? `Parte diario sin precios · Obra: ${informeSeleccionado.obra || "—"}`
          : "Partes de trabajo y conceptos diarios de Llabrés Pocoví (sin precios; se valoran al facturar)."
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
                Abrir {ultimaFacturaCreada} en Facturación →
              </a>
            )}
          </div>
        )}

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
                  onClick={() => {
                    void generarPdfInformeSinPrecios(informeSeleccionado);
                  }}
                  className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar PDF</span>
                </button>

                {puedeFacturarYBorrar && (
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

            <div className="bg-white rounded-2xl border border-[#E5D6A3] overflow-hidden text-[#27272A]">
              <div className="bg-gradient-to-r from-[#FCF9EE] via-[#F7F1DC] to-[#FCFBF8] px-7 py-5 border-b border-[#E5D6A3] flex flex-col sm:flex-row justify-between items-start gap-4">
                <div className="flex items-start gap-3.5">
                  {logoVisible && (
                    <img
                      src="/LOGO.png"
                      alt="Logo Llabrés Pocoví"
                      onError={() => setLogoVisible(false)}
                      className="w-12 h-12 rounded-xl bg-white p-1.5 border border-[#E5D6A3] object-contain shrink-0"
                    />
                  )}
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold tracking-wide text-[#27272A] uppercase">
                      Transports i Excavacions Llabrés Pocoví S.L.
                    </p>
                    <p className="text-xs text-[#5A5A62]">
                      C/ Bartolomé Oliver, 32 - 2º · 07198 PALMA · B-16551996
                    </p>
                    <p className="text-xs text-[#5A5A62]">
                      Tel: 649 67 32 12 · facturacion@llabrespocovi.com
                    </p>
                  </div>
                </div>

                <div className="sm:text-right space-y-1">
                  <span className="inline-block px-3 py-1 bg-white text-[#5C4D1E] font-bold text-[11px] rounded-full border border-[#E5D6A3]">
                    INFORME DIARIO
                  </span>
                  <p className="text-sm font-mono font-bold text-[#27272A] pt-0.5">
                    {informeSeleccionado.numero}
                  </p>
                  <p className="text-xs text-[#686870]">
                    Día: {informeSeleccionado.fecha || "—"} ·{" "}
                    <span className="font-semibold capitalize">
                      {informeSeleccionado.estado}
                    </span>
                  </p>
                </div>
              </div>

              <div className="p-7 space-y-6">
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
                      Cliente vinculado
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
                      Horas / Vehículo
                    </p>
                    <p className="font-semibold text-[#27272A] mt-0.5 tabular-nums">
                      {informeSeleccionado.horas} h
                      {informeSeleccionado.vehiculo
                        ? ` · ${informeSeleccionado.vehiculo}`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-[#7A7A82] uppercase tracking-wider">
                    Conceptos y trabajos realizados
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-[#EFECE4]">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FCFBF8] border-b border-[#EFECE4] text-[#7A7A82] uppercase text-[10px]">
                          <th className="py-2.5 px-4">Concepto / Trabajo</th>
                          <th className="py-2.5 px-4 text-right">Cantidad</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1EFE9]">
                        {informeSeleccionado.lineas.map((linea, idx) => (
                          <tr key={linea.id || idx}>
                            <td className="py-3 px-4 font-medium text-[#27272A]">
                              {linea.concepto ||
                                informeSeleccionado.trabajo_realizado ||
                                "—"}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#5A5A62]">
                              {linea.cantidad}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {informeSeleccionado.notas && (
                  <div className="bg-[#FCFBF8] p-4 rounded-xl border border-[#EFECE4] text-xs space-y-1">
                    <p className="text-[10px] font-bold uppercase text-[#7A7A82]">
                      Notas
                    </p>
                    <p className="text-[#5A5A62]">
                      {informeSeleccionado.notas}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <form
              onSubmit={handleGuardarCambiosInforme}
              className="bg-white p-6 rounded-2xl border border-[#E8E4DA] space-y-4"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#27272A]">
                Editar parte del informe diario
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

                {puedeFacturarYBorrar && (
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
                )}
              </div>

              <div className="flex justify-end pt-3 border-t border-[#EFECE4]">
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
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7D6A2A]">
                  Partes de obra y conceptos
                </p>
                <p className="text-xs text-[#686870]">
                  Rellena conceptos y trabajos sin precios; al marcar informes y pulsar facturar se pasan a vuestra base de datos de facturación.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {puedeFacturarYBorrar && seleccionadosFactura.length > 0 && (
                  <button
                    type="button"
                    disabled={guardando}
                    onClick={handleFacturarSeleccionados}
                    className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <ReceiptText className="w-4 h-4" />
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

                <button
                  type="button"
                  onClick={abrirModalNuevo}
                  className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo informe diario</span>
                </button>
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
                    Pendientes de facturar
                  </p>
                  <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                    {pendientesCount}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#F7F1DC] border border-[#E5D6A3] flex items-center justify-center text-[#5C4D1E]">
                  <ClipboardList className="w-5 h-5" />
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
                  placeholder="Buscar obra, cliente, número o trabajo..."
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
                    Crea un informe diario con conceptos y trabajos realizados para Llabrés Pocoví.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={abrirModalNuevo}
                  className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo informe diario</span>
                </button>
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
                            {puedeFacturarYBorrar &&
                              inf.estado === "pendiente" && (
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
                                {inf.obra || inf.cliente}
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
                          <p className="truncate">
                            <span className="text-[#7A7A82]">Cliente:</span>{" "}
                            {inf.cliente}
                          </p>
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
                        </span>
                        <span className="font-semibold text-[#27272A]">
                          {inf.horas > 0 ? `${inf.horas} h` : "Parte diario"}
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

        {modalAbierto && (
          <div className="fixed inset-0 bg-zinc-950/40 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl border border-[#E8E4DA] my-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#27272A]">
                    Nuevo informe diario
                  </h3>
                  <p className="text-xs text-[#686870]">
                    Elige primero la obra para vincular su cliente y anota los conceptos y trabajos sin precios.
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

              <div className="bg-[#FCF9EE] p-4 rounded-xl border border-dashed border-[#E5D6A3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white border border-[#E5D6A3] text-[#7D6A2A] flex items-center justify-center shrink-0">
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
                    <p className="text-[11px] text-[#5C4D1E]">
                      {nombreFoto
                        ? `Archivo: ${nombreFoto}`
                        : "Elige una foto o usa la cámara para leer los conceptos del parte."}
                    </p>
                  </div>
                </div>

                <label className="px-3.5 py-2 bg-white border border-[#E5D6A3] hover:bg-[#F7F1DC] text-xs font-semibold text-[#27272A] rounded-xl transition-colors cursor-pointer self-start sm:self-auto">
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
                    alt="Vista previa del parte"
                    className="max-h-40 w-auto mx-auto rounded-lg object-contain"
                  />
                </div>
              )}

              <form onSubmit={handleCrearInforme} className="space-y-4">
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
                      2. Cliente (vinculado o creado)
                    </label>
                    <input
                      type="text"
                      required
                      list="clientes-existentes-list"
                      placeholder="Elige un cliente o escríbelo"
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

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Día
                      </label>
                      <input
                        type="date"
                        value={formNuevo.fecha}
                        onChange={(e) =>
                          setFormNuevo({ ...formNuevo, fecha: e.target.value })
                        }
                        className="w-full px-2.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                    </div>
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
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-[#7A7A82]">
                      Conceptos y trabajos realizados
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
                      <span>Añadir concepto</span>
                    </button>
                  </div>

                  {formNuevo.lineas.map((linea) => (
                    <div
                      key={linea.id}
                      className="grid grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        placeholder="Concepto o trabajo realizado"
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
                        className="col-span-9 px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                      <div className="col-span-3 flex items-center gap-1">
                        <input
                          type="number"
                          step="0.5"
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
                          className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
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
                            title="Quitar concepto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Notas
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Observaciones del trabajo en obra"
                    value={formNuevo.notas}
                    onChange={(e) =>
                      setFormNuevo({ ...formNuevo, notas: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                  />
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