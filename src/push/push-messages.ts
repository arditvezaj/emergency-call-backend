import { ReportStatus } from '../reports/dto/create-report.dto';

export const PUSH_LANGUAGES = ['sq', 'en', 'sr'] as const;
export type PushLanguage = (typeof PUSH_LANGUAGES)[number];

/** What happened to a report, from the reporter's point of view. */
export type PushEvent = { status: string } | 'message';

interface Texts {
  statuses: Record<string, string>;
  status: (status: string) => string;
  message: string;
  open: string;
}

// Same wording as the app
const TEXTS: Record<PushLanguage, Texts> = {
  en: {
    statuses: {},
    status: (status) => `Your report: ${status}`,
    message: 'New message about your report',
    open: 'Open the app for details.',
  },
  sq: {
    statuses: {
      [ReportStatus.Active]: 'Aktiv',
      [ReportStatus.InProgress]: 'Në proces',
      [ReportStatus.Resolved]: 'Zgjidhur',
      [ReportStatus.Cancelled]: 'Anuluar',
    },
    status: (status) => `Raporti yt: ${status}`,
    message: 'Mesazh i ri për raportin tënd',
    open: 'Hap aplikacionin për detaje.',
  },
  sr: {
    statuses: {
      [ReportStatus.Active]: 'Aktivan',
      [ReportStatus.InProgress]: 'U toku',
      [ReportStatus.Resolved]: 'Rešen',
      [ReportStatus.Cancelled]: 'Otkazano',
    },
    status: (status) => `Vaša prijava: ${status}`,
    message: 'Nova poruka o vašoj prijavi',
    open: 'Otvorite aplikaciju za detalje.',
  },
};

/**
 * The text appears on the lock screen, where others can read it. It therefore
 * never contains the emergency type or the note: that could endanger somebody
 * who reported violence at home.
 */
export function pushText(event: PushEvent, language: string) {
  const texts = TEXTS[language as PushLanguage] ?? TEXTS.sq;
  const title =
    event === 'message'
      ? texts.message
      : texts.status(texts.statuses[event.status] ?? event.status);
  return { title, body: texts.open };
}
