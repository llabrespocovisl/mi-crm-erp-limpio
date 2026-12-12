"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Obras"
      descripcion="Seguimiento y control de obras."
      soloOperarioPermitido={false}
    />
  );
}
