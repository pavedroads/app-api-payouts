# payout-file Specification

## Purpose

What happens at half past two on each workday, so that every business gets what we owe it, and gets it once, whatever goes wrong on the way.

## Requirements

### Requirement: Each business gets what we owe it

The job SHALL pay every business the whole sum that the ledger says we owe it. The bank reads one file, the same file lies in `files`, and the ledger gets an entry for each payout.

#### Scenario: Two businesses on a Monday

- **GIVEN** we owe a café £12.30 and a flower shop £980
- **WHEN** the job runs on Monday, 28 December
- **THEN** the bank has `2026-12-28.json` with both of them, and the same file lies in `files`
- **AND** the ledger has an entry for each payout, and says that we owe them nothing

### Requirement: Small sums wait

A payout SHALL start at £1. Below that the money waits until it is enough.

#### Scenario: Ninety-nine pence

- **GIVEN** we owe a café 99 pence and a flower shop £1
- **WHEN** the job runs
- **THEN** only the flower shop is paid
- **AND** the café is paid on the day on which it has £1 too

### Requirement: The day is the day in London

A payout SHALL count for the day in London on which it goes out. The clock starts the job from Monday to Friday, bank holidays included, and somebody may start it by hand on any day.

#### Scenario: Money of the weekend

- **GIVEN** somebody started the job on a Saturday, and it paid a café
- **WHEN** the café earns £5 on Sunday, and the job runs on Monday
- **THEN** the café gets the £5 on Monday, as its own page says

### Requirement: Nobody is paid on a guess

The job SHALL pay nobody when it can't read every balance that the ledger sends.

#### Scenario: The ledger says something strange

- **WHEN** a balance has half a penny, another currency, or the same business twice, or when the list is missing
- **THEN** the bank gets nothing, and the run ends badly

### Requirement: Once a day

The job SHALL pay a business at most once for one day, however often it runs.

#### Scenario: It runs twice on one day

- **WHEN** the job runs a second time on the same day, and we owe nobody more than before
- **THEN** nobody is paid again, and what was written down stays as it was

#### Scenario: More money on the same day

- **GIVEN** a café was paid this morning, and has earned £5 since
- **WHEN** the job runs again on that day
- **THEN** the café is not paid
- **AND** it gets the £5 on the next workday

#### Scenario: A business comes too late for the first file

- **GIVEN** today's file is at the bank, and a bakery was not in it
- **WHEN** we owe the bakery money and the job runs again
- **THEN** only the bakery is paid, in a second file with the name `2026-12-28-2.json`

#### Scenario: Two runs at the same moment

- **GIVEN** a slow run has just asked what we owe, and a quick one pays everybody before the answer comes
- **WHEN** the slow run goes on, for the same day or for the next one
- **THEN** it finds nobody left to pay, or it stops
- **AND** every business has its money once

### Requirement: A stop at any moment costs nobody anything

Wherever a run ends, the next one SHALL go on from there. Nobody is paid twice, and nobody is forgotten.

#### Scenario: It is switched off after the bank has taken the file

- **GIVEN** the bank has taken the file, and the job is switched off before it could write that down
- **WHEN** the job runs again
- **THEN** the bank has the file once, and the ledger knows every payout in it

#### Scenario: The next day comes before the ledger knows

- **GIVEN** the bank has paid a café, but the ledger did not answer, so it still says that we owe the money
- **WHEN** the job runs on the next day
- **THEN** it tells the ledger first, and the café is not paid again

#### Scenario: The answer of the bank gets lost

- **WHEN** the bank takes the file and its answer never comes
- **THEN** the job sends the same file with the same key again, and the bank has it once

### Requirement: A file goes out until the bank has it

A file that the bank does not have SHALL go out again, letter for letter, before a new one is made.

#### Scenario: The bank does not answer

- **GIVEN** the bank is silent, so the file of a café waits
- **WHEN** the job runs again, and we owe a bakery money too
- **THEN** the file of the café goes out first, and the bakery gets a file of its own

#### Scenario: Our key at the bank has run out

- **WHEN** the bank does not let us in
- **THEN** the file waits as it is, and the desk shows the words of the bank
- **AND** once the key is good again, the same file goes out

#### Scenario: Our store for files is new

- **GIVEN** our store has just started, and has no place for our files yet
- **WHEN** the job runs
- **THEN** it waits until there is one, keeps the file, and only then sends it to the bank

#### Scenario: Our store for files does not answer

- **WHEN** we can't keep the file in `files`
- **THEN** it does not go to the bank either

### Requirement: Only a sure no frees the money

The money of a file SHALL go into a new file only when the bank said no to the first try. In every other case the bank may have it, and nobody is paid until that is clear.

#### Scenario: The bank says no

- **WHEN** the bank refuses a file at the first try
- **THEN** nobody in it was paid, and the desk says what the bank said
- **AND** the next run puts the money into a new file

#### Scenario: A no after an answer that got lost

- **GIVEN** the bank has taken the file, and its answer got lost
- **WHEN** the bank says no to the next try
- **THEN** the job makes no new file, because the bank may have the first one
- **AND** when the bank finds it later, nobody is paid twice

#### Scenario: The bank does not say how many it took

- **WHEN** the bank says yes, but not to as many payouts as stand in the file, or its answer is neither yes nor no
- **THEN** nobody is paid until somebody has asked the bank

#### Scenario: Somebody asked the bank

- **GIVEN** a file is not clear, and somebody has called the bank
- **WHEN** they write what the bank said into the database, as `docs/when-it-fails.md` shows it
- **THEN** the next run goes on: with the same file if the bank has it, and with a new one if it never came
- **AND** every business has its money once

### Requirement: Without a bank nothing goes out

The job SHALL end well where there is no way to the bank, as in development. It says so, and nobody counts as paid.

#### Scenario: There is no way to the bank

- **WHEN** the job runs twice in development
- **THEN** both runs end well, one file waits, and the ledger still says that we owe the money

### Requirement: The ledger hears what lies at the bank

At the end of each run the job SHALL ask the bank how much lies there, and tell the ledger, with the moment at which the bank said it, so that somebody can compare the two.

#### Scenario: The figure of the day

- **WHEN** the job runs, also on a day on which nobody has to be paid
- **THEN** the ledger has the figure of the bank for that day, and when the bank said it

#### Scenario: The bank names no moment

- **WHEN** the bank gives its figure without a moment that we can read
- **THEN** the ledger gets the figure without one, and the run ends well
