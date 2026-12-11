# Collections and Relations (ER Diagram)

## Shift Assignment Management System

The Shift Assignment Management System uses **three MongoDB collections** in the `shift_management` database: `users`, `shifts`, and `assignments`. This document explains why each collection exists, its relationships, and the rules enforced by the backend.

| Collection | Purpose |
|---|---|
| `users` | Stores STAFF and MANAGER accounts and authentication information. |
| `shifts` | Stores shift names, start and end times, and the manager who created each shift. |
| `assignments` | Connects staff members to shifts and records who assigned them. |

## Why each collection exists

| Collection | What it does | Used for |
|---|---|---|
| `users` | Identifies users and their roles. | Registration, login, access control, and selecting staff for assignments. |
| `shifts` | Defines the schedule that staff can be assigned to. | Creating, viewing, updating, and deleting shifts. |
| `assignments` | Represents each staff-to-shift allocation. | Viewing schedules, preventing duplicates, and checking time conflicts. |

## Collection diagram

The diagram below is written in Mermaid so it renders directly in GitHub without depending on an external SVG file.

```mermaid
erDiagram
    USERS {
        ObjectId _id PK
        string name
        string email UK
        string password "hashed; never returned"
        string role "STAFF or MANAGER"
        number assignmentVersion "concurrency guard"
    }

    SHIFTS {
        ObjectId _id PK
        string shiftName
        date startTime
        date endTime
        ObjectId createdBy FK "users._id"
        number assignmentVersion "concurrency guard"
    }

    ASSIGNMENTS {
        ObjectId _id PK
        ObjectId staffId FK "users._id"
        ObjectId shiftId FK "shifts._id"
        ObjectId assignedBy FK "users._id"
    }

    USERS ||--o{ SHIFTS : "creates"
    USERS ||--o{ ASSIGNMENTS : "assigned as staff"
    USERS ||--o{ ASSIGNMENTS : "assigns as manager"
    SHIFTS ||--o{ ASSIGNMENTS : "has"
```

**Diagram notation:** `PK` = document primary key (`_id`); `FK` = ObjectId reference to another collection; `UK` = unique index. `||` means one; `o{` means zero or many.

## Relationships explained

| Relationship | Type | Stored reference | Explanation |
|---|---|---|---|
| Manager → Shifts | 1:M | `shifts.createdBy` | One manager can create many shifts; each shift records its creator. |
| Staff → Assignments | 1:M | `assignments.staffId` | One staff member can have many assignments. |
| Manager → Assignments | 1:M | `assignments.assignedBy` | One manager can create many assignments. |
| Shift → Assignments | 1:M | `assignments.shiftId` | One shift can have multiple staff assignments. |
| Staff ↔ Shifts | M:M | Through `assignments` | A staff member can work multiple shifts, and a shift can have multiple staff members. |

## Why `assignments` is a separate collection

A staff member may work several shifts, and a shift may include several staff members. The `assignments` collection acts as the **junction collection** between `users` and `shifts`. It also makes it possible to prevent duplicate staff–shift pairs and to query each staff member's schedule.

## Data integrity and scheduling rules

- User email addresses must be unique, and passwords must be stored as secure hashes.
- Only the `STAFF` and `MANAGER` roles are permitted.
- Shift end time must be strictly later than its start time.
- Only a `MANAGER` can create or change shifts and assignments.
- An assignment must reference an existing `STAFF` user and an existing shift.
- The pair (`staffId`, `shiftId`) must be unique.
- The same staff member must not have overlapping assigned shifts.
- Two shifts overlap when `existingStart < proposedEnd && existingEnd > proposedStart`. Shifts that touch exactly at their boundaries are allowed.
- Shift deletion is rejected when assignments still reference that shift.
- MongoDB ObjectId references are checked by application logic; MongoDB does not enforce SQL-style foreign keys.
- Concurrency-sensitive writes require MongoDB transactions. They cannot be fully verified on a standalone MongoDB instance; run transaction and race-condition tests on a replica set or MongoDB Atlas.

## Example: following a reference

Find an assignment and its related staff member and shift:

```javascript
const assignment = db.assignments.findOne();

if (assignment) {
  const staff = db.users.findOne({ _id: assignment.staffId });
  const shift = db.shifts.findOne({ _id: assignment.shiftId });
  printjson({ assignment, staffName: staff?.name, shiftName: shift?.shiftName });
}
```

The examples describe the intended schema and rules. For the exact current field definitions and indexes, consult `backend/models/user.js`, `backend/models/shift.js`, and `backend/models/assignment.js`.
