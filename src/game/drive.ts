/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

// Exact Google Drive OAuth scopes configured for this applet (rosy-ally-03zd3)
export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
] as const;

export const SHARED_MODELS_LINK_DEFAULT =
  'https://drive.google.com/file/d/16fTP2WdaRjulngOliAi3DK5Ga02ktptO/view?usp=drivesdk';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
  iconLink?: string;
}

export interface LifestyleModelSlot {
  id: string;
  label: string;
  category: 'Buildings & Stops' | 'Vehicles & Riders' | 'Characters' | 'Props & Events';
  notes: string;
  keywords: string[];
}

export const KANO_LIFESTYLE_SLOTS: LifestyleModelSlot[] = [
  { id: 'atm', label: 'ATM', category: 'Buildings & Stops', notes: 'Cash withdrawals & bank alerts', keywords: ['atm', 'cash', 'teller'] },
  { id: 'fast-food-poser', label: 'Fast Food Poser', category: 'Buildings & Stops', notes: 'Modern Kano fast food spot', keywords: ['fast food', 'fastfood', 'poser', 'burger', 'eatery', 'restaurant'] },
  { id: 'roadside-food-stall', label: 'Roadside Food Stall', category: 'Buildings & Stops', notes: 'Suya, masa, shayi & meal refills', keywords: ['food stall', 'roadside food', 'suya', 'masa', 'kiosk', 'stall'] },
  { id: 'motel-hotel', label: 'Motel / Hotel / Guest Inn', category: 'Buildings & Stops', notes: 'Overnight rest & stamina recovery', keywords: ['motel', 'hotel', 'guest inn', 'inn', 'lodge'] },
  { id: 'fuel-station', label: 'Fuel Station', category: 'Buildings & Stops', notes: 'Petrol / CNG / charging hub', keywords: ['fuel station', 'gas station', 'petrol', 'filling station'] },
  { id: 'fuel-pump', label: 'Fuel Pump', category: 'Buildings & Stops', notes: 'Close-up pump prop at stations', keywords: ['fuel pump', 'gas pump', 'pump', 'dispenser'] },
  { id: 'keke-stop', label: 'Keke Stop / Tasha', category: 'Buildings & Stops', notes: 'Passenger pickup & queue bay', keywords: ['keke stop', 'bus stop', 'tasha', 'stop', 'shelter'] },
  { id: 'city-police-station', label: 'City Police Station', category: 'Buildings & Stops', notes: 'Main division / ticket settlement', keywords: ['city police', 'police station', 'precinct', 'station'] },
  { id: 'low-poly-police-station', label: 'Low-Poly Police Station', category: 'Buildings & Stops', notes: 'Outskirt / fast mobile station', keywords: ['low poly police', 'low-poly police', 'lowpoly police', 'police outpost'] },
  { id: 'classic-motorcycle', label: 'Classic Motorcycle', category: 'Vehicles & Riders', notes: 'Kano street traffic bike', keywords: ['classic motorcycle', 'classic bike', 'vintage bike', 'motorcycle'] },
  { id: 'honda-motorcycle', label: 'Honda Motorcycle', category: 'Vehicles & Riders', notes: 'Okada / Jincheng-style bike', keywords: ['honda', 'okada', 'cg125', 'motorbike'] },
  { id: 'riding-motorcycle', label: 'Riding Motorcycle (Animated)', category: 'Vehicles & Riders', notes: 'Moving okada with rider', keywords: ['riding', 'rider bike', 'biker', 'driving motorcycle'] },
  { id: 'vespa-riders', label: 'Vespa Riders', category: 'Vehicles & Riders', notes: 'Scooter commuters on city lanes', keywords: ['vespa', 'scooter', 'moped'] },
  { id: 'police-truck', label: 'Police Truck', category: 'Vehicles & Riders', notes: 'Patrol & Muhiyi crackdown van', keywords: ['police truck', 'patrol truck', 'police van', 'police car', 'swat'] },
  { id: 'karota-officer', label: 'KAROTA Officer', category: 'Characters', notes: 'Yellow shirt, black trouser, arms down', keywords: ['karota', 'traffic officer', 'warden', 'yellow shirt'] },
  { id: 'police-man', label: 'Police Man', category: 'Characters', notes: 'Roadside checkpoint officer', keywords: ['police man', 'policeman', 'cop', 'officer'] },
  { id: 'child-hawker', label: 'Child Seller (Hawking)', category: 'Characters', notes: 'Pure water & snack hawker', keywords: ['child', 'hawker', 'hawking', 'seller', 'vendor', 'kid'] },
  { id: 'workers', label: 'Workers (Commuting)', category: 'Characters', notes: 'Morning & evening rush passengers', keywords: ['worker', 'office', 'commuter', 'employee', 'labour'] },
  { id: 'repair-kits', label: 'Repair Kits', category: 'Props & Events', notes: 'Mechanic shop & roadside repairs', keywords: ['repair', 'toolbox', 'wrench', 'mechanic', 'kit', 'tool'] },
  { id: 'muhiyi-contraband', label: 'Pills, Joints & Weapons', category: 'Props & Events', notes: 'Muhiyi enforcement & news popups', keywords: ['pill', 'joint', 'drug', 'weapon', 'knife', 'gun', 'contraband', 'muhiyi', 'snatch'] },
  { id: 'cell-phone', label: 'Cell Phone', category: 'Props & Events', notes: 'Animated girlfriend & home calls', keywords: ['cell phone', 'phone', 'mobile', 'smartphone', 'iphone'] },
];

