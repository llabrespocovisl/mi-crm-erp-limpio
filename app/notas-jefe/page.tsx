"use client";

import React, { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import ModuloShell from "../components/ModuloShell";
import {
  NotebookPen,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
} from "lucide-react";

interface NotaPersonal {
  id: string;
  titulo: string;
  contenido: string;
  fecha: string;
  completada: boolean;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export default function PaginaNotasJefe() {
  const [claveStorage, setClaveStorage] = useState("nexus_notas_jefe_general");
  const [notas, setNotas] = useState<NotaPersonal[]>([]);
  const [tituloNota, setTituloNota] = useState("");
  const [contenidoNota, setContenidoNota] = useState("");
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    let activo = true;

    async function iniciarNotas() {
      let clave = "nexus_notas_jefe_general";

      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const userId = data.session?.user?.id;
        if (userId) {
          clave = `nexus_notas_jefe_${userId}`;
        }
      }

      if (!activo) return;
      setClaveStorage(clave);

      try {
        const guardadas = window.localStorage.getItem(clave);
        if (guardadas) {
          const parsed = JSON.parse(guardadas);
          if (Array.isArray(parsed)) {
            setNotas(parsed);
          }
        }
      } catch {
        // Ignorar errores de lectura de almacenamiento local
      }

      if (activo) {
        setCargado(true);
      }
    }

    iniciarNotas();

    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    if (!cargado) return;
    try {
      window.localStorage.setItem(claveStorage, JSON.stringify(notas));
    } catch {
      // Ignorar errores de escritura en almacenamiento local
    }
  }, [notas, claveStorage, cargado]);

  function agregarNota(e: React.FormEvent) {
    e.preventDefault();
    const tituloLimpio = tituloNota.trim();
    const contenidoLimpio = contenidoNota.trim();

    if (!tituloLimpio && !contenidoLimpio) return;

    const nuevaNota: NotaPersonal = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      titulo: tituloLimpio || "Anotación rápida",
      contenido: contenidoLimpio,
      fecha: new Date().toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
      completada: false,
    };

    setNotas((prev) => [nuevaNota, ...prev]);
    setTituloNota("");
    setContenidoNota("");
  }

  function alternarCompletada(id: string) {
    setNotas((prev) =>
      prev.map((nota) =>
        nota.id === id ? { ...nota, completada: !nota.completada } : nota
      )
    );
  }

  function eliminarNota(id: string) {
    setNotas((prev) => prev.filter((nota) => nota.id !== id));
  }

  return (
    <ModuloShell
      titulo="Notas personales del Jefe"
      descripcion="Espacio privado para anotaciones rápidas, recordatorios de obra o revisiones pendientes."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={agregarNota}
          className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(39,39,42,0.06)] space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#FCF9EE] border border-[#E5D6A3] text-[#6E5B23]">
              <NotebookPen className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-semibold text-[#27272A]">
              Nueva anotación
            </h2>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#5A5A62]">
              Título o asunto
            </label>
            <input
              type="text"
              value={tituloNota}
              onChange={(e) => setTituloNota(e.target.value)}
              placeholder="Ej. Revisar presupuesto obra norte"
              className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-[#FCFBF8] text-xs text-[#27272A] focus:outline-none focus:border-amber-200"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#5A5A62]">
              Nota
            </label>
            <textarea
              rows={4}
              value={contenidoNota}
              onChange={(e) => setContenidoNota(e.target.value)}
              placeholder="Escribe aquí tus recordatorios o apuntes personales..."
              className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-[#FCFBF8] text-xs text-[#27272A] focus:outline-none focus:border-amber-200"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F7F1DC] hover:bg-[#EFE5C2] text-[#27272A] border border-[#E5D6A3] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Guardar nota</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {notas.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-1">
              <p className="text-sm font-semibold text-[#27272A]">
                Aún no tienes anotaciones guardadas
              </p>
              <p className="text-xs text-[#686870]">
                Añade una nota en el formulario para tener tus recordatorios a mano.
              </p>
            </div>
          ) : (
            notas.map((nota) => (
              <div
                key={nota.id}
                className="bg-white border border-stone-200 rounded-2xl p-4 shadow-[0_2px_10px_-4px_rgba(39,39,42,0.06)] flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => alternarCompletada(nota.id)}
                    className="mt-0.5 text-[#7D6A2A] hover:text-[#27272A] cursor-pointer shrink-0"
                    aria-label="Marcar nota"
                  >
                    {nota.completada ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3
                        className={`text-xs font-semibold ${
                          nota.completada
                            ? "line-through text-[#8A8A93]"
                            : "text-[#27272A]"
                        }`}
                      >
                        {nota.titulo}
                      </h3>
                      <span className="text-[11px] text-[#8A8A93]">
                        {nota.fecha}
                      </span>
                    </div>
                    {nota.contenido && (
                      <p
                        className={`text-xs leading-relaxed whitespace-pre-line ${
                          nota.completada ? "text-[#8A8A93]" : "text-[#5A5A62]"
                        }`}
                      >
                        {nota.contenido}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => eliminarNota(nota.id)}
                  className="p-1.5 rounded-lg text-[#8A8A93] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                  aria-label="Eliminar nota"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </ModuloShell>
  );
}
