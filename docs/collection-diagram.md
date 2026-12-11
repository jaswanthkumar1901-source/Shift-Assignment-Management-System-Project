# Database Collections and Relationships

## Shift Assignment Management System

| Project detail | Value |
| --- | --- |
| Assignment ID | FSD-09 |
| Technology stack | MERN (MongoDB, Express.js, React, Node.js) |
| Database | MongoDB |
| Database name | `shift_management` |

## Entity Relationship Diagram

![Shift Assignment Management System — Collection Relationship Diagram](./collection-diagram.svg)

> The diagram file, `collection-diagram.svg`, must be in the same `docs/` folder as this Markdown file.

## Database Collections

| Collection | Purpose |
| --- | --- |
| `users` | Stores staff and manager accounts. |
| `shifts` | Stores shift names, start/end times, and the manager who created each shift. |
| `assignments` | Links staff members to shifts and records the manager who made each assignment. |

## Collection Relationships

| Source collection | Target collection | Cardinality | Reference field | Meaning |
| --- | --- | --- | --- | --- |
| `users` | `shifts` | One-to-many | `shifts.createdBy` | A manager can create multiple shifts. |
| `users` | `assignments` | One-to-many | `assignments.staffId` | A staff member can have multiple assignments. |
| `users` | `assignments` | One-to-many | `assignments.assignedBy` | A manager can create multiple assignments. |
| `shifts` | `assignments` | One-to-many | `assignments.shiftId` | A shift can have multiple staff assignments. |
| `users` (STAFF) | `shifts` | Many-to-many (logical) | Via `assignments` | Staff can work multiple shifts; a shift can have multiple staff members. |

## Database Rules and Constraints

- Each user email must be unique.
- Passwords must be securely hashed; never store plaintext passwords.
- Supported user roles are `STAFF` and `MANAGER`.
- Every shift must have an end time later than its start time.
- The same staff member cannot be assigned to the same shift twice.
- A staff member must not have assignments to overlapping shifts.
- References such as `createdBy`, `staffId`, `assignedBy`, and `shiftId` use MongoDB `ObjectId` values.
- Application-level validation must ensure referenced users and shifts exist and have the appropriate roles.
- Records are persisted in MongoDB.

## Diagram Notation

| Abbreviation | Meaning |
| --- | --- |
| PK | Primary key (`_id` in MongoDB) |
| FK | Logical reference to another document |
| UK | Unique key / unique index |
| 1:M | One-to-many |
| M:M | Many-to-many (implemented through the `assignments` collection) |