// Strictly in-memory token cache — NEVER persisted in localStorage or sessionStorage
let cachedDriveToken: string | null = null;
let isSigningIn = false;

export class DriveAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export function initDriveAuth(
  onReady: (user: User, token: string) => void,
  onNeedsAuth: () => void,
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedDriveToken) {
      onReady(user, cachedDriveToken);
    } else if (!isSigningIn) {
      if (!user) cachedDriveToken = null;
      onNeedsAuth();
    }
  });
}

export async function connectGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  const provider = new GoogleAuthProvider();
  for (const scope of DRIVE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'consent select_account' });
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google did not return a Drive access token. Please allow Drive access and try again.');
    }
    cachedDriveToken = credential.accessToken;
    return { user: result.user, accessToken: cachedDriveToken };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedDriveToken(): string | null {
  return cachedDriveToken;
}

export function clearDriveToken(): void {
  cachedDriveToken = null;
}

export function extractDriveFileId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (fileMatch) return fileMatch[1];
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch) return folderMatch[1];
  const idParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idParam) return idParam[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) return trimmed;
  return null;
}

export function is3DModelFile(item: DriveFileItem): boolean {
  const lower = item.name.toLowerCase();
  return (
    lower.endsWith('.glb') ||
    lower.endsWith('.gltf') ||
    lower.endsWith('.obj') ||
    lower.endsWith('.fbx') ||
    lower.endsWith('.dae') ||
    lower.endsWith('.blend') ||
    lower.endsWith('.zip') ||
    item.mimeType.includes('gltf') ||
    item.mimeType.includes('model/')
  );
}

export function isPreviewableGlb(item: DriveFileItem): boolean {
  const lower = item.name.toLowerCase();
  return lower.endsWith('.glb') || lower.endsWith('.gltf');
}

export function isDriveFolder(item: DriveFileItem): boolean {
  return item.mimeType === 'application/vnd.google-apps.folder';
}

export function formatDriveFileSize(sizeStr?: string): string {
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function suggestLifestyleSlot(fileName: string): LifestyleModelSlot | null {
  const clean = fileName.toLowerCase().replace(/[_-]+/g, ' ');
  for (const slot of KANO_LIFESTYLE_SLOTS) {
    if (slot.keywords.some((kw) => clean.includes(kw))) {
      return slot;
    }
  }
  return null;
}

async function driveFetchJson<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 || res.status === 403) {
    if (res.status === 401) clearDriveToken();
    throw new DriveAuthError(
      res.status === 401
        ? 'Your Google Drive session expired. Please sign in again.'
        : 'Permission denied for this Google Drive file or folder.',
      res.status,
    );
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Drive error (${res.status}): ${text.slice(0, 140) || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function findDriveModelsFolders(token: string): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(
    "mimeType = 'application/vnd.google-apps.folder' and trashed = false and name contains 'model'",
  );
  const fields = encodeURIComponent('files(id,name,mimeType,modifiedTime,webViewLink,parents)');
  const data = await driveFetchJson<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=name&pageSize=30&includeItemsFromAllDrives=true&supportsAllDrives=true`,
    token,
  );
  return data.files || [];
}

export async function listDriveFilesInFolder(token: string, folderId: string): Promise<DriveFileItem[]> {
  const safeId = folderId.replace(/'/g, "\\'");
  const q = encodeURIComponent(`'${safeId}' in parents and trashed = false`);
  const fields = encodeURIComponent('files(id,name,mimeType,size,modifiedTime,webViewLink,parents)');
  const data = await driveFetchJson<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=folder,name&pageSize=100&includeItemsFromAllDrives=true&supportsAllDrives=true`,
    token,
  );
  return data.files || [];
}

export async function listDrive3DModelFiles(token: string): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(
    "trashed = false and (name contains '.glb' or name contains '.gltf' or name contains '.obj' or name contains '.fbx' or name contains '.blend' or name contains '.zip')",
  );
  const fields = encodeURIComponent('files(id,name,mimeType,size,modifiedTime,webViewLink,parents)');
  const data = await driveFetchJson<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=name&pageSize=100&includeItemsFromAllDrives=true&supportsAllDrives=true`,
    token,
  );
  return data.files || [];
}

export async function getDriveFileMetadata(token: string, fileId: string): Promise<DriveFileItem> {
  const fields = encodeURIComponent('id,name,mimeType,size,modifiedTime,webViewLink,parents');
  return driveFetchJson<DriveFileItem>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=${fields}&supportsAllDrives=true`,
    token,
  );
}

export async function downloadDriveFileBlob(token: string, fileId: string): Promise<Blob> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (res.status === 401) {
    clearDriveToken();
    throw new DriveAuthError('Your Google Drive session expired. Please sign in again.', 401);
  }
  if (!res.ok) {
    throw new Error(`Could not download model (${res.status}). Check file sharing permissions.`);
  }
  return await res.blob();
}
