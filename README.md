# AI Study Assistant

Asistente de estudio con Next.js, PDFs y Gemini para estudiantes.

## Funciones

- Resumir PDFs
- Generar quizzes
- Crear mapas mentales
- Explicar temas con contexto del documento
- Modo "explicame simple"
- Flashcards generadas por IA

## Stack

- Next.js App Router
- Gemini API
- Nhost Auth + Postgres + Hasura GraphQL
- Busqueda local por chunks, sin embeddings en el plan gratis
- Store local en `data/vector-store.json`
- PDF parsing con `pdf-parse`

## Inicio

```bash
npm install
Copy-Item .env.example .env
npm run dev
```

Abre `http://localhost:3000`.

En `.env`, agrega tu `GEMINI_API_KEY`.

## Nhost

1. Crea un proyecto en Nhost.
2. Copia `NEXT_PUBLIC_NHOST_SUBDOMAIN` y `NEXT_PUBLIC_NHOST_REGION` en `.env`.
3. Ejecuta `nhost-schema.sql` en Database -> SQL Editor.
4. En Hasura, configura permisos para el rol `user` como se indica en el SQL.

Si Nhost no esta configurado, la app usa almacenamiento local como fallback.

## Como funciona el procesamiento simple

1. Subes un PDF.
2. El servidor extrae texto y lo divide en chunks.
3. Los chunks se guardan localmente sin llamar a Gemini.
4. Cuando pides una accion de estudio, se buscan chunks relevantes por palabras clave.
5. Gemini recibe solo los fragmentos seleccionados y genera el material.

Este modo evita gastar cuota de embeddings. Para produccion puedes cambiar `src/lib/vector-store.ts` por Pinecone, Supabase Vector, Qdrant o Weaviate.
