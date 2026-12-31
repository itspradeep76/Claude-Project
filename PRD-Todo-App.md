# Product Requirements Document: Simple To-Do App

## 1. Document Overview

| Item    | Detail                       |
|---------|------------------------------|
| Title   | Simple To-Do App: PRD        |
| Version | 1.0                          |
| Date    | 2026-12-19                   |
| Status  | Draft                        |
| Owner   | Product Management           |

---

## 2. Problem Statement

People who manage their own tasks need one dependable place to write down what they have to do, see what is due soon, and track what is finished. Many to-do tools are crowded with features this user doesn't need. Many also let users delete tasks for good, so their history is lost when they want to look back at what they did.

This product is a simple, focused to-do list. Every task has a clear title, a description and a due date. Tasks can be marked complete, and they can be archived to clear the list but never deleted, so the user's full history is always kept.

---

## 3. Goals and Non-Goals

### Goals
- G-1: Let the user add to-dos quickly, each with a title, description and due date.
- G-2: Make it easy to see what is outstanding, what is due soon and what is overdue.
- G-3: Let the user mark to-dos complete, and undo that if needed.
- G-4: Let the user archive to-dos to clear the main list while keeping every to-do permanently.
- G-5: Keep the experience simple enough to learn in under a minute.

### Non-Goals
- NG-1: Permanently deleting a to-do, in any form.
- NG-2: Collaboration, sharing or assigning to-dos to other people.
- NG-3: Reminders, notifications or recurring to-dos.
- NG-4: Projects, tags, categories, priorities or sub-tasks.
- NG-5: Calendar or third-party integrations.

---

## 4. Target User / Persona

**Persona: "Organised Individual"**
- One person managing their own personal or work tasks.
- Has a moderate number of to-dos (roughly 5–100 active at a time).
- Values clarity and speed over advanced features.
- Wants a record of what they have done and is uneasy about losing anything permanently.
- Checks the list several times a day, mainly to see what is due next.

---

## 5. Assumptions

| #    | Assumption |
|------|------------|
| A-1  | The app has a single user. There are no shared lists and no multi-user scenarios. |
| A-2  | "Due Date" means a calendar date only (day, month, year), with no time of day. |
| A-3  | A due date in the past may be entered (for example, to log a task that is already late). The to-do then shows as overdue straight away. |
| A-4  | A to-do is **overdue** when it is not complete, not archived, and its due date is before today's date. A to-do due today is "Due Today", not overdue. |
| A-5  | Title and Description are both required and cannot be blank or whitespace only. |
| A-6  | Title is limited to 120 characters and Description to 2,000 characters. |
| A-7  | Completion status and archive status are separate. An archived to-do keeps its completion status (complete or not complete). |
| A-8  | Archived to-dos are read-only. To change one, the user must first restore it. |
| A-9  | Restoring an archived to-do returns it to the main list with the completion status it had before it was archived. |
| A-10 | Active and completed (non-archived) to-dos can be edited. |
| A-11 | Archiving and restoring are reversible, single-step actions and do not need a confirmation prompt. |
| A-12 | The main list is sorted by due date, earliest first, by default. |
| A-13 | The app records, for each to-do, when it was created, completed (if applicable) and archived (if applicable). The user can see these dates. |

---

## 6. To-Do Item Definition

| Field          | Description                                         | Required? | Rules |
|----------------|-----------------------------------------------------|-----------|-------|
| Title          | Short name of the task                              | Yes       | 1–120 characters; cannot be blank or whitespace only. |
| Description    | Details about what needs to be done                 | Yes       | 1–2,000 characters; cannot be blank or whitespace only. Line breaks allowed. |
| Due Date       | The date by which the task should be done           | Yes       | Must be a valid calendar date. Past, present and future dates are allowed. |
| Completion     | Whether the task is done                            | System    | "Not complete" or "Complete". New to-dos start as "Not complete". |
| Archived       | Whether the task has been moved out of the main list | System    | "No" or "Yes". New to-dos start as "No". |
| Created On     | The date the to-do was created                      | System    | Set automatically; cannot be edited. |
| Completed On   | The date the to-do was last marked complete         | System    | Set when marked complete; cleared when marked not complete. |
| Archived On    | The date the to-do was last archived                | System    | Set when archived; cleared when restored. |

---

## 7. To-Do Lifecycle

### States
| State         | Meaning | Where it appears |
|---------------|---------|------------------|
| **Active**    | Not complete and not archived | Main list |
| **Completed** | Complete and not archived | Main list (shown as completed) |
| **Archived**  | Archived (keeps its earlier completion status) | Archive view only |

