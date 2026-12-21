# Comparing elections with Pico

Choose **Zum Vergleich** on an election page. Pico catches a miniature of
the diagram once the election is saved. The chart offers a second election,
preferring a previous year in the same state. **Andere Wahl wählen** lets
the reader choose any available election.

## In the chart

With two or more elections, the same figure shows a compact flow for each
one. The current election stays first. The other rows retain their saved
order. Choose a row's name to replace it, use × to remove it or add another
election. When browsing a closed menu with the arrow keys, Enter confirms
the choice and Escape cancels it.

- **Alle Einwohner:innen** shows the split between eligible and ineligible
  residents. The eligible group splits into voters and non-voters.
- **Nur Wahlberechtigte** shows the split between voters and non-voters
  within the eligible population. Both views count people even where each
  voter can cast several votes.
- The summary compares the highest and lowest unrounded shares in percentage
  points. Notes flag different minimum ages and population bases.
  **Zahlen und Quellen** gives the raw counts, dates and sources.
- **Einzelansicht** returns to the original Sankey. The chart's download
  menu exports the active view as SVG or PNG.

## Sharing and storage

**Link kopieren** includes the selected rows, order and basis. If the
clipboard is unavailable, the page selects the link for manual copying.
Try `/berlin/2023/?w=berlin/2023,niedersachsen/2022&basis=wahlberechtigte#vergleich`.

The `w` parameter opens a separate selection. Pico's counter and slips
always reflect the reader's own saves. **Diese Wahl merken** saves only
the current election. **Zur Auswahl hinzufügen** saves every row currently
shown, skipping duplicates. If a hand-edited link omits the page's election,
the chart names it in a notice and includes it as the first row.
**Eigene Auswahl** shows the current election alongside the reader's saved
choices. Using an election as a reference does not automatically save it.
Old `/vergleich/` links
forward to the first available election. The home page and state listings
show **Wahlen vergleichen** with the saved count when a selection exists.

The browser stores ordered IDs in `who-voted:collection:v1`. Every build
looks up its own figures and preserves well-formed IDs from newer catalogs.
Changes use Web Locks where available and follow changes in other tabs.
When storage is blocked, the page warns that local changes last only until
reload. Without JavaScript the original diagram, table and sources remain
available.

## One setting

**Wahlvergleich mit Pico** in the footer of any election page turns Pico,
the chart comparison and shortcuts on or off together. Turning it off
preserves the saved elections. The original `who-voted:wahlhund:v1` value
`none` keeps the feature off across visits. A direct shared link respects
the setting and points to the footer switch.

Pico appears only on election pages. The catch runs once per save. The
counter shows the full selection and up to three slips appear in the box.
With reduced motion Pico stays still and the slips update immediately.

## Verification

Run `pnpm test`, then `pnpm preview`. Check the following on desktop and a phone.

1. Open Berlin 2026 from the home page. Save it and accept the suggested
   Berlin 2023 election. Check the different voting ages and the preliminary
   result label. Return to the single election without leaving the page.
2. Open the example link. Berlin leads by 2.6 percentage points among
   eligible voters. Switch to residents and confirm that Niedersachsen
   leads by 3.7 points.
3. Edit the shared rows, copy a link and reopen it in a second tab. Check
   that Pico's counter is unchanged. Save the current election and then
   import the remaining rows. Each election should appear only once.
4. Switch off **Wahlvergleich mit Pico** in an election footer. Check that
   the original diagram remains and the saved shortcut disappears from
   the home page. Re-enable it and confirm that the saved rows return.
5. Compare Sachsen-Anhalt 2021 and 2026 and check the warning about the
   2011 and 2022 censuses. Add a third row and double-click its ×. Only
   that election should disappear.
