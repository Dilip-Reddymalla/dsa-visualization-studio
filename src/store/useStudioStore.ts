import LZString from 'lz-string';
import { create } from 'zustand';
import { NON_RECURSION_CONCEPT_MAP } from '@/engine/algorithms/liveRegistry';
import { RECURSION_ALGORITHM_MAP } from '@/engine/algorithms/recursion';
import { DSA_CONCEPT_MAP, type DsaCategoryId } from '@/engine/catalog/dsaCatalog';
import type { SandboxLanguage } from '@/engine/sandbox/multiLangAdapter';
import type { StudioUnifiedStep } from '@/engine/trace/studioTypes';
import type { CodeLanguage, RecursionInputConfig } from '@/engine/trace/types';
import {
  loadPreferences,
  parseUrlQueryParams,
  savePreferences,
  syncUrlParams,
  type UrlStudioParams,
} from '@/lib/preferences';
import { applyThemeWithReveal, type ThemeId } from '@/lib/utils';

export type StudioViewMode = 'explore' | 'studio' | 'sandbox';

interface LegacySharePayload {
  view?: StudioViewMode;
  conceptId: string;
  recInput: RecursionInputConfig;
  paramValue: number;
  customArrayText?: string;
  step: number;
  lang: CodeLanguage;
  theme: ThemeId;
}

function parseCustomArray(text: string): number[] | undefined {
  const nums = text
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  return nums.length >= 2 ? nums : undefined;
}

function generateStepsForConcept(
  conceptId: string,
  recInput: RecursionInputConfig,
  paramValue: number,
  customArrayText: string
): StudioUnifiedStep[] {
  if (conceptId in RECURSION_ALGORITHM_MAP) {
    const def = RECURSION_ALGORITHM_MAP[conceptId as keyof typeof RECURSION_ALGORITHM_MAP];
    const parsedArr =
      conceptId === 'mergeSort' || conceptId === 'subsets'
        ? parseCustomArray(customArrayText)
        : undefined;
    return def.generateTrace({ ...recInput, arrayInput: parsedArr }).map((s) => ({
      kind: 'recursion' as const,
      ...s,
    }));
  }

  if (conceptId in NON_RECURSION_CONCEPT_MAP) {
    const def = NON_RECURSION_CONCEPT_MAP[conceptId];
    const parsedArr = def.supportsCustomArray ? parseCustomArray(customArrayText) : undefined;
    return def.generateTrace(paramValue, parsedArr);
  }

  return [];
}

function loadLegacyHash(): Partial<LegacySharePayload> {
  if (typeof window === 'undefined') return {};
  const hash = window.location.hash;
  if (!hash.startsWith('#s=')) return {};
  try {
    const raw = LZString.decompressFromEncodedURIComponent(hash.slice(3));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<LegacySharePayload>;
    if (parsed.conceptId && parsed.conceptId in DSA_CONCEPT_MAP) {
      return parsed;
    }
  } catch {
    // Ignore malformed hash
  }
  return {};
}

function buildStateParams(state: Pick<
  StudioState,
  | 'viewMode'
  | 'homeCategory'
  | 'conceptId'
  | 'recInput'
  | 'paramValue'
  | 'customArrayText'
  | 'stepIndex'
  | 'language'
  | 'sandboxLang'
  | 'theme'
  | 'speed'
>): UrlStudioParams {
  const isRecursion = state.conceptId in RECURSION_ALGORITHM_MAP;
  return {
    view: state.viewMode,
    category: state.homeCategory,
    topic: state.conceptId,
    lang: state.language,
    sandboxLang: state.sandboxLang,
    theme: state.theme,
    speed: state.speed,
    n: isRecursion ? state.recInput.n : undefined,
    memo: isRecursion && state.conceptId === 'fibonacci' ? Boolean(state.recInput.memoized) : undefined,
    param: !isRecursion ? state.paramValue : undefined,
    arr: state.customArrayText.trim() ? state.customArrayText.trim() : undefined,
    step: state.stepIndex,
  };
}

interface StudioState {
  viewMode: StudioViewMode;
  homeCategory: 'all' | DsaCategoryId;
  conceptId: string;
  recInput: RecursionInputConfig;
  paramValue: number;
  customArrayText: string;
  steps: StudioUnifiedStep[];
  stepIndex: number;
  isPlaying: boolean;
  speed: number;
  language: CodeLanguage;
  sandboxLang: SandboxLanguage;
  theme: ThemeId;
  soundEnabled: boolean;
  autoFollow: boolean;
  sidebarOpen: boolean;

