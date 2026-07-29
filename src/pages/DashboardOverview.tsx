import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichMaengelmelder, enrichEinsaetze } from '@/lib/enrich';
import type { EnrichedMaengelmelder, EnrichedEinsaetze } from '@/types/enriched';
import type { Maengelmelder, Einsaetze, Anlagen, Geraete, Mitarbeiter } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatDateTime, lookupKey } from '@/lib/formatters';
import { DashboardSkeleton, DashboardError } from '@/components/DashboardStates';
import { DashboardGrid } from '@/components/DashboardGrid';
import { HeroBanner } from '@/components/HeroBanner';
import { WorkList } from '@/components/WorkList';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { KanbanWidget, type KanbanCard, type KanbanColumn, type KanbanTone } from '@/components/widgets/KanbanWidget';
import {
  useRecordOverlayStack,
  RecordOverlayHost,
  RecordHeader,
  RecordAttachments,
} from '@/components/widgets/RecordView';
import { MaengelmelderDetails } from '@/components/details/MaengelmelderDetails';
import { EinsaetzeDetails } from '@/components/details/EinsaetzeDetails';
import { AnlagenDetails } from '@/components/details/AnlagenDetails';
import { GeraeteDetails } from '@/components/details/GeraeteDetails';
import { MitarbeiterDetails } from '@/components/details/MitarbeiterDetails';
import { MaengelmelderDialog, type MaengelmelderDialogDefaults } from '@/components/dialogs/MaengelmelderDialog';
import { EinsaetzeDialog, type EinsaetzeDialogDefaults } from '@/components/dialogs/EinsaetzeDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { parseISO, isAfter, isBefore, addDays, format } from 'date-fns';
import {
  IconAlertTriangle,
  IconTool,
  IconCalendarEvent,
  IconPlus,
} from '@tabler/icons-react';

type OverlayItem =
  | { type: 'maengel'; id: string }
  | { type: 'einsatz'; id: string }
  | { type: 'anlage'; id: string }
  | { type: 'geraet'; id: string }
  | { type: 'mitarbeiter'; id: string };

const MELDUNG_COLUMNS: KanbanColumn[] = (LOOKUP_OPTIONS['maengelmelder']?.['status_meldung'] ?? []).map(o => ({
  key: o.key,
  label: o.label,
}));

function toneForMeldung(status: string | undefined): KanbanTone {
  if (status === 'abgeschlossen') return 'success';
  if (status === 'in_bearbeitung') return 'primary';
  if (status === 'abgelehnt') return 'default';
  return 'warning'; // neu
}

