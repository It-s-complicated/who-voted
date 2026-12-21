# Choosing a Wahlhund

Open **Wahlhund** in the footer of the home page, a state or an election.
The illustrated radio group applies each choice immediately. The link below
the choices takes the reader back to the selected guide. A direct link ending
in `#wahlhund-auswahl` opens the picker.

| Choice | On an election page |
| --- | --- |
| Pico (default) | Compare voters as a share of eligible voters and of the resident population. |
| Lotte | Read three steps covering eligibility, participation and how many votes a person can cast. |
| Juno | Explore another year in the same state, an election on the same day or one with the same minimum voting age. |
| Fritz | Compare the population reference date to election day. Look up original sources, table locations where available, and dates of retrieval. |
| Kalle | Jump to the last other election saved or undo the current save directly. |
| Kein Wahlhund | Hide the guide. The footer still offers saving and the complete collection. |

## One collection

**Sammlung** opens the same comparison from the guide or the footer. Every row
gives both percentages, the voter count and group totals, the election date,
result status, minimum voting age and population reference date. Both shares
count people, including in states where a person has several votes.

The browser stores only the following values.

- `who-voted:wahlhund:v1` holds a dog ID or `none`. Missing or unknown values
  fall back to Pico.
- `who-voted:collection:v1` holds an ordered, deduplicated list of election IDs.
  The current catalog supplies names, links and numbers. A tab with an older
  catalog keeps well-formed IDs it cannot display so other tabs can use them.

Both settings follow the reader across pages and tabs on the same origin.
Collection writes use Web Locks when available. If storage access fails, the
affected setting stays in memory during client navigation and the page warns
that a reload can lose changes. The chart and table work without JavaScript.

## Motion and keyboard use

The selected portrait greets the reader once in the footer. Selecting another
option, closing the picker or leaving the page stops the gesture. Use the
arrow keys to switch, and Escape to collapse the picker and return focus to
the trigger. The group's radio selection and accompanying text remain visible
without motion.

Saving records the election immediately. The dog catches an inert miniature
of the page's actual chart and files it in a box, book, satchel, tray or
basket. The card follows a shorter path in narrow layouts. Up to three slips
represent the saved elections. The count gives the total. **Fang wiederholen**
replays the catch without changing the collection.

With reduced motion the guide stays still, the count and slips update
immediately, and replay is hidden. There is no continuous idle animation.

## Verification

Run `pnpm test`, then `pnpm preview`. Check the following on desktop and a phone.

1. Open `/berlin/2023/` with empty storage. Save the election with Pico.
2. Select Lotte in the footer and use **Zu Lotte**. Try the arrows, then
   open Hamburg 2025 and check that the third step explains five votes.
3. Save Hamburg. Switch to Kalle, follow the Berlin shortcut, and compare
   both entries in **Sammlung**.
4. Choose **Kein Wahlhund** and reload. Open the collection from the footer,
   then restore a dog. The saved elections should still be there.
5. Repeat with a keyboard, reduced motion, two tabs and blocked storage.

[Desktop picker](pr-assets/selector-desktop.png) ·
[Mobile picker](pr-assets/selector-mobile.png) ·
[Comparison](pr-assets/collection.png) ·
[GIF](pr-assets/selector.gif) · [MP4](pr-assets/selector.mp4)
