import type { Einsaetze, Maengelmelder, Anlagen, Geraete, Mitarbeiter } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { APP_IDS } from '@/types/app';
import { AttachmentsSection } from '@/components/AttachmentsSection';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';
import { Badge } from '@/components/ui/badge';
import { IconPencil, IconFileText } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function formatDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

interface EinsaetzeViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Einsaetze | null;
  onEdit: (record: Einsaetze) => void;
  maengelmelderList: Maengelmelder[];
  anlagenList: Anlagen[];
  geraeteList: Geraete[];
  mitarbeiterList: Mitarbeiter[];
}

export function EinsaetzeViewDialog({ open, onClose, record, onEdit, maengelmelderList, anlagenList, geraeteList, mitarbeiterList }: EinsaetzeViewDialogProps) {
  function getMaengelmelderDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return maengelmelderList.find(r => r.record_id === id)?.fields.titel ?? '—';
  }

  function getAnlagenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return anlagenList.find(r => r.record_id === id)?.fields.anlage_name ?? '—';
  }

  function getGeraeteDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return geraeteList.find(r => r.record_id === id)?.fields.bezeichnung ?? '—';
  }

  function getMitarbeiterDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return mitarbeiterList.find(r => r.record_id === id)?.fields.vorname ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Einsätze anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Titel des Einsatzes</Label>
            <p className="text-sm">{record.fields.einsatz_titel ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Beschreibung</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.einsatz_beschreibung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Einsatzdatum und -uhrzeit</Label>
            <p className="text-sm">{formatDate(record.fields.einsatzdatum)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Geplante Dauer (Stunden)</Label>
            <p className="text-sm">{record.fields.dauer_stunden ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zugehörige Meldung</Label>
            <p className="text-sm">{getMaengelmelderDisplayName(record.fields.meldung)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Betroffene Anlage</Label>
            <p className="text-sm">{getAnlagenDisplayName(record.fields.anlage)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Eingesetzte Geräte</Label>
            {Array.isArray(record.fields.geraete) && record.fields.geraete.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {record.fields.geraete.map((url: any, i: number) => (
                  <span key={i} className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{getGeraeteDisplayName(url)}</span>
                ))}
              </div>
            ) : <p className="text-sm">—</p>}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Eingesetzte Mitarbeiter</Label>
            {Array.isArray(record.fields.mitarbeiter) && record.fields.mitarbeiter.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {record.fields.mitarbeiter.map((url: any, i: number) => (
                  <span key={i} className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{getMitarbeiterDisplayName(url)}</span>
                ))}
              </div>
            ) : <p className="text-sm">—</p>}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Status des Einsatzes</Label>
            <Badge variant="secondary">{record.fields.status_einsatz?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Abschlussbericht</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.abschlussbericht ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Foto des Einsatzes</Label>
            {record.fields.foto_einsatz ? (
              <MediaThumbnail src={record.fields.foto_einsatz} fit="contain" className="w-full rounded-lg border" />
            ) : <p className="text-sm text-muted-foreground">—</p>}
          </div>
          <div className="pt-2 border-t border-border">
            <AttachmentsSection appId={APP_IDS.EINSAETZE} recordId={record.record_id} readOnly />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}