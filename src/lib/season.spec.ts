import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from './db/client.ts';
import { createTestDb, insert } from './db/test-db.ts';
import { setResponses } from './season.ts';

const NOW = new Date('2027-04-01T10:00:00Z');

let db: Db;
let close: () => Promise<void>;
let guardian: string;
let lina: string;
let jakob: string;
let other: string;
let game: string;

async function answers() {
  const rows = await db.query<{ first_name: string; status: string }>(
    `SELECT p.first_name, r.status FROM response r JOIN player p ON p.id = r.player_id
      WHERE r.event_id = $1 ORDER BY p.first_name`,
    [game],
  );
  return Object.fromEntries(rows.map((r) => [r.first_name, r.status]));
}

beforeEach(async () => {
  ({ db, close } = await createTestDb());
  const team = await insert(db, 'team', { name: 'Schüler', season: 2027 });
  guardian = await insert(db, 'guardian', {
    name: 'Wagner',
    email: 'w@example.org',
    access_token_hash: 'a',
  });
  const child = async (name: string, guardianId: string) => {
    const id = await insert(db, 'player', {
      first_name: name,
      last_name_initial: 'W',
      birth_year: 2015,
    });
    await db.query('INSERT INTO team_member (team_id, player_id) VALUES ($1, $2)', [team, id]);
    await db.query('INSERT INTO guardianship (guardian_id, player_id) VALUES ($1, $2)', [
      guardianId,
      id,
    ]);
    return id;
  };
  lina = await child('Lina', guardian);
  jakob = await child('Jakob', guardian);
  const otherGuardian = await insert(db, 'guardian', {
    name: 'Other',
    email: 'o@example.org',
    access_token_hash: 'b',
  });
  other = await child('Noah', otherGuardian);
  game = await insert(db, 'event', {
    team_id: team,
    type: 'game',
    title: 'vs. Karlsruhe',
    starts_at: '2027-05-08T09:00:00Z',
  });
});
afterEach(() => close());

describe('setResponses', () => {
  it('answers for siblings at once, only for the own children', async () => {
    const saved = await setResponses(db, guardian, [lina, jakob, other], [game], 'out', {
      now: NOW,
    });
    expect(saved).toEqual([game]);
    expect(await answers()).toEqual({ Jakob: 'out', Lina: 'out' });
  });

  it('keeps given answers with onlyOpen', async () => {
    await setResponses(db, guardian, [lina], [game], 'out', { now: NOW });
    await setResponses(db, guardian, [lina, jakob], [game], 'in', { now: NOW, onlyOpen: true });
    expect(await answers()).toEqual({ Jakob: 'in', Lina: 'out' });
  });
});
