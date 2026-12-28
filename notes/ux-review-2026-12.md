# Usability review, December 2026

Three walkthroughs of the live site (capitol-of-kwan.vercel.app) by agents playing new users, each in a fresh test account:

| Persona | Device | One-line verdict |
|---|---|---|
| **Jordan**, 20, college junior, impatient, keyboard user | Laptop, then phone | "Looks nicer than Notion templates, but Health and Trips felt like someone else's account." |
| **Margaret**, 68, retired teacher, not technical | Big monitor, iPad | "Once I got going I liked it, but the grey labels are too small and things vanished after I changed them." |
| **Maya**, 16, phone-first, judges by look and feel | Phone | "The covers and dark mode are cute, but getting there felt like using my dad's app." |

All three liked the same things, which were kept:
- Title search with real covers.
- The cover grid.
- Dark mode and its reveal animation.
- Habit streaks.
- Auto-filled start and finish dates.
- The details-panel animation.
- Keyboard shortcuts.
- The Overview once it has data.

No console errors turned up on any page.

## What they found, and what changed

### 1. A new account looked like the owner's diary (all three; the top complaint)

The owner's own setup showed up in every new account:
- Health: his triathlon, bodybuilding show, half and full marathon. None could be removed.
- Habits: suggestions were Bible, Pray, Spanish, Telugu, Chess, all added at once.
- Trips: five Latin American countries were already listed.
- Faith: Ramadan and the Guadalupe feast were shown, and Faith couldn't be hidden.

**Fixed:**
- New accounts start empty: no races and no countries.
- Every race card has Remove.
- Habit suggestions are generic, you pick only the ones you want, and "Add a habit" shows from the start.
- A new **Settings** page shows or hides each tracker, and Ramadan and Guadalupe separately. Hidden trackers keep their data.
- New accounts start with Ramadan and Guadalupe hidden.
- Existing accounts keep exactly what they had (migration `20261228010000_ux_pass`).
- `/faith` now redirects to the Faith page.

### 2. Phones and tablets

**Problems found:**
- The nav was one long sideways strip, so dark mode and Sign out sat about 2.5 screens to the right.
- A big empty band showed above the nav on short pages.
- Habit names were cut to one letter ("T…", "S…").
- In edit mode the Delete button sat under the day cells, so tapping it ticked Monday instead.
- The status picker was hidden below 900px, so "Reading" or "Learning" couldn't be set on a phone.
- Status, Details and Remove only showed on hover, which never happens on a tablet.
- Tap targets were 20–26px.

**Fixed:**
- The phone header is brand, dark-mode switch and Sign out on top, with the page tabs as a strip below. The strip fades at the edge and keeps the current page in view.
- No empty band.
- Habits show the name on its own line with a full-width week below (weekday letters in the cells, 34px cells). Edit mode turns the whole row into the editor, with labelled Pause and Delete.
- List rows show the author or artist and the status picker on phones. The details panel also has a Status picker.
- On touch screens nothing hides behind hover, keyboard hints are hidden, and buttons and checkboxes are finger-sized.
- A new page always starts scrolled to the top.

### 3. Things vanished and work could be lost (Margaret, Jordan, Maya)

**Problems found:**
- Ticking a book on "To read" removed it instantly. The done animation then played on the row that slid up into its place, so it looked like the wrong book was checked.
- Changing status from the dropdown made the item disappear with no message.
- Notes only saved on blur, so leaving the page lost them.
- The Bible "Clear" button, right next to "Mark all", wiped 150 Psalms without asking.

**Fixed:**
- An item that leaves the open tab now stays a beat (so the animation is seen on the right item), then slides out.
- A message says where it went ("moved to Finished"), with **View** and **Undo**. When something is finished and not yet rated, the message includes stars to rate it on the spot.
- Notes and other text fields save as you type, and when the panel closes or the page changes. Notes show "Saving…" / "✓ Saved".
- Bible "Clear…" is styled as a danger action, sits apart from "Mark all read", and asks before clearing more than three chapters.

### 4. Too many steps to add

Choosing a search result only filled in the fields, so another Enter or tap was needed, and that was easy to miss.

**Fixed:** choosing a result adds it immediately with its cover and shows "Added …". If it's already on the list, it says so.

### 5. Text size and contrast (Margaret)

**Problems found:**
- Labels were about 9.8px, and some timeline text about 7.7px.
- Muted grey text measured about 3:1 contrast.

**Fixed:**
- Base text goes from 14px to 15px, and the smallest labels are raised.
- Muted text is darker in light mode (about 4.5:1) and lighter in dark mode.
- Settings has **Larger text** (17px base) for this device.

### 6. Unclear words and controls

| Before | After |
|---|---|
| Cover image was a raw URL field | Thumbnail, "Find a different one", and a tucked-away "Use my own image link" |
| Health subtitle: "I will form good habits and become their slave" | "Daily habits, training and the races you're working toward" |
| "Scroll 6 · today" | "Today's line · Scroll 6", with an explanation on hover |
| Faith "+3" / "+4" buttons with no label | Labelled "Mark the next 3 chapters read" |
| Sort labels "Recent (no dates here)" | "Most recent (finished, started or added)" / "Highest rated" |
| "Pick one" | "Pick one for me" |
| "Add a album", "1 books", "1 sessions", "1 days" | "Add an album", correct singular and plural |
| Trip date boxes with no visible labels | "Leave" / "Return" labels |
| Timeline axis "Jan 27" | "Jan '27" |
| Sign-in error "Invalid login credentials" | Plain-language messages, plus Show/Hide password |
| Signed-out home page opened with a personal manifesto | One-line description and **Create a free account** / **Sign in** buttons above the fold |