### Allowed Transitions
| From      | To        | Action             | Allowed? |
|-----------|-----------|--------------------|----------|
| (new)     | Active    | Create to-do       | Yes |
| Active    | Completed | Mark complete      | Yes |
| Completed | Active    | Mark not complete  | Yes |
| Active    | Archived  | Archive            | Yes |
| Completed | Archived  | Archive            | Yes |
| Archived  | Active    | Restore (was not complete when archived) | Yes |
| Archived  | Completed | Restore (was complete when archived)     | Yes |
| Archived  | Completed / Active | Change completion while archived | **No**: restore first |
| Any       | Deleted   | Delete             | **No, never** |

### State Diagram

```mermaid
stateDiagram-v2
    [*] --> Active : Create
    Active --> Completed : Mark complete
    Completed --> Active : Mark not complete
    Active --> Archived : Archive
    Completed --> Archived : Archive
    Archived --> Active : Restore (was not complete)
    Archived --> Completed : Restore (was complete)
```

> Note: there is no end state. A to-do, once created, exists permanently.

---

## 8. User Stories

| ID    | User Story |
|-------|------------|
| US-1  | As a user, I want to create a to-do with a title, description and due date, so that I capture everything I need to know about the task. |
| US-2  | As a user, I want to see all my non-archived to-dos in one list, so that I know what I need to work on. |
| US-3  | As a user, I want my to-dos sorted by due date, so that I can focus on what is due soonest. |
| US-4  | As a user, I want overdue and due-today to-dos to stand out, so that I don't miss deadlines. |
| US-5  | As a user, I want to mark a to-do as complete, so that I can track my progress. |
| US-6  | As a user, I want to mark a completed to-do as not complete, so that I can fix a mistake or reopen a task. |
| US-7  | As a user, I want to edit a to-do's title, description or due date, so that I can keep it accurate as things change. |
| US-8  | As a user, I want to archive a to-do, so that I can clear it from my main list without losing it. |
| US-9  | As a user, I want to view all my archived to-dos, so that I can look back at past tasks. |
| US-10 | As a user, I want to restore an archived to-do, so that I can bring it back to my main list if I need it again. |
| US-11 | As a user, I want to be sure no to-do can ever be permanently deleted, so that I never lose my history by accident. |
| US-12 | As a user, I want to filter my main list by Active or Completed, so that I can concentrate on one group at a time. |
| US-13 | As a user, I want to see clear messages when a list is empty, so that I know the app is working and what to do next. |

---

## 9. Functional Requirements

| ID     | Requirement | User Stories |
|--------|-------------|--------------|
| FR-1   | The user can create a new to-do by entering a Title, Description and Due Date. | US-1 |
| FR-2   | The app does not save a to-do unless all three required fields are valid (see Section 6), and it shows a clear message next to each invalid field. | US-1 |
| FR-3   | A newly created to-do starts as Active (not complete, not archived) and appears in the main list right away. | US-1, US-2 |
| FR-4   | The main list shows all non-archived to-dos (Active and Completed). Each entry shows its Title, Description (shortened if long), Due Date and completion status. | US-2 |
| FR-5   | The main list is sorted by Due Date, earliest first. To-dos with the same due date are sorted by Created On, oldest first. | US-3 |
| FR-6   | Active to-dos whose due date is before today are marked "Overdue". Active to-dos due today are marked "Due Today". Completed and archived to-dos are never marked overdue. | US-4 |
| FR-7   | The user can mark an Active to-do as complete in a single action. Its status changes to Completed and Completed On is set to today. | US-5 |
| FR-8   | Completed to-dos stay in the main list, look different from Active ones (for example, shown as done), and can be told apart at a glance. | US-5 |
| FR-9   | The user can mark a Completed to-do as not complete in a single action. Its status returns to Active and Completed On is cleared. | US-6 |
| FR-10  | The user can edit the Title, Description and Due Date of any non-archived to-do. The same validation rules as FR-2 apply. | US-7 |
| FR-11  | The user can archive any non-archived to-do (Active or Completed) in a single action. It is removed from the main list straight away and Archived On is set to today. | US-8 |
| FR-12  | After archiving, the app shows a short message confirming the action, with an "Undo" option that restores the to-do immediately. | US-8, US-10 |
| FR-13  | The user can open a separate Archive view listing all archived to-dos, sorted by Archived On, most recent first. | US-9 |
| FR-14  | Each archived to-do shows its Title, Description, Due Date, the completion status it had when archived, and its Archived On date. | US-9 |
| FR-15  | Archived to-dos cannot be edited and their completion status cannot be changed. | US-9 |
| FR-16  | The user can restore any archived to-do in a single action. It returns to the main list with the completion status it had before archiving, and Archived On is cleared. | US-10 |
| FR-17  | The app offers no way to permanently delete a to-do, in any view or by any action. | US-11 |
| FR-18  | The main list offers filters for **All** (default), **Active** and **Completed**. The selected filter is clearly indicated. | US-12 |
| FR-19  | The main list shows counts of Active, Completed and Overdue to-dos. | US-2, US-4 |
| FR-20  | When a list or filtered view has no items, the app shows a friendly empty-state message that fits the context (see Section 11). | US-13 |
| FR-21  | The user can open a to-do to see all its details, including the full Description and its Created On, Completed On and Archived On dates where they apply. | US-2, US-9 |

