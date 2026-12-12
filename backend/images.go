package main

import (
	"bytes"
	"crypto/rand"
	"errors"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"

	"github.com/jackc/pgx/v5"
	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
)

const maxInput = 8 << 20
const maxOutput = 2 << 20

type projectImage struct {
	ID     string `json:"id"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
	Alt    string `json:"alt"`
	Src    string `json:"src,omitempty"`
}

type processedImage struct {
	meta                projectImage
	mime                string
	original, thumbnail []byte
}

func fitImage(src image.Image, width int) image.Image {
	b := src.Bounds()
	if b.Dx() <= width {
		return src
	}
	height := max(1, b.Dy()*width/b.Dx())
	dest := image.NewRGBA(image.Rect(0, 0, width, height))
	draw.ApproxBiLinear.Scale(dest, dest.Bounds(), src, b, draw.Src, nil)
	return dest
}

// Recria o arquivo a partir dos pixels, sem copiar nome, perfil ou metadados.
func encodeImage(src image.Image, mime string) ([]byte, error) {
	var out bytes.Buffer
	var err error
	if mime == "image/jpeg" {
		err = jpeg.Encode(&out, src, &jpeg.Options{Quality: 84})
	} else {
		err = png.Encode(&out, src)
	}
	if err != nil || out.Len() > maxOutput {
		return nil, errors.New("a imagem tratada deve ter até 2 MiB")
	}
	return out.Bytes(), nil
}

func processImage(file *multipart.FileHeader, alt string) (processedImage, error) {
	if file.Size > maxInput {
		return processedImage{}, errors.New("envie até 8 MiB por imagem")
	}
	in, err := file.Open()
	if err != nil {
		return processedImage{}, errors.New("não foi possível abrir a imagem")
	}
	defer in.Close()
	data, err := io.ReadAll(io.LimitReader(in, maxInput+1))
	if err != nil || len(data) > maxInput {
		return processedImage{}, errors.New("arquivo inválido")
	}
	info, kind, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (kind != "jpeg" && kind != "png" && kind != "webp") {
		return processedImage{}, errors.New("envie um JPEG, PNG ou WebP válido")
	}
	if info.Width < 1 || info.Height < 1 || info.Width > 8000 || info.Height > 8000 || info.Width*info.Height > 16000000 {
		return processedImage{}, errors.New("limite de 16 megapixels e 8000 pixels por lado")
	}
	src, format, err := image.Decode(bytes.NewReader(data))
	if err != nil || format != kind || src.Bounds().Dx() != info.Width || src.Bounds().Dy() != info.Height {
		return processedImage{}, errors.New("imagem corrompida")
	}
	src = fitImage(src, 2400)
	img := processedImage{meta: projectImage{ID: rand.Text(), Width: src.Bounds().Dx(), Height: src.Bounds().Dy(), Alt: alt}, mime: "image/png"}
	if opaque, ok := src.(interface{ Opaque() bool }); ok && opaque.Opaque() {
		img.mime = "image/jpeg"
	}
	img.original, err = encodeImage(src, img.mime)
	if err == nil && img.meta.Width > 640 {
		img.thumbnail, err = encodeImage(fitImage(src, 640), img.mime)
	}
	return img, err
}

// Cada leitura verifica na mesma consulta se a imagem ainda pertence
// à versão solicitada. Nenhum arquivo fica em diretório público.
func (a *app) imageHandler(public bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		width := r.URL.Query().Get("w")
		if width != "" && width != "640" {
			invalid(w, "w", "Largura não disponível.")
			return
		}
		var mime string
		var content []byte
		err := a.db.QueryRow(r.Context(), `SELECT i.mime,
     CASE WHEN $2 THEN COALESCE(i.thumbnail,i.original) ELSE i.original END
    FROM project_images i JOIN projects p ON p.id=i.project_id
    WHERE i.id=$1 AND (CASE WHEN $3 THEN p.published ELSE p.draft END)->'images'
      @> jsonb_build_array(jsonb_build_object('id',i.id))`, r.PathValue("id"), width == "640", public).Scan(&mime, &content)
		if errors.Is(err, pgx.ErrNoRows) {
			fail(w, 404, "NOT_FOUND", "Imagem indisponível.")
			return
		}
		if err != nil {
			unavailable(w)
			return
		}
		w.Header().Set("Cache-Control", "private, no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		w.Header().Set("Content-Type", mime)
		w.Write(content)
	}
}
