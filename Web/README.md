# SeatCraft Web

The browser edition of the [SeatCraft desktop app](../README.md): the same five screens, the same rules and the same data format, rebuilt as a static website.

**Live:** [seatcraft.abdulhannan.site](https://seatcraft.abdulhannan.site) (sample programme) · [/production/](https://seatcraft.abdulhannan.site/production/) (starts clean, three venues only)

Plain HTML, CSS and JavaScript modules. No framework, no build step, no server code.

## Where the data lives

Bookings are saved in **the browser you use** (`localStorage`), just as the desktop app keeps one local file per computer. Visitors do not see each other's bookings, and clearing the browser's site data erases them.

| Edition | Address | Storage key |
|---|---|---|
| Demo | `/` | `SeatCraft/Demo/seatcraft.txt` |
| Production | `/production/` | `SeatCraft/Production/seatcraft.txt` |

The text is in the same `SEATCRAFT|1` format as the desktop file. Saved data is read again before every command, so two open tabs cannot sell the same seat twice.

## Structure

| File | Role | Desktop counterpart |
|---|---|---|
| `js/core.js` | tickets, venues, events, bookings, scheduling, storage: every rule | `Source/src/core/` |
| `js/seed.js` | venues and sample programme | `SeedData` |
| `js/controller.js` | shapes core objects for the screens, forwards actions | `AppController` |
| `js/theme.js`, `js/art.js` | colours, posters, generated posters | `Theme.qml`, `EventArt.qml`, `GeneratedArt.qml` |
| `js/plan.js` | seats, venue plans, view from a seat | `SeatGlyph.qml`, `VenuePlan.qml`, `ViewFromSeat.qml` |
| `js/ticket.js` | ticket image and PDF | ticket download in `BookingsPage.qml` |
| `js/pages/` | Discover, Seats, Bookings, Venues, Organizer | the `*Page.qml` files |
| `js/main.js` | routing, rendering, events | `Main.qml` |

## Run it locally

Browsers do not load JavaScript modules from `file://`, so use any static server:

```
cd Web
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Tests

```
npm test
```

81 checks (Node.js 18 or newer, nothing to install): the desktop suite ported to JavaScript, plus a few extra.

## Deploy

Upload the contents of this folder to the web root of any static host. `.htaccess` adds the HTTPS redirect, security headers and compression on Apache or LiteSpeed. `README.md`, `package.json` and `tests/` are not needed on the server.

## Differences from the desktop app

- Tickets go to the browser's Downloads folder, and **Open PDF** replaces **Open folder**.
- If the saved data is damaged, **Save a copy of the data** replaces **Close SeatCraft**.
- Layouts adapt to tablets and phones.
- Posters show the event's real month. The desktop app always prints "NOV" there.
