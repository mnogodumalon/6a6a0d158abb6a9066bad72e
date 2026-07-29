import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Mitarbeiter, Anlagen, Geraete, Maengelmelder, Einsaetze } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

/** Dashboard data + the OPTIMISTIC-WRITE API.
 *
 *  The per-entity setters (`set<Entity>`) are exported for exactly one job:
 *  optimistic updates on drag writes (onEventDrop / onEventResize /
 *  onCardMove). Call the setter FIRST — the bar/card lands instantly — then
 *  fire the PATCH in the background and call `fetchAll()` ONLY in the catch.
 *  Never await the PATCH before updating state (the UI freezes for the full
 *  round-trip on every drag) and never refetch after a successful write.
 *  There is no other mechanism (no `__optimistic`, no `mutate`).
 */
export function useDashboardData() {
  const [mitarbeiter, setMitarbeiter] = useState<Mitarbeiter[]>([]);
  const [anlagen, setAnlagen] = useState<Anlagen[]>([]);
  const [geraete, setGeraete] = useState<Geraete[]>([]);
  const [maengelmelder, setMaengelmelder] = useState<Maengelmelder[]>([]);
  const [einsaetze, setEinsaetze] = useState<Einsaetze[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [mitarbeiterData, anlagenData, geraeteData, maengelmelderData, einsaetzeData] = await Promise.all([
        LivingAppsService.getMitarbeiter(),
        LivingAppsService.getAnlagen(),
        LivingAppsService.getGeraete(),
        LivingAppsService.getMaengelmelder(),
        LivingAppsService.getEinsaetze(),
      ]);
      setMitarbeiter(mitarbeiterData);
      setAnlagen(anlagenData);
      setGeraete(geraeteData);
      setMaengelmelder(maengelmelderData);
      setEinsaetze(einsaetzeData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [mitarbeiterData, anlagenData, geraeteData, maengelmelderData, einsaetzeData] = await Promise.all([
          LivingAppsService.getMitarbeiter(),
          LivingAppsService.getAnlagen(),
          LivingAppsService.getGeraete(),
          LivingAppsService.getMaengelmelder(),
          LivingAppsService.getEinsaetze(),
        ]);
        setMitarbeiter(mitarbeiterData);
        setAnlagen(anlagenData);
        setGeraete(geraeteData);
        setMaengelmelder(maengelmelderData);
        setEinsaetze(einsaetzeData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const mitarbeiterMap = useMemo(() => {
    const m = new Map<string, Mitarbeiter>();
    mitarbeiter.forEach(r => m.set(r.record_id, r));
    return m;
  }, [mitarbeiter]);

  const anlagenMap = useMemo(() => {
    const m = new Map<string, Anlagen>();
    anlagen.forEach(r => m.set(r.record_id, r));
    return m;
  }, [anlagen]);

  const geraeteMap = useMemo(() => {
    const m = new Map<string, Geraete>();
    geraete.forEach(r => m.set(r.record_id, r));
    return m;
  }, [geraete]);

  const maengelmelderMap = useMemo(() => {
    const m = new Map<string, Maengelmelder>();
    maengelmelder.forEach(r => m.set(r.record_id, r));
    return m;
  }, [maengelmelder]);

  return { mitarbeiter, setMitarbeiter, anlagen, setAnlagen, geraete, setGeraete, maengelmelder, setMaengelmelder, einsaetze, setEinsaetze, loading, error, fetchAll, mitarbeiterMap, anlagenMap, geraeteMap, maengelmelderMap };
}