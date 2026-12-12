package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/mail"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
	"golang.org/x/term"
)

type admin struct {
	Email     string    `json:"email"`
	ExpiresAt time.Time `json:"expiresAt"`
}

func validEmail(email string) bool {
	addr, err := mail.ParseAddress(email)
	return len(email) <= 254 && err == nil && addr.Address == email && strings.Contains(email, "@") && strings.Contains(strings.SplitN(email, "@", 2)[1], ".")
}

func createAdmin(ctx context.Context, db *pgxpool.Pool, email string) error {
	email = strings.ToLower(strings.TrimSpace(email))
	if !validEmail(email) {
		return errors.New("e-mail inválido")
	}
	var password []byte
	var err error
	if term.IsTerminal(int(os.Stdin.Fd())) {
		fmt.Fprint(os.Stderr, "Senha (12 a 72 bytes): ")
		password, err = term.ReadPassword(int(os.Stdin.Fd()))
		fmt.Fprintln(os.Stderr)
	} else {
		password, err = io.ReadAll(io.LimitReader(os.Stdin, 76))
		password = []byte(strings.TrimSuffix(strings.TrimSuffix(string(password), "\n"), "\r"))
	}
	if err != nil || len(password) < 12 || len(password) > 72 {
		return errors.New("senha deve ter entre 12 e 72 bytes")
	}
	hash, err := bcrypt.GenerateFromPassword(password, 12)
	if err != nil {
		return err
	}
	_, err = db.Exec(ctx, "INSERT INTO editors(email,password_hash,role) VALUES($1,$2,'admin')", email, hash)
	if err != nil {
		return errors.New("verifique as migrações, a conexão e se o e-mail já existe")
	}
	return nil
}

func (a *app) withSession(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" && r.Method != "HEAD" && (r.Header.Get("Origin") != a.origin || r.Header.Get("Sec-Fetch-Site") == "cross-site") {
			forbidden(w)
			return
		}
		var token string
		if cookie, err := r.Cookie(a.sessions.Cookie.Name); err == nil {
			token = cookie.Value
		}
		ctx, err := a.sessions.Load(r.Context(), token)
		if err != nil {
			unavailable(w)
			return
		}
		next(w, r.WithContext(ctx))
	}
}

func (a *app) private(next http.HandlerFunc) http.HandlerFunc {
	return a.withSession(func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		id := a.sessions.GetInt64(ctx, "editor")
		if id == 0 {
			fail(w, 401, "UNAUTHENTICATED", "Entre novamente.")
			return
		}
		var role, email string
		err := a.db.QueryRow(ctx, "SELECT role,email FROM editors WHERE id=$1", id).Scan(&role, &email)
		if errors.Is(err, pgx.ErrNoRows) || err == nil && role != "admin" {
			forbidden(w)
			return
		}
		if err != nil {
			unavailable(w)
			return
		}
		next(w, r.WithContext(context.WithValue(ctx, adminKey{}, admin{email, a.sessions.Deadline(ctx)})))
	})
}

type adminKey struct{}

func (a *app) session(w http.ResponseWriter, r *http.Request) { ok(w, r.Context().Value(adminKey{})) }

// O serviço local não confia em IPs enviados pelo navegador. Dois contadores
// atômicos no banco limitam tentativas por e-mail e no serviço inteiro.
func (a *app) allowLogin(ctx context.Context, email string) (bool, error) {
	digest := sha256.Sum256([]byte(email))
	if _, err := a.db.Exec(ctx, "DELETE FROM login_limits WHERE until_at <= now(); DELETE FROM sessions WHERE expiry <= now()"); err != nil {
		return false, err
	}
	for _, limit := range []struct {
		key string
		max int
	}{{"all", 50}, {hex.EncodeToString(digest[:]), 5}} {
		var count int
		err := a.db.QueryRow(ctx, `INSERT INTO login_limits(bucket,attempts,until_at)
    VALUES($1,1,now()+interval '1 minute') ON CONFLICT(bucket) DO UPDATE
    SET attempts=login_limits.attempts+1 RETURNING attempts`, limit.key).Scan(&count)
		if err != nil || count > limit.max {
			return false, err
		}
	}
	return true, nil
}

func (a *app) login(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if !body(w, r, &input) {
		return
	}
	input.Email = strings.ToLower(strings.TrimSpace(input.Email))
	if !validEmail(input.Email) {
		invalid(w, "email", "Informe um e-mail válido.")
		return
	}
	if len(input.Password) == 0 || len(input.Password) > 72 {
		invalid(w, "password", "Confira a senha.")
		return
	}
	ctx := r.Context()
	allowed, err := a.allowLogin(ctx, input.Email)
	if err != nil {
		unavailable(w)
		return
	}
	if !allowed {
		w.Header().Set("Retry-After", "60")
		fail(w, 429, "RATE_LIMITED", "Tente novamente em um minuto.")
		return
	}
	var id int64
	var hash []byte
	var role string
	err = a.db.QueryRow(ctx, "SELECT id,password_hash,role FROM editors WHERE email=$1", input.Email).Scan(&id, &hash, &role)
	if errors.Is(err, pgx.ErrNoRows) {
		// Mesmo custo de bcrypt para um endereço desconhecido.
		_, _ = bcrypt.GenerateFromPassword([]byte(input.Password), 12)
	} else if err != nil {
		unavailable(w)
		return
	}
	if id == 0 || bcrypt.CompareHashAndPassword(hash, []byte(input.Password)) != nil {
		fail(w, 401, "UNAUTHENTICATED", "E-mail ou senha inválidos.")
		return
	}
	if role != "admin" {
		forbidden(w)
		return
	}
	if err = a.sessions.RenewToken(ctx); err != nil {
		unavailable(w)
		return
	}
	a.sessions.Put(ctx, "editor", id)
	token, expiry, err := a.sessions.Commit(ctx)
	if err != nil {
		unavailable(w)
		return
	}
	a.sessions.WriteSessionCookie(ctx, w, token, expiry)
	ok(w, admin{input.Email, expiry})
}

func (a *app) logout(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	if err := a.sessions.Destroy(ctx); err != nil {
		unavailable(w)
		return
	}
	a.sessions.WriteSessionCookie(ctx, w, "", time.Time{})
	ok(w, nil)
}
