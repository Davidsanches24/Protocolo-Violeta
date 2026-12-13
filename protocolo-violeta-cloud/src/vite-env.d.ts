/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_APP_ENV?: string;
  readonly VITE_INSTITUTION_NAME?: string;
  readonly VITE_ACADEMIC_PARTNER?: string;
  readonly VITE_HUN_LOGO_URL?: string;
  readonly VITE_UNAL_LOGO_URL?: string;
  readonly VITE_BASE_PATH?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_SESSION_TIMEOUT_MINUTES?: string;
  readonly VITE_MAX_LOGIN_ATTEMPTS?: string;
  readonly VITE_LOCKOUT_SECONDS?: string;
  readonly VITE_ENABLE_DEMO_CREDENTIALS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
