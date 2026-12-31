# Adding a deck
1. Never commit `private/`, PPTX files, passwords, or deck titles and content (also not in commit messages). The repository may be public.
2. The user supplies a PPTX. Rebuild it by hand as semantic HTML; do not write a converter unless asked. Exact visual match is not required. Keep slide text and speaker notes unchanged and report inconsistencies to the user instead of fixing them.
3. Create `private/<name>/` with:
   - `slides.html`: one `<section class="s">` per slide, 1280 by 720. Reuse classes from `template/style.css`. Elements with `data-n="1"`, `"2"`, ... appear on successive clicks.
   - `notes.json`: array of strings, one per slide.
   - `meta.json`: `{"title", "date": "YYYY-MM-DD", "lang"}`. The script adds `id`.
   - `deck.css` (optional): styles for this deck only.
   - `deck.js` (optional): `const FIG={name:{states,draw,init}}` for slides marked `data-fig="name" data-steps="n"`. See the comment in `template/player.js`. Every state must be reachable by clicks, and `draw` must work on clones, so use no ids.
   Embed images as data URIs so the offline copy works.
4. `node publish.mjs add private/<name>` (no password needed). Screenshot every slide and check for overflow, then commit and push.
5. To edit a published deck, `get` it first (needs the password from the user), edit, then `add` again.

# Film-style decks
The user prefers continuous animated chapters, driven only by forward and back clicks, over text slides. A figure may define `play(section, step, direction)` and `finish()`: a click during a scene completes it, the next click advances, and back returns to the previous resting state. `notes.json` then holds one array per section with one script passage per click. Chapters share one drawn world so cuts match. Label illustrative numbers as such, and keep drafts out of `docs/` until approved.
- Look: bright flat motion graphics (saturated gradients, bold rounded type, colour wipes between chapters), few words on screen.
- Narration: strictly academic. Use the sentences of the user's own speaker notes; edit only references to slides or instructions to the speaker, and list the edits. Never write casual scene-setting lines.
- Check that every counted number rests on its exact target value, and show estimates with their confidence intervals.
- Wrap deck scripts in a function so names cannot clash with the player or the sign-in page.
