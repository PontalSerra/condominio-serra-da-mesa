let client;

export async function electionPilotAccess() {
  if (!client) {
    const config = window.PONTAL_CONFIG || {};
    const { createClient } = await import('./vendor/supabase.js');
    client = createClient(config.supabaseUrl, config.supabaseAnonKey, { auth: { autoRefreshToken: false } });
  }
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session) return 'login';
  const { data, error } = await client.rpc('pontal_election_pilot_access');
  if (error) throw error;
  return data === true ? 'allowed' : 'restricted';
}

if (globalThis.customElements) {
  customElements.define('pontal-election-link', class extends HTMLElement {
    connectedCallback() {
      electionPilotAccess().then(access => {
        if (access === 'allowed') this.hidden = false;
      }).catch(error => console.warn('Acesso ao piloto de eleições indisponível.', error.code || error.name));
    }
  });
}
