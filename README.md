# The Consultant: A Month in the Life

A short retro, 8-bit style interactive website: a month in the life of a consultant, built from four real workplace scenarios and the ideas of a course on influence.

## Play locally
Double-click `index.html`. It runs in any modern browser with no install, build step or server.

## Controls
- **Arrow keys / WASD**: walk around the office. Or **tap/click** where you want to go.
- **Enter / Space**: continue, or choose the highlighted option. **Number keys** pick an answer directly.
- **Esc**: same as the back button (office → title, scenario → office).
- **M**: sound and music on or off.
- Progress saves automatically in your browser, so you can close the tab and pick up where you left off.

## Editing the text
Every word the player reads is in **`js/content.js`**. See **`TODO.md`** for the list of placeholders still to write.

## Files
```
index.html        page shell
css/style.css     layout, text boxes, menus
js/content.js     ALL player-facing text, choices, points, tips
js/art.js         pixel art, drawn in code (palette: "H16DA", 16 colors)
js/game.js        engine: walking, dialogue, choices, scoring, ending, calendar reminders
fonts/            Press Start 2P and VT323 (SIL Open Font License)
```

## Publish on GitHub Pages
1. Create a new GitHub repository and push the contents of this folder to it.
2. On GitHub, go to **Settings → Pages**, set **Source** to "Deploy from a branch", then choose **main** and **/ (root)**.
3. After a minute the site is live at `https://<username>.github.io/<repo>/`.

## Credits
- Fonts: "Press Start 2P" by CodeMan38 and "VT323" by Peter Hull, both under the SIL Open Font License.
- Color palette: "H16DA" by RABBITKNG on Lospec: https://lospec.com/palette-list/h16da
- Music and sound effects: original, written as notes in `js/game.js` and played live with the Web Audio API (no audio files).
- AI disclosure: see the in-game credits screen.
