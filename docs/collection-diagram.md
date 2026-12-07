# Collections and Relations (ER Diagram)

## Shift Assignment Management System

- Assignment ID: FSD-09
- Technology Stack: MERN
- Database: MongoDB
- Database Name: shift_management

## Entity Relationship Diagram

<p align="center">
  <img src="docs/collections-diagram.svg"
       width="900"
       alt="Shift Assignment Management System ER Diagram">
</p>

## Database Collections

| Collection | Description |
|---|---|
| users | Stores staff and manager accounts |
| shifts | Stores shift schedules and timings |
| assignments | Stores staff-to-shift assignments |

## Collection Relationships

| Parent | Child | Relationship | Reference |
|---|---|---|---|
| users | shifts | One-to-Many | createdBy |
| users | assignments | One-to-Many | staffId |
| users | assignments | One-to-Many | assignedBy |
| shifts | assignments | One-to-Many | shiftId |
| users | shifts | Many-to-Many | Through assignments |

## Database Constraints

- Email addresses must be unique.
- Passwords must be securely hashed.
- User roles must be STAFF or MANAGER.
- Shift end time must be greater than start time.
- Duplicate assignments are prohibited.
- Overlapping shifts for the same staff are prohibited.
- All records must be persisted in MongoDB.
- Relationships use MongoDB ObjectId references.
- Backend validation must enforce referential integrity.

## Diagram Notation

- PK: Primary Key
- FK: Logical Reference
- UK: Unique Key
- 1:M: One-to-Many
- M:M: Many-to-Many
