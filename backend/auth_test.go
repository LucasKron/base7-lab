package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

const testOrigin = "http://127.0.0.1:4173"
const sessionPath = "/api/admin/session"

type fixture struct {
	*app
	h           http.Handler
	cookie      *http.Cookie
	credentials []byte
}

func databaseFixture(t *testing.T) *fixture {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("defina TEST_DATABASE_URL para a integração PostgreSQL")
	}
	ctx := context.Background()
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil || !strings.HasSuffix(cfg.ConnConfig.Database, "_test") {
		t.Fatal("use um banco descartável com sufixo _test")
	}
	schema := "test_" + strings.ToLower(rand.Text())
	cfg.ConnConfig.RuntimeParams["search_path"] = schema
	db, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := db.Exec(ctx, "DROP SCHEMA "+schema+" CASCADE"); err != nil {
			t.Error(err)
		}
		db.Close()
	})
	for range 2 {
		if err := migrate(ctx, db); err != nil {
			t.Fatal(err)
		}
	}
	password := rand.Text()
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(ctx, `INSERT INTO editors(email,role,password_hash) VALUES('admin@example.test','admin',$1)`, hash); err != nil {
		t.Fatal(err)
	}
	a := newApp(db, testOrigin)
	return &fixture{app: a, h: handler(&url.URL{Scheme: "http", Host: "127.0.0.1:0"}, a),
		credentials: []byte(fmt.Sprintf(`{"email":"admin@example.test","password":"%s"}`, password))}
}

func (f *fixture) call(method, path string, payload []byte, kind, origin string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, bytes.NewReader(payload))
	r.Header.Set("Content-Type", kind)
	r.Header.Set("Origin", origin)
	if f.cookie != nil {
		r.AddCookie(f.cookie)
	}
	w := httptest.NewRecorder()
	f.h.ServeHTTP(w, r)
	return w
}

func (f *fixture) json(method, path string, data any) *httptest.ResponseRecorder {
	b, _ := json.Marshal(data)
	return f.call(method, path, b, "application/json", testOrigin)
}

func expect(t *testing.T, w *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	if w.Code != status || (code != "" && !strings.Contains(w.Body.String(), `"code":"`+code+`"`)) {
		t.Fatalf("esperado %d %s, recebido %d %s", status, code, w.Code, w.Body.String())
	}
}

func (f *fixture) loginAsAdmin(t *testing.T) {
	t.Helper()
	w := f.call("POST", sessionPath, f.credentials, "application/json", testOrigin)
	expect(t, w, 200, "")
	cookies := w.Result().Cookies()
	if len(cookies) != 1 || !cookies[0].HttpOnly || cookies[0].SameSite != http.SameSiteLaxMode ||
		cookies[0].MaxAge < 28795 || cookies[0].MaxAge > 28801 || strings.Contains(w.Body.String(), cookies[0].Value) {
		t.Fatal("cookie de sessão inválido")
	}
	f.cookie = cookies[0]
}

func (f *fixture) exec(t *testing.T, query string) {
	t.Helper()
	if _, err := f.db.Exec(context.Background(), query); err != nil {
		t.Fatal(err)
	}
}

func TestOrigin(t *testing.T) {
	for _, v := range []string{"", "null", "http://externo.test", "https://a.test/path", "https://user@a.test"} {
		if validOrigin(v) {
			t.Errorf("origem indevida %q", v)
		}
	}
	if !validOrigin(testOrigin) || !validOrigin("https://site.example") {
		t.Fatal("origem válida recusada")
	}
}

func TestAuth(t *testing.T) {
	f := databaseFixture(t)
	expect(t, f.json("GET", sessionPath, nil), 401, "UNAUTHENTICATED")
	expect(t, f.json("POST", "/api/admin/signup", nil), 404, "")
	expect(t, f.call("POST", sessionPath, f.credentials, "application/json", ""), 403, "FORBIDDEN")
	expect(t, f.json("POST", sessionPath, map[string]string{"role": "admin"}), 400, "INVALID")
	f.loginAsAdmin(t)
	expect(t, f.json("GET", sessionPath, nil), 200, "")
	f.exec(t, "UPDATE editors SET role='member'")
	expect(t, f.json("GET", sessionPath, nil), 403, "FORBIDDEN")
	expect(t, f.call("POST", sessionPath, f.credentials, "application/json", testOrigin), 403, "FORBIDDEN")
	f.exec(t, "UPDATE editors SET role='admin'")
	expect(t, f.call("DELETE", sessionPath, nil, "", "https://externo.test"), 403, "FORBIDDEN")
	expect(t, f.json("GET", sessionPath, nil), 200, "")
	expect(t, f.json("DELETE", sessionPath, nil), 200, "")
	expect(t, f.json("GET", sessionPath, nil), 401, "UNAUTHENTICATED")
	f.loginAsAdmin(t)
	f.exec(t, "UPDATE sessions SET expiry=now()-interval '1 hour'")
	expect(t, f.json("GET", sessionPath, nil), 401, "UNAUTHENTICATED")
}

func TestRateLimit(t *testing.T) {
	f := databaseFixture(t)
	wrong := map[string]string{"email": "ADMIN@example.test", "password": rand.Text()}
	for range 5 {
		expect(t, f.json("POST", sessionPath, wrong), 401, "UNAUTHENTICATED")
	}
	expect(t, f.call("POST", sessionPath, f.credentials, "application/json", testOrigin), 429, "RATE_LIMITED")
	f.exec(t, "UPDATE login_limits SET until_at=now()")
	f.loginAsAdmin(t)
}
