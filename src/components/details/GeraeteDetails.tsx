import type { Geraete, Einsaetze } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { SatelliteSection } from '@/components/SatelliteSection';

export interface GeraeteDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Geraete;
  /** 1:N „Einsätze": VOLLE Liste — der Block filtert auf diesen Record. */
  einsaetzeList: Einsaetze[];
  /** Zeilen-Klick → overlay.push auf das Einsaetze-Detail (nie der Edit-Dialog). */
  onOpenEinsaetze: (record: Einsaetze) => void;
  /** Kontextuelles „+": öffnet den Einsaetze-Dialog mit diesem Record vorgesetzt. */
  onAddEinsaetze: () => void;
}

export function GeraeteDetails({
  record,
  einsaetzeList,
  onOpenEinsaetze,
  onAddEinsaetze,
}: GeraeteDetailsProps) {
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Bezeichnung" value={record.fields.bezeichnung} format="text" />
        <RecordField label="Gerätetyp" value={record.fields.geraetetyp} format="pill" />
        <RecordField label="Inventarnummer" value={record.fields.inventarnummer} format="text" />
        <RecordField label="Hersteller" value={record.fields.hersteller} format="text" />
        <RecordField label="Modell" value={record.fields.modell} format="text" />
        <RecordField label="Baujahr" value={record.fields.baujahr} format="text" />
        <RecordField label="Letzter Service" value={record.fields.letzter_service} format="date" />
        <RecordField label="Nächster Service" value={record.fields.naechster_service} format="date" />
        <RecordField label="Status" value={record.fields.status} format="pill" />
        <RecordField label="Notizen" value={record.fields.notizen_geraet} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <SatelliteSection
        title="Einsätze"
        items={einsaetzeList.filter(r => Array.isArray(r.fields.geraete) && r.fields.geraete.some((u: unknown) => extractRecordId(u) === record.record_id))}
        map={r => ({ name: r.fields.einsatz_titel ?? 'Einsätze', meta: r.fields.einsatzdatum })}
        onOpen={onOpenEinsaetze}
        onAdd={onAddEinsaetze}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.GERAETE} recordId={record.record_id} />
    </>
  );
}
