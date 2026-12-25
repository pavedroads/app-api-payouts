-- Each file that we make for the bank, and who is paid in it.

create table files (
  number      integer primary key,            -- 1, 2, 3. Two runs at the same moment can't both make the next one
  name        text not null unique,           -- 2026-12-28.json, or 2026-12-28-2.json for a second file on that day
  day         date not null,                  -- the workday on which these payouts are due
  text        text not null,                  -- what the bank reads, letter for letter. It never changes
  made_at     timestamptz not null default now(),
  tries       integer not null default 0,     -- how often we sent it to the bank. Written down before the bank hears of it
  taken_at    timestamptz,                    -- the bank said that it has the file
  refused_at  timestamptz,                    -- the bank said no, so nobody in the file was paid
  refused_why text
);

create table payouts (
  payout    text primary key,                 -- out_ and 16 letters or digits
  file      integer not null references files (number),
  day       date not null,
  business  text not null,
  amount    bigint not null check (amount > 0),        -- in pence
  currency  text not null,
  refused   boolean not null default false,
  booked_at timestamptz                       -- the ledger has written it down
);

-- Because of this line nobody is paid twice on one day, whatever the program does.
create unique index paid_once_a_day on payouts (day, business) where not refused;
create index payouts_of_a_file on payouts (file);
create index payouts_of_a_business on payouts (business);