---

## 10. Acceptance Criteria

**FR-1 / FR-3: Create to-do**
- Given I am on the main list, when I enter a valid Title, Description and Due Date and save, then the to-do appears in the main list as Active in the right position by due date.

**FR-2: Validation**
- Given I am creating a to-do, when I leave the Title blank (or enter only spaces) and try to save, then the to-do is not saved and a message says the Title is required.
- Given I am creating a to-do, when I leave the Description blank and try to save, then the to-do is not saved and a message says the Description is required.
- Given I am creating a to-do, when I don't pick a Due Date and try to save, then the to-do is not saved and a message says the Due Date is required.
- Given I am creating a to-do, when I enter a Title longer than 120 characters, then I cannot save and a message states the limit.

**FR-4 / FR-5: Main list and sorting**
- Given I have to-dos due on 3 different dates, when I view the main list, then they appear earliest due date first.
- Given two to-dos share the same due date, when I view the main list, then the one created first appears first.
- Given a to-do is archived, when I view the main list, then it does not appear.

**FR-6: Overdue and due today**
- Given an Active to-do's due date was yesterday, when I view the main list, then it is marked "Overdue".
- Given an Active to-do is due today, when I view the main list, then it is marked "Due Today" and not "Overdue".
- Given a Completed to-do's due date was yesterday, when I view the main list, then it is not marked "Overdue".

**FR-7 / FR-8: Mark complete**
- Given an Active to-do, when I mark it complete, then it shows as Completed, looks different from Active to-dos, and its Completed On date is today.

**FR-9: Mark not complete**
- Given a Completed to-do, when I mark it not complete, then it shows as Active again and its Completed On date is cleared.

**FR-10: Edit**
- Given a non-archived to-do, when I change its Due Date and save, then the new date is shown and the list re-sorts to match.
- Given I am editing a to-do, when I clear the Title and try to save, then the change is not saved and a validation message is shown.

**FR-11 / FR-12: Archive**
- Given an Active or Completed to-do, when I archive it, then it disappears from the main list right away and a confirmation message with "Undo" appears.
- Given I just archived a to-do, when I choose "Undo", then it returns to the main list with the status it had before.

**FR-13 / FR-14 / FR-15: Archive view**
- Given I have archived to-dos, when I open the Archive view, then I see all of them, most recently archived first, each showing its completion status and Archived On date.
- Given I am viewing an archived to-do, when I look for edit or mark-complete options, then none are available.

**FR-16: Restore**
- Given an archived to-do that was Completed when archived, when I restore it, then it appears in the main list as Completed.
- Given an archived to-do that was Active when archived, when I restore it, then it appears in the main list as Active, and as Overdue if its due date has passed.

**FR-17: No deletion**
- Given any to-do in any view, when I look at all the actions available, then there is no option to delete it permanently.

**FR-18: Filters**
- Given I have Active and Completed to-dos, when I select "Active", then only Active to-dos are shown; when I select "Completed", then only Completed to-dos are shown; when I select "All", then both are shown.

**FR-19: Counts**
- Given I have 4 Active to-dos (1 of them overdue) and 2 Completed to-dos, when I view the main list, then the counts show Active: 4, Completed: 2, Overdue: 1.

**FR-20: Empty states**
- Given I have no non-archived to-dos, when I view the main list, then I see a message inviting me to create my first to-do.
- Given I have no archived to-dos, when I open the Archive view, then I see a message saying nothing has been archived yet.

**FR-21: Detail view**
- Given any to-do, when I open it, then I see its full Title, full Description, Due Date, completion status, and the Created On, Completed On and Archived On dates that apply.

---

## 11. User Experience Notes

**Main List view (home)**
- Shows all non-archived to-dos as a list, sorted by due date.
- Each item shows the Title (most prominent), a short preview of the Description, the Due Date, and a status label (Overdue, Due Today or Completed).
- Each item offers quick actions: mark complete / not complete, and archive.
- Filters (All / Active / Completed) and counts (Active, Completed, Overdue) appear near the top.
- A clear "Add To-Do" action is always visible.
- There is a clear way to open the Archive view.

