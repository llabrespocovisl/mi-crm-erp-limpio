"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Portal del Empleado"
      descripcion="Acceso directo para operarios: informes diarios, partes, fichajes y vacaciones."
      soloOperarioPermitido={true}
    />
  );
}
