CREATE TABLE `arrangements` (
	`id` text PRIMARY KEY NOT NULL,
	`revision_id` text NOT NULL,
	`arrangement_type` text NOT NULL,
	`difficulty` text NOT NULL,
	`events_json` text NOT NULL,
	`checksum` text NOT NULL,
	FOREIGN KEY (`revision_id`) REFERENCES `song_revisions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "solo" CHECK("arrangements"."arrangement_type"='solo-kit'),
	CONSTRAINT "difficulty" CHECK("arrangements"."difficulty" in ('beginner','middle','advanced')),
	CONSTRAINT "events_array" CHECK(json_type("arrangements"."events_json")='array' and json_array_length("arrangements"."events_json")>0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `arrangements_revision_id_arrangement_type_difficulty_unique` ON `arrangements` (`revision_id`,`arrangement_type`,`difficulty`);--> statement-breakpoint
CREATE TABLE `publication_log` (
	`id` integer PRIMARY KEY NOT NULL,
	`song_id` text NOT NULL,
	`previous_revision_id` text,
	`next_revision_id` text,
	`action` text NOT NULL,
	`created_at` integer NOT NULL,
	`reason` text NOT NULL,
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "publication_action" CHECK("publication_log"."action" in ('publish','withdraw','restore'))
);
--> statement-breakpoint
CREATE INDEX `publication_history` ON `publication_log` (`song_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `song_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`song_id` text NOT NULL,
	`revision` integer NOT NULL,
	`schema_version` integer NOT NULL,
	`bpm` real NOT NULL,
	`time_signature` text NOT NULL,
	`bar_count` integer NOT NULL,
	`parts` text NOT NULL,
	`engine_version` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`song_id`) REFERENCES `songs`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "valid_revision" CHECK("song_revisions"."revision">0 and "song_revisions"."schema_version">0 and "song_revisions"."bpm">0 and "song_revisions"."bar_count">0 and "song_revisions"."time_signature"='4/4'),
	CONSTRAINT "parts_per_row" CHECK(json_type("song_revisions"."parts")='array' and json_array_length("song_revisions"."parts")=("song_revisions"."bar_count"+3)/4)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `song_revisions_song_id_revision_unique` ON `song_revisions` (`song_id`,`revision`);--> statement-breakpoint
CREATE UNIQUE INDEX `song_revisions_song_id_id_unique` ON `song_revisions` (`song_id`,`id`);--> statement-breakpoint
CREATE TABLE `songs` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`artist` text NOT NULL,
	`search_key` text NOT NULL,
	`published_revision_id` text,
	`published_at` integer,
	FOREIGN KEY (`id`,`published_revision_id`) REFERENCES `song_revisions`(`song_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "publication_pair" CHECK(("songs"."published_at" is null) = ("songs"."published_revision_id" is null))
);
--> statement-breakpoint
CREATE INDEX `songs_public` ON `songs` (`published_at`,`id`);--> statement-breakpoint
CREATE INDEX `songs_search` ON `songs` (`search_key`);