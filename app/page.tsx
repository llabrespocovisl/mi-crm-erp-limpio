"use client";

import React, { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import {
  LayoutDashboard,
  Users,
  FileText,
  Receipt,
  Package,
  Truck,
  ShieldCheck,
  BarChart3,
  Lock,
  LogOut,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";

type Rol = "admin" | "jefe" | "operario";

interface ModuloConfig {
  id: string;
  nombre: string;
  icono: React.ComponentType<{ className?: string }>;
  rolesLectura: Rol[];
}

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const MODULOS: ModuloConfig[] = [
  { id: "dashboard", nombre: "Panel de Control", icono: LayoutDashboard, rolesLectura: ["admin", "jefe", "operario"] },
  { id: "crm", nombre: "CRM y Clientes", icono: Users, rolesLectura: ["admin", "jefe"] },
  { id: "facturacion", nombre: "Presupuestos y Facturas", icono: FileText, rolesLectura: ["admin", "jefe"] },
  { id: "gastos", nombre: "Gastos y Proveedores", icono: Receipt, rolesLectura: ["admin"] },
  { id: "catalogo", nombre: "Catálogo y Stock", icono: Package, rolesLectura: ["admin", "jefe", "operario"] },
  { id: "logistica", nombre: "Albaranes y Transporte", icono: Truck, rolesLectura: ["admin", "jefe", "operario"] },
  { id: "informes", nombre: "Informes e Impuestos", icono: BarChart3, rolesLectura: ["admin"] },
  { id: "usuarios", nombre: "Usuarios y Permisos", icono: ShieldCheck, rolesLectura: ["admin"] },
];

const ETIQUETA_ROL: Record<Rol, string> = {
  admin: "Administrador",
  jefe: "Jefe",
  operario: "Operario",
};

export default function SistemaERP() {
  const [cargandoSesion, setCargandoSesion] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [rolActual, setRolActual] = useState<Rol | null>(null);
  const [seccionActiva, setSeccionActiva] = useState("dashboard");

  // Estado del formulario de login
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [enviandoLogin, setEnviandoLogin] = useState(false);
  const [errorLogin, setErrorLogin] = useState<string | null>(null);

  async function cargarPerfilUsuario(userId: string, fallbackEmail: string | null) {
    const { data, error } = await supabase
      .from("profiles")
      .select("rol, email")
      .eq("id", userId)
      .single();

    if (error || !data) {
      setRolActual(null);
      setErrorLogin("Tu cuenta está autenticada, pero no tiene un perfil válido en profiles.");
      return;
    }

    const rolNormalizado = (data.rol as string)?.toLowerCase() as Rol;
    if (rolNormalizado === "admin" || rolNormalizado === "jefe" || rolNormalizado === "operario") {
      setRolActual(rolNormalizado);
      setUserEmail(data.email || fallbackEmail);
      setErrorLogin(null);
    } else {
      setRolActual(null);
      setErrorLogin("El rol asignado en tu perfil no es reconocido.");
    }
  }

  useEffect(() => {
    let activo = true;

    async function inicializar() {
      const { data } = await supabase.auth.getUser();
      if (!activo) return;

      if (data.user) {
        setUserEmail(data.user.email ?? null);
        await cargarPerfilUsuario(data.user.id, data.user.email ?? null);
      } else {
        setUserEmail(null);
        setRolActual(null);
      }

      if (activo) {
        setCargandoSesion(false);
      }
    }

    inicializar();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!activo) return;
      if (session?.user) {
        setCargandoSesion(true);
        setUserEmail(session.user.email ?? null);
        await cargarPerfilUsuario(session.user.id, session.user.email ?? null);
        setCargandoSesion(false);
      } else {
        setUserEmail(null);
        setRolActual(null);
        setCargandoSesion(false);
      }
    });

    return () => {
      activo = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setEnviandoLogin(true);
    setErrorLogin(null);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      setErrorLogin("Correo o contraseña incorrectos.");
      setEnviandoLogin(false);
      return;
    }

    await cargarPerfilUsuario(data.user.id, data.user.email ?? null);
    setEnviandoLogin(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setUserEmail(null);
    setRolActual(null);
    setPassword("");
  }

  if (cargandoSesion) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-100 text-zinc-700 font-sans">
        Comprobando sesión y permisos...
      </div>
    );
  }

  if (!userEmail || !rolActual) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-100 p-6 font-sans text-zinc-900">
        <div className="w-full max-w-md bg-white rounded-xl border border-zinc-200 shadow-sm p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">NexusERP</h1>
            <p className="text-sm text-zinc-500 mt-1">Inicia sesión con tu cuenta corporativa</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@empresa.com"
                className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {errorLogin && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {errorLogin}
              </p>
            )}

            <button
              type="submit"
              disabled={enviandoLogin}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium text-sm py-2.5 rounded-lg transition-colors"
            >
              {enviandoLogin ? "Entrando..." : "Iniciar sesión"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const puedeCrear = rolActual === "admin" || rolActual === "jefe";
  const puedeModificar = rolActual === "admin";
  const puedeEliminar = rolActual === "admin";

  const moduloSeleccionado = MODULOS.find((m) => m.id === seccionActiva) ?? MODULOS[0];
  const tienePermisoLectura = moduloSeleccionado.rolesLectura.includes(rolActual);

  return (
    <div className="flex min-h-screen bg-zinc-100 font-sans text-zinc-900">
      <aside className="w-64 shrink-0 bg-slate-900 text-slate-200 flex flex-col justify-between">
        <div>
          <div className="p-6 border-b border-slate-800">
            <h1 className="text-xl font-bold text-white tracking-tight">NexusERP</h1>
            <p className="text-xs text-slate-400 mt-1">Gestión Integral Empresarial</p>
          </div>

          <nav className="p-4 space-y-1">
            {MODULOS.map((mod) => {
              const Icono = mod.icono;
              const permitido = mod.rolesLectura.includes(rolActual);
              const activo = seccionActiva === mod.id;

              return (
                <button
                  key={mod.id}
                  onClick={() => setSeccionActiva(mod.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    activo
                      ? "bg-blue-600 text-white"
                      : permitido
                      ? "hover:bg-slate-800 text-slate-300"
                      : "opacity-40 hover:bg-slate-800/50 text-slate-500"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icono className="w-4 h-4" />
                    {mod.nombre}
                  </span>
                  {!permitido && <Lock className="w-3.5 h-3.5 text-slate-500" />}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="text-xs text-slate-400 truncate mb-1">{userEmail}</div>
          <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
            <span>Rol:</span>
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-semibold">
              {ETIQUETA_ROL[rolActual]}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="h-16 bg-white border-b border-zinc-200 px-8 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-800">{moduloSeleccionado.nombre}</h2>
          <span className="text-xs text-zinc-500">
            Perfil activo: <strong className="text-zinc-800">{ETIQUETA_ROL[rolActual]}</strong>
          </span>
        </header>

        <main className="p-8 flex-1">
          {!tienePermisoLectura ? (
            <div className="max-w-md mx-auto mt-20 bg-white p-8 rounded-xl border border-red-200 text-center shadow-sm">
              <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900">Acceso Restringido</h3>
              <p className="text-sm text-zinc-600 mt-2">
                Tu perfil actual (<strong>{ETIQUETA_ROL[rolActual]}</strong>) no tiene acceso a{" "}
                <strong>{moduloSeleccionado.nombre}</strong>.
              </p>
            </div>
          ) : (
            <div className="bg-white p-6 rounded-xl border border-zinc-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-zinc-800">
                    {moduloSeleccionado.nombre}
                  </h3>
                  <p className="text-sm text-zinc-600">
                    Permisos en este perfil: Ver
                    {puedeCrear ? ", Crear" : ""}
                    {puedeModificar ? ", Modificar" : ""}
                    {puedeEliminar ? " y Eliminar" : ""}.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {puedeCrear && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <Plus className="w-3.5 h-3.5" /> Crear
                    </button>
                  )}
                  {puedeModificar && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-300 text-zinc-700 hover:bg-zinc-50"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Modificar
                    </button>
                  )}
                  {puedeEliminar && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-red-200 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Eliminar
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}