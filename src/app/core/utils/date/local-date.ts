/** "yyyy-MM-dd" no fuso do navegador (toISOString usaria UTC e viraria o dia à noite no Brasil). */
export function paraDataLocalISO(data: Date = new Date()): string {
  const mm = String(data.getMonth() + 1).padStart(2, '0');
  const dd = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mm}-${dd}`;
}

/** Junta data ("yyyy-MM-dd") e hora ("HH:mm") no formato enviado à API. `fimDoMinuto` inclui os 59 segundos finais. */
export function juntarDataHora(data: string, hora: string, fimDoMinuto = false): string {
  return `${data}T${hora || '00:00'}:${fimDoMinuto ? '59' : '00'}`;
}
