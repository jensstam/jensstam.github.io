# Seattle trip schedule (Dec 3-8, 2026)

Live at: https://jensstam.github.io/cjrt26/

## Editing the schedule

Everything you'd want to change lives in **`schedule.json`**. You don't need to touch the HTML, CSS or JS.

Each day looks like this:

```json
{
  "date": "2026-12-05",
  "codename": "Coast & Skyline",
  "note": "Optional grey note under the day title",
  "highlight": "Optional gold banner text (used for the anniversary)",
  "items": [
    { "time": "9:30 AM", "title": "Discovery Park", "details": "Coastal loop and beach", "place": "Discovery Park Seattle", "tag": "Sunset", "link": "https://..." }
  ]
}
```

Only `date` and each item's `title` are required. Everything else is optional:

| Field | What it does |
|---|---|
| `date` | `YYYY-MM-DD`. Day of week and day number are worked out from this. |
| `codename` | Big title on the day card. |
| `note` | Small note under the title. |
| `highlight` | Turns the card gold and shows a banner. |
| `time` | Like `6:30 PM`. Leave it `""` (or `"??"`) and it shows **TBD**. |
| `title` / `details` | The item and the small grey line under it. |
| `place` | Adds a **Map** link (Google Maps search for that text). |
| `tag` | Small label, e.g. `Optional`. `Sunset` shows in orange. |
| `link` | Adds a **Link** button (reservations, menus, etc). Must start with `http://` or `https://`. |

Items don't have to be in order in the file, but the page shows them in file order, so keep them sorted.

**JSON gotchas:** every item except the last in a list needs a comma after it, and all text goes in double quotes. If the page shows "Schedule didn't load", paste the file into jsonlint.com to find the typo.

## "Today" and "Next up"

The bar at the top uses Seattle time (set by `trip.timezone`), so it's right no matter where your phone thinks you are. To preview a different moment, add `?now=2026-12-05T13:00` to the URL.

## Testing locally

The page loads `schedule.json` with `fetch`, which browsers block for `file://` pages. Run `python3 -m http.server` in this folder and open http://localhost:8000.
