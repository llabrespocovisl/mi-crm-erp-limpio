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
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

interface Operario {
  id: string;
  nombre?: string | null;
  nombre_completo?: string | null;
  apellidos?: string | null;
  categoria?: string | null;
  puesto?: string | null;
  telefono?: string | null;
  dni?: string | null;
  notas?: string | null;
  estado?: string | null;
}

const ESTADOS_DISPONIBLES = ["ACTIVO", "VACACIONES", "BAJA"];

function estiloEstadoOperario(estado: string | null | undefined) {
  const texto = (estado || "").toLowerCase();
  if (
    texto.includes("activo") ||
    texto.includes("alta") ||
    texto.includes("disponible")
  ) {
    return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
  }
  if (texto.includes("vacaciones") || texto.includes("permiso")) {
    return "bg-sky-50/90 text-sky-800 border-sky-200/80";
  }
  if (texto.includes("baja") || texto.includes("inactivo")) {
    return "bg-rose-50/90 text-rose-800 border-rose-200/80";
  }
  return "bg-[#FAF9F6] text-stone-700 border-stone-200/80";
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
  const [operarios, setOperarios] = useState<Operario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("TODOS");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("TODAS");
  const [vista, setVista] = useState<"lista" | "tarjetas">("lista");

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [fichaOperario, setFichaOperario] = useState<Operario | null>(null);

  const [nombreForm, setNombreForm] = useState("");
  const [apellidosForm, setApellidosForm] = useState("");
  const [categoriaForm, setCategoriaForm] = useState("");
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

  const cargarOperarios = useCallback(async (mostrarCargando = true) => {
    if (!supabase) {
      setErrorCarga("No se ha configurado la conexión con Supabase.");
      setCargando(false);
      return;
    }

    if (mostrarCargando) setCargando(true);
    setErrorCarga(null);

    const { data, error } = await supabase.from("operarios").select("*");

    if (error) {
      setErrorCarga(error.message);
      setOperarios([]);
    } else {
      const lista = ((data ?? []) as Operario[]).sort((a, b) =>
        obtenerNombreOperario(a).localeCompare(obtenerNombreOperario(b), "es", {
          sensitivity: "base",
        })
      );
      setOperarios(lista);
    }

    if (mostrarCargando) setCargando(false);
  }, []);

  useEffect(() => {
    void cargarOperarios(true);
  }, [cargarOperarios]);

  function construirPayload(
    datos: {
      nombre: string;
      apellidos: string;
      categoria: string;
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
    if (!muestra || "telefono" in muestra) {
      payload.telefono = datos.telefono || null;
    }
    if (muestra && "dni" in muestra) {
      payload.dni = datos.dni || null;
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
    setEditandoId(null);
    setNombreForm("");
    setApellidosForm("");
    setCategoriaForm("");
    setTelefonoForm("");
    setDniForm("");
    setNotasForm("");
    setEstadoForm("ACTIVO");
    setAviso(null);
    setModalAbierto(true);
  }

  function abrirEditarOperario(op: Operario) {
    setFichaOperario(null);
    setEditandoId(op.id);
    setNombreForm((op.nombre || op.nombre_completo || "").trim());
    setApellidosForm((op.apellidos || "").trim());
    setCategoriaForm(obtenerCategoriaOperario(op));
    setTelefonoForm((op.telefono || "").trim());
    setDniForm((op.dni || "").trim());
    setNotasForm((op.notas || "").trim());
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
    if (!supabase) return;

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

    await cargarOperarios(false);
    setGuardando(false);
    setModalAbierto(false);
    setEditandoId(null);
  }

  async function cambiarEstadoRapido(op: Operario, nuevoEstado: string) {
    if (!supabase) return;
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
        setFichaOperario((prev) => (prev ? { ...prev, estado: nuevoEstado } : null));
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
    if (!supabase) return;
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
      const notas = (op.notas || "").toLowerCase();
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

  function descargarListadoCsv() {
    const hoy = new Date().toISOString().slice(0, 10);
    exportarCsvOperarios(`operarios-${hoy}.csv`, [
      ["Nombre", "Categoría", "Teléfono", "DNI", "Estado", "Notas"],
      ...operariosFiltrados.map((op) => [
        obtenerNombreOperario(op),
        obtenerCategoriaOperario(op),
        op.telefono || "",
        op.dni || "",
        (op.estado || "ACTIVO").toUpperCase(),
        op.notas || "",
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
      titulo="Operarios y personal"
      descripcion="Fichas de chóferes, maquinistas, categorías profesionales, contacto y estado."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 tabular-nums text-stone-800`}
      >
        {/* KPIs rápidos interactivos estilo One UI */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          <button
            type="button"
            onClick={() => setFiltroEstado("TODOS")}
            className={`text-left rounded-[26px] border px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
              filtroEstado === "TODOS"
                ? "bg-white border-indigo-300"
                : "bg-white/95 border-stone-200/75 hover:bg-[#FAF9F6]"
            }`}
          >
            <div>
              <span className="text-[11px] text-stone-400 font-medium block">
                Plantilla total
              </span>
              <strong className="text-lg font-semibold text-stone-900 mt-1 block">
                {resumenEstados.total}
              </strong>
            </div>
            <span className="p-2.5 rounded-2xl bg-[#FAF9F6] text-indigo-600">
              <Users className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFiltroEstado("ACTIVO")}
            className={`text-left rounded-[26px] border px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
              filtroEstado === "ACTIVO"
                ? "bg-emerald-50/70 border-emerald-300"
                : "bg-white/95 border-stone-200/75 hover:bg-[#FAF9F6]"
            }`}
          >
            <div>
              <span className="text-[11px] text-emerald-700/80 font-medium block">
                Activos
              </span>
              <strong className="text-lg font-semibold text-emerald-700 mt-1 block">
                {resumenEstados.activos}
              </strong>
            </div>
            <span className="p-2.5 rounded-2xl bg-emerald-50/90 text-emerald-600">
              <UserCheck className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFiltroEstado("VACACIONES")}
            className={`text-left rounded-[26px] border px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
              filtroEstado === "VACACIONES"
                ? "bg-sky-50/70 border-sky-300"
                : "bg-white/95 border-stone-200/75 hover:bg-[#FAF9F6]"
            }`}
          >
            <div>
              <span className="text-[11px] text-sky-700/80 font-medium block">
                Vacaciones
              </span>
              <strong className="text-lg font-semibold text-sky-700 mt-1 block">
                {resumenEstados.vacaciones}
              </strong>
            </div>
            <span className="p-2.5 rounded-2xl bg-sky-50/90 text-sky-600">
              <Palmtree className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFiltroEstado("BAJA")}
            className={`text-left rounded-[26px] border px-5 py-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
              filtroEstado === "BAJA"
                ? "bg-rose-50/70 border-rose-300"
                : "bg-white/95 border-stone-200/75 hover:bg-[#FAF9F6]"
            }`}
          >
            <div>
              <span className="text-[11px] text-rose-700/80 font-medium block">
                De baja
              </span>
              <strong className="text-lg font-semibold text-rose-700 mt-1 block">
                {resumenEstados.bajas}
              </strong>
            </div>
            <span className="p-2.5 rounded-2xl bg-rose-50/90 text-rose-600">
              <UserX className="w-4 h-4" />
            </span>
          </button>
        </section>

        {/* Barra de controles, búsqueda y filtros */}
        <section className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-stone-600">
              <span className="font-semibold text-stone-900">Directorio</span>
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
                      ? "bg-white text-stone-900 border border-stone-200/70"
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
                      ? "bg-white text-stone-900 border border-stone-200/70"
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
                className="inline-flex items-center justify-center gap-1.5 bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200/80 px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-stone-500" />
                CSV
              </button>

              <button
                type="button"
                onClick={abrirNuevoOperario}
                className="inline-flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer"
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
                className="w-full text-xs pl-9 pr-4 py-2 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
                        ? "bg-stone-900 border-stone-900 text-white"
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
                  className="text-[11px] font-medium px-3.5 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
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

        {aviso && (
          <div
            className={`flex items-center justify-between gap-2 px-5 py-3 rounded-full text-xs font-medium border ${
              aviso.tipo === "exito"
                ? "bg-emerald-50/90 text-emerald-800 border-emerald-200/80"
                : "bg-rose-50/90 text-rose-800 border-rose-200/80"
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
          <div className="bg-white/95 border border-stone-200/75 rounded-[32px] p-10 text-center text-xs text-stone-400">
            Cargando operarios desde Supabase...
          </div>
        ) : errorCarga ? (
          <div className="bg-rose-50/60 border border-rose-200/80 rounded-[32px] p-10 text-center text-xs text-rose-700">
            No se pudieron cargar los operarios: {errorCarga}
          </div>
        ) : operariosFiltrados.length === 0 ? (
          <div className="bg-white/95 border border-stone-200/75 rounded-[32px] p-10 text-center space-y-1.5">
            <p className="text-xs font-semibold text-stone-900">
              No hay operarios que coincidan con los filtros
            </p>
            <p className="text-xs text-stone-400">
              Ajusta la búsqueda, cambia los filtros o añade un operario nuevo.
            </p>
          </div>
        ) : vista === "lista" ? (
          <div className="bg-white/95 border border-stone-200/75 rounded-[32px] overflow-hidden">
            <div className="divide-y divide-stone-100">
              {operariosFiltrados.map((op) => {
                const nombreVisible =
                  obtenerNombreOperario(op) || `Operario #${op.id}`;
                const categoriaVisible = obtenerCategoriaOperario(op) || null;
                const estadoActual = (op.estado || "ACTIVO").toUpperCase();
                const ocupado = cambiandoEstadoId === op.id;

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
                        <span className="px-3 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 text-[11px] font-medium">
                          {categoriaVisible}
                        </span>
                      )}

                      {op.telefono && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                          <Phone className="w-3 h-3 text-indigo-600" />
                          {op.telefono}
                        </span>
                      )}

                      {op.notas && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-800 bg-amber-50/80 border border-amber-200/70 px-2.5 py-0.5 rounded-full truncate max-w-[220px]">
                          <FileText className="w-3 h-3 shrink-0" />
                          <span className="truncate">{op.notas}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1.5 shrink-0">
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
                        onClick={() => setFichaOperario(op)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-stone-200/80 bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        Ficha
                      </button>

                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => abrirEditarOperario(op)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-stone-200/80 bg-white hover:bg-stone-100 text-stone-700 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Pencil className="w-3 h-3 text-indigo-600" />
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
              const categoriaVisible = obtenerCategoriaOperario(op) || null;
              const estadoActual = (op.estado || "ACTIVO").toUpperCase();
              const ocupado = cambiandoEstadoId === op.id;

              return (
                <div
                  key={op.id}
                  className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 flex flex-col justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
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
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 font-medium">
                          {categoriaVisible}
                        </span>
                      )}
                      {op.telefono && (
                        <span className="inline-flex items-center gap-1 text-stone-500">
                          <Phone className="w-3 h-3 text-indigo-600" />
                          {op.telefono}
                        </span>
                      )}
                    </div>

                    {op.notas && (
                      <p className="text-[11px] text-stone-500 bg-[#FAF9F6] border border-stone-200/60 rounded-2xl px-3 py-2 line-clamp-2">
                        {op.notas}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-1.5">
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
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-stone-200/80 bg-white hover:bg-stone-100 text-stone-700 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Pencil className="w-3 h-3 text-indigo-600" />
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
      </div>

      {/* Modal de ficha rápida */}
      {fichaOperario && (
        <div className="fixed inset-0 z-50 bg-stone-900/25 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] w-full max-w-md p-6 sm:p-7 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
              <div>
                <span className="text-[11px] text-indigo-600 font-medium block">
                  Ficha del operario
                </span>
                <h3 className="text-base font-semibold text-stone-900">
                  {obtenerNombreOperario(fichaOperario) ||
                    `Operario #${fichaOperario.id}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFichaOperario(null)}
                className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-[26px] border border-stone-200/75 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-stone-400">Estado</span>
                <span
                  className={`px-3 py-0.5 rounded-full text-[11px] font-medium border ${estiloEstadoOperario(
                    fichaOperario.estado
                  )}`}
                >
                  {(fichaOperario.estado || "ACTIVO").toUpperCase()}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-stone-400">Categoría / puesto</span>
                <strong className="text-stone-900 font-medium">
                  {obtenerCategoriaOperario(fichaOperario) || "No especificada"}
                </strong>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-400">Teléfono</span>
                {fichaOperario.telefono ? (
                  <div className="flex items-center gap-1.5">
                    <strong className="text-stone-900 font-medium">
                      {fichaOperario.telefono}
                    </strong>
                    <button
                      type="button"
                      onClick={() => void copiarTelefono(fichaOperario.telefono!)}
                      className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-stone-600 cursor-pointer"
                      title="Copiar teléfono"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <span className="text-stone-400">Sin teléfono</span>
                )}
              </div>

              {fichaOperario.dni && (
                <div className="flex items-center justify-between">
                  <span className="text-stone-400">DNI / NIE</span>
                  <strong className="text-stone-900 font-medium">
                    {fichaOperario.dni}
                  </strong>
                </div>
              )}

              {fichaOperario.notas && (
                <div className="pt-2 border-t border-stone-100 space-y-1">
                  <span className="text-stone-400 block">Notas internas</span>
                  <p className="text-stone-700 bg-[#FAF9F6] rounded-2xl p-3">
                    {fichaOperario.notas}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => abrirEditarOperario(fichaOperario)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de alta / edición */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-stone-900/25 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] w-full max-w-md p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
              <h3 className="text-base font-semibold text-stone-900">
                {editandoId ? "Editar operario" : "Nuevo operario"}
              </h3>
              <button
                type="button"
                onClick={cerrarModal}
                className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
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
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    DNI / NIE (opcional)
                  </label>
                  <input
                    type="text"
                    value={dniForm}
                    onChange={(e) => setDniForm(e.target.value)}
                    placeholder="Ej. 12345678A"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={telefonoForm}
                    onChange={(e) => setTelefonoForm(e.target.value)}
                    placeholder="Ej. 600123456"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Estado
                  </label>
                  <select
                    value={estadoForm}
                    onChange={(e) => setEstadoForm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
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
                  Notas internas (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notasForm}
                  onChange={(e) => setNotasForm(e.target.value)}
                  placeholder="Carnets, habilitaciones, obra asignada o recordatorios..."
                  className="w-full px-3.5 py-2 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={guardando}
                  className="px-4 py-2 rounded-full bg-white border border-stone-200/80 text-stone-600 font-medium hover:bg-stone-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer disabled:opacity-60"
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