package main

import (
	"strings"
	"testing"
)

func TestContactValidation(t *testing.T) {
	for _, tc := range []struct {
		kind, value string
		valid       bool
	}{
		{"email", "contato@example.test", true}, {"email", "mailto:contato@example.test", false},
		{"email", "a@example.test?subject=x", false}, {"email", "a@example.test\nbcc:b@example.test", false},
		{"whatsapp", "+5511999999999", true}, {"whatsapp", "(11) 99999", false},
		{"url", "https://example.test/pedir", true}, {"url", "javascript:void(0)", false},
		{"url", "https://user@example.test", false}, {"form", "https://example.test", false},
	} {
		if validChannel(&channel{tc.kind, "Canal", tc.value}) != tc.valid {
			t.Errorf("validação incorreta: %s", tc.value)
		}
	}
}

func TestSite(t *testing.T) {
	const path = "/api/admin/site"
	f := databaseFixture(t)
	current := func(version int) map[string]int { return map[string]int{"version": version} }
	data := siteFields{"Título", "Apoio", "Sobre", "Texto", "Descrição", &channel{"url", "Orçamento", "https://example.test/contato"}}
	save := func(version int, status int, code string) {
		w := f.json("PUT", path, map[string]any{"version": version, "draft": data})
		expect(t, w, status, code)
	}
	public := func(want string) {
		w := f.json("GET", "/api/public/site", nil)
		expect(t, w, 200, "")
		text := w.Body.String()
		if !strings.Contains(text, want) || strings.Contains(text, "draft") || strings.Contains(text, "version") {
			t.Fatalf("leitura pública inesperada: %s", text)
		}
	}
	public(`"data":null`)
	expect(t, f.json("GET", path, nil), 401, "UNAUTHENTICATED")
	save(0, 401, "UNAUTHENTICATED")
	f.loginAsAdmin(t)
	expect(t, f.json("POST", path, current(0)), 400, "INVALID")
	data.Contact.Address = "http://example.test"
	save(0, 400, "INVALID")
	data.Contact.Address = "https://example.test/contato"
	data.HeroTitle = strings.Repeat("É", 121)
	save(0, 400, "INVALID")
	data.HeroTitle = "Título"
	save(0, 200, "")
	public(`"data":null`)
	save(0, 409, "CONFLICT")
	expect(t, f.json("POST", path, current(1)), 200, "")
	public("https://example.test/contato")
	data.Contact = nil
	data.HeroTitle = "Outra versão"
	save(2, 200, "")
	public("https://example.test/contato")
	expect(t, f.json("POST", path, current(2)), 409, "CONFLICT")
	expect(t, f.json("POST", path, current(3)), 200, "")
	public(`"contact":null`)
	public("Outra versão")
	f.exec(t, "UPDATE editors SET role='member'")
	expect(t, f.json("GET", path, nil), 403, "FORBIDDEN")
	expect(t, f.json("POST", path, current(4)), 403, "FORBIDDEN")
	save(4, 403, "FORBIDDEN")
}
