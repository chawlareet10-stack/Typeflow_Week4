/**
 * TypeFlow — Supabase Client Configuration (Step 1 Stub)
 * --------------------------------------------------------------------------
 * Fill in your Project URL and Publishable key (`sb_publishable_...`) from:
 *   Supabase Dashboard -> Project Settings -> API Keys
 *
 * SECURITY:
 *   - Safe to commit/expose: Project URL + Publishable key (`sb_publishable_...`)
 *   - NEVER paste a Secret key (`sb_secret_...`) or legacy `service_role` key here!
 *
 * Pinned CDN script to add in index.html during Step 2 (Auth):
 *   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.min.js"></script>
 *   <script src="supabase-config.js"></script>
 */

window.TYPEFLOW_SUPABASE_CONFIG = {
  url: "https://gzambzbinentdmtdljtg.supabase.co",
  publishableKey: "sb_publishable_DIMrVAzlF3tamjpGkvqviA_rufJWmIL",
};

/**
 * Returns a singleton Supabase client once the CDN SDK and keys are loaded.
 * Used by Step 2 (Auth), Step 3 (Save Scores), Step 4 (History), Step 5 (Leaderboard).
 */
window.getTypeFlowSupabase = function getTypeFlowSupabase() {
  if (window._typeflowSupabaseClient) {
    return window._typeflowSupabaseClient;
  }

  const cfg = window.TYPEFLOW_SUPABASE_CONFIG;
  if (
    !cfg ||
    !cfg.url ||
    cfg.url.includes("YOUR_PROJECT_REF") ||
    !cfg.publishableKey ||
    cfg.publishableKey.includes("YOUR_SB_PUBLISHABLE_KEY")
  ) {
    console.warn(
      "[TypeFlow] Supabase is not configured yet. Update supabase-config.js with your Project URL and publishable key."
    );
    return null;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error(
      "[TypeFlow] @supabase/supabase-js SDK is not loaded yet. Add the pinned CDN script before calling getTypeFlowSupabase()."
    );
    return null;
  }

  window._typeflowSupabaseClient = window.supabase.createClient(
    cfg.url,
    cfg.publishableKey
  );
  return window._typeflowSupabaseClient;
};
