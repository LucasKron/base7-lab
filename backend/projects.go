package main

import (
	"context"
	"crypto/rand"
	"errors"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
)

type projectFields struct {
	Title       string         `json:"title"`
	Description string         `json:"description"`
	URL         *string        `json:"url"`
	Images      []projectImage `json:"images"`
}

type project struct {
	ID string `json:"id"`
	projectFields
	PublishedAt *time.Time `json:"publishedAt"`
}

type editorProject struct {
	project
	Version    int64  `json:"version"`
	Status     string `json:"status"`
	HasChanges bool   `json:"hasChanges"`
}

func (a *app) projectRoutes(api *http.ServeMux) {
	api.HandleFunc("GET /api/public/projects", a.publishedProjects)
	api.HandleFunc("GET /api/public/images/{id}", a.imageHandler(true))
	api.HandleFunc("GET /api/admin/images/{id}", a.private(a.imageHandler(false)))
	api.HandleFunc("GET /api/admin/projects", a.private(a.listProjects))
	api.HandleFunc("POST /api/admin/projects", a.private(a.saveProject))
	api.HandleFunc("PUT /api/admin/projects/{id}", a.private(a.saveProject))
	api.HandleFunc("POST /api/admin/projects/{id}", a.private(a.setPublication))
	api.HandleFunc("DELETE /api/admin/projects/{id}", a.private(a.deleteProject))
}

func (p *project) setSources(prefix string) {
	for i := range p.Images {
		p.Images[i].Src = prefix + p.Images[i].ID
	}
}

func (a *app) publishedProjects(w http.ResponseWriter, r *http.Request) {
	rows, err := a.db.Query(r.Context(), `SELECT id,published,published_at FROM projects
 WHERE published IS NOT NULL ORDER BY published_at DESC,id`)
	if err != nil {
		unavailable(w)
		return
	}
	defer rows.Close()
	list := []project{}
	for rows.Next() {
		var p project
		if err := rows.Scan(&p.ID, &p.projectFields, &p.PublishedAt); err != nil {
			unavailable(w)
			return
		}
		p.setSources("/api/public/images/")
		list = append(list, p)
	}
	if rows.Err() != nil {
		unavailable(w)
		return
	}
	ok(w, list)
}

const editorColumns = "id,draft,published_at,version,draft IS DISTINCT FROM published"

func scanProject(row pgx.Row) (editorProject, error) {
	var p editorProject
	err := row.Scan(&p.ID, &p.projectFields, &p.PublishedAt, &p.Version, &p.HasChanges)
	p.Status = "draft"
	if p.PublishedAt != nil {
		p.Status = "published"
	}
	p.setSources("/api/admin/images/")
	return p, err
}

func (a *app) listProjects(w http.ResponseWriter, r *http.Request) {
	rows, err := a.db.Query(r.Context(), "SELECT "+editorColumns+" FROM projects ORDER BY updated_at DESC,id")
	if err != nil {
		unavailable(w)
		return
	}
	defer rows.Close()
	list := []editorProject{}
	for rows.Next() {
		p, err := scanProject(rows)
		if err != nil {
			unavailable(w)
			return
		}
		list = append(list, p)
	}
	if rows.Err() != nil {
		unavailable(w)
		return
	}
	ok(w, list)
}

type projectChange struct {
	action  string
	version *int64
	draft   projectFields
	files   []processedImage
}

func (a *app) setPublication(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Action  string `json:"action"`
		Version int64  `json:"version"`
	}
	if !body(w, r, &in) {
		return
	}
	if in.Action != "publish" && in.Action != "unpublish" {
		invalid(w, "action", "Ação inválida.")
		return
	}
	if in.Version < 1 {
		invalid(w, "version", "Versão inválida.")
		return
	}
	a.changeProject(w, r, projectChange{version: &in.Version, action: in.Action})
}

