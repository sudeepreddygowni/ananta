-- Four more kinds of paid work: reading a document, translating a line, describing yourself aloud, and planning an interview.
-- It only widens a check. No row changes, and the release before this one keeps working.
alter table ananta_usage drop constraint ananta_usage_service_check;
alter table ananta_usage add constraint ananta_usage_service_check
  check (service in ('stt', 'chat', 'tts', 'feedback', 'assist', 'document', 'translate', 'describe', 'plan'));
