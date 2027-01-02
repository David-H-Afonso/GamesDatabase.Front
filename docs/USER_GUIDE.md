# Using Games Database

[Español](USER_GUIDE.es.md) · [Install](GETTING_STARTED.md)

## Your account and first steps

The profile menu holds appearance, data tools, administration and the guide.
Administrators also see Users. Each account has its own games, catalogs,
playlists and preferences.

New users may be offered the guide. Choose your own library or explicitly try
six fictional examples. You can pause, resume or start again from the profile.
Guide progress records chapters, not whether you completed a game.

Examples are labelled in the library and detail. They count as records until
removed or kept. **Manage example data** reviews the current batch. Removal
keeps edited examples by default; choosing to remove edits is explicit. Lists
containing other games survive, and a concurrent edit requires another review.
Keeping examples turns them into ordinary records without deleting their data.

## Add and edit a game

1. Use **Add Game** in the header. Enter a title and status; other metadata is optional.
2. Open its artwork or title to see the detail.
3. Choose **Edit game** and the appropriate tab:
   - **Your playthrough:** status, companions, dates, manual time, notes, favourite/completion.
   - **Game:** title, platform, release, personal grade, critic and duration estimates.
   - **Artwork:** independent Logo/Hero/Cover URLs, previews, Steam App ID and store link.
   - **Studio:** developer/studio name.
4. **Save changes** sends changed fields. **Cancel** discards the draft.

The linked Steam App ID starts locked. Unlock it explicitly to change the link.
Artwork lookups affect only the requested draft role and do not sync player data.
If a lookup fails, the prior URL remains. Images are previewed before Save.

The compact **Add Game** dialog starts with only a title and an adjacent Steam
icon. Toggle the icon to search that title (grey means off, colored means on);
choose a result to link it. Without choosing, the title is added manually.
The chevron reveals platform, status and price preference; closing it keeps those
settings. **Add another row** builds a batch without repeating expanded forms.
Choosing a result does not discard another title's draft. Successful rows remain
marked after a partial failure, and retry sends only unfinished work. A Steam
import whose settings failed is not imported again. Manual rows carry an owned
request UUID so retrying the same request cannot create a duplicate record.
Closing/reopening the sheet retains this in-memory draft; a page reload does not.
The title receives focus when opened. Explicit Steam on **and** off are remembered
per account across new rows and remounts; only a boolean is stored, never the draft.
The final **Try to autofill info after import** checkbox defaults off for a new batch.
When selected, reliable empty-field proposals are applied after confirmed new/linked
receipts and their settings, without repeating creation/import if information fails.

## Automatic information lookup

Open **Game options** (three dots) and **Fill information automatically**.

1. The lookup starts at once and says which game it found. If it is not yours, use
   **Not this one**: pick another game or search with another title. Your game keeps its name.
2. **Missing from your game** is already checked. **Different from what you have** is
   not: check only what you want to replace, or choose **Replace too** above to check it all.
3. Images arrive a little later; you can save without waiting. Pick the ones you like. An image you already have stays unless you choose another.
4. **Save** writes only what is checked.

Steam comes first, then Wikidata for missing facts and Deku Deals for hours and rating.
The lookup never changes your grade, notes, status, playtime, progress or linked App ID.
Hours are the HLTB figures published by Deku Deals, not your playtime; only the title is
sent. A source that finds nothing or does not answer leaves your field as it was.

The rating is Steam's Metacritic, or the one for your copy's platform from Wikipedia. If
neither exists, it is the Metacritic/OpenCritic one attributed by Deku Deals. Its real provider is saved, and the review says when it may be for another platform.

For multiple games, select their cards/rows and run lightning **Autofill**. It fills
vacant fields; enabling adjacent **Replace** requires its own warning confirmation
and does not run lookup. Progress keeps the exact selected IDs and per-game outcomes.
**Retry unfinished information** never creates/imports games again. See
[Metadata review and batch autofill](METADATA_AUTOFILL.md) for scope, source ambiguity,
protected saves, cancellation and safe role-only artwork refresh.

## Search, filters and layouts

- The header search (**Ctrl/Cmd+K**) searches games, playlists, folders and destinations.
- Library's search is independent and searches game names; `/` focuses it.
- Advanced name search supports literal phrases, any/all matching, exclusions,
  and separate case/accent sensitivity.