  setViewMode: (mode: StudioViewMode) => void;
  setHomeCategory: (cat: 'all' | DsaCategoryId) => void;
  selectConcept: (conceptId: string) => void;
  setRecInput: (patch: Partial<RecursionInputConfig>) => void;
  setParamValue: (val: number) => void;
  setCustomArrayText: (text: string) => void;
  setStepIndex: (idx: number) => void;
  stepForward: () => void;
  stepBackward: () => void;
  jumpToStart: () => void;
  jumpToEnd: () => void;
  togglePlay: () => void;
  setSpeed: (speed: number) => void;
  setLanguage: (lang: CodeLanguage) => void;
  setSandboxLang: (lang: SandboxLanguage) => void;
  setTheme: (theme: ThemeId, originEl?: HTMLElement | null) => void;
  toggleSound: () => void;
  toggleAutoFollow: () => void;
  toggleSidebar: () => void;
  jumpToRecursionNode: (nodeId: string) => void;
  hydrateFromLocation: () => void;
  getShareUrl: () => string;
}

const storedPrefs = loadPreferences();
const queryParams = parseUrlQueryParams();
const legacyHash = loadLegacyHash();

const initialConceptId =
  (queryParams.topic && queryParams.topic in DSA_CONCEPT_MAP ? queryParams.topic : undefined) ??
  legacyHash.conceptId ??
  'fibonacci';

const initialViewMode: StudioViewMode = queryParams.view ?? legacyHash.view ?? 'explore';
const initialHomeCategory: 'all' | DsaCategoryId = queryParams.category ?? 'all';

const defaultRecInput =
  initialConceptId in RECURSION_ALGORITHM_MAP
    ? { ...RECURSION_ALGORITHM_MAP[initialConceptId as keyof typeof RECURSION_ALGORITHM_MAP].defaultInput }
    : { n: 5, memoized: false };

const initialRecInput: RecursionInputConfig = legacyHash.recInput ?? {
  ...defaultRecInput,
  ...(queryParams.n !== undefined ? { n: queryParams.n } : {}),
  ...(queryParams.memo !== undefined ? { memoized: queryParams.memo } : {}),
};

const defaultParam =
  initialConceptId in NON_RECURSION_CONCEPT_MAP
    ? NON_RECURSION_CONCEPT_MAP[initialConceptId].defaultParam
    : 7;

const initialParamValue = queryParams.param ?? legacyHash.paramValue ?? defaultParam;
const initialCustomArrayText = queryParams.arr ?? legacyHash.customArrayText ?? '';
const initialSteps = generateStepsForConcept(
  initialConceptId,
  initialRecInput,
  initialParamValue,
  initialCustomArrayText
);
const initialStepIndex = Math.max(
  0,
  Math.min(Math.max(0, initialSteps.length - 1), queryParams.step ?? legacyHash.step ?? 0)
);
const initialTheme: ThemeId = queryParams.theme ?? legacyHash.theme ?? storedPrefs.theme;
const initialLanguage: CodeLanguage = queryParams.lang ?? legacyHash.lang ?? storedPrefs.language;
const initialSandboxLang: SandboxLanguage = queryParams.sandboxLang ?? storedPrefs.sandboxLang;
const initialSpeed = queryParams.speed ?? storedPrefs.speed;

if (typeof document !== 'undefined') {
  document.documentElement.setAttribute('data-theme', initialTheme);
  syncUrlParams(
    {
      view: initialViewMode,
      category: initialHomeCategory,
      topic: initialConceptId,
      lang: initialLanguage,
      sandboxLang: initialSandboxLang,
      theme: initialTheme,
      speed: initialSpeed,
      n: initialConceptId in RECURSION_ALGORITHM_MAP ? initialRecInput.n : undefined,
      memo:
        initialConceptId === 'fibonacci' ? Boolean(initialRecInput.memoized) : undefined,
      param: !(initialConceptId in RECURSION_ALGORITHM_MAP) ? initialParamValue : undefined,
      arr: initialCustomArrayText.trim() || undefined,
      step: initialStepIndex,
    },
    false
  );
}

