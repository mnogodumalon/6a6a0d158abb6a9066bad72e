import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import type { Einsaetze, Maengelmelder, Anlagen, Geraete, Mitarbeiter } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import {
  RecordView, RecordHeader, RecordKeyFacts, RecordSection, RecordField,
  RecordAttachments, RecordViewSkeleton, RecordViewEmpty,
} from '@/components/widgets/RecordView';
import { EinsaetzeDialog } from '@/components/dialogs/EinsaetzeDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formEnhancements } from '@/config/form-enhancements/Einsaetze';
import { evalComputed } from '@/config/form-enhancements/types';

export default function EinsaetzeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [record, setRecord] = useState<Einsaetze | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [maengelmelderList, setMaengelmelderList] = useState<Maengelmelder[]>([]);
  const [anlagenList, setAnlagenList] = useState<Anlagen[]>([]);
  const [geraeteList, setGeraeteList] = useState<Geraete[]>([]);
  const [mitarbeiterList, setMitarbeiterList] = useState<Mitarbeiter[]>([]);

  useEffect(() => { loadData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  async function loadData() {
    setLoading(true);
    try {
      const [mainData, maengelmelderData, anlagenData, geraeteData, mitarbeiterData] = await Promise.all([
        LivingAppsService.getEinsaetze(),
        LivingAppsService.getMaengelmelder(),
        LivingAppsService.getAnlagen(),
        LivingAppsService.getGeraete(),
        LivingAppsService.getMitarbeiter(),
      ]);
      setMaengelmelderList(maengelmelderData);
      setAnlagenList(anlagenData);
      setGeraeteList(geraeteData);
      setMitarbeiterList(mitarbeiterData);
      setRecord(mainData.find(r => r.record_id === id) ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(fields: Einsaetze['fields']) {
    if (!record) return;
    await LivingAppsService.updateEinsaetzeEntry(record.record_id, fields);
    await loadData();
    setEditing(false);
  }

  async function handleDelete() {
    if (!record) return;
    await LivingAppsService.deleteEinsaetzeEntry(record.record_id);
    setDeleteOpen(false);
    navigate('/einsaetze');
  }

  function getMaengelmelderDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return maengelmelderList.find(r => r.record_id === refId)?.fields.titel ?? '—';
  }

  function getAnlagenDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return anlagenList.find(r => r.record_id === refId)?.fields.anlage_name ?? '—';
  }

  function getGeraeteDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return geraeteList.find(r => r.record_id === refId)?.fields.bezeichnung ?? '—';
  }

  function getMitarbeiterDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return mitarbeiterList.find(r => r.record_id === refId)?.fields.vorname ?? '—';
  }

  if (loading) {
    return <RecordViewSkeleton />;
  }

  if (!record) {
    return (
      <RecordViewEmpty
        title="Eintrag nicht gefunden"
        action={
          <Button variant="ghost" onClick={() => navigate('/einsaetze')}>
            <IconArrowLeft className="h-4 w-4 mr-1.5" />
            Zurück
          </Button>
        }
      />
    );
  }

  return (
    <RecordView
      onBack={() => navigate('/einsaetze')}
      onEdit={() => setEditing(true)}
      backLabel="Zurück"
      editLabel="Bearbeiten"
    >
      <RecordHeader title={record.fields.einsatz_titel ?? 'Einsätze'} />

      {(() => {
        const lookupLists: Record<string, unknown> = {
          meldung: maengelmelderList,
          anlage: anlagenList,
          geraete: geraeteList,
          mitarbeiter: mitarbeiterList,
        };
        const fmtComputed = (k: string, n: number) =>
          /(?:kosten|preis|betrag|gesamt|netto|brutto|summe|mwst|rabatt|anzahlung|umsatz|saldo)/i.test(k)
            ? n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
        const computedFacts = Object.entries(formEnhancements.computed)
          .map(([key, formula]) => {
            const v = evalComputed(formula, record!.fields as Record<string, unknown>, { lookupLists });
            return v != null
              ? { label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' '), value: fmtComputed(key, v) }
              : null;
          })
          .filter((f): f is { label: string; value: string } => f !== null);
        return computedFacts.length > 0 ? <RecordKeyFacts items={computedFacts} /> : null;
      })()}

      <RecordSection title="Details" cols={2}>
        <RecordField label="Titel des Einsatzes" value={record.fields.einsatz_titel} format="text" />
        <RecordField label="Beschreibung" value={record.fields.einsatz_beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label="Einsatzdatum und -uhrzeit" value={record.fields.einsatzdatum} format="datetime" />
        <RecordField label="Geplante Dauer (Stunden)" value={record.fields.dauer_stunden} format="text" />
        <RecordField label="Zugehörige Meldung" value={getMaengelmelderDisplayName(record.fields.meldung)} format="text" />
        <RecordField label="Betroffene Anlage" value={getAnlagenDisplayName(record.fields.anlage)} format="text" />
        <RecordField label="Eingesetzte Geräte" value={Array.isArray(record.fields.geraete) ? record.fields.geraete.map((u: unknown) => getGeraeteDisplayName(u)).join(', ') : null} format="text" />
        <RecordField label="Eingesetzte Mitarbeiter" value={Array.isArray(record.fields.mitarbeiter) ? record.fields.mitarbeiter.map((u: unknown) => getMitarbeiterDisplayName(u)).join(', ') : null} format="text" />
        <RecordField label="Status des Einsatzes" value={record.fields.status_einsatz} format="pill" />
        <RecordField label="Abschlussbericht" value={record.fields.abschlussbericht} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.EINSAETZE} recordId={record.record_id} />

      <div className="flex justify-end pt-2">
        <Button variant="ghost" onClick={() => setDeleteOpen(true)} className="text-destructive hover:text-destructive">
          <IconTrash className="h-4 w-4 mr-1.5" />
          Löschen
        </Button>
      </div>

      <EinsaetzeDialog
        open={editing}
        onClose={() => setEditing(false)}
        onSubmit={handleUpdate}
        defaultValues={record.fields}
        recordId={record.record_id}
        maengelmelderList={maengelmelderList}
        anlagenList={anlagenList}
        geraeteList={geraeteList}
        mitarbeiterList={mitarbeiterList}
        enablePhotoScan={AI_PHOTO_SCAN['Einsaetze']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Einsaetze']}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Einsätze löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
      />
    </RecordView>
  );
}
