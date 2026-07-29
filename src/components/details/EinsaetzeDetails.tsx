import type { Einsaetze, Maengelmelder, Anlagen, Geraete, Mitarbeiter } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';

export interface EinsaetzeDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Einsaetze;
  /** N:1-Ziel „Maengelmelder": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  maengelmelderList: Maengelmelder[];
  /** Klick auf die Maengelmelder-Relation → overlay.push auf dessen Detail. */
  onOpenMaengelmelder?: (record: Maengelmelder) => void;
  /** N:1-Ziel „Anlagen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  anlagenList: Anlagen[];
  /** Klick auf die Anlagen-Relation → overlay.push auf dessen Detail. */
  onOpenAnlagen?: (record: Anlagen) => void;
  /** N:1-Ziel „Geraete": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  geraeteList: Geraete[];
  /** Reserviert — Geraete ist hier nur über ein Mehrfach-Feld verknüpft (Text-Join, keine Einzel-Relation); Übergabe erlaubt, aber ohne Wirkung. */
  onOpenGeraete?: (record: Geraete) => void;
  /** N:1-Ziel „Mitarbeiter": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  mitarbeiterList: Mitarbeiter[];
  /** Reserviert — Mitarbeiter ist hier nur über ein Mehrfach-Feld verknüpft (Text-Join, keine Einzel-Relation); Übergabe erlaubt, aber ohne Wirkung. */
  onOpenMitarbeiter?: (record: Mitarbeiter) => void;
}

export function EinsaetzeDetails({
  record,
  maengelmelderList,
  onOpenMaengelmelder,
  anlagenList,
  onOpenAnlagen,
  geraeteList,
  mitarbeiterList,
}: EinsaetzeDetailsProps) {
  const meldungTarget = maengelmelderList.find(r => r.record_id === extractRecordId(record.fields.meldung));
  const anlageTarget = anlagenList.find(r => r.record_id === extractRecordId(record.fields.anlage));
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Titel des Einsatzes" value={record.fields.einsatz_titel} format="text" />
        <RecordField label="Beschreibung" value={record.fields.einsatz_beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label="Einsatzdatum und -uhrzeit" value={record.fields.einsatzdatum} format="datetime" />
        <RecordField label="Geplante Dauer (Stunden)" value={record.fields.dauer_stunden} format="text" />
        <RecordField label="Eingesetzte Geräte" value={Array.isArray(record.fields.geraete) ? record.fields.geraete.map((u: unknown) => geraeteList.find(t => t.record_id === extractRecordId(u))?.fields.bezeichnung ?? '—').join(', ') : null} format="text" />
        <RecordField label="Eingesetzte Mitarbeiter" value={Array.isArray(record.fields.mitarbeiter) ? record.fields.mitarbeiter.map((u: unknown) => mitarbeiterList.find(t => t.record_id === extractRecordId(u))?.fields.vorname ?? '—').join(', ') : null} format="text" />
        <RecordField label="Status des Einsatzes" value={record.fields.status_einsatz} format="pill" />
        <RecordField label="Abschlussbericht" value={record.fields.abschlussbericht} format="longtext" className="md:col-span-2" />
        <RecordField label="Foto des Einsatzes" className="md:col-span-2">
          {record.fields.foto_einsatz ? (
            <MediaThumbnail src={record.fields.foto_einsatz as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title="Verknüpft" cols={2}>
        <RecordRelation
          label="Zugehörige Meldung"
          name={meldungTarget?.fields.titel ?? '—'}
          meta={[meldungTarget?.fields.melder_telefon, meldungTarget?.fields.melder_email].filter(Boolean).join(' · ') || undefined}
          onClick={meldungTarget && onOpenMaengelmelder ? () => onOpenMaengelmelder!(meldungTarget!) : undefined}
        />
        <RecordRelation
          label="Betroffene Anlage"
          name={anlageTarget?.fields.anlage_name ?? '—'}
          meta={[anlageTarget?.fields.zustaendiger_bereich, anlageTarget?.fields.strasse].filter(Boolean).join(' · ') || undefined}
          onClick={anlageTarget && onOpenAnlagen ? () => onOpenAnlagen!(anlageTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.EINSAETZE} recordId={record.record_id} />
    </>
  );
}
