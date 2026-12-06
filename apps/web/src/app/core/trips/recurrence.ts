/**
 * Ocorrências de uma programação recorrente (US06, RN11). Funções puras, sem Angular:
 * data e hora são locais, como na US05 (`new Date(\`${date}T${time}\`)`).
 */

/** Dias da semana da programação, de segunda (1) a sábado (6), como `Date.getDay()`. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6;

export interface RecurrenceInput {
  /** Id da programação, gerado uma vez pela tela; base dos ids fixos das ocorrências (CA8). */
  scheduleId: string;
  /** "Começa em", no formato `YYYY-MM-DD`. */
  startDate: string;
  /**
   * Horário (`HH:mm`) de cada dia marcado. O horário único (CA3) é o mesmo horário em
   * todos os dias marcados; dia sem horário (ou com horário vazio) não gera ocorrência.
   */
  timesByDay: Partial<Record<Weekday, string>>;
}

export interface Occurrence {
  /** `<scheduleId>-<AAAAMMDD>-<HHmm>`: os mesmos dados geram sempre o mesmo id (CA8). */
  id: string;
  /** `YYYY-MM-DD`, local. */
  date: string;
  /** `HH:mm`, local. */
  time: string;
  /** Instante de saída em ISO, como em `Trip.departureAt`. */
  departureAt: string;
}

const RECURRENCE_MONTHS = 6;

/**
 * Uma ocorrência para cada dia marcado, da primeira depois de `now` (a partir de "Começa em")
 * até seis meses de calendário depois da data dela, inclusive. Ocorrências que já passaram
 * ficam de fora. Sem nenhuma ocorrência futura, devolve uma lista vazia.
 */
export function buildOccurrences(input: RecurrenceInput, now: Date): Occurrence[] {
  const start = new Date(`${input.startDate}T00:00`);
  if (Number.isNaN(start.getTime())) {
    return [];
  }

  // Começa em "Começa em" ou hoje, o que vier depois: antes de hoje nada pode estar no futuro.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = start > today ? start : today;

  const occurrences: Occurrence[] = [];
  let lastDay: Date | null = null;
  // Sem ocorrência na primeira semana e um dia (hoje já passado + a próxima semana), não há nenhuma.
  for (let offset = 0; lastDay ? day <= lastDay : offset <= 7; offset++) {
    const occurrence = occurrenceOn(input, day);
    if (occurrence && new Date(occurrence.departureAt) > now) {
      lastDay ??= sameDayMonthsLater(day, RECURRENCE_MONTHS);
      occurrences.push(occurrence);
    }
    day.setDate(day.getDate() + 1);
  }
  return occurrences;
}

/** Data da última ocorrência (o "Válido até" da tela), ou `null` se não houver nenhuma. */
export function lastOccurrenceDate(input: RecurrenceInput, now: Date): string | null {
  return buildOccurrences(input, now).at(-1)?.date ?? null;
}

function occurrenceOn(input: RecurrenceInput, day: Date): Occurrence | null {
  const time = input.timesByDay[day.getDay() as Weekday];
  if (!time) {
    return null;
  }
  const date = toLocalDateKey(day);
  return {
    id: `${input.scheduleId}-${date.replaceAll('-', '')}-${time.replace(':', '')}`,
    date,
    time,
    departureAt: new Date(`${date}T${time}`).toISOString(),
  };
}

/** Mesmo dia `months` meses depois; se o mês não tiver esse dia, o último dia do mês (31/08 → 28/02). */
function sameDayMonthsLater(day: Date, months: number): Date {
  const lastDayOfTargetMonth = new Date(
    day.getFullYear(),
    day.getMonth() + months + 1,
    0,
  ).getDate();
  return new Date(
    day.getFullYear(),
    day.getMonth() + months,
    Math.min(day.getDate(), lastDayOfTargetMonth),
  );
}

/**
 * Mesma conversão de `toLocalDateKey` em `trip.service.ts`, repetida aqui para manter este
 * arquivo sem Angular e evitar uma importação circular quando o `TripService` usar estas funções.
 */
function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const dayOfMonth = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${dayOfMonth}`;
}
