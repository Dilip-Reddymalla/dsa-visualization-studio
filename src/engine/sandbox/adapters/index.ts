import type { LanguageAdapter, SandboxLanguage } from '../types';
import { cppAdapter } from './cppAdapter';
import { javaAdapter } from './javaAdapter';
import { jsAdapter } from './jsAdapter';
import { pythonAdapter } from './pythonAdapter';

export const SANDBOX_ADAPTERS: LanguageAdapter[] = [
  jsAdapter,
  pythonAdapter,
  cppAdapter,
  javaAdapter,
];

export const SANDBOX_ADAPTER_MAP: Record<SandboxLanguage, LanguageAdapter> = {
  js: jsAdapter,
  py: pythonAdapter,
  cpp: cppAdapter,
  java: javaAdapter,
};

export function getSandboxAdapter(lang: SandboxLanguage): LanguageAdapter {
  return SANDBOX_ADAPTER_MAP[lang] ?? jsAdapter;
}
