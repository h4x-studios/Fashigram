# What I Wore

**Fashigram · P2.4 · Street snap credits and interaction study**

A street snap should answer two questions in a couple of taps. What are those boots? What else did the wearer put together with them? The reader can browse the whole outfit or inspect a single piece without leaving the post. From there they can choose to visit the exact item or published coordinate in Coordex.

[Production release and live demo](production.md) · [Development and tests](development.md) · [Open the interactive study](index.html) · [Architecture and test plan](architecture.md) · [Artwork and prompts](art-direction.md)

## Try Mika’s street snap

1. Select **What I wore** below the thumbnails. A modal opens over the post with all nine numbered pieces. On wide screens the photo sits beside the grid. On phones the grid uses the available width.
2. Select **7 · Star bag** in the grid, on the photo or in the caption. The same modal shows a larger cutout, category, name and **View item in Coordex**. Browse with the arrows. **All pieces** returns to the grid. Use Escape, the close button or the backdrop to return to your place in the post.
3. **Coordinate name** identifies **Lucky Star** as the name of Mika’s saved outfit. Select it on the post to see the overview, then choose **View in Coordex** to preview the full coordinate. The eye button hides or reveals the numbers on the photo. Full-screen photos always stay clean.
4. Use the pencil to **Edit credits**, rename or untick a piece, review the public list, then apply. Try removing the full coord independently.
5. On a simulated destination choose **Make item private** or **Unpublish coord**. Return to the snap to see what disappears. **Reset demo** restores the original.

All people, photos, titles and links in the study are illustrative. This is an offline HTML prototype. The Coordex buttons show sample destinations in the same dialog. The URL stays the same. There is no account, network connection or stored edit. The edit button, withdrawal controls and reset are demonstration tools. Readers of a real post never get owner controls.

## The Fashigram screen

**What I wore belongs inside post detail.** Keep the P1 app header, Outfit type, warm backgrounds, dark theme, pink accent, rounded gallery, Circle Spotlight, overlapping vote bubbles, caption, location and navigation. The street-fashion character comes from the full-length photo and the correspondence between numbered pieces and the wearer's credits. Keep the print styling local to the credits.

- **Magazine credits** — Set the caption directly on the post background, between the gallery and the votes. Match each short label with the pink number on the photo. Allow the credits to flow from left to right and wrap as needed. The nine sample pieces take two lines on desktop and three rows on a 390 px phone. Keep the number and text in one button. On touch screens, give the text buttons at least 32 px of height. Keep 44 px targets for photo markers and the two controls in the heading.
- **Interaction** — Highlight matching markers and labels on hover or focus. Both open the same item detail in a modal. Keep a single dialog open while browsing, with an accessible name and a visible close button. Keep the header and actions available when a short screen requires the contents to scroll.
- **Controls** — The star, **What I wore** heading and chevron form one button. Place **Coordinate name** and the linked title on the same line opposite it. Stack the name above the title only on narrow screens. Both open the outfit overview. Omit the name if there is no linked coordinate. A coordinate by itself opens a named look without an empty item grid. Keep the eye and owner-only pencil at opposite ends of the thumbnail strip. Omit the section if nothing is shared.
- **Photography** — Anchor pins to the uncropped photo. Keep them off feed crops, thumbnails and the full-screen viewer. The demonstration uses one original street photograph and two close-up views of that same image to exercise the existing gallery. The first photo has nine pins.
- **Demo scope** — The prototype includes local voting, gallery and credit interactions. The navigation destinations and Circle actions open short previews. They never sign in, publish, delete a live post or change account data. The page footer and simulated privacy actions are review tools only.

## Product decisions for a first release

| Decision | Proposed behavior |
|---|---|
| What counts as a piece? | A garment or accessory from the wearer's own Coordex wardrobe that has a public, active item page. Each credit links to one item. |
| What is a coord? | A specific published Coordex outfit. A snap can reference one chosen version. A shared garment alone never determines the outfit. |
| Is a coord required? | No. Allow pieces alone, a published coord alone, both, or neither. Ordinary posts and users without a wardrobe keep today's flow. |
| Which pieces are listed? | The wearer confirms them individually. Never publish an entire closet or auto-credit suggestions. A pair of boots may have one row. |
| Are all pieces part of the coord? | Only actual members receive a “Worn in” reference. An extra accessory may be credited without claiming it belongs to the saved outfit. |
| What text is shown? | The compact caption shows the approved short label. The preview can show an approved longer public name, category and optional eligible thumbnail. No price, shop links, sales copy, private notes or imported brand fields. |
| What is shared? | Only the approved credits. A coord link is a distinct opt-in because readers can see that entire public page, including pieces omitted from the snap list. |

