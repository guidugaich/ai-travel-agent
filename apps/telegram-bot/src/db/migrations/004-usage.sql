-- Tokens per user per UTC day, for the daily cap. Only the current day is kept.
create table token_usage (
  user_id uuid not null references users (id) on delete cascade,
  day date not null,
  tokens integer not null check (tokens >= 0),
  primary key (user_id, day)
);
