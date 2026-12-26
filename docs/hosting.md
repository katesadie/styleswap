# Putting StyleSwap online for free

HTML alone isn't enough. Free HTML hosts, such as GitHub Pages, only hand out files, and they have nowhere to keep accounts, closets, friends or photos. StyleSwap also needs a small server and a database, and both can be free:

| Job | Service | Free plan |
| --- | --- | --- |
| Stores the code | GitHub | Free |
| Runs the website | Render | Free. Sleeps after 15 quiet minutes, then takes about a minute to wake |
| Stores the data | Neon | Free, with 1 GB of storage. No card needed |

Plans change, so check the limits when you sign up, and don't enter card details if a page asks for them.

## Steps

You need to create the three accounts yourself.

1. **GitHub:** create an empty repository called `styleswap` and push this folder to it. If you'd rather keep your email address out of the public history, turn on "Keep my email addresses private" in GitHub's email settings before pushing.
2. **Neon:** create a project in the AWS Frankfurt region, to match the server, and copy its connection string. It starts with `postgresql://`. Treat it like a password: never put it in the code or in a chat.
3. **Render:** choose New, then Blueprint, and pick the repository. Render reads `render.yaml` and asks for `DATABASE_URL`. Paste the connection string there.
4. Wait for the build, then open the address Render gives you and share it with your friends.

The tables are created automatically the first time it starts. After that, every push to GitHub updates the site.

## Good to know

- Accounts made on your laptop don't move to the online version. Everyone signs up fresh.
- Before sending the link with an application, open it yourself first so it's awake.
- The online version works on phones too. In Safari, use Share, then Add to Home Screen.
