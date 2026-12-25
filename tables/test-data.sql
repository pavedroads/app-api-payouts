-- For your laptop only: two days before Christmas, with a file that the bank refused. Every business is invented.
insert into files (number, name, day, text, made_at, tries, taken_at, refused_at, refused_why) values
  (1, '2026-12-23.json', '2026-12-23', '{"day":"2026-12-23","payouts":[{"business-name":"biz_cornercafe000001","account":"biz_cornercafe000001","amount":11835}]}',
    '2026-12-23T02:30:03Z', 1, null, '2026-12-23T02:30:04Z', 'We do not know the account biz_cornercafe000001 yet.'),
  (2, '2026-12-23-2.json', '2026-12-23', '{"day":"2026-12-23","payouts":[{"business-name":"biz_cornercafe000001","account":"biz_cornercafe000001","amount":11835}]}',
    '2026-12-23T07:12:40Z', 1, '2026-12-23T07:12:41Z', null, null),
  (3, '2026-12-24.json', '2026-12-24', '{"day":"2026-12-24","payouts":[{"business-name":"biz_cornercafe000001","account":"biz_cornercafe000001","amount":4120},{"business-name":"biz_flowershop000002","account":"biz_flowershop000002","amount":86250}]}',
    '2026-12-24T02:30:02Z', 1, '2026-12-24T02:30:03Z', null, null);

insert into payouts (payout, file, day, business, amount, currency, refused, booked_at) values
  ('out_00000000laptop00', 1, '2026-12-23', 'biz_cornercafe000001', 11835, 'GBP', true, null),
  ('out_000000000laptop0', 2, '2026-12-23', 'biz_cornercafe000001', 11835, 'GBP', false, '2026-12-23T07:12:41Z'),
  ('out_000000000laptop1', 3, '2026-12-24', 'biz_cornercafe000001', 4120, 'GBP', false, '2026-12-24T02:30:03Z'),
  ('out_000000000laptop2', 3, '2026-12-24', 'biz_flowershop000002', 86250, 'GBP', false, '2026-12-24T02:30:03Z');

insert into runs (day, started_at, ended_at, too_small, trouble) values
  ('2026-12-23', '2026-12-23T02:30:01Z', '2026-12-23T02:30:04Z', 0, 'The bank refused 2026-12-23.json. Nobody in it was paid. It said: "We do not know the account biz_cornercafe000001 yet."'),
  ('2026-12-23', '2026-12-23T07:12:38Z', '2026-12-23T07:12:42Z', 0, null),
  ('2026-12-24', '2026-12-24T02:30:01Z', '2026-12-24T02:30:04Z', 1, null);
