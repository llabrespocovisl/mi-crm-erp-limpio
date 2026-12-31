"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabaseClient";
import { Lock, Mail, ArrowRight } from "lucide-react";

const NOMBRE_EMPRESA = "Llabrés Pocoví";

function normalizarRolLocal(rol: string | null | undefined): string {
  return String(rol ?? "").trim().toLowerCase();
}

export default function PaginaInicioSesion() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [comprobandoSesion, setComprobandoSesion] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function redirigirSegunRol(userId: string) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("rol")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Error consultando rol de perfil:", error.message);
    }

    const rol = normalizarRolLocal(profile?.rol);

    if (rol === "operario") {
      router.replace("/portal-empleado");
    } else {
      router.replace("/resumen");
    }
    router.refresh();
  }

  useEffect(() => {
    let activo = true;

    async function verificarSesion() {
      try {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;

        if (!activo) return;

        if (user) {
          setComprobandoSesion(true);
          await redirigirSegunRol(user.id);
        } else {
          setComprobandoSesion(false);
        }
      } catch {
        if (activo) {
          setComprobandoSesion(false);
        }
      }
    }

    void verificarSesion();

    return () => {
      activo = false;
    };
  }, [router]);

  async function manejarLogin(e: React.FormEvent) {
    e.preventDefault();
    if (cargando) return;

    setCargando(true);
    setErrorMsg(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error || !data.user) {
        setErrorMsg("Credenciales incorrectas o usuario no autorizado.");
        setCargando(false);
        return;
      }

      await redirigirSegunRol(data.user.id);
    } catch {
      setErrorMsg("No se pudo iniciar sesión. Inténtalo de nuevo.");
      setCargando(false);
    }
  }

  if (comprobandoSesion) {
    return <div className="min-h-screen bg-slate-50" />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md bg-white border border-slate-200/90 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-8 space-y-6">
        <div className="flex flex-col items-center space-y-2.5 text-center">
          <img
            src="/LOGO.png"
            alt={NOMBRE_EMPRESA}
            className="w-12 h-12 rounded-lg object-contain bg-slate-50 border border-slate-200/80 p-1.5"
          />
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {NOMBRE_EMPRESA}
          </h1>
          <p className="text-xs text-slate-500">
            Gestión Integral Empresarial · Acceso al sistema
          </p>
        </div>

        <form onSubmit={manejarLogin} className="space-y-4" autoComplete="off">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Introduce tu correo electrónico"
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Introduce tu contraseña"
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50/80 border border-rose-200/80 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white text-xs font-medium transition cursor-pointer"
          >
            <span>{cargando ? "Entrando..." : "Iniciar sesión"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}