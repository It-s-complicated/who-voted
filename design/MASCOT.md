# Lotte

The reading guide follows the chart from top to bottom. Forward and back
arrows cycle through three questions about the selected election. Each answer
comes from that page’s dataset. The guide names the exact label where the
bands switch to votes and uses the right number of votes per person.

## Character and interaction

Lotte is a seated spaniel with long ink-black ears, round red reading glasses
and an open book. She looks down to read, offers a paw and rocks back on her
haunches to catch the card. She tucks it between the pages like a bookmark.
The catch takes 1.96 seconds.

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
Repeat with reduced motion and blocked storage. Page through the guide
forwards and backwards. Compare the third step for Berlin, Bayern and Hamburg
to check the one-, two- and five-vote scales.

[Desktop](pr-assets/lotte-desktop.png) · [Mobile](pr-assets/lotte-mobile.png) ·
[Participation step](pr-assets/lotte-feature.png) · [GIF](pr-assets/lotte.gif) ·
[MP4](pr-assets/lotte.mp4)
