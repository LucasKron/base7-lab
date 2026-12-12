package main

import (
	"fmt"
	"net/http"
	"strings"
	"unicode"
	"unicode/utf8"
)

type uploadImage struct {
	ID  string `json:"id"`
	Alt string `json:"alt"`
}

type projectInput struct {
	Title       string        `json:"title"`
	Description string        `json:"description"`
	URL         *string       `json:"url"`
	Images      []uploadImage `json:"images"`
	Version     *int64        `json:"version"`
}

func validText(text string, max int) bool {
	return text != "" && utf8.RuneCountInString(text) <= max && strings.IndexFunc(text, func(r rune) bool {
		return unicode.IsControl(r) && r != '\n' && r != '\r'
	}) < 0
}

// Limita o consumo de memória durante a decodificação de arquivos grandes.
var uploadSlots = make(chan struct{}, 2)

func (a *app) saveProject(w http.ResponseWriter, r *http.Request) {
	select {
	case uploadSlots <- struct{}{}:
		defer func() { <-uploadSlots }()
	default:
		fail(w, 429, "RATE_LIMITED", "Aguarde o envio anterior.")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 25<<20)
	if err := r.ParseMultipartForm(1 << 20); err != nil {
		invalid(w, "images", "Envio inválido ou grande demais.")
		return
	}
	form := r.MultipartForm
	defer form.RemoveAll()
	var in projectInput
	if len(form.Value) != 1 || len(form.Value["project"]) != 1 || len(form.Value["project"][0]) > 64<<10 ||
		!decodeJSON(strings.NewReader(form.Value["project"][0]), &in) {
		invalid(w, "project", "Dados de projeto inválidos.")
		return
	}
	id := r.PathValue("id")
	if id == "" && in.Version != nil || id != "" && (in.Version == nil || *in.Version < 1) {
		invalid(w, "version", "Versão inválida.")
		return
	}
	in.Title = strings.TrimSpace(in.Title)
	in.Description = strings.TrimSpace(in.Description)
	if !validText(in.Title, 120) {
		invalid(w, "title", "Informe um título de até 120 caracteres.")
		return
	}
	if !validText(in.Description, 4000) {
		invalid(w, "description", "Informe uma descrição de até 4000 caracteres.")
		return
	}
	if in.URL != nil && !validHTTPS(*in.URL) {
		invalid(w, "url", "Informe um endereço HTTPS válido ou deixe sem link.")
		return
	}
	if in.Images == nil || len(in.Images) > 3 {
		invalid(w, "images", "Envie uma lista de até três imagens.")
		return
	}

	draft := projectFields{Title: in.Title, Description: in.Description, URL: in.URL, Images: make([]projectImage, len(in.Images))}
	var files []processedImage
	seen := map[string]bool{}
	for i, item := range in.Images {
		key := fmt.Sprintf("images.%d", i)
		alt := strings.TrimSpace(item.Alt)
		if !validText(alt, 200) {
			invalid(w, key+".alt", "Informe o texto alternativo em até 200 caracteres.")
			return
		}
		if item.ID != "" {
			if id == "" || seen[item.ID] {
				invalid(w, key, "Imagem inválida ou duplicada.")
				return
			}
			seen[item.ID] = true
			draft.Images[i] = projectImage{ID: item.ID, Alt: alt}
			continue
		}
		part := form.File[fmt.Sprintf("file%d", i)]
		if len(part) != 1 {
			invalid(w, key, "Envie uma imagem por posição.")
			return
		}
		img, err := processImage(part[0], alt)
		if err != nil {
			invalid(w, key, err.Error())
			return
		}
		files = append(files, img)
		draft.Images[i] = img.meta
	}
	if len(form.File) != len(files) {
		invalid(w, "images", "Arquivo sem posição correspondente.")
		return
	}
	a.changeProject(w, r, projectChange{version: in.Version, action: "save", draft: draft, files: files})
}
