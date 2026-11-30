/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional API origin for separate-origin deployments. Default: same origin (/api). */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
