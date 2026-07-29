import type { Maengelmelder, Anlagen, Einsaetze } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';
import { SatelliteSection } from '@/components/SatelliteSection';

export interface MaengelmelderDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Maengelmelder;
  /** N:1-Ziel „Anlagen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  anlagenList: Anlagen[];
  /** Klick auf die Anlagen-Relation → overlay.push auf dessen Detail. */
  onOpenAnlagen?: (record: Anlagen) => void;
  /** 1:N „Einsätze": VOLLE Liste — der Block filtert auf diesen Record. */
  einsaetzeList: Einsaetze[];
  /** Zeilen-Klick → overlay.push auf das Einsaetze-Detail (nie der Edit-Dialog). */
  onOpenEinsaetze: (record: Einsaetze) => void;
  /** Kontextuelles „+": öffnet den Einsaetze-Dialog mit diesem Record vorgesetzt. */
  onAddEinsaetze: () => void;
}

export function MaengelmelderDetails({
  record,
  anlagenList,
  onOpenAnlagen,
  einsaetzeList,
  onOpenEinsaetze,
  onAddEinsaetze,
}: MaengelmelderDetailsProps) {
  const anlageTarget = anlagenList.find(r => r.record_id === extractRecordId(record.fields.anlage));
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Titel der Meldung" value={record.fields.titel} format="text" />
        <RecordField label="Beschreibung des Mangels" value={record.fields.beschreibung_mangel} format="longtext" className="md:col-span-2" />
        <RecordField label="Kategorie" value={record.fields.kategorie} format="pill" />
        <RecordField label="Priorität" value={record.fields.prioritaet} format="pill" />
        <RecordField label="Straße" value={record.fields.mangel_strasse} format="text" />
        <RecordField label="Hausnummer" value={record.fields.mangel_hausnummer} format="text" />
        <RecordField label="Postleitzahl" value={record.fields.mangel_plz} format="text" />
        <RecordField label="Ort" value={record.fields.mangel_ort} format="text" />
        <RecordField label="Foto des Mangels" className="md:col-span-2">
          {record.fields.foto_mangel ? (
            <MediaThumbnail src={record.fields.foto_mangel as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
        <RecordField label="Vorname der meldenden Person" value={record.fields.melder_vorname} format="text" />
        <RecordField label="Nachname der meldenden Person" value={record.fields.melder_nachname} format="text" />
        <RecordField label="Telefon der meldenden Person" value={record.fields.melder_telefon} format="text" />
        <RecordField label="E-Mail der meldenden Person" value={record.fields.melder_email} format="email" />
        <RecordField label="Meldedatum" value={record.fields.meldedatum} format="date" />
        <RecordField label="Status der Meldung" value={record.fields.status_meldung} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title="Verknüpft" cols={1}>
        <RecordRelation
          label="Betroffene Anlage"
          name={anlageTarget?.fields.anlage_name ?? '—'}
          meta={[anlageTarget?.fields.zustaendiger_bereich, anlageTarget?.fields.strasse].filter(Boolean).join(' · ') || undefined}
          onClick={anlageTarget && onOpenAnlagen ? () => onOpenAnlagen!(anlageTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title="Einsätze"
        items={einsaetzeList.filter(r => extractRecordId(r.fields.meldung) === record.record_id)}
        map={r => ({ name: r.fields.einsatz_titel ?? 'Einsätze', meta: r.fields.einsatzdatum })}
        onOpen={onOpenEinsaetze}
        onAdd={onAddEinsaetze}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.MAENGELMELDER} recordId={record.record_id} />
    </>
  );
}
