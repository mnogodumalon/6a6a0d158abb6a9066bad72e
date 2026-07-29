// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Mitarbeiter {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    personalnummer?: string;
    telefon?: string;
    email?: string;
    funktion?: LookupValue;
    beschaeftigungsart?: LookupValue;
    eintrittsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    notizen?: string;
  };
}

export interface Anlagen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    anlage_name?: string;
    anlage_typ?: LookupValue;
    zustaendiger_bereich?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    ort?: string;
    geo?: GeoLocation; // { lat, long, info }
    beschreibung?: string;
    foto_anlage?: string;
  };
}

export interface Geraete {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    geraetetyp?: LookupValue;
    inventarnummer?: string;
    hersteller?: string;
    modell?: string;
    baujahr?: number;
    letzter_service?: string; // Format: YYYY-MM-DD oder ISO String
    naechster_service?: string; // Format: YYYY-MM-DD oder ISO String
    status?: LookupValue;
    notizen_geraet?: string;
  };
}

export interface Maengelmelder {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    beschreibung_mangel?: string;
    kategorie?: LookupValue;
    prioritaet?: LookupValue;
    anlage?: string; // applookup -> URL zu 'Anlagen' Record
    mangel_strasse?: string;
    mangel_hausnummer?: string;
    mangel_plz?: string;
    mangel_ort?: string;
    foto_mangel?: string;
    melder_vorname?: string;
    melder_nachname?: string;
    melder_telefon?: string;
    melder_email?: string;
    meldedatum?: string; // Format: YYYY-MM-DD oder ISO String
    status_meldung?: LookupValue;
  };
}

export interface Einsaetze {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    einsatz_titel?: string;
    einsatz_beschreibung?: string;
    einsatzdatum?: string; // Format: YYYY-MM-DD oder ISO String
    dauer_stunden?: number;
    meldung?: string; // applookup -> URL zu 'Maengelmelder' Record
    anlage?: string; // applookup -> URL zu 'Anlagen' Record
    geraete?: string;
    mitarbeiter?: string;
    status_einsatz?: LookupValue;
    abschlussbericht?: string;
    foto_einsatz?: string;
  };
}

