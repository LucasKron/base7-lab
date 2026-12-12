CREATE TABLE editors (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL UNIQUE,
    password_hash bytea NOT NULL,
    role text NOT NULL CHECK (role IN ('admin','member'))
);

-- Esquema usado pelo adaptador pgxstore do SCS.
CREATE TABLE sessions (
    token text PRIMARY KEY,
    data bytea NOT NULL,
    expiry timestamptz NOT NULL
);
CREATE INDEX sessions_expiry_idx ON sessions (expiry);

CREATE TABLE login_limits (
    bucket text PRIMARY KEY,
    attempts integer NOT NULL,
    until_at timestamptz NOT NULL
);