**Other fixes:**
- **Training:** Walk and Yoga/stretch are now workout types; walks used to be "Other". The Claude connector accepts them too.
- **Race cards:** they no longer jump to a new position while you edit their date.
- **Grid view:** opening a cover's details scrolls the panel into view, and the panel now includes Title and Status.
- **Grid by default:** Books, Movies and Music now open in the grid. A view someone already chose is kept.
- **Average rating:** counts every rated item, not only finished ones.
- **Desktop sidebar:** it no longer stops short at the bottom of long pages.

## Follow-up, December 28: sections, and the items left over

### Start small, add sections

New accounts start with **Books, Movies and Music** only. Everything else is added from a new **Add a section** page (`/add`), which the sidebar and the Overview both link to:

- **Ready-made sections:** Guitar, Trips, Faith, Health & Habits, and a new **Principles** section. Each card has Add, or Open and Remove. Removing a section only hides it: its data stays and returns when it's added back. Add and Remove both come with Undo.
- **Lists of your own:** you give a name (or tap an idea such as Restaurants, Podcasts or Gift ideas), what one entry is called, the statuses ("To do · Doing · Done" or "To do · Done") and an icon. A list gets its own sidebar entry, page, Overview tile and the Claude connector's tools. Lists can be renamed. Deleting a list asks first, since its entries go with it.
- Settings still turns sections on and off, and links to making a list.
- Your account keeps everything it had, because it already had nothing hidden.

### Leftover items, now done

| Item | What changed |
|---|---|
| Undo for removals | Removing a book, film, album, song, custom-list entry, trip, habit, workout or race no longer asks first. It goes at once and the message bar offers **Undo** for about 6 seconds. The real delete waits until then, so Undo brings a habit back with all its check-ins. Pending deletes are sent if the page closes. |
| Starter lists | **Ideas** opens a pick-what-you-want panel, any time and not just on an empty list. It leaves out anything already on your list, has Select all, then "Add N". |
| Guitar search with artwork | Guitar searches Apple Music songs. Tags like "(Remastered 2011)" are dropped. Covers show in a square grid like albums. |
| Open Library junk | Results with no author are dropped, and so are single coverless editions, duplicates, and spin-offs (summaries, SparkNotes, study guides, workbooks, journals, box sets) unless the search asks for one. |
| Workouts and habits | In Habits → Edit, each habit can tick itself with a sport or with any workout (⚡ marks linked habits). Starter suggestions come linked: Exercise to any workout, Walk to walks, Stretch to yoga. Logging a workout keeps them for that day and says so ("Logged lift · kept Exercise"). The Claude connector's `log_workout` does the same. |
| Lifting detail | Lift sessions take a list of exercises with sets, reps and weight. The lb/kg unit is a per-person setting. The Recent list shows "Squat 3×5 @ 185 lb". |
| Landing page personal content | The scrolls, prayer, aims and goals are gone from the public page and from the code. They now live in your account's **Principles** section, which a new user fills with their own lines. The Overview's daily line comes from it. The landing page now has *How it works* and the list of sections. The Trips "starter plan" (your 2027 dates) is gone too. |
| Which Bible? | New Faith users are asked once: Catholic (73 books) or Protestant (66). Your account was set to Catholic, so nothing changes for you. |
| Sparkline tooltip | Hover tooltips only show on devices that really hover, and they can't catch taps, so they no longer stick over nearby buttons on touch screens. |

### Found and fixed while testing

- Tapping two **Add** buttons or two starter habits quickly kept only the last one. Fixed: each tap now builds on the latest choice.
- The Habits edit-mode **Pause** and **Delete** labels were drawn in the icon font and showed as blank boxes on phones. Fixed.

Migration: `20261228120000_sections_and_links`. It covers custom-list kinds, `habits.workout`, `workouts.exercises`, and the canon setting for existing accounts.

## Owner feedback, December 28

| Feedback | What changed |
|---|---|
| The date dropdown isn't pleasing | Every date field (finish and start dates, events, races, workout day, Ramadan start) is now a calendar that matches the app instead of the browser's own picker. It shows the date in words ("Sat, Dec 28"), opens under the field (or above it if there's no room), jumps by month or year, has Today and Clear, and works with the arrow keys. Setting a finish date moves the item to Finished with the usual message and Undo. |
| Adding a book: not pleasing, and I can't tell it was added | Search results have bigger covers and an "Add" pill on the row you're pointing at. Picking one sends its cover gliding into its spot on the list, where the card pops in with a ring. Typed entries pop in the same way, and the message says where it went ("Added “Dune” to To read"). Picking something already on the list shows you that item. Quick-adds on the Overview also confirm, with Open. Reduced-motion settings skip the animation. |
| Trips should be Events | The section is now **Events** at `/events` (`/trips` redirects). Types: Trip, Concert, Game, Show, Festival, Party, Birthday, Holiday and Other, each with its own icon. Trips, festivals and holidays have From/To dates; the rest have one date and a "Where". Countries to see only shows once you have a trip or a country. Migration `20261228180000_events`. |
| Habits: see beyond this week, the past year | Habits has a **Week / Year** switch, remembered per person. Year shows a calendar of the last 12 months, one square a day: for all habits (shaded by how many were kept), or for one habit (tap any day to fix it). It has stats (days kept, streaks, perfect days) and a ranking of habits by days kept. |