export const APP_IDS = {
  MITARBEITER: '6a6a0cde40dea5f2990047e2',
  ANLAGEN: '6a6a0ce71785fd359c209842',
  GERAETE: '6a6a0ce8e2613a3af3ea35e2',
  MAENGELMELDER: '6a6a0ce8bbf3e1317013b6e1',
  EINSAETZE: '6a6a0ce990c70b9fd5ecf761',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'mitarbeiter': {
    funktion: [{ key: "vorarbeiter", label: "Vorarbeiter" }, { key: "gaertner", label: "Gärtner" }, { key: "strassenwarter", label: "Straßenwärter" }, { key: "elektriker", label: "Elektriker" }, { key: "schlosser", label: "Schlosser" }, { key: "fahrer", label: "Fahrer" }, { key: "reinigungskraft", label: "Reinigungskraft" }, { key: "sonstiges", label: "Sonstiges" }],
    beschaeftigungsart: [{ key: "vollzeit", label: "Vollzeit" }, { key: "teilzeit", label: "Teilzeit" }, { key: "minijob", label: "Minijob" }, { key: "aushilfe", label: "Aushilfe" }],
  },
  'anlagen': {
    anlage_typ: [{ key: "spielplatz", label: "Spielplatz" }, { key: "gruenanlage", label: "Grünanlage" }, { key: "strasse", label: "Straße" }, { key: "gehweg", label: "Gehweg" }, { key: "gebaeude", label: "Gebäude" }, { key: "bruecke", label: "Brücke" }, { key: "parkplatz", label: "Parkplatz" }, { key: "sportanlage", label: "Sportanlage" }, { key: "sonstiges", label: "Sonstiges" }],
  },
  'geraete': {
    geraetetyp: [{ key: "fahrzeug", label: "Fahrzeug" }, { key: "maehmaschine", label: "Mähmaschine" }, { key: "bagger", label: "Bagger" }, { key: "kehrmaschine", label: "Kehrmaschine" }, { key: "werkzeug", label: "Werkzeug" }, { key: "anhaenger", label: "Anhänger" }, { key: "pumpe", label: "Pumpe" }, { key: "sonstiges", label: "Sonstiges" }],
    status: [{ key: "verfuegbar", label: "Verfügbar" }, { key: "in_wartung", label: "In Wartung" }, { key: "defekt", label: "Defekt" }, { key: "ausgemustert", label: "Ausgemustert" }],
  },
  'maengelmelder': {
    kategorie: [{ key: "vandalismus", label: "Vandalismus" }, { key: "verschleiss", label: "Verschleiß" }, { key: "reinigung", label: "Reinigung" }, { key: "bepflanzung", label: "Bepflanzung" }, { key: "beleuchtung", label: "Beleuchtung" }, { key: "sonstiges", label: "Sonstiges" }, { key: "sicherheitsmangel", label: "Sicherheitsmangel" }],
    prioritaet: [{ key: "niedrig", label: "Niedrig" }, { key: "mittel", label: "Mittel" }, { key: "hoch", label: "Hoch" }, { key: "dringend", label: "Dringend" }],
    status_meldung: [{ key: "neu", label: "Neu" }, { key: "in_bearbeitung", label: "In Bearbeitung" }, { key: "abgeschlossen", label: "Abgeschlossen" }, { key: "abgelehnt", label: "Abgelehnt" }],
  },
  'einsaetze': {
    status_einsatz: [{ key: "geplant", label: "Geplant" }, { key: "in_durchfuehrung", label: "In Durchführung" }, { key: "abgeschlossen", label: "Abgeschlossen" }, { key: "abgebrochen", label: "Abgebrochen" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'mitarbeiter': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'personalnummer': 'string/text',
    'telefon': 'string/tel',
    'email': 'string/email',
    'funktion': 'lookup/select',
    'beschaeftigungsart': 'lookup/radio',
    'eintrittsdatum': 'date/date',
    'notizen': 'string/textarea',
  },
  'anlagen': {
    'anlage_name': 'string/text',
    'anlage_typ': 'lookup/select',
    'zustaendiger_bereich': 'string/text',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'ort': 'string/text',
    'geo': 'geo',
    'beschreibung': 'string/textarea',
    'foto_anlage': 'file',
  },
  'geraete': {
    'bezeichnung': 'string/text',
    'geraetetyp': 'lookup/select',
    'inventarnummer': 'string/text',
    'hersteller': 'string/text',
    'modell': 'string/text',
    'baujahr': 'number',
    'letzter_service': 'date/date',
    'naechster_service': 'date/date',
    'status': 'lookup/radio',
    'notizen_geraet': 'string/textarea',
  },
  'maengelmelder': {
    'titel': 'string/text',
    'beschreibung_mangel': 'string/textarea',
    'kategorie': 'lookup/select',
    'prioritaet': 'lookup/radio',
    'anlage': 'applookup/select',
    'mangel_strasse': 'string/text',
    'mangel_hausnummer': 'string/text',
    'mangel_plz': 'string/text',
    'mangel_ort': 'string/text',
    'foto_mangel': 'file',
    'melder_vorname': 'string/text',
    'melder_nachname': 'string/text',
    'melder_telefon': 'string/tel',
    'melder_email': 'string/email',
    'meldedatum': 'date/date',
    'status_meldung': 'lookup/select',
  },
  'einsaetze': {
    'einsatz_titel': 'string/text',
    'einsatz_beschreibung': 'string/textarea',
    'einsatzdatum': 'date/datetimeminute',
    'dauer_stunden': 'number',
    'meldung': 'applookup/select',
    'anlage': 'applookup/select',
    'geraete': 'multipleapplookup/select',
    'mitarbeiter': 'multipleapplookup/select',
    'status_einsatz': 'lookup/select',
    'abschlussbericht': 'string/textarea',
    'foto_einsatz': 'file',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateMitarbeiter = StripLookup<Mitarbeiter['fields']>;
export type CreateAnlagen = StripLookup<Anlagen['fields']>;
export type CreateGeraete = StripLookup<Geraete['fields']>;
export type CreateMaengelmelder = StripLookup<Maengelmelder['fields']>;
export type CreateEinsaetze = StripLookup<Einsaetze['fields']>;