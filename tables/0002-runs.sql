-- What each run of the job found, so that the desk can say why something did not go out.

create table runs (
  run        integer generated always as identity primary key,
  day        date not null,
  started_at timestamptz not null default now(),
  ended_at   timestamptz,                     -- empty: it still goes on, or somebody switched it off
  too_small  integer,                         -- how many businesses are owed less than a pound
  trouble    text                             -- one sentence for a person, when not everything went well
);
create index runs_of_a_day on runs (day);
