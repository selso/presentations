# Presentations

A static, password-protected site for HTML slide decks. `docs/` is the published site. Everything in it that describes or contains a deck is encrypted; file names are random.

- `docs/index.html`: sign-in and list of decks. It reads `docs/decks/index.json`, so it does not change when decks are added.
- `docs/view.html`: decrypts and shows one deck.
- `template/`: shared slide styles and player used for every deck.
- `publish.mjs`: adds, removes and decrypts decks, and changes the password. Needs Node 22; no packages except Playwright for thumbnails.

Run `node publish.mjs` to list the commands. The password cannot be recovered. If it is lost, decks must be published again from their sources.
