// What the family centre reads, in one place.
//
// The screen draws nothing it did not read: the member list comes from
// profiles, the week's numbers from scan_history, the alert's reason from the
// scan the alert points at, and the shared number from scans two members
// really made. No table is invented here, and nothing is estimated.

import { getAuthHeaders } from '../../lib/api';
import supabase from '../../lib/supabase';
import { renderReasons } from '../../lib/reasons';

export const FAMILY_MAX_MEMBERS = 5;

interface ScanRow {
  id: string;
  user_id: string;
  verdict: string | null;
  explanation: string | null;
  content_preview: string | null;
  created_at: string;
}

interface AlertRowRaw {
  id: string;
  senior_id: string;
  threat_id: string | null;
  message: string | null;
  alert_type: string;
  created_at: string;
}

interface ProfileRow {
  id: string;
  full_name: string | null;
  guardian_id: string | null;
  share_level: string | null;
  last_seen: string | null;
}

export interface Member {
  id: string;
  name: string;
  isMe: boolean;
  isGuardian: boolean;
  shareLevel: 'checks' | 'alerts' | 'location';
  lastSeen: string | null;
}

export interface WeekLine {
  suspicious: number;
  dangerous: number;
  lastCheck: string | null;
}

export interface AlertRow {
  id: string;
  memberId: string;
  verdict: 'safe' | 'suspicious' | 'dangerous' | null;
  reason: string | null;
  preview: string | null;
  createdAt: string;
}

export interface SharedRow {
  preview: string;
  verdict: 'suspicious' | 'dangerous';
  count: number;
  at: string;
}

const LEVELS: Member['shareLevel'][] = ['checks', 'alerts', 'location'];

function levelOf(value: unknown): Member['shareLevel'] {
  return typeof value === 'string' && (LEVELS as string[]).includes(value)
    ? (value as Member['shareLevel'])
    : 'checks';
}

/** The circle: me, the people I guard, and the person who guards me. */
export async function loadCircle(userId: string): Promise<Member[]> {
  if (!userId) return [];
  const { data: meRow, error: meError } = await supabase
    .from('profiles')
    .select('id, full_name, guardian_id, share_level, last_seen')
    .eq('id', userId)
    .maybeSingle();
  const me = meRow as ProfileRow | null;
  if (meError) throw new Error(meError.message);
  if (!me) return [];

  const ids = [userId];
  if (me.guardian_id) ids.push(me.guardian_id as string);

  const { data: guardedRows, error } = await supabase
    .from('profiles')
    .select('id, full_name, guardian_id, share_level, last_seen')
    .eq('guardian_id', userId);
  if (error) throw new Error(error.message);
  const guarded = (guardedRows ?? []) as ProfileRow[];

  // The person who guards me belongs on this screen too. Without their row the
  // circle was one face: a person who joined with a code could not see whose
  // circle they were in, and the name of their guardian never existed here.
  let guardian: ProfileRow | null = null;
  if (me.guardian_id && me.guardian_id !== userId) {
    const { data: guardianRow } = await supabase
      .from('profiles')
      .select('id, full_name, guardian_id, share_level, last_seen')
      .eq('id', me.guardian_id)
      .maybeSingle();
    guardian = (guardianRow as ProfileRow | null) ?? null;
  }

  const rows: ProfileRow[] = [me, ...(guardian ? [guardian] : []), ...guarded.filter((row) => row.id !== userId && row.id !== guardian?.id)];
  const seen = new Set<string>();
  const members: Member[] = [];
  for (const row of rows) {
    if (seen.has(row.id as string)) continue;
    seen.add(row.id as string);
    members.push({
      id: row.id as string,
      name: (row.full_name as string) || '',
      isMe: row.id === userId,
      isGuardian: row.id === me.guardian_id,
      shareLevel: levelOf(row.share_level),
      lastSeen: (row.last_seen as string) ?? null,
    });
  }
  // A member cannot read the guardian's profile row: the table is closed to
  // everyone but its owner, so the row above comes back empty and the circle
  // stayed one face. The server names the guardian in the alerts answer it
  // already gives, and that name is what goes on the screen.
  if (me.guardian_id && !members.some((member) => member.id === me.guardian_id)) {
    let guardianName = '';
    try {
      const response = await fetch('/api/v1/family/alerts', { headers: await getAuthHeaders() });
      if (response.ok) {
        const body = (await response.json()) as { me?: { guardianName?: string | null } };
        guardianName = String(body.me?.guardianName ?? '');
      }
    } catch {
      // No name is better than an invented one.
    }
    members.splice(1, 0, {
      id: me.guardian_id as string,
      name: guardianName,
      isMe: false,
      isGuardian: true,
      shareLevel: 'checks',
      lastSeen: null,
    });
  }
  return members.slice(0, FAMILY_MAX_MEMBERS);
}

