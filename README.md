# MLBB Draft Helper

A drafting tool for Mobile Legends: Bang Bang. Add the enemy's picks, your team's picks and the bans, and it ranks the heroes left by how well they would do in this draft.

**Live:** https://mlbb-draft-nu.vercel.app

![A draft in progress: your team, the enemy team, bans and ranked pick suggestions with reasons](docs/screenshot.jpg)

## How picks are scored

For every hero still available:

- **Counters:** for each enemy hero, the win-rate change (percentage points) in Moonton's ranked matchup data, in both directions, plus Moonton's official "weak against / strong against" advice. A few matchups are huge (20–40 pp), so each pair is capped at 12 so one matchup can't decide everything.
- **Synergy:** each teammate who lists this hero as a top duo partner (MLBBMETA) or "works well with" (Moonton) adds points.
- **Lanes:** a hero whose lane is still open gets +4, and a lane that's already taken costs −6. By default the list only shows heroes for the open lanes; pick "Any lane" to see everything.

Every suggestion shows its reasons, such as "Counters Granger (Granger −7.5 pp)", "Works with Tigreal" or "Fills Gold". **Ban ideas** are the heroes that beat the most of your picks. The draft is saved in the link, so **Copy link** shares it.

## Data

| File | What | Source |
| :--- | :--- | :--- |
| `data/heroes.json` | role, lane, top 5 counters, top 5 favourable matchups, Moonton's advice | [MLBB.GG counters](https://mlbb.gg/counter) (Moonton ranked data, all ranks, imported 18 Dec 2026) |
| `data/synergy.json` | top 12 duo partners per hero | [MLBBMETA synergy](https://mlbbmeta.com/synergy/) |
| hero portraits | `Hero<n>-icon.png` and `Hero<n>-portrait.png`, loaded from the wiki's image server | [MLBB Wiki](https://mobile-legends.fandom.com/wiki/MLBB_Wiki) |

Rows in `heroes.json` are `[name, roles, lane, art, countered[[hero, pp]], beats[[hero, pp]], weak[hero], strong[hero], synergy[hero]]`. Heroes are referenced by their position in the list, which is sorted by name. `art` is `iconHash|portraitHash|wikiNumber`: MediaWiki stores files in folders named after the md5 of the file name. Roles: A Assassin, T Tank, F Fighter, M Mage, Mk Marksman, S Support.

## Files

```
index.html   page
style.css    styles
app.js       draft board, hero pool, suggestions, hero details
score.js     the scoring (pure functions)
tests/       node tests: node tests/score.test.mjs
```

Plain HTML, CSS and JS, with no build step. Fan-made and not affiliated with Moonton. Hero art © Moonton.
