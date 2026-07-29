/**
 * EinsaetzeDialog — pre-generated create/edit dialog for Einsaetze.
 *
 * Props: open, onClose, onSubmit(fields) => Promise<void>, defaultValues?,
 * recordId? (pass when EDITING — enables the attachments section),
 * maengelmelderList (full hook array — resolves the Maengelmelder applookup),
 * anlagenList (full hook array — resolves the Anlagen applookup),
 * geraeteList (full hook array — resolves the Geraete applookup),
 * mitarbeiterList (full hook array — resolves the Mitarbeiter applookup),
 * enablePhotoScan?, enablePhotoLocation?.
 *
 * defaultValues is SHAPE-TOLERANT and its prop type is the EXPORTED
 * EinsaetzeDialogDefaults — NOT the entity field type: lookup fields accept
 * the bare KEY string (or LookupValue), applookup fields the bare record id
 * (or record URL); the dialog normalizes. Type prefill STATE with the export:
 *  ❌ useState<Partial<Einsaetze['fields']>>({ … })   // LookupValue fields reject string prefills (TS2322)
 *  ✓ useState<EinsaetzeDialogDefaults | undefined>(undefined)
 */
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { Einsaetze, Maengelmelder, Anlagen, Geraete, Mitarbeiter, LookupValue } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { extractRecordId, createRecordUrl, cleanFieldsForApi, extractRecordIds, uploadFile, getUserProfile, LivingAppsService } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ComputedContext } from '@/config/form-enhancements/types';
import { applyFieldOrder, flattenFieldOrder, applyDefaults, evalComputed, numberInputProps, clampNumberValue, classifyComputed, extractApplookupRefs, mergeApplookupRefs, resolveApplookupRef } from '@/config/form-enhancements/types';
import { formEnhancements, computedDeps, computedApplookupRefs } from '@/config/form-enhancements/Einsaetze';
import { AttachmentsSection } from '@/components/AttachmentsSection';
import { Textarea } from '@/components/ui/textarea';
import { Combobox, MultiCombobox } from '@/components/Combobox';
import { MaengelmelderDialog } from '@/components/dialogs/MaengelmelderDialog';
import { AnlagenDialog } from '@/components/dialogs/AnlagenDialog';
import { GeraeteDialog } from '@/components/dialogs/GeraeteDialog';
import { MitarbeiterDialog } from '@/components/dialogs/MitarbeiterDialog';
import { DatePicker } from '@/components/DatePicker';
import { Checkbox } from '@/components/ui/checkbox';
import { IconAlertCircle, IconCamera, IconChevronDown, IconCircleCheck, IconClipboard, IconFileText, IconLoader2, IconPhotoPlus, IconSparkles, IconUpload, IconX } from '@tabler/icons-react';
import { fileToDataUri, extractFromInput, extractPhotoMeta, reverseGeocode, dataUriToBlob } from '@/lib/ai';
import { lookupKey } from '@/lib/formatters';

/** Widened prefill type for EinsaetzeDialog.defaultValues — see file header. */
export type EinsaetzeDialogDefaults = Omit<Einsaetze['fields'], 'status_einsatz'> & {
    status_einsatz?: LookupValue | string;
  };

interface EinsaetzeDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (fields: Einsaetze['fields']) => Promise<void>;
  /** SHAPE-TOLERANT: lookup fields accept the bare key (string) or the
   *  LookupValue object; applookup fields the bare record id or the full
   *  record URL — the dialog normalizes both. */
  defaultValues?: EinsaetzeDialogDefaults;
  /** Record id when editing — enables the attachments section. Omit on create. */
  recordId?: string;
  maengelmelderList: Maengelmelder[];
  anlagenList: Anlagen[];
  geraeteList: Geraete[];
  mitarbeiterList: Mitarbeiter[];
  enablePhotoScan?: boolean;
  enablePhotoLocation?: boolean;
}

// defaultValues are SHAPE-TOLERANT: the dialog resolves bare lookup keys via
// its own options and bare record ids via the field's target app — consumers
// never carry the LookupValue/record-URL shape in their head.
const NORMALIZE_LOOKUPS: Record<string, readonly { key: string; label: string }[]> = {
  status_einsatz: LOOKUP_OPTIONS['einsaetze']?.['status_einsatz'] ?? [],
};
const NORMALIZE_APPLOOKUPS: Record<string, string> = {
  meldung: APP_IDS.MAENGELMELDER,
  anlage: APP_IDS.ANLAGEN,
  geraete: APP_IDS.GERAETE,
  mitarbeiter: APP_IDS.MITARBEITER,
};
function normalizeDefaults(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...values };
  for (const [k, opts] of Object.entries(NORMALIZE_LOOKUPS)) {
    const v = out[k];
    if (typeof v === 'string') out[k] = opts.find(o => o.key === v) ?? { key: v, label: v };
    else if (Array.isArray(v)) out[k] = v.map(x => (typeof x === 'string' ? opts.find(o => o.key === x) ?? { key: x, label: x } : x));
  }
  for (const [k, appId] of Object.entries(NORMALIZE_APPLOOKUPS)) {
    const v = out[k];
    if (typeof v === 'string' && v !== '' && !v.startsWith('http')) out[k] = createRecordUrl(appId, v);
    else if (Array.isArray(v)) out[k] = v.map(x => (typeof x === 'string' && x !== '' && !x.startsWith('http') ? createRecordUrl(appId, x) : x));
  }
  return out;
}

