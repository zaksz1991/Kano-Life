/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Folder,
  FolderOpen,
  HardDrive,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteCustomModel,
  getModelOptimizationRating,
  listCustomModels,
  saveCustomModel,
  type StoredCustomModelMeta,
} from '../game/customModelStore';
import {
  clearDriveToken,
  connectGoogleDrive,
  downloadDriveFileBlob,
  DriveAuthError,
  extractDriveFileId,
  findDriveModelsFolders,
  formatDriveFileSize,
  getCachedDriveToken,
  getDriveFileMetadata,
  initDriveAuth,
  is3DModelFile,
  isDriveFolder,
  isPreviewableGlb,
  KANO_LIFESTYLE_SLOTS,
  listDrive3DModelFiles,
  listDriveFilesInFolder,
  SHARED_MODELS_LINK_DEFAULT,
  suggestLifestyleSlot,
  type DriveFileItem,
} from '../game/drive';

interface DriveModelsModalProps {
  onClose: () => void;
}

interface PreviewStats {
  name: string;
  meshes: number;
  triangles: number;
  byteSize: number;
  sizeText: string;
  dims: string;
}

function ModelPreviewCanvas({
  blob,
  fileName,
  onStats,
}: {
  blob: Blob;
  fileName: string;
  onStats: (s: PreviewStats | null, err?: string) => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;
    let rafId = 0;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth || 320, el.clientHeight || 220);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, (el.clientWidth || 320) / (el.clientHeight || 220), 0.05, 200);
    camera.position.set(2.4, 1.8, 3.2);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x3f2e21, 1.25);
    const key = new THREE.DirectionalLight(0xfff4d6, 1.85);
    key.position.set(4, 6, 4);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.75);
    rim.position.set(-4, 3, -4);
    scene.add(hemi, key, rim);

    const grid = new THREE.GridHelper(6, 12, 0xfbbf24, 0x334155);
    scene.add(grid);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const objectUrl = URL.createObjectURL(blob);
    const loader = new GLTFLoader();
    loader.load(
      objectUrl,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const rawSize = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(rawSize);
        box.getCenter(center);

        const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
        const normScale = 2.0 / maxDim;
        root.scale.setScalar(normScale);
        root.position.set(-center.x * normScale, -box.min.y * normScale, -center.z * normScale);
        pivot.add(root);

        let meshes = 0;
        let triangles = 0;
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            meshes += 1;
            const g = obj.geometry;
            if (g.index) triangles += Math.floor(g.index.count / 3);
            else if (g.attributes.position) triangles += Math.floor(g.attributes.position.count / 3);
          }
        });

        camera.position.set(2.3, 1.5, 2.8);
        camera.lookAt(0, 0.7, 0);

        onStats({
          name: fileName,
          meshes,
          triangles,
          byteSize: blob.size,
          sizeText: `${(blob.size / (1024 * 1024)).toFixed(2)} MB`,
          dims: `${rawSize.x.toFixed(2)}×${rawSize.y.toFixed(2)}×${rawSize.z.toFixed(2)}m`,
        });

        const tick = () => {
          if (disposed) return;
          pivot.rotation.y += 0.008;
          renderer.render(scene, camera);
          rafId = window.requestAnimationFrame(tick);
        };
        tick();
      },
      undefined,
      (err) => {
        if (!disposed) {
          onStats(null, err instanceof Error ? err.message : 'Failed to parse GLB/GLTF file.');
        }
      },
    );

    const handleResize = () => {
      if (disposed || !el) return;
      const w = el.clientWidth || 320;
      const h = el.clientHeight || 220;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      URL.revokeObjectURL(objectUrl);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
    };
  }, [blob, fileName, onStats]);

  return <div ref={mountRef} className="w-full h-56 rounded-xl overflow-hidden bg-[#0a0f1c] border border-[#fbbf24]/35" />;
}

