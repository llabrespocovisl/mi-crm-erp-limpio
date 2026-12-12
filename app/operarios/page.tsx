"use client";

import React, { useEffect, useMemo, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  Users,
  Plus,
  Search,
  Phone,
  Pencil,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Operario {
  id: string;
  nombre?: string | null;
  nombre_completo?: string | null;
  apellidos?: string | null;
  categoria?: string | null;
  puesto?: string | null;
  telefono?: string | null;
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
  return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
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

export default function OperariosPage() {
  const [operarios, setOperarios] = useState<Operario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nombreForm, setNombreForm] = useState("");
  const [apellidosForm, setApellidosForm] = useState("");
  const [categoriaForm, setCategoriaForm] = useState("");
  const [telefonoForm, setTelefonoForm] = useState("");
  const [estadoForm, setEstadoForm] = useState("ACTIVO");

  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  async function cargarOperarios(mostrarCargando = true) {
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
  }

  useEffect(() => {
    let activo = true;

    (async () => {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase.from("operarios").select("*");
      if (!activo) return;

      if (error) {
        setErrorCarga(error.message);
        setOperarios([]);
      } else {
        const lista = ((data ?? []) as Operario[]).sort((a, b) =>
          obtenerNombreOperario(a).localeCompare(
            obtenerNombreOperario(b),
            "es",
            { sensitivity: "base" }
          )
        );
        setOperarios(lista);
      }

      setCargando(false);
    })();

    return () => {
      activo = false;
    };
  }, []);

  function construirPayload(
    datos: {
      nombre: string;
      apellidos: string;
      categoria: string;
      telefono: string;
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
    setEstadoForm("ACTIVO");
    setAviso(null);
    setModalAbierto(true);
  }

  function abrirEditarOperario(op: Operario) {
    setEditandoId(op.id);
    setNombreForm((op.nombre || op.nombre_completo || "").trim());
    setApellidosForm((op.apellidos || "").trim());
    setCategoriaForm(obtenerCategoriaOperario(op));
    setTelefonoForm((op.telefono || "").trim());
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
      setAviso({
        tipo: "exito",
        texto: `Estado de ${
          obtenerNombreOperario(op) || "operario"
        } actualizado a ${nuevoEstado}.`,
      });
    }

    setCambiandoEstadoId(null);
  }

  const totalActivos = useMemo(
    () =>
      operarios.filter((op) => {
        const st = (op.estado || "").toLowerCase();
        return (
          st.includes("activo") ||
          st.includes("alta") ||
          st.includes("disponible")
        );
      }).length,
    [operarios]
  );

  const operariosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return operarios;

    return operarios.filter((op) => {
      const nombre = obtenerNombreOperario(op).toLowerCase();
      const categoria = obtenerCategoriaOperario(op).toLowerCase();
      const telefono = (op.telefono || "").toLowerCase();
      const estado = (op.estado || "").toLowerCase();

      return (
        nombre.includes(texto) ||
        categoria.includes(texto) ||
        telefono.includes(texto) ||
        estado.includes(texto)
      );
    });
  }, [operarios, busqueda]);

  return (
    <ModuloShell
      titulo="Operarios y personal"
      descripcion="Fichas de chóferes, maquinistas, categorías profesionales, contacto y estado."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#6E6242]">
              <Users className="w-4 h-4 text-[#8C6D1F]" />
              <span>Directorio de operarios y personal registrado</span>
              <span className="px-2 py-0.5 rounded-full bg-[#FCF8E8] border border-[#F1DC93] text-[#4A3B12] font-medium">
                {totalActivos} activos / {operarios.length} total
              </span>
            </div>

            <button
              type="button"
              onClick={abrirNuevoOperario}
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo operario
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nombre, categoría, teléfono o estado..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>
        </div>

        {aviso && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-medium border ${
              aviso.tipo === "exito"
                ? "bg-emerald-50/90 text-emerald-800 border-emerald-200/80"
                : "bg-rose-50/90 text-rose-800 border-rose-200/80"
            }`}
          >
            {aviso.tipo === "exito" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{aviso.texto}</span>
          </div>
        )}

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando operarios desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar los operarios: {errorCarga}
            </div>
          ) : operariosFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay operarios que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Añade un operario o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {operariosFiltrados.map((op) => {
                const nombreVisible =
                  obtenerNombreOperario(op) || `Operario #${op.id}`;
                const categoriaVisible = obtenerCategoriaOperario(op) || null;
                const estadoActual = (op.estado || "ACTIVO").toUpperCase();

                return (
                  <div
                    key={op.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-[#292524] text-sm">
                        {nombreVisible}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {categoriaVisible && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FCF8E8] border border-[#F1DC93] text-[#4A3B12] font-medium">
                            {categoriaVisible}
                          </span>
                        )}
                        {op.telefono && (
                          <span className="inline-flex items-center gap-1 text-[#786E54]">
                            <Phone className="w-3 h-3 text-[#8C6D1F]" />
                            {op.telefono}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <select
                        aria-label={`Estado de ${nombreVisible}`}
                        value={estadoActual}
                        disabled={cambiandoEstadoId === op.id}
                        onChange={(e) =>
                          cambiarEstadoRapido(op, e.target.value)
                        }
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer focus:outline-none ${estiloEstadoOperario(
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
                        onClick={() => abrirEditarOperario(op)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] hover:bg-[#FCF8E8] text-[#3F3A2C] font-medium transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-[#8C6D1F]" />
                        Editar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8E4DA] rounded-2xl w-full max-w-md p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#292524]">
                {editandoId ? "Editar operario" : "Nuevo operario"}
              </h3>
              <button
                type="button"
                onClick={cerrarModal}
                className="p-1.5 rounded-lg text-[#786E54] hover:bg-[#FCF8E8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={guardarOperario} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#3F3A2C] mb-1">
                    Nombre
                  </label>
                  <input
                    type="text"
                    required
                    value={nombreForm}
                    onChange={(e) => setNombreForm(e.target.value)}
                    placeholder="Ej. Joan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] focus:outline-none focus:ring-2 focus:ring-[#F2D26B]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#3F3A2C] mb-1">
                    Apellidos
                  </label>
                  <input
                    type="text"
                    value={apellidosForm}
                    onChange={(e) => setApellidosForm(e.target.value)}
                    placeholder="Ej. D. Orell Moreno"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] focus:outline-none focus:ring-2 focus:ring-[#F2D26B]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">
                  Categoría / puesto
                </label>
                <input
                  type="text"
                  value={categoriaForm}
                  onChange={(e) => setCategoriaForm(e.target.value)}
                  placeholder="Ej. Chófer, Maquinista..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] focus:outline-none focus:ring-2 focus:ring-[#F2D26B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#3F3A2C] mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={telefonoForm}
                    onChange={(e) => setTelefonoForm(e.target.value)}
                    placeholder="Ej. 600123456"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] focus:outline-none focus:ring-2 focus:ring-[#F2D26B]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#3F3A2C] mb-1">
                    Estado
                  </label>
                  <select
                    value={estadoForm}
                    onChange={(e) => setEstadoForm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] focus:outline-none focus:ring-2 focus:ring-[#F2D26B]"
                  >
                    {ESTADOS_DISPONIBLES.map((est) => (
                      <option key={est} value={est}>
                        {est}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={guardando}
                  className="px-4 py-2 rounded-xl border border-[#E8E4DA] text-[#6E6242] font-medium hover:bg-[#FFFDF7] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-4 py-2 rounded-xl bg-[#F5E7B2] hover:bg-[#EFE09E] border border-[#DEC97B] text-[#292524] font-semibold cursor-pointer disabled:opacity-60"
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