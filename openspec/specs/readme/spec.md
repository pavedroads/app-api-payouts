# readme Specification

## Purpose

What somebody sees first who opens this repository, and what keeps it true when the app changes.

## Requirements

### Requirement: The README opens with a drawing of the app

Above its first heading the README SHALL show a drawing of the app: each component, what it keeps, who calls it, and whom it calls. Whoever changes this in `app.yaml` SHALL change the drawing and its picture in the same pull request.

#### Scenario: The whole app is in the drawing

- **WHEN** somebody adds a component, a resource or a neighbour to `app.yaml`, and leaves the drawing as it was
- **THEN** the test fails, and names what is missing

### Requirement: A drawing shows why nobody is paid twice

Below "Why nobody is paid twice" the README SHALL show the way of one run, with every end that a try at the bank can have, and what the next run does then.

#### Scenario: Ravi reads why the same file went twice

- **WHEN** Ravi sees in the lines that the bank got one file twice, and opens the README
- **THEN** the drawing stands below "Why nobody is paid twice", and its steps have the numbers of the list above