export const useStudioStore = create<StudioState>((set, get) => {
  const pushOrReplaceUrl = (pushHistory: boolean) => {
    syncUrlParams(buildStateParams(get()), pushHistory);
  };

  return {
    viewMode: initialViewMode,
    homeCategory: initialHomeCategory,
    conceptId: initialConceptId,
    recInput: initialRecInput,
    paramValue: initialParamValue,
    customArrayText: initialCustomArrayText,
    steps: initialSteps,
    stepIndex: initialStepIndex,
    isPlaying: false,
    speed: initialSpeed,
    language: initialLanguage,
    sandboxLang: initialSandboxLang,
    theme: initialTheme,
    soundEnabled: storedPrefs.soundEnabled,
    autoFollow: storedPrefs.autoFollow,
    sidebarOpen: storedPrefs.sidebarOpen,

    setViewMode: (viewMode) => {
      set({ viewMode, isPlaying: false });
      pushOrReplaceUrl(true);
    },

    setHomeCategory: (homeCategory) => {
      set({ homeCategory });
      pushOrReplaceUrl(true);
    },

    selectConcept: (conceptId) => {
      let nextRec = get().recInput;
      let nextParam = get().paramValue;
      let nextCustomArr = '';

      if (conceptId in RECURSION_ALGORITHM_MAP) {
        const def = RECURSION_ALGORITHM_MAP[conceptId as keyof typeof RECURSION_ALGORITHM_MAP];
        nextRec = { ...def.defaultInput };
        if (def.defaultInput.arrayInput) {
          nextCustomArr = def.defaultInput.arrayInput.join(', ');
        }
      } else if (conceptId in NON_RECURSION_CONCEPT_MAP) {
        const def = NON_RECURSION_CONCEPT_MAP[conceptId];
        nextParam = def.defaultParam;
        if (def.defaultCustomArray) {
          nextCustomArr = def.defaultCustomArray.join(', ');
        }
      }

      const nextSteps = generateStepsForConcept(conceptId, nextRec, nextParam, nextCustomArr);
      set({
        viewMode: 'studio',
        conceptId,
        recInput: nextRec,
        paramValue: nextParam,
        customArrayText: nextCustomArr,
        steps: nextSteps,
        stepIndex: 0,
        isPlaying: false,
      });
      pushOrReplaceUrl(true);
    },

    setRecInput: (patch) => {
      const { conceptId, recInput, paramValue, customArrayText } = get();
      const nextRec = { ...recInput, ...patch };
      const nextSteps = generateStepsForConcept(conceptId, nextRec, paramValue, customArrayText);
      set({
        recInput: nextRec,
        steps: nextSteps,
        stepIndex: 0,
        isPlaying: false,
      });
      pushOrReplaceUrl(false);
    },

    setParamValue: (val) => {
      const { conceptId, recInput, customArrayText } = get();
      const nextSteps = generateStepsForConcept(conceptId, recInput, val, customArrayText);
      set({
        paramValue: val,
        steps: nextSteps,
        stepIndex: 0,
        isPlaying: false,
      });
      pushOrReplaceUrl(false);
    },

    setCustomArrayText: (text) => {
      const { conceptId, recInput, paramValue } = get();
      const nextSteps = generateStepsForConcept(conceptId, recInput, paramValue, text);
      set({
        customArrayText: text,
        steps: nextSteps,
        stepIndex: 0,
        isPlaying: false,
      });
      pushOrReplaceUrl(false);
    },

    setStepIndex: (idx) => {
      const { steps } = get();
      set({ stepIndex: Math.max(0, Math.min(Math.max(0, steps.length - 1), idx)) });
      pushOrReplaceUrl(false);
    },

    stepForward: () => {
      const { stepIndex, steps } = get();
      if (stepIndex < steps.length - 1) {
        set({ stepIndex: stepIndex + 1 });
        pushOrReplaceUrl(false);
      } else {
        set({ isPlaying: false });
      }
    },

    stepBackward: () => {
      const { stepIndex } = get();
      if (stepIndex > 0) {
        set({ stepIndex: stepIndex - 1, isPlaying: false });
        pushOrReplaceUrl(false);
      }
    },

    jumpToStart: () => {
      set({ stepIndex: 0, isPlaying: false });
      pushOrReplaceUrl(false);
    },

    jumpToEnd: () => {
      const { steps } = get();
      set({ stepIndex: Math.max(0, steps.length - 1), isPlaying: false });
      pushOrReplaceUrl(false);
    },

    togglePlay: () => {
      const { isPlaying, stepIndex, steps } = get();
      if (!isPlaying && stepIndex >= steps.length - 1) {
        set({ stepIndex: 0, isPlaying: true });
      } else {
        set({ isPlaying: !isPlaying });
      }
    },

    setSpeed: (speed) => {
      savePreferences({ speed });
      set({ speed });
      pushOrReplaceUrl(false);
    },

    setLanguage: (language) => {
      savePreferences({ language });
      set({ language });
      pushOrReplaceUrl(false);
    },

    setSandboxLang: (sandboxLang) => {
      savePreferences({ sandboxLang });
      set({ sandboxLang });
      pushOrReplaceUrl(false);
    },

    setTheme: (theme, originEl) => {
      applyThemeWithReveal(theme, originEl);
      savePreferences({ theme });
      set({ theme });
      pushOrReplaceUrl(false);
    },

    toggleSound: () =>
      set((s) => {
        const next = !s.soundEnabled;
        savePreferences({ soundEnabled: next });
        return { soundEnabled: next };
      }),

    toggleAutoFollow: () =>
      set((s) => {
        const next = !s.autoFollow;
        savePreferences({ autoFollow: next });
        return { autoFollow: next };
      }),

    toggleSidebar: () =>
      set((s) => {
        const next = !s.sidebarOpen;
        savePreferences({ sidebarOpen: next });
        return { sidebarOpen: next };
      }),

    jumpToRecursionNode: (nodeId) => {
      const { steps, stepIndex } = get();
      const cur = steps[stepIndex];
      if (!cur || cur.kind !== 'recursion') return;
      const node = cur.nodes[nodeId];
      if (!node) return;
      const targetStep =
        stepIndex === node.spawnStep && node.returnStep !== undefined
          ? node.returnStep
          : node.spawnStep;
      set({
        stepIndex: Math.max(0, Math.min(steps.length - 1, targetStep)),
        isPlaying: false,
      });
      pushOrReplaceUrl(false);
    },

    hydrateFromLocation: () => {
      const p = parseUrlQueryParams();
      const nextConcept =
        p.topic && p.topic in DSA_CONCEPT_MAP ? p.topic : get().conceptId;
      const nextView = p.view ?? get().viewMode;
      const nextCat = p.category ?? 'all';
      const baseRec =
        nextConcept in RECURSION_ALGORITHM_MAP
          ? { ...RECURSION_ALGORITHM_MAP[nextConcept as keyof typeof RECURSION_ALGORITHM_MAP].defaultInput }
          : get().recInput;
      const nextRec: RecursionInputConfig = {
        ...baseRec,
        ...(p.n !== undefined ? { n: p.n } : {}),
        ...(p.memo !== undefined ? { memoized: p.memo } : {}),
      };
      const baseParam =
        nextConcept in NON_RECURSION_CONCEPT_MAP
          ? NON_RECURSION_CONCEPT_MAP[nextConcept].defaultParam
          : get().paramValue;
      const nextParam = p.param ?? baseParam;
      const nextArr = p.arr ?? '';
      const nextSteps = generateStepsForConcept(nextConcept, nextRec, nextParam, nextArr);
      const nextStep = Math.max(
        0,
        Math.min(Math.max(0, nextSteps.length - 1), p.step ?? 0)
      );
      if (p.theme) {
        applyThemeWithReveal(p.theme);
      }
      set({
        viewMode: nextView,
        homeCategory: nextCat,
        conceptId: nextConcept,
        recInput: nextRec,
        paramValue: nextParam,
        customArrayText: nextArr,
        steps: nextSteps,
        stepIndex: nextStep,
        isPlaying: false,
        ...(p.lang ? { language: p.lang } : {}),
        ...(p.sandboxLang ? { sandboxLang: p.sandboxLang } : {}),
        ...(p.theme ? { theme: p.theme } : {}),
        ...(p.speed ? { speed: p.speed } : {}),
      });
    },

    getShareUrl: () => syncUrlParams(buildStateParams(get()), false),
  };
});