**Add / Edit To-Do form**
- Three fields: Title, Description, Due Date. All are marked as required.
- A date picker is used for Due Date.
- Validation messages appear next to the field they relate to, in plain language.
- Save and Cancel actions. Cancelling discards unsaved changes.

**To-Do Detail view**
- Shows the full content of a to-do and all its dates.
- For non-archived to-dos: edit, mark complete / not complete, and archive actions.
- For archived to-dos: a restore action only.

**Archive view**
- Lists archived to-dos, most recently archived first.
- Each item shows its title, due date, the completion status it was archived with, and the Archived On date.
- Each item offers a single "Restore" action.
- It is clearly labelled as the Archive so it is not mistaken for the main list.

**Empty states**
- Main list, no to-dos: "You have no to-dos yet. Add your first one to get started."
- Active filter, none: "Nothing outstanding. You're all caught up!"
- Completed filter, none: "No completed to-dos yet."
- Archive view, none: "Nothing archived yet. Archived to-dos will appear here."

**Tone**
- Language is short, friendly and plain. Nothing in the app suggests that to-dos can be deleted.

---

## 12. Edge Cases

| #     | Scenario | Expected Behaviour |
|-------|----------|--------------------|
| EC-1  | The user enters a due date in the past when creating a to-do. | The to-do is saved and shows as Overdue straight away. |
| EC-2  | Title or Description contains only spaces. | Treated as blank; validation error shown. |
| EC-3  | Title or Description is longer than the character limit. | User cannot save; message shows the limit. |
| EC-4  | A to-do's due date passes while it is Active. | It becomes Overdue from the next day onwards. |
| EC-5  | An overdue to-do is marked complete. | The Overdue label is removed and it shows as Completed. |
| EC-6  | A completed to-do whose due date has passed is marked not complete. | It returns to Active and shows as Overdue. |
| EC-7  | The user edits an overdue to-do's due date to a future date. | The Overdue label is removed and the list re-sorts. |
| EC-8  | An archived Active to-do whose due date has passed is restored. | It returns as Active and shows as Overdue. |
| EC-9  | The user tries to edit or complete an archived to-do. | Not possible; only Restore is offered. |
| EC-10 | Two to-dos have identical titles. | Allowed; both are kept as separate to-dos. |
| EC-11 | The user archives then immediately chooses Undo. | The to-do returns to its exact previous state and position. |
| EC-12 | The user has a very large number of archived to-dos. | The Archive view stays usable and every archived to-do can be reached. |
| EC-13 | The Description contains line breaks. | Line breaks are kept in the detail view; the list preview shows a shortened single-line version. |
| EC-14 | The user leaves the Add/Edit form without saving. | No changes are saved; the existing to-do is unchanged. |

---

## 13. Success Metrics

| Metric | Target |
|--------|--------|
| Time to create a to-do (from tapping "Add" to saved) | Under 30 seconds on average |
| Share of to-dos created that are eventually marked complete | 60% or more |
| Share of users who use Archive at least once in their first two weeks | 50% or more |
| Share of users who return to the app on 3+ days per week | 40% or more |
| Number of support requests about "lost" or "missing" to-dos | Zero caused by data loss |
| User satisfaction rating for ease of use | 4.0 / 5 or higher |

---

## 14. Out of Scope / Future Considerations

The following are **not** part of this release and may be considered later:
- Reminders and notifications for upcoming or overdue to-dos
- Recurring to-dos
- Due times (as well as due dates)
- Priorities, tags, categories or projects
- Sub-tasks or checklists inside a to-do
- Search across active and archived to-dos
- Sorting options other than due date
- Sharing or collaborating on to-dos
- Calendar integration
- Exporting the to-do history
- Bulk actions (for example, archive all completed to-dos)

> Permanent deletion is excluded on principle, not just postponed.

---

## 15. Open Questions

| #     | Question |
|-------|----------|
| OQ-1  | The original requirement says each to-do should have a "description before the title". Does this mean the Description should be shown above the Title, or simply that every to-do has a Description as well as a Title? This PRD assumes the latter, with the Title shown first. |
| OQ-2  | Should a due date in the past be blocked at creation, or allowed (as assumed in A-3)? |
| OQ-3  | Should archived to-dos be editable, or stay read-only as assumed in A-8? |
| OQ-4  | Are the character limits (120 for Title, 2,000 for Description) acceptable? |
| OQ-5  | Should completed to-dos stay in the main list (as assumed) or move automatically to the end or bottom section of the list? |
| OQ-6  | Should the app suggest archiving to-dos that have been completed for a long time? |
| OQ-7  | Is search across archived to-dos needed in the first release, given that archived items build up over time? |
