import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnnouncerContext, type AnnounceOptions } from '../lib/announcer';

const SPEECH_KEY = 'curbside.speech';
const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * Two live regions (assertive + polite) plus optional Web Speech output.
 * Text is cleared and re-set so identical consecutive messages are still announced.
 */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [assertive, setAssertive] = useState('');
  const [polite, setPolite] = useState('');
  const [speechEnabled, setSpeechEnabledState] = useState(() => hasSpeech && localStorage.getItem(SPEECH_KEY) !== 'off');
  const speechRef = useRef(speechEnabled);
  const timers = useRef<number[]>([]);

  const setSpeechEnabled = useCallback((on: boolean) => {
    speechRef.current = on;
    setSpeechEnabledState(on);
    localStorage.setItem(SPEECH_KEY, on ? 'on' : 'off');
    if (!on && hasSpeech) window.speechSynthesis.cancel();
  }, []);

  const announce = useCallback((message: string, opts: AnnounceOptions = {}) => {
    const { politeness = 'assertive', speak = false, interrupt = false } = opts;

    // Spoken alerts go through speechSynthesis; when those are off, the screen reader
    // reads them from the assertive live region instead. Never both, so they don't talk over each other.
    if (speak && speechRef.current && hasSpeech) {
      const synth = window.speechSynthesis;
      if (interrupt) synth.cancel();
      const u = new SpeechSynthesisUtterance(message);
      u.rate = 1.05;
      u.lang = 'en-US';
      synth.speak(u);
      return;
    }

    const set = speak || politeness === 'assertive' ? setAssertive : setPolite;
    set('');
    timers.current.push(window.setTimeout(() => set(message), 50));
  }, []);

  const isSpeaking = useCallback(() => hasSpeech && window.speechSynthesis.speaking, []);

  const value = useMemo(
    () => ({ announce, speechEnabled, setSpeechEnabled, isSpeaking }),
    [announce, speechEnabled, setSpeechEnabled, isSpeaking],
  );

  return (
    <AnnouncerContext.Provider value={value}>
      {children}
      <div className="visually-hidden" aria-live="assertive" aria-atomic="true">
        {assertive}
      </div>
      <div className="visually-hidden" aria-live="polite" aria-atomic="true" role="status">
        {polite}
      </div>
    </AnnouncerContext.Provider>
  );
}
