# Decisions

**Clothes are drawn by code, not stored as images.** The hard part of a dress-up game is making clothes fit. Images would need one version per garment, per body shape, per colour. Here a garment asks the body "how wide are you at this height?" and draws itself around the answer. The cost is that each new kind of garment needs drawing code.

**The art engine doesn't use the browser.** It fills an array of pixels, so the same code runs in the page, in tests and in a script that prints contact sheets (`node scripts/sheet-clothes.ts`).

**Shading uses the OKLCH colour space.** Darkening RGB makes some colours muddy. OKLCH lets every colour step evenly from outline to highlight, with shadows leaning purple as in pixel art.

**Descriptions are read by a vocabulary, not an AI model.** It is free, instant, works offline, and can be tested. It handles synonyms (including South African ones like *takkies* and *doek*), typos, and which colour belongs to what ("black tee with a pink star"). It only knows the words it has been given, so the screen shows what it understood and lets people correct it.

**Postgres runs inside the server (PGlite).** There is nothing to install or pay for. The server only sees a small `Db` interface, so moving to a hosted Postgres means writing one new implementation of it.

**Privacy is enforced in the database queries.** Closets are visible only between accepted friends. When a friendship ends, that person's clothes disappear from saved outfits. Tests cover strangers trying to read, edit, wear and borrow.

**Double bookings are checked twice,** when someone asks and again when the owner agrees, inside a transaction, because two people can ask for the same dates.

**Passwords and sessions.** Passwords are hashed with scrypt and a random salt. Only a hash of each session token is stored, the cookie can't be read by scripts, changes need a custom header to block cross-site requests, and guessing is rate-limited.

**Each demo visitor gets a private copy** of the demo closet and friends, deleted after a day, so visitors can't see or spoil each other's.

## Not done yet

- Hosting: it runs on one computer, so friends elsewhere can't join yet.
- Turning photos into drawings.
- Resetting a forgotten password (it needs an email service).
- An iPhone version.
