# SeatCraft Web

The browser edition of the [SeatCraft desktop app](../README.md): the same five screens, the same rules and the same data format, rebuilt as a website with shared, live bookings.

**Live:** [seatcraft.abdulhannan.site](https://seatcraft.abdulhannan.site) (sample programme) · [/production/](https://seatcraft.abdulhannan.site/production/) (starts clean, three venues only) · [/demo/](https://seatcraft.abdulhannan.site/demo/) (try everything, including the Organizer, in your own browser)

Plain HTML, CSS and JavaScript modules with a small Node.js server and MySQL. No framework, no build step, one dependency (`mysql2`).

## Shared bookings

| Address | Bookings |
|---|---|
| `/` | shared by everyone, sample programme |
| `/production/` | shared by everyone, starts clean |
| `/demo/` | saved in the visitor's own browser only |

- **One set of rules.** The server runs the same `core.js` and `controller.js` as the browser. Each command locks the edition's record in the database, so two people can never get the same seat.
- **Guests** need no account. They see the events on sale and which seats are taken, never other people's names. They can see, download and cancel only the bookings made in their own browser, up to 10 seats per booking. A random key in that browser proves which bookings are theirs; clearing site data loses it.
- **Organizers** sign in with a password. They see and cancel every booking, and create, move and publish events.
- Open screens update about every 8 seconds.

The data is stored in the same `SEATCRAFT|1` text format as the desktop file.

## Structure

The browser's files are in `public/`; nothing outside that folder is served.

| File | Role | Desktop counterpart |
|---|---|---|
| `js/core.js` | tickets, venues, events, bookings, scheduling, storage: every rule | `Source/src/core/` |
| `js/seed.js` | venues and sample programme | `SeedData` |
| `js/controller.js` | shapes core objects for the screens, forwards actions | `AppController` |
| `js/theme.js`, `js/art.js` | colours, posters, generated posters | `Theme.qml`, `EventArt.qml`, `GeneratedArt.qml` |
| `js/plan.js` | seats, venue plans, view from a seat | `SeatGlyph.qml`, `VenuePlan.qml`, `ViewFromSeat.qml` |
| `js/ticket.js` | ticket image and PDF | ticket download in `BookingsPage.qml` |
| `js/pages/` | Discover, Seats, Bookings, Venues, Organizer | the `*Page.qml` files |
| `js/shared.js`, `js/pages/login.js` | sends commands to the server; organizer sign-in | none |
| `js/main.js` | routing, rendering, events | `Main.qml` |
| `server.js`, `server/` | database, permissions, limits, web server | none |

## Run it locally

Node.js 22 or newer:

```
cd Web
npm install
npm start
```

Then open `http://localhost:3000`. Without database settings, data goes to a local `seatcraft.sqlite` file. To use the Organizer, start with a `SETUP_CODE` environment variable and open `http://localhost:3000/#organizer/setup/YOUR-CODE` to choose a password.

## Tests

`npm test` runs 81 checks of the booking rules and 51 of the server: privacy, permissions, simultaneous bookings, repeated requests, sign-in limits.

## Deploy

Any Node.js host with MySQL. Start command `node server.js`; tables are created on first use.

| Variable | Purpose |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | MySQL connection |
| `SETUP_CODE` | a long random code, needed once to choose the organizer password |

The server must sit behind a proxy that sets `X-Real-IP` itself (Hostinger does); the sign-in and booking limits rely on it.

**Forgotten organizer password:** delete the row named `password` from the `settings` table, delete all rows in `sessions`, and open the setup link again.

## Differences from the desktop app

- Bookings are shared, and the Organizer needs a password.
- Tickets go to the browser's Downloads folder, and **Open PDF** replaces **Open folder**.
- If the saved data is damaged, **Save a copy of the data** replaces **Close SeatCraft**.
- Layouts adapt to tablets and phones.
- Posters show the event's real month. The desktop app always prints "NOV" there.
