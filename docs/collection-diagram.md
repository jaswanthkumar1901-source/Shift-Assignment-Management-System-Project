# Collections and Relations (ER Diagram)

## Shift Assignment Management System

- Assignment ID: FSD-09
- Technology Stack: MERN
- Database: MongoDB
- Database Name: shift_management

## Collections

| Collection | Purpose |
|---|---|
| users | Staff and manager accounts |
| shifts | Shift schedules and timings |
| assignments | Staff-to-shift allocation records |

## Entity Relationship Diagram

![Collections and Relations](collections-diagram.svg)

## Collection Relationships

| Parent | Child | Type | Reference |
|---|---|---|---|
| users | shifts | 1:M | createdBy |
| users | assignments | 1:M | staffId |
| users | assignments | 1:M | assignedBy |
| shifts | assignments | 1:M | shiftId |
| users | shifts | M:M | Through assignments |

## Diagram Notation

- PK: Primary identifier
- FK: Logical document reference
- UK: Unique index
- 1:M: One-to-many relationship
- M:M: Many-to-many relationship
- Dashed line: Document reference

## Database Design Notes

- MongoDB stores records using BSON documents.
- ObjectId references connect related collections.
- Passwords must be hashed using bcrypt.
- Email addresses must be unique.
- Shift end time must be greater than start time.
- Duplicate staff and shift assignments are prohibited.
- Overlapping shifts for the same staff are prohibited.
- MongoDB does not automatically enforce foreign keys.
- Backend validation and transactions enforce integrity.
