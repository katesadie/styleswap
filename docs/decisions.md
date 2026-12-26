# Decisions

**Clothes are drawn by code, not stored as images.** The hard part of a dress-up game is making clothes fit. Images would need one version per garment, per body shape, per colour. Here a garment asks the body "how wide are you at this height?" and draws itself around the answer. The cost is that each new kind of garment needs drawing code.

**The art engine doesn't use the browser.** It fills an array of pixels, so the same code runs in the page, in tests and in a script that prints contact sheets (`node scripts/sheet-clothes.ts`).

**Shading uses the OKLCH colour space.** Darkening RGB makes some colours muddy. OKLCH lets every colour step evenly from outline to highlight, with shadows leaning purple as in pixel art.

**Descriptions are read by a vocabulary, not an AI model.** It is free, instant, works offline, and can be tested. It handles synonyms (including South African ones like *takkies* and *doek*), typos, and which colour belongs to what ("black tee with a pink star"). It only knows the words it has been given, so the screen shows what it understood and lets people correct it.

**Postgres runs inside the server (PGlite) on a laptop, and separately online.** Locally there is nothing to install. The server only sees a small `Db` interface with two implementations, and the same API tests run against both.

**Privacy is enforced in the database queries.** Closets are visible only between accepted friends. When a friendship ends, that person's clothes disappear from saved outfits. Tests cover strangers trying to read, edit, wear and borrow.

**Posted looks are frozen copies.** Events and photos store what each person wore and looked like at that moment, so deleting a top later doesn't undress anyone in an old photo.

**Nobody is put in a photo without taking part.** Friends join by choosing a look. For event photos, posting your look is what makes you available, and the page says so. Anyone can remove themselves.

**The music is written as code.** Real 2000s songs need licences. The four stations are original patterns played with the browser's own synthesiser, so there are no files and no copyright problem.

**The drawing engine skips empty rows.** Profiling showed that combining shapes scanned the whole canvas each time. Tracking which rows are in use made dolls draw almost four times faster, and a fingerprint of the output proved the art was unchanged.

**Double bookings are checked twice,** when someone asks and again when the owner agrees, inside a transaction, because two people can ask for the same dates.

**Passwords and sessions.** Passwords are hashed with scrypt and a random salt. Only a hash of each session token is stored, the cookie can't be read by scripts, changes need a custom header to block cross-site requests, and guessing is rate-limited.

**Each demo visitor gets a private copy** of the demo closet and friends, deleted after a day, so visitors can't see or spoil each other's.

## Not done yet

- Going online: the code is ready, but it needs free accounts set up (see hosting.md).
- Turning photos into drawings.
- Resetting a forgotten password (it needs an email service).
- An iPhone version.