func (a *app) deleteProject(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Confirmed bool  `json:"confirmed"`
		Version   int64 `json:"version"`
	}
	if !body(w, r, &in) {
		return
	}
	if !in.Confirmed {
		invalid(w, "confirmed", "Confirme a remoção.")
		return
	}
	if in.Version < 1 {
		invalid(w, "version", "Versão inválida.")
		return
	}
	a.changeProject(w, r, projectChange{version: &in.Version, action: "delete"})
}

var errConflict = errors.New("versão obsoleta")
var errImage = errors.New("imagem inválida")

// Só é possível reaproveitar uma imagem que pertence ao rascunho atual.
// As dimensões de uma imagem existente vêm exclusivamente do banco.
func (d *projectFields) restoreDimensions(previous projectFields) error {
	for i, im := range d.Images {
		if im.Width > 0 {
			continue
		}
		for _, stored := range previous.Images {
			if im.ID == stored.ID {
				d.Images[i].Width = stored.Width
				d.Images[i].Height = stored.Height
				break
			}
		}
		if d.Images[i].Width == 0 {
			return errImage
		}
	}
	return nil
}

func (a *app) changeProject(w http.ResponseWriter, r *http.Request, change projectChange) {
	ctx := r.Context()
	id := r.PathValue("id")
	var result editorProject
	err := pgx.BeginFunc(ctx, a.db, func(tx pgx.Tx) error {
		if id == "" {
			id = rand.Text()
			if _, err := tx.Exec(ctx, "INSERT INTO projects(id,draft) VALUES($1,$2)", id, change.draft); err != nil {
				return err
			}
		} else {
			if err := change.apply(ctx, tx, id); err != nil {
				return err
			}
			if change.action == "delete" {
				return nil
			}
		}
		for _, img := range change.files {
			_, err := tx.Exec(ctx, `INSERT INTO project_images(id,project_id,mime,original,thumbnail)
    VALUES($1,$2,$3,$4,$5)`, img.meta.ID, id, img.mime, img.original, img.thumbnail)
			if err != nil {
				return err
			}
		}
		// Conserva também os arquivos da publicação anterior enquanto houver edição pendente.
		_, err := tx.Exec(ctx, `DELETE FROM project_images i USING projects p
   WHERE p.id=$1 AND i.project_id=p.id AND NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements((p.draft->'images') || COALESCE(p.published->'images','[]')) AS im
    WHERE im->>'id'=i.id)`, id)
		if err != nil {
			return err
		}
		result, err = scanProject(tx.QueryRow(ctx, "SELECT "+editorColumns+" FROM projects WHERE id=$1", id))
		return err
	})
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		fail(w, 404, "NOT_FOUND", "Projeto indisponível.")
	case errors.Is(err, errConflict):
		fail(w, 409, "CONFLICT", "O projeto mudou. Recarregue antes de salvar.")
	case errors.Is(err, errImage):
		invalid(w, "images", "Confira as imagens. É preciso ao menos uma para publicar.")
	case err != nil:
		unavailable(w)
	case change.action == "delete":
		ok(w, nil)
	default:
		ok(w, result)
	}
}

func (c projectChange) apply(ctx context.Context, tx pgx.Tx, id string) error {
	var version int64
	var previous projectFields
	err := tx.QueryRow(ctx, "SELECT version,draft FROM projects WHERE id=$1 FOR UPDATE", id).Scan(&version, &previous)
	if err != nil {
		return err
	}
	if version != *c.version {
		return errConflict
	}
	const update = "UPDATE projects SET version=version+1, updated_at=now(), "
	switch c.action {
	case "save":
		if err := c.draft.restoreDimensions(previous); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, update+"draft=$2 WHERE id=$1", id, c.draft)
	case "publish":
		if len(previous.Images) == 0 {
			return errImage
		}
		_, err = tx.Exec(ctx, update+"published=draft,published_at=clock_timestamp() WHERE id=$1", id)
	case "unpublish":
		_, err = tx.Exec(ctx, update+"published=NULL,published_at=NULL WHERE id=$1", id)
	case "delete":
		_, err = tx.Exec(ctx, "DELETE FROM projects WHERE id=$1", id)
	}
	return err
}