export function EinsaetzeDialog({ open, onClose, onSubmit, defaultValues, recordId, maengelmelderList, anlagenList, geraeteList, mitarbeiterList, enablePhotoScan = true, enablePhotoLocation = true }: EinsaetzeDialogProps) {
  const [fields, setFields] = useState<Partial<Einsaetze['fields']>>({});
  const [saving, setSaving] = useState(false);
  const normalizedDefaults = useMemo<Record<string, unknown> | undefined>(
    () => (defaultValues ? normalizeDefaults(defaultValues as Record<string, unknown>) : undefined),
    [defaultValues],
  );
  // Dirty-tracking: in edit-mode the Speichern button is disabled until the
  // user actually changes something. JSON.stringify is good enough for our
  // fields (plain values + LookupValue objects + string arrays).
  const isDirty = useMemo(() => {
    if (!normalizedDefaults) return true;  // create-mode: always allow submit
    try {
      return JSON.stringify(fields) !== JSON.stringify(normalizedDefaults);
    } catch {
      return true;
    }
  }, [fields, normalizedDefaults]);
  // Inline-Create state for "Maengelmelder" target. The dropdown's
  // "+ Neuer …" option opens a sub-dialog; on submit we POST, add the new
  // record to the local `extraMaengelmelder` list, and select it in
  // the originating Combobox via the captured `createMaengelmelderField`.
  const [createMaengelmelderOpen, setCreateMaengelmelderOpen] = useState(false);
  const [createMaengelmelderInitial, setCreateMaengelmelderInitial] = useState('');
  const [createMaengelmelderField, setCreateMaengelmelderField] = useState<string>('');
  const [extraMaengelmelder, setExtraMaengelmelder] = useState< Maengelmelder[]>([]);
  const maengelmelderListAll = useMemo(
    () => [...maengelmelderList, ...extraMaengelmelder],
    [maengelmelderList, extraMaengelmelder],
  );
  function openCreateMaengelmelder(fieldKey: string, q: string) {
    setCreateMaengelmelderField(fieldKey);
    setCreateMaengelmelderInitial(q);
    setCreateMaengelmelderOpen(true);
  }
  // Inline-Create state for "Anlagen" target. The dropdown's
  // "+ Neuer …" option opens a sub-dialog; on submit we POST, add the new
  // record to the local `extraAnlagen` list, and select it in
  // the originating Combobox via the captured `createAnlagenField`.
  const [createAnlagenOpen, setCreateAnlagenOpen] = useState(false);
  const [createAnlagenInitial, setCreateAnlagenInitial] = useState('');
  const [createAnlagenField, setCreateAnlagenField] = useState<string>('');
  const [extraAnlagen, setExtraAnlagen] = useState< Anlagen[]>([]);
  const anlagenListAll = useMemo(
    () => [...anlagenList, ...extraAnlagen],
    [anlagenList, extraAnlagen],
  );
  function openCreateAnlagen(fieldKey: string, q: string) {
    setCreateAnlagenField(fieldKey);
    setCreateAnlagenInitial(q);
    setCreateAnlagenOpen(true);
  }
  // Inline-Create state for "Geraete" target. The dropdown's
  // "+ Neuer …" option opens a sub-dialog; on submit we POST, add the new
  // record to the local `extraGeraete` list, and select it in
  // the originating Combobox via the captured `createGeraeteField`.
  const [createGeraeteOpen, setCreateGeraeteOpen] = useState(false);
  const [createGeraeteInitial, setCreateGeraeteInitial] = useState('');
  const [createGeraeteField, setCreateGeraeteField] = useState<string>('');
  const [extraGeraete, setExtraGeraete] = useState< Geraete[]>([]);
  const geraeteListAll = useMemo(
    () => [...geraeteList, ...extraGeraete],
    [geraeteList, extraGeraete],
  );
  function openCreateGeraete(fieldKey: string, q: string) {
    setCreateGeraeteField(fieldKey);
    setCreateGeraeteInitial(q);
    setCreateGeraeteOpen(true);
  }
  // Inline-Create state for "Mitarbeiter" target. The dropdown's
  // "+ Neuer …" option opens a sub-dialog; on submit we POST, add the new
  // record to the local `extraMitarbeiter` list, and select it in
  // the originating Combobox via the captured `createMitarbeiterField`.
  const [createMitarbeiterOpen, setCreateMitarbeiterOpen] = useState(false);
  const [createMitarbeiterInitial, setCreateMitarbeiterInitial] = useState('');
  const [createMitarbeiterField, setCreateMitarbeiterField] = useState<string>('');
  const [extraMitarbeiter, setExtraMitarbeiter] = useState< Mitarbeiter[]>([]);
  const mitarbeiterListAll = useMemo(
    () => [...mitarbeiterList, ...extraMitarbeiter],
    [mitarbeiterList, extraMitarbeiter],
  );
  function openCreateMitarbeiter(fieldKey: string, q: string) {
    setCreateMitarbeiterField(fieldKey);
    setCreateMitarbeiterInitial(q);
    setCreateMitarbeiterOpen(true);
  }
  const [showErrors, setShowErrors] = useState(false);
  const REQUIRED_FIELDS = ['einsatz_titel', 'einsatzdatum'] as const;
  const missingRequired = REQUIRED_FIELDS.filter(k => {
    const v = (fields as Record<string, unknown>)[k];
    return v == null || v === '' || (Array.isArray(v) && v.length === 0);
  });
  const [aiOpen, setAiOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanSuccess, setScanSuccess] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [usePersonalInfo, setUsePersonalInfo] = useState(() => {
    try { return localStorage.getItem('ai-use-personal-info') === 'true'; } catch { return false; }
  });
  const [showProfileInfo, setShowProfileInfo] = useState(false);
  const [profileData, setProfileData] = useState<Record<string, unknown> | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [aiText, setAiText] = useState('');

  // Computed-field plumbing. Pure no-op when formEnhancements.computed is {}.
  // The number renderer uses computedValues only as a fallback when the user
  // hasn't typed anything — clearing the input always restores the computation.
  // computedContext exposes applookup list props so { kind: 'applookup', ... }
  // operands can resolve to numeric fields on the target record.
  const computedContext = useMemo<ComputedContext>(() => ({
    lookupLists: {
      'meldung': maengelmelderList,
      'anlage': anlagenList,
      'geraete': geraeteList,
      'mitarbeiter': mitarbeiterList,
    },
  }), [maengelmelderList, anlagenList, geraeteList, mitarbeiterList, ]);
  const computedValues = useMemo<Record<string, number | null>>(() => {
    let out: Record<string, number | null> = {};
    const entries = Object.entries(formEnhancements.computed);
    for (let i = 0; i < 5; i++) {
      const merged: Record<string, unknown> = { ...(fields as Record<string, unknown>) };
      for (const [k, v] of Object.entries(out)) {
        if (v === null) continue;
        const cur = merged[k];
        if (cur === undefined || cur === null || cur === '') merged[k] = v;
      }
      const next: Record<string, number | null> = {};
      let changed = false;
      for (const [key, spec] of entries) {
        const v = evalComputed(spec, merged, computedContext);
        next[key] = v;
        if (v !== out[key]) changed = true;
      }
      out = next;
      if (!changed) break;
    }
    return out;
  }, [fields, computedContext]);

  useEffect(() => {
    if (open) {
      setFields(applyDefaults(normalizedDefaults ?? {}, formEnhancements.defaults) as Partial<Einsaetze['fields']>);
      setPreview(null);
      setScanSuccess(false);
      setAiText('');
      setSubmitError(null);
    }
  }, [open, normalizedDefaults]);
  useEffect(() => {
    try { localStorage.setItem('ai-use-personal-info', String(usePersonalInfo)); } catch {}
  }, [usePersonalInfo]);
  async function handleShowProfileInfo() {
    if (showProfileInfo) { setShowProfileInfo(false); return; }
    setProfileLoading(true);
    try {
      const p = await getUserProfile();
      setProfileData(p);
    } catch {
      setProfileData(null);
    } finally {
      setProfileLoading(false);
      setShowProfileInfo(true);
    }
  }

  // Submit errors surface IN the dialog (it is modal — a banner in the page
  // body would be hidden behind it). A consumer onSubmit that THROWS (the
  // documented "throw to prevent closing" validation pattern) lands here:
  // the dialog stays open, nothing is saved, the message is visible.
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (missingRequired.length > 0) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSubmitError(null);
    try {
      // Fill empty number slots from computed values; user-typed values always win.
      // CRITICAL: only backend-mapped keys may be backfilled. Virtual computeds
      // (sub-agent invents `_netto`, `_bestellung_gesamtbetrag` etc. for the
      // "Berechnungen" display) have no backend counterpart — writing them
      // triggers a 422 from the Living-Apps API ("field does not exist").
      const merged = { ...fields };
      for (const [key, val] of Object.entries(computedValues)) {
        if (val === null) continue;
        if (!backendFieldSet.has(key)) continue;
        const cur = (merged as Record<string, unknown>)[key];
        if (cur === undefined || cur === null || cur === '') {
          (merged as Record<string, unknown>)[key] = val;
        }
      }
      const clean = cleanFieldsForApi(merged, 'einsaetze');
      await onSubmit(clean as Einsaetze['fields']);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error && err.message ? err.message : 'Speichern fehlgeschlagen.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAiExtract(file?: File) {
    if (!file && !aiText.trim()) return;
    setScanning(true);
    setScanSuccess(false);
    try {
      let uri: string | undefined;
      let gps: { latitude: number; longitude: number } | null = null;
      let geoAddr = '';
      const parts: string[] = [];
      if (file) {
        const [dataUri, meta] = await Promise.all([fileToDataUri(file), extractPhotoMeta(file)]);
        uri = dataUri;
        if (file.type.startsWith('image/')) setPreview(uri);
        gps = enablePhotoLocation ? meta?.gps ?? null : null;
        if (gps) {
          geoAddr = await reverseGeocode(gps.latitude, gps.longitude);
          parts.push(`Location coordinates: ${gps.latitude}, ${gps.longitude}`);
          if (geoAddr) parts.push(`Reverse-geocoded address: ${geoAddr}`);
        }
        if (meta?.dateTime) {
          parts.push(`Date taken: ${meta.dateTime.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3')}`);
        }
      }
      const contextParts: string[] = [];
      if (parts.length) {
        contextParts.push(`<photo-metadata>\nThe following metadata was extracted from the photo\'s EXIF data:\n${parts.join('\n')}\n</photo-metadata>`);
      }
      contextParts.push(`<available-records field="meldung" entity="Mängelmelder">\n${JSON.stringify(maengelmelderList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      contextParts.push(`<available-records field="anlage" entity="Anlagen">\n${JSON.stringify(anlagenList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      contextParts.push(`<available-records field="geraete" entity="Geräte">\n${JSON.stringify(geraeteList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      contextParts.push(`<available-records field="mitarbeiter" entity="Mitarbeiter">\n${JSON.stringify(mitarbeiterList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      if (usePersonalInfo) {
        try {
          const profile = await getUserProfile();
          contextParts.push(`<user-profile>\nThe following is the logged-in user\'s personal information. Use this to pre-fill relevant fields like name, email, address, company etc. when appropriate:\n${JSON.stringify(profile, null, 2)}\n</user-profile>`);
        } catch (err) {
          console.warn('Failed to fetch user profile:', err);
        }
      }
      const photoContext = contextParts.length ? contextParts.join('\n') : undefined;
      const schema = `{\n  "einsatz_titel": string | null, // Titel des Einsatzes\n  "einsatz_beschreibung": string | null, // Beschreibung\n  "einsatzdatum": string | null, // YYYY-MM-DDTHH:MM\n  "dauer_stunden": number | null, // Geplante Dauer (Stunden)\n  "meldung": string | null, // Display name from Mängelmelder (see <available-records>)\n  "anlage": string | null, // Display name from Anlagen (see <available-records>)\n  "geraete": string | null, // Display name from Geräte (see <available-records>)\n  "mitarbeiter": string | null, // Display name from Mitarbeiter (see <available-records>)\n  "status_einsatz": LookupValue | null, // Status des Einsatzes (select one key: "geplant" | "in_durchfuehrung" | "abgeschlossen" | "abgebrochen") mapping: geplant=Geplant, in_durchfuehrung=In Durchführung, abgeschlossen=Abgeschlossen, abgebrochen=Abgebrochen\n  "abschlussbericht": string | null, // Abschlussbericht\n}`;
      const raw = await extractFromInput<Record<string, unknown>>(schema, {
        dataUri: uri,
        userText: aiText.trim() || undefined,
        photoContext,
        intent: DIALOG_INTENT,
      });
      setFields(prev => {
        const merged = { ...prev } as Record<string, unknown>;
        function matchName(name: string, candidates: string[]): boolean {
          const n = name.toLowerCase().trim();
          return candidates.some(c => c.toLowerCase().includes(n) || n.includes(c.toLowerCase()));
        }
        const applookupKeys = new Set<string>(["meldung", "anlage", "geraete", "mitarbeiter"]);
        for (const [k, v] of Object.entries(raw)) {
          if (applookupKeys.has(k)) continue;
          if (v != null) merged[k] = v;
        }
        const meldungName = raw['meldung'] as string | null;
        if (meldungName) {
          const meldungMatch = maengelmelderList.find(r => matchName(meldungName!, [String(r.fields.titel ?? '')]));
          if (meldungMatch) merged['meldung'] = createRecordUrl(APP_IDS.MAENGELMELDER, meldungMatch.record_id);
        }
        const anlageName = raw['anlage'] as string | null;
        if (anlageName) {
          const anlageMatch = anlagenList.find(r => matchName(anlageName!, [String(r.fields.anlage_name ?? '')]));
          if (anlageMatch) merged['anlage'] = createRecordUrl(APP_IDS.ANLAGEN, anlageMatch.record_id);
        }
        const geraeteName = raw['geraete'] as string | null;
        if (geraeteName) {
          const geraeteMatch = geraeteList.find(r => matchName(geraeteName!, [String(r.fields.bezeichnung ?? '')]));
          if (geraeteMatch) merged['geraete'] = createRecordUrl(APP_IDS.GERAETE, geraeteMatch.record_id);
        }
        const mitarbeiterName = raw['mitarbeiter'] as string | null;
        if (mitarbeiterName) {
          const mitarbeiterMatch = mitarbeiterList.find(r => matchName(mitarbeiterName!, [[r.fields.vorname ?? '', r.fields.nachname ?? ''].filter(Boolean).join(' ')]));
          if (mitarbeiterMatch) merged['mitarbeiter'] = createRecordUrl(APP_IDS.MITARBEITER, mitarbeiterMatch.record_id);
        }
        return merged as Partial<Einsaetze['fields']>;
      });
      // Upload scanned file to file fields
      if (file && (file.type.startsWith('image/') || file.type === 'application/pdf')) {
        try {
          const blob = dataUriToBlob(uri!);
          const fileUrl = await uploadFile(blob, file.name);
          setFields(prev => ({ ...prev, foto_einsatz: fileUrl }));
        } catch (uploadErr) {
          console.error('File upload failed:', uploadErr);
        }
      }
      setAiText('');
      setScanSuccess(true);
      setTimeout(() => setScanSuccess(false), 3000);
    } catch (err) {
      console.error('Scan fehlgeschlagen:', err);
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setScanning(false);
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) handleAiExtract(f);
    e.target.value = '';
  }

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type.startsWith('image/') || file.type === 'application/pdf')) {
      handleAiExtract(file);
    }
  }, []);

  const DIALOG_INTENT = defaultValues ? 'Einsätze bearbeiten' : 'Einsätze hinzufügen';

  const fieldBlocks: Record<string, React.ReactNode> = {
    'einsatz_titel': (
      <div key="einsatz_titel" className="space-y-1.5">
        <Label htmlFor="einsatz_titel">Titel des Einsatzes <span className="text-destructive" aria-hidden="true">*</span></Label>
        <Input
          id="einsatz_titel"
          placeholder="z. B. Reparatur Spielplatz Nord"
          value={fields.einsatz_titel ?? ''}
          onChange={e => setFields(f => ({ ...f, einsatz_titel: e.target.value }))}
          required
        />
        {showErrors && !fields.einsatz_titel && (
          <p className="text-xs text-destructive mt-1">Pflichtfeld</p>
        )}
      </div>
    ),
    'einsatz_beschreibung': (
      <div key="einsatz_beschreibung" className="space-y-1.5">
        <Label htmlFor="einsatz_beschreibung">Beschreibung</Label>
        <Textarea
          id="einsatz_beschreibung"
          placeholder="Ziel, Schritte, besondere Herausforderungen..."
          value={fields.einsatz_beschreibung ?? ''}
          onChange={e => setFields(f => ({ ...f, einsatz_beschreibung: e.target.value }))}
          rows={3}
        />
      </div>
    ),
    'einsatzdatum': (
      <div key="einsatzdatum" className="space-y-1.5">
        <Label htmlFor="einsatzdatum">Einsatzdatum und -uhrzeit <span className="text-destructive" aria-hidden="true">*</span></Label>
        <DatePicker
          id="einsatzdatum"
          placeholder="Wann und um wie viel Uhr?"
          mode="datetime"
          value={fields.einsatzdatum ?? null}
          onChange={v => setFields(f => ({ ...f, einsatzdatum: v ?? undefined }))}
          required
        />
        {showErrors && !fields.einsatzdatum && (
          <p className="text-xs text-destructive mt-1">Pflichtfeld</p>
        )}
      </div>
    ),
    'dauer_stunden': (
      <div key="dauer_stunden" className="space-y-1.5">
        <Label htmlFor="dauer_stunden">Geplante Dauer (Stunden)</Label>
        <Input
          id="dauer_stunden"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'dauer_stunden')}
          placeholder="z. B. 4"
          value={fields.dauer_stunden !== undefined ? fields.dauer_stunden : (computedValues['dauer_stunden'] ?? '')}
          onChange={e => setFields(f => ({ ...f, dauer_stunden: clampNumberValue(formEnhancements, 'dauer_stunden', e.target.value) }))}
        />
      </div>
    ),
    'meldung': (
      <div key="meldung" className="space-y-1.5">
        <Label htmlFor="meldung">Zugehörige Meldung</Label>
        <Combobox
          id="meldung"
          placeholder="Welche Meldung wird bearbeitet?"
          items={maengelmelderListAll.map(r => ({
            id: r.record_id,
            label: String(r.fields.titel ?? r.record_id),
          }))}
          value={extractRecordId(fields.meldung)}
          onChange={id => setFields(f => ({ ...f, meldung: id ? createRecordUrl(APP_IDS.MAENGELMELDER, id) : undefined }))}
          searchPlaceholder="Suchen…"
          emptyText="Kein Treffer"
          onCreateNew={(q) => openCreateMaengelmelder("meldung", q)}
          createLabel="Neu in Mängelmelder"
        />
      </div>
    ),
    'anlage': (
      <div key="anlage" className="space-y-1.5">
        <Label htmlFor="anlage">Betroffene Anlage</Label>
        <Combobox
          id="anlage"
          placeholder="Wo findet der Einsatz statt?"
          items={anlagenListAll.map(r => ({
            id: r.record_id,
            label: String(r.fields.anlage_name ?? r.record_id),
          }))}
          value={extractRecordId(fields.anlage)}
          onChange={id => setFields(f => ({ ...f, anlage: id ? createRecordUrl(APP_IDS.ANLAGEN, id) : undefined }))}
          searchPlaceholder="Suchen…"
          emptyText="Kein Treffer"
          onCreateNew={(q) => openCreateAnlagen("anlage", q)}
          createLabel="Neu in Anlagen"
        />
      </div>
    ),
    'geraete': (
      <div key="geraete" className="space-y-1.5">
        <Label htmlFor="geraete">Eingesetzte Geräte</Label>
        <MultiCombobox
          id="geraete"
          placeholder="Welche Geräte werden benötigt?"
          items={geraeteListAll.map(r => ({
            id: r.record_id,
            label: String(r.fields.bezeichnung ?? r.record_id),
          }))}
          values={extractRecordIds(fields.geraete)}
          onChange={ids => setFields(f => ({ ...f, geraete: ids.length ? ids.map(id => createRecordUrl(APP_IDS.GERAETE, id)) as any : undefined }))}
          searchPlaceholder="Suchen…"
          emptyText="Kein Treffer"
          onCreateNew={(q) => openCreateGeraete("geraete", q)}
          createLabel="Neu in Geräte"
        />
      </div>
    ),
    'mitarbeiter': (
      <div key="mitarbeiter" className="space-y-1.5">
        <Label htmlFor="mitarbeiter">Eingesetzte Mitarbeiter</Label>
        <MultiCombobox
          id="mitarbeiter"
          placeholder="Welche Mitarbeiter sind beteiligt?"
          items={mitarbeiterListAll.map(r => ({
            id: r.record_id,
            label: String(r.fields.vorname ?? r.record_id),
          }))}
          values={extractRecordIds(fields.mitarbeiter)}
          onChange={ids => setFields(f => ({ ...f, mitarbeiter: ids.length ? ids.map(id => createRecordUrl(APP_IDS.MITARBEITER, id)) as any : undefined }))}
          searchPlaceholder="Suchen…"
          emptyText="Kein Treffer"
          onCreateNew={(q) => openCreateMitarbeiter("mitarbeiter", q)}
          createLabel="Neu in Mitarbeiter"
        />
      </div>
    ),
    'status_einsatz': (
      <div key="status_einsatz" className="space-y-1.5">
        <Label htmlFor="status_einsatz">Status des Einsatzes</Label>
        <div role="radiogroup" className="flex flex-wrap gap-1.5">
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.status_einsatz) === 'geplant'}
            onClick={() => setFields(f => ({ ...f, status_einsatz: (lookupKey(f.status_einsatz) === 'geplant' ? undefined : 'geplant') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.status_einsatz) === 'geplant'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            Geplant
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.status_einsatz) === 'in_durchfuehrung'}
            onClick={() => setFields(f => ({ ...f, status_einsatz: (lookupKey(f.status_einsatz) === 'in_durchfuehrung' ? undefined : 'in_durchfuehrung') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.status_einsatz) === 'in_durchfuehrung'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            In Durchführung
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.status_einsatz) === 'abgeschlossen'}
            onClick={() => setFields(f => ({ ...f, status_einsatz: (lookupKey(f.status_einsatz) === 'abgeschlossen' ? undefined : 'abgeschlossen') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.status_einsatz) === 'abgeschlossen'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            Abgeschlossen
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={lookupKey(fields.status_einsatz) === 'abgebrochen'}
            onClick={() => setFields(f => ({ ...f, status_einsatz: (lookupKey(f.status_einsatz) === 'abgebrochen' ? undefined : 'abgebrochen') as any }))}
            className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              lookupKey(fields.status_einsatz) === 'abgebrochen'
                ? 'bg-foreground text-background border-foreground'
                : 'bg-background text-foreground border-input hover:bg-accent'
            }`}
          >
            Abgebrochen
          </button>
        </div>
      </div>
    ),
    'abschlussbericht': (
      <div key="abschlussbericht" className="space-y-1.5">
        <Label htmlFor="abschlussbericht">Abschlussbericht</Label>
        <Textarea
          id="abschlussbericht"
          placeholder="Ergebnis, durchgeführte Maßnahmen, Besonderheiten..."
          value={fields.abschlussbericht ?? ''}
          onChange={e => setFields(f => ({ ...f, abschlussbericht: e.target.value }))}
          rows={3}
        />
      </div>
    ),
    'foto_einsatz': (
      <div key="foto_einsatz" className="space-y-1.5">
        <Label htmlFor="foto_einsatz">Foto des Einsatzes</Label>
        {fields.foto_einsatz ? (
          <div className="flex items-center gap-3 rounded-lg border p-2">
            <div className="relative h-14 w-14 shrink-0 rounded-md bg-muted overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center">
                <IconFileText size={20} className="text-muted-foreground" />
              </div>
              <img
                src={fields.foto_einsatz}
                alt=""
                className="relative h-full w-full object-cover"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm truncate text-foreground">{fields.foto_einsatz.split("/").pop()}</p>
              <div className="flex gap-2 mt-1">
                <label
                  className="text-xs text-primary hover:underline cursor-pointer"
                >
                  Ändern
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const fileUrl = await uploadFile(file, file.name);
                        setFields(f => ({ ...f, foto_einsatz: fileUrl }));
                      } catch (err) { console.error('Upload failed:', err); }
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => setFields(f => ({ ...f, foto_einsatz: undefined }))}
                >
                  Entfernen
                </button>
              </div>
            </div>
          </div>
        ) : (
          <label
            className="flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-muted-foreground/25 p-4 cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-colors"
          >
            <IconUpload size={20} className="text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Datei hochladen</span>
            <input
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const fileUrl = await uploadFile(file, file.name);
                  setFields(f => ({ ...f, foto_einsatz: fileUrl }));
                } catch (err) { console.error('Upload failed:', err); }
              }}
            />
          </label>
        )}
      </div>
    ),
  };
  const orderedFields = applyFieldOrder(Object.keys(fieldBlocks), formEnhancements.fieldOrder);
  const orderedFieldsKey = orderedFields.map((it) => typeof it === 'string' ? it : it.row.join('+')).join(',');

  // Render-Modell für Computed-Felder:
  //
  //   • BACKEND-FELDER mit computed-Eintrag (z.B. gesamtpreis bei einer
  //     Katzenpension) bleiben als normales Eingabe-Feld stehen. Der Number-
  //     Input nutzt den computed-Wert als Vorschlag, der User kann jederzeit
  //     überschreiben (clearing → restore computed).
  //   • VIRTUELLE computed-Keys (Eintrag in formEnhancements.computed, ABER
  //     kein passendes Backend-Feld in orderedFields) erscheinen NICHT als
  //     Input, sondern unten als kompakte 'Berechnungen'-Übersicht oder als
  //     Inline-Hint unter dem letzten beitragenden Input.
  const FIELD_LABELS: Record<string, string> = {"einsatz_titel": "Titel des Einsatzes", "einsatz_beschreibung": "Beschreibung", "einsatzdatum": "Einsatzdatum und -uhrzeit", "dauer_stunden": "Geplante Dauer (Stunden)", "meldung": "Zugehörige Meldung", "anlage": "Betroffene Anlage", "geraete": "Eingesetzte Geräte", "mitarbeiter": "Eingesetzte Mitarbeiter", "status_einsatz": "Status des Einsatzes", "abschlussbericht": "Abschlussbericht", "foto_einsatz": "Foto des Einsatzes"};
  const CURRENCY_KEYS = new Set<string>([]);
  // Applookup-Referenz-Labels: pro applookup-Feld in dieser Form (ownKey)
  // eine Map { lookupKey: label } für ALLE Felder des Target-Schemas. Wird
  // beim Render-Walk gefiltert auf die in der computed-Formel tatsächlich
  // referenzierten lookupKeys (siehe applookupRefs unten).
  const APPLOOKUP_LABELS: Record<string, Record<string, string>> = {"meldung": {"titel": "Titel der Meldung", "beschreibung_mangel": "Beschreibung des Mangels", "kategorie": "Kategorie", "prioritaet": "Priorität", "anlage": "Betroffene Anlage", "mangel_strasse": "Straße", "mangel_hausnummer": "Hausnummer", "mangel_plz": "Postleitzahl", "mangel_ort": "Ort", "foto_mangel": "Foto des Mangels", "melder_vorname": "Vorname der meldenden Person", "melder_nachname": "Nachname der meldenden Person", "melder_telefon": "Telefon der meldenden Person", "melder_email": "E-Mail der meldenden Person", "meldedatum": "Meldedatum", "status_meldung": "Status der Meldung"}, "anlage": {"anlage_name": "Name der Anlage", "anlage_typ": "Typ / Kategorie", "zustaendiger_bereich": "Zuständiger Bereich", "strasse": "Straße", "hausnummer": "Hausnummer", "plz": "Postleitzahl", "ort": "Ort", "geo": "Standort auf Karte", "beschreibung": "Beschreibung", "foto_anlage": "Foto der Anlage"}, "geraete": {"bezeichnung": "Bezeichnung", "geraetetyp": "Gerätetyp", "inventarnummer": "Inventarnummer", "hersteller": "Hersteller", "modell": "Modell", "baujahr": "Baujahr", "letzter_service": "Letzter Service", "naechster_service": "Nächster Service", "status": "Status", "notizen_geraet": "Notizen"}, "mitarbeiter": {"vorname": "Vorname", "nachname": "Nachname", "personalnummer": "Personalnummer", "telefon": "Telefon", "email": "E-Mail", "funktion": "Funktion / Qualifikation", "beschaeftigungsart": "Beschäftigungsart", "eintrittsdatum": "Eintrittsdatum", "notizen": "Notizen"}};
  const inputFields = useMemo(() => flattenFieldOrder(orderedFields), [orderedFieldsKey]);
  const backendFieldSet = useMemo(() => new Set(inputFields), [inputFields.join(',')]);
  const virtualComputed = useMemo(
    () => Object.fromEntries(
      Object.entries(formEnhancements.computed).filter(([k]) => !backendFieldSet.has(k)),
    ),
    [backendFieldSet],
  );
  const virtualFormEnhancements = useMemo(
    () => ({ ...formEnhancements, computed: virtualComputed }),
    [virtualComputed],
  );
  const computedLayout = useMemo(
    () => classifyComputed(virtualFormEnhancements, inputFields, computedDeps),
    [virtualFormEnhancements, inputFields.join(',')],
  );
  // Applookup-Referenzen: pro ownKey (Lookup-Feld im Form) die Liste der
  // lookupKeys, die in irgendeiner computed-Formel referenziert werden.
  // MODUS-1: aus dem Spec-Tree extrahiert. MODUS-2: aus dem Build-Time-
  // Export computedApplookupRefs (parse-formulas hat Regex-Pairs gesammelt).
  // Pro (ownKey, lookupKey)-Paar nur einmal; pro ownKey können aber mehrere
  // lookupKeys gleichzeitig auftauchen (z.B. einzelpreis UND karten10_preis
  // beim Yoga-Kurs), und alle werden separat als Inline-Hint gerendert.
  const applookupRefs = useMemo(
    () => mergeApplookupRefs(
      extractApplookupRefs(formEnhancements.computed),
      computedApplookupRefs,
    ),
    [],
  );
  function summaryLabel(k: string): string {
    if (FIELD_LABELS[k]) return FIELD_LABELS[k];
    // Leading underscore(s) als Virtual-Marker abstreifen; Unterstriche zu
    // Leerzeichen, jedes Wort kapitalisieren. Umlaute kommen vom Sub-Agent
    // direkt im Key (z. B. `_buchung_dauer_nächte`) — JS/TS/Vite unterstützen
    // Unicode-Identifier nativ, daher keine ASCII-Transliteration nötig.
    return k.replace(/^_+/, '')
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  function formatSummaryValue(k: string, v: unknown): string {
    if (v === undefined || v === null || v === '' || (typeof v === 'number' && !Number.isFinite(v))) return '—';
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isFinite(n)) return String(v);
    // Backend-Feld mit €-Label ODER virtueller Computed-Key, dessen Name nach Geld aussieht.
    const looksLikeCurrency = CURRENCY_KEYS.has(k) || /(?:kosten|preis|betrag|gesamt|netto|brutto|summe|mwst|rabatt|anzahlung|umsatz|saldo)/i.test(k);
    if (looksLikeCurrency) {
      return n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  }

  return (
    <>
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] flex flex-col overflow-hidden p-0 gap-0 max-sm:[&>button]:size-10 max-sm:[&>button]:grid max-sm:[&>button]:place-items-center max-sm:[&>button]:rounded-full max-sm:[&>button]:border max-sm:[&>button]:border-input max-sm:[&>button]:bg-background max-sm:[&>button]:opacity-100 max-sm:[&>button>svg]:size-5">
        <DialogHeader className="px-6 pt-5 pb-3 border-b flex flex-row items-center gap-3 space-y-0">
          <DialogTitle className="flex-1 truncate text-left">{DIALOG_INTENT}</DialogTitle>
          {enablePhotoScan && (
            <button
              type="button"
              onClick={() => setAiOpen(o => !o)}
              aria-expanded={aiOpen}
              aria-controls="ai-fill-panel"
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 max-sm:py-2.5 max-sm:px-4 text-xs font-semibold transition-all mr-7 max-sm:mr-12 shadow-sm ${
                aiOpen
                  ? 'bg-primary text-primary-foreground ring-2 ring-primary/30'
                  : 'bg-primary/10 text-primary border border-primary/30 hover:bg-primary/15 hover:border-primary/50'
              }`}
            >
              <IconSparkles className={`h-3.5 w-3.5 ${aiOpen ? '' : 'text-primary'}`} />
              <span className="hidden sm:inline">KI-Ausfüllen</span>
              <IconChevronDown className={`h-3 w-3 transition-transform ${aiOpen ? 'rotate-180' : ''}`} />
            </button>
          )}
        </DialogHeader>
        {enablePhotoScan && aiOpen && (
          <div id="ai-fill-panel" className="border-b bg-muted/20 px-6 py-4 space-y-3">
            <p className="text-xs text-muted-foreground">Versteht Fotos, Dokumente und Text und füllt alles für dich aus</p>
            <div className="flex items-start gap-2 pl-0.5">
              <Checkbox
                id="ai-use-personal-info"
                checked={usePersonalInfo}
                onCheckedChange={(v) => setUsePersonalInfo(!!v)}
                className="mt-0.5"
              />
              <span className="text-xs text-muted-foreground leading-snug">
                <Label htmlFor="ai-use-personal-info" className="text-xs font-normal text-muted-foreground cursor-pointer inline">
                  KI-Assistent darf zusätzlich Informationen zu meiner Person verwenden
                </Label>
                {' '}
                <button type="button" onClick={handleShowProfileInfo} className="text-xs text-primary hover:underline whitespace-nowrap">
                  {profileLoading ? 'Lade...' : '(mehr Infos)'}
                </button>
              </span>
            </div>
            {showProfileInfo && (
              <div className="rounded-md border bg-muted/50 p-2 text-xs max-h-40 overflow-y-auto">
                <p className="font-medium mb-1">Folgende Infos über dich können von der KI genutzt werden:</p>
                {profileData ? Object.values(profileData).map((v, i) => (
                  <span key={i}>{i > 0 && ", "}{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                )) : (
                  <span className="text-muted-foreground">Profil konnte nicht geladen werden</span>
                )}
              </div>
            )}

            <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFileSelect} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} />

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !scanning && fileInputRef.current?.click()}
              className={`
                relative rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer
                ${scanning
                  ? 'border-primary/40 bg-primary/5'
                  : scanSuccess
                    ? 'border-green-500/40 bg-green-50/50 dark:bg-green-950/20'
                    : dragOver
                      ? 'border-primary bg-primary/10 scale-[1.01]'
                      : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50'
                }
              `}
            >
              {scanning ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <IconLoader2 className="h-7 w-7 text-primary animate-spin" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">KI analysiert...</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Felder werden automatisch ausgefüllt</p>
                  </div>
                </div>
              ) : scanSuccess ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <IconCircleCheck className="h-7 w-7 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-green-700 dark:text-green-400">Felder ausgefüllt!</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Prüfe die Werte und passe sie ggf. an</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-primary/8 flex items-center justify-center">
                    <IconPhotoPlus className="h-7 w-7 text-primary/70" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">Foto oder Dokument hierher ziehen oder auswählen</p>
                  </div>
                </div>
              )}

              {preview && !scanning && (
                <div className="absolute top-2 right-2">
                  <div className="relative group">
                    <img src={preview} alt="" className="h-10 w-10 rounded-md object-cover border shadow-sm" />
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); setPreview(null); }}
                      className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-muted-foreground/80 text-white flex items-center justify-center"
                    >
                      <IconX className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => { e.stopPropagation(); cameraInputRef.current?.click(); }}>
                <IconCamera className="h-3.5 w-3.5 mr-1" />Kamera
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                <IconUpload className="h-3.5 w-3.5 mr-1" />Foto wählen
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => {
                  e.stopPropagation();
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = 'application/pdf,.pdf';
                    fileInputRef.current.click();
                    setTimeout(() => { if (fileInputRef.current) fileInputRef.current.accept = 'image/*,application/pdf'; }, 100);
                  }
                }}>
                <IconFileText className="h-3.5 w-3.5 mr-1" />Dokument
              </Button>
            </div>

            <div className="relative">
              <Textarea
                placeholder="Text eingeben oder einfügen, z.B. Notizen, E-Mails, Beschreibungen..."
                value={aiText}
                onChange={e => {
                  setAiText(e.target.value);
                  const el = e.target;
                  el.style.height = 'auto';
                  el.style.height = Math.min(Math.max(el.scrollHeight, 56), 96) + 'px';
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && aiText.trim() && !scanning) {
                    e.preventDefault();
                    handleAiExtract();
                  }
                }}
                disabled={scanning}
                rows={2}
                className="pr-12 resize-none text-sm overflow-y-auto"
              />
              <button
                type="button"
                className="absolute right-2 top-2 h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                disabled={scanning}
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    if (text) setAiText(prev => prev ? prev + '\n' + text : text);
                  } catch {}
                }}
                title="Paste"
              >
                <IconClipboard className="h-4 w-4" />
              </button>
            </div>
            {aiText.trim() && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full h-9 text-xs"
                disabled={scanning}
                onClick={() => handleAiExtract()}
              >
                <IconSparkles className="h-3.5 w-3.5 mr-1.5" />Analysieren
              </Button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0 min-w-0 max-sm:[&_input]:h-11">
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-4 space-y-4 min-w-0">
            {(() => {
              const renderField = (k: string) => {
                const inlineHints = computedLayout.anchors[k] ?? [];
                const refs = applookupRefs[k] ?? [];
                return (
                  <div key={k} className="space-y-1.5 min-w-0">
                    {fieldBlocks[k]}
                    {refs.map(({ lookupKey }) => {
                      // Show the live numeric value the formula will pull from
                      // the selected lookup target (e.g. "Monatspreis: 34,90 €"
                      // under the Tarif combobox). Hidden while no lookup is
                      // selected or the target field is non-numeric.
                      const v = resolveApplookupRef(k, lookupKey, fields as Record<string, unknown>, computedContext);
                      if (v === null) return null;
                      const lbl = APPLOOKUP_LABELS[k]?.[lookupKey] ?? lookupKey;
                      const text = formatSummaryValue(lookupKey, v);
                      return (
                        <div key={`alh-${k}-${lookupKey}`} className="flex items-center gap-1.5 pl-3 text-xs text-muted-foreground">
                          <span className="text-primary/70">→</span>
                          <span>{lbl}</span>
                          <span className="ml-auto font-medium tabular-nums text-foreground">{text}</span>
                        </div>
                      );
                    })}
                    {inlineHints.map((cKey) => {
                      const v = computedValues[cKey];
                      const text = formatSummaryValue(cKey, v);
                      if (text === '—') return null;
                      return (
                        <div key={cKey} className="flex items-center gap-1.5 pl-3 text-xs text-muted-foreground">
                          <span className="text-primary/70">→</span>
                          <span>{summaryLabel(cKey)}</span>
                          <span className="ml-auto font-medium tabular-nums text-foreground">{text}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              };
              return orderedFields.map((item, idx) => {
                if (typeof item === 'string') return renderField(item);
                const cols = item.cols ?? `repeat(${item.row.length}, minmax(0, 1fr))`;
                return (
                  <div key={`row-${idx}`} className="grid gap-3" style={{ gridTemplateColumns: cols }}>
                    {item.row.map(renderField)}
                  </div>
                );
              });
            })()}
            {(computedLayout.aggregates.length > 0 || computedLayout.finalTotal) && (
              <div className="mt-6 pt-4 border-t border-border space-y-1.5">
                {computedLayout.aggregates.length > 0 && (
                  <dl className="space-y-1.5 pb-2">
                    {computedLayout.aggregates.map((k) => {
                      const userVal = (fields as Record<string, unknown>)[k];
                      const computed = computedValues[k];
                      const v = userVal !== undefined && userVal !== null && userVal !== '' ? userVal : computed;
                      return (
                        <div key={k} className="flex justify-between items-baseline gap-3">
                          <dt className="text-sm text-muted-foreground truncate">{summaryLabel(k)}</dt>
                          <dd className="text-sm font-medium tabular-nums whitespace-nowrap">{formatSummaryValue(k, v)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
                {computedLayout.finalTotal && (() => {
                  const k = computedLayout.finalTotal;
                  const userVal = (fields as Record<string, unknown>)[k];
                  const computed = computedValues[k];
                  const v = userVal !== undefined && userVal !== null && userVal !== '' ? userVal : computed;
                  // Innere Border nur wenn aggregates existieren — sonst hätten wir
                  // zwei direkt aufeinanderfolgende Striche (Outer + Inner) mit nur
                  // einer Aggregat-Zeile dazwischen → zu viel visuelles Rauschen.
                  const sep = computedLayout.aggregates.length > 0 ? 'pt-3 border-t border-border' : 'pt-1';
                  return (
                    <div className={`flex justify-between items-baseline gap-3 ${sep}`}>
                      <span className="text-base font-semibold text-foreground">{summaryLabel(k)}</span>
                      <span className="text-lg font-bold tabular-nums whitespace-nowrap text-foreground">{formatSummaryValue(k, v)}</span>
                    </div>
                  );
                })()}
              </div>
            )}
            {showErrors && missingRequired.length > 0 && (
              <p className="text-xs text-destructive flex items-center gap-1.5" role="alert">
                <IconAlertCircle className="h-3.5 w-3.5 shrink-0" />
                Bitte fülle die markierten Pflichtfelder aus.
              </p>
            )}
            {recordId && (
              <div className="pt-2 border-t border-border">
                <AttachmentsSection appId={APP_IDS.EINSAETZE} recordId={recordId} />
              </div>
            )}
          </div>
          {submitError && (
            <div className="flex items-start gap-2 border-t border-destructive/20 bg-destructive/10 px-6 py-2.5 text-sm text-destructive" role="alert">
              <IconAlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span className="min-w-0 break-words">{submitError}</span>
            </div>
          )}
          <DialogFooter className="sticky bottom-0 border-t bg-background/95 backdrop-blur px-6 py-3 gap-2 max-sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose} className="max-sm:h-12 max-sm:flex-1 max-sm:text-base">Abbrechen</Button>
            <Button
              type="submit"
              className="max-sm:h-12 max-sm:flex-1 max-sm:text-base"
              disabled={saving || !isDirty || (showErrors && missingRequired.length > 0)}
            >
              {saving ? 'Speichern...' : defaultValues ? 'Speichern' : 'Erstellen'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {createMaengelmelderOpen && (
      <MaengelmelderDialog
        open={createMaengelmelderOpen}
        onClose={() => setCreateMaengelmelderOpen(false)}
        onSubmit={async (newFields) => {
          const result = await LivingAppsService.createMaengelmelderEntry(newFields as any) as { id?: string };
          if (result?.id) {
            const newRec = { record_id: result.id, fields: newFields } as unknown as Maengelmelder;
            setExtraMaengelmelder(prev => [...prev, newRec]);
            const url = createRecordUrl(APP_IDS.MAENGELMELDER, result.id);
            setFields(prev => ({ ...prev, [createMaengelmelderField]: url } as any));
          }
          setCreateMaengelmelderOpen(false);
        }}
        defaultValues={createMaengelmelderInitial
          ? ({ titel: createMaengelmelderInitial } as any)
          : undefined}
        anlagenList={anlagenList}
      />
    )}
    {createAnlagenOpen && (
      <AnlagenDialog
        open={createAnlagenOpen}
        onClose={() => setCreateAnlagenOpen(false)}
        onSubmit={async (newFields) => {
          const result = await LivingAppsService.createAnlagenEntry(newFields as any) as { id?: string };
          if (result?.id) {
            const newRec = { record_id: result.id, fields: newFields } as unknown as Anlagen;
            setExtraAnlagen(prev => [...prev, newRec]);
            const url = createRecordUrl(APP_IDS.ANLAGEN, result.id);
            setFields(prev => ({ ...prev, [createAnlagenField]: url } as any));
          }
          setCreateAnlagenOpen(false);
        }}
        defaultValues={createAnlagenInitial
          ? ({ anlage_name: createAnlagenInitial } as any)
          : undefined}
      />
    )}
    {createGeraeteOpen && (
      <GeraeteDialog
        open={createGeraeteOpen}
        onClose={() => setCreateGeraeteOpen(false)}
        onSubmit={async (newFields) => {
          const result = await LivingAppsService.createGeraeteEntry(newFields as any) as { id?: string };
          if (result?.id) {
            const newRec = { record_id: result.id, fields: newFields } as unknown as Geraete;
            setExtraGeraete(prev => [...prev, newRec]);
            const url = createRecordUrl(APP_IDS.GERAETE, result.id);
            setFields(prev => ({ ...prev, [createGeraeteField]: url } as any));
          }
          setCreateGeraeteOpen(false);
        }}
        defaultValues={createGeraeteInitial
          ? ({ bezeichnung: createGeraeteInitial } as any)
          : undefined}
      />
    )}
    {createMitarbeiterOpen && (
      <MitarbeiterDialog
        open={createMitarbeiterOpen}
        onClose={() => setCreateMitarbeiterOpen(false)}
        onSubmit={async (newFields) => {
          const result = await LivingAppsService.createMitarbeiterEntry(newFields as any) as { id?: string };
          if (result?.id) {
            const newRec = { record_id: result.id, fields: newFields } as unknown as Mitarbeiter;
            setExtraMitarbeiter(prev => [...prev, newRec]);
            const url = createRecordUrl(APP_IDS.MITARBEITER, result.id);
            setFields(prev => ({ ...prev, [createMitarbeiterField]: url } as any));
          }
          setCreateMitarbeiterOpen(false);
        }}
        defaultValues={createMitarbeiterInitial
          ? ({ vorname: createMitarbeiterInitial } as any)
          : undefined}
      />
    )}
    </>
  );
}