# Github Contribution Graph Tool

**Draw on your GitHub contribution graph.**

grid-to-plot is a small designer for the green contribution graph on your GitHub profile. Draw a picture, a word or a pattern on a grid that looks exactly like the real graph. One click exports it, and running the exported file turns your design into commits, so it shows up on your profile.

![The grid-to-plot designer with an example design](docs/screenshot.png)

## Why

Your contribution graph is the first thing people see on your GitHub profile, and normally you can only shape it by committing. grid-to-plot treats it as a canvas instead: a 7 × 52 grid of pixels in five shades of green, where you choose every one.

## What it does

1. **Design.** You draw in the browser on a grid that matches GitHub's own: same layout, same greens (light and dark), same month labels. Each square is one day.
2. **Export.** The designer saves your design, dates and settings into a single file, `paint-grid.bat`.
3. **Paint.** Running that file adds backdated, empty commits to a repo of your choice: more commits on a day give a darker square. Once GitHub has caught up, your profile shows the design.

Nothing touches your real projects. The commits go into a separate repo that you create for the purpose, and deleting that repo removes the design from your graph.

## Features

- **Drawing:** pick one of five shades (or press keys `0`–`4`), then click or drag across squares to paint. Right-click and drag to rub out. Randomise fills the grid with a busy or sparse pattern, and Clear wipes it.
- **Dates:** show the last 12 months, like your profile does, or pick any calendar year. You can also set exact start and end dates, or add and remove weeks at either end.
- **Commit levels:** tell it the most commits you make on a busy day, and it sets the shades high enough to stand out above your real activity.
- **Design as text:** copy a design out as plain numbers to save or share it, or paste one in. `template.txt` has an example to try.
- **Dark mode:** previews the design in GitHub's dark theme too.

## Getting started

You need [git](https://git-scm.com) and [Node.js](https://nodejs.org).

1. **Open the designer.** Clone or download this repo and open `index.html` in your browser. There's nothing to install or build.
2. **Create an empty repo on GitHub** to hold the design, e.g. `contribution-art`.
3. **Draw your design** and click **Export**. This downloads `paint-grid.bat`. Your browser may warn about .bat files; choose Keep.
4. **Run it.** Double-click `paint-grid.bat` and enter `your-username/contribution-art` when asked. On macOS or Linux, run `node paint-grid.bat your-username/contribution-art`.

It shows how many commits it will add and asks before doing anything. Then it clones the repo to a temporary folder, writes the commits, pushes them and tidies up.

### Good to know

- **Your git email must be verified on your GitHub account**, or the commits won't count towards your graph. The commits use your git `user.name` and `user.email`.
- **Use a fresh repo for each design.** Painting the same repo twice adds the counts together.
- **GitHub can take up to 24 hours** to show new contributions.
- **To undo, delete the repo.** The design disappears from your graph with it.

## How it works

The exported file is both a Windows batch file and a Node.js script, so it runs with a double-click on Windows and with `node` anywhere else. It writes empty commits with `git fast-import`, which handles tens of thousands of them in under a second. Each one is dated to midday UTC, which is the same calendar day in almost every timezone, so it lands on the right square.

## Project structure

| File | Purpose |
|---|---|
| `index.html` | The designer page |
| `styles.css` | Its styling |
| `designer.js` | Its behaviour (an AngularJS controller) |
| `paint.js` | The code that paints the commits. The designer builds `paint-grid.bat` from it. |
| `template.txt` | An example design to paste into "Design as text" |

Keep the files together in one folder, along with the two cursor images.

## To do

- More interactive drawing
