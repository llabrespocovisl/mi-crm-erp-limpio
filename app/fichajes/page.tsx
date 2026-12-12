"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Fichajes"
      descripcion="Control de entrada, salida y fichajes."
      soloOperarioPermitido={true}
    />
  );
}
