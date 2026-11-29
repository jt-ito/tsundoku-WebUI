# tsundoku WebUI (next): design decisions

Running log of decisions and why. The brief is `Suwayomi/HANDOFF-UI-OVERHAUL.md`.

## Approach: replace screen by screen

- The project started as a copy of `Suwayomi-WebUI`. The data layer is kept as-is: GraphQL documents and generated
  types (`src/lib/graphql`), `RequestManager`, `AuthManager`, the metadata/settings layer and the service files under
  `src/features/*/services`. Rewriting those adds risk and no visible gain.
- The new UI lives in `src/ui/`. `src/App.tsx` keeps the app-level guards and subscriptions (auth, initial requests,
  update checks, migration resume, offline sync). It swaps the legacy nav bar for `ui/shell/AppShell` and routes
  `/library` to `ui/library/LibraryScreen`.
- A screen that hasn't been rebuilt yet still shows the legacy screen inside the new shell. The shell keeps the
  legacy `NavBarContext` contract: screens set their title and actions through it, the shell writes back the measured
  top bar height, sidebar width and bottom bar height, and `override` lets the reader or a selection bar take over.
  The app stays fully usable while it's being rebuilt, and each rebuilt screen just replaces one route.
- Legacy components that aren't imported (most of `src/features/*/components` and `screens`) don't end up in the
  bundle. They get deleted once their route is replaced. Deleting is the user's call.

## Stack

- Radix primitives (dialog, dropdown menu, popover, tabs, toggle group, tooltip, switch, slot) for behaviour and
  accessibility, with our own styling in CSS modules. No new styling runtime.
- `lucide-react` icons, imported per icon (tree-shaken).
- MUI stays installed only while legacy screens are still in use.

## Tokens (`src/ui/theme/tokens.css`)

- Neutrals are hand-made for **dark** (`#0c0d0f` base, layered surfaces, translucent borders) and **light**
  (`#f7f7f8` base, white surfaces). Both are first class, and pure black (OLED) is a variant of dark.
- The **accent, mode, pure black and font come from the user's configured theme** (Settings → Appearance, stored per
  account on the server). `ThemeBridge.tsx` reads the resolved MUI theme and sets `--accent`, `--accent-contrast`,
  `--font-sans`, `data-theme` and `data-pure-black` on `<html>`. Derived roles (`--accent-soft`, `--accent-text`,
  `--accent-border`) use `color-mix` so any accent works: they're lightened on dark and darkened on light for
  contrast.
- Scales: type 12/13/14/16/20/24, 4 px spacing, radii 6/8/12/16, motion `--ease-out` cubic-bezier(0.23, 1, 0.32, 1)
  at 120/200/300 ms, press `scale(0.97)`.
- Only transform and opacity animate. `prefers-reduced-motion` is honoured globally (in `index.css`).

## Light/dark toggle

- A sun/moon button in the top bar flips light ↔ dark. The account menu has a Light / Dark / Auto segmented control
  (Auto = follow the system).
- Both write the existing `themeMode` setting, so the choice syncs across devices and Settings → Appearance
  shows it.

## Direction (rebuild, 2026-11-28)

A quiet reading room: the cover art is the only loud thing on screen; the interface is neutral and typographic.
The one bold element is the **Up next** hero on Home (large cover, the series title in big type, next chapter,
a progress rule). Everything else stays disciplined.

Things deliberately avoided, because they read as generated: small all-caps labels above headings, monospace data
labels, identical rounded cards for every block, gradient washes, cream/terracotta or near-black/neon palettes,
middle-dot meta strings.

- **Type:** Schibsted Grotesk (self-hosted variable woff2, OFL, `src/ui/theme/fonts`) for all Latin text, tabular
  figures for numbers. Japanese/Chinese/Korean titles use the OS's native gothic (Hiragino, Yu Gothic, Noto Sans JP)
  rather than a bundled CJK font, which would be 100+ files. Legacy MUI screens get the same font, unless the
  user's theme sets its own.
- **Palette:** cool ink dark (`#121417`) and clean paper light (`#f5f6f7`). The accent comes from the user's theme.

## Information architecture

