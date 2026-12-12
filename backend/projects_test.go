package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"mime/multipart"
	"net/http/httptest"
	"strings"
	"testing"
)

const projectPath = "/api/admin/projects"
const publicPath = "/api/public/projects"

func upload(t *testing.T, f *fixture, path string, input projectInput, files ...[]byte) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	form := multipart.NewWriter(&buf)
	data, err := json.Marshal(input)
	if err != nil {
		t.Fatal(err)
	}
	if err = form.WriteField("project", string(data)); err != nil {
		t.Fatal(err)
	}
	for i, file := range files {
		if file == nil {
			continue
		}
		part, err := form.CreateFormFile(fmt.Sprintf("file%d", i), "sintetica.png")
		if err != nil {
			t.Fatal(err)
		}
		if _, err = part.Write(file); err != nil {
			t.Fatal(err)
		}
	}
	if err = form.Close(); err != nil {
		t.Fatal(err)
	}
	method := "POST"
	if path != projectPath {
		method = "PUT"
	}
	return f.call(method, path, buf.Bytes(), form.FormDataContentType(), testOrigin)
}

func samplePNG(t *testing.T, width int) []byte {
	var data bytes.Buffer
	if err := png.Encode(&data, image.NewRGBA(image.Rect(0, 0, width, 4))); err != nil {
		t.Fatal(err)
	}
	return append(data.Bytes(), []byte("metadado-privado")...)
}

