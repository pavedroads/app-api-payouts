# api Specification

## Purpose

What payouts tells other apps. Today only merchant-app may ask, and it shows the answer to the business that is signed in there.

## Requirements

### Requirement: It says what was paid to a business

`GET /payouts?business=…` SHALL give every payout to this business that the bank has, the newest first: its number, its day, the moment up to which the money counts, the amount in pence, the currency and the state `sent`.

#### Scenario: Corner Café looks at its payouts

- **GIVEN** Corner Café was paid on Monday and on Tuesday
- **WHEN** merchant-app asks for its payouts
- **THEN** it gets both, Tuesday first, and nothing of the flower shop

### Requirement: It says what a business still gets

Beside the payouts SHALL stand `owed`: what we owe this business now, in pence, after our fee and without what it was paid already. The ledger says it. `owed` SHALL be missing while the ledger does not say it, and while the bank has a payout of which we don't know yet whether the ledger counts it. The payouts come all the same, and no sum is better than a wrong one.

#### Scenario: Corner Café earned £3.40 after its payout

- **WHEN** merchant-app asks for the payouts of Corner Café
- **THEN** it reads that we owe Corner Café 340 pence

#### Scenario: The ledger does not say what we owe

- **WHEN** the ledger is away, or its answer holds no sum that we can read
- **THEN** merchant-app gets the payouts without `owed`

#### Scenario: The ledger may not know a payout yet

- **GIVEN** the bank has taken a file, and the job was stopped before it could write down that the ledger knows it too
- **WHEN** merchant-app asks for the payouts of a business in it
- **THEN** the payout stands in the list, and `owed` is missing until the next run

### Requirement: It never says too much

A payout SHALL only show when the bank has the file. Money that still waits is on its way, and nobody should read that it came.

#### Scenario: A payout that the bank does not have yet

- **GIVEN** the bank did not answer, so the file of a bakery waits
- **WHEN** merchant-app asks for the payouts of the bakery
- **THEN** the list is empty

### Requirement: A question without a business gets a sentence back

A question SHALL name one business. When it does not, the answer says how to ask.

#### Scenario: A business that nobody knows

- **WHEN** merchant-app asks for a business that was never paid
- **THEN** the list is empty
- **AND** when it names no business at all, or something that is no number of a business, the answer is 400 with a message and a page

### Requirement: Only merchant-app may read

Every other caller SHALL be refused, and the answer says which line in `app.yaml` would let them in.

#### Scenario: Refunds is curious

- **WHEN** refunds asks for the payouts of Corner Café, or somebody without a pass
- **THEN** the answer is 403, and it holds no payout
