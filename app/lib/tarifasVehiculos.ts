export interface VehiculoTarifa {
  matricula: string;
  marcaModelo: string;
  tipo: string;
  precioHora: number;
  extraMartillo: number;
  observaciones: string;
  categoriaViabilidad:
    | "TRAILERS"
    | "3_EJES"
    | "MIXTA_JCB"
    | "BOBCAT"
    | "TAKEUCHI"
    | "GONDOLA"
    | "MINI"
    | "OTROS";
}

export const CATALOGO_VEHICULOS_TARIFAS: VehiculoTarifa[] = [
  { matricula: "9836KVY", marcaModelo: "PEUGEOT PARTNER", tipo: "FURGONETA", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "R2677BDK", marcaModelo: "REMOLQUE DE 25-34 TN", tipo: "REMOLQUE", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "4225LJN", marcaModelo: "RENAULT KANGOO", tipo: "FURGONETA", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "9790LRL", marcaModelo: "RENAULT KANGOO", tipo: "FURGONETA", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "8205LVX", marcaModelo: "SCANIA SERIE G", tipo: "3 EJES", precioHora: 60, extraMartillo: 0, observaciones: "", categoriaViabilidad: "3_EJES" },
  { matricula: "9789JMP", marcaModelo: "VOLVO FH", tipo: "TRAILER", precioHora: 65, extraMartillo: 0, observaciones: "", categoriaViabilidad: "TRAILERS" },
  { matricula: "5428DLR", marcaModelo: "IVECO DAILY", tipo: "2 EJES", precioHora: 45, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "R9935BBX", marcaModelo: "REMOLQUE DE 25-34 TN", tipo: "REMOLQUE", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "4631DVG", marcaModelo: "CITROEN C-15", tipo: "FURGONETA", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "5540KWT", marcaModelo: "SCANIA SERIE P", tipo: "3 EJES", precioHora: 60, extraMartillo: 0, observaciones: "", categoriaViabilidad: "3_EJES" },
  { matricula: "IB0852DS", marcaModelo: "PEUGEOT 206", tipo: "TURISMO", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "R4613BCF", marcaModelo: "REMOLQUE DE 25-34 TN", tipo: "REMOLQUE", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "E2847BBG", marcaModelo: "JCB 3CX 4.0 TURBO 100 E2847BBG", tipo: "MIXTA/GIRATORIA", precioHora: 50, extraMartillo: 5, observaciones: "CON MARTILLO 5€ EXTRA", categoriaViabilidad: "MIXTA_JCB" },
  { matricula: "3955MVC", marcaModelo: "SCANIA SERIE P", tipo: "TRAILER", precioHora: 65, extraMartillo: 0, observaciones: "", categoriaViabilidad: "TRAILERS" },
  { matricula: "BOBCAT", marcaModelo: "BOBCAT", tipo: "BOBCAT", precioHora: 45, extraMartillo: 0, observaciones: "", categoriaViabilidad: "BOBCAT" },
  { matricula: "TAKEUCHI/GIRATORIA", marcaModelo: "TAKEUCHI / GIRATORIA", tipo: "GIRATORIA", precioHora: 60, extraMartillo: 5, observaciones: "CON MARTILLO 5€ EXTRA", categoriaViabilidad: "TAKEUCHI" },
  { matricula: "MIXTA", marcaModelo: "MIXTA", tipo: "MIXTA", precioHora: 50, extraMartillo: 5, observaciones: "CON MARTILLO 5€ EXTRA", categoriaViabilidad: "MIXTA_JCB" },
  { matricula: "PORTE 3 EJES", marcaModelo: "PORTE 3 EJES", tipo: "PORTE", precioHora: 150, extraMartillo: 0, observaciones: "TARIFA POR PORTE", categoriaViabilidad: "3_EJES" },
  { matricula: "GONDOLA", marcaModelo: "GONDOLA", tipo: "GONDOLA", precioHora: 200, extraMartillo: 0, observaciones: "TARIFA POR PORTE", categoriaViabilidad: "GONDOLA" },
  { matricula: "MINI", marcaModelo: "MINI", tipo: "MINI", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "MINI" },
  { matricula: "TRACTOR", marcaModelo: "TRACTOR", tipo: "TRACTOR", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
  { matricula: "FURGONETA", marcaModelo: "FURGONETA", tipo: "FURGONETA", precioHora: 0, extraMartillo: 0, observaciones: "", categoriaViabilidad: "OTROS" },
];

export function buscarVehiculoTarifa(
  textoVehiculo: string | null | undefined
): VehiculoTarifa | undefined {
  const q = String(textoVehiculo ?? "").toUpperCase().trim();
  if (!q) return undefined;

  const exacta = CATALOGO_VEHICULOS_TARIFAS.find(
    (v) => v.matricula.toUpperCase() === q
  );
  if (exacta) return exacta;

  const porContenido = CATALOGO_VEHICULOS_TARIFAS.find(
    (v) =>
      q.includes(v.matricula.toUpperCase()) ||
      (v.marcaModelo && q.includes(v.marcaModelo.toUpperCase()))
  );
  if (porContenido) return porContenido;

  if (q.includes("TRAILER")) {
    return CATALOGO_VEHICULOS_TARIFAS.find((v) => v.tipo === "TRAILER");
  }
  if (q.includes("PORTE") && q.includes("3")) {
    return CATALOGO_VEHICULOS_TARIFAS.find((v) => v.matricula === "PORTE 3 EJES");
  }
  if (q.includes("3 EJES") || q.includes("3EJES")) {
    return CATALOGO_VEHICULOS_TARIFAS.find((v) => v.tipo === "3 EJES");
  }
  if (q.includes("2 EJES") || q.includes("2EJES")) {
    return CATALOGO_VEHICULOS_TARIFAS.find((v) => v.tipo === "2 EJES");
  }
  if (q.includes("BOBCAT")) {
    return CATALOGO_VEHICULOS_TARIFAS.find((v) => v.matricula === "BOBCAT");
  }
  if (q.includes("TAKEUCHI") || q.includes("GIRATORIA")) {
    return CATALOGO_VEHICULOS_TARIFAS.find(
      (v) => v.matricula === "TAKEUCHI/GIRATORIA"
    );
  }
  if (q.includes("MIXTA") || q.includes("JCB")) {
    return CATALOGO_VEHICULOS_TARIFAS.find((v) => v.matricula === "MIXTA");
  }
  if (q.includes("GONDOLA") || q.includes("GÓNDOLA")) {
    return CATALOGO_VEHICULOS_TARIFAS.find((v) => v.matricula === "GONDOLA");
  }
  if (q.includes("MINI")) {
    return CATALOGO_VEHICULOS_TARIFAS.find((v) => v.matricula === "MINI");
  }

  return undefined;
}

export function calcularImporteVehiculo(params: {
  vehiculo?: string | null;
  horas?: number;
  conMartillo?: boolean;
  precioManual?: number;
}): {
  tarifaAplicada: number;
  importeTotal: number;
  vehiculoMatch?: VehiculoTarifa;
} {
  const horas = Number(params.horas ?? 0);
  const match = buscarVehiculoTarifa(params.vehiculo);
  const base =
    params.precioManual !== undefined && params.precioManual > 0
      ? params.precioManual
      : match?.precioHora ?? 0;
  const extra = params.conMartillo ? match?.extraMartillo ?? 0 : 0;
  const tarifaAplicada = base + extra;
  const cantidad = horas > 0 ? horas : 0;
  return {
    tarifaAplicada,
    importeTotal: Number((tarifaAplicada * cantidad).toFixed(2)),
    vehiculoMatch: match,
  };
}

export function puedeVerPrecios(): boolean {
  if (typeof window === "undefined") return true;
  const rol = (
    window.localStorage.getItem("erp_rol") ??
    window.localStorage.getItem("rol") ??
    window.sessionStorage.getItem("erp_rol") ??
    ""
  )
    .toLowerCase()
    .trim();

  if (rol === "operario" || rol === "empleado" || rol === "trabajador") {
    return false;
  }
  return true;
}
