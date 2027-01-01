# Metadata review and batch autofill

[Español](METADATA_AUTOFILL.es.md) · [User guide](USER_GUIDE.md)

These are source features. Check the README's published/source status and adopt
the compatible API first; older releases do not implement every review-v2 feature.

## Review one game

Open **Game options → Fill information automatically**. The lookup starts at once and
asks every source, with nothing to configure. Facts appear first and can already be saved;
images follow without moving what you have checked:

1. **Which game.** A card names the game found, its year, platforms and the sources that
   contributed. **Not this one** opens a list of games, one row per game rather than one
   per source, and a search with another title that never renames yours. Choosing a row
   sends all its identities together. The list opens by itself when nothing is certain.
2. **What changes.** Empty fields are checked, different ones are not, and equal ones are
   only listed. Nothing that already has a value is replaced unless it is checked. **Replace
   too** checks everything different and the recommended image of each kind; it saves nothing.
3. **Images.** Every alternative is visible, with the current one first and selected. The
   first alternative is preselected only when the role is empty. **Don't show again** is
   remembered per account; **Find wordmarks** adds SteamGridDB wordmarks to the logos.
   If the images fail, the facts stay ready and **Try again** repeats only the images.

If Deku Deals has several similar pages, one question settles hours and rating without
changing the game. An expired review or a changed game offers **Refresh review**, which
keeps only the suggestions that are still identical. Missing information never clears a
field, and an already-matching value never creates an edit.

When Steam publishes a 2× store header or capsule, the single-game and batch
lookups prefer it for Hero. The review shows the loaded dimensions of the current
and suggested Hero. To compare the store artwork with Steam's Library panorama,
use **Edit game → Artwork → Refresh hero from Steam** before saving.

### Critic provenance

The order is **Steam-edition Metacritic (PC copies) → Metacritic for your copy's own
platform, from Wikipedia → Metacritic or OpenCritic published by Deku Deals**. Deku does
not say which platform its Metacritic score is for, so its OpenCritic, an average of all
platforms, is used when both differ by more than five points. The saved game retains the real provider,
not a provider chosen from the account default. Critic ratings use /100; the
adjacent Metacritic user badge is not a critic rating.

