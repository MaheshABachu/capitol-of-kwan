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

## Not done yet (worth doing next)

- **Undo for removals:** removing a book or habit still uses a confirm dialog.
- **Starter lists:** they're still a single "load all" button and disappear once a list has items. A pick-from-the-list browser would be better.
- **Guitar song search with artwork:** Music, Books and Movies have search; Guitar doesn't.
- **Open Library data:** junky titles sometimes appear (e.g. "No, original English-language work"). Results would need filtering or a second source.
- **Workouts and habits:** logging a workout could tick a linked habit, and lifting could record sets, reps and weight.
- **The landing page's personal content:** the principles and goals still sit below the new pitch. They could move to the owner's account only.
- **A Faith "which Bible do you read?" first-run question:** the default canon is still Catholic.
- **Sparkline tooltip:** it can stick over the Habits Edit button after a click in headless browsers. It needs checking on a real touch device.