func responseProject(t *testing.T, w *httptest.ResponseRecorder) editorProject {
	t.Helper()
	expect(t, w, 200, "")
	var body struct {
		Data editorProject `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body.Data.ID == "" {
		t.Fatalf("projeto ausente: %s", w.Body.String())
	}
	return body.Data
}

func (f *fixture) change(path, action string, version int64) *httptest.ResponseRecorder {
	return f.json("POST", path, map[string]any{"action": action, "version": version})
}

func TestProjectLifecycle(t *testing.T) {
	f := databaseFixture(t)
	public := func() string {
		w := f.json("GET", publicPath, nil)
		expect(t, w, 200, "")
		if strings.Contains(w.Body.String(), "version") || strings.Contains(w.Body.String(), "/admin/") {
			t.Fatal("campos privados")
		}
		return w.Body.String()
	}
	empty := public()
	if !strings.Contains(empty, `"data":[]`) {
		t.Fatal(empty)
	}
	input := projectInput{Title: "Primeiro", Description: "Descrição", Images: []uploadImage{{Alt: "Imagem"}}}
	file := samplePNG(t, 1280)
	expect(t, upload(t, f, projectPath, input, file), 401, "UNAUTHENTICATED")
	f.loginAsAdmin(t)
	p := responseProject(t, upload(t, f, projectPath, input, file))
	path := projectPath + "/" + p.ID
	if p.Status != "draft" || !p.HasChanges || p.Version != 1 || len(p.Images) != 1 || public() != empty {
		t.Fatal(p)
	}
	privateImg := p.Images[0].Src
	publicImg := "/api/public/images/" + p.Images[0].ID
	expect(t, f.json("GET", publicImg, nil), 404, "NOT_FOUND")
	expect(t, f.json("GET", privateImg, nil), 200, "")
	cookie := f.cookie
	f.cookie = nil
	expect(t, f.json("GET", privateImg, nil), 401, "UNAUTHENTICATED")
	expect(t, f.change(path, "publish", 1), 401, "UNAUTHENTICATED")
	f.cookie = cookie
	p = responseProject(t, f.change(path, "publish", 1))
	if p.HasChanges || p.Status != "published" || p.PublishedAt == nil {
		t.Fatal(p)
	}
	before := public()
	if !strings.Contains(before, publicImg) || !strings.Contains(before, `"url":null`) {
		t.Fatal(before)
	}
	for query, width := range map[string]int{"": 1280, "?w=640": 640} {
		w := f.json("GET", publicImg+query, nil)
		expect(t, w, 200, "")
		info, _, err := image.DecodeConfig(bytes.NewReader(w.Body.Bytes()))
		if err != nil || info.Width != width || w.Body.Len() > maxOutput || !strings.Contains(w.Header().Get("Cache-Control"), "no-store") ||
			bytes.Contains(w.Body.Bytes(), []byte("metadado-privado")) {
			t.Fatal("arquivo ou cabeçalhos inválidos")
		}
	}
	input.Title = "Novo título"
	input.Version = &p.Version
	p = responseProject(t, upload(t, f, path, input, file))
	newImg := "/api/public/images/" + p.Images[0].ID
	if !p.HasChanges || p.Status != "published" || public() != before {
		t.Fatal("edição vazou")
	}
	expect(t, f.json("GET", newImg, nil), 404, "NOT_FOUND")
	expect(t, f.json("GET", publicImg, nil), 200, "")
	expect(t, f.change(path, "publish", 2), 409, "CONFLICT")
	p = responseProject(t, f.change(path, "publish", p.Version))
	if !strings.Contains(public(), input.Title) {
		t.Fatal("republicação não refletida")
	}
	expect(t, f.json("GET", publicImg, nil), 404, "NOT_FOUND")
	expect(t, f.json("GET", newImg, nil), 200, "")
	p = responseProject(t, f.change(path, "unpublish", p.Version))
	if public() != empty || p.Status != "draft" {
		t.Fatal("retirada não refletida")
	}
	expect(t, f.json("GET", newImg+"?w=640", nil), 404, "NOT_FOUND")
	p = responseProject(t, f.change(path, "publish", p.Version))
	expect(t, f.json("DELETE", path, map[string]any{"version": p.Version}), 400, "INVALID")
	expect(t, f.json("DELETE", path, map[string]any{"confirmed": true, "version": 1}), 409, "CONFLICT")
	expect(t, f.json("DELETE", path, map[string]any{"confirmed": true, "version": p.Version}), 200, "")
	if public() != empty {
		t.Fatal("remoção não refletida")
	}
	expect(t, f.json("GET", newImg, nil), 404, "NOT_FOUND")
	expect(t, f.change(path, "publish", p.Version), 404, "NOT_FOUND")
	var count int
	if err := f.db.QueryRow(context.Background(), "SELECT count(*) FROM project_images").Scan(&count); err != nil || count != 0 {
		t.Fatal("arquivos órfãos", err)
	}
}

func TestProjectValidationAndAccess(t *testing.T) {
	f := databaseFixture(t)
	f.loginAsAdmin(t)
	input := projectInput{Title: "Projeto", Description: "Descrição", Images: []uploadImage{}}
	p := responseProject(t, upload(t, f, projectPath, input))
	path := projectPath + "/" + p.ID
	expect(t, f.change(path, "publish", 1), 400, "INVALID")
	bad := "javascript:alert(0)"
	input.URL = &bad
	expect(t, upload(t, f, projectPath, input), 400, "INVALID")
	input.URL = nil
	input.Images = []uploadImage{{Alt: "Exemplo"}}
	for _, file := range [][]byte{[]byte("conteúdo falso"), samplePNG(t, 8001), samplePNG(t, 2)[:30], make([]byte, maxInput+1)} {
		expect(t, upload(t, f, projectPath, input, file), 400, "INVALID")
	}
	input.Images = []uploadImage{{Alt: " "}}
	expect(t, upload(t, f, projectPath, input, samplePNG(t, 10)), 400, "INVALID")
	input.Images = make([]uploadImage, 4)
	expect(t, upload(t, f, projectPath, input), 400, "INVALID")
	input.Images = []uploadImage{{Alt: "A"}, {Alt: "B"}, {Alt: "C"}}
	var jpg bytes.Buffer
	if err := jpeg.Encode(&jpg, image.NewRGBA(image.Rect(0, 0, 2, 4)), nil); err != nil {
		t.Fatal(err)
	}
	// Retângulo sintético WebP de 3 x 2 pixels.
	webp, _ := base64.StdEncoding.DecodeString("UklGRh4AAABXRUJQVlA4TBEAAAAvAkAAAAdQmkrUqv+BiOh/AAA=")
	other := responseProject(t, upload(t, f, projectPath, input, samplePNG(t, 10), jpg.Bytes(), webp))
	if len(other.Images) != 3 || other.Images[2].Width != 3 {
		t.Fatal(other)
	}
	otherPath := projectPath + "/" + other.ID
	input.Images = []uploadImage{{ID: other.Images[2].ID, Alt: "C"}, {ID: other.Images[0].ID, Alt: "A"}}
	input.Version = &p.Version
	expect(t, upload(t, f, path, input), 400, "INVALID")
	reordered := responseProject(t, upload(t, f, otherPath, input))
	if reordered.Images[0].Width != 3 || reordered.Images[1].Width != 10 {
		t.Fatal(reordered)
	}
	expect(t, upload(t, f, otherPath, input), 409, "CONFLICT")
	f.exec(t, "UPDATE editors SET role='member'")
	expect(t, f.json("GET", projectPath, nil), 403, "FORBIDDEN")
	expect(t, f.json("GET", reordered.Images[0].Src, nil), 403, "FORBIDDEN")
	expect(t, upload(t, f, path, input), 403, "FORBIDDEN")
	expect(t, f.change(path, "publish", 1), 403, "FORBIDDEN")
	expect(t, f.change(path, "unpublish", 1), 403, "FORBIDDEN")
	expect(t, f.json("DELETE", path, map[string]any{"version": 1, "confirmed": true}), 403, "FORBIDDEN")
}

func TestProjectOrderAndConcurrentPublication(t *testing.T) {
	f := databaseFixture(t)
	f.loginAsAdmin(t)
	link := "https://example.test/projeto"
	data := projectInput{Title: "A", Description: "Teste", URL: &link, Images: []uploadImage{{Alt: "Exemplo"}}}
	file := samplePNG(t, 2)
	first := responseProject(t, upload(t, f, projectPath, data, file))
	path := projectPath + "/" + first.ID
	results := make(chan int, 2)
	for range 2 {
		go func() { results <- f.change(path, "publish", 1).Code }()
	}
	one, two := <-results, <-results
	if !((one == 200 && two == 409) || (one == 409 && two == 200)) {
		t.Fatal("edições simultâneas", one, two)
	}
	data.Title = "B"
	second := responseProject(t, upload(t, f, projectPath, data, file))
	expect(t, f.change(projectPath+"/"+second.ID, "publish", 1), 200, "")
	w := f.json("GET", publicPath, nil)
	var list struct {
		Data []project `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &list); err != nil || len(list.Data) != 2 || list.Data[0].ID != second.ID || list.Data[1].ID != first.ID {
		t.Fatal("ordenação incorreta", err)
	}
}

func TestImageWriteRollback(t *testing.T) {
	f := databaseFixture(t)
	f.loginAsAdmin(t)
	// Falha de persistência após a criação do registro do projeto no esquema de teste.
	f.exec(t, "ALTER TABLE project_images ADD CONSTRAINT reject_test CHECK (false)")
	input := projectInput{Title: "Projeto", Description: "Teste", Images: []uploadImage{{Alt: "Exemplo"}}}
	expect(t, upload(t, f, projectPath, input, samplePNG(t, 2)), 503, "UNAVAILABLE")
	w := f.json("GET", projectPath, nil)
	expect(t, w, 200, "")
	if !strings.Contains(w.Body.String(), `"data":[]`) {
		t.Fatal("projeto parcialmente salvo")
	}
}

func TestTreatedImageLimit(t *testing.T) {
	noisy := image.NewNRGBA(image.Rect(0, 0, 800, 800))
	if _, err := rand.Read(noisy.Pix); err != nil {
		t.Fatal(err)
	}
	if _, err := encodeImage(noisy, "image/png"); err == nil {
		t.Fatal("PNG tratado maior que 2 MiB aceito")
	}
}