Deku's listed edition may be for another platform. Its Metacritic proposal carries
that warning. Replace's once-per-scope confirmation explicitly accepts an attributed
rating for the reliable matching edition; empty-only batches can accept all
platform-only rating choices together from their results. Already-identical ratings
never require another platform review. OpenCritic's
attributed rating is identified as OpenCritic. SteamDB is not scraped or bypassed:
its [FAQ](https://steamdb.info/faq/) prohibits automated scraping. When neither
Metacritic nor OpenCritic has a score and Steam has at least ten reviews, its rating
is calculated from Steam's public review figures with SteamDB's published formula.
It never proposes replacing a saved Metacritic or OpenCritic score. The game editor
calculates it on demand for any linked game. Import/sync do not write it, and
existing saved ratings are not silently erased or relabelled.

Optional story/completionist values are attributed HLTB estimates from the same
public Deku page, not player time. Exact source hours and whole-hour rounding are
shown in the manual review. Durations need no direct HLTB call or paid/API-key service.
The lookup sends the game title/App ID, not personal notes or playtime.

### Editions and artwork outside Steam

Matches show the release year and platform. Known conflicts are not merged, so a
1998 original and a same-named 2026 remake require an edition choice when your game
has no year/platform. Wikidata uses bounded entity JSON and published aliases;
punctuation-sensitive searches have one keyword-discovery fallback, not fuzzy selection.
Provider errors are shown as unavailable, not as proof that no game exists.

Hero prefers Steam. Logo and portrait cover compare verified originals from the
matching edition, including public LaunchBox and official/Wikimedia resources.
Logos favor transparency and visible pixels. A larger third-party cover must match
the published Steam art when available. Previews show the loaded dimensions. A cover
is not reused as a logo or hero. This works for console-only games too. LaunchBox
and official sources need no key; an administrator may configure the backend-only
`STEAMGRIDDB_API_KEY` for SteamGridDB. No key belongs in frontend settings.

Deku is also checked for missing release dates and artwork, even when critic and
duration fields are already filled. A publisher is never substituted for a developer.

Deku searches explicitly include its supported Nintendo, PlayStation, Xbox and
Steam catalog instead of accepting the anonymous site's Switch/Switch 2 default.
This changes discovery, not edition certainty: ambiguous names still need a
choice and the listed-platform warning remains. If the page omits Completionist,
it stays absent; Main + Extra is not silently substituted for it.

## Fill selected games

1. Start Library selection and select the intended games in Covers, Cards or Row.
2. Use the visible lightning **Autofill** action. It fills empty fields by default.
3. If replacing populated metadata is intentional, enable the adjacent **Replace**
   checkbox and accept its warning. This only enables the mode; it does not start
   a lookup. Run Autofill separately.

The batch freezes those exact IDs, not future filter results or unseen pages.
Changing owner/query/selection or completing a run resets replacement permission.
Reliable proposals are applied automatically; ambiguous identities are not guessed.
Personal grade, notes, status, play dates, time, achievements and Steam links are
not metadata-enrichment fields. Secondary actions move into an accessible overflow
only when there is insufficient room; the Library and global searches stay separate.

The API persists the explicit job in SQLite. Use **Continue in background** or
close/Escape the details sheet to keep using Library, Home or Administration.
The global banner shows processed/total and **View details / Cancel autofill**.
Navigation, logout and closing the browser stop only observation, not accepted work.
The server must be running; after an API restart it resumes pending items once an
expired process lease is recoverable (up to two minutes). No recurring library scan
or new work is scheduled automatically.

Results separate updated, unchanged, pending choices, partial, failed and cancelled
games, and list the fields actually saved. Missing optional HLTB data is not an
edition choice. Matching prefers the exact title, then one unique cosmetic match
(punctuation, spaces, accents and trademarks), never another sequel/DLC/remaster.
Saving a review continues with the next pending game. **Leave as it is** closes one without
changing it, and Previous/Next skip it for now. The rest, the filter and the list are retained. Account menu **Autofill** opens
current/earlier batches, including results hidden from the banner.

Only **Cancel autofill** stops remaining work. An already-started transaction may
finish; committed changes are never undone. A game edited since the job was queued
requires a fresh manual choice instead of being silently overwritten.

**Retry unfinished information** does a new metadata lookup only for failed,
partial or cancelled results. It never repeats game creation or Steam import, and
never automatically repeats an uncertain write. Provider pauses are persisted and
the worker retries transient source reads at most three times per item before
retaining a failed/partial result. A metadata save and its exact job receipt commit
in the same SQLite transaction, so recovery cannot repeat a committed item. Client
submission uses an idempotent request ID; an uncertain POST is reconciled with GET,
not an automatic second start. Reloading recovers status without submitting again.

## Opt in after creation/import

At the end of **Add Game**, select **Try to autofill info after import**. It starts
the same empty-only batch after the creation/import and selected settings succeed,
using only confirmed newly created/linked IDs. Already-existing/skipped import
receipts are not permission to overwrite another existing record.

The option is off for each new batch. Failed metadata does not remove added games
or their Steam links. If starting autofill fails, successful row receipts remain;
trying to finish does not recreate/reimport those rows. Closed drafts are in memory.
Only the separate explicit Steam on/off preference is persisted per account, as a
boolean—not titles, drafts or sessions. The title receives focus on opening.

## Refresh artwork separately

The persistent job described above is metadata autofill, including its selected
artwork proposals. The separate role-only refresh below still validates image
loading in the browser and is not an unattended server task.

Choose Logo, Hero or Cover and **Refresh image**. This uses the current owned Steam
App ID, loads a candidate and saves just that reviewed role. It does not clear a
stored URL first, run player sync, or restore an older URL over a concurrent edit.
An unavailable candidate leaves the old URL. A confirmed same-URL refresh can
retry display without inventing a game edit.

For a conflict/expired plan, look up current values again. Check the actual game
after an interrupted save. Browser tests and local captures are not certification
of real Steam availability, hosting, physical devices or assistive technology.
