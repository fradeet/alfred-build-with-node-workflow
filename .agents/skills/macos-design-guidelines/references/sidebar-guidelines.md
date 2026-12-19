# macOS Sidebar Guidelines

> Source: Mario Guzman – https://marioaguzman.github.io/design/sidebarguidelines
> Supplemented by: Apple Human Interface Guidelines

---

## What Is a Sidebar (Source List)?

A sidebar is an area of a window, usually separated by a movable splitter, that provides users with a way to **navigate or select objects** in the app. Selecting a sidebar item displays related content in the main detail area.

Sidebars are most appropriate for **"shoebox" applications** (apps that manage a collection of items, like Mail, Music, or Notes) rather than document-based apps.

---

## Design Intent

Implement sidebars to present **file-system abstractions**. Users interact with app-defined containers (Libraries, Playlists, Mailboxes, Projects) instead of managing raw files on disk. This is a core macOS UX pattern: hide filesystem complexity behind meaningful organizational metaphors.

**Example — Music app:** Users see Libraries and Playlists, not `/Users/me/Music/iTunes/iTunes Media/`. The app manages the underlying file structure invisibly.

---

## macOS Tahoe Icon Tinting

In **macOS Tahoe**, the default tint for sidebar icons changed:

- **Light mode**: icons default to **black**
- **Dark mode**: icons default to **white**

This change was made because the new translucent "glass" sidebar visually floats over the main content area. Accent-colored icons would clash with the dynamic background. Follow this convention for all new apps targeting macOS Tahoe and later.

---

## Width Constraints

| Constraint | Value |
|-----------|-------|
| Minimum width | 225–275pt |
| Maximum width | 350–400pt |

Some apps omit a maximum width constraint, but this usually signals that the layout needs reconsideration. If content looks fine at any sidebar width, the sidebar may be too dominant. Set a maximum.

---

## Toolbar Area Rules

Since sidebars now span the **full window height** and users can resize them, the toolbar area above the sidebar column is dynamic. This creates a critical constraint:

> **Do NOT place additional toolbar items in the sidebar column.**

If you add toolbar items above the sidebar, they may overflow as the user expands the sidebar, hiding them in the overflow menu. Users accessing important navigation or content-addition features from a hidden overflow menu is a significant usability problem.

Place sidebar-related actions in the **sidebar's bottom bar** instead (see below).

---

## Bottom Bar

A strip along the bottom edge of the sidebar for controls and status related to the sidebar content. This is the correct place for sidebar-specific actions that would be problematic in the toolbar.

### Suggested bottom bar actions:
- Add item (e.g., "New Mailbox", "New Playlist")
- Remove item
- Edit item
- Get Info on item
- Refresh main content
- Sync / sync status indicator

### APIs

**AppKit:**
```swift
// NSSplitViewItem
splitViewItem.addBottomAlignedAccessoryViewController(accessoryVC)
// or
NSSplitViewItemAccessoryViewController
```

**SwiftUI:**
```swift
// With TabView
TabView { ... }
    .tabViewSidebarBottomBar { /* bottom bar content */ }

// With List or ScrollView
List { ... }
    .safeAreaBar(edge: .bottom, alignment: .center, spacing: 8) {
        /* bottom bar content */
    }
```

---

## Contextual Menus (Right-Click)

Right-click menus extend sidebar functionality for actions that don't warrant a permanent button. Rules:

- For **important or commonly-used actions**: include them in **both** the bottom bar (as a button) and the contextual menu (as a menu item)
- For **secondary actions**: contextual menu only is acceptable
- Contextual menus should not be the only place to access critical functionality — they're discoverable only by users who already know to look

---

## Search Bar

If the sidebar may contain many items, add a **search bar at the top** to filter the list. Consider this proactively — it's easier to add early than to retrofit later.

Apple's Developer documentation provides "Adding a search interface to your app" with sample code.

---

## Hierarchy

| Rule | Guidance |
|------|---------|
| Maximum nesting depth | **2 levels** |
| Deeper hierarchies | Use a **secondary source list** between sidebar and detail view (like Notes: Folders list → Notes list → Note content) |
| Very deep hierarchies | Use a **browser view** instead of multiple source lists |

Headers/titles within the sidebar are optional. Common uses:
- Distinguishing content subsets (e.g., "Smart Mailboxes" vs. "Mailboxes")
- User-defined folder groups (e.g., "Favorites", "Folders")

Headers are not standard for all sidebars — use them only when the sidebar has meaningfully distinct sections.

---

## Additional Behaviors to Support

These are expected by macOS users and improve the native feel of your app:

| Behavior | Implementation |
|---------|---------------|
| **Sidebar customization** | Let users show/hide sidebar items to prioritize relevant content |
| **Show/Hide Sidebar** menu item | Add to the **View menu** |
| **System text size support** | Handle Small/Medium/Large text sizes in sidebar labels |
| **Expansion tooltips** | Enable `allowsExpansionToolTips` on AppKit `NSTextField`s; for SwiftUI, wrap `NSTextField` in `NSViewRepresentable` |

**Expansion tooltips** automatically show the full label text when the sidebar is too narrow to display it completely. This prevents truncated labels from becoming a usability problem.

---

## Design Checklist

- [ ] Sidebar represents file-system abstractions, not raw files
- [ ] Minimum width: 225–275pt; Maximum width: 350–400pt
- [ ] No toolbar items placed in the sidebar column
- [ ] Sidebar-specific actions are in the bottom bar, not the toolbar
- [ ] Maximum 2 levels of hierarchy; secondary source list or browser view for deeper nesting
- [ ] Right-click contextual menu provides access to important and secondary actions
- [ ] Search bar added if the list may grow large
- [ ] Show/Hide Sidebar menu item in View menu
- [ ] System text size adjustments supported
- [ ] Expansion tooltips enabled on text fields
- [ ] macOS Tahoe: icons use black/white tinting, not accent color