| Area                                                           | Desktop                                | Phone                           |
| -------------------------------------------------------------- | -------------------------------------- | ------------------------------- |
| Home (Up next, Continue reading, New chapters, Recently added) | sidebar, first                         | bottom bar                      |
| Library, with its categories nested under it (counts)          | sidebar                                | bottom bar (categories as tabs) |
| Activity: New chapters + History in one page                   | sidebar                                | bottom bar                      |
| Browse (extension update badge)                                | sidebar                                | bottom bar                      |
| Downloads (queue badge)                                        | sidebar                                | More                            |
| Search everything (Ctrl/⌘ K)                                   | search field at the top of the sidebar | search icon in the top bar      |
| Settings                                                       | sidebar footer + account menu          | More + account menu             |
| Account, theme (Light/Dark/Auto), About                        | account menu in the sidebar footer     | avatar in the top bar           |
| Server update available                                        | green notice in the sidebar footer     | More                            |

- `/` opens Home (`/home`). The library is `/library` as before, so links and bookmarks keep working.
- **Command palette:** fuzzy search over library titles, authors and artists; pages; settings pages; actions
  (toggle theme, check for new chapters); "Search all sources for …" as the last result.

## Library

- **Categories:** on desktop they're in the sidebar, and the top bar reads "Library / Category". Phones, and a
  collapsed sidebar, show swipeable pill tabs.
- **Filter bar** under it, always visible: Unread, Started, Downloaded, Bookmarked as three-state chips (off → only →
  hide), Clear, a Sort menu (mode + direction), and a Grid / Compact / List switch. They write the same category
  metadata and settings as the old options panel, which stays in the top bar for the rarer filters (status,
  trackers, genres, sources).
- **Covers:** no frame; unread count top-left, downloads beside it, status bottom-left, and continue reading as a
  round play button (on hover on desktop, always shown on touch). Selection works by long press or right click.
- **States:** skeletons in the final layout, explained empty states with a next action, errors with a retry.

## Series page

- **Desktop:** two columns. The details column (cover, title, creators, status, source, Continue, library, tracking,
  WebView, website, notes, description, genres) stays in view while the chapter list scrolls.
- **Phones:** stacked; the cover sits beside the title.
- **The one primary action is Continue / Start reading,** naming the chapter (and page) it opens. Library and
  tracking are secondary buttons; WebView and website are icon buttons.
- **Chapter rows:** an unread dot, the title (read ones step back to muted), the page if in progress, the date,
  the scanlator, and download as a single control (download → progress ring with cancel → downloaded check). A
  hover menu holds read/unread, mark previous as read, bookmark, delete download and select.
- **Selection:** long press, right click or "Select" in the row menu; checkboxes replace the dots; bulk actions use
  the existing menu.
- **The top bar stays empty until the big title scrolls away,** then shows it, so the name is never shown twice.

## Activity

Updates and History were two pages answering "what's new" and "where was I". They're now one page with a
New chapters / History switch (History hidden when the history setting is off). Entries are grouped by day.
New chapters show one row per series and day with the range and the unread count; tapping opens the oldest
new unread chapter. History shows each series once, resuming the chapter read last. A quiet "Series" link on
each row opens the series page instead.

## Browse, sources, downloads

- **Browse:** one page with a Sources / Extensions / Migrate switch. Sources are grouped (last used, pinned, then
  languages); Latest and pin sit on each row, and pin shows on hover on desktop. In Extensions, pending updates come
  first with "Update all", and each row has one action whose emphasis follows what matters: Update (filled),
  Install (soft), Uninstall (quiet). It shows a spinner while working.
- **Source page and global search:** their logic is unchanged (persisted filters, saved searches, abort on new
  search, fallback queries, timeouts); the visible parts are new. Covers already in the library are dimmed with an
  "In library" pill; long press or right click toggles the library as before. Migration's pick mode still uses the
  old cards.
- **Downloads:** the same screens with new rows (thin progress line, page count, Waiting/Failed, retry) and a
  Queue / Downloaded switch with the queue count.

## The remaining MUI screens

`ForkComponentOverrides.ts` is rewritten on the design tokens instead of hard-coded shadows, glows and glass, so
settings pages, dialogs, menus, the reader's overlays and the login page match the new UI. The ripple is off
(press-scale instead), the switch is compact with the accent when on, and list section headers are quiet sentence
case. `CARD_LIST_SX` (every settings page) is a centred column of quiet rows instead of accent-tinted cards. A
user theme's own component overrides still apply on top.

## Not new yet

Reader, settings pages, migration, extension info and login: still the old screens, now restyled through the MUI theme.
In the library: search field, advanced filter panel, sync, update checker, bulk-action menu, scroll buttons, letter
index.
