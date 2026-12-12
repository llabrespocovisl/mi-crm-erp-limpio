"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Partes"
      descripcion="Partes de trabajo y actividad diaria."
      soloOperarioPermitido={true}
    />
  );
}
