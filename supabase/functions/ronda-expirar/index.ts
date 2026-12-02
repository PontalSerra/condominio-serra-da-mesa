// Execução server-side. O token de agendamento nunca faz parte dos arquivos do app.
const bucket = "ronda-medidores";
const origin = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const secret = Deno.env.get("RONDA_CRON_SECRET");
const response = (status: number, body: object) => Response.json(body, { status });
const headers = { apikey: key ?? "", Authorization: "Bearer " + key, "Content-Type": "application/json" };

function sameSecret(input: string, expected: string) {
  const left = new TextEncoder().encode(input), right = new TextEncoder().encode(expected);
  let difference = left.length ^ right.length;
  for (let index = 0; index < right.length; index++) difference |= (left[index] ?? 0) ^ right[index];
  return difference === 0;
}
async function db(body: object) {
  const reply = await fetch(origin + "/rest/v1/rpc/pontal_ronda_cleanup", {
    method: "POST", headers, body: JSON.stringify(body),
  });
  if (!reply.ok) throw new Error("A consulta de expiração falhou.");
  return await reply.json() as string[];
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return response(405, { ok: false });
  if (!secret || secret.length < 32 || !key || !origin) return response(503, { ok: false });
  if (!sameSecret(request.headers.get("x-ronda-secret") ?? "", secret)) return response(401, { ok: false });
  try {
    let removed = 0;
    for (let batch = 0; batch < 8; batch++) {
      const paths = await db({ p_deleted: null });
      if (!paths.length) break;
      const deletion = await fetch(origin + "/storage/v1/object/" + bucket, {
        method: "DELETE", headers, body: JSON.stringify({ prefixes: paths }),
      });
      if (!deletion.ok) throw new Error("A eliminação dos arquivos falhou.");
      await db({ p_deleted: paths });
      removed += paths.length;
      if (paths.length < 100) break;
    }
    return response(200, { ok: true, processed: removed });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Falha na expiração de fotos.");
    return response(502, { ok: false });
  }
});
