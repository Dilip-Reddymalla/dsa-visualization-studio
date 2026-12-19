import type { DsaCategoryId } from '@/engine/catalog/dsaCatalog';
import type { SandboxLanguage } from '@/engine/sandbox/multiLangAdapter';
import type { CodeLanguage } from '@/engine/trace/types';
import type { ThemeId } from '@/lib/utils';
import type { StudioViewMode } from '@/store/useStudioStore';

export const PLAYBACK_SPEEDS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 4] as const;

export const PREFS_STORAGE_KEY = 'dsa-studio:prefs:v1';

export interface UserPreferences {
  theme: ThemeId;
  language: CodeLanguage;
  sandboxLang: SandboxLanguage;
  speed: number;
  soundEnabled: boolean;
  autoFollow: boolean;
  sidebarOpen: boolean;
  sandboxCode?: string;
  sandboxInputJson?: string;
  sandboxTemplateId?: string;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'manim-blackboard',
  language: 'ts',
  sandboxLang: 'js',
  speed: 1,
  soundEnabled: false,
  autoFollow: true,
  sidebarOpen: true,
};

export function loadPreferences(): UserPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(patch: Partial<UserPreferences>): UserPreferences {
  const next = { ...loadPreferences(), ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / privacy mode storage errors
    }
  }
  return next;
}

export interface UrlStudioParams {
  view?: StudioViewMode;
  category?: 'all' | DsaCategoryId;
  topic?: string;
  lang?: CodeLanguage;
  sandboxLang?: SandboxLanguage;
  theme?: ThemeId;
  speed?: number;
  n?: number;
  memo?: boolean;
  param?: number;
  arr?: string;
  step?: number;
}

const VALID_THEMES = new Set<ThemeId>([
  'manim-blackboard',
  'catppuccin-mocha',
  'tokyo-night',
  'swiss-paper',
]);
const VALID_LANGS = new Set<CodeLanguage>(['ts', 'py', 'cpp', 'java', 'pseudo']);
const VALID_SANDBOX_LANGS = new Set<SandboxLanguage>(['js', 'py', 'cpp', 'java']);
const VALID_VIEWS = new Set<StudioViewMode>(['explore', 'studio', 'sandbox']);

export function parseUrlQueryParams(search = typeof window !== 'undefined' ? window.location.search : ''): UrlStudioParams {
  if (!search) return {};
  const sp = new URLSearchParams(search);
  const out: UrlStudioParams = {};

  const view = sp.get('view') as StudioViewMode | null;
  if (view && VALID_VIEWS.has(view)) out.view = view;

  const category = sp.get('category') as ('all' | DsaCategoryId) | null;
  if (category) out.category = category;

  const topic = sp.get('topic');
  if (topic) out.topic = topic;

  const lang = sp.get('lang') as CodeLanguage | null;
  if (lang && VALID_LANGS.has(lang)) out.lang = lang;

  const sLang = sp.get('sandboxLang') as SandboxLanguage | null;
  if (sLang && VALID_SANDBOX_LANGS.has(sLang)) out.sandboxLang = sLang;

  const theme = sp.get('theme') as ThemeId | null;
  if (theme && VALID_THEMES.has(theme)) out.theme = theme;

  const speedStr = sp.get('speed');
  if (speedStr) {
    const spd = Number(speedStr);
    if (Number.isFinite(spd) && spd > 0 && spd <= 8) out.speed = spd;
  }

  const nStr = sp.get('n');
  if (nStr !== null) {
    const nVal = Number(nStr);
    if (Number.isFinite(nVal)) out.n = nVal;
  }

  const memoStr = sp.get('memo');
  if (memoStr === '1' || memoStr === 'true') out.memo = true;
  if (memoStr === '0' || memoStr === 'false') out.memo = false;

  const paramStr = sp.get('param');
  if (paramStr !== null) {
    const pVal = Number(paramStr);
    if (Number.isFinite(pVal)) out.param = pVal;
  }

  const arr = sp.get('arr');
  if (arr !== null) out.arr = arr;

  const stepStr = sp.get('step');
  if (stepStr !== null) {
    const stepVal = Number(stepStr);
    if (Number.isFinite(stepVal) && stepVal >= 0) out.step = Math.floor(stepVal);
  }

  return out;
}

export function buildUrlQueryString(params: UrlStudioParams): string {
  const sp = new URLSearchParams();
  if (params.view) sp.set('view', params.view);
  if (params.view === 'explore' && params.category && params.category !== 'all') {
    sp.set('category', params.category);
  }
  if (params.view === 'studio' && params.topic) {
    sp.set('topic', params.topic);
    if (params.n !== undefined) sp.set('n', String(params.n));
    if (params.memo !== undefined) sp.set('memo', params.memo ? '1' : '0');
    if (params.param !== undefined) sp.set('param', String(params.param));
    if (params.arr) sp.set('arr', params.arr);
    if (params.step !== undefined && params.step > 0) sp.set('step', String(params.step));
  }
  if (params.view === 'sandbox' && params.sandboxLang) {
    sp.set('sandboxLang', params.sandboxLang);
  }
  if (params.lang) sp.set('lang', params.lang);
  if (params.theme) sp.set('theme', params.theme);
  if (params.speed !== undefined) sp.set('speed', String(params.speed));

  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export function syncUrlParams(params: UrlStudioParams, pushHistory = false): string {
  if (typeof window === 'undefined') return '';
  const qs = buildUrlQueryString(params);
  const nextUrl = `${window.location.pathname}${qs}`;
  if (window.location.search !== qs || window.location.hash) {
    if (pushHistory) {
      window.history.pushState(null, '', nextUrl);
    } else {
      window.history.replaceState(null, '', nextUrl);
    }
  }
  return `${window.location.origin}${nextUrl}`;
}
