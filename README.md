# Teamplaner (Arbeitstitel)

Selbstgebauter Ersatz für SpielerPlus – fokussiert auf das, was wir wirklich nutzen:
**Eltern melden ihre Kinder für Spiele und Trainings an oder ab.**

Status: Umsetzung begonnen (Stand 2026-10-31)

## Problem

- Eltern zum Zu-/Absagen zu bewegen ist mühsam – das ist **das** Kernproblem.
- Der Saisonplan steht zu Saisonbeginn fest, Eltern sollen dann einmal für die ganze Saison zusagen.
- SpielerPlus nervt: Werbung, seltsame Oberfläche, zu viele ungenutzte Funktionen,
  Trainer und Kinder gemischt in der Spielerliste, Upselling / Cross-Selling.

## Ziel (MVP in einem Satz)

Eltern öffnen **einen persönlichen Link**, sehen die ganze Saison ihres Kindes auf einer Seite,
tippen **„Bei allen dabei“** und nehmen nur die Ausnahmen raus – fertig in unter einer Minute.

## Rahmen

- 2 Teams: **Schüler** und **Jugend**, je max. ~16 Kinder
- Spiele **und** Trainings
- Nur **Dabei / Nicht dabei** – kein „Vielleicht“
- Ein Elternteil kann mehrere Kinder haben
- **Keine** Gebühren, **keine** Spielerstatistiken, **keine** App-Store-App (99 €/Jahr nur wenn zwingend nötig)
- **Eigene App auf Vercel** unter `team.bretten-kangaroos.net`, Optik wie die Homepage (Stack wie die Rezepte-App)
- **Anbindung an Claude ist Pflicht** – nur für Martin über Claude Code, so einfach wie möglich
- Datenbank: Postgres (Neon, Frankfurt); kein Chat (WhatsApp-Gruppe bleibt)

## Dokumente

| Datei                                            | Inhalt                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| [docs/features.md](docs/features.md)             | Rollen, Abläufe, MVP vs. später                                                      |
| [docs/data-model.md](docs/data-model.md)         | Datenmodell                                                                          |
| [docs/tech.md](docs/tech.md)                     | Technik: Vercel-Stack, Benachrichtigungen, Claude-Anbindung                          |
| [docs/design.md](docs/design.md)                 | Farben, Schriften, Bausteine, Liste der Mockup-Screens                               |
| [mockup/canvas/](mockup/canvas/)                 | Klickbares Mockup (Claude Design): https://claude.ai/artifact/XgvhWom64h8uwr7DSxjNDY |
| [docs/open-questions.md](docs/open-questions.md) | Offene Fragen                                                                        |

## Stand & nächste Schritte (2026-10-31)

- [x] Anforderungen, Datenmodell, Technik entschieden (Vercel, Neon, Astro mit Server-Rendering)
- [x] Klickbares Mockup in Claude Design
- [x] Mockup an die Trainer geschickt – Rückmeldung: passt (2026-10-31)
- [ ] Offene Punkte in [docs/open-questions.md](docs/open-questions.md) klären
- [x] Projekt aufgesetzt (Astro, Tailwind, Preact) + Eltern-Saisonansicht (Spiele, Trainings, „Bei allen dabei“) – lokal mit Testdaten
- [x] Vercel-Projekt (fra1) + Neon-Datenbank (Frankfurt), Testdaten online
- [x] Subdomain `team.bretten-kangaroos.net` (A-Record bei IONOS → Vercel, 2026-10-31)
- [x] Trainer-Ansicht (Übersicht mit Matrix, Termin mit Listen + Hinweis + WhatsApp-Text) + Admin-API für Claude
- [x] Mailversand (IONOS-SMTP, Absender teamplaner@bretten-kangaroos.net) – live seit 2026-10-31
- [x] Erinnerungs-Mails mit Antwort-Knöpfen (Cron täglich, Admin-API) – Cron erst aktiv mit `CRON_SECRET`
- [x] Trainer: Termine anlegen, bearbeiten, absagen; verlegtes Spiel → Mail an Familien mit Zusage
- [x] Mail an Trainer bei Änderung nach dem Stichtag
- [x] Erinnerungsplan im Trainerbereich (gesendet + geplant)
- [x] Web Push: Hinweis am Termin an Familien mit Zusage, späte Änderungen an Trainer (Push, sonst Mail), „Zum Home-Bildschirm“, Trainer sieht, wer keine Benachrichtigungen hat
- [x] Eltern: Abwesenheit (mit Ferien-Schnellauswahl), Ferienfrage, Kalender-Abo
- [x] Eltern + Trainer: „Link verloren?“ (`/link`)
- [x] Backup: `npm run db:backup:neon` / `db:restore:neon`, wöchentlich als geplante Claude-Aufgabe auf Martins Mac

## Entwicklung

```bash
npm install
npm run db:reset   # lokale Datenbank (PGlite in .pglite/) mit Testdaten neu anlegen
npm run dev        # http://localhost:4321/f/dev-mueller (Familie mit 2 Kindern in 2 Teams)
                   # http://localhost:4321/f/dev-wagner (Geschwister im selben Team)
                   # http://localhost:4321/t/dev-trainer (Trainerbereich)
```

Mails landen lokal in der Konsole von `npm run dev`. Ohne `DATABASE_URL` läuft die App gegen eine eingebettete Postgres-Datenbank (PGlite), es muss nichts
installiert werden. Danach `npm run dev` neu starten (die laufende App hält die alte Datei offen).

**Neon (Produktion):** Verbindung in `.env.neon` (nicht `.env`, sonst schreibt auch `npm run dev` dorthin).
Schema-Änderungen = neue Datei in `db/migrations/`, dann `npm run db:migrate:neon`.
`npm run db:seed:neon` füllt eine leere Datenbank mit Testdaten (zufällige Links).
Prüfen: `npm test`, `npm run check`, `npm run lint`.

## Leitplanken

1. **Zusagen muss reibungslos sein.** Kein Passwort, kein Login, kein App-Download.
2. **Mobile first.** Am Handy, oft aus der WhatsApp-Gruppe heraus.
3. **Weniger ist mehr.** Keine Werbung, keine Funktion, die wir nicht nutzen.
4. **DSGVO ernst nehmen.** Daten von Minderjährigen – so wenig wie möglich speichern.
