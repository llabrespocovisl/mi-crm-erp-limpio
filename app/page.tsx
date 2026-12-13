"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Lock, Mail, ArrowRight } from "lucide-react";

const NOMBRE_EMPRESA = "Llabrés Pocoví";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function PaginaInicioSesion() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [comprobandoSesion, setComprobandoSesion] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function redirigirSegunRol(userId: string) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("rol")
      .eq("id", userId)
      .single();

    if (profile?.rol === "operario") {
      router.replace("/portal-empleado");
    } else {
      router.replace("/resumen");
    }
    router.refresh();
  }

  useEffect(() => {
    let activo = true;

    async function verificarSesion() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;

      if (user && activo) {
        setComprobandoSesion(true);
        await redirigirSegunRol(user.id);
      } else if (activo) {
        setComprobandoSesion(false);
      }
    }

    verificarSesion();

    return () => {
      activo = false;
    };
  }, [router]);

  async function manejarLogin(e: React.FormEvent) {
    e.preventDefault();
    if (cargando) return;

    setCargando(true);
    setErrorMsg(null);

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
  }

  if (comprobandoSesion) {
    return <div className="min-h-screen bg-[#F8F7F4]" />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] px-4">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl shadow-xl p-8 space-y-6">
        <div className="flex flex-col items-center space-y-2 text-center">
          <img
            src="/LOGO.png"
            alt={NOMBRE_EMPRESA}
            className="w-12 h-12 rounded-xl object-contain bg-[#FCF9EE] border border-stone-200 p-1"
          />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {NOMBRE_EMPRESA}
          </h1>
          <p className="text-sm text-slate-500">
            Gestión Integral Empresarial · Acceso al sistema
          </p>
        </div>

        <form onSubmit={manejarLogin} className="space-y-4" autoComplete="off">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">
              Correo electrónico o usuario
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                autoComplete="off"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Introduce tu correo electrónico"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Introduce tu contraseña"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-600">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium transition cursor-pointer"
          >
            <span>{cargando ? "Entrando..." : "Iniciar sesión"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
