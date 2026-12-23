# SeatCraft — Event Seat Booking (Desktop + Web)

![SeatCraft Discover screen](Docs/img/discover.jpg)

SeatCraft is a box office for campus events, in two editions with the same screens and the same rules:

| | Desktop app | Web app |
|---|---|---|
| **Get it** | [Download SeatCraft-v1.0.zip](https://github.com/abdulhannan00381-cmd/SeatCraft-OOP-Project/releases/download/v1.0/SeatCraft-v1.0.zip) (79 MB) | [seatcraft.abdulhannan.site](https://seatcraft.abdulhannan.site) |
| **Built with** | C++17, Qt 6 Quick (QML) | HTML, CSS, JavaScript, Node.js, MySQL |
| **Runs on** | Windows 10 or 11, 64-bit, offline | Modern browsers, on desktop, tablet and phone |
| **Data** | One local text file per computer | Shared online database, in the same text format |
| **Tests** | 75 acceptance checks | 132 checks (the same suite, plus the server) |
| **Source** | [`Source/`](Source/) | [`Web/`](Web/) |

## What it does

Desk staff pick seats on a map of the real venue, confirm a booking and download the ticket. Organizers schedule events, and the app catches clashes in the same venue.

- **Discover:** featured event, quick book, two-week calendar, posters, filters by day and category
- **Seat selection:** real venue layouts (fan auditorium, flat hall, tiered amphitheatre), VIP and Regular prices, best seats together, approximate view from each seat
- **Bookings:** one ticket per seat, download as PDF and PNG, search by booking ID or name, cancel and release the seats
- **Venues:** three venues, 184 seats, seating zones and live availability
- **Organizer:** sales figures, venue timeline, clash detection with suggested fixes and preview, draft and publish events

Both editions come in two versions: **Demo** (sample events and bookings) and **Production** (starts clean with the three venues). On the web these are [`/`](https://seatcraft.abdulhannan.site) and [`/production/`](https://seatcraft.abdulhannan.site/production/), plus [`/demo/`](https://seatcraft.abdulhannan.site/demo/) to try everything privately in your own browser.

## Desktop app

- **Core:** plain C++17 classes that hold every rule (no GUI code)
- **Interface:** Qt 6 Quick (QML), five screens: Discover, Seat selection, Bookings, Venues, Organizer
- **Storage:** one local text file, no database, no internet
- **Tests:** 75 automated acceptance checks

### Download and run (no install)

1. Download [SeatCraft-v1.0.zip](https://github.com/abdulhannan00381-cmd/SeatCraft-OOP-Project/releases/download/v1.0/SeatCraft-v1.0.zip) from the [v1.0 release](https://github.com/abdulhannan00381-cmd/SeatCraft-OOP-Project/releases/tag/v1.0) and extract it.
2. Open the `App` folder and double-click `SeatCraft-Demo.exe` (sample data) or `SeatCraft.exe` (starts clean).

Windows 10 or 11, 64-bit. If Windows shows "Windows protected your PC", click **More info > Run anyway**.

## Web app

Open [seatcraft.abdulhannan.site](https://seatcraft.abdulhannan.site). Nothing to install.

- The C++ core is ported class by class to [`Web/public/js/core.js`](Web/public/js/core.js), and the QML screens to HTML, CSS and SVG.
- **Bookings are shared.** A small Node.js server runs the same rules file as the browser and saves to MySQL, so two people can never get the same seat.
- **Guests** book without an account and see only their own bookings. **Organizers** sign in with a password to manage events and all bookings.
- No framework and no build step.

Run it locally (Node.js 22 or newer, no database needed), then open `http://localhost:3000`:

```
cd Web
npm install
npm start
```

`npm test` in `Web/` runs the checks. Structure, deployment and differences from the desktop app are in [Web/README.md](Web/README.md).

## OOP concepts

| Concept | Where |
|---|---|
| Inheritance | `RegularTicket` and `VIPTicket` derive from the abstract `Ticket` (`Source/src/core/Ticket.h`) |
| Polymorphism | `Booking::total()` sums `Ticket::calculatePrice()` through base-class pointers (`Booking.cpp`) |
| Abstraction | `Ticket` has pure virtual functions and cannot be created directly |
| Encapsulation | private data and setters; only `ScheduleManager` (a friend) may move or publish an `Event`, only `BookingManager` may cancel a `Booking` |
| Composition | a `Venue` has `Seat`s; a `Booking` has a `Customer` and owns its `Ticket`s (`std::unique_ptr`) |

## Repository layout

```
Source/      full C++ / QML source, CMakeLists.txt, build.bat, Makefile, README.md
  src/core/    C++17 core: Ticket, Venue, Event, Booking, BookingManager, ScheduleManager, FileStore, SeedData
  src/app/     Qt bridge (AppController) and the GUI entry point
  src/cli/     terminal version of the box office
  qml/         the screens
  tests/       acceptance checks
Web/         the web app: public/ (browser), server/ (Node.js), tests, README.md
Docs/        setup guide, screenshots, product film
```

The ready-to-run program (`App/`) is in the release zip, not in the repository.

## Build the desktop app

You need Qt 6.8 for MinGW 64-bit and CMake 3.21 or newer. See [Source/README.md](Source/README.md) for details.

```bat
cd Source
build.bat
build\seatcraft_tests.exe
build\SeatCraft-Demo.exe
```

The core, the terminal app and the tests also build with any MinGW g++ and no Qt:

```bat
cd Source
mingw32-make
mingw32-make test
```

`SeatCraft-Demo.exe` starts with sample events and bookings. `SeatCraft.exe` starts clean.
