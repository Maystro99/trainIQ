FROM golang:1.26-bookworm AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
# CGO is required by go-sqlite3.
RUN CGO_ENABLED=1 go build -o /out/server .

FROM debian:bookworm-slim
# CA certificates are needed for SMTP and the chat provider.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 app
WORKDIR /app
COPY --from=build /out/server ./server
# The server reads its SQL schema from the source path it was compiled at.
COPY --from=build /src/pkg/database/sql /src/pkg/database/sql
RUN mkdir data && chown app data
USER app
EXPOSE 9090
CMD ["./server"]