/** The week, per member: two numbers and the last time a check ran. */
export async function loadWeek(memberIds: string[]): Promise<Record<string, WeekLine>> {
  const out: Record<string, WeekLine> = {};
  for (const id of memberIds) out[id] = { suspicious: 0, dangerous: 0, lastCheck: null };
  if (memberIds.length === 0) return out;

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('scan_history')
    .select('user_id, verdict, created_at')
    .in('user_id', memberIds)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  const scans = (data ?? []) as unknown as ScanRow[];

  for (const row of scans) {
    const line = out[row.user_id as string];
    if (!line) continue;
    if (row.verdict === 'suspicious') line.suspicious += 1;
    if (row.verdict === 'dangerous') line.dangerous += 1;
    if (!line.lastCheck) line.lastCheck = row.created_at as string;
  }
  return out;
}

/** Alerts, each with the reason written on the scan that raised it. */
export async function loadAlerts(userId: string, members: Member[]): Promise<AlertRow[]> {
  if (!userId) return [];
  const { data, error } = await supabase
    .from('family_alerts')
    .select('id, senior_id, threat_id, message, alert_type, created_at')
    .eq('guardian_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as AlertRowRaw[];
  const threatIds = rows.map((row) => row.threat_id).filter(Boolean) as string[];

  let scans: Record<string, { verdict: string; explanation: string | null; content_preview: string | null }> = {};
  if (threatIds.length > 0) {
    const { data: found } = await supabase
      .from('scan_history')
      .select('id, verdict, explanation, content_preview')
      .in('id', threatIds);
    for (const scan of (found ?? []) as unknown as ScanRow[]) {
      scans[scan.id as string] = {
        verdict: scan.verdict as string,
        explanation: (scan.explanation as string) ?? null,
        content_preview: (scan.content_preview as string) ?? null,
      };
    }
  }

  const nameOf = new Map(members.map((member) => [member.id, member.name]));
  return rows.map((row) => {
    const scan = row.threat_id ? scans[row.threat_id as string] : undefined;
    return {
      id: row.id as string,
      memberId: row.senior_id as string,
      verdict: (scan?.verdict as AlertRow['verdict']) ?? null,
      reason: scan?.explanation ?? (row.message as string) ?? null,
      preview: scan?.content_preview ?? null,
      createdAt: row.created_at as string,
      memberName: nameOf.get(row.senior_id as string) ?? '',
    } as AlertRow & { memberName: string };
  });
}

/**
 * The reason a guardian reads, in their own language.
 *
 * The scan stores its explanation as the engine's own codes, joined with
 * semicolons. Printing that string put «MSG_ACCOUNT_THREAT; MSG_CREDENTIAL_ASK;
 * …» in front of a family member: a code is not a reason. Each code is turned
 * into the sentence the rest of the app already uses, and a code nobody wrote a
 * sentence for says nothing at all rather than showing itself.
 */
export function reasonSentence(reason: string | null, language: string): string | null {
  const raw = String(reason ?? '').trim();
  if (!raw) return null;
  // A sentence written by a person (the stored message, already prose) is kept.
  if (!/^[A-Z0-9_]+(;\s*[A-Z0-9_]+)*$/.test(raw)) return raw;
  const codes = raw.split(';').map((code) => code.trim()).filter(Boolean);
  const sentences = renderReasons(codes.map((code) => ({ code, severity: 'medium' })) as never, language, 2);
  const said = sentences.map((line) => line.trim()).filter(Boolean).join(' · ');
  return said || null;
}

/** What one member met, that another member met too. */
export async function loadShared(memberIds: string[]): Promise<SharedRow[]> {
  if (memberIds.length < 2) return [];
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('scan_history')
    .select('user_id, verdict, content_preview, created_at')
    .in('user_id', memberIds)
    .in('verdict', ['suspicious', 'dangerous'])
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);
  const rowsShared = (data ?? []) as unknown as ScanRow[];

  const byPreview = new Map<string, { users: Set<string>; verdict: 'suspicious' | 'dangerous'; at: string }>();
  for (const row of rowsShared) {
    const preview = String(row.content_preview ?? '').trim();
    if (!preview) continue;
    const entry = byPreview.get(preview);
    const verdict = row.verdict === 'dangerous' ? 'dangerous' : 'suspicious';
    if (!entry) {
      byPreview.set(preview, { users: new Set([row.user_id as string]), verdict, at: row.created_at as string });
      continue;
    }
    entry.users.add(row.user_id as string);
    if (verdict === 'dangerous') entry.verdict = 'dangerous';
  }

  return [...byPreview.entries()]
    .filter(([, entry]) => entry.users.size >= 2)
    .map(([preview, entry]) => ({ preview, verdict: entry.verdict, count: entry.users.size, at: entry.at }))
    .slice(0, 5);
}

/** The admin side: the level a guardian sets for a member. */
export async function setMemberLevel(memberId: string, level: Member['shareLevel']): Promise<boolean> {
  const client = supabase as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<{ error: { message?: string } | null }>;
  };
  const { error } = await client.rpc('set_share_level', { p_member: memberId, p_level: level });
  return !error;
}
