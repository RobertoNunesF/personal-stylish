import { DEFAULT_CITY, MAX_FORECAST_DAYS } from "./weather";

type Place = { label: string; latitude: number; longitude: number };
type GeoResult = {
  name: string;
  admin1?: string;
  country?: string;
  country_code?: string;
  latitude: number;
  longitude: number;
};
type ForecastResponse = {
  utc_offset_seconds: number;
  daily: {
    time: string[];
    weather_code: (number | null)[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_probability_max: (number | null)[];
    wind_gusts_10m_max: (number | null)[];
  };
  hourly: {
    time: string[];
    apparent_temperature: (number | null)[];
    precipitation_probability: (number | null)[];
  };
};

export type ForecastResult =
  | { forecast: string; advice: string; warning: null }
  | { forecast: null; advice: null; warning: string };

const TIMEOUT_MS = 5_000;
const PELOTAS: Place = {
  label: "Pelotas, Rio Grande do Sul",
  latitude: -31.77,
  longitude: -52.341,
};
const PERIODS = [
  { name: "manhã", from: 6, to: 12 },
  { name: "tarde", from: 12, to: 18 },
  { name: "noite", from: 18, to: 24 },
];
const STATES: Record<string, string> = {
  ac: "acre",
  al: "alagoas",
  ap: "amapa",
  am: "amazonas",
  ba: "bahia",
  ce: "ceara",
  df: "distrito federal",
  es: "espirito santo",
  go: "goias",
  ma: "maranhao",
  mt: "mato grosso",
  ms: "mato grosso do sul",
  mg: "minas gerais",
  pa: "para",
  pb: "paraiba",
  pr: "parana",
  pe: "pernambuco",
  pi: "piaui",
  rj: "rio de janeiro",
  rn: "rio grande do norte",
  rs: "rio grande do sul",
  ro: "rondonia",
  rr: "roraima",
  sc: "santa catarina",
  sp: "sao paulo",
  se: "sergipe",
  to: "tocantins",
};

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

async function getJson<T>(url: URL): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Aceita "Cidade", "Cidade, UF", "Cidade/UF" ou "Cidade, País". */
async function findPlace(city: string): Promise<Place | null> {
  if (normalize(city) === normalize(DEFAULT_CITY)) return PELOTAS;
  const [name = "", region = ""] = city.split(/[,/]/).map((part) => part.trim());
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({ name, count: "20", language: "pt" }).toString();
  const results = (await getJson<{ results?: GeoResult[] }>(url)).results ?? [];
  const wanted = STATES[normalize(region)] ?? normalize(region);
  const match = wanted
    ? results.find((r) =>
        [r.admin1, r.country, r.country_code].some((v) => v && normalize(v) === wanted),
      )
    : (results.find((r) => r.country_code === "BR") ?? results[0]);
  if (!match) return null;
  const label = [match.name, match.admin1 ?? match.country].filter(Boolean).join(", ");
  return { label, latitude: match.latitude, longitude: match.longitude };
}

function describeSky(code: number | null): string {
  if (code === null) return "";
  if (code <= 1) return "céu limpo";
  if (code <= 3) return "nublado";
  if (code <= 48) return "neblina";
  if (code <= 57) return "garoa";
  if (code <= 67 || (code >= 80 && code <= 82)) return "chuva";
  if (code <= 77 || code === 85 || code === 86) return "neve";
  return "temporal";
}

/** Traduz os números em regras de roupa, para a IA não precisar interpretá-los. */
function advise(low: number, high: number, rain: number, gusts: number): string {
  const rules: string[] = [];
  if (high >= 27)
    rules.push(
      "vai fazer calor: prefira tecidos leves e manga curta; evite moletom, tricô, jaqueta e bota",
    );
  else if (high < 18)
    rules.push("vai fazer frio: use manga longa, peças quentes e calçado fechado");
  else rules.push("temperatura amena: use peças de meia-estação");
  if (high >= 18 && low < 17)
    rules.push("parte do dia será fria: inclua uma camada fácil de tirar, se houver");
  if (rain >= 50)
    rules.push(
      "chuva provável: calçado fechado e resistente; não use camurça, nobuck, linho nem calçado branco",
    );
  else if (rain >= 30) rules.push("pode chover: evite camurça e nobuck");
  if (gusts >= 50) rules.push("vento forte: evite peças soltas");
  return rules.join(". ");
}

function describe(
  place: Place,
  date: string,
  data: ForecastResponse,
): { forecast: string; advice: string } | null {
  const day = data.daily.time.indexOf(date);
  const max = data.daily.temperature_2m_max[day] ?? null;
  const min = data.daily.temperature_2m_min[day] ?? null;
  if (day < 0 || max === null || min === null) return null;

  const localNow = new Date(Date.now() + data.utc_offset_seconds * 1000).toISOString();
  const currentHour = localNow.slice(0, 10) === date ? Number(localNow.slice(11, 13)) : 0;
  const allTemps: number[] = [];
  let maxRain = 0;
  const periods = PERIODS.filter((p) => p.to > currentHour).flatMap((period) => {
    const temps: number[] = [];
    let rain = 0;
    data.hourly.time.forEach((time, i) => {
      const hour = Number(time.slice(11, 13));
      if (!time.startsWith(date) || hour < Math.max(period.from, currentHour) || hour >= period.to)
        return;
      const temp = data.hourly.apparent_temperature[i];
      if (typeof temp === "number") temps.push(temp);
      rain = Math.max(rain, data.hourly.precipitation_probability[i] ?? 0);
    });
    if (temps.length === 0) return [];
    allTemps.push(...temps);
    maxRain = Math.max(maxRain, rain);
    const low = Math.round(Math.min(...temps));
    const high = Math.round(Math.max(...temps));
    return [`${period.name} ${low === high ? low : `${low} a ${high}`} °C, chuva ${rain}%`];
  });

  const [, month, dayOfMonth] = date.split("-");
  const gusts = data.daily.wind_gusts_10m_max[day] ?? 0;
  const forecast = [
    `${place.label}, ${dayOfMonth}/${month}: ${Math.round(min)} a ${Math.round(max)} °C`,
    describeSky(data.daily.weather_code[day] ?? null),
    periods.length ? `sensação por período: ${periods.join("; ")}` : "",
    gusts >= 50 ? `rajadas de vento de até ${Math.round(gusts)} km/h` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const temps = allTemps.length ? allTemps : [min, max];
  return { forecast, advice: advise(Math.min(...temps), Math.max(...temps), maxRain, gusts) };
}

/** Nunca lança erro: sem previsão, o look sai do mesmo jeito, com um aviso. */
export async function getForecast(city: string, date: string): Promise<ForecastResult> {
  try {
    const place = await findPlace(city);
    if (!place) {
      return {
        forecast: null,
        advice: null,
        warning: "Cidade não encontrada. O clima não foi considerado.",
      };
    }
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      timezone: "auto",
      forecast_days: String(MAX_FORECAST_DAYS),
      daily:
        "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max",
      hourly: "apparent_temperature,precipitation_probability",
    }).toString();
    const result = describe(place, date, await getJson<ForecastResponse>(url));
    return result
      ? { ...result, warning: null }
      : {
          forecast: null,
          advice: null,
          warning: "Não há previsão para essa data. O clima não foi considerado.",
        };
  } catch (error) {
    console.error("[clima]", error instanceof Error ? error.message : error);
    return {
      forecast: null,
      advice: null,
      warning: "A previsão do tempo falhou. O clima não foi considerado.",
    };
  }
}
