# StyleSwap

A 2000s-style dress-up game with your real wardrobe. Describe clothes you own, watch them appear as pixel art, dress a doll that looks like you, and borrow from your friends' closets.

![Twelve pixel dolls in different outfits](docs/dolls.png)

## Run it

On Windows, double-click `Start StyleSwap.cmd`. Otherwise, with Node 24 or newer:

```
npm install
npm run dev
```

Then open http://localhost:5173 and choose **Try it without an account** for a full closet and three demo friends.

`npm test` runs the tests, `npm run typecheck` checks types, and `npm run build` followed by `npm start` runs the production version on port 8787.

## What it does

- **Describe an item** such as "cropped denim jacket with a white fur collar" and it is drawn for you. Every detail can be changed.
- **Dress up** by flicking through your closet, or let "Dress me" style you to a theme.
- **Make your avatar** with 6 body shapes, 26 hairstyles from box braids to bobs, 4 kinds of highlights, and your own skin, eyes and makeup.
- **Add friends** by code, look through their closets and try things on.
- **Borrow** for set dates, and track requests, handovers and returns.
- **Plan events**, say who's going and post the look you'll wear.
- **Take photos together**: each friend picks a look and a pose, and everyone keeps the picture in their album.
- **Turn on the radio** for four stations of original 2000s-style tunes, played live by the browser.

To put it online for free, see [docs/hosting.md](docs/hosting.md). For what changed and when, see [CHANGELOG.md](CHANGELOG.md).

## How it works

| Folder | What's inside |
| --- | --- |
| `shared/art` | The pixel-art engine: bodies, hair, fabrics and about 60 garments |
| `shared/describe.ts` | Turns a sentence into a garment |
| `shared/wear.ts` | What can be worn together, and the stylist |
| `server` | The API, accounts and Postgres database |
| `src` | The React website, and the radio in `src/radio.ts` |
| `tests` | Art, language, outfit and API tests |

There are no image files for clothes. A garment is a small description (type, colour, print, neckline and so on) and is drawn by code from the measurements of whoever wears it, so everything fits every body. See [docs/decisions.md](docs/decisions.md) for why.
