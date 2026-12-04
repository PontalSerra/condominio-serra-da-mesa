let client;

async function getElectionClient() {
  if (!client) {
    const config = window.PONTAL_CONFIG || {};
    const { createClient } = await import('./vendor/supabase.js');
    client = createClient(config.supabaseUrl, config.supabaseAnonKey, { auth: { autoRefreshToken: false } });
  }
  return client;
}

export async function electionPilotAccess() {
  const client = await getElectionClient();
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session) return 'login';
  const { data, error } = await client.rpc('pontal_election_pilot_access');
  if (error) throw error;
  return data === true ? 'allowed' : 'restricted';
}

export async function rehearsalAccess() {
  const client = await getElectionClient();
  const { data, error } = await client.rpc('pontal_election_rehearsal_access');
  if (error) throw error;
  return data === true;
}

async function readRows(query, order = ['id']) {
  for (const key of order) query = query.order(key);
  const rows = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await query.range(from, from + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export async function readRehearsalData(ownerId = null) {
  if (!await rehearsalAccess()) throw Error('Teste reservado à conta autorizada.');
  const client = await getElectionClient();
  const table = (name, fields, key = 'owner_id', order) =>
    readRows(client.from(name).select(fields).eq(key, ownerId), order);

  if (!ownerId) {
    const [owners, lots, access, financial] = await Promise.all([
      readRows(client.from('owners').select('id,name').eq('active', true)),
      readRows(client.from('lots').select('id,owner_id')),
      readRows(client.from('lot_access').select('owner_id,lot_id'), ['lot_id','owner_id']),
      readRows(client.from('financial_links').select('id,owner_id')),
    ]);
    const linked = new Set([...lots, ...access, ...financial].map(lot => lot.owner_id));
    return owners.filter(owner => linked.has(owner.id)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  const [owners, invoices, historical_invoices, payments, historical_payment_links, payment_adjustments] = await Promise.all([
    table('owners', 'id,opening_balance,opening_breakdown,opening_balance_source', 'id'),
    table('invoices', 'id,owner_id,period_id,due_date,current_amount,issued_at,imported_debt_id:snapshot->imported_debt_id'),
    table('historical_invoices', 'id,owner_id,period_id,due_date,original_amount,remaining_amount,paid_date,source_name'),
    table('payments', 'id,owner_id,paid_at,amount,debt_targets'),
    table('historical_payment_links', 'id,payment_id,allocations'),
    table('payment_adjustments', 'id,payment_id,effective_on,amount'),
  ]);
  if (!owners.length) throw Error('Cadastro indisponível para o teste.');
  return {
    owners,
    invoices: invoices.map(({ imported_debt_id, ...invoice }) => ({ ...invoice, snapshot: { imported_debt_id } })),
    historical_invoices, payments, historical_payment_links, payment_adjustments,
  };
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
