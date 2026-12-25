# desk Specification

## Purpose

The page for whoever looks after the payouts in the team Settlement. They see in one look what went out today, what did not, and why.

## Requirements

### Requirement: Today in one look

The first page SHALL say in one sentence how much went out today and to how many businesses. The page also shows the file, every payout, and who is signed in.

#### Scenario: Chloe looks in the morning

- **GIVEN** the job has paid two businesses, and a third has too little for a payout
- **WHEN** Chloe opens the desk
- **THEN** they read the sum, both payouts, that one business waits because it has less than £1, and their own name

#### Scenario: Before the first run of the day

- **WHEN** Chloe opens the desk before the job has run
- **THEN** the page says when the payouts go out, and nothing sounds like a mistake

#### Scenario: Nobody had to be paid

- **WHEN** the job ran and nobody is owed £1 or more
- **THEN** the page says so, and at what time it looked

### Requirement: What did not go out, and why

For everything that did not go out the desk SHALL say what it is, why, and what happens to it now. When a new run would help, it shows how to start one.

#### Scenario: The bank was silent

- **WHEN** the bank did not answer
- **THEN** the page names the file that waits and says that the next run sends the same one again
- **AND** after that run nothing is left behind

#### Scenario: A file of last week still waits

- **WHEN** a file of an earlier day is not at the bank yet
- **THEN** it stands on today's page too, with its day

#### Scenario: The bank said no

- **WHEN** the bank refuses a file and writes why
- **THEN** the page shows the words of the bank, as text and never as a part of the page

#### Scenario: A new file took the place of the refused one

- **GIVEN** the bank refused a file, and the next run paid everybody in a new one
- **WHEN** Chloe opens the desk
- **THEN** they read that everybody was paid, so that nobody pays them once more by hand

#### Scenario: The bank has it, the ledger does not

- **WHEN** the bank has taken the file, and the ledger did not answer
- **THEN** the page says that the money is out, and that the ledger hears of it in the next run

### Requirement: A trouble ends when it is over

The desk SHALL stop speaking of a run that did not finish as soon as another one has done its work. So each day says in the end what became of its payouts.

#### Scenario: The file went out a day later

- **GIVEN** the bank was silent on one day, and took the file on a later one
- **WHEN** Chloe opens the first of the two days
- **THEN** they read that everybody was paid, and on which day the bank took the file

#### Scenario: One of two runs stopped

- **GIVEN** of two runs at the same moment one paid everybody, and the other stopped for that reason
- **WHEN** Chloe opens the desk
- **THEN** it says that everything is done, and does not ask for another run

### Requirement: The file, letter for letter

Chloe SHALL get each file as the bank got it.

#### Scenario: Chloe wants the file

- **WHEN** Chloe presses "Download the file"
- **THEN** they get the same letters that the bank read, under the same name

### Requirement: Earlier days stay

Each day SHALL have a page of its own.

#### Scenario: Chloe looks at another day

- **WHEN** Chloe opens a day of last week from the list
- **THEN** they see that day as it was
- **AND** a day that does not exist gets a page with the way back to today

### Requirement: Only for whoever is signed in

The desk SHALL show nothing to a call that does not say who is signed in.

#### Scenario: Somebody comes another way

- **WHEN** a call comes without the name of a person, or with something that is no name
- **THEN** the page says that nobody is signed in, and shows no business, no sum and no file
