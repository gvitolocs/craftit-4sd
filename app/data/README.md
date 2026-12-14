# app/data

Static JSON read at build time. No runtime fetch, no network.

## ecosystems.json

One object per place, in file order. Nine entries: five replication pathways and four pilots.

| field | what it is |
| --- | --- |
| `id` | stable slug used as the map key and in links (`euskadi`, `central-denmark`, ...). Never reused, never renamed. |
| `group` | `"replication"` for the five replication pathways, `"pilot"` for the four pilots. |
| `marker` | the label drawn on the map pin: `"1"`-`"5"` for replication, `"A"`-`"D"` for pilots. |
| `name` | place name as the newsletter writes it, country appended where the note gives one. |
| `organisation` | the body named in the note. Empty string for the pilots, where the note names no single lead. |
| `lat` | latitude. **Approximate** — the seat of the organisation, or the region's main city where the note gives none. |
| `lon` | longitude. **Approximate**, same rule as `lat`. |
| `strands` | strand keys the place works in, from `strands.json`. |
| `offers` | strand keys the place can share with another ecosystem: what its note says it brought. Keys from `strands.json`. Empty array where the note states nothing. |
| `wants` | strand keys the place wants to learn from another: what its note says it wants to explore. Same rules as `offers`. Empty array for all four pilots, whose notes state only what they shared. |
| `description` | one or two sentences carried over from the note, no values added. |
| `pageUrl` | link to an outside page, or `null`. Always `null` today. |
| `sourceNote` | where the entry's facts come from. |
| `coordinateNote` | why the coordinate is only approximate. |

Strand keys are the `id` values in `strands.json`: `learning`, `business`, `legislation`, `digital`, `heritage`, `ethics`. A key that is not one of those six is a bug, not a new strand.

`offers` and `wants` are derived from the notes by the rule below. Nothing else feeds them.

## Mapping table: note wording -> strand key

This table is the rule used to turn newsletter #11 wording into `offers` and `wants` keys. Only the wording listed here maps to a key. Everything else stays out.

| note wording | strand key | why |
| --- | --- | --- |
| regulation | `legislation` | the note is about using regulation as a driver; `legislation` is the strand for that. |
| sustainability regulation | `legislation` | same, with the sustainability qualifier the note adds. |
| regulatory awareness | `legislation` | awareness of regulation is work on the `legislation` strand. |
| working with questions of ethics and regulation | `legislation`, `ethics` | the wording carries two subjects: regulation (`legislation`) and ethics (`ethics`). |
| ethics | `ethics` | the note says ethics outright. |
| ethical | `ethics` | the note says ethical outright. Apart from the two rows below, `ethics` is only ever added where the note itself says ethics or ethical. |
| inclusion | `ethics` | the six-card figure: "Ethical governance: inclusion". |
| accessible participation | `ethics` | the same figure: "share practices for accessible participation". Covers the note's "more accessible participation". |
| heritage | `heritage` | the strand for craft and cultural heritage. |
| living heritage | `heritage` | living heritage is heritage; the note's own wording. |
| heritage-led innovation | `heritage` | the strand is named "Promoting Heritage and Heritage-driven Innovation". |
| heritage-driven innovation | `heritage` | same strand, same wording. |
| traditional materials and craft knowledge | `heritage` | craft knowledge is what the `heritage` strand mobilises. |
| traditional motifs | `heritage` | motifs are heritage material. |
| digital | `digital` | the strand for digital technologies and data. |
| digital lab | `digital` | a lab is a digital facility; the note's own wording. |
| digital collaboration | `digital` | the qualifier is digital. "collaboration" alone is not mapped. |
| digitally documented | `digital` | documentation done digitally. |
| digital fabrication | `digital` | digital production technique. |
| digital communication | `digital` | communication done digitally. |
| structured learning | `learning` | the strand for learning communities and materials. |
| learning | `learning` | the strand itself. |
| ways to structure learning | `learning` | structuring learning is learning work. |
| educational expertise | `learning` | expertise brought for teaching. |
| business model | `business` | the strand for sustainable business models. |
| sustainable business model | `business` | same strand, the note's fuller wording. |
| repair and reuse | `business` | the six-card figure: "Compare repair, reuse and impact-measurement practices". |
| impact measurement | `business` | the six-card figure: "Sustainability in business: impact measurement and the viability of circular models". |
| measuring impact | `business` | same as above, the note's verb form. |
| impact measurement methods | `business` | same as above, the methods the card names. |

### Rule 4: a clash

A place never holds the same strand key in both `offers` and `wants`. Where its wording would put one key in both, what the place brought wins: the key goes in `offers` and stays out of `wants`.

Basis: the mapping follows the six-card figure in CRAFT-IT4SD newsletter #11.

### Not mapped

These wordings appear in the notes and deliberately carry no strand key. They are shared activity between ecosystems, not a strand of the map, so putting a key on them would invent a fact.

| note wording | why no key |
| --- | --- |
| participatory | describes how a programme was designed, not a subject area. |
| local engagement | reaching a local audience; no strand in `strands.json` is about reach. |
| community events | an event format, shared by every strand. |
| connecting actors | the act of introducing people; that is what the map itself does. |
| convening | same as connecting actors: the bringing-together, not a subject. |
| collaboration | cross-organisational work; `learning` is close but the notes use "collaboration" on its own for handshakes, not for learning communities. |
| support for creative entrepreneurs | help given to individuals; no strand is about supporting people. |

### Unsure

Flagged for the lead before merge. Left unmapped unless the note says otherwise.

| note wording | place | the doubt | what was done |
| --- | --- | --- | --- |
| a regional policy perspective | skane | "policy" is close to regulation but is not in the table. | left out of `offers`, so Skåne's `offers` is empty although its `strands` includes `legislation`. |
| knowledge exchange | estonia | `learning` is described as "knowledge exchange" in `strands.json`, but the wording is not in the table. | left out. |
| sustainability requirements | catalonia | reads as regulation, but the note does not say regulation. | left out; the note's "regulatory awareness" carries the `legislation` key. |
| workshops | catalonia | reads as `learning`, but the wording is not in the table. | left out. |
| craft knowledge | northern-finland | the table lists "traditional materials and craft knowledge", not "craft knowledge" alone. | left out; "living heritage" in the same note carries `heritage`. |
| responsible engagement with living heritage | northern-finland | "responsible" reads as ethics, but the note does not say ethics or ethical. | `heritage` from "living heritage"; no `ethics`. Northern Finland's existing `strands` does include `ethics`. |
| fish-leather experimentation | northern-finland | a material experiment; nothing in the table covers it. | left out. |
| bio-based materials | central-denmark | a material, not in the table. | left out. |
| 3D tools for designing for different bodies | central-denmark | "digital lab" and "digitally documented" carry `digital`; the tools themselves are not listed. | left out. |
| 3D printing | romania | "digital fabrication" is in the table and covers the same ground, but "3D printing" is not listed. | left out; `digital` comes from "digital fabrication". |
| crafted capsule collections | romania | a product, not in the table. | left out. |
| artisan | romania | the note pairs it with "educational expertise", which maps to `learning`; "artisan" alone is not listed. | left out. |

## strands.json

One object per strand: `id`, `name`, `short`, `description`, `prompt`, `emph`, `color`, `shape`, `inQuestionnaire`. `id` is the key used by every other file here.

## Sources

All facts in `ecosystems.json` come from CRAFT-IT4SD newsletter #11, "Replication Pathway", 9 Dec 2026. Nothing in this directory is filled in from anywhere else.