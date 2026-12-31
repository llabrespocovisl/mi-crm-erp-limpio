"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Users,
  Plus,
  Search,
  Phone,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  LayoutList,
  LayoutGrid,
  Download,
  UserCheck,
  Palmtree,
  UserX,
  FileText,
  Copy,
  Euro,
  Calendar,
  Receipt,
  Upload,
  ExternalLink,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

interface Operario {
  id: string;
  email?: string | null;
  correo_asignado?: string | null;
  nombre?: string | null;
  nombre_completo?: string | null;
  apellidos?: string | null;
  categoria?: string | null;
  puesto?: string | null;
  telefono?: string | null;
  dni?: string | null;
  notas?: string | null;
  observaciones?: string | null;
  estado?: string | null;
}

interface NominaOperario {
  id: string;
  operario_id: string;
  periodo: string; // YYYY-MM
  fecha_pago: string;
  importe_liquido: number;
  importe_bruto?: number | null;
  seguridad_social?: number | null;
  irpf?: number | null;
  concepto: string;
  observaciones?: string | null;
  gasto_id?: string | null;
  pdf_url?: string | null;
  pdf_nombre?: string | null;
}

const ESTADOS_DISPONIBLES = ["ACTIVO", "VACACIONES", "BAJA"];
const ROLES_GESTION = new Set([
  "admin",
  "administracion",
  "direccion",
  "gerencia",
  "jefe",
  "oficina",
]);
const STORAGE_PDF_LOCAL_KEY = "erp_nominas_pdf_respaldo_v1";

function estiloEstadoOperario(estado: string | null | undefined) {
  const texto = (estado || "").toLowerCase();
  if (
    texto.includes("activo") ||
    texto.includes("alta") ||
    texto.includes("disponible")
  ) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }
  if (texto.includes("vacaciones") || texto.includes("permiso")) {
    return "bg-sky-50 text-sky-800 border-sky-200";
  }
  if (texto.includes("baja") || texto.includes("inactivo")) {
    return "bg-rose-50 text-rose-800 border-rose-200";
  }
  return "bg-[#FAF9F6] text-stone-700 border-stone-200";
}

function obtenerNombreOperario(op: Operario) {
  const base = (op.nombre || op.nombre_completo || "").trim();
  const ap = (op.apellidos || "").trim();
  if (!ap) return base;
  if (!base) return ap;
  if (base.toLowerCase().includes(ap.toLowerCase())) return base;
  return `${base} ${ap}`.trim();
}

function obtenerCategoriaOperario(op: Operario) {
  return (op.categoria || op.puesto || "").trim();
}

function obtenerNotasOperario(op: Operario) {
  return (op.notas || op.observaciones || "").trim();
}

