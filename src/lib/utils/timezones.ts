import timezonesJson from '@/data/timezones/timezones.json';

export interface Timezone {
  value: string;
  label: string;
  offset: string;
  offsetDST: string;
  region: string;
  cities: string[];
  abbreviation: string;
}

export const DEFAULT_GOVERNMENT_TIMEZONE = 'America/New_York';

const ALL_TIMEZONES: Timezone[] = (timezonesJson as { timezones: Timezone[] }).timezones || [];

export function getAllTimezones(): Timezone[] {
  return ALL_TIMEZONES;
}

export function getTimezonesByRegion(): Array<{ region: string; timezones: Timezone[] }> {
  const map = new Map<string, Timezone[]>();
  for (const tz of ALL_TIMEZONES) {
    const region = tz.region || 'Other';
    if (!map.has(region)) map.set(region, []);
    map.get(region)!.push(tz);
  }
  return Array.from(map.entries()).map(([region, timezones]) => ({
    region,
    timezones,
  }));
}

export function getUSTimezones(): Timezone[] {
  return ALL_TIMEZONES.filter(
    (tz) =>
      tz.value.startsWith('America/') || tz.value === 'Pacific/Honolulu'
  );
}

export function getCommonGovTimezones(): Timezone[] {
  const govValues = new Set([
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'UTC',
  ]);
  const matches = ALL_TIMEZONES.filter((tz) => govValues.has(tz.value));
  return matches.length > 0 ? matches : ALL_TIMEZONES.slice(0, 5);
}

export function findTimezone(value?: string | null): Timezone | undefined {
  if (!value) return undefined;
  return ALL_TIMEZONES.find((tz) => tz.value === value);
}

export function getCurrentOffset(timezoneValue: string): string {
  return findTimezone(timezoneValue)?.offset || '+00:00';
}

export function getUserTimezone(): string {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      DEFAULT_GOVERNMENT_TIMEZONE
    );
  } catch {
    return DEFAULT_GOVERNMENT_TIMEZONE;
  }
}