export default function DashboardOverview() {
  const clock = useClock();

  const {
    mitarbeiter, setMitarbeiter,
    anlagen, setAnlagen,
    geraete, setGeraete,
    maengelmelder, setMaengelmelder,
    einsaetze, setEinsaetze,
    mitarbeiterMap, anlagenMap, geraeteMap, maengelmelderMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedMaengelmelder = useMemo(
    () => enrichMaengelmelder(maengelmelder, { anlagenMap }),
    [maengelmelder, anlagenMap],
  );
  const enrichedEinsaetze = useMemo(
    () => enrichEinsaetze(einsaetze, { maengelmelderMap, anlagenMap, geraeteMap, mitarbeiterMap }),
    [einsaetze, maengelmelderMap, anlagenMap, geraeteMap, mitarbeiterMap],
  );

  const overlay = useRecordOverlayStack<OverlayItem>();

  const [maengelDialogOpen, setMaengelDialogOpen] = useState(false);
  const [maengelDefaults, setMaengelDefaults] = useState<MaengelmelderDialogDefaults | undefined>();
  const [editMaengel, setEditMaengel] = useState<Maengelmelder | null>(null);

  const [einsatzDialogOpen, setEinsatzDialogOpen] = useState(false);
  const [einsatzDefaults, setEinsatzDefaults] = useState<EinsaetzeDialogDefaults | undefined>();
  const [editEinsatz, setEditEinsatz] = useState<Einsaetze | null>(null);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  // --- Derived data ---
  const today = format(clock, 'yyyy-MM-dd');
  const todayDt = clock;

  const neueMeldungen = maengelmelder.filter(m => lookupKey(m.fields.status_meldung) === 'neu');
  const dringend = maengelmelder.filter(m =>
    lookupKey(m.fields.prioritaet) === 'dringend' &&
    lookupKey(m.fields.status_meldung) !== 'abgeschlossen' &&
    lookupKey(m.fields.status_meldung) !== 'abgelehnt'
  );
  const offeneMeldungen = maengelmelder.filter(m =>
    lookupKey(m.fields.status_meldung) !== 'abgeschlossen' &&
    lookupKey(m.fields.status_meldung) !== 'abgelehnt'
  );
  const heutigeEinsaetze = einsaetze.filter(e => {
    if (!e.fields.einsatzdatum) return false;
    return e.fields.einsatzdatum.slice(0, 10) === today;
  });
  const servicesFaellig = geraete.filter(g => {
    if (!g.fields.naechster_service) return false;
    try {
      const d = parseISO(g.fields.naechster_service);
      return !isAfter(d, addDays(todayDt, 30));
    } catch { return false; }
  });

  // --- Kanban card move ---
  const moveCard = async (cardId: string, newColumn: string) => {
    const rid = cardId.split(':')[1];
    if (!rid) return;
    const rec = maengelmelder.find(m => m.record_id === rid);
    if (!rec) return;
    const oldStatus = lookupKey(rec.fields.status_meldung) ?? '';
    const col = MELDUNG_COLUMNS.find(c => c.key === newColumn);

    // Optimistic update
    setMaengelmelder(prev =>
      prev.map(m =>
        m.record_id === rid
          ? { ...m, fields: { ...m.fields, status_meldung: { key: newColumn, label: col?.label ?? newColumn } } }
          : m,
      ),
    );
    undoToast(`Meldung auf „${col?.label ?? newColumn}" gesetzt`, async () => {
      setMaengelmelder(prev =>
        prev.map(m =>
          m.record_id === rid
            ? { ...m, fields: { ...m.fields, status_meldung: { key: oldStatus, label: MELDUNG_COLUMNS.find(c => c.key === oldStatus)?.label ?? oldStatus } } }
            : m,
        ),
      );
      try {
        await LivingAppsService.updateMaengelmelderEntry(rid, { status_meldung: oldStatus });
      } catch { fetchAll(); }
    });
    try {
      await LivingAppsService.updateMaengelmelderEntry(rid, { status_meldung: newColumn });
    } catch {
      fetchAll();
    }
  };

  // --- Advance Einsatz status ---
  const advanceEinsatz = useCallback(async (e: Einsaetze) => {
    const cur = lookupKey(e.fields.status_einsatz);
    const next = cur === 'geplant' ? 'in_durchfuehrung' : cur === 'in_durchfuehrung' ? 'abgeschlossen' : null;
    if (!next) return;
    const nextLabel = LOOKUP_OPTIONS['einsaetze']?.['status_einsatz']?.find(o => o.key === next)?.label ?? next;
    const snap = e.fields.status_einsatz;
    setEinsaetze(prev =>
      prev.map(x => x.record_id === e.record_id ? { ...x, fields: { ...x.fields, status_einsatz: { key: next, label: nextLabel } } } : x)
    );
    undoToast(`Einsatz auf „${nextLabel}" gesetzt`, async () => {
      setEinsaetze(prev =>
        prev.map(x => x.record_id === e.record_id ? { ...x, fields: { ...x.fields, status_einsatz: snap } } : x)
      );
      try { await LivingAppsService.updateEinsaetzeEntry(e.record_id, { status_einsatz: snap ? (typeof snap === 'object' ? snap.key : snap) : undefined }); } catch { fetchAll(); }
    });
    try {
      await LivingAppsService.updateEinsaetzeEntry(e.record_id, { status_einsatz: next });
    } catch { fetchAll(); }
  }, [setEinsaetze, fetchAll]);

  // --- Kanban cards ---
  const kanbanCards = useMemo<KanbanCard[]>(() =>
    maengelmelder.map(m => {
      const status = lookupKey(m.fields.status_meldung) ?? 'neu';
      const prio = lookupKey(m.fields.prioritaet);
      return {
        id: `maengel:${m.record_id}`,
        column: status,
        title: m.fields.titel ?? 'Meldung',
        subtitle: [m.fields.meldedatum ? formatDate(m.fields.meldedatum) : null, prio ? `Priorität: ${m.fields.prioritaet?.label}` : null].filter(Boolean).join(' · '),
        tone: toneForMeldung(status),
      };
    }),
  [maengelmelder]);

  // --- Context line ---
  const contextLine = (() => {
    if (dringend.length > 0) {
      return `${dringend.length} dringende Meldung${dringend.length > 1 ? 'en' : ''} — ${namen(dringend.map(m => m.fields.titel ?? ''))} sofort zu prüfen.`;
    }
    if (heutigeEinsaetze.length > 0) {
      return `Heute ${heutigeEinsaetze.length} Einsatz${heutigeEinsaetze.length > 1 ? 'einsätze' : ''}: ${namen(heutigeEinsaetze.map(e => e.fields.einsatz_titel ?? ''))}.`;
    }
    if (neueMeldungen.length > 0) {
      return `${neueMeldungen.length} neue Meldung${neueMeldungen.length > 1 ? 'en' : ''} warten auf Bearbeitung.`;
    }
    return 'Alle Meldungen sind auf dem aktuellen Stand.';
  })();

  return (
    <>
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{gruss(clock)}</h1>
            <p className="text-muted-foreground mt-1">{contextLine}</p>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors shrink-0"
            onClick={() => { setMaengelDefaults(undefined); setEditMaengel(null); setMaengelDialogOpen(true); }}
          >
            <IconPlus size={16} className="shrink-0" />
            Neue Meldung
          </button>
        </div>
      </div>

      <DashboardGrid
        variant="wide"
        hero={
          dringend.length > 0 ? (
            <HeroBanner
              icon={<IconAlertTriangle size={18} />}
              action={{
                label: 'Einsatz anlegen',
                onClick: () => {
                  setEinsatzDefaults({ meldung: dringend[0].record_id });
                  setEditEinsatz(null);
                  setEinsatzDialogOpen(true);
                },
              }}
            >
              <b>{namen(dringend.map(m => m.fields.titel ?? ''))}</b>{' '}
              {dringend.length === 1 ? 'ist' : 'sind'} als <b>Dringend</b> markiert und noch offen — sofort reagieren.
            </HeroBanner>
          ) : undefined
        }
        kpis={
          <StatStrip>
            <StatStripItem
              title="Neue Meldungen"
              value={neueMeldungen.length}
              icon={<IconAlertTriangle size={16} className="shrink-0" />}
              tone={neueMeldungen.length > 0 ? 'warning' : 'default'}
            />
            <StatStripItem
              title="Dringend"
              value={dringend.length}
              icon={<IconAlertTriangle size={16} className="shrink-0" />}
              tone={dringend.length > 0 ? 'destructive' : 'default'}
            />
            <StatStripItem
              title="In Bearbeitung"
              value={maengelmelder.filter(m => lookupKey(m.fields.status_meldung) === 'in_bearbeitung').length}
              icon={<IconTool size={16} className="shrink-0" />}
              tone={maengelmelder.filter(m => lookupKey(m.fields.status_meldung) === 'in_bearbeitung').length > 0 ? 'primary' : 'default'}
            />
            <StatStripItem
              title="Einsätze heute"
              value={heutigeEinsaetze.length}
              icon={<IconCalendarEvent size={16} className="shrink-0" />}
              tone={heutigeEinsaetze.length > 0 ? 'primary' : 'default'}
            />
            <StatStripItem
              title="Service fällig"
              value={servicesFaellig.length}
              icon={<IconTool size={16} className="shrink-0" />}
              tone={servicesFaellig.length > 0 ? 'warning' : 'default'}
            />
          </StatStrip>
        }
        primary={
          <KanbanWidget
            cards={kanbanCards}
            columns={MELDUNG_COLUMNS}
            defaultCollapsed={['abgelehnt', 'abgeschlossen']}
            onCardClick={card => overlay.replace({ type: 'maengel', id: card.id.split(':')[1] ?? '' })}
            onCardMove={moveCard}
            onAddCard={column => {
              setMaengelDefaults({ status_meldung: column });
              setEditMaengel(null);
              setMaengelDialogOpen(true);
            }}
          />
        }
        aside={
          <>
            <WorkList
              title="Einsätze heute"
              items={heutigeEinsaetze.map(e => {
                const statusKey = lookupKey(e.fields.status_einsatz);
                const canAdvance = statusKey === 'geplant' || statusKey === 'in_durchfuehrung';
                const nextLabel = statusKey === 'geplant' ? 'Starten' : statusKey === 'in_durchfuehrung' ? 'Abschließen' : undefined;
                return {
                  id: e.record_id,
                  title: e.fields.einsatz_titel ?? 'Einsatz',
                  secondLine: (
                    <>
                      <span className={`font-medium ${statusKey === 'abgeschlossen' ? 'text-success' : statusKey === 'in_durchfuehrung' ? 'text-primary' : 'text-muted-foreground'}`}>
                        {e.fields.status_einsatz?.label ?? '–'}
                      </span>
                      {e.fields.einsatzdatum && (
                        <span className="text-muted-foreground"> · {formatDateTime(e.fields.einsatzdatum)}</span>
                      )}
                    </>
                  ),
                  action: canAdvance && nextLabel ? { label: `✓ ${nextLabel}`, onClick: () => void advanceEinsatz(e) } : undefined,
                };
              })}
              onItemClick={id => overlay.replace({ type: 'einsatz', id })}
              empty={{
                text: 'Kein Einsatz für heute geplant',
                action: { label: 'Einsatz anlegen', onClick: () => { setEinsatzDefaults(undefined); setEditEinsatz(null); setEinsatzDialogOpen(true); } },
              }}
            />
            <WorkList
              title="Service fällig (30 Tage)"
              items={servicesFaellig
                .sort((a, b) => (a.fields.naechster_service ?? '').localeCompare(b.fields.naechster_service ?? ''))
                .slice(0, 5)
                .map(g => {
                  const isOverdue = g.fields.naechster_service ? isBefore(parseISO(g.fields.naechster_service), todayDt) : false;
                  return {
                    id: g.record_id,
                    title: g.fields.bezeichnung ?? 'Gerät',
                    secondLine: (
                      <>
                        <span className={`font-medium ${isOverdue ? 'text-destructive' : 'text-warning'}`}>
                          {isOverdue ? 'Überfällig' : 'Bald fällig'}
                        </span>
                        {g.fields.naechster_service && (
                          <span className="text-muted-foreground"> · {formatDate(g.fields.naechster_service)}</span>
                        )}
                      </>
                    ),
                  };
                })}
              onItemClick={id => overlay.replace({ type: 'geraet', id })}
              empty={{ text: 'Kein Service in den nächsten 30 Tagen fällig' }}
            />
          </>
        }
      />

      {/* Dialogs */}
      <MaengelmelderDialog
        open={maengelDialogOpen}
        onClose={() => setMaengelDialogOpen(false)}
        onSubmit={async fields => {
          if (editMaengel) {
            await LivingAppsService.updateMaengelmelderEntry(editMaengel.record_id, fields);
          } else {
            await LivingAppsService.createMaengelmelderEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editMaengel?.fields ?? maengelDefaults}
        recordId={editMaengel?.record_id}
        anlagenList={anlagen}
        enablePhotoScan={AI_PHOTO_SCAN['Maengelmelder']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Maengelmelder']}
      />

      <EinsaetzeDialog
        open={einsatzDialogOpen}
        onClose={() => setEinsatzDialogOpen(false)}
        onSubmit={async fields => {
          if (editEinsatz) {
            await LivingAppsService.updateEinsaetzeEntry(editEinsatz.record_id, fields);
          } else {
            await LivingAppsService.createEinsaetzeEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editEinsatz?.fields ?? einsatzDefaults}
        recordId={editEinsatz?.record_id}
        maengelmelderList={maengelmelder}
        anlagenList={anlagen}
        geraeteList={geraete}
        mitarbeiterList={mitarbeiter}
        enablePhotoScan={AI_PHOTO_SCAN['Einsaetze']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Einsaetze']}
      />

      {/* Overlay stack */}
      <RecordOverlayHost
        overlay={overlay}
        render={top => {
          if (top.type === 'maengel') {
            const rec = maengelmelder.find(m => m.record_id === top.id);
            if (!rec) return null;
            return (
              <>
                <RecordHeader
                  title={rec.fields.titel ?? 'Meldung'}
                  subtitle={rec.fields.status_meldung?.label}
                  badges={
                    rec.fields.prioritaet ? (
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        lookupKey(rec.fields.prioritaet) === 'dringend' ? 'bg-destructive/10 text-destructive' :
                        lookupKey(rec.fields.prioritaet) === 'hoch' ? 'bg-warning/10 text-warning' :
                        'bg-muted text-muted-foreground'
                      }`}>{rec.fields.prioritaet.label}</span>
                    ) : undefined
                  }
                />
                <MaengelmelderDetails
                  record={rec}
                  anlagenList={anlagen}
                  onOpenAnlagen={r => overlay.push({ type: 'anlage', id: r.record_id })}
                  einsaetzeList={einsaetze}
                  onOpenEinsaetze={r => overlay.push({ type: 'einsatz', id: r.record_id })}
                  onAddEinsaetze={() => { setEinsatzDefaults({ meldung: rec.record_id }); setEditEinsatz(null); setEinsatzDialogOpen(true); }}
                />
              </>
            );
          }
          if (top.type === 'einsatz') {
            const rec = einsaetze.find(e => e.record_id === top.id);
            if (!rec) return null;
            return (
              <>
                <RecordHeader
                  title={rec.fields.einsatz_titel ?? 'Einsatz'}
                  subtitle={rec.fields.status_einsatz?.label}
                />
                <EinsaetzeDetails
                  record={rec}
                  maengelmelderList={maengelmelder}
                  onOpenMaengelmelder={r => overlay.push({ type: 'maengel', id: r.record_id })}
                  anlagenList={anlagen}
                  onOpenAnlagen={r => overlay.push({ type: 'anlage', id: r.record_id })}
                  geraeteList={geraete}
                  mitarbeiterList={mitarbeiter}
                />
              </>
            );
          }
          if (top.type === 'anlage') {
            const rec = anlagen.find(a => a.record_id === top.id);
            if (!rec) return null;
            return (
              <>
                <RecordHeader
                  title={rec.fields.anlage_name ?? 'Anlage'}
                  subtitle={rec.fields.anlage_typ?.label}
                />
                <AnlagenDetails
                  record={rec}
                  maengelmelderList={maengelmelder}
                  onOpenMaengelmelder={r => overlay.push({ type: 'maengel', id: r.record_id })}
                  onAddMaengelmelder={() => { setMaengelDefaults({ anlage: rec.record_id }); setEditMaengel(null); setMaengelDialogOpen(true); }}
                  einsaetzeList={einsaetze}
                  onOpenEinsaetze={r => overlay.push({ type: 'einsatz', id: r.record_id })}
                  onAddEinsaetze={() => { setEinsatzDefaults({ anlage: rec.record_id }); setEditEinsatz(null); setEinsatzDialogOpen(true); }}
                />
              </>
            );
          }
          if (top.type === 'geraet') {
            const rec = geraete.find(g => g.record_id === top.id);
            if (!rec) return null;
            return (
              <>
                <RecordHeader
                  title={rec.fields.bezeichnung ?? 'Gerät'}
                  subtitle={rec.fields.status?.label}
                />
                <GeraeteDetails
                  record={rec}
                  einsaetzeList={einsaetze}
                  onOpenEinsaetze={r => overlay.push({ type: 'einsatz', id: r.record_id })}
                  onAddEinsaetze={() => { setEinsatzDefaults({ geraete: rec.record_id }); setEditEinsatz(null); setEinsatzDialogOpen(true); }}
                />
              </>
            );
          }
          if (top.type === 'mitarbeiter') {
            const rec = mitarbeiter.find(m => m.record_id === top.id);
            if (!rec) return null;
            return (
              <>
                <RecordHeader
                  title={[rec.fields.vorname, rec.fields.nachname].filter(Boolean).join(' ') || 'Mitarbeiter'}
                  subtitle={rec.fields.funktion?.label}
                />
                <MitarbeiterDetails
                  record={rec}
                  einsaetzeList={einsaetze}
                  onOpenEinsaetze={r => overlay.push({ type: 'einsatz', id: r.record_id })}
                  onAddEinsaetze={() => { setEinsatzDefaults(undefined); setEditEinsatz(null); setEinsatzDialogOpen(true); }}
                />
              </>
            );
          }
          return null;
        }}
        footer={top => {
          if (top.type === 'maengel') {
            const rec = maengelmelder.find(m => m.record_id === top.id);
            if (!rec) return undefined;
            const statusKey = lookupKey(rec.fields.status_meldung);
            const nextMap: Record<string, { key: string; label: string }> = {
              neu: { key: 'in_bearbeitung', label: 'In Bearbeitung setzen' },
              in_bearbeitung: { key: 'abgeschlossen', label: 'Abschließen' },
            };
            const next = statusKey ? nextMap[statusKey] : undefined;
            if (!next) return undefined;
            return {
              label: next.label,
              onClick: async () => {
                const snap = rec.fields.status_meldung;
                const col = MELDUNG_COLUMNS.find(c => c.key === next.key);
                setMaengelmelder(prev =>
                  prev.map(m => m.record_id === rec.record_id
                    ? { ...m, fields: { ...m.fields, status_meldung: { key: next.key, label: col?.label ?? next.key } } }
                    : m)
                );
                undoToast(`Meldung auf „${col?.label ?? next.key}" gesetzt`, async () => {
                  setMaengelmelder(prev =>
                    prev.map(m => m.record_id === rec.record_id ? { ...m, fields: { ...m.fields, status_meldung: snap } } : m)
                  );
                  try { await LivingAppsService.updateMaengelmelderEntry(rec.record_id, { status_meldung: snap ? (typeof snap === 'object' ? snap.key : snap) : undefined }); } catch { fetchAll(); }
                });
                try {
                  await LivingAppsService.updateMaengelmelderEntry(rec.record_id, { status_meldung: next.key });
                } catch { fetchAll(); }
              },
            };
          }
          if (top.type === 'einsatz') {
            const rec = einsaetze.find(e => e.record_id === top.id);
            if (!rec) return undefined;
            const statusKey = lookupKey(rec.fields.status_einsatz);
            if (statusKey !== 'geplant' && statusKey !== 'in_durchfuehrung') return undefined;
            const label = statusKey === 'geplant' ? 'Einsatz starten' : 'Einsatz abschließen';
            return { label, onClick: () => void advanceEinsatz(rec) };
          }
          return undefined;
        }}
        onEdit={top => {
          if (top.type === 'maengel') {
            const rec = maengelmelder.find(m => m.record_id === top.id);
            if (rec) { setEditMaengel(rec); setMaengelDefaults(undefined); setMaengelDialogOpen(true); }
          } else if (top.type === 'einsatz') {
            const rec = einsaetze.find(e => e.record_id === top.id);
            if (rec) { setEditEinsatz(rec); setEinsatzDefaults(undefined); setEinsatzDialogOpen(true); }
          }
        }}
      />
    </>
  );
}
