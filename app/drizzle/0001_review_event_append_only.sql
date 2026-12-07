-- review_event is an audit log. Block edits and deletes at the database level.
CREATE FUNCTION review_event_block_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'review_event is append-only';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER review_event_append_only
	BEFORE UPDATE OR DELETE OR TRUNCATE ON review_event
	FOR EACH STATEMENT EXECUTE FUNCTION review_event_block_change();
