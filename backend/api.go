package main

import (
	"encoding/json"
	"io"
	"mime"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/alexedwards/scs/pgxstore"
	"github.com/alexedwards/scs/v2"
	"github.com/jackc/pgx/v5/pgxpool"
)

type app struct {
	db       *pgxpool.Pool
	sessions *scs.SessionManager
	origin   string
}

func newApp(pool *pgxpool.Pool, origin string) *app {
	s := scs.New()
	s.Store = pgxstore.NewWithCleanupInterval(pool, 0)
	s.Lifetime = 8 * time.Hour
	s.HashTokenInStore = true
	s.Cookie.Name = "base7_session"
	s.Cookie.HttpOnly = true
	s.Cookie.Secure = strings.HasPrefix(origin, "https://")
	s.Cookie.SameSite = http.SameSiteLaxMode
	return &app{pool, s, origin}
}

func validOrigin(value string) bool {
	u, err := url.Parse(value)
	return err == nil && u.Host != "" && u.User == nil && value == u.Scheme+"://"+u.Host &&
		(u.Scheme == "https" || u.Scheme == "http" && (u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1"))
}

func (a *app) routes(api *http.ServeMux) {
	a.siteRoutes(api)
	api.HandleFunc("POST /api/admin/session", a.withSession(a.login))
	api.HandleFunc("GET /api/admin/session", a.private(a.session))
	api.HandleFunc("DELETE /api/admin/session", a.withSession(a.logout))
	a.projectRoutes(api)
}

func sendJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "private, no-store")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func ok(w http.ResponseWriter, data any) { sendJSON(w, 200, map[string]any{"ok": true, "data": data}) }

type problem struct {
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Fields  map[string]string `json:"fields,omitempty"`
}

func fail(w http.ResponseWriter, status int, code, msg string) {
	sendJSON(w, status, map[string]any{"ok": false, "error": problem{Code: code, Message: msg}})
}

func invalid(w http.ResponseWriter, field, msg string) {
	sendJSON(w, 400, map[string]any{"ok": false, "error": problem{"INVALID", msg, map[string]string{field: msg}}})
}

func unavailable(w http.ResponseWriter) {
	fail(w, 503, "UNAVAILABLE", "Serviço indisponível. Tente novamente.")
}

func forbidden(w http.ResponseWriter) { fail(w, 403, "FORBIDDEN", "Acesso negado.") }

func decodeJSON(reader io.Reader, dst any) bool {
	dec := json.NewDecoder(reader)
	dec.DisallowUnknownFields()
	return dec.Decode(dst) == nil && dec.Decode(new(any)) == io.EOF
}

func body(w http.ResponseWriter, r *http.Request, dst any) bool {
	kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if kind != "application/json" || !decodeJSON(http.MaxBytesReader(w, r.Body, 64<<10), dst) {
		invalid(w, "body", "Envie um objeto JSON válido.")
		return false
	}
	return true
}