- **Filters** opens a draft. **View games** changes the query; closing leaves it alone.
  **Reset** resets criteria but still requires View games. Its badge counts applied
  criteria, not pending edits, sorting or pagination.
  Page size is immediately above Favorites; Completed/100% are visible below it,
  without opening More filters. They remain part of the same cancellable draft.
- Switch between **Covers**, **Cards** and **Row**. Cards defaults to four columns
  on sufficiently wide screens; an explicitly saved three-column choice is kept.
  This presentation preference applies immediately.
  Extended Row exposes more columns. Grade and Critic use /100; calculated Score /10.
- Your pinned playlists, or the last ones you opened, sit at the top next to
  **Filter by playlist**, which finds any of them. Choosing one shows its games right here,
  where you can still search, filter and sort them; **Whole library** goes back to everything
  as you left it. Playlists also have **See in the library**.

If you import an old backup with saved views, each one becomes an automatic playlist.

Active favourite stars remain visible; inactive stars appear on hover/focus or
touch. In selection mode, click/tap anywhere on a card or row, or use its checkbox
with the keyboard. Its detail/metadata controls cannot intercept selection.
The selection bar holds Autofill/Replace, Edit and separate role-only artwork refresh;
less frequent actions overflow only when necessary. **Edit** changes status, played status,
dates, grade, manual completion, favourite, who you play with, platform, where it is cheaper,
developer and release date of every chosen game. "No change" leaves a field alone, **Clear**
empties it in all of them and **Undo** puts it back. For "Play with" you choose whether to
add, replace or remove. Each game records the change in its history. Review scope before deletion.
Changing page/query clears selection and replacement permission. Image refresh does
not clear URLs first or run player sync.

## Playlists, folders, shelves and Focus

Manual playlists contain the games and order you choose. Automatic playlists fill
themselves: add conditions and a game enters when it meets **all** of them. **Or games that
meet something else** starts another block, and meeting one whole block is enough. Removing
a game from a playlist does not delete it.

Adding a game that does not meet an automatic playlist says what it is missing. **Add it
anyway** keeps it there without changing the game, or change its status when that is enough.

**Select** in a playlist chooses several games: autofill them (what it saves appears by
itself), edit them, refresh artwork, add them to another playlist or take them off this
one. **Add to playlist** is also in the Library selection, and **Create playlist** makes one
from the games of a Steam Replay year or month, or of a year in Statistics.

The ⋯ menu of each playlist, in the list and on its page, holds pin, edit, duplicate,
move to folder, export and delete. The side list can be searched and sorted your way, by
name, by change or by use; pinned and recently opened lists stay on top. **Move and sort
several** is in the ⋯ next to **New playlist**. Item menus and handles change the order of
the games; go back to the list order first.
Use drag/drop or the alternative Move controls;
deleting a folder ungroups its playlists. Shelves presents manual lists and opens
their existing games, not another catalog.

Focus is a small manual queue, normally four slots. Add/manage from the game
detail or Focus page. Reorder, remove or choose games explicitly. Switching the
featured game does not change playlist order or game status.
Focus renders its independently loaded, validated manual list rather than the
shared current-playlist cache. Other playlist activity cannot replace its queue;
invalid list/game identities show a retryable load error instead of another game.

## Home and recommendations

**Customize** adds, hides and reorders playlist/filter/Playing/statistics or
daily-recommendation rows. Configure a row, **Save row** into the Home draft,
then **Save home** to keep the layout. Removing a row does not remove its source.
**View all** opens the full source, independently of preview count.

Playing now follows the semantic Playing status. Its side list features a game;
the detail opens separately. The visible spotlight rotates every 20 seconds; the
quiet pause control stops/resumes it. Interaction, reduced motion, hidden tabs,
offscreen content and dialogs prevent unwanted changes. This never syncs data or
changes playlist order. Daily picks use regular, non-special statuses by
default. Included statuses select a pool; exclusions always win. All accounts
share **00:00 UTC** as the change boundary, while each sees only its own collection.
A small pool can repeat games; the order rotates daily.

The dice is in the profile, and in the desktop header when space permits. Choose
**Entire library** or **Games shown**: only the current page's IDs, not every match
behind its filters. Library and playlist pages register that scope; Home's mixed
preview does not invent one. A stale/foreign pool fails instead of widening it.
Picking does not change status or start synchronization.

