import type { PulseCoreApi } from '../shared/types';

declare global {
  interface Window {
    pulseCore: PulseCoreApi;
  }
}

export {};
