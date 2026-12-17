/// <reference types="vite/client" />

// Tell TypeScript which VITE_ variables exist, so typos like
// import.meta.env.VITE_SUPABASE_ULR become a red error instead of `undefined`.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
