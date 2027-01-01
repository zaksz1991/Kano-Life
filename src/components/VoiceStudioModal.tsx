import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Mic,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  CharacterVoiceRole,
  HAUSA_AUDIO_MANIFEST,
  HausaAudioEntry,
} from '../game/hausaAudioManifest';
import { hausaVoiceEngine } from '../game/hausaVoiceEngine';
import { voiceClipStore, type VoiceClipMeta } from '../game/voiceClipStore';

interface VoiceStudioModalProps {
  onClose: () => void;
}

const ROLE_FILTERS: Array<'ALL' | CharacterVoiceRole> = [
  'ALL',
  'DRIVER',
  'PASSENGER',
  'TRADER',
  'PEDESTRIAN',
  'MECHANIC',
  'NARRATOR',
];

const ROLE_COLORS: Record<CharacterVoiceRole, string> = {
  DRIVER: '#fbbf24',
  PASSENGER: '#38bdf8',
  TRADER: '#fb923c',
  PEDESTRIAN: '#34d399',
  MECHANIC: '#a78bfa',
  NARRATOR: '#f472b6',
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function VoiceStudioModal({ onClose }: VoiceStudioModalProps) {
  const [roleFilter, setRoleFilter] = useState<'ALL' | CharacterVoiceRole>('ALL');
  const [metas, setMetas] = useState<Map<string, VoiceClipMeta>>(() => {
    const map = new Map<string, VoiceClipMeta>();
    for (const m of voiceClipStore.listMetas()) map.set(m.dialogueId, m);
    return map;
  });
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    void voiceClipStore.hydrate();
    const refresh = () => {
      const next = new Map<string, VoiceClipMeta>();
      for (const m of voiceClipStore.listMetas()) next.set(m.dialogueId, m);
      setMetas(next);
    };
    refresh();
    return voiceClipStore.subscribe(refresh);
  }, []);

  useEffect(() => {
    return () => {
      stopActiveRecording(false);
      hausaVoiceEngine.stop();
    };
  }, []);

  const filteredEntries = useMemo(() => {
    if (roleFilter === 'ALL') return HAUSA_AUDIO_MANIFEST;
    return HAUSA_AUDIO_MANIFEST.filter((e) => e.role === roleFilter);
  }, [roleFilter]);

  const recordedCount = metas.size;
  const totalCount = HAUSA_AUDIO_MANIFEST.length;

  const stopActiveRecording = (save: boolean) => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      if (!save) {
        rec.onstop = null;
      }
      try {
        rec.stop();
      } catch {
        // Ignore stop errors
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (!save) {
      setRecordingId(null);
      setRecordSeconds(0);
    }
  };

  const handleStartRecord = async (entry: HausaAudioEntry) => {
    if (recordingId === entry.id) {
      stopActiveRecording(true);
      return;
    }
    stopActiveRecording(false);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusMessage('Microphone recording is not available in this browser. Use Upload Audio instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalBlob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        setRecordingId(null);
        setRecordSeconds(0);
        if (finalBlob.size > 256) {
          const ext = (recorder.mimeType || '').includes('ogg') ? 'ogg' : (recorder.mimeType || '').includes('mp4') ? 'm4a' : 'webm';
          void voiceClipStore.saveClip(entry.id, finalBlob, `${entry.id}.${ext}`).then(() => {
            hausaVoiceEngine.clearMissingPath(entry.audioPath);
            setStatusMessage(`Saved recording for "${entry.hausa}". It now plays live in-game.`);
          });
        } else {
          setStatusMessage('Recording was too short — please try again.');
        }
      };

      recorderRef.current = recorder;
      setRecordingId(entry.id);
      setRecordSeconds(0);
      setStatusMessage(`Recording "${entry.hausa}"… tap Stop when done.`);
      recorder.start();
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => Number((s + 0.1).toFixed(1)));
      }, 100);
    } catch {
      setStatusMessage('Microphone permission denied. Allow mic access or upload an MP3/WAV file.');
    }
  };

  const handleUploadFile = async (entry: HausaAudioEntry, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|webm)$/i.test(file.name)) {
      setStatusMessage('Please pick an audio file (.mp3, .wav, .ogg, .m4a, or .webm).');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setStatusMessage('Audio clip is larger than 6 MB. Trim it down to under 10 seconds.');
      return;
    }
    await voiceClipStore.saveClip(entry.id, file, file.name);
    hausaVoiceEngine.clearMissingPath(entry.audioPath);
    setStatusMessage(`Imported "${file.name}" for ${entry.id}. Ready to play in Kano!`);
  };

  const handlePreview = (entry: HausaAudioEntry) => {
    hausaVoiceEngine.unlock();
    hausaVoiceEngine.setSettings({ enabled: true, muted: false, subtitlesEnabled: true });
    setPlayingId(entry.id);
    const res = hausaVoiceEngine.playById(entry.id, {
      onEnd: () => setPlayingId((cur) => (cur === entry.id ? null : cur)),
    });
    if (res === 'subtitle-only') {
      setStatusMessage(`No audio clip saved yet for ${entry.id} — record or upload one to hear it.`);
      window.setTimeout(() => setPlayingId((cur) => (cur === entry.id ? null : cur)), 1200);
    }
  };

  const handleExportClip = async (entry: HausaAudioEntry) => {
    const blob = await voiceClipStore.getBlob(entry.id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const meta = metas.get(entry.id);
    const ext = meta?.fileName.split('.').pop() || 'webm';
    a.download = `${entry.id}.${ext}`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDelete = async (entry: HausaAudioEntry) => {
    await voiceClipStore.deleteClip(entry.id);
    setStatusMessage(`Removed custom clip for ${entry.id}.`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75">
      <div className="w-full max-w-2xl max-h-[90dvh] rounded-2xl bg-[#101018] border border-[#fbbf24]/35 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#1d1712] border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#fbbf24]/18 border border-[#fbbf24]/40 flex items-center justify-center shrink-0">
              <Mic className="w-4.5 h-4.5 text-[#fbbf24]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#fef9c3] truncate">
                Hausa Voice Studio
              </h2>
              <p className="text-[11px] text-white/65 truncate">
                Record or upload real actor clips · {recordedCount}/{totalCount} custom voices saved
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Voice Studio"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status notice */}
        {statusMessage && (
          <div className="px-4 py-2 bg-[#fbbf24]/12 border-b border-[#fbbf24]/25 text-[11px] font-semibold text-[#fef08a] flex items-center justify-between gap-2">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-white/60 hover:text-white text-[10px] shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Role filter row */}
        <div className="px-3 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
          {ROLE_FILTERS.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold tracking-wide uppercase whitespace-nowrap transition-colors ${
                roleFilter === role
                  ? 'bg-[#fbbf24] text-[#120d0a]'
                  : 'bg-white/8 text-white/75 hover:bg-white/14'
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        {/* Line list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredEntries.map((entry) => {
            const meta = metas.get(entry.id);
            const isRec = recordingId === entry.id;
            const isPlaying = playingId === entry.id;
            const accent = ROLE_COLORS[entry.role];

            return (
              <div
                key={entry.id}
                className="rounded-xl p-3 bg-white/[0.04] border border-white/10 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: `${accent}24`, color: accent }}
                      >
                        {entry.role}
                      </span>
                      <span className="text-[10px] text-white/45 font-mono-num">
                        {entry.id}
                      </span>
                      {meta && (
                        <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-[#6ee7b7]">
                          <CheckCircle2 className="w-3 h-3" />
                          Saved ({formatSize(meta.sizeBytes)})
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-extrabold text-[#fef9c3] mt-1 leading-snug">
                      “{entry.hausa}”
                    </p>
                    <p className="text-[11px] text-white/65 leading-snug">{entry.english}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleStartRecord(entry)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors ${
                      isRec
                        ? 'bg-[#ef4444] text-white'
                        : 'bg-[#f59e0b]/20 hover:bg-[#f59e0b]/35 text-[#fde68a] border border-[#f59e0b]/40'
                    }`}
                  >
                    {isRec ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        <span>Stop · {recordSeconds.toFixed(1)}s</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3 h-3" />
                        <span>{meta ? 'Re-record' : 'Record'}</span>
                      </>
                    )}
                  </button>

                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white/8 hover:bg-white/15 text-white border border-white/15 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                      className="hidden"
                      onChange={(e) => {
                        void handleUploadFile(entry, e.target.files?.[0] ?? null);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => handlePreview(entry)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                      isPlaying
                        ? 'bg-[#10b981] text-[#052e16] border-[#6ee7b7]'
                        : 'bg-white/8 hover:bg-white/15 text-white/90 border-white/15'
                    }`}
                  >
                    {isPlaying ? <Volume2 className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>Test</span>
                  </button>

                  {meta && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleExportClip(entry)}
                        title="Download clip file"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold bg-white/8 hover:bg-white/15 text-[#7dd3fc] border border-white/15"
                      >
                        <Download className="w-3 h-3" />
                        <span className="hidden sm:inline">Save File</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(entry)}
                        title="Delete custom clip"
                        className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#ef4444]/15 hover:bg-[#ef4444]/30 text-[#fca5a5] border border-[#ef4444]/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer tip */}
        <div className="px-4 py-2.5 bg-[#0b0b12] border-t border-white/10 flex items-center justify-between gap-2 text-[10px] text-white/55">
          <span>Clips save offline in this browser and play automatically over subtitles.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#fbbf24] hover:bg-[#fcd34d] text-[#120d0a] font-extrabold text-[11px] shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
