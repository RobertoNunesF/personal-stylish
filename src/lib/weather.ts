/** Partes da previsão usadas tanto na tela quanto no servidor. */
export const DEFAULT_CITY = "Pelotas, RS";
/** O Open-Meteo prevê 16 dias, contando hoje. */
export const MAX_FORECAST_DAYS = 16;

const MARKER = "\n\nPrevisão considerada: ";

/** A previsão fica junto da descrição do look, sem exigir coluna nova no banco. */
export function appendForecast(description: string, forecast: string | null): string {
  return forecast ? `${description}${MARKER}${forecast}` : description;
}

export function splitForecast(description: string | null): {
  text: string;
  forecast: string | null;
} {
  const [text = "", forecast = null] = (description ?? "").split(MARKER);
  return { text, forecast };
}
