// Fecha 'YYYY-MM-DD' en la hora local del dispositivo.
// toISOString() usa UTC: en Argentina, después de las 21:00 daba el día siguiente.
export function localDate(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