## Progress, Replays and statistics

Positive manual time replaces Steam lifetime time unless **Add manual time to Steam**
is checked. Zero/empty restores automatic Steam. Unknown Steam time remains unknown,
not an invented zero. Manual input is limited to 600,000 minutes (10,000 hours).
Story/completionist estimates are hours, not percentages or Steam playtime.

Replays keep their own type, dates, grade and notes. Change history records saved
field changes, not play sessions. Statistics uses the complete owned collection,
stored dates and current achievement data. Personal GOTY is an explicit eligible
dated-game selection, not automatically the highest grade.

Completed includes manual/preserved/set completion. Strict100% requires every
current public base-game/DLC achievement; archived content is excluded. Manual
non-Steam completion retains its declaration. A duration is never completion.

**Steam Replay**, in Statistics, keeps the summary that Steam publishes every December: hours
by month and by game, achievements, streak and where you played. Press **Get my Replays**. Steam
only gives the years that you share as public; the missing ones have a link to open and share
them. A saved year stays even if Steam stops giving it. In the list you can open the games you have,
show only the ones that are not in GDB and add them. The Steam tab of each game shows its hours,
sessions and months of every saved year.

## Steam and data tools

**Wishlist** is in the main bar when the account has Steam linked. In the three dots of each game:

- **Mark as…** changes the recommendation by hand. It stays until Steam's price drops, the key
  drops 5% or more, or a source's availability changes. **Automatic** goes back to the calculated one.
- **I already have it** takes it off the list even if Steam keeps it there. The games of your Steam
  library go away on their own when the list is updated. The list menu can show them.

**Select games** (the check box button) works on several at once: **Add to GDB** adds the ones you do not
have and keeps them selected, and **Edit** changes the ones already in GDB together.


Link Steam and run player synchronization only when desired. Bulk sync starts an
explicit server job; progress/recovery does not resubmit it. Restarting the API
loses temporary job status, not already saved games.

Steam playtime and last sync appear above achievement sets; base game and DLC
remain distinct. **Play on Steam** uses a validated `steam://rungameid/<id>` link
and requires a compatible installed Steam client. Opening a detail never follows it.

**Look for Steam dates** opens the same reviewed tool used in Administration → Steam.
Nothing is selected automatically: choose start and finish independently, check their
source and the disclosed timezone, then **Save selected dates**. First/last achievements
and last played are references, not proof of when the story started or ended. Existing
dates are kept, 1970 sentinels are excluded, and later sync cannot move an accepted finish.
If Steam omits last played, a valid last cached achievement can be offered as a labelled
alternative; otherwise enter a known date manually. Ignoring a reference does not set a date.

Statistics' **Finish / Start** buttons choose which saved dates define a year/month,
including Replays. The choice is kept when opening a month. An undated game is not assigned
to a year from lifetime playtime; the achievement timeline separately labels its UTC dates.
See the [date contract and limitations](https://github.com/David-H-Afonso/GamesDatabase.Api/blob/HEAD/DOCS/STEAM_DATES.md).

CSV/JSON/ZIP tools have different transfer scopes. A full SQLite backup is still
needed for complete auth/history/cache recovery. Back up consistently with WAL
and test restore to an isolated path. Never restore over newer writes without
an explicit reconciliation decision.

Importing a full copy over a library that has data first shows what would be added,
overwritten and removed, and asks for confirmation. Before writing it saves a copy of what you
had; the same screen lets you download the last five and undo the latest operation.

## Errors and conflicts

- Retry a failed read explicitly; an unavailable source is not replaced by all games.
- On409, reload current data and review the draft before saving again.
- On a busy database, keep the successful import receipt and retry only unfinished
  settings when needed. Do not repeat the whole Steam import after an uncertain result.
- A failed save retains its draft/selection. No automatic repeated mutation is started.
- Administration keeps failed catalog drafts and Audit revert reviews open with an
  error inside the active dialog. A failed Audit read is not shown as an empty log.
- If Preferences cannot refresh, cached choices are labelled and read-only. Use
  **Try again** before editing; simply opening or retrying never saves them.
- Report a bug with route, steps, expected/actual result, browser and app version;
  do not attach tokens, private env files or databases to a public issue.
