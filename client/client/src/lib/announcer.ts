import { createContext, useContext } from 'react';

export interface AnnounceOptions {
  /** 'assertive' interrupts the screen reader; use it for guidance and errors. */
  politeness?: 'assertive' | 'polite';
  /** Also speak it aloud with speechSynthesis (when spoken alerts are on). */
  speak?: boolean;
  /** Cancel whatever is being spoken right now. */
  interrupt?: boolean;
}

export interface Announcer {
  announce: (message: string, options?: AnnounceOptions) => void;
  speechEnabled: boolean;
  setSpeechEnabled: (on: boolean) => void;
  isSpeaking: () => boolean;
}

export const AnnouncerContext = createContext<Announcer | null>(null);

export function useAnnouncer(): Announcer {
  const ctx = useContext(AnnouncerContext);
  if (!ctx) throw new Error('useAnnouncer must be used inside <AnnouncerProvider>');
  return ctx;
}
