package main

import (
	"errors"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

type channel struct {
	Type    string `json:"type"`
	Label   string `json:"label"`
	Address string `json:"address"`
}

type siteFields struct {
	HeroTitle       string   `json:"heroTitle"`
	HeroLead        string   `json:"heroLead"`
	AboutTitle      string   `json:"aboutTitle"`
	AboutLead       string   `json:"aboutLead"`
	MetaDescription string   `json:"metaDescription"`
	Contact         *channel `json:"contact"`
}

type siteState struct {
	Version    int64       `json:"version"`
	Draft      *siteFields `json:"draft"`
	Published  *siteFields `json:"published"`
	HasChanges bool        `json:"hasChanges"`
}

func (a *app) siteRoutes(api *http.ServeMux) {
	api.HandleFunc("GET /api/public/site", a.publishedSite)
	api.HandleFunc("GET /api/admin/site", a.private(a.getSite))
	api.HandleFunc("PUT /api/admin/site", a.private(a.saveSite))
	api.HandleFunc("POST /api/admin/site", a.private(a.publishSite))
}

var webDomain = regexp.MustCompile(`(?i)^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?[.])+[a-z]{2,63}$`)
var phone = regexp.MustCompile(`^\+[1-9][0-9]{7,14}$`)
var emailAddress = regexp.MustCompile("^[a-zA-Z0-9._+%-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$")

func validHTTPS(raw string) bool {
	u, err := url.Parse(raw)
	return err == nil && u.Scheme == "https" && webDomain.MatchString(u.Hostname()) && u.User == nil &&
		len(raw) <= 2048 && !strings.ContainsAny(raw, " \\") && (u.Port() == "" || u.Port() == "443")
}

func validChannel(c *channel) bool {
	switch c.Type {
	case "email":
		return emailAddress.MatchString(c.Address) && validEmail(c.Address) && webDomain.MatchString(strings.SplitN(c.Address, "@", 2)[1])
	case "whatsapp":
		return phone.MatchString(c.Address)
	case "url":
		return validHTTPS(c.Address)
	}
	return false
}

func (s *siteFields) validate() string {
	fields := []struct {
		key  string
		text *string
		max  int
	}{
		{"heroTitle", &s.HeroTitle, 120}, {"heroLead", &s.HeroLead, 500}, {"aboutTitle", &s.AboutTitle, 120},
		{"aboutLead", &s.AboutLead, 2000}, {"metaDescription", &s.MetaDescription, 300},
	}
	for _, field := range fields {
		*field.text = strings.TrimSpace(*field.text)
		value := *field.text
		if value == "" || utf8.RuneCountInString(value) > field.max || strings.IndexFunc(value, func(r rune) bool { return unicode.IsControl(r) && r != '\n' && r != '\r' }) >= 0 {
			return field.key
		}
	}
	if c := s.Contact; c != nil {
		c.Label = strings.TrimSpace(c.Label)
		if c.Label == "" || utf8.RuneCountInString(c.Label) > 80 || strings.IndexFunc(c.Label, unicode.IsControl) >= 0 {
			return "contact.label"
		}
		c.Address = strings.TrimSpace(c.Address)
		if c.Type != "email" && c.Type != "url" && c.Type != "whatsapp" {
			return "contact.type"
		}
		if !validChannel(c) {
			return "contact.address"
		}
	}
	return ""
}

func (a *app) publishedSite(w http.ResponseWriter, r *http.Request) {
	var published *siteFields
	if err := a.db.QueryRow(r.Context(), "SELECT published FROM site_content WHERE singleton").Scan(&published); err != nil {
		unavailable(w)
		return
	}
	ok(w, published)
}

const siteColumns = "version,draft,published,draft IS DISTINCT FROM published"

func siteResult(w http.ResponseWriter, row pgx.Row) {
	var state siteState
	err := row.Scan(&state.Version, &state.Draft, &state.Published, &state.HasChanges)
	if errors.Is(err, pgx.ErrNoRows) {
		fail(w, 409, "CONFLICT", "O conteúdo mudou. Recarregue antes de salvar.")
		return
	}
	if err != nil {
		unavailable(w)
		return
	}
	ok(w, state)
}

func (a *app) getSite(w http.ResponseWriter, r *http.Request) {
	siteResult(w, a.db.QueryRow(r.Context(), "SELECT "+siteColumns+" FROM site_content WHERE singleton"))
}

func (a *app) saveSite(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Version *int64     `json:"version"`
		Draft   siteFields `json:"draft"`
	}
	if !body(w, r, &input) {
		return
	}
	if input.Version == nil || *input.Version < 0 {
		invalid(w, "version", "Versão inválida.")
		return
	}
	if field := input.Draft.validate(); field != "" {
		invalid(w, field, "Confira o campo e o limite de caracteres.")
		return
	}
	siteResult(w, a.db.QueryRow(r.Context(), `UPDATE site_content SET version=version+1,draft=$1
  WHERE singleton AND version=$2 RETURNING `+siteColumns, input.Draft, *input.Version))
}

func (a *app) publishSite(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Version *int64 `json:"version"`
	}
	if !body(w, r, &input) {
		return
	}
	if input.Version == nil || *input.Version < 1 {
		invalid(w, "version", "Salve o rascunho antes de publicar.")
		return
	}
	siteResult(w, a.db.QueryRow(r.Context(), `UPDATE site_content SET version=version+1,published=draft
  WHERE singleton AND draft IS NOT NULL AND version=$1 RETURNING `+siteColumns, *input.Version))
}
