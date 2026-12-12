"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Vehículos"
      descripcion="Control de flota y vehículos."
      soloOperarioPermitido={false}
    />
  );
}
