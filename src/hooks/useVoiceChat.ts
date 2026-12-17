import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

interface UseVoiceChatOptions {
  onFinalTranscript: (transcript: string) => void;
  onInterimTranscript?: (transcript: string) => void;
}

export function useVoiceChat({
  onFinalTranscript,
  onInterimTranscript,
}: UseVoiceChatOptions) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceModeAutoSpeak, setVoiceModeAutoSpeak] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number>(0);
  const onFinalRef = useRef(onFinalTranscript);
  const onInterimRef = useRef(onInterimTranscript);

  onFinalRef.current = onFinalTranscript;
  onInterimRef.current = onInterimTranscript;

  const stopAudioMeter = useCallback(() => {
    if (levelRafRef.current) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = 0;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already stopped recognition
      }
      recognitionRef.current = null;
    }
    stopAudioMeter();
    setIsListening(false);
    setInterimText('');
  }, [stopAudioMeter]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, []);

  const speakText = useCallback((text: string, messageId?: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNotice('Speech synthesis is unavailable in this browser.');
      return;
    }
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (!cleaned) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.rate = 1.04;
    utterance.pitch = 1.0;

    setSpeakingMessageId(messageId ?? 'active');
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);

    window.speechSynthesis.speak(utterance);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);

      const update = () => {
        analyser.getByteFrequencyData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i += 1) {
          sum += bins[i];
        }
        const avg = sum / Math.max(1, bins.length);
        setAudioLevel(Math.min(1, avg / 90));
        levelRafRef.current = requestAnimationFrame(update);
      };
      levelRafRef.current = requestAnimationFrame(update);
    } catch {
      // Microphone visualization is optional; SpeechRecognition handles capture
    }
  }, []);

  const startListening = useCallback(() => {
    setVoiceNotice('');
    stopSpeaking();

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setVoiceNotice(
        'Live voice dictation is unavailable in this browser engine. Type a message or enable Voice Mode to hear spoken replies.'
      );
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      let latestFinal = '';

      recognition.onresult = (event) => {
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalChunk += text;
          } else {
            interim += text;
          }
        }
        if (interim) {
          setInterimText(interim.trim());
          onInterimRef.current?.(interim.trim());
        }
        if (finalChunk.trim()) {
          latestFinal = `${latestFinal} ${finalChunk}`.trim();
          setInterimText(latestFinal);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceNotice(
            'Microphone access was blocked. Allow microphone permission to send voice messages.'
          );
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setVoiceNotice(`Voice capture stopped (${event.error}).`);
        }
        stopListening();
      };

      recognition.onend = () => {
        const toSend = latestFinal.trim();
        stopAudioMeter();
        recognitionRef.current = null;
        setIsListening(false);
        setInterimText('');
        if (toSend) {
          onFinalRef.current(toSend);
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
      void startAudioMeter();
    } catch {
      stopListening();
      setVoiceNotice('Could not start voice dictation.');
    }
  }, [startAudioMeter, stopAudioMeter, stopListening, stopSpeaking]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    isListening,
    interimText,
    audioLevel,
    voiceModeAutoSpeak,
    setVoiceModeAutoSpeak,
    speakingMessageId,
    voiceNotice,
    clearVoiceNotice: () => setVoiceNotice(''),
    toggleListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
