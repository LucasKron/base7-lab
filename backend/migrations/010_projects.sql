CREATE TABLE projects (
    id text PRIMARY KEY,
    version bigint NOT NULL DEFAULT 1,
    draft jsonb NOT NULL,
    published jsonb,
    published_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((published IS NULL) = (published_at IS NULL)),
    CHECK (jsonb_array_length(draft -> 'images') BETWEEN 0 AND 3),
    CHECK (jsonb_array_length(published -> 'images') BETWEEN 1 AND 3)
);

CREATE INDEX projects_public_idx ON projects (published_at DESC, id) WHERE published IS NOT NULL;

CREATE TABLE project_images (
    id text PRIMARY KEY,
    project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    mime text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png')),
    original bytea NOT NULL CHECK (octet_length(original) BETWEEN 1 AND 2097152),
    thumbnail bytea CHECK (octet_length(thumbnail) BETWEEN 1 AND 2097152)
);
CREATE INDEX project_images_project_idx ON project_images (project_id);
