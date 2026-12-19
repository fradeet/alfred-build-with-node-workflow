---
name: macos-design-guidelines
description: >
  macOS app design guidelines covering layout, toolbars, and sidebars for native Mac applications.
  Use this skill whenever the user is designing or reviewing a macOS application — whether they're asking
  about window layout, control spacing, toolbar organization, sidebar structure, SwiftUI/AppKit UI patterns,
  or HIG compliance. Trigger even if the user doesn't explicitly say "guidelines" — questions like "how
  should I organize my toolbar?", "where do I put the sidebar toggle?", "what margins should I use in
  my settings window?", or "does my app look native?" all warrant consulting this skill.
---

# macOS Design Guidelines

This skill provides actionable, precise design guidance for building native-feeling macOS applications.
The primary reference is Mario Guzman's design guidelines (https://marioaguzman.github.io/design/),
supplemented by Apple's Human Interface Guidelines.

## Reference Files

This skill bundles three detailed reference documents. **Read the relevant one(s) based on what the user is asking about:**

| File | When to read |
|------|-------------|
| `references/layout-guidelines.md` | Window layout, control spacing, margins, alignment, grouping, bottom bars, settings windows |
| `references/toolbar-guidelines.md` | Toolbar design, item ordering, overflow, sidebar/inspector toggles, toolbar styles, accessory bars |
| `references/sidebar-guidelines.md` | Sidebar (source list) design, widths, toolbar area rules, bottom bar, contextual menus, hierarchy |

When the question touches multiple areas (e.g., "how do I design a mail-style app?"), read all relevant files.

## Core Philosophy

macOS users expect native-feeling applications that follow established platform conventions. Three principles underpin all guidelines here:

1. **Center equalization** — visual weight is balanced left-to-right in the content area. Not the same as center alignment.
2. **Consistency** — users notice inconsistencies more than individual details. Be uniform within your app and across platform conventions.
3. **Mental model alignment** — toolbar and sidebar organization should mirror how users think about and sequence their tasks.

## Quick Reference: Most Common Rules

### Layout
- Window margins: **20pt** left/right/bottom, **14pt** top (from titlebar/toolbar)
- Label-to-control spacing: **6pt**
- Separator spacing: **12pt** above and below
- Bottom buttons: **12pt** top, **20pt** other sides
- Help button: left-aligned; OK/Cancel: right-aligned, OK to the right of Cancel

### Toolbar
- Most-used items go **leftmost**; global items (Search, Share, Inspector toggle) go **rightmost**
- Sidebar toggle must stay **anchored** — it cannot move to overflow
- All toolbar items should also exist as **menu commands**
- Default style for most apps: **Unified** (toolbar + titlebar combined)

### Sidebar
- Minimum width: **225–275pt**; Maximum width: **350–400pt**
- **Do not** place additional toolbar items in the sidebar column
- Maximum **two levels** of hierarchy — use a secondary source list for deeper navigation
- macOS Tahoe: icons default to **black (light) / white (dark)** — no accent color tinting

## How to Use This Skill

1. Identify which area the user's question covers (layout, toolbar, sidebar, or a combination).
2. Read the corresponding reference file(s).
3. Answer with specific measurements, rules, and SwiftUI/AppKit API references where applicable.
4. When reviewing existing designs, check against the rules and flag violations with actionable fixes.
5. When generating code, apply the correct spacing constants and follow the structural patterns described.

## Official Resources

- Mario Guzman's guidelines: https://marioaguzman.github.io/design/
- Apple HIG – Designing for macOS: https://developer.apple.com/design/human-interface-guidelines/designing-for-macos
- Apple HIG – Toolbars: https://developer.apple.com/design/human-interface-guidelines/toolbars
- Apple HIG – Sidebars: https://developer.apple.com/design/human-interface-guidelines/sidebars
