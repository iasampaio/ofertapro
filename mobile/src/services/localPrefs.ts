import { File, Paths } from 'expo-file-system';
import { Offer } from './api';

export interface LocalPrefsData {
  favorites: Offer[];
  storyBrandName: string;
  seenOnboarding: boolean;
  artsGeneratedToday: number;
  artsCountDate: string;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_PREFS: LocalPrefsData = {
  favorites: [],
  storyBrandName: '',
  seenOnboarding: false,
  artsGeneratedToday: 0,
  artsCountDate: getTodayKey(),
};

function getPrefsFile(): File {
  return new File(Paths.document, 'ofertapro_prefs.json');
}

export async function loadLocalPrefs(): Promise<LocalPrefsData> {
  try {
    const file = getPrefsFile();
    if (!file.exists) return { ...DEFAULT_PREFS, artsCountDate: getTodayKey() };
    const raw = await file.text();
    const parsed = JSON.parse(raw) as Partial<LocalPrefsData>;
    const today = getTodayKey();
    const sameDay = parsed.artsCountDate === today;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      storyBrandName:
        typeof parsed.storyBrandName === 'string' ? parsed.storyBrandName : '',
      seenOnboarding: Boolean(parsed.seenOnboarding),
      artsGeneratedToday: sameDay ? Number(parsed.artsGeneratedToday) || 0 : 0,
      artsCountDate: today,
    };
  } catch {
    return { ...DEFAULT_PREFS, artsCountDate: getTodayKey() };
  }
}

export async function saveLocalPrefs(
  patch: Partial<LocalPrefsData>
): Promise<LocalPrefsData> {
  const current = await loadLocalPrefs();
  const next: LocalPrefsData = {
    ...current,
    ...patch,
    artsCountDate: getTodayKey(),
  };
  try {
    const file = getPrefsFile();
    file.write(JSON.stringify(next));
  } catch {
    // Silencioso caso o ambiente não suporte escrita
  }
  return next;
}

export async function incrementArtsGeneratedToday(): Promise<number> {
  const current = await loadLocalPrefs();
  const nextCount = current.artsGeneratedToday + 1;
  await saveLocalPrefs({ artsGeneratedToday: nextCount });
  return nextCount;
}
