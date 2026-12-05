// State changes of the season page, kept pure so the page can update at once and roll back.
import { isoDay, longMonth } from './format.ts';
import type { SeasonChild, SeasonEvent, Status } from './season.ts';

/** What a push is about; the page names it on the event the push leads to. */
export const EVENT_NEWS = {
  hinweis: 'Hinweis vom Trainer',
  abgesagt: 'Fällt aus',
  wieder: 'Findet doch statt',
  geaendert: 'Zeit oder Ort geändert',
} as const;

export type EventNews = keyof typeof EVENT_NEWS;

/** Where a push about an event leads: the season page, at that event. */
export function eventLink(eventId: string, news: EventNews) {
  return `/?termin=${eventId}&neu=${news}`;
}

/** The child and tab that show an event; undefined when it is over or not theirs. */
export function findEvent(children: SeasonChild[], eventId: string) {
  for (const child of children) {
    if (child.games.some((e) => e.id === eventId))
      return { playerId: child.playerId, tab: 'games' as const };
    if (child.trainings.some((e) => e.id === eventId))
      return { playerId: child.playerId, tab: 'trainings' as const };
  }
  return undefined;
}

/** Open = needs an answer and has none (cancelled games don't count). */
export function isOpen(event: { cancelled: boolean; status: unknown }) {
  return !event.cancelled && event.status === null;
}

export function openGames<E extends { cancelled: boolean; status: unknown }>(child: {
  games: E[];
}) {
  return child.games.filter(isOpen);
}

function withStatus(event: SeasonEvent, status: Status | null) {
  const wasIn = event.status === 'in';
  const isIn = status === 'in';
  return { ...event, status, confirmed: event.confirmed + Number(isIn) - Number(wasIn) };
}

/**
 * Sets the answer of one child for some events; the team count follows, also on the same events
 * of siblings in the team.
 */
export function applyStatus(
  children: SeasonChild[],
  playerId: string,
  statuses: Map<string, Status | null>,
) {
  const child = children.find((c) => c.playerId === playerId);
  if (!child) return children;
  const delta = new Map<string, number>();
  for (const e of [...child.games, ...child.trainings]) {
    if (!statuses.has(e.id)) continue;
    const change = Number(statuses.get(e.id) === 'in') - Number(e.status === 'in');
    if (change !== 0) delta.set(e.id, change);
  }
  const own = (events: SeasonEvent[]) =>
    events.map((e) => (statuses.has(e.id) ? withStatus(e, statuses.get(e.id) ?? null) : e));
  const count = (events: SeasonEvent[]) =>
    events.map((e) =>
      delta.has(e.id) ? { ...e, confirmed: e.confirmed + (delta.get(e.id) ?? 0) } : e,
    );
  return children.map((c) => {
    if (c.playerId === playerId) return { ...c, games: own(c.games), trainings: own(c.trainings) };
    if (!c.games.some((e) => delta.has(e.id))) return c;
    return { ...c, games: count(c.games), trainings: count(c.trainings) };
  });
}

/** The current answers of a child for some events, to roll back a failed save. */
export function currentStatuses(child: SeasonChild, eventIds: string[]) {
  const all = [...child.games, ...child.trainings];
  return new Map(eventIds.map((id) => [id, all.find((e) => e.id === id)?.status ?? null]));
}

function addDays(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * The rest of this week (today to Sunday, Berlin days); when nothing is left, next week.
 * Null when neither week has anything.
 */
export function upcomingWeek<E extends { startsAt: string }>(
  child: { games: E[]; trainings: E[] },
  today: string,
) {
  const all = [...child.games, ...child.trainings].sort((a, b) =>
    a.startsAt.localeCompare(b.startsAt),
  );
  const monday = addDays(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7));
  const weeks = [
    { label: 'Diese Woche', from: monday, start: today, to: addDays(monday, 6) },
    {
      label: 'Nächste Woche',
      from: addDays(monday, 7),
      start: addDays(monday, 7),
      to: addDays(monday, 13),
    },
  ] as const;
  for (const { label, from, start, to } of weeks) {
    const events = all.filter((e) => {
      const day = isoDay(e.startsAt);
      return day >= start && day <= to;
    });
    // from, to: YYYY-MM-DD, Monday and Sunday
    if (events.length > 0) return { label, from, to, events };
  }
  return null;
}

