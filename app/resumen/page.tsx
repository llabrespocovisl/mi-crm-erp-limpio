"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Resumen"
      descripcion="Pantalla principal de resumen general de NexusERP."
      soloOperarioPermitido={false}
    />
  );
}
