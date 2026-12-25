import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';

/** Public holidays come from caldays (https://caldays.com). Its data is CC BY 4.0: the web app shows the credit. */
export const HOLIDAY_SOURCE = {
  name: 'caldays',
  url: 'https://caldays.com',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  // What caldays leaves out for Lebanon, and what can move: shown next to the list so staff add or check them.
  missing: ['Armenian Christmas (6 January)', 'Feast of the Annunciation (25 March)', 'Orthodox Good Friday and Easter'],
  moonDates: 'Eid al-Fitr, Eid al-Adha, Islamic New Year, Ashura and the Prophet\'s Birthday follow the moon sighting and can move by a day.',
};

/** MEDORA is for Lebanon for now; one country for every workspace. */
export const HOLIDAY_COUNTRY = (process.env.HOLIDAY_COUNTRY ?? 'lb').toLowerCase();
const base = () => (process.env.CALDAYS_URL ?? 'https://caldays.com').replace(/\/$/, '');

export type FetchedHoliday = { day: string; name: string };

/** The country's holidays for the year caldays serves (its current year). Bad rows are skipped, never guessed. */
export async function fetchHolidays(country = HOLIDAY_COUNTRY): Promise<{ year: number | null; holidays: FetchedHoliday[] }> {
  if (!/^[a-z]{2}$/.test(country)) throw new ServiceUnavailableException('Holiday country is not set correctly');
  let r: Response;
  try {
    r = await fetch(`${base()}/api/holidays/${country}`, {
      headers: { accept: 'application/json', 'user-agent': 'MEDORA-Clinics holiday sync' },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new ServiceUnavailableException('Could not reach caldays. Try again later');
  }
  if (!r.ok) throw new ServiceUnavailableException(`caldays did not answer (${r.status}). Try again later`);
  const body: any = await r.json().catch(() => null);
  if (!body || !Array.isArray(body.holidays)) throw new BadGatewayException('caldays sent an answer MEDORA does not understand');
  const seen = new Set<string>(); const holidays: FetchedHoliday[] = [];
  for (const h of body.holidays.slice(0, 200)) {
    const day = typeof h?.date === 'string' ? h.date : '';
    const name = typeof h?.name === 'string' ? h.name.trim().slice(0, 120) : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)) || !name) continue;
    const k = `${day}|${name}`; if (seen.has(k)) continue; seen.add(k);
    holidays.push({ day, name });
  }
  const year = Number.isInteger(body.year) ? body.year : null;
  return { year, holidays };
}
