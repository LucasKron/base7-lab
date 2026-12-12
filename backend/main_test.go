package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
)

func TestAPIWithoutPreview(t *testing.T) {
	h := handler(&url.URL{Scheme: "http", Host: "127.0.0.1:0"}, nil)
	for _, tc := range []struct {
		method string
		path   string
		status int
	}{
		{"GET", "/api/health", 200},
		{"HEAD", "/api/health", 200},
		{"POST", "/api/health", 405},
		{"GET", "/api", 404},
		{"GET", "/api/ausente", 404},
		{"GET", "/", 502},
	} {
		t.Run(tc.method+" "+tc.path, func(t *testing.T) {
			w := httptest.NewRecorder()
			h.ServeHTTP(w, httptest.NewRequest(tc.method, tc.path, nil))
			if w.Code != tc.status {
				t.Fatalf("status = %d, esperado %d", w.Code, tc.status)
			}
			if tc.status == 200 && (w.Header().Get("Content-Type") != "application/json" ||
				w.Header().Get("Cache-Control") != "no-store" || w.Body.String() != `{"status":"ok"}`) {
				t.Fatalf("resposta de saúde inesperada: %v %s", w.Header(), w.Body)
			}
		})
	}
}

func TestSameOriginPreview(t *testing.T) {
	preview := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		if r.URL.Path == "/ausente" {
			w.WriteHeader(404)
		}
		fmt.Fprint(w, r.RequestURI)
	}))
	defer preview.Close()
	target, err := url.Parse(preview.URL)
	if err != nil {
		t.Fatal(err)
	}
	h := handler(target, nil)
	for path, status := range map[string]int{"/": 200, "/_next/static/site.js?v=1": 200, "/ausente": 404} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != status || w.Body.String() != path || w.Header().Get("Content-Type") != "text/html; charset=utf-8" {
			t.Errorf("%s: resposta alterada: %d %v %q", path, w.Code, w.Header(), w.Body.String())
		}
	}
}
