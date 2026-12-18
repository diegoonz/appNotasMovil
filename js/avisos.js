// Código de conexión con el servidor del VPS (`servidor#token`), que usa la Sincronización entre dispositivos.
// Los avisos push de la app se retiraron: los recordatorios los avisa Recordatorios de Apple (ver README).
/** "avisos.ejemplo.com#token" → { url, token } o null. Solo https (salvo localhost, para probar). */
export function leerCodigo(codigo) {
  const [base, token, sobra] = String(codigo).trim().split('#');
  if (!base || !token || sobra !== undefined) return null;
  try {
    const url = new URL(base.includes('://') ? base : `https://${base}`);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost') return null;
    return { url: url.origin, token: token.trim() };
  } catch { return null; }
}
