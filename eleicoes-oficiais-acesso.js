let client;

export async function electionClient(anonymous = false) {
  const config = window.PONTAL_CONFIG || {};
  if (!client || anonymous) {
    const { createClient } = await import('./vendor/supabase.js');
    if (anonymous) return createClient(config.supabaseUrl, config.supabaseAnonKey, { auth: {
      persistSession:false, autoRefreshToken:false, detectSessionInUrl:false, storageKey:'pontal-urna-anonima'
    } });
    client = createClient(config.supabaseUrl, config.supabaseAnonKey, { auth:{ autoRefreshToken:false } });
  }
  return client;
}

if (globalThis.customElements) {
  customElements.define('pontal-official-election-link', class extends HTMLElement {
    async connectedCallback() {
      try {
        const api = await electionClient();
        const { data } = await api.rpc('pontal_official_elections_read');
        if (!this.isConnected) return;
        this.hidden = this.hasAttribute('open-only')
          ? !data?.elections?.some(election => election.state === 'open' && Date.parse(election.vote_ends_at) > Date.now())
          : !(data?.manager || data?.elections?.length);
      } catch {
        this.hidden = true;
      }
    }
  });
}
