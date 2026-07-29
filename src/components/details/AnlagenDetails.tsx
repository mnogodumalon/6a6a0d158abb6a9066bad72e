import type { Anlagen, Maengelmelder, Einsaetze } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';
import { SatelliteSection } from '@/components/SatelliteSection';

export interface AnlagenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Anlagen;
  /** 1:N „Mängelmelder": VOLLE Liste — der Block filtert auf diesen Record. */
  maengelmelderList: Maengelmelder[];
  /** Zeilen-Klick → overlay.push auf das Maengelmelder-Detail (nie der Edit-Dialog). */
  onOpenMaengelmelder: (record: Maengelmelder) => void;
  /** Kontextuelles „+": öffnet den Maengelmelder-Dialog mit diesem Record vorgesetzt. */
  onAddMaengelmelder: () => void;
  /** 1:N „Einsätze": VOLLE Liste — der Block filtert auf diesen Record. */
  einsaetzeList: Einsaetze[];
  /** Zeilen-Klick → overlay.push auf das Einsaetze-Detail (nie der Edit-Dialog). */
  onOpenEinsaetze: (record: Einsaetze) => void;
  /** Kontextuelles „+": öffnet den Einsaetze-Dialog mit diesem Record vorgesetzt. */
  onAddEinsaetze: () => void;
}

export function AnlagenDetails({
  record,
  maengelmelderList,
  onOpenMaengelmelder,
  onAddMaengelmelder,
  einsaetzeList,
  onOpenEinsaetze,
  onAddEinsaetze,
}: AnlagenDetailsProps) {
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Name der Anlage" value={record.fields.anlage_name} format="text" />
        <RecordField label="Typ / Kategorie" value={record.fields.anlage_typ} format="pill" />
        <RecordField label="Zuständiger Bereich" value={record.fields.zustaendiger_bereich} format="text" />
        <RecordField label="Straße" value={record.fields.strasse} format="text" />
        <RecordField label="Hausnummer" value={record.fields.hausnummer} format="text" />
        <RecordField label="Postleitzahl" value={record.fields.plz} format="text" />
        <RecordField label="Ort" value={record.fields.ort} format="text" />
        <RecordField label="Standort auf Karte" value={record.fields.geo?.info ?? (record.fields.geo ? `${record.fields.geo.lat}, ${record.fields.geo.long}` : null)} />
        <RecordField label="Beschreibung" value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label="Foto der Anlage" className="md:col-span-2">
          {record.fields.foto_anlage ? (
            <MediaThumbnail src={record.fields.foto_anlage as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
      </RecordSection>

      <SatelliteSection
        title="Mängelmelder"
        items={maengelmelderList.filter(r => extractRecordId(r.fields.anlage) === record.record_id)}
        map={r => ({ name: r.fields.titel ?? 'Mängelmelder', meta: r.fields.meldedatum })}
        onOpen={onOpenMaengelmelder}
        onAdd={onAddMaengelmelder}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title="Einsätze"
        items={einsaetzeList.filter(r => extractRecordId(r.fields.anlage) === record.record_id)}
        map={r => ({ name: r.fields.einsatz_titel ?? 'Einsätze', meta: r.fields.einsatzdatum })}
        onOpen={onOpenEinsaetze}
        onAdd={onAddEinsaetze}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.ANLAGEN} recordId={record.record_id} />
    </>
  );
}