function formatoEur(valor: number) {
  return `${Number(valor || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function mesActualIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function hoyIso() {
  return new Date().toISOString().slice(0, 10);
}

function leerRespaldoPdfLocal(): Record<string, { url: string; nombre: string }> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_PDF_LOCAL_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, { url: string; nombre: string }>;
  } catch {
    return {};
  }
}

function guardarRespaldoPdfLocal(
  clave: string,
  url: string,
  nombre: string
) {
  if (typeof window === "undefined") return;
  try {
    const actual = leerRespaldoPdfLocal();
    actual[clave] = { url, nombre };
    window.localStorage.setItem(STORAGE_PDF_LOCAL_KEY, JSON.stringify(actual));
  } catch {
    // No bloquea si excede cuota
  }
}

function archivoADataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("No se pudo leer el archivo PDF."));
    };
    reader.onerror = () => reject(new Error("Error al leer el archivo PDF."));
    reader.readAsDataURL(file);
  });
}

function exportarCsvOperarios(nombreArchivo: string, filas: string[][]) {
  const csv = filas
    .map((r) =>
      r.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(";")
    )
    .join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  a.click();
  URL.revokeObjectURL(url);
}

export default function OperariosPage() {
  const [esGestion, setEsGestion] = useState<boolean>(false);
  const [usuarioAuthEmail, setUsuarioAuthEmail] = useState<string | null>(null);

  const [operarios, setOperarios] = useState<Operario[]>([]);
  const [nominas, setNominas] = useState<NominaOperario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("TODOS");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("TODAS");
  const [vista, setVista] = useState<"lista" | "tarjetas">("lista");

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [fichaOperario, setFichaOperario] = useState<Operario | null>(null);

  const [operarioNominasModal, setOperarioNominasModal] =
    useState<Operario | null>(null);
  const [periodoNomina, setPeriodoNomina] = useState<string>("");
  const [fechaPagoNomina, setFechaPagoNomina] = useState<string>("");
  const [importeLiquidoNomina, setImporteLiquidoNomina] = useState<string>("");
  const [importeBrutoNomina, setImporteBrutoNomina] = useState<string>("");
  const [conceptoNomina, setConceptoNomina] =
    useState<string>("Nómina mensual");
  const [observacionesNomina, setObservacionesNomina] = useState<string>("");
  const [archivoPdfNomina, setArchivoPdfNomina] = useState<File | null>(null);
  const [guardandoNomina, setGuardandoNomina] = useState<boolean>(false);

  const [nombreForm, setNombreForm] = useState("");
  const [apellidosForm, setApellidosForm] = useState("");
  const [categoriaForm, setCategoriaForm] = useState("");
  const [emailForm, setEmailForm] = useState("");
  const [correoAsignadoForm, setCorreoAsignadoForm] = useState("");
  const [telefonoForm, setTelefonoForm] = useState("");
  const [dniForm, setDniForm] = useState("");
  const [notasForm, setNotasForm] = useState("");
  const [estadoForm, setEstadoForm] = useState("ACTIVO");

  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  useEffect(() => {
    setPeriodoNomina((prev) => prev || mesActualIso());
    setFechaPagoNomina((prev) => prev || hoyIso());
  }, []);

  useEffect(() => {
    void (async () => {
      if (!supabase) return;
      try {
        const { data } = await supabase.auth.getUser();
        const user = data?.user;
        if (!user) {
          setEsGestion(false);
          return;
        }

        const emailUser = user.email ? user.email.toLowerCase() : null;
        setUsuarioAuthEmail(emailUser);

        let rolDetectado = String(
          user.app_metadata?.rol || user.user_metadata?.rol || ""
        ).toLowerCase();

        const { data: perfil } = await supabase
          .from("profiles")
          .select("rol")
          .eq("id", user.id)
          .maybeSingle();

        if (perfil?.rol) {
          rolDetectado = String(perfil.rol).toLowerCase();
        }

        setEsGestion(ROLES_GESTION.has(rolDetectado));
      } catch {
        setEsGestion(false);
      }
    })();
  }, []);

  const cargarDatos = useCallback(
    async (mostrarCargando = true) => {
      if (!supabase) {
        setErrorCarga("No se ha configurado la conexión con Supabase.");
        setCargando(false);
        return;
      }

      if (mostrarCargando) setCargando(true);
      setErrorCarga(null);

      const [opsRes, nomRes] = await Promise.allSettled([
        supabase.from("operarios").select("*"),
        supabase
          .from("nominas_operarios")
          .select("*")
          .order("periodo", { ascending: false }),
      ]);

      let listaOperarios: Operario[] = [];

      if (opsRes.status === "fulfilled" && !opsRes.value.error) {
        listaOperarios = (opsRes.value.data ?? []) as Operario[];

        if (!esGestion) {
          listaOperarios = listaOperarios.filter((op) => {
            if (!usuarioAuthEmail) return false;
            const matchEmail =
              Boolean(op.email) &&
              op.email!.toLowerCase() === usuarioAuthEmail;
            const matchCorreoAsignado =
              Boolean(op.correo_asignado) &&
              op.correo_asignado!.toLowerCase() === usuarioAuthEmail;
            return matchEmail || matchCorreoAsignado;
          });
        }

        listaOperarios.sort((a, b) =>
          obtenerNombreOperario(a).localeCompare(
            obtenerNombreOperario(b),
            "es",
            {
              sensitivity: "base",
            }
          )
        );
        setOperarios(listaOperarios);
      } else if (opsRes.status === "fulfilled" && opsRes.value.error) {
        setErrorCarga(opsRes.value.error.message);
        setOperarios([]);
      }

      if (nomRes.status === "fulfilled" && !nomRes.value.error) {
        const respaldoLocal = leerRespaldoPdfLocal();
        let todasNominas = ((nomRes.value.data ?? []) as NominaOperario[]).map(
          (n) => {
            const clave = `${n.operario_id}_${n.periodo}`;
            const localPdf = respaldoLocal[clave];
            return {
              ...n,
              pdf_url: n.pdf_url || localPdf?.url || null,
              pdf_nombre: n.pdf_nombre || localPdf?.nombre || null,
            };
          }
        );

        if (!esGestion) {
          const idsPropios = new Set(
            listaOperarios.map((op) => String(op.id))
          );
          todasNominas = todasNominas.filter((n) =>
            idsPropios.has(String(n.operario_id))
          );
        }
        setNominas(todasNominas);
      }

      if (mostrarCargando) setCargando(false);
    },
    [esGestion, usuarioAuthEmail]
  );

  useEffect(() => {
    void cargarDatos(true);
  }, [cargarDatos]);

  function construirPayload(
    datos: {
      nombre: string;
      apellidos: string;
      categoria: string;
      email: string;
      correo_asignado: string;
      telefono: string;
      dni: string;
      notas: string;
      estado: string;
    },
    referencia?: Operario
  ) {
    const muestra = referencia || operarios[0];
    const payload: Record<string, string | null> = {};

    if (!muestra || "nombre" in muestra) {
      payload.nombre = datos.nombre;
    }
    if (muestra && "nombre_completo" in muestra && !("nombre" in muestra)) {
      payload.nombre_completo = datos.nombre;
    }
    if (!muestra || "apellidos" in muestra) {
      payload.apellidos = datos.apellidos || null;
    }
    if (!muestra || "categoria" in muestra) {
      payload.categoria = datos.categoria || null;
    }
    if (muestra && "puesto" in muestra && !("categoria" in muestra)) {
      payload.puesto = datos.categoria || null;
    }
    payload.email = datos.email ? datos.email.toLowerCase() : null;
    payload.correo_asignado = datos.correo_asignado
      ? datos.correo_asignado.toLowerCase()
      : null;
    if (!muestra || "telefono" in muestra) {
      payload.telefono = datos.telefono || null;
    }
    if (muestra && "dni" in muestra) {
      payload.dni = datos.dni || null;
    }
    if (!muestra || "observaciones" in muestra) {
      payload.observaciones = datos.notas || null;
    }
    if (muestra && "notas" in muestra) {
      payload.notas = datos.notas || null;
    }
    if (!muestra || "estado" in muestra) {
      payload.estado = datos.estado;
    }

    return payload;
  }

  function abrirNuevoOperario() {
    if (!esGestion) return;
    setEditandoId(null);
    setNombreForm("");
    setApellidosForm("");
    setCategoriaForm("");
    setEmailForm("");
    setCorreoAsignadoForm("");
    setTelefonoForm("");
    setDniForm("");
    setNotasForm("");
    setEstadoForm("ACTIVO");
    setAviso(null);
    setModalAbierto(true);
  }

  function abrirEditarOperario(op: Operario) {
    if (!esGestion) return;
    setFichaOperario(null);
    setEditandoId(op.id);
    setNombreForm((op.nombre || op.nombre_completo || "").trim());
    setApellidosForm((op.apellidos || "").trim());
    setCategoriaForm(obtenerCategoriaOperario(op));
    setEmailForm((op.email || "").trim());
    setCorreoAsignadoForm((op.correo_asignado || "").trim());
    setTelefonoForm((op.telefono || "").trim());
    setDniForm((op.dni || "").trim());
    setNotasForm(obtenerNotasOperario(op));
    setEstadoForm((op.estado || "ACTIVO").toUpperCase());
    setAviso(null);
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (guardando) return;
    setModalAbierto(false);
    setEditandoId(null);
  }

  async function guardarOperario(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !esGestion) return;

    const nombreLimpio = nombreForm.trim();
    if (!nombreLimpio) {
      setAviso({
        tipo: "error",
        texto: "Escribe el nombre del operario antes de guardar.",
      });
      return;
    }

    setGuardando(true);
    setAviso(null);

    const existente = editandoId
      ? operarios.find((item) => item.id === editandoId)
      : undefined;

    const payload = construirPayload(
      {
        nombre: nombreLimpio,
        apellidos: apellidosForm.trim(),
        categoria: categoriaForm.trim(),
        email: emailForm.trim(),
        correo_asignado: correoAsignadoForm.trim(),
        telefono: telefonoForm.trim(),
        dni: dniForm.trim().toUpperCase(),
        notas: notasForm.trim(),
        estado: estadoForm.trim() || "ACTIVO",
      },
      existente
    );

    if (editandoId) {
      const { error } = await supabase
        .from("operarios")
        .update(payload)
        .eq("id", editandoId);

      if (error) {
        setAviso({
          tipo: "error",
          texto: `No se pudo actualizar el operario: ${error.message}`,
        });
        setGuardando(false);
        return;
      }

      setAviso({
        tipo: "exito",
        texto: "Operario actualizado correctamente.",
      });
    } else {
      const { error } = await supabase.from("operarios").insert(payload);

      if (error) {
        setAviso({
          tipo: "error",
          texto: `No se pudo crear el operario: ${error.message}`,
        });
        setGuardando(false);
        return;
      }

      setAviso({
        tipo: "exito",
        texto: "Nuevo operario guardado correctamente.",
      });
    }

    await cargarDatos(false);
    setGuardando(false);
    setModalAbierto(false);
    setEditandoId(null);
  }

  async function cambiarEstadoRapido(op: Operario, nuevoEstado: string) {
    if (!supabase || !esGestion) return;
    if ((op.estado || "").toUpperCase() === nuevoEstado) return;

    setCambiandoEstadoId(op.id);
    setAviso(null);

    const { error } = await supabase
      .from("operarios")
      .update({ estado: nuevoEstado })
      .eq("id", op.id);

    if (error) {
      setAviso({
        tipo: "error",
        texto: `No se pudo cambiar el estado: ${error.message}`,
      });
    } else {
      setOperarios((prev) =>
        prev.map((item) =>
          item.id === op.id ? { ...item, estado: nuevoEstado } : item
        )
      );
      if (fichaOperario?.id === op.id) {
        setFichaOperario((prev) =>
          prev ? { ...prev, estado: nuevoEstado } : null
        );
      }
      setAviso({
        tipo: "exito",
        texto: `Estado de ${
          obtenerNombreOperario(op) || "operario"
        } actualizado a ${nuevoEstado}.`,
      });
    }

    setCambiandoEstadoId(null);
  }

  async function eliminarOperario(op: Operario) {
    if (!supabase || !esGestion) return;
    const nombre = obtenerNombreOperario(op) || `Operario #${op.id}`;
    if (!window.confirm(`¿Seguro que quieres eliminar a ${nombre}?`)) return;

    setCambiandoEstadoId(op.id);
    setAviso(null);

    const { error } = await supabase.from("operarios").delete().eq("id", op.id);

    if (error) {
      setAviso({
        tipo: "error",
        texto: `No se pudo eliminar el operario: ${error.message}`,
      });
    } else {
      setOperarios((prev) => prev.filter((item) => item.id !== op.id));
      if (fichaOperario?.id === op.id) setFichaOperario(null);
      setAviso({
        tipo: "exito",
        texto: `${nombre} eliminado correctamente.`,
      });
    }

    setCambiandoEstadoId(null);
  }

  function abrirModalNominas(op: Operario) {
    if (!esGestion) return;
    setFichaOperario(null);
    setOperarioNominasModal(op);
    setPeriodoNomina(mesActualIso());
    setFechaPagoNomina(hoyIso());
    setImporteLiquidoNomina("");
    setImporteBrutoNomina("");
    setConceptoNomina("Nómina mensual");
    setObservacionesNomina("");
    setArchivoPdfNomina(null);
    setAviso(null);
  }

  async function subirPdfNomina(
    operarioId: string,
    periodo: string,
    file: File
  ): Promise<{ pdfUrl: string | null; pdfNombre: string }> {
    const nombreSeguro = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const rutaStorage = `nominas/${operarioId}/${periodo}_${Date.now()}_${nombreSeguro}`;

    if (supabase) {
      const { error: uploadErr } = await supabase.storage
        .from("nominas")
        .upload(rutaStorage, file, {
          contentType: "application/pdf",
          upsert: true,
        });

      if (!uploadErr) {
        const { data: pub } = supabase.storage
          .from("nominas")
          .getPublicUrl(rutaStorage);
        if (pub?.publicUrl) {
          guardarRespaldoPdfLocal(
            `${operarioId}_${periodo}`,
            pub.publicUrl,
            file.name
          );
          return { pdfUrl: pub.publicUrl, pdfNombre: file.name };
        }
      }
    }

    const dataUrl = await archivoADataUrl(file);
    guardarRespaldoPdfLocal(`${operarioId}_${periodo}`, dataUrl, file.name);
    return { pdfUrl: dataUrl, pdfNombre: file.name };
  }

  async function guardarNominaYContabilizar(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !esGestion || !operarioNominasModal) return;

    const periodoFinal = periodoNomina || mesActualIso();
    const fechaPagoFinal = fechaPagoNomina || hoyIso();

    const liquidoNum = Number(
      String(importeLiquidoNomina).replace(",", ".").trim()
    );
    if (!Number.isFinite(liquidoNum) || liquidoNum <= 0) {
      setAviso({
        tipo: "error",
        texto: "Introduce un importe líquido de nómina válido mayor que 0.",
      });
      return;
    }

    const brutoNum = importeBrutoNomina.trim()
      ? Number(String(importeBrutoNomina).replace(",", ".").trim())
      : null;

    setGuardandoNomina(true);
    setAviso(null);

    let pdfUrlFinal: string | null = null;
    let pdfNombreFinal: string | null = null;

    if (archivoPdfNomina) {
      try {
        const subido = await subirPdfNomina(
          String(operarioNominasModal.id),
          periodoFinal,
          archivoPdfNomina
        );
        pdfUrlFinal = subido.pdfUrl;
        pdfNombreFinal = subido.pdfNombre;
      } catch {
        setAviso({
          tipo: "error",
          texto: "No se pudo procesar el archivo PDF seleccionado.",
        });
        setGuardandoNomina(false);
        return;
      }
    }

    const nombreOp =
      obtenerNombreOperario(operarioNominasModal) || "Operario";
    const conceptoFinal =
      conceptoNomina.trim() || `Nómina mensual · ${nombreOp} (${periodoFinal})`;

    const basePayload: Record<string, unknown> = {
      operario_id: String(operarioNominasModal.id),
      periodo: periodoFinal,
      fecha_pago: fechaPagoFinal,
      importe_liquido: liquidoNum,
      importe_bruto:
        brutoNum !== null && Number.isFinite(brutoNum) ? brutoNum : null,
      concepto: conceptoFinal,
      observaciones: observacionesNomina.trim() || null,
      actualizado_en: new Date().toISOString(),
    };

    if (pdfUrlFinal) {
      basePayload.pdf_url = pdfUrlFinal;
      basePayload.pdf_nombre = pdfNombreFinal;
    }

    let { error: errNom } = await supabase
      .from("nominas_operarios")
      .upsert(basePayload, { onConflict: "operario_id,periodo" });

    if (
      errNom &&
      (errNom.message.includes("pdf_url") ||
        errNom.message.includes("pdf_nombre"))
    ) {
      const payloadSinPdf = { ...basePayload };
      delete payloadSinPdf.pdf_url;
      delete payloadSinPdf.pdf_nombre;
      const reintento = await supabase
        .from("nominas_operarios")
        .upsert(payloadSinPdf, { onConflict: "operario_id,periodo" });
      errNom = reintento.error;
    }

    if (errNom) {
      setAviso({
        tipo: "error",
        texto: `No se pudo guardar la nómina: ${errNom.message}`,
      });
      setGuardandoNomina(false);
      return;
    }

    await cargarDatos(false);
    setGuardandoNomina(false);
    setImporteLiquidoNomina("");
    setImporteBrutoNomina("");
    setObservacionesNomina("");
    setArchivoPdfNomina(null);
    setAviso({
      tipo: "exito",
      texto: `Nómina (${periodoFinal}) guardada para ${nombreOp}${
        pdfNombreFinal ? ` con PDF (${pdfNombreFinal})` : ""
      } y contabilizada en Gastos / Control Financiero.`,
    });
  }

  async function borrarNomina(nom: NominaOperario) {
    if (!supabase || !esGestion) return;
    if (
      !window.confirm(
        `¿Eliminar la nómina del periodo ${nom.periodo} y su gasto asociado?`
      )
    ) {
      return;
    }

    const { error } = await supabase
      .from("nominas_operarios")
      .delete()
      .eq("id", nom.id);

    if (error) {
      setAviso({
        tipo: "error",
        texto: `No se pudo borrar la nómina: ${error.message}`,
      });
      return;
    }

    await cargarDatos(false);
    setAviso({
      tipo: "exito",
      texto: `Nómina (${nom.periodo}) eliminada.`,
    });
  }

  async function copiarTelefono(telefono: string) {
    try {
      await navigator.clipboard.writeText(telefono);
      setAviso({
        tipo: "exito",
        texto: `Teléfono ${telefono} copiado al portapapeles.`,
      });
    } catch {
      setAviso({
        tipo: "error",
        texto: "No se pudo copiar el teléfono.",
      });
    }
  }

  const categoriasDisponibles = useMemo(() => {
    const setCats = new Set<string>();
    for (const op of operarios) {
      const cat = obtenerCategoriaOperario(op);
      if (cat) setCats.add(cat);
    }
    return Array.from(setCats).sort((a, b) =>
      a.localeCompare(b, "es", { sensitivity: "base" })
    );
  }, [operarios]);

  const resumenEstados = useMemo(() => {
    let activos = 0;
    let vacaciones = 0;
    let bajas = 0;

    for (const op of operarios) {
      const st = (op.estado || "ACTIVO").toUpperCase();
      if (
        st.includes("ACTIVO") ||
        st.includes("ALTA") ||
        st.includes("DISPONIBLE")
      ) {
        activos += 1;
      } else if (st.includes("VACACIONES") || st.includes("PERMISO")) {
        vacaciones += 1;
      } else if (st.includes("BAJA") || st.includes("INACTIVO")) {
        bajas += 1;
      }
    }

    return {
      total: operarios.length,
      activos,
      vacaciones,
      bajas,
    };
  }, [operarios]);

  const operariosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return operarios.filter((op) => {
      const estadoOp = (op.estado || "ACTIVO").toUpperCase();
      const catOp = obtenerCategoriaOperario(op);

      if (filtroEstado !== "TODOS" && estadoOp !== filtroEstado) {
        return false;
      }

      if (filtroCategoria !== "TODAS" && catOp !== filtroCategoria) {
        return false;
      }

      if (!texto) return true;

      const nombre = obtenerNombreOperario(op).toLowerCase();
      const categoria = catOp.toLowerCase();
      const telefono = (op.telefono || "").toLowerCase();
      const dni = (op.dni || "").toLowerCase();
      const notas = obtenerNotasOperario(op).toLowerCase();
      const estado = estadoOp.toLowerCase();

      return (
        nombre.includes(texto) ||
        categoria.includes(texto) ||
        telefono.includes(texto) ||
        dni.includes(texto) ||
        notas.includes(texto) ||
        estado.includes(texto)
      );
    });
  }, [operarios, busqueda, filtroEstado, filtroCategoria]);

  const nominasDelOperarioModal = useMemo(() => {
    if (!operarioNominasModal) return [];
    return nominas.filter(
      (n) => String(n.operario_id) === String(operarioNominasModal.id)
    );
  }, [nominas, operarioNominasModal]);

  const propioOperario = useMemo(() => {
    if (esGestion) return null;
    return operarios[0] || null;
  }, [esGestion, operarios]);

  const misNominas = useMemo(() => {
    if (!propioOperario) return [];
    return nominas.filter(
      (n) => String(n.operario_id) === String(propioOperario.id)
    );
  }, [nominas, propioOperario]);

  function descargarListadoCsv() {
    const hoy = hoyIso();
    exportarCsvOperarios(`operarios-${hoy}.csv`, [
      [
        "Nombre",
        "Categoría",
        "Email",
        "Correo asignado",
        "Teléfono",
        "DNI",
        "Estado",
        "Observaciones",
      ],
      ...operariosFiltrados.map((op) => [
        obtenerNombreOperario(op),
        obtenerCategoriaOperario(op),
        op.email || "",
        op.correo_asignado || "",
        op.telefono || "",
        op.dni || "",
        (op.estado || "ACTIVO").toUpperCase(),
        obtenerNotasOperario(op),
      ]),
    ]);
  }

  const hayFiltrosActivos =
    busqueda.trim() !== "" ||
    filtroEstado !== "TODOS" ||
    filtroCategoria !== "TODAS";

  function limpiarFiltros() {
    setBusqueda("");
    setFiltroEstado("TODOS");
    setFiltroCategoria("TODAS");
  }

  return (
    <ModuloShell
      titulo={esGestion ? "Operarios y personal" : "Mi ficha y nóminas"}
      descripcion={
        esGestion
          ? "Fichas de chóferes, maquinistas, categorías profesionales, contacto y nóminas mensuales."
          : "Consulta privada de tu ficha y tus nóminas mensuales."
      }
      soloOperarioPermitido={true}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 tabular-nums text-stone-800`}
      >
        {aviso && (
          <div
            className={`flex items-center justify-between gap-2 px-5 py-3 rounded-2xl text-xs font-medium border ${
              aviso.tipo === "exito"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {aviso.tipo === "exito" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{aviso.texto}</span>
            </div>
            <button
              type="button"
              onClick={() => setAviso(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {cargando ? (
          <div className="bg-white border border-stone-200/80 rounded-[28px] p-10 text-center text-xs text-stone-500">
            Cargando información desde Supabase...
          </div>
        ) : errorCarga ? (
          <div className="bg-rose-50 border border-rose-200 rounded-[28px] p-10 text-center text-xs text-rose-800">
            No se pudo cargar la información: {errorCarga}
          </div>
        ) : !esGestion ? (
          <div className="space-y-4">
            {!propioOperario ? (
              <div className="bg-white border border-stone-200/80 rounded-[28px] p-8 text-center text-xs text-stone-600">
                No se ha encontrado una ficha vinculada a tu cuenta. Contacta con
                administración.
              </div>
            ) : (
              <>
                <section className="bg-white border border-stone-200/80 rounded-[28px] p-5 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-medium text-indigo-600 block">
                        Mi perfil
                      </span>
                      <h2 className="text-base font-bold text-stone-900 mt-0.5">
                        {obtenerNombreOperario(propioOperario)}
                      </h2>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-medium border ${estiloEstadoOperario(
                        propioOperario.estado
                      )}`}
                    >
                      {(propioOperario.estado || "ACTIVO").toUpperCase()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/80 p-3">
                      <span className="text-[11px] text-stone-500 block">
                        Categoría
                      </span>
                      <strong className="text-stone-900 font-medium mt-0.5 block">
                        {obtenerCategoriaOperario(propioOperario) ||
                          "No especificada"}
                      </strong>
                    </div>
                    <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/80 p-3">
                      <span className="text-[11px] text-stone-500 block">
                        Teléfono
                      </span>
                      <strong className="text-stone-900 font-medium mt-0.5 block">
                        {propioOperario.telefono || "Sin teléfono"}
                      </strong>
                    </div>
                  </div>
                </section>

                <section className="bg-white border border-stone-200/80 rounded-[28px] p-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-stone-900 inline-flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-indigo-600" />
                      <span>Mis nóminas mensuales ({misNominas.length})</span>
                    </h3>
                  </div>

                  {misNominas.length === 0 ? (
                    <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/80 p-6 text-center text-stone-500">
                      Aún no hay nóminas registradas en tu historial.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {misNominas.map((nom) => (
                        <div
                          key={nom.id}
                          className="rounded-2xl bg-[#FAF9F6] border border-stone-200/80 p-4 flex flex-col gap-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900 text-sm">
                              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Mes {nom.periodo}</span>
                            </span>
                            <span className="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-0.5 rounded-full">
                              {formatoEur(nom.importe_liquido)}
                            </span>
                          </div>
                          <p className="text-stone-700 font-medium">
                            {nom.concepto}
                          </p>
                          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-stone-500">
                            <span>
                              Fecha de pago: {nom.fecha_pago}
                              {nom.importe_bruto
                                ? ` · Bruto: ${formatoEur(nom.importe_bruto)}`
                                : ""}
                            </span>
                            {nom.pdf_url && (
                              <a
                                href={nom.pdf_url}
                                target="_blank"
                                rel="noreferrer"
                                download={
                                  nom.pdf_nombre || `nomina-${nom.periodo}.pdf`
                                }
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-medium"
                              >
                                <FileText className="w-3 h-3" />
                                <span>{nom.pdf_nombre || "Ver PDF nómina"}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Tarjetas superiores con la paleta suave de tu app */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              <button
                type="button"
                onClick={() => setFiltroEstado("TODOS")}
                className={`text-left rounded-[26px] border px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  filtroEstado === "TODOS"
                    ? "bg-indigo-50/50 border-indigo-200"
                    : "bg-white border-stone-200/80 hover:bg-[#FAF9F6]"
                }`}
              >
                <div>
                  <span className="text-[11px] text-stone-500 font-medium block">
                    Plantilla total
                  </span>
                  <strong className="text-lg font-bold text-stone-900 mt-1 block">
                    {resumenEstados.total}
                  </strong>
                </div>
                <span className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-600">
                  <Users className="w-4 h-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFiltroEstado("ACTIVO")}
                className={`text-left rounded-[26px] border px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  filtroEstado === "ACTIVO"
                    ? "bg-emerald-50/70 border-emerald-200"
                    : "bg-white border-stone-200/80 hover:bg-[#FAF9F6]"
                }`}
              >
                <div>
                  <span className="text-[11px] text-emerald-700 font-medium block">
                    Activos
                  </span>
                  <strong className="text-lg font-bold text-emerald-800 mt-1 block">
                    {resumenEstados.activos}
                  </strong>
                </div>
                <span className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600">
                  <UserCheck className="w-4 h-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFiltroEstado("VACACIONES")}
                className={`text-left rounded-[26px] border px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  filtroEstado === "VACACIONES"
                    ? "bg-sky-50/70 border-sky-200"
                    : "bg-white border-stone-200/80 hover:bg-[#FAF9F6]"
                }`}
              >
                <div>
                  <span className="text-[11px] text-sky-700 font-medium block">
                    Vacaciones
                  </span>
                  <strong className="text-lg font-bold text-sky-800 mt-1 block">
                    {resumenEstados.vacaciones}
                  </strong>
                </div>
                <span className="p-2.5 rounded-2xl bg-sky-50 text-sky-600">
                  <Palmtree className="w-4 h-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFiltroEstado("BAJA")}
                className={`text-left rounded-[26px] border px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  filtroEstado === "BAJA"
                    ? "bg-rose-50/70 border-rose-200"
                    : "bg-white border-stone-200/80 hover:bg-[#FAF9F6]"
                }`}
              >
                <div>
                  <span className="text-[11px] text-rose-700 font-medium block">
                    De baja
                  </span>
                  <strong className="text-lg font-bold text-rose-800 mt-1 block">
                    {resumenEstados.bajas}
                  </strong>
                </div>
                <span className="p-2.5 rounded-2xl bg-rose-50 text-rose-600">
                  <UserX className="w-4 h-4" />
                </span>
              </button>
            </section>

            {/* Barra de herramientas y filtros */}
            <section className="bg-white border border-stone-200/80 rounded-[28px] p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-stone-600">
                  <span className="font-semibold text-stone-900">
                    Directorio
                  </span>
                  <span className="px-3 py-1 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-600 text-[11px]">
                    Mostrando {operariosFiltrados.length} de {operarios.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                  <div className="inline-flex rounded-full border border-stone-200/80 bg-[#FAF9F6] p-1">
                    <button
                      type="button"
                      onClick={() => setVista("lista")}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                        vista === "lista"
                          ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <LayoutList className="w-3.5 h-3.5" />
                      Lista
                    </button>
                    <button
                      type="button"
                      onClick={() => setVista("tarjetas")}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                        vista === "tarjetas"
                          ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      Tarjetas
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={descargarListadoCsv}
                    className="inline-flex items-center justify-center gap-1.5 bg-amber-50/70 hover:bg-amber-100/70 text-amber-900 border border-amber-200/80 px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-700" />
                    CSV
                  </button>

                  <button
                    type="button"
                    onClick={abrirNuevoOperario}
                    className="inline-flex items-center justify-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nuevo operario
                  </button>
                </div>
              </div>

              <div className="flex flex-col md:flex-row md:items-center gap-2.5 text-xs">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar nombre, categoría, teléfono, DNI o notas..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full text-xs pl-9 pr-4 py-2 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(["TODOS", ...ESTADOS_DISPONIBLES] as const).map((est) => {
                    const activo = filtroEstado === est;
                    return (
                      <button
                        key={est}
                        type="button"
                        onClick={() => setFiltroEstado(est)}
                        className={`px-3.5 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                          activo
                            ? "bg-indigo-50 border-indigo-200 text-indigo-800 font-semibold"
                            : "bg-[#FAF9F6] border-stone-200/80 text-stone-600 hover:bg-stone-100"
                        }`}
                      >
                        {est === "TODOS" ? "Todos" : est}
                      </button>
                    );
                  })}

                  {categoriasDisponibles.length > 0 && (
                    <select
                      aria-label="Filtrar por categoría"
                      value={filtroCategoria}
                      onChange={(e) => setFiltroCategoria(e.target.value)}
                      className="text-[11px] font-medium px-3.5 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 cursor-pointer"
                    >
                      <option value="TODAS">Todas las categorías</option>
                      {categoriasDisponibles.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}

                  {hayFiltrosActivos && (
                    <button
                      type="button"
                      onClick={limpiarFiltros}
                      className="text-[11px] font-medium px-3 py-1.5 rounded-full text-stone-600 hover:text-stone-900 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>
            </section>

            {operariosFiltrados.length === 0 ? (
              <div className="bg-white border border-stone-200/80 rounded-[32px] p-10 text-center space-y-1.5">
                <p className="text-xs font-semibold text-stone-900">
                  No hay operarios que coincidan con los filtros
                </p>
                <p className="text-xs text-stone-500">
                  Ajusta la búsqueda, cambia los filtros o añade un operario
                  nuevo.
                </p>
              </div>
            ) : vista === "lista" ? (
              <div className="bg-white border border-stone-200/80 rounded-[32px] overflow-hidden">
                <div className="divide-y divide-stone-100">
                  {operariosFiltrados.map((op) => {
                    const nombreVisible =
                      obtenerNombreOperario(op) || `Operario #${op.id}`;
                    const categoriaVisible =
                      obtenerCategoriaOperario(op) || null;
                    const notasVisibles = obtenerNotasOperario(op);
                    const estadoActual = (op.estado || "ACTIVO").toUpperCase();
                    const ocupado = cambiandoEstadoId === op.id;
                    const cantidadNominas = nominas.filter(
                      (n) => String(n.operario_id) === String(op.id)
                    ).length;

                    return (
                      <div
                        key={op.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs hover:bg-[#FAF9F6] transition-colors"
                      >
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => setFichaOperario(op)}
                            className="font-semibold text-stone-900 hover:text-indigo-700 text-[13px] truncate text-left cursor-pointer"
                          >
                            {nombreVisible}
                          </button>

                          {categoriaVisible && (
                            <span className="px-3 py-0.5 rounded-full bg-sky-50/70 border border-sky-200/70 text-sky-800 text-[11px] font-medium">
                              {categoriaVisible}
                            </span>
                          )}

                          {op.telefono && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-stone-600">
                              <Phone className="w-3 h-3 text-indigo-600" />
                              {op.telefono}
                            </span>
                          )}

                          {notasVisibles && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 rounded-full truncate max-w-[220px]">
                              <FileText className="w-3 h-3 shrink-0" />
                              <span className="truncate">{notasVisibles}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-1.5 shrink-0 flex-wrap">
                          <select
                            aria-label={`Estado de ${nombreVisible}`}
                            value={estadoActual}
                            disabled={ocupado}
                            onChange={(e) =>
                              cambiarEstadoRapido(op, e.target.value)
                            }
                            className={`px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer focus:outline-none ${estiloEstadoOperario(
                              estadoActual
                            )}`}
                          >
                            {ESTADOS_DISPONIBLES.map((est) => (
                              <option key={est} value={est}>
                                {est}
                              </option>
                            ))}
                            {!ESTADOS_DISPONIBLES.includes(estadoActual) && (
                              <option value={estadoActual}>{estadoActual}</option>
                            )}
                          </select>

                          <button
                            type="button"
                            onClick={() => abrirModalNominas(op)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-800 text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            <Euro className="w-3 h-3" />
                            Nóminas ({cantidadNominas})
                          </button>

                          <button
                            type="button"
                            onClick={() => setFichaOperario(op)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-stone-200/80 bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            Ficha
                          </button>

                          <button
                            type="button"
                            disabled={ocupado}
                            onClick={() => abrirEditarOperario(op)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-sky-200/80 bg-sky-50/60 hover:bg-sky-100/70 text-sky-800 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <Pencil className="w-3 h-3" />
                            Editar
                          </button>

                          <button
                            type="button"
                            disabled={ocupado}
                            onClick={() => eliminarOperario(op)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-rose-200/80 bg-rose-50/70 hover:bg-rose-100/80 text-rose-800 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <Trash2 className="w-3 h-3" />
                            Borrar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {operariosFiltrados.map((op) => {
                  const nombreVisible =
                    obtenerNombreOperario(op) || `Operario #${op.id}`;
                  const categoriaVisible =
                    obtenerCategoriaOperario(op) || null;
                  const notasVisibles = obtenerNotasOperario(op);
                  const estadoActual = (op.estado || "ACTIVO").toUpperCase();
                  const ocupado = cambiandoEstadoId === op.id;
                  const cantidadNominas = nominas.filter(
                    (n) => String(n.operario_id) === String(op.id)
                  ).length;

                  return (
                    <div
                      key={op.id}
                      className="bg-white border border-stone-200/80 rounded-[28px] p-5 flex flex-col justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setFichaOperario(op)}
                            className="font-semibold text-stone-900 hover:text-indigo-700 text-xs sm:text-[13px] leading-snug text-left cursor-pointer"
                          >
                            {nombreVisible}
                          </button>
                          <select
                            aria-label={`Estado de ${nombreVisible}`}
                            value={estadoActual}
                            disabled={ocupado}
                            onChange={(e) =>
                              cambiarEstadoRapido(op, e.target.value)
                            }
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer focus:outline-none shrink-0 ${estiloEstadoOperario(
                              estadoActual
                            )}`}
                          >
                            {ESTADOS_DISPONIBLES.map((est) => (
                              <option key={est} value={est}>
                                {est}
                              </option>
                            ))}
                            {!ESTADOS_DISPONIBLES.includes(estadoActual) && (
                              <option value={estadoActual}>{estadoActual}</option>
                            )}
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-600">
                          {categoriaVisible && (
                            <span className="px-2.5 py-0.5 rounded-full bg-sky-50/70 border border-sky-200/70 text-sky-800 font-medium">
                              {categoriaVisible}
                            </span>
                          )}
                          {op.telefono && (
                            <span className="inline-flex items-center gap-1 text-stone-600">
                              <Phone className="w-3 h-3 text-indigo-600" />
                              {op.telefono}
                            </span>
                          )}
                        </div>

                        {notasVisibles && (
                          <p className="text-[11px] text-stone-600 bg-[#FAF9F6] border border-stone-200/70 rounded-2xl px-3 py-2 line-clamp-2">
                            {notasVisibles}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => abrirModalNominas(op)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-800 text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          <Euro className="w-3 h-3" />
                          Nóminas ({cantidadNominas})
                        </button>

                        <button
                          type="button"
                          onClick={() => setFichaOperario(op)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-stone-200/80 bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Ficha
                        </button>

                        <button
                          type="button"
                          disabled={ocupado}
                          onClick={() => abrirEditarOperario(op)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-sky-200/80 bg-sky-50/60 hover:bg-sky-100/70 text-sky-800 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Pencil className="w-3 h-3" />
                          Editar
                        </button>

                        <button
                          type="button"
                          disabled={ocupado}
                          onClick={() => eliminarOperario(op)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-rose-200/80 bg-rose-50/70 hover:bg-rose-100/80 text-rose-800 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Trash2 className="w-3 h-3" />
                          Borrar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de nóminas mensuales + subida de PDF */}
      {operarioNominasModal && esGestion && (
        <div className="fixed inset-0 z-50 bg-stone-900/20 flex items-center justify-center p-4">
          <div className="bg-[#F7F5F0] border border-stone-200 rounded-[28px] w-full max-w-xl p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/80">
              <div>
                <span className="text-[11px] text-indigo-700 font-medium block">
                  Nóminas mensuales · Contabiliza en Gastos / Control Financiero
                </span>
                <h3 className="text-base font-bold text-stone-900">
                  {obtenerNombreOperario(operarioNominasModal)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOperarioNominasModal(null)}
                className="p-1.5 rounded-full bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={guardarNominaYContabilizar}
              className="bg-white rounded-[22px] border border-stone-200/80 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Mes (YYYY-MM)
                  </label>
                  <input
                    type="month"
                    required
                    value={periodoNomina}
                    onChange={(e) => setPeriodoNomina(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-[#FAF9F6] text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Líquido (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={importeLiquidoNomina}
                    onChange={(e) => setImporteLiquidoNomina(e.target.value)}
                    placeholder="1650.00"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-[#FAF9F6] text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Fecha pago
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaPagoNomina}
                    onChange={(e) => setFechaPagoNomina(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-[#FAF9F6] text-stone-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Concepto
                  </label>
                  <input
                    type="text"
                    value={conceptoNomina}
                    onChange={(e) => setConceptoNomina(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-[#FAF9F6] text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Bruto (€ opcional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={importeBrutoNomina}
                    onChange={(e) => setImporteBrutoNomina(e.target.value)}
                    placeholder="Opcional"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-[#FAF9F6] text-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  PDF de la nómina (opcional)
                </label>
                <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50/80 cursor-pointer">
                  <span className="inline-flex items-center gap-2 text-stone-700 font-medium truncate">
                    <Upload className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span className="truncate">
                      {archivoPdfNomina
                        ? archivoPdfNomina.name
                        : "Seleccionar archivo PDF de la nómina..."}
                    </span>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white border border-indigo-200 text-[11px] font-medium text-indigo-800 shrink-0">
                    Elegir PDF
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setArchivoPdfNomina(f);
                    }}
                  />
                </label>
                {archivoPdfNomina && (
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-indigo-700">
                    <span>PDF listo para adjuntar: {archivoPdfNomina.name}</span>
                    <button
                      type="button"
                      onClick={() => setArchivoPdfNomina(null)}
                      className="underline font-medium cursor-pointer"
                    >
                      Quitar PDF
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Notas (opcional)
                </label>
                <input
                  type="text"
                  value={observacionesNomina}
                  onChange={(e) => setObservacionesNomina(e.target.value)}
                  placeholder="Pagas, dietas, observaciones..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-[#FAF9F6] text-stone-900"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={guardandoNomina}
                  className="px-4 py-2 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-semibold cursor-pointer disabled:opacity-60"
                >
                  {guardandoNomina
                    ? "Guardando y contabilizando..."
                    : "Guardar nómina y contabilizar"}
                </button>
              </div>
            </form>

            <div className="bg-white rounded-[22px] border border-stone-200/80 p-4 space-y-2.5">
              <h4 className="font-semibold text-stone-900">
                Historial guardado ({nominasDelOperarioModal.length})
              </h4>
              {nominasDelOperarioModal.length === 0 ? (
                <p className="text-stone-500">
                  Sin nóminas guardadas todavía para este operario.
                </p>
              ) : (
                <div className="space-y-2">
                  {nominasDelOperarioModal.map((nom) => (
                    <div
                      key={nom.id}
                      className="rounded-2xl bg-[#FAF9F6] border border-stone-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-stone-900">
                          {nom.periodo} · {formatoEur(nom.importe_liquido)}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {nom.concepto} · Pago: {nom.fecha_pago}
                        </p>
                        {nom.pdf_url && (
                          <a
                            href={nom.pdf_url}
                            target="_blank"
                            rel="noreferrer"
                            download={
                              nom.pdf_nombre || `nomina-${nom.periodo}.pdf`
                            }
                            className="inline-flex items-center gap-1 text-[11px] text-indigo-700 hover:text-indigo-900 font-medium pt-0.5"
                          >
                            <FileText className="w-3 h-3" />
                            <span>{nom.pdf_nombre || "PDF adjunto"}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void borrarNomina(nom)}
                        className="p-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 cursor-pointer"
                        title="Eliminar nómina"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de ficha rápida */}
      {fichaOperario && (
        <div className="fixed inset-0 z-50 bg-stone-900/20 flex items-center justify-center p-4">
          <div className="bg-[#F7F5F0] border border-stone-200 rounded-[28px] w-full max-w-md p-6 sm:p-7 space-y-4 text-xs shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/80">
              <div>
                <span className="text-[11px] text-indigo-700 font-medium block">
                  Ficha del operario
                </span>
                <h3 className="text-base font-bold text-stone-900">
                  {obtenerNombreOperario(fichaOperario) ||
                    `Operario #${fichaOperario.id}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFichaOperario(null)}
                className="p-1.5 rounded-full bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-[22px] border border-stone-200/80 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Estado</span>
                <span
                  className={`px-3 py-0.5 rounded-full text-[11px] font-medium border ${estiloEstadoOperario(
                    fichaOperario.estado
                  )}`}
                >
                  {(fichaOperario.estado || "ACTIVO").toUpperCase()}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-stone-500">Categoría / puesto</span>
                <strong className="text-stone-900 font-medium">
                  {obtenerCategoriaOperario(fichaOperario) || "No especificada"}
                </strong>
              </div>

              {esGestion &&
                (fichaOperario.email || fichaOperario.correo_asignado) && (
                  <div className="flex items-center justify-between">
                    <span className="text-stone-500">Correo acceso</span>
                    <strong className="text-stone-900 font-medium">
                      {fichaOperario.email || fichaOperario.correo_asignado}
                    </strong>
                  </div>
                )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500">Teléfono</span>
                {fichaOperario.telefono ? (
                  <div className="flex items-center gap-1.5">
                    <strong className="text-stone-900 font-medium">
                      {fichaOperario.telefono}
                    </strong>
                    <button
                      type="button"
                      onClick={() =>
                        void copiarTelefono(fichaOperario.telefono!)
                      }
                      className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200 text-stone-600 cursor-pointer"
                      title="Copiar teléfono"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <span className="text-stone-500">Sin teléfono</span>
                )}
              </div>

              {fichaOperario.dni && (
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">DNI / NIE</span>
                  <strong className="text-stone-900 font-medium">
                    {fichaOperario.dni}
                  </strong>
                </div>
              )}

              {obtenerNotasOperario(fichaOperario) && (
                <div className="pt-2 border-t border-stone-100 space-y-1">
                  <span className="text-stone-500 block">Notas internas</span>
                  <p className="text-stone-700 bg-[#FAF9F6] border border-stone-200/70 rounded-2xl p-3">
                    {obtenerNotasOperario(fichaOperario)}
                  </p>
                </div>
              )}
            </div>

            {esGestion && (
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => abrirModalNominas(fichaOperario)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-medium cursor-pointer"
                >
                  <Euro className="w-3.5 h-3.5" />
                  Nóminas
                </button>
                <button
                  type="button"
                  onClick={() => abrirEditarOperario(fichaOperario)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-medium cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar ficha
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de alta / edición */}
      {modalAbierto && esGestion && (
        <div className="fixed inset-0 z-50 bg-stone-900/20 flex items-center justify-center p-4">
          <div className="bg-[#F7F5F0] border border-stone-200 rounded-[28px] w-full max-w-md p-6 sm:p-7 space-y-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/80">
              <h3 className="text-base font-bold text-stone-900">
                {editandoId ? "Editar operario" : "Nuevo operario"}
              </h3>
              <button
                type="button"
                onClick={cerrarModal}
                className="p-1.5 rounded-full bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={guardarOperario} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Nombre
                  </label>
                  <input
                    type="text"
                    required
                    value={nombreForm}
                    onChange={(e) => setNombreForm(e.target.value)}
                    placeholder="Ej. Joan"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Apellidos
                  </label>
                  <input
                    type="text"
                    value={apellidosForm}
                    onChange={(e) => setApellidosForm(e.target.value)}
                    placeholder="Ej. D. Orell Moreno"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Categoría / puesto
                  </label>
                  <input
                    type="text"
                    value={categoriaForm}
                    onChange={(e) => setCategoriaForm(e.target.value)}
                    placeholder="Ej. Chófer, Maquinista..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Email de acceso (móvil)
                  </label>
                  <input
                    type="email"
                    value={emailForm}
                    onChange={(e) => setEmailForm(e.target.value)}
                    placeholder="operario@empresa.local"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Correo asignado (opcional)
                  </label>
                  <input
                    type="email"
                    value={correoAsignadoForm}
                    onChange={(e) => setCorreoAsignadoForm(e.target.value)}
                    placeholder="opcional@empresa.local"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={telefonoForm}
                    onChange={(e) => setTelefonoForm(e.target.value)}
                    placeholder="Ej. 600123456"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    DNI / NIE (opcional)
                  </label>
                  <input
                    type="text"
                    value={dniForm}
                    onChange={(e) => setDniForm(e.target.value)}
                    placeholder="Ej. 12345678A"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Estado
                  </label>
                  <select
                    value={estadoForm}
                    onChange={(e) => setEstadoForm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  >
                    {ESTADOS_DISPONIBLES.map((est) => (
                      <option key={est} value={est}>
                        {est}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Observaciones / notas internas (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notasForm}
                  onChange={(e) => setNotasForm(e.target.value)}
                  placeholder="Carnets, habilitaciones, obra asignada o recordatorios..."
                  className="w-full px-3.5 py-2 rounded-2xl border border-stone-200 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={guardando}
                  className="px-4 py-2 rounded-full bg-white border border-stone-200 text-stone-700 font-medium hover:bg-stone-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-semibold cursor-pointer disabled:opacity-60"
                >
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ModuloShell>
  );
}