-- Журнал ежеминутных запусков сам не чистится и за год-два занял бы всю бесплатную базу. Храним неделю.
select cron.schedule('cron-log', '17 5 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
