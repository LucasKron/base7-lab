CREATE TABLE site_content (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    version bigint NOT NULL DEFAULT 0,
    draft jsonb,
    published jsonb
);
INSERT INTO site_content DEFAULT VALUES;
