"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Operarios"
      descripcion="Listado y gestión de operarios."
      soloOperarioPermitido={false}
    />
  );
}
