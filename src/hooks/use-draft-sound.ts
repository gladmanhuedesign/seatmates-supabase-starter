import { useEffect, useRef, useState } from "react";

/** Audio is unlocked by the sound button, never by an automatic browser prompt. */
export function useDraftSound(turnKey: string | null) {
  const [enabled, setEnabled] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const lastTurn = useRef<string | null>(turnKey);

  const chime = (audio: AudioContext) => {
    const start = audio.currentTime;
    for (const [offset, frequency] of [[0, 659.25], [0.18, 880]]) {
      if (offset === undefined || frequency === undefined) continue;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.type = "sine";
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0, start + offset);
      volume.gain.linearRampToValueAtTime(0.16, start + offset + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.001, start + offset + 0.35);
      tone.connect(volume);
      volume.connect(audio.destination);
      tone.start(start + offset);
      tone.stop(start + offset + 0.36);
    }
  };

  useEffect(() => {
    const changed = turnKey !== lastTurn.current;
    lastTurn.current = turnKey;
    if (changed && turnKey && enabled && context.current?.state === "running") {
      chime(context.current);
    }
  }, [turnKey, enabled]);

  useEffect(() => () => {
    void context.current?.close().catch(() => {});
    context.current = null;
  }, []);

  const toggle = async () => {
    if (enabled) {
      setEnabled(false);
      return;
    }
    try {
      const audio = context.current ?? new AudioContext();
      context.current = audio;
      await audio.resume();
      if (audio.state !== "running") return false;
      lastTurn.current = turnKey;
      chime(audio);
      setEnabled(true);
    } catch {
      return false;
    }
    return true;
  };

  return { enabled, toggle };
}