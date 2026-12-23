# NOCTYRINE

An interactive novel by Vaneshia. Plain HTML, CSS and JavaScript. No build step, no framework, no API key.

## Publish on GitHub Pages

1. Open the repository and choose **Add file**, then **Upload files**.
2. Drag in everything from the zip and let it overwrite the old files.
3. Press **Commit changes**.
4. In **Settings**, **Pages**, choose the `main` branch and the root folder.

Every path is relative, so it also works in a repository subfolder. To try it on your own computer, run `python3 -m http.server` in this folder and open `http://localhost:8000`. Double-clicking `index.html` does not work, because browsers block local data files.

## Where everything lives

| File | What it holds |
| --- | --- |
| `data/index.json` | Chapter order, titles and reading time |
| `data/bab-1.json` and the others | The manuscript, one file per chapter |
| `data/story.json` | Background changes, sound per place |
| `data/dossier.json` | Evidence, map locations, reaper regions, map labels, opening scene of each chapter |
| `img/bg/` | Scene backgrounds, 1440 x 810 |
| `img/cover.webp` | Picture on the cover of the floating book |
| `img/items/` | Evidence pictures, 480 x 480 |
| `img/map-ardhapura.webp`, `img/map-nekhara.webp` | The two maps |
| `noctyrine.mp3` | Music |

## Edit the story

**Change chapter text.** Open the chapter in `data/`. Each line in `items` is one of these:

- `["p", "text"]` for a paragraph
- `["h", "text"]` for a heading
- `["q", ["line", "line"]]` for a quote or document
- `["hr"]` for a scene break

`*text*` is italic and `**text**` is bold.

**Add a chapter.** Create `data/bab-45.json` in the same shape, add it to `chapters` in `data/index.json`, and give it an opening scene under `scenes` in `data/dossier.json`.

**Position numbers.** `at` counts the lines of `items` from 0. If you add or remove lines in a chapter, adjust the numbers that point into it.

**Change a background.** Replace a picture in `img/bg/` and keep its name. To move a scene change, edit `stages` in `data/story.json`: `[34, "wisma"]` means line 34 switches to `img/bg/wisma.webp`.

**Evidence.** Edit `evidence` in `data/dossier.json`. `kind` is `object`, `document` or `envelope`. `from` and `at` set the chapter and line where it is collected. This happens by itself while reading, and the notice can be pressed to view the picture.

**Map.** `x` and `y` in `data/dossier.json` are percentages from the left and the top of the map picture.

**Music.** Replace `noctyrine.mp3` and keep the name. `sound` in `data/story.json` sets the ambient sound and the tone of the music for each place. The ambient sounds are `rain`, `wind`, `sea`, `hall`, `fire` and `air`.

## Keys

| Key | Action |
| --- | --- |
| Space, Enter, Right | Next |
| Left | Back |
| A, L, H | Auto, log, hide the text box |
| S | Bookmark |
| M, I | Map, evidence |
| Q, E | Switch menu tabs |
| Esc | Menu or go back |

Progress, the bookmark, evidence and settings are kept in the reader's own browser.

## Fonts

Cinzel, Crimson Pro and Caveat, all under the SIL Open Font License. The licence texts are in `fonts/`.
