"use client";

import React, { useEffect, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Settings, Save, CheckCircle2, AlertCircle } from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface AjustesEmpresa {
  id?: string;
  razon_social: string;
  nif: string;
  direccion: string;
  telefono: string;
  email: string;
}

const INPUT_REDONDEADO =
  "w-full text-[13.5px] font-normal px-5 py-3.5 rounded-full bg-slate-50 hover:bg-white focus:bg-white text-slate-800 placeholder:text-slate-400 shadow-[inset_0_2px_5px_rgba(15,23,42,0.06),0_12px_24px_-12px_rgba(79,70,229,0.24)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all";

export default function AjustesPage() {
  const [registroId, setRegistroId] = useState<string | null>(null);
  const [razonSocial, setRazonSocial] = useState("");
  const [nif, setNif] = useState("");
  const [direccion, setDireccion] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [flotandoCabecera, setFlotandoCabecera] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargarAjustes() {
      setCargando(true);
      setMensajeEstado(null);

      const { data, error } = await supabase
        .from("ajustes_empresa")
        .select("*")
        .limit(1);

      if (!activo) return;

      if (error) {
        setMensajeEstado({
          tipo: "error",
          texto: `No se pudo cargar la configuración desde Supabase: ${error.message}`,
        });
        setCargando(false);
        return;
      }

      const fila = (data?.[0] ?? null) as AjustesEmpresa | null;
      if (fila) {
        setRegistroId(fila.id ?? null);
        setRazonSocial(fila.razon_social ?? "");
        setNif(fila.nif ?? "");
        setDireccion(fila.direccion ?? "");
        setTelefono(fila.telefono ?? "");
        setEmail(fila.email ?? "");
      }

      setCargando(false);
    }

    cargarAjustes();

    return () => {
      activo = false;
    };
  }, []);

  async function guardarCambios(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setMensajeEstado(null);

    const payload: AjustesEmpresa = {
      razon_social: razonSocial.trim(),
      nif: nif.trim(),
      direccion: direccion.trim(),
      telefono: telefono.trim(),
      email: email.trim(),
    };

    if (registroId) {
      const { error } = await supabase
        .from("ajustes_empresa")
        .update(payload)
        .eq("id", registroId);

      if (error) {
        setMensajeEstado({
          tipo: "error",
          texto: `Error al guardar los cambios: ${error.message}`,
        });
      } else {
        setMensajeEstado({
          tipo: "exito",
          texto: "Configuración guardada correctamente en Supabase.",
        });
      }
    } else {
      const { data, error } = await supabase
        .from("ajustes_empresa")
        .insert(payload)
        .select("id")
        .single();

      if (error) {
        setMensajeEstado({
          tipo: "error",
          texto: `Error al crear la configuración: ${error.message}`,
        });
      } else {
        if (data?.id) setRegistroId(String(data.id));
        setMensajeEstado({
          tipo: "exito",
          texto: "Configuración creada y guardada correctamente en Supabase.",
        });
      }
    }

    setGuardando(false);
  }

  return (
    <ModuloShell
      titulo="Configuración de empresa"
      descripcion="Datos fiscales, contacto y parámetros generales de la organización."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal max-w-5xl space-y-5 overflow-x-hidden`}
      >
        <div
          onMouseEnter={() => setFlotandoCabecera(true)}
          onMouseLeave={() => setFlotandoCabecera(false)}
          style={{
            boxShadow: flotandoCabecera
              ? "0 34px 64px -10px rgba(79, 70, 229, 0.36), 0 18px 32px -6px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)"
              : "0 24px 48px -12px rgba(79, 70, 229, 0.24), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
          }}
          className={`bg-gradient-to-br from-indigo-50/90 via-white to-sky-50/80 rounded-[36px] p-5 sm:p-6 flex items-center gap-4 transition-all duration-200 ${
            flotandoCabecera
              ? "-translate-y-1 scale-[1.008]"
              : "translate-y-0 scale-100"
          }`}
        >
          <span
            style={{
              boxShadow:
                "0 10px 20px -6px rgba(79, 70, 229, 0.32), inset 0 1px 0 rgba(255,255,255,0.9)",
            }}
            className={`w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 transition-transform duration-200 ${
              flotandoCabecera ? "scale-110" : "scale-100"
            }`}
          >
            <Settings className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-medium text-slate-800 tracking-[-0.01em]">
              Datos fiscales y generales
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Información corporativa sincronizada con la base de datos.
            </p>
          </div>
        </div>

        <form
          onSubmit={guardarCambios}
          style={{
            boxShadow:
              "0 26px 54px -14px rgba(2, 132, 199, 0.22), 0 12px 24px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
          }}
          className="bg-gradient-to-br from-white via-white to-indigo-50/50 rounded-[36px] p-6 sm:p-8 space-y-5"
        >
          {cargando ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Cargando configuración...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-indigo-700 mb-1.5 pl-3">
                    Razón social
                  </label>
                  <input
                    type="text"
                    value={razonSocial}
                    onChange={(e) => setRazonSocial(e.target.value)}
                    placeholder="Introduce la razón social"
                    className={INPUT_REDONDEADO}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-rose-700 mb-1.5 pl-3">
                    NIF / CIF
                  </label>
                  <input
                    type="text"
                    value={nif}
                    onChange={(e) => setNif(e.target.value)}
                    placeholder="Introduce el NIF o CIF"
                    className={INPUT_REDONDEADO}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-emerald-700 mb-1.5 pl-3">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="Introduce el teléfono de contacto"
                    className={INPUT_REDONDEADO}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-sky-700 mb-1.5 pl-3">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Introduce el correo corporativo"
                    className={INPUT_REDONDEADO}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5 pl-3">
                  Dirección fiscal
                </label>
                <input
                  type="text"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Introduce la dirección fiscal"
                  className={INPUT_REDONDEADO}
                />
              </div>

              {mensajeEstado && (
                <div
                  style={{
                    boxShadow:
                      mensajeEstado.tipo === "exito"
                        ? "0 14px 28px -10px rgba(5, 150, 105, 0.26)"
                        : "0 14px 28px -10px rgba(225, 29, 72, 0.26)",
                  }}
                  className={`flex items-center gap-2.5 px-5 py-3.5 rounded-full text-xs font-medium ${
                    mensajeEstado.tipo === "exito"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-rose-50 text-rose-800"
                  }`}
                >
                  {mensajeEstado.tipo === "exito" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{mensajeEstado.texto}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={guardando}
                  style={{
                    boxShadow:
                      "0 12px 26px -8px rgba(79, 70, 229, 0.38), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 text-indigo-700 px-6 py-3 rounded-full text-xs font-medium transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{guardando ? "Guardando..." : "Guardar cambios"}</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </ModuloShell>
  );
}