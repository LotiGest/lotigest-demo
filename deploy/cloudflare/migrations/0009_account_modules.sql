CREATE TABLE IF NOT EXISTS app_user_modules (
  username TEXT PRIMARY KEY REFERENCES users(name) ON DELETE CASCADE,
  modules TEXT NOT NULL CHECK(json_valid(modules) AND json_type(modules)='array')
) STRICT;