/** Trainings grouped by month ("Mai"), for the trainings tab. */
export function trainingsByMonth<E extends { startsAt: string }>(child: { trainings: E[] }) {
  const months: { label: string; trainings: E[] }[] = [];
  for (const training of child.trainings) {
    const label = longMonth(training.startsAt);
    const last = months.at(-1);
    if (last?.label === label) last.trainings.push(training);
    else months.push({ label, trainings: [training] });
  }
  return months;
}

export type Week = NonNullable<ReturnType<typeof upcomingWeek<ViewEvent>>>;

/** One child's answer to an event of a view. */
export type ChildAnswer = { playerId: string; firstName: string; status: Status | null };

/**
 * An event as a view shows it. `status` is the answer of all its children: the same for all,
 * null while one of them is open, "mixed" when they answered differently.
 */
export type ViewEvent = Omit<SeasonEvent, 'status'> & {
  status: Status | 'mixed' | null;
  answers: ChildAnswer[];
};

/**
 * What one button at the top of the season page shows: one child, or siblings in the same
 * team together, where every answer counts for all of them.
 */
export type ChildView = {
  key: string;
  label: string;
  /** "Lina und Jakob" */
  names: string;
  playerIds: string[];
  teamName: string;
  season: number;
  games: ViewEvent[];
  trainings: ViewEvent[];
};

export function joinNames(names: string[]) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`;
}

/** "Beide" for two children, "Alle" for more. */
export function together(n: number) {
  return n === 2 ? 'Beide' : 'Alle';
}

function joinStatus(statuses: (Status | null)[]) {
  if (statuses.every((s) => s === statuses[0])) return statuses[0];
  return statuses.includes(null) ? null : ('mixed' as const);
}

function joinEvents(children: SeasonChild[], pick: (c: SeasonChild) => SeasonEvent[]) {
  const [first, ...rest] = children;
  const others = rest.map((c) => ({ child: c, byId: new Map(pick(c).map((e) => [e.id, e])) }));
  // Trainings without an answer count as "in"
  const plain = (e: SeasonEvent) => (e.type === 'training' ? (e.status ?? 'in') : e.status);
  return pick(first).map((event) => {
    const own = [
      { child: first, event },
      ...others.flatMap(({ child, byId }) => {
        const e = byId.get(event.id);
        return e ? [{ child, event: e }] : [];
      }),
    ];
    return {
      ...event,
      status: own.length === 1 ? event.status : joinStatus(own.map((o) => plain(o.event))),
      answers: own.map((o) => ({
        playerId: o.child.playerId,
        firstName: o.child.firstName,
        status: plain(o.event),
      })),
    };
  });
}

function view(children: SeasonChild[], label: string) {
  const [first] = children;
  return {
    key: children.map((c) => c.playerId).join('+'),
    label,
    names: joinNames(children.map((c) => c.firstName)),
    playerIds: children.map((c) => c.playerId),
    teamName: first.teamName,
    season: first.season,
    games: joinEvents(children, (c) => c.games),
    trainings: joinEvents(children, (c) => c.trainings),
  };
}

/**
 * The buttons at the top of the season page: each child on its own; siblings in the same team
 * also together, first, since they usually come together.
 */
export function childViews(children: SeasonChild[]) {
  const teams = new Map<string, SeasonChild[]>();
  for (const child of children) {
    const key = `${child.season} ${child.teamName}`;
    teams.set(key, [...(teams.get(key) ?? []), child]);
  }
  return [...teams.values()].flatMap((team) =>
    team.length === 1
      ? [view(team, `${team[0].firstName} · ${team[0].teamName}`)]
      : [
          view(team, `${team.map((c) => c.firstName).join(' + ')} · ${team[0].teamName}`),
          ...team.map((c) => view([c], c.firstName)),
        ],
  );
}
