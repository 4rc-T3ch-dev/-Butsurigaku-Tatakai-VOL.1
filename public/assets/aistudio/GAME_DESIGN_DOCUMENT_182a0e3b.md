# GRAVITY VS. SPACETIME — Master Game Design Document (GDD)
**Version:** 1.0 (Design-Only Pack for Google AI Studio)
**Genre:** 2.5D Anime Physics Fighting Game (1v1 Arena Brawler)
**Visual Style:** High-Contrast Cel-Shaded Anime (bold ink linework, dramatic speed lines, kinetic manga callout popups, vibrant cyan/gold/indigo VFX palettes).
**Core Concept:** History's greatest physicists clash in over-the-top anime battles where real-world physics laws become devastating martial arts, projectile supers, and stage-warping ultimates.

---

## 1. Core Gameplay Loop & Combat Pillars
1. **Kinetic Momentum Combat:** Every hit applies real-inspired velocity, mass, and knockback scalars. Light attacks chain rapidly (*Infinite Acceleration*), while heavy attacks lock targets or transfer momentum across the arena.
2. **Physics Callout Triggers:** Major moves trigger brief **Impact Freeze Frames (Hitstop: 4–12 frames)** paired with bold comic-style callout banners (e.g., `INERTIA LOCK!`, `F = ma`, `TIME DILATION!`, `SPACETIME WARP!`) and brief educational micro-captions.
3. **Meter & Gauge System:**
   - **HP Bar (Health):** 1,000 HP default per round (Best of 3 rounds, 99-second timer).
   - **Momentum / Relativity Gauge (Super Meter):** 0–300% (3 bars).
     - **1 Bar (100%):** EX Special / Counter-Law (e.g., *Action & Reaction*, *Time Dilation Bubble*).
     - **2 Bars (200%):** Stage Hazard Interaction (e.g., *Momentum Transfer* train slam, *Gravity Collapse*).
     - **3 Bars (300%):** Ultimate Super (*Binary Stars* / *Spacetime Warp*).
4. **Destructible & Interactive Stages:** Arenas feature breakable wooden benches, speeding steam trains, stone viaduct arches, and warped gravity fields that dynamically alter combat positioning.

---

## 2. Controls Scheme (Standard 2D Fighter Layout)
| Input | Action | Notes |
|---|---|---|
| `A / D` or `Left / Right` | Move / Guard | Hold back to block |
| `W` / `Up` | Jump | Double-jump or air-dash enabled |
| `S` / `Down` | Crouch | Low block, crouch attacks |
| `J` | Light Attack | Fast startup, combo starter |
| `K` | Medium Attack | Mid-range poke, juggle tool |
| `L` | Heavy / Law Attack | High knockback, armor-break potential |
| `U` | Special Law (EX) | Uses 100% Super Meter |
| `I` | Ultimate Super | Uses 300% Super Meter |
| `Space` | Dash / Flash Step | Brief invulnerability frames (i-frames) |

---

## 3. UI / HUD Architecture
- **Top Bar:** Symmetrical anime-styled health bars with character portraits (left: Isaac Newton, right: Albert Einstein), round-win icons, and central digital/brass **99s Clock**.
- **Callout Overlay:** Semi-transparent angled banner appearing dynamically near impact point with thick black stroke, golden/cyan highlight, and uppercase sans-serif display font.
- **Educational Fact Ticker (Optional Toggle):** Minimalist top/bottom card showing concise physics facts (matching the video's documentary-meets-anime vibe), toggleable in settings.
- **Bottom Corners:** Segmented 3-bar **Physics Meter** styled like brass astrolabe rings (Newton) or glowing cyan clock gears (Einstein).

---

## 4. Art Direction & VFX Guidelines
- **Color Palette:**
  - *Newton:* Deep Obsidian Coat (`#1E1A2B`), Antique Gold Trim (`#D9A441`), Solar Amber/Orange Energy (`#FF7A18`), Crimson Rim Light (`#D63838`).
  - *Einstein:* Slate Grey Cardigan (`#4A4E59`), Crisp Silver Hair (`#E4E7EC`), Electric Cyan Spacetime (`#2BE4FF`), Deep Void Violet (`#5B2EFF`).
- **Camera & Framing:** Dynamic 2.5D side-scrolling camera that zooms in (`1.0x -> 1.35x`) during hitstop clashes and pulls back (`0.85x`) during massive Ultimate beam/orbital clashes.
- **Linework:** Variable-width dark ink outlines (`#14101A`), cross-hatched shadows on faces during intense expressions, and radial speed-line overlays during dashes and supers.
