import type { Mitarbeiter, Einsaetze } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { SatelliteSection } from '@/components/SatelliteSection';

export interface MitarbeiterDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Mitarbeiter;
  /** 1:N „Einsätze": VOLLE Liste — der Block filtert auf diesen Record. */
  einsaetzeList: Einsaetze[];
  /** Zeilen-Klick → overlay.push auf das Einsaetze-Detail (nie der Edit-Dialog). */
  onOpenEinsaetze: (record: Einsaetze) => void;
  /** Kontextuelles „+": öffnet den Einsaetze-Dialog mit diesem Record vorgesetzt. */
  onAddEinsaetze: () => void;
}

export function MitarbeiterDetails({
  record,
  einsaetzeList,
  onOpenEinsaetze,
  onAddEinsaetze,
}: MitarbeiterDetailsProps) {
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Vorname" value={record.fields.vorname} format="text" />
        <RecordField label="Nachname" value={record.fields.nachname} format="text" />
        <RecordField label="Personalnummer" value={record.fields.personalnummer} format="text" />
        <RecordField label="Telefon" value={record.fields.telefon} format="text" />
        <RecordField label="E-Mail" value={record.fields.email} format="email" />
        <RecordField label="Funktion / Qualifikation" value={record.fields.funktion} format="pill" />
        <RecordField label="Beschäftigungsart" value={record.fields.beschaeftigungsart} format="pill" />
        <RecordField label="Eintrittsdatum" value={record.fields.eintrittsdatum} format="date" />
        <RecordField label="Notizen" value={record.fields.notizen} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <SatelliteSection
        title="Einsätze"
        items={einsaetzeList.filter(r => Array.isArray(r.fields.mitarbeiter) && r.fields.mitarbeiter.some((u: unknown) => extractRecordId(u) === record.record_id))}
        map={r => ({ name: r.fields.einsatz_titel ?? 'Einsätze', meta: r.fields.einsatzdatum })}
        onOpen={onOpenEinsaetze}
        onAdd={onAddEinsaetze}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.MITARBEITER} recordId={record.record_id} />
    </>
  );
}
