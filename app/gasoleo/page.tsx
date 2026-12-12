"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Gasóleo"
      descripcion="Registro y control de repostajes y gasóleo."
      soloOperarioPermitido={false}
    />
  );
}
