import { File, Paths } from 'expo-file-system';
import { Offer } from './api';

interface LocalPrefsData {
  favorites: Offer[];
  storyBrandName: string;
}

const DEFAULT_PREFS: LocalPrefsData = {
  favorites: [],
  storyBrandName: '',
};

function getPrefsFile(): File {
  return new File(Paths.document, 'ofertapro_prefs.json');
}

export async function loadLocalPrefs(): Promise<LocalPrefsData> {
  try {
    const file = getPrefsFile();
    if (!file.exists) return DEFAULT_PREFS;
    const raw = await file.text();
    const parsed = JSON.parse(raw) as Partial<LocalPrefsData>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      storyBrandName: typeof parsed.storyBrandName === 'string' ? parsed.storyBrandName : '',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function saveLocalPrefs(data: LocalPrefsData): Promise<void> {
  try {
    const file = getPrefsFile();
    file.write(JSON.stringify(data));
  } catch {
    // Silencioso caso o ambiente web/sandbox não suporte escrita
  }
}
