# Comparing elections with Pico

Choose **Zum Vergleich** on an election page. The two percentages above
the button count the same people against two different groups. **Zweite
Wahl wählen** opens the saved election and a suggestion. The first choice
is a previous election in that state, followed by another year there, a
same-day election, or a nearby election with the same voting age.

**Vergleich** opens the selection directly from the home page, a state or
an election. On `/vergleich/`, add another election, replace a row by
choosing its name or remove it with the × button. With a keyboard, browse
a closed menu with the arrow keys, press Enter to confirm or Escape to
cancel. **Zur Wahl** opens the original diagram.

## Reading the comparison

- **Alle Einwohner:innen** divides voters, eligible non-voters and residents
  without voting rights by the resident population at its reference date.
- **Nur Wahlberechtigte** divides voters and eligible non-voters by the
  eligible population. Both views count people even where each voter can
  cast multiple votes.
- The summary compares the highest and lowest unrounded shares in percentage
  points. The rows keep their original order. **Zahlen und Quellen** gives
  the raw counts, dates, result status, minimum age and sources for each row.
- A note flags population figures that use different censuses, register data
  or population updates. This also applies to the eligibility figures shown
  for a pair of elections in the eligible-voter view.

## Sharing and storage

**Link kopieren** includes the selected IDs in order and the active basis.
If clipboard access fails, the page selects the link for manual copying.
Try `/vergleich/?w=berlin/2023,niedersachsen/2022&basis=wahlberechtigte`.

A URL with a `w` parameter always opens a separate comparison. Editing it
updates the URL. **Zur Auswahl hinzufügen** appends missing elections to
the reader's own selection. **Eigene Auswahl** returns to the saved rows.
An empty or invalid shared link stays separate, and unavailable IDs are
ignored with a notice.

The browser stores the ordered IDs in `who-voted:collection:v1`. Each
build looks up the figures locally. Older tabs preserve well-formed IDs from
newer catalogs. Updates use Web Locks where available and follow changes
in other tabs. If storage is blocked, the page warns that local changes
last only until a reload. Without JavaScript the individual diagrams,
tables and source links are still available.

## Optional motion

**Pico anzeigen** in the footer controls only the illustration and its
replay button. The preference uses `who-voted:wahlhund:v1`. The value
`none` keeps Pico hidden. All other values show him.

The selection is saved before Pico catches a miniature of the actual
diagram. The card follows a shorter path in narrow layouts. Up to three
slips represent the selection and the counter shows its full size.
**Fang wiederholen** replays the catch. With reduced motion the count and
slips update immediately, Pico stays still and replay is hidden.

## Verification

Run `pnpm test`, then `pnpm preview`. Check the following on desktop and a phone.

1. Save Berlin 2026. Confirm that Berlin 2023 is suggested. Accept it and
   check the different voting ages and the preliminary result label.
2. Open `/vergleich/?w=berlin/2023,niedersachsen/2022`. Niedersachsen leads
   by 3.7 percentage points among residents. Switch to eligible voters and
   confirm that Berlin leads by 2.6 points.
3. Copy the link, edit a row, go back to the saved selection and reopen
   the copied link. Verify the original order and basis. Merge and confirm
   that Berlin 2023 appears only once.
4. Hide Pico and reload. Add another election and check the comparison
   in a second tab. Repeat with storage blocked and with reduced motion.
5. Compare Sachsen-Anhalt 2021 and 2026 and check the warning about the
   2011 and 2022 censuses. Add a third row and double-click the first ×.
   Only the first election should disappear.
