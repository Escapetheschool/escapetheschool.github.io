# St. Paul Escape — Grand Atrium Edition

A first-person stealth escape game that runs in the browser.

**[Play it →](https://escapetheschool.github.io/)**

You start inside the Grand Caged Central Hall of St. Paul. The gates are locked, the cameras are live, and the patrols are already walking their rounds. Slip out through the atrium archways, hack the breaker in the Computer Lab, crack the Principal's safe upstairs, and get out through any gate before someone catches you.

Nothing to install — it runs entirely in the browser.

## Objectives

- [ ] **Hack the Breaker** — Computer Lab
- [ ] **Crack the Safe** — Principal's office, 1F
- [ ] **Escape** — through any gate

The run counts as a win when all three are done. Get spotted and it's back to the entrance.

## What's in the school

| | |
|---|---|
| **Grand caged atrium** | The central hall you start in, with archways leading out to the rest of the building |
| **Articulated NPCs** | Patrolling staff who move through the school and will catch you |
| **Logic puzzles** | The breaker and the safe are puzzles to solve, not switches to find |
| **Cameras & lockers** | Security cameras to stay out of sight of, and lockers to hide in |

## Controls

| Input | Action |
|---|---|
| `W` `A` `S` `D` | Move |
| Mouse | Look |
| `E` | Interact / hide |
| `Space` | Jump |
| `Shift` | Sprint |
| `Ctrl` | Sneak |
| `Esc` | Abort the current puzzle screen |

## Playing it locally

The game is a static site served by GitHub Pages. To run a copy on your machine, clone the repository and serve the folder over HTTP:

```bash
git clone https://github.com/escapetheschool/escapetheschool.github.io.git
cd escapetheschool.github.io
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

Serve it rather than opening `index.html` directly from disk — browsers often block a page's assets and modules when it is loaded over `file://`.

## Found a bug?

Open an issue on the repository with what you did, what you expected, and what happened instead.