export function DriveModelsModal({ onClose }: DriveModelsModalProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'drive' | 'slots'>('drive');
  const [loadingList, setLoadingList] = useState(false);
  const [folders, setFolders] = useState<DriveFileItem[]>([]);
  const [activeFolder, setActiveFolder] = useState<DriveFileItem | null>(null);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [all3dFiles, setAll3dFiles] = useState<DriveFileItem[]>([]);

  const [linkInput, setLinkInput] = useState(SHARED_MODELS_LINK_DEFAULT);
  const [inspectBusy, setInspectBusy] = useState(false);

  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewFile, setPreviewFile] = useState<DriveFileItem | null>(null);
  const [previewSource, setPreviewSource] = useState<'drive' | 'local'>('drive');
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewStats, setPreviewStats] = useState<PreviewStats | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('karota-officer');
  const [installing, setInstalling] = useState(false);
  const [installedMap, setInstalledMap] = useState<Record<string, StoredCustomModelMeta>>({});
  const [confirmRemoveSlot, setConfirmRemoveSlot] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const localUploadRef = useRef<HTMLInputElement | null>(null);

  const refreshInstalled = useCallback(async () => {
    const list = await listCustomModels();
    const map: Record<string, StoredCustomModelMeta> = {};
    for (const m of list) map[m.slotId] = m;
    setInstalledMap(map);
  }, []);

  useEffect(() => {
    void refreshInstalled();
  }, [refreshInstalled]);

  const loadDriveWorkspace = useCallback(async (accessToken: string) => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const [modelFolders, globalModels] = await Promise.all([
        findDriveModelsFolders(accessToken),
        listDrive3DModelFiles(accessToken),
      ]);
      setFolders(modelFolders);
      setAll3dFiles(globalModels);
      if (modelFolders.length > 0) {
        const first = modelFolders[0];
        setActiveFolder(first);
        const inside = await listDriveFilesInFolder(accessToken, first.id);
        setFiles(inside);
      } else {
        setActiveFolder(null);
        setFiles(globalModels);
      }
    } catch (err) {
      if (err instanceof DriveAuthError && err.status === 401) {
        setNeedsAuth(true);
        setToken(null);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read Google Drive.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    const existing = getCachedDriveToken();
    if (existing) {
      setToken(existing);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      void loadDriveWorkspace(existing);
      return;
    }
    const unsub = initDriveAuth(
      (user, accessToken) => {
        setAuthUser(user);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void loadDriveWorkspace(accessToken);
      },
      () => {
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsub;
  }, [loadDriveWorkspace]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMsg(null);
    try {
      const { user, accessToken } = await connectGoogleDrive();
      setAuthUser(user);
      setToken(accessToken);
      setNeedsAuth(false);
      await loadDriveWorkspace(accessToken);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleOpenFolder = async (folder: DriveFileItem) => {
    if (!token) return;
    setActiveFolder(folder);
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const inside = await listDriveFilesInFolder(token, folder.id);
      setFiles(inside);
    } catch (err) {
      if (err instanceof DriveAuthError && err.status === 401) {
        setNeedsAuth(true);
        setToken(null);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Could not open folder.');
    } finally {
      setLoadingList(false);
    }
  };

  const handlePreviewModel = async (item: DriveFileItem) => {
    if (!token) return;
    setPreviewBusy(true);
    setPreviewStats(null);
    setPreviewFile(item);
    setPreviewSource('drive');
    setPreviewBlob(null);
    setErrorMsg(null);
    setStatusMsg(null);
    const guessed = suggestLifestyleSlot(item.name);
    if (guessed) setSelectedSlotId(guessed.id);
    try {
      const blob = await downloadDriveFileBlob(token, item.id);
      setPreviewBlob(blob);
    } catch (err) {
      if (err instanceof DriveAuthError && err.status === 401) {
        setNeedsAuth(true);
        setToken(null);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Could not download model preview.');
    } finally {
      setPreviewBusy(false);
    }
  };

  const handleLocalFileSelected = (file: File) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setPreviewStats(null);
    setPreviewSource('local');
    setPreviewFile({
      id: `local-${Date.now()}`,
      name: file.name,
      mimeType: file.type || 'model/gltf-binary',
      size: String(file.size),
    });
    const guessed = suggestLifestyleSlot(file.name);
    if (guessed) setSelectedSlotId(guessed.id);
    setPreviewBlob(file);
  };

  const handleInstallPreview = async () => {
    if (!previewBlob || !previewFile || !previewStats) return;
    setInstalling(true);
    setErrorMsg(null);
    setStatusMsg(null);
    const ok = await saveCustomModel({
      slotId: selectedSlotId,
      fileName: previewFile.name,
      byteSize: previewStats.byteSize,
      meshes: previewStats.meshes,
      triangles: previewStats.triangles,
      dims: previewStats.dims,
      installedAt: new Date().toISOString(),
      source: previewSource,
      driveFileId: previewSource === 'drive' ? previewFile.id : undefined,
      blob: previewBlob,
    });
    setInstalling(false);
    if (ok) {
      await refreshInstalled();
      const slotLabel = KANO_LIFESTYLE_SLOTS.find((s) => s.id === selectedSlotId)?.label || selectedSlotId;
      setStatusMsg(`Installed "${previewFile.name}" into ${slotLabel}. Reload the page to spawn it in the live 3D city.`);
    } else {
      setErrorMsg('Could not save model locally in browser storage.');
    }
  };

  const handleRemoveInstalled = async (slotId: string) => {
    const ok = await deleteCustomModel(slotId);
    setConfirmRemoveSlot(null);
    if (ok) {
      await refreshInstalled();
      setStatusMsg('Custom model removed. Reload to restore the default built-in model.');
    }
  };

  const handleInspectLink = async () => {
    if (!token) return;
    const id = extractDriveFileId(linkInput);
    if (!id) {
      setErrorMsg('Paste a valid Google Drive file or folder link (or file ID).');
      return;
    }
    setInspectBusy(true);
    setErrorMsg(null);
    try {
      const meta = await getDriveFileMetadata(token, id);
      if (isDriveFolder(meta)) {
        await handleOpenFolder(meta);
        setActiveTab('drive');
      } else {
        setAll3dFiles((prev) => (prev.some((f) => f.id === meta.id) ? prev : [meta, ...prev]));
        setFiles((prev) => (prev.some((f) => f.id === meta.id) ? prev : [meta, ...prev]));
        if (isPreviewableGlb(meta)) {
          await handlePreviewModel(meta);
        }
      }
    } catch (err) {
      if (err instanceof DriveAuthError && err.status === 401) {
        setNeedsAuth(true);
        setToken(null);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Could not inspect Google Drive link.');
    } finally {
      setInspectBusy(false);
    }
  };

  const handleDownloadModel = async (item: DriveFileItem) => {
    if (!token) return;
    try {
      const blob = await downloadDriveFileBlob(token, item.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const matchedBySlot = useMemo(() => {
    const pool = [...all3dFiles, ...files];
    const unique = new Map<string, DriveFileItem>();
    for (const f of pool) unique.set(f.id, f);
    const list = Array.from(unique.values()).filter((f) => !isDriveFolder(f));
    const result = new Map<string, DriveFileItem[]>();
    for (const slot of KANO_LIFESTYLE_SLOTS) result.set(slot.id, []);
    for (const file of list) {
      const slot = suggestLifestyleSlot(file.name);
      if (slot) result.get(slot.id)?.push(file);
    }
    return result;
  }, [all3dFiles, files]);

  const installedCount = Object.keys(installedMap).length;

  const handleCopyManifest = async () => {
    const payload = KANO_LIFESTYLE_SLOTS.map((slot) => ({
      slotId: slot.id,
      label: slot.label,
      installed: installedMap[slot.id] || null,
      matchedDriveFiles: (matchedBySlot.get(slot.id) || []).map((f) => ({
        id: f.id,
        name: f.name,
        size: formatDriveFileSize(f.size),
      })),
    }));
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      setErrorMsg('Clipboard access blocked.');
    }
  };

  const previewRating = previewStats
    ? getModelOptimizationRating(previewStats.byteSize, previewStats.triangles)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Google Drive 3D Models"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl bg-[#0b101d] border border-[#fbbf24]/55 shadow-2xl overflow-hidden text-[#f8fafc]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <HardDrive className="w-5 h-5 text-[#fbbf24] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold leading-none text-[#fffdf5] truncate">
                Google Drive · 3D Models
              </h2>
              <p className="text-[11px] text-[#cbd5e1] truncate mt-0.5">
                Kano Run <span className="text-[#fde047]">LifeStyle</span> · {installedCount}/21 slots installed
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={localUploadRef}
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleLocalFileSelected(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => localUploadRef.current?.click()}
              className="h-8 px-2.5 rounded-lg bg-[#1e293b] border border-[#34d399]/50 text-[11px] font-semibold text-[#6ee7b7] inline-flex items-center gap-1.5 hover:bg-[#10b981] hover:text-[#052e16] transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Local .GLB</span>
            </button>
            {!needsAuth && token && (
              <button
                type="button"
                onClick={() => void loadDriveWorkspace(token)}
                disabled={loadingList}
                className="h-8 px-2.5 rounded-lg bg-[#1e293b] border border-white/15 text-[11px] font-semibold text-[#f8fafc] inline-flex items-center gap-1.5 hover:border-[#fbbf24] disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Google Drive Models"
              className="w-8 h-8 rounded-lg bg-[#1e293b] border border-white/15 flex items-center justify-center hover:border-[#fbbf24]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-[#450a0a]/90 border border-[#ef4444]/70 text-xs text-[#fecaca]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">{errorMsg}</div>
              {needsAuth && (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="underline font-bold text-[#fde047] whitespace-nowrap"
                >
                  Reconnect
                </button>
              )}
            </div>
          )}

          {statusMsg && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#052e16]/90 border border-[#34d399]/70 text-xs text-[#a7f3d0]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="flex-1">{statusMsg}</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-2.5 py-1 rounded-md bg-[#34d399] text-[#052e16] font-extrabold text-[11px] whitespace-nowrap"
              >
                Reload City
              </button>
            </div>
          )}

          {/* Live 3D GLB/GLTF Preview + One-Click Install into Game (available for both Drive and Local files!) */}
          {(previewBusy || previewFile) && (
            <div className="space-y-2.5 rounded-xl bg-[#111827] border border-[#fbbf24]/45 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Box className="w-4 h-4 text-[#fbbf24] shrink-0" />
                  <span className="text-xs font-bold text-[#fef08a] truncate">
                    3D Preview: {previewFile?.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewBlob(null);
                    setPreviewFile(null);
                    setPreviewStats(null);
                  }}
                  className="text-[11px] text-[#94a3b8] hover:text-white"
                >
                  Close
                </button>
              </div>
              {previewBusy ? (
                <div className="h-44 flex items-center justify-center gap-2 text-xs text-[#cbd5e1]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#fbbf24]" />
                  Downloading model from Google Drive…
                </div>
              ) : previewBlob && previewFile ? (
                <>
                  <ModelPreviewCanvas
                    blob={previewBlob}
                    fileName={previewFile.name}
                    onStats={(stats, err) => {
                      if (err) setErrorMsg(err);
                      setPreviewStats(stats);
                    }}
                  />
                  {previewStats && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-num text-[#cbd5e1]">
                        <span>{previewStats.meshes} meshes</span>
                        <span>{previewStats.triangles.toLocaleString()} tris</span>
                        <span>{previewStats.dims}</span>
                        {previewRating && (
                          <span
                            className={`font-bold ${
                              previewRating.status === 'heavy'
                                ? 'text-[#f87171]'
                                : previewRating.status === 'moderate'
                                  ? 'text-[#fbbf24]'
                                  : 'text-[#34d399]'
                            }`}
                          >
                            {previewRating.label}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label="Assign LifeStyle slot"
                          value={selectedSlotId}
                          onChange={(e) => setSelectedSlotId(e.target.value)}
                          className="h-8 px-2 rounded-lg bg-[#0b101d] border border-white/20 text-[11px] text-[#f8fafc] max-w-[180px]"
                        >
                          {KANO_LIFESTYLE_SLOTS.map((sl) => (
                            <option key={sl.id} value={sl.id}>
                              {sl.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={installing}
                          onClick={() => void handleInstallPreview()}
                          className="h-8 px-3 rounded-lg bg-[#10b981] text-[#052e16] text-xs font-extrabold hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
                        >
                          {installing ? 'Saving…' : 'Install into Game'}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}

          {isCheckingAuth ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-sm text-[#cbd5e1]">
              <Loader2 className="w-7 h-7 text-[#fbbf24] animate-spin" />
              <span>Checking Google Drive connection…</span>
            </div>
          ) : needsAuth ? (
            <div className="flex flex-col items-center justify-center text-center py-8 px-4 max-w-md mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#1e293b] border border-[#fbbf24]/45 flex items-center justify-center">
                <FolderOpen className="w-7 h-7 text-[#fbbf24]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-2xl font-extrabold text-[#fffdf5]">
                  Connect Your Google Drive
                </h3>
                <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
                  Sign in with Google to browse your <strong>models</strong> folder, inspect your shared Drive link, preview <strong>.glb / .gltf</strong> files in 3D, check triangle/file budgets, and install them straight into <strong>Kano Run: LifeStyle</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={isSigningIn}
                className="inline-flex items-center justify-center gap-3 px-5 py-2.5 rounded-full bg-white text-[#1f1f1f] font-semibold text-sm shadow-lg hover:bg-[#f1f5f9] active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
              >
                <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{isSigningIn ? 'Connecting…' : 'Sign in with Google'}</span>
              </button>
              <p className="text-[11px] text-[#94a3b8]">
                Access token stays strictly in memory. You can also use <strong>Local .GLB</strong> above without signing in.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder="Paste Google Drive file or folder link / ID…"
                    className="flex-1 h-9 px-3 rounded-lg bg-[#111827] border border-white/15 text-xs text-[#f8fafc] placeholder:text-[#64748b] focus:border-[#fbbf24] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={inspectBusy}
                    onClick={() => void handleInspectLink()}
                    className="h-9 px-3 rounded-lg bg-[#fbbf24] text-[#120d0a] text-xs font-extrabold inline-flex items-center gap-1.5 hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
                  >
                    {inspectBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Inspect Link
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearDriveToken();
                    setToken(null);
                    setNeedsAuth(true);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#1e293b] border border-white/15 text-[11px] font-semibold text-[#cbd5e1] hover:text-white whitespace-nowrap"
                >
                  Disconnect ({authUser?.email?.split('@')[0] || 'Google'})
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('drive')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                      activeTab === 'drive' ? 'bg-[#fbbf24] text-[#120d0a]' : 'text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    Drive Files ({files.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('slots')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                      activeTab === 'slots' ? 'bg-[#fbbf24] text-[#120d0a]' : 'text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    21 LifeStyle Slots ({installedCount})
                  </button>
                </div>
                {activeTab === 'slots' && (
                  <button
                    type="button"
                    onClick={() => void handleCopyManifest()}
                    className="h-8 px-2.5 rounded-lg bg-[#1e293b] border border-[#fbbf24]/40 text-[11px] font-semibold text-[#fde047] inline-flex items-center gap-1.5 hover:bg-[#fbbf24] hover:text-[#120d0a] transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedNotice ? 'Copied!' : 'Copy Slot JSON'}
                  </button>
                )}
              </div>

              {activeTab === 'drive' ? (
                <div className="space-y-3">
                  {folders.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {folders.map((folder) => {
                        const selected = activeFolder?.id === folder.id;
                        return (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() => void handleOpenFolder(folder)}
                            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                              selected
                                ? 'bg-[#1e293b] border-[#fbbf24] text-[#fde047]'
                                : 'bg-[#111827] border-white/15 text-[#cbd5e1] hover:border-white/40'
                            }`}
                          >
                            <Folder className="w-3.5 h-3.5" />
                            <span>{folder.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {loadingList ? (
                    <div className="space-y-2">
                      {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="h-12 rounded-xl bg-white/5 animate-pulse" />
                      ))}
                    </div>
                  ) : files.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#94a3b8] rounded-xl bg-[#111827] border border-white/10">
                      No files found in this Drive view yet. Upload your <strong>.glb / .gltf</strong> files into a <strong>models</strong> folder, or paste a direct Drive link above.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/10 rounded-xl bg-[#111827] border border-white/10 overflow-hidden">
                      {files.map((item) => {
                        const folder = isDriveFolder(item);
                        const slot = folder ? null : suggestLifestyleSlot(item.name);
                        const model = !folder && is3DModelFile(item);
                        return (
                          <div key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-white/[0.03]">
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              {folder ? (
                                <Folder className="w-4 h-4 text-[#fbbf24] shrink-0" />
                              ) : (
                                <Box className={`w-4 h-4 shrink-0 ${model ? 'text-[#34d399]' : 'text-[#94a3b8]'}`} />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#f8fafc] truncate">{item.name}</div>
                                <div className="text-[10px] text-[#94a3b8] truncate">
                                  {folder ? 'Folder' : formatDriveFileSize(item.size)}
                                  {slot ? ` · Matched: ${slot.label}` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {folder ? (
                                <button
                                  type="button"
                                  onClick={() => void handleOpenFolder(item)}
                                  className="h-7 px-2.5 rounded-md bg-[#1e293b] text-[11px] font-semibold text-[#fde047] inline-flex items-center gap-1"
                                >
                                  Open <ChevronRight className="w-3 h-3" />
                                </button>
                              ) : (
                                <>
                                  {isPreviewableGlb(item) && (
                                    <button
                                      type="button"
                                      onClick={() => void handlePreviewModel(item)}
                                      className="h-7 px-2.5 rounded-md bg-[#10b981] text-[#052e16] text-[11px] font-extrabold hover:brightness-110"
                                    >
                                      Preview &amp; Install
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void handleDownloadModel(item)}
                                    title="Download file"
                                    className="w-7 h-7 rounded-md bg-[#1e293b] text-[#f8fafc] flex items-center justify-center hover:text-[#fbbf24]"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  {item.webViewLink && (
                                    <a
                                      href={item.webViewLink}
                                      target="_blank"
                                      rel="noreferrer"
                                      title="Open in Google Drive"
                                      className="w-7 h-7 rounded-md bg-[#1e293b] text-[#f8fafc] flex items-center justify-center hover:text-[#fbbf24]"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {KANO_LIFESTYLE_SLOTS.map((slot) => {
                    const installed = installedMap[slot.id];
                    const matched = matchedBySlot.get(slot.id) || [];
                    const rating = installed
                      ? getModelOptimizationRating(installed.byteSize, installed.triangles)
                      : null;
                    return (
                      <div
                        key={slot.id}
                        className={`rounded-xl border p-3 space-y-1.5 ${
                          installed
                            ? 'bg-[#052e16]/65 border-[#34d399]/70'
                            : matched.length > 0
                              ? 'bg-[#172554]/45 border-[#38bdf8]/45'
                              : 'bg-[#111827] border-white/10'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#fffdf5]">{slot.label}</div>
                            <div className="text-[10px] text-[#94a3b8]">{slot.category} · {slot.notes}</div>
                          </div>
                          {installed && <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0" />}
                        </div>
                        {installed ? (
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div className="min-w-0">
                              <div className="text-[10px] font-bold text-[#6ee7b7] truncate">{installed.fileName}</div>
                              {rating && (
                                <div className="text-[9.5px] font-mono-num text-[#cbd5e1]">{rating.label}</div>
                              )}
                            </div>
                            {confirmRemoveSlot === slot.id ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveInstalled(slot.id)}
                                  className="px-2 py-0.5 rounded bg-[#ef4444] text-white text-[10px] font-bold"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveSlot(null)}
                                  className="px-1.5 py-0.5 rounded bg-[#1e293b] text-[#cbd5e1] text-[10px]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveSlot(slot.id)}
                                title="Remove custom model"
                                className="p-1 rounded bg-[#1e293b] text-[#fca5a5] hover:bg-[#450a0a]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : matched.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {matched.map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => isPreviewableGlb(f) && void handlePreviewModel(f)}
                                className="text-[10px] font-semibold text-[#7dd3fc] hover:underline truncate max-w-full"
                              >
                                {f.name}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[10px] text-[#64748b]">Waiting for Drive or local .GLB</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
