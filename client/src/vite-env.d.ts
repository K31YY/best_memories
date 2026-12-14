/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Absolute API origin for a split deployment, e.g. https://api.example.com/api */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
