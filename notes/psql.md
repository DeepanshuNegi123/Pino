what is psql and why used in my project ?

psql is used with neon db a hosted website dedicately for psql users and here we can manually and using gui both ways can feed data to our db created .

node js -> copy string and 
below we have a psql statement that helps to add users to user table .
await dbconn`INSERT INTO users (username,email,password_hash) VALUES ('gody','gody@gmail.com','godysingh')`;


dbconn.js -> is a file that acts as reusable code 
1. gives us nodejs app that helps to load sql to talk to neon 

const sql = neon(process.env.database_url);
this sql function is built to send the queries to my db at http request.


important code template :-

await dbconn`query`;
here only backticks are designed to work with psql as we can provide with variables safely without sql injection.


Database connection failed: duplicate key value violates unique constraint "users_username_key"


-- Failed query:
COURSES TABLE CREATED :-
CREATE TABLE courses (c_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),category_id NOT NULL REFERENCES category(id),title TEXT NOT NULL, slug TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE courses (c_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), category_id UUID NOT NULL REFERENCES category(id), title TEXT NOT NULL, slug TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())

IN PSQL WE HAVE REFERENCES FOR FOREIGN KEY .


-- Failed query:
-- CREATE TABLE courses (
--   c_id uuid DEFAULT gen_random_uuid() NOT NULL,
--   category_id uuid NOT NULL REFERENCES category(id),
--   title text NOT NULL,
--   slug text NOT NULL,
--   description text DEFAULT '',
--   price text DEFAULT 'none' NOT NULL,
--   thumbnail_url text DEFAULT '',
--   learning_outcomes jsonb DEFAULT '[]'::jsonb NOT NULL,
--   faqs jsonb DEFAULT '[]'::jsonb NOT NULL,
--   created_at timestamp with time zone DEFAULT now() NOT NULL,
--   CONSTRAINT courses_pkey PRIMARY KEY (c_id),
--    
-- );

CREATE TABLE courses (
  c_id uuid DEFAULT gen_random_uuid() NOT NULL,
  category_id uuid NOT NULL REFERENCES category(id),
  title text NOT NULL,
  slug text NOT NULL,
  description text DEFAULT '',
  price text DEFAULT 'none' NOT NULL,
  thumbnail_url text DEFAULT '',
  learning_outcomes jsonb DEFAULT '[]'::jsonb NOT NULL,
  faqs jsonb DEFAULT '[]'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT courses_pkey PRIMARY KEY (c_id)
)