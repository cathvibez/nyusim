# NYU Sim documentation

See the [game README](../README.md) for controls and local setup, [AGENTS.md](../AGENTS.md) for development guidelines, and the [roadmap](roadmap.md) for planned work.

## Art and rendering

| Location | Contents |
| --- | --- |
| [concepts/](concepts/README.md) | Three Washington Square Park concepts, a side-by-side comparison and links to the playable views. |
| [2D map audit](concepts/map-visual-audit.md) | Historical findings on benches, the shuttle and the Arch, with rebuild options. |
| [Asset pipeline](concepts/asset-pipeline-guide.md) | [Cinematic anti-aliasing and prompt](concepts/asset-pipeline-guide.md#anti-aliasing-for-cinematics), sprite and model workflows, materials and lighting controls. |
| [Sprite prompts](sprite-prompts.md) and [sprite-sheets-batch2/](sprite-sheets-batch2/) | Pixel style, palette, proportions and source sheets. The game loads individual images from [public/sprites/](../public/sprites/). |

Keep visual references and art guides in `concepts/`, original sprite sheets in their batch folders, and gameplay plans here in `docs/`.

## Design and playtesting

These notes mix shipped decisions with proposals. Check the linked source files for current behavior.

| Notes | What they cover | Implementation |
| --- | --- | --- |
| [Roadmap](roadmap.md) | Orientation Week, contacts and future milestones | [Days](../src/game/days.ts), [feature switches](../src/game/features.ts) and [contacts](../src/game/contacts.ts) |
| [How the world opens up](world-progression.md) | Playtest route, story transitions and music shortlist | [Daily goals](../src/game/days.ts) and [waterfront](../src/ui/overlook.ts) |
| [Playtest plan](playtest-plan.md) | Controls, discovery and follow-up ideas | [HUD](../src/ui/hud.ts) and [phone](../src/ui/phone.ts) |
| [Save compatibility](saves.md) | Storage scope, checkpoints, migrations and upgrade checks | [Save state](../src/game/state.ts) and [rule tests](../scripts/economy.test.mjs) |
| [Lost & Found](collectibles-plan.md) | The eight-item set and the original twelve ideas | [Collectibles](../src/content/collectibles.ts) |
| [Subway and photos](subway-plan.md) | W 4 St, fares, the DUMBO puzzle and future trips. Contains spoilers. | [Station](../src/scenes/SubwayScene.ts) and [photo spots](../src/content/photos.ts) |
| [Mini-game playtests](mini-games.md) | Isolated practice links, progression, weekly classes and city trips | [Practice page](../src/playtest.ts) |
| [Phone mini-game ideas](phone-minigame-ideas.md) | Touch controls and proposed games | [Current mini-games](../src/minigames/) |
