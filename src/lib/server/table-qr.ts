import {
  mapDiningTable,
  RawDiningTable,
  RawQrSession,
  RawTableOrder,
} from "@/lib/table-mapper";
import { createClient } from "@/utils/supabase/server";

export type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export function originFromRequest(request: Request) {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");

  if (forwardedHost) {
    return `${forwardedProto ?? url.protocol.replace(":", "")}://${forwardedHost}`;
  }

  return url.origin;
}

export async function createQrForTable(
  supabase: SupabaseServerClient,
  table: Pick<RawDiningTable, "id" | "number">,
  origin: string
) {
  const { error: deactivateError } = await supabase
    .from("qr_sessions")
    .update({ is_active: false })
    .eq("table_id", table.id)
    .eq("is_active", true);

  if (deactivateError) {
    throw new Error(deactivateError.message);
  }

  const { data: session, error: sessionError } = await supabase
    .from("qr_sessions")
    .insert({
      table_id: table.id,
      table_number: table.number,
      is_active: true,
      expires_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
    })
    .select("id,table_id,table_number,token,is_active,expires_at,created_at")
    .single();

  if (sessionError) {
    throw new Error(sessionError.message);
  }

  const qrCodeUrl = `${origin}/table/${table.number}?session=${session.token}`;
  const { data: updatedTable, error: updateError } = await supabase
    .from("dining_tables")
    .update({ qr_code_url: qrCodeUrl })
    .eq("id", table.id)
    .select("id,number,capacity,status,qr_code_url,created_at,updated_at")
    .single();

  if (updateError) {
    throw new Error(updateError.message);
  }

  return {
    table: updatedTable as RawDiningTable,
    session: session as RawQrSession,
  };
}

export async function loadMappedTables(supabase: SupabaseServerClient) {
  const [tablesResult, qrResult, ordersResult] = await Promise.all([
    supabase
      .from("dining_tables")
      .select("id,number,capacity,status,qr_code_url,created_at,updated_at")
      .order("number", { ascending: true }),
    supabase
      .from("qr_sessions")
      .select("id,table_id,table_number,token,is_active,expires_at,created_at")
      .eq("is_active", true)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }),
    supabase
      .from("orders")
      .select("id,order_number,status,total_amount,table_id,table_number,created_at")
      .eq("order_type", "DINE_IN")
      .in("status", ["PENDING", "CONFIRMED", "PREPARING", "DELIVERING"])
      .order("created_at", { ascending: false }),
  ]);

  if (tablesResult.error) throw new Error(tablesResult.error.message);
  if (qrResult.error) throw new Error(qrResult.error.message);
  if (ordersResult.error) throw new Error(ordersResult.error.message);

  const sessions = (qrResult.data ?? []) as RawQrSession[];
  const orders = (ordersResult.data ?? []) as RawTableOrder[];
  const sessionByTable = new Map<string, RawQrSession>();
  const orderByTable = new Map<string, RawTableOrder>();
  const orderByNumber = new Map<string, RawTableOrder>();

  sessions.forEach((session) => {
    if (!sessionByTable.has(session.table_id)) sessionByTable.set(session.table_id, session);
  });

  orders.forEach((order) => {
    if (order.table_id && !orderByTable.has(order.table_id)) {
      orderByTable.set(order.table_id, order);
    }
    if (order.table_number && !orderByNumber.has(order.table_number)) {
      orderByNumber.set(order.table_number, order);
    }
  });

  return ((tablesResult.data ?? []) as RawDiningTable[]).map((table) =>
    mapDiningTable(
      table,
      sessionByTable.get(table.id),
      orderByTable.get(table.id) ?? orderByNumber.get(String(table.number))
    )
  );
}

export async function loadMappedTableById(
  supabase: SupabaseServerClient,
  table: RawDiningTable,
  knownSession?: RawQrSession | null
) {
  const [qrResult, orderResult] = await Promise.all([
    knownSession
      ? Promise.resolve({ data: knownSession })
      : supabase
          .from("qr_sessions")
          .select("id,table_id,table_number,token,is_active,expires_at,created_at")
          .eq("table_id", table.id)
          .eq("is_active", true)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
    supabase
      .from("orders")
      .select("id,order_number,status,total_amount,table_id,table_number,created_at")
      .eq("order_type", "DINE_IN")
      .in("status", ["PENDING", "CONFIRMED", "PREPARING", "DELIVERING"])
      .or(`table_id.eq.${table.id},table_number.eq.${table.number}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return mapDiningTable(
    table,
    (qrResult.data as RawQrSession | null) ?? null,
    (orderResult.data as RawTableOrder | null) ?? null
  );
}

export async function generateQrForTables(
  supabase: SupabaseServerClient,
  origin: string,
  mode: "missing" | "all"
) {
  const currentTables = await loadMappedTables(supabase);
  const targets =
    mode === "all"
      ? currentTables
      : currentTables.filter((table) => !table.qrCodeUrl || !table.activeQrSession);

  for (const table of targets) {
    await createQrForTable(supabase, { id: table.id, number: table.number }, origin);
  }

  const tables = targets.length > 0 ? await loadMappedTables(supabase) : currentTables;

  return {
    tables,
    generatedCount: targets.length,
  };
}
