import type { EnrichedEinsaetze, EnrichedMaengelmelder } from '@/types/enriched';
import type { Anlagen, Einsaetze, Geraete, Maengelmelder, Mitarbeiter } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface MaengelmelderMaps {
  anlagenMap: Map<string, Anlagen>;
}

export function enrichMaengelmelder(
  maengelmelder: Maengelmelder[],
  maps: MaengelmelderMaps
): EnrichedMaengelmelder[] {
  return maengelmelder.map(r => ({
    ...r,
    anlageName: resolveDisplay(r.fields.anlage, maps.anlagenMap, 'anlage_name'),
  }));
}

interface EinsaetzeMaps {
  maengelmelderMap: Map<string, Maengelmelder>;
  anlagenMap: Map<string, Anlagen>;
  geraeteMap: Map<string, Geraete>;
  mitarbeiterMap: Map<string, Mitarbeiter>;
}

export function enrichEinsaetze(
  einsaetze: Einsaetze[],
  maps: EinsaetzeMaps
): EnrichedEinsaetze[] {
  return einsaetze.map(r => ({
    ...r,
    meldungName: resolveDisplay(r.fields.meldung, maps.maengelmelderMap, 'titel'),
    anlageName: resolveDisplay(r.fields.anlage, maps.anlagenMap, 'anlage_name'),
    geraeteName: resolveDisplay(r.fields.geraete, maps.geraeteMap, 'bezeichnung'),
    mitarbeiterName: resolveDisplay(r.fields.mitarbeiter, maps.mitarbeiterMap, 'vorname', 'nachname'),
  }));
}
