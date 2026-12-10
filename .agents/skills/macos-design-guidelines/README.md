# macOS Design Guidelines — Claude Code Skill

A Claude Code skill for building native-feeling macOS applications, covering layout, toolbar, and sidebar design principles.

## Credits

The guidelines in this skill are based on **Mario Guzman's macOS Design Guidelines**:

> **Mario A. Guzman** — https://marioaguzman.github.io/design/
>
> © 2019–2026 Mario A. Guzman

Mario's work provides clear, precise, measurement-level guidance for macOS app design that goes well beyond what Apple's official documentation covers. If you find it useful, consider [buying him a coffee](https://marioaguzman.github.io/design/).

Additional reference: [Apple Human Interface Guidelines — Designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos)

---

## What This Skill Does

When installed, this skill activates whenever you ask Claude about macOS app design — window layout, toolbar organization, sidebar structure, control spacing, HIG compliance, or native UI patterns (SwiftUI/AppKit).

It provides:
- Exact spacing values and margin rules
- Toolbar item ordering and overflow handling
- Sidebar width constraints and hierarchy limits
- SwiftUI and AppKit API references
- Design checklists for layout, toolbar, and sidebar

## Skill Structure

```
macos-design-guidelines-skill/
├── SKILL.md                          # Skill definition and entry point
├── README.md                         # This file
├── references/
│   ├── layout-guidelines.md          # Window layout, spacing, margins, controls
│   ├── toolbar-guidelines.md         # Toolbar design, item order, styles, overflow
│   └── sidebar-guidelines.md         # Sidebar design, widths, hierarchy, bottom bar
└── evals/
    └── evals.json                    # Test cases for skill validation
```

## Topics Covered

### Layout
- Settings window margins and spacing
- Tabbed window layout
- Small and mini control sizing
- Grouping methods (white space, separators, group boxes)
- Bottom bars (large 32pt and small 22pt)
- Bottom buttons (OK / Cancel / Help)
- Dependent controls

### Toolbar
- Mental model-based item ordering
- Global vs. contextual items
- Sidebar/Inspector toggle anchoring
- Built-in identifiers (`.toggleSidebar`, `NSSearchToolbarItem`, etc.)
- Toolbar styles (Unified, Expanded, Preference, Compact)
- Overflow and visibility priority
- Centered items
- Accessory bars

### Sidebar
- Source list design intent
- Width constraints (min/max)
- Toolbar area restrictions
- Bottom bar actions and APIs
- Contextual menus
- Hierarchy limits (2 levels max)
- macOS Tahoe icon tinting changes
- Expansion tooltips and text size support
