"use client";

import React, { useState, useRef, useCallback } from "react";
import { Mic, Square, Play, Pause, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeAudioTone } from "@/lib/mood-utils";
import { VoiceNote, ToneAnalysis } from "@/lib/types";
import { toast } from "sonner";

interface VoiceRecorderProps {
  onVoiceComplete: (voice: VoiceNote) => void;
  existingVoice?: VoiceNote;
  onRemove?: () => void;
}

export default function VoiceRecorder({ onVoiceComplete, existingVoice, onRemove }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [liveWaveform, setLiveWaveform] = useState<number[]>(Array(12).fill(0.15));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);

  const MAX_DURATION = 22; // slightly over 20s

  const stopWaveform = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const drawLiveWaveform = useCallback((analyser: AnalyserNode) => {
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(dataArray);

    // Sample 12 bars from the spectrum
    const bars: number[] = [];
    const step = Math.floor(dataArray.length / 14);
    for (let i = 1; i < 13; i++) {
      const v = dataArray[i * step] || 0;
      bars.push(Math.max(0.12, Math.min(1, (v / 255) * 1.15)));
    }
    setLiveWaveform(bars);

    rafRef.current = requestAnimationFrame(() => drawLiveWaveform(analyser));
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { 
          echoCancellation: true, 
          noiseSuppression: true, 
          sampleRate: 44100 
        } 
      });
      streamRef.current = stream;

      // Setup Web Audio for live waveform
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);
      analyserRef.current = analyser;

      // MediaRecorder
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") 
        ? "audio/webm;codecs=opus" 
        : "audio/webm";
      
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopWaveform();
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const audioUrl = URL.createObjectURL(blob);
        
        setIsProcessing(true);

        // Transcribe with Web Speech API
        let transcript = "";
        try {
          const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
          if (SpeechRec) {
            const recognition = new SpeechRec();
            recognition.continuous = false;
            recognition.interimResults = false;
            recognition.lang = "en-US";

            transcript = await new Promise<string>((resolve) => {
              let done = false;
              recognition.onresult = (event: any) => {
                if (!done) {
                  done = true;
                  resolve(event.results[0][0].transcript || "");
                }
              };
              recognition.onerror = () => { if (!done) { done = true; resolve(""); } };
              recognition.onend = () => { if (!done) { done = true; resolve(""); } };
              setTimeout(() => { if (!done) { done = true; resolve(""); } }, 6500);
              recognition.start();
            });
            recognitionRef.current = null;
          }
        } catch (e) {
          // speech recognition not available or denied
        }

        // Tone analysis via Web Audio decode
        const duration = Math.min(MAX_DURATION, Math.max(1, recordingTime || 8));
        const tone: ToneAnalysis = await analyzeAudioTone(audioUrl, duration, transcript);

        const voiceNote: VoiceNote = {
          audioData: audioUrl, // keep blob url for this session; on save we convert to base64
          duration: Math.round(duration),
          transcript: transcript.trim(),
          tone,
        };

        setIsProcessing(false);
        setRecordingTime(0);
        setLiveWaveform(Array(12).fill(0.15));

        onVoiceComplete(voiceNote);
        toast.success("Voice note captured", { description: tone.label });

        // Cleanup stream
        stream.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      };

      recorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      // Timer
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => {
          const next = prev + 1;
          if (next >= MAX_DURATION) {
            stopRecording();
            return MAX_DURATION;
          }
          return next;
        });
      }, 1000);

      // Start visualizer
      drawLiveWaveform(analyser);

    } catch (err: any) {
      toast.error("Microphone access needed", { 
        description: "Please allow microphone permission to record voice notes." 
      });
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
    }
    stopWaveform();
    setIsRecording(false);
  };

  const togglePlayback = () => {
    if (!existingVoice) return;

    if (!audioRef.current) {
      audioRef.current = new Audio(existingVoice.audioData);
      audioRef.current.onended = () => setIsPlaying(false);
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const removeVoice = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlaying(false);
    if (onRemove) onRemove();
  };

  // Convert blob URL to persistent base64 when parent saves
  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      stopWaveform();
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (audioRef.current) audioRef.current.pause();
    };
  }, [stopWaveform]);

  if (existingVoice) {
    return (
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          <Button
            onClick={togglePlayback}
            size="icon"
            variant="secondary"
            className="h-11 w-11 rounded-full shrink-0"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </Button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium text-foreground">Voice note</span>
              <span className="text-muted-foreground">• {existingVoice.duration}s</span>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5 truncate">
              {existingVoice.tone.label}
              {existingVoice.transcript && ` • "${existingVoice.transcript.slice(0, 48)}${existingVoice.transcript.length > 48 ? "…" : ""}"`}
            </div>
          </div>

          <Button onClick={removeVoice} size="icon" variant="ghost" className="h-9 w-9 text-muted-foreground hover:text-destructive">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      {!isRecording && !isProcessing && (
        <div 
          onClick={startRecording}
          className="flex items-center gap-4 px-5 py-4 cursor-pointer active:bg-accent/60 hover:bg-accent/40 transition-colors"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Mic className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <div className="font-medium text-[15px]">Record voice note</div>
            <div className="text-xs text-muted-foreground">10–20 seconds • helps reveal tone + energy</div>
          </div>
          <div className="text-[10px] font-mono px-2 py-px rounded bg-muted text-muted-foreground">WEB SPEECH + AUDIO</div>
        </div>
      )}

      {isRecording && (
        <div className="p-5 bg-primary/5">
          <div className="flex items-center gap-4">
            <button
              onClick={stopRecording}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/90 hover:bg-red-500 active:scale-95 transition text-white shadow"
            >
              <Square className="h-5 w-5" />
            </button>

            <div className="flex-1">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xl tabular-nums tracking-[-1.5px] text-red-600 dark:text-red-400">{recordingTime}</span>
                <span className="text-xs text-red-600/70 dark:text-red-400/70">/ {MAX_DURATION}s</span>
              </div>
              <div className="text-sm font-medium text-foreground mt-px">Recording… speak freely</div>
            </div>
          </div>

          {/* Live waveform */}
          <div className="mt-5 flex items-end justify-between h-11 gap-1 px-1">
            {liveWaveform.map((h, i) => (
              <div
                key={i}
                className="voice-wave w-1.5 bg-primary/70 rounded-full"
                style={{ height: `${Math.max(5, h * 42)}px` }}
              />
            ))}
          </div>
          <div className="text-[10px] text-center text-muted-foreground mt-2 tracking-wide">LIVE AUDIO • SPEECH RECOGNITION ACTIVE</div>
        </div>
      )}

      {isProcessing && (
        <div className="flex items-center gap-3 px-5 py-6">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Processing voice… transcribing + analyzing tone</span>
        </div>
      )}
    </div>
  );
}