## Author flow

**Start from a Fashigram post.** In Create, use the optional What I Wore section after choosing photos. Existing posts get an owner-only Edit credits action. The feature uses the current shared login. If the session expires, return to the same task after sign-in. Never silently retain personal photos on a shared device.

1. **Pick a starting point.** Browse eligible pieces or choose a published coord. Search within the connected user's eligible wardrobe. A coord suggests candidates from its published layout. Offer an explicit link to the whole coord, initially off. Never switch Coordex visibility from Fashigram.
2. **Confirm the list.** Select what was actually worn. Add extra pieces, remove unused ones, edit public labels and reorder the rows. Reusing an item in another photo adds a marker for that photo, not a second row. A missing item can be added or made public separately in Coordex, then the picker refreshed.
3. **Place optional pins.** Choose a photo and tap a garment. Move the marker away from details with a leader line or leave the piece list-only. Provide keyboard nudges, remove and undo. Reordering photos carries their pins with them. Removing a photo removes its pins, keeping the pieces.
4. **Review as a visitor.** Preview all photos, each public label, destination and the selected coord title. Explain that public links can connect the author's two identities and lead to further public content. Show the complete destination before confirmation. A reader must never have to guess which account will open.
5. **Publish or revise.** Save the approved list and optional coord atomically. A conflict identifies affected choices privately and offers review, retry, or explicit posting without credits. Never change a user's selection silently. Withdrawal takes effect for new reads and link resolutions without deleting the post or any wardrobe item.

## Reader flow

- **Find the piece.** The numbered name and photo marker both open the piece in the dialog. Show an eligible thumbnail when available, the public name, the category and an explicit action for that item in Coordex. Public visitors need no account. Keyboard and screen-reader users can follow the ordered list alone.
- **Find the coord.** Show the approved coordinate name on the post and in the overview. The overview’s Coordex action leads to that exact public version. Offer the same specific coord from an included item's page when Coordex confirms membership. A piece worn in several coords must lead back to the selected one. Other outfit suggestions are secondary.
- **Come back.** Preserve photo index, scroll position, hidden-marker preference for this visit and focus on return. The snap remains usable if a destination fails. Removed items disappear from the list and all photos. Recalculate visible numbering consistently.
- **Keep discovery intact.** Omit “How to vote” on this screen. Preserve the declared chip, voting, two suggestions, Explore, Circles, Spotlight, New, recency-weighted Top and chronological archives. A credit is neither a style vote nor an endorsement. The Dressing Room, saved avatars and current wardrobe artwork do not change.

## Acceptance stories

| As a… | I can… | Evidence required |
|---|---|---|
| Wearer with a public coord | Select the right version, pick pieces and add an extra bag | Exact coord link, approved rows only, no false “Worn in” on the extra bag |
| Wearer without a saved coord | Credit individual pieces | Each row opens its item in the modal. No empty coord box |
| Wearer with no eligible pieces | Publish the normal way | No forced wardrobe setup or change in public visibility |
| Reader opening an outfit | Browse without leaving the post | Heading and coordinate name open the overview. Selecting a piece updates one dialog. The URL, history and photo stay unchanged |
| Reader on mobile | Find one item from a crowded outfit | Full photo visible, hideable 44 px markers and wide numbered labels as a fallback |
| Reader with a keyboard | Follow a row and return | Meaningful names, visible focus, Escape closes the modal and restores focus and scroll position |
| Author changing a post | Withdraw one label or the entire breakdown | No stale pins, other photos and votes remain intact |
| Owner making a piece private | Stop linking to that item | No visible credit or redirect. Suppress a linked coord if it would still expose the withdrawn piece |
| Visitor after a coord changes | Still see the original snap | No silent reassignment to a replacement version. Unaffected public pieces remain |

## Scope boundary

The study demonstrates post detail with optional outfit credits, local selection and review, links and withdrawal. The separate local Next.js implementation exercises search, pins, multiple photos, transactional persistence, permissions and navigation to Coordex staging. Hosted integration is still pending. Starting a snap from inside Coordex, outfit recognition, shopping, an avatar wearing these pieces and new catalogue art are outside this slice.
