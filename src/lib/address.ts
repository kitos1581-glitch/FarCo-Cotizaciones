export const ESTADOS_MX = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México',
  'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán',
  'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa',
  'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas',
];

export type AddressParts = { street?: string; colonia?: string; zip?: string; city?: string; state?: string };

/** Dirección en renglones: "Calle 123" / "Col. Centro, C.P. 44100" / "Guadalajara, Jalisco". */
export function addressLines(a: AddressParts): string[] {
  const t = (s?: string) => (s ?? '').trim();
  const col = t(a.colonia);
  const line2 = [col ? (/^col(\.|onia)?\s/i.test(col) ? col : `Col. ${col}`) : '', t(a.zip) ? `C.P. ${t(a.zip)}` : ''].filter(Boolean).join(', ');
  const line3 = [t(a.city), t(a.state)].filter(Boolean).join(', ');
  return [t(a.street), line2, line3].filter(Boolean);
}

export function addressText(a: AddressParts): string {
  return addressLines(a).join(', ');
}
