/**
 * IndexedDB storage for custom recorded or uploaded Hausa character voice clips.
 * Allows voice actors or the creator to record directly via mic or import
 * .mp3 / .wav / .ogg / .m4a files for any line in HAUSA_AUDIO_MANIFEST.
 * Clips persist offline in the browser and override bundled paths automatically.
 */

const DB_NAME = 'kano-run-voice-clips-v1';
const DB_VERSION = 1;
const STORE_NAME = 'clips';

export interface StoredVoiceClip {
  dialogueId: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  updatedAt: number;
  blob: Blob;
}

export interface VoiceClipMeta {
  dialogueId: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  updatedAt: number;
}

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'dialogueId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

class VoiceClipStore {
  private urlCache = new Map<string, string>();
  private metaCache = new Map<string, VoiceClipMeta>();
  private hydrated = false;
  private hydratePromise: Promise<void> | null = null;
  private listeners = new Set<() => void>();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.listeners.forEach((cb) => cb());
  }

  public async hydrate(): Promise<void> {
    if (this.hydrated || typeof window === 'undefined') return;
    if (this.hydratePromise) return this.hydratePromise;

    this.hydratePromise = (async () => {
      const db = await openDb();
      if (!db) {
        this.hydrated = true;
        return;
      }
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.getAll();
          req.onsuccess = () => {
            const rows = (req.result as StoredVoiceClip[]) || [];
            for (const row of rows) {
              if (!row?.dialogueId || !(row.blob instanceof Blob)) continue;
              const prevUrl = this.urlCache.get(row.dialogueId);
              if (prevUrl) {
                try {
                  URL.revokeObjectURL(prevUrl);
                } catch {
                  // Ignore revoke errors
                }
              }
              this.urlCache.set(row.dialogueId, URL.createObjectURL(row.blob));
              this.metaCache.set(row.dialogueId, {
                dialogueId: row.dialogueId,
                mimeType: row.mimeType,
                fileName: row.fileName,
                sizeBytes: row.sizeBytes,
                updatedAt: row.updatedAt,
              });
            }
            this.hydrated = true;
            this.emit();
            resolve();
          };
          req.onerror = () => {
            this.hydrated = true;
            resolve();
          };
        } catch {
          this.hydrated = true;
          resolve();
        }
      });
    })();

    return this.hydratePromise;
  }

  public getCustomUrl(dialogueId: string): string | undefined {
    return this.urlCache.get(dialogueId);
  }

  public getMeta(dialogueId: string): VoiceClipMeta | undefined {
    return this.metaCache.get(dialogueId);
  }

  public listMetas(): VoiceClipMeta[] {
    return Array.from(this.metaCache.values());
  }

  public getRecordedCount(): number {
    return this.metaCache.size;
  }

  public async saveClip(dialogueId: string, blob: Blob, fileName?: string): Promise<VoiceClipMeta> {
    const record: StoredVoiceClip = {
      dialogueId,
      mimeType: blob.type || 'audio/webm',
      fileName: fileName || `${dialogueId}.webm`,
      sizeBytes: blob.size,
      updatedAt: Date.now(),
      blob,
    };

    const prevUrl = this.urlCache.get(dialogueId);
    if (prevUrl) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch {
        // Ignore revoke errors
      }
    }

    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      this.urlCache.set(dialogueId, URL.createObjectURL(blob));
    }

    const meta: VoiceClipMeta = {
      dialogueId: record.dialogueId,
      mimeType: record.mimeType,
      fileName: record.fileName,
      sizeBytes: record.sizeBytes,
      updatedAt: record.updatedAt,
    };
    this.metaCache.set(dialogueId, meta);
    this.emit();

    const db = await openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }

    return meta;
  }

  public async getBlob(dialogueId: string): Promise<Blob | null> {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(dialogueId);
        req.onsuccess = () => {
          const row = req.result as StoredVoiceClip | undefined;
          resolve(row?.blob ?? null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  public async deleteClip(dialogueId: string): Promise<void> {
    const prevUrl = this.urlCache.get(dialogueId);
    if (prevUrl) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch {
        // Ignore revoke errors
      }
      this.urlCache.delete(dialogueId);
    }
    this.metaCache.delete(dialogueId);
    this.emit();

    const db = await openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(dialogueId);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  }
}

export const voiceClipStore = new VoiceClipStore();
