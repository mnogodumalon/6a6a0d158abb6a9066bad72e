import type { Einsaetze, Maengelmelder } from './app';

export type EnrichedMaengelmelder = Maengelmelder & {
  anlageName: string;
};

export type EnrichedEinsaetze = Einsaetze & {
  meldungName: string;
  anlageName: string;
  geraeteName: string;
  mitarbeiterName: string;
};
