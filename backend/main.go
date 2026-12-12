// A API e a prévia são acessadas pela mesma origem na máquina local.
package main

import (
	"flag"
	"io"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strconv"
	"time"
)

func main() {
	port := flag.Int("port", 8080, "porta local do servidor Go")
	previewPort := flag.Int("preview-port", 4173, "porta da prévia local do site")
	flag.Parse()
	if *port < 1 || *port > 65535 || *previewPort < 1 || *previewPort > 65535 || *port == *previewPort {
		log.Fatal("Informe duas portas diferentes entre 1 e 65535.")
	}
	preview := &url.URL{Scheme: "http", Host: localAddress(*previewPort)}
	server := &http.Server{
		Addr:              localAddress(*port),
		Handler:           handler(preview),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	log.Printf("Base7 local em http://%s", server.Addr)
	log.Fatal(server.ListenAndServe())
}

func localAddress(port int) string {
	return "127.0.0.1:" + strconv.Itoa(port)
}

func handler(preview *url.URL) http.Handler {
	api := http.NewServeMux()
	api.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		io.WriteString(w, `{"status":"ok"}`)
	})

	site := &httputil.ReverseProxy{
		Rewrite: func(req *httputil.ProxyRequest) { req.SetURL(preview) },
		ErrorHandler: func(w http.ResponseWriter, r *http.Request, err error) {
			http.Error(w, "Prévia indisponível", http.StatusBadGateway)
		},
	}
	mux := http.NewServeMux()
	// Mesmo as rotas de API desconhecidas ficam fora do servidor de arquivos.
	mux.Handle("/api", api)
	mux.Handle("/api/", api)
	mux.Handle("/", site)
	return mux
}
