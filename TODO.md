# TODO

Open work first; below it, what was decided and done, in short (the details are in git history).

## FGO

### UI

#### Party Page
- [ ] Thumb hash when dragging fix
- [ ] Verify if the CE portrait crop-out is correct

### Translations

Japanese comes from Atlas Academy's JP data; English content arrives on the English (NA) servers
about two years later, so Japan-only servants, skills and Noble Phantasms need English from
elsewhere.

- [ ] English, in order of priority: `official` (Atlas NA, once released there) > `manual` (my
      corrections) > `community` (Atlas's community names, `lang=en`) > `machine` (below). Done:
      names have `name_en_source` (`official` / `community`), a sync takes `official` when NA has
      it, and my corrections (`fgo_text_edits`: servant names, skill and NP names and texts) are
      shown over Atlas's. Left: `machine`, and effect text for JP-only content (`detail_en` is
      official only, so it shows in Japanese unless corrected by hand). Buff names Atlas has no
      English for show in Japanese in the values (白馬の王子).
- [ ] Machine translation of effect text, done once at import and stored: an LLM (Claude) given a
      glossary and examples built from the official JP–NA pairs already released, so wording
      matches the game's. DeepL with a glossary is the alternative.
- [ ] Maybe: build effect text from Atlas's structured functions and buffs (exact values for
      every level, no translation), one template per buff type. A start: the values are read from
      them now, with English labels from Atlas's buff names.
- [ ] Furigana generated at sync time (kuromoji / Sudachi for readings, JMdict for meanings), with
      the hand-made dictionary (744 entries, about 57% of the kanji used) kept as overrides for game
      terms; stored with the data instead of parsed on every render.
- [ ] Meanings in a tap-friendly popover instead of `title` (which phones don't show).

