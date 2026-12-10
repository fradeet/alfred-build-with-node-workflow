# macOS Layout Guidelines

> Source: Mario Guzman – https://marioaguzman.github.io/design/layoutguidelines
> Supplemented by: Apple Human Interface Guidelines

---

## Core Principles

**Center Equalization**: Visual weight is balanced on the left and right side of the content area. This is NOT center-justification — it means the overall composition feels balanced, not that everything is centered.

**Consistency matters**: Users will overlook minor variations but will notice inconsistencies. Inconsistency signals poor design or implementation quality. Be uniform within your app.

---

## Regular-Sized Controls

### Simple Settings Window

| Element | Value |
|---------|-------|
| Margins (left, right, bottom) | 20pt |
| Distance from titlebar / toolbar | 14pt |
| Section label alignment | Right-aligned |
| Control alignment | Left-aligned |
| Label-to-control spacing | 6pt |
| Stacked control spacing (minimum) | 6pt |
| Separator spacing (above + below) | 12pt each (on top of base 6pt) |
| Additional control separation | +8pt |
| Bottom button top margin | 12pt |
| Bottom button other margins | 20pt |

### Tabbed Window

| Element | Value |
|---------|-------|
| Tab view alignment | Always center-aligned |
| Top spacing from titlebar | 12pt |
| Margins (all sides) | 20pt |
| Group box internal margins | 16pt minimum |
| Tab view content margins | 16pt minimum |

**Additional rules:**
- Use **first baseline alignment** for rows mixing different control types
- Maintain **consistent widths** across similar controls in different sections

---

## Small Controls Layout

| Element | Value |
|---------|-------|
| Section-to-section spacing | 12pt |
| Section title to first control | 8pt |
| Slider label spacing | 4pt |
| Control-to-control (checkboxes, radio buttons) | 6pt |
| Margins left/right/bottom | 20pt |
| Margin top | 14pt |

**Alternative:** Group box with 10pt margins can work better for dense layouts.

---

## Mini Controls Layout

| Element | Value |
|---------|-------|
| Section-to-section spacing | 12pt |
| Section title to first control | 8pt |
| Control-to-control (checkboxes, radio buttons) | 4pt |
| Margins left/top/right | 10pt |
| Margin bottom | 14pt |

Exceptions to these values are permitted when visual balance requires it (e.g., when mixing mini controls with larger ones).

---

## Grouping Methods

Three approaches, in order of visual weight:

### 1. White Space (lightest)
Best for small groups of related controls. Use **12–24pt minimum** spacing between groups. Effective when you have few groups and generous space.

### 2. Separators (medium)
Preferred when space is limited. Use **equal 12pt spacing** above and below the separator line for regular-sized controls. Keeps the layout compact while still distinguishing groups.

### 3. Group Boxes (strongest)
Provides the strongest visual separation. Requires **16pt internal margins**. Must maintain center equalization across boxes — if you use group boxes on one side, match them on the other.

---

## Optional Settings Descriptions

Sometimes controls need a short explanatory label. Rules:

- Use **small-sized multi-line labels** placed below the control
- Apply **secondary text color** for visual hierarchy (muted, not primary)
- **Left-align** with the control's label (use **14pt+ indent** for checkboxes and radio buttons, to align with their text rather than their button)
- Vertical spacing: **4pt** between the description and its control

---

## Bottom Buttons (Cancel / OK / Help)

| Element | Rule |
|---------|------|
| Help button | Left-aligned |
| Cancel button | Right side, left of OK |
| OK button | Rightmost; same width as Cancel or wider |
| OK keyboard trigger | Return key |
| Top margin | 12pt |
| Left/right/bottom margins | 20pt |

---

## Bottom Bars

Bottom bars are fixed strips at the bottom of a window containing controls that affect window contents or organization. They are **not customizable** by the user.

### Large Bottom Bar (32pt tall)

| Element | Value |
|---------|-------|
| Button width | 31pt minimum |
| Button height | 18pt |
| Button spacing | 1pt between buttons |
| Edge spacing | 8pt from window sides |
| Label size | Small control size |
| Label color | Secondary label color |
| Vertical alignment | All controls centered |

### Small Bottom Bar (22pt tall)

| Element | Value |
|---------|-------|
| Button width | 25pt minimum |
| Button height | 14pt |
| Button spacing | 1pt between buttons |
| Edge spacing | 6pt from window sides |
| Label size | Mini control size |
| Label color | Secondary label color |

**Tip:** Consider "fill" symbol variants for space savings in small bottom bars (e.g., `folder.fill` instead of `folder`).

---

## Dependent Controls

Controls that only make sense when a parent control is enabled/selected (e.g., a text field that activates when a checkbox is checked):

- Place **below** the controlling element
- **Left-indent** to align with the label text of the parent control, not its left edge
