// Dia civil usado na ficha e nos indicadores da Gestão da Qualidade.
export const BUSINESS_TIME_ZONE = "America/Sao_Paulo";

const isoDate = new Intl.DateTimeFormat("sv-SE", { timeZone: BUSINESS_TIME_ZONE });

export function todayIso(): string {
  return isoDate.format(new Date());
}
