# Book and Cinema: shared three-page archive layout

The Archive menu puts Book above Cinema; both use monochrome SVG line icons,
including their existing home shortcuts. The Archive-specific order namespace
swaps only their two legacy positions and leaves all other saved slots intact.

The new outer interface follows Techo's sticky category bar, ruled white pages,
quiet gold actions, inline-expanding collection rows and fixed bottom tabs.

| Module | Left | Middle | Right / default |
| --- | --- | --- | --- |
| Book (`reading.html`) | EVENT | STOCK | LOG |
| Cinema (`cinema.html`) | EVENT | WATCH LIST | LOG |

The middle and right pages project the same `reading_db` or `cinema_db` list
objects. The existing check-in flag is the boundary: uncompleted titles belong
in the middle, completed titles in LOG. Existing project IDs, order, sections,
covers, notes, ratings, dates and next-season links are retained. Shelves are
category tags across both pages. There is no aggregate ALL tab. Only existing
uncategorized lists have an UNSORTED tab; empty Book starts without preset
shelves. A legacy ALL URL selects the first actual category with content. The original project/item editors and sort
controls remain accessible; the full item detail returns to the selected tab
when opened from an expanded collection. Cinema's original next-season feature
is presented as the FOLLOW subcategory of WATCH LIST. CONTINUE shows original
unwatched titles with an optional `watchProgress` record: episode, optional
total, and a paused flag. Set it from the title row or title detail and edit
it from either the original category or CONTINUE. Updates merge only this
field against the latest title data. ON HOLD does not complete or remove the
title; even reaching the total requires manual check-in. A completed title
moves to LOG and retains its prior progress invisibly. The URL retains the
current tab/category through refresh.

Each independent event log uses its own `reading_archive_v1` or
`cinema_archive_v1` record. Event creation takes factual fields (name, date,
location, ticket, optional poster); RECORD & MEMORY is folded and editable
afterward. No event is generated or copied from past title data. Both archives
sync and participate in backups, and legacy array imports remain supported.
Event images use a separate storage prefix to avoid legacy cover cleanup.

Tests use synthetic fixtures, not the owner's records. The existing media data
are not migrated on page load.
