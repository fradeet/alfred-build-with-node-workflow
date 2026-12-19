# macOS Toolbar Guidelines

> Source: Mario Guzman – https://marioaguzman.github.io/design/toolbarguidelines
> Supplemented by: Apple Human Interface Guidelines

---

## Purpose & Fundamentals

Toolbars give users **immediate access to the most frequently used commands**. Key rules:

- Every toolbar item **must also exist as a menu command** (menus are the authoritative command surface)
- The reverse is NOT required — not every menu item needs a toolbar counterpart
- Items can be **global** (always active) or **contextual** (enabled/disabled based on the First Responder / current selection)

---

## Designing a Toolbar

### Start With the User's Mental Model

Before placing items, identify the sequential flow of tasks users perform in your app. Organize items into logical groupings and rank by frequency. Items needing highest visibility belong **leftmost**.

**Example — Email app hierarchy:**

| Priority | Actions |
|----------|---------|
| Primary (leftmost) | Refresh, Compose |
| Secondary | Reply, Forward |
| Tertiary | Archive, Delete |
| Additional | Move, Flag |

This ordering matches how a user works through their inbox left-to-right.

---

## Item Placement Rules

### Standard Items
- Higher-frequency / primary actions → **left side**
- Lower-frequency / secondary actions → **right side**

### Global & UI Items (always trailing/rightmost)
These items apply to the entire app rather than content, so anchor them to the right:

- **Search** (`NSSearchToolbarItem`)
- **Share** (`NSSharingServicePickerToolbarItem`)
- **Inspector toggle** (`.toggleInspector`)
- **Sidebar toggle** (`.toggleSidebar`) — when it lives in the toolbar

> "Global Search, Share, and the Inspector toggle items should always be the trailing-most items."

### Sidebar Toolbar Considerations
- The sidebar toggle must remain **anchored** — users already know where it is, and moving it to overflow would make it unfindable
- Limit sidebar-column toolbar items to **two maximum**, accounting for the space constraints of a narrow column

### Inspector Sidebar
- Same principle: anchor the Inspector toggle and Share items to the trailing end
- This prevents them from being displaced during panel expansion

---

## Built-in Identifiers & Classes

Use these platform-provided items whenever possible:

| Identifier / Class | Purpose |
|-------------------|---------|
| `.toggleSidebar` | Sidebar show/hide (automatic setup) |
| `.sidebarTrackingSeparator` | Visual separator that tracks the sidebar divider |
| `.toggleInspector` | Inspector panel show/hide |
| `.inspectorTrackingSeparator` | Visual separator that tracks the inspector divider |
| `NSSharingServicePickerToolbarItem` | Share sheet |
| `NSSearchToolbarItem` | Search field |
| `NSMenuToolbarItem` | Drop-down menu in toolbar |
| `NSToolbarItemGroup` | Group of items (appears as segmented control; collapses to picker) |
| `NSTrackingSeparatorToolbarItem` | Visual separator following a split view controller |
| `.cloudSharing` | iCloud sharing interface |
| `.writingToolsItemIdentifier` | Apple Intelligence Writing Tools |

---

## Titles and Subtitles

Titles and subtitles in the toolbar are **optional**. Rules:

- **Do NOT** display the application name as a title (it's redundant with the menu bar)
- Use titles for **section context** (e.g., current mailbox name)
- Use subtitles for **supplementary information** (e.g., message count in that mailbox)

---

## Overflow & Priority

When the window is too narrow to show all toolbar items:

1. **Lower-priority items hide first** (assigned via `visibilityPriority`)
2. **Remaining items hide right-to-left**

Developers assign priority programmatically — users cannot change this. Plan your priority assignment so critical items never overflow.

---

## Centered Items

Use the `centeredItemIdentifiers` property for items that must always be centered regardless of window width. Reserve this for critical navigation elements only:

- Safari's address/URL bar
- Music's now-playing display
- Video scrubber controls

`NSToolbarItemGroup` creates flexible groups: appear as segmented controls when space allows, collapse into pickers under space constraints.

---

## Multiple Content Columns

When an app shows multiple content columns (not sidebar, not inspector — just multiple panels side by side), toolbar items must follow these rules:

- Items apply **globally** OR **exclusively to the content below that column**
- Mixing column-specific items without clear visual separation is confusing

### With Title
A toolbar title consumes horizontal space, pushing items rightward. Trade-off: adds context but reduces item display area.

### Without Title
Maximizes toolbar space. Better for item-dense toolbars.

### Visual Tracking
Use `NSTrackingSeparatorToolbarItem` to create visual separators that follow split view dividers. The separator moves when the user drags the divider.

---

## Toolbar Styles

| Style | Use case | Behavior |
|-------|----------|---------|
| **Unified** (default) | Most apps | Window controls, title, and toolbar items in one row. Individual item titles hidden by default. |
| **Unified Compact** | Space-constrained variants | Shorter version of Unified. |
| **Expanded** | Document-based apps | Titlebar and window controls separate from toolbar. Individual item titles shown by default. |
| **Preference** | Settings windows | Separate titlebar with toolbar items below. Current selection is highlighted. |

Use **Unified** unless you have a specific reason not to.

---

## Bottom Bars

A bottom bar is a window-frame area below the window body. It contains controls that directly affect window contents or organization. Bottom bars are:

- **Not user-customizable**
- Can contain action buttons and status displays
- Useful for sidebar-specific actions (e.g., "Add Mailbox") that should never enter the overflow menu

### Sidebar-Specific Bottom Bar
Items that belong to the sidebar (like adding a new folder/mailbox) go in the sidebar's own bottom bar, not the main toolbar. This ensures they're never lost to overflow and are visually associated with the sidebar.

### Multi-Column Windows
Built-in bottom bars apply only to the content area — not to sidebars or inspectors.

For spacing and size metrics, see `layout-guidelines.md`.

---

## Accessory Bars

Secondary toolbars placed below the main toolbar, containing items that affect only the **currently selected or displayed content**.

- Should **not** contain global controls
- Typically span the full window width, **excluding** sidebars and inspector sidebars
- Appear and disappear contextually (e.g., formatting bar when a message is open)

**Common use cases:**
- Format controls while composing an email
- Find & Replace bar while editing a document
- Filtering controls while viewing a specific folder

---

## Design Checklist

- [ ] All toolbar items also exist as menu commands
- [ ] Items ordered by frequency: primary left, secondary right
- [ ] Global items (Search, Share, Inspector/Sidebar toggle) are rightmost/trailing
- [ ] Sidebar toggle is anchored and cannot overflow
- [ ] Toolbar style matches app type (Unified for most apps, Expanded for document apps)
- [ ] Centered items used only for critical, always-visible navigation elements
- [ ] Overflow priority assigned so critical items are never hidden
- [ ] Accessory bars contain only contextual (non-global) controls
