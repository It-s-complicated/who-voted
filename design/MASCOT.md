# Fritz

Fritz helps readers check whether the population figures refer to election
day. The shelf reports the gap in calendar days, including snapshots taken
after the election. Its disclosure gives the result status, publishers,
source links, file formats, table locations where available and dates of
retrieval. It distinguishes the figures we downloaded from a publisher's live
file. The page footer still lists all supporting sources.

## Character and interaction

Fritz is a shaggy spaniel lying beside an archive tray and magnifier. At the
greeting he lifts his chin and one paw. A short pounce catches the chart
above the tray. His ears follow the landing, then he noses the paper into
place and settles back down. The catch takes 1.86 seconds.

The dog and the **Sammlung** label form one button. Hovering or focusing it
triggers one brief greeting. Glances respond to the chart, the year selector and
the shelf controls. No animation loops beside the results.

Saving an election records the selection immediately. A miniature of this
election's Sankey arcs through the space beside the dog. A short toss from the
receptacle keeps the card clear of controls and text in tight layouts. The
card follows the muzzle through landing and shrinks into the collection. Three
paper slips show the first three saves. The count gives the exact total.
**Fang wiederholen** replays the motion without adding another election.

With reduced motion the dog stays still, the slips and count change immediately,
and the replay control is hidden. Leaving the page, opening the dialog, scrolling
the dog out of view or hiding the tab cancels an active catch. The chart and
table also work with JavaScript disabled.

## Data

Only allowlisted collection IDs are saved in `who-voted:collection:v1`. The current
Astro collection supplies titles and destinations. Writes re-read the stored
list and use Web Locks when available. If storage is blocked, the dialog explains
that the in-memory list lasts only through the current client-side navigation.
There is no account, analytics event or additional data service.

## Verify

Run `pnpm test`, then `pnpm preview`. Open `/berlin/2023/` on a desktop and
a narrow mobile viewport. Use the keyboard to collect and replay a catch, switch
years, collect a second election, reload, follow a saved link and remove both.
Repeat with reduced motion and blocked storage. Check **Originalquellen
ansehen** for Berlin 2023, NRW 2022 and Schleswig-Holstein 2022 to see dates
before, on and after the election.

[Desktop](pr-assets/fritz-desktop.png) · [Mobile](pr-assets/fritz-mobile.png) ·
[Source disclosure](pr-assets/fritz-feature.png) · [GIF](pr-assets/fritz.gif) ·
[MP4](pr-assets/fritz.mp4)
